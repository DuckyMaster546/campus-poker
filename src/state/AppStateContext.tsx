import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createSeedData } from "../data/seedData";
import {
  createClientUuid,
  deletePlayerFromSupabase,
  fetchSessionByJoinCode,
  generateJoinCode,
  isSupabaseConfigured,
  isUuid,
  mapRemoteHighlight,
  normalizeJoinCode,
  supabase,
  syncHighlightToSupabase,
  syncPlayerToSupabase,
  syncSessionToSupabase,
} from "../lib/supabase";
import {
  createDefaultBlindLevels,
  skipBlindLevel,
  tickTournamentSecond,
} from "../lib/tournament";
import type { CampusId } from "../theme";
import type {
  AppData,
  BlindLevel,
  GameInvite,
  Highlight,
  HighlightType,
  LedgerMode,
  PlayerEntry,
  PlayingCard,
  PokerSession,
  ReactionKey,
  TipTab,
} from "../types";

const STORAGE_KEY = "campus_poker_v1_state";

interface CreateSessionInput {
  title: string;
  campus: CampusId;
  location: string;
  mode: LedgerMode;
  defaultBuyIn: number;
  initialPlayers: string[];
}

interface AddHighlightInput {
  sessionId: string;
  campus: CampusId;
  type: HighlightType;
  playerName: string;
  cards: PlayingCard[];
  potSize?: number;
  caption: string;
}

interface CreateInviteInput {
  title: string;
  campus: CampusId;
  location: string;
  dateTimeLabel: string;
  maxSeats: number;
  mode: LedgerMode;
  startingChips: number;
  notes: string;
}

export interface JoinTableResult {
  ok: boolean;
  message: string;
  sessionId?: string;
  playerId?: string;
}

interface AppStateContextValue {
  data: AppData;
  isHydrated: boolean;
  syncMode: "live" | "local";
  realtimeConnected: boolean;
  setSelectedCampus: (campus: CampusId) => void;
  setActiveSessionId: (sessionId: string) => void;
  setUserDisplayName: (name: string) => void;
  createSession: (input: CreateSessionInput) => PokerSession;
  joinTableByCode: (rawCode: string, playerName: string) => Promise<JoinTableResult>;
  toggleSessionStatus: (sessionId: string) => void;
  addPlayerToSession: (sessionId: string, name: string, joinedViaQr?: boolean) => void;
  removePlayerFromSession: (sessionId: string, playerId: string) => void;
  addRebuyToPlayer: (sessionId: string, playerId: string) => void;
  adjustPlayerBuyInCount: (sessionId: string, playerId: string, delta: 1 | -1) => void;
  updatePlayerFinalStack: (sessionId: string, playerId: string, finalStack: number) => void;
  addHighlight: (input: AddHighlightInput) => Highlight;
  toggleHighlightReaction: (highlightId: string, reaction: ReactionKey) => void;
  createInvite: (input: CreateInviteInput) => GameInvite;
  toggleInviteRsvp: (inviteId: string) => void;
  addGuestToInvite: (inviteId: string, guestName: string) => void;
  toggleTournamentRunning: () => void;
  skipTournamentLevel: (delta: 1 | -1) => void;
  resetTournamentTimer: () => void;
  updateTournamentMeta: (patch: {
    name?: string;
    startingStack?: number;
    totalEntrants?: number;
    playersRemaining?: number;
  }) => void;
  recordKnockout: () => void;
  addTournamentEntrant: () => void;
  updateBlindLevel: (levelId: string, patch: Partial<Omit<BlindLevel, "id" | "level">>) => void;
  addBlindLevel: () => void;
  removeBlindLevel: (levelId: string) => void;
  resetDemoData: () => Promise<void>;
  completeOnboarding: (displayName: string, campus: CampusId) => void;
  openOnboarding: () => void;
  dismissTip: (tab: TipTab) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => createSeedData());
  const [isHydrated, setIsHydrated] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const syncMode: "live" | "local" = isSupabaseConfigured ? "live" : "local";

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        try {
          const parsed = JSON.parse(raw) as AppData;
          if (parsed && Array.isArray(parsed.sessions) && parsed.tournament) {
            const migratedSessions = parsed.sessions.map((s) => ({
              ...s,
              joinCode: s.joinCode ? normalizeJoinCode(s.joinCode) : generateJoinCode(s.campus),
            }));
            setData({
              ...parsed,
              // Older saved states predate onboarding: treat them as not completed
              // so the walkthrough shows once after updating.
              onboardingCompleted: parsed.onboardingCompleted === true,
              dismissedTips:
                parsed.dismissedTips && typeof parsed.dismissedTips === "object"
                  ? parsed.dismissedTips
                  : {},
              userDisplayName:
                typeof parsed.userDisplayName === "string" ? parsed.userDisplayName : "",
              sessions: migratedSessions,
              tournament: {
                ...parsed.tournament,
                isRunning: false,
              },
            });
          }
        } catch {
          // Ignore corrupted local storage and keep seed data
        }
      })
      .finally(() => {
        if (mounted) setIsHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
  }, [data, isHydrated]);

  // Supabase Realtime subscription for the active cloud session
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured || !isUuid(data.activeSessionId)) {
      setRealtimeConnected(false);
      return;
    }

    const activeId = data.activeSessionId;
    const channel = supabase
      .channel(`table-${activeId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "session_players",
          filter: `session_id=eq.${activeId}`,
        },
        (payload) => {
          setData((prev) => ({
            ...prev,
            sessions: prev.sessions.map((s) => {
              if (s.id !== activeId) return s;
              if (payload.eventType === "DELETE") {
                const deletedId = (payload.old as { id?: string })?.id;
                return {
                  ...s,
                  players: s.players.filter((p) => p.id !== deletedId),
                };
              }
              const row = payload.new as {
                id: string;
                display_name: string;
                buy_ins: number;
                total_buy_in: number;
                final_stack: number;
                joined_via_qr: boolean;
              };
              const mapped: PlayerEntry = {
                id: row.id,
                name: row.display_name,
                buyInCount: row.buy_ins,
                totalBuyIn: row.total_buy_in,
                finalStack: row.final_stack,
                joinedViaQr: row.joined_via_qr,
              };
              const exists = s.players.some((p) => p.id === mapped.id);
              return {
                ...s,
                players: exists
                  ? s.players.map((p) => (p.id === mapped.id ? mapped : p))
                  : [...s.players, mapped],
              };
            }),
          }));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "sessions",
          filter: `id=eq.${activeId}`,
        },
        (payload) => {
          const row = payload.new as { status?: string; title?: string; location?: string };
          setData((prev) => ({
            ...prev,
            sessions: prev.sessions.map((s) =>
              s.id === activeId
                ? {
                    ...s,
                    status: row.status === "completed" ? "completed" : "active",
                    title: row.title ?? s.title,
                    location: row.location ?? s.location,
                  }
                : s,
            ),
          }));
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "highlights",
          filter: `session_id=eq.${activeId}`,
        },
        (payload) => {
          const incoming = mapRemoteHighlight(payload.new as never);
          setData((prev) => {
            if (prev.highlights.some((h) => h.id === incoming.id)) return prev;
            return { ...prev, highlights: [incoming, ...prev.highlights] };
          });
        },
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      setRealtimeConnected(false);
      supabase?.removeChannel(channel).catch(() => {});
    };
  }, [data.activeSessionId]);

  // Live tournament countdown tick
  useEffect(() => {
    if (!data.tournament.isRunning) return;
    const interval = setInterval(() => {
      setData((prev) => ({
        ...prev,
        tournament: tickTournamentSecond(prev.tournament),
      }));
    }, 1000);
    return () => clearInterval(interval);
  }, [data.tournament.isRunning]);

  const setSelectedCampus = useCallback((campus: CampusId) => {
    setData((prev) => ({ ...prev, selectedCampus: campus }));
  }, []);

  const setActiveSessionId = useCallback((sessionId: string) => {
    setData((prev) => ({ ...prev, activeSessionId: sessionId }));
  }, []);

  const setUserDisplayName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setData((prev) => ({ ...prev, userDisplayName: trimmed }));
  }, []);

  const createSession = useCallback((input: CreateSessionInput): PokerSession => {
    const cleanBuyIn = Math.max(10, Math.round(input.defaultBuyIn || 1000));
    const names = input.initialPlayers.map((n) => n.trim()).filter(Boolean);
    const finalNames = names.length > 0 ? names : ["Daksh", "Guest 1"];

    const newSession: PokerSession = {
      id: createClientUuid(),
      joinCode: generateJoinCode(input.campus),
      title: input.title.trim() || "Dorm Poker Night",
      campus: input.campus,
      location: input.location.trim() || "Campus Lounge",
      mode: input.mode,
      defaultBuyIn: cleanBuyIn,
      status: "active",
      createdAt: new Date().toISOString(),
      players: finalNames.map((name) => ({
        id: createClientUuid(),
        name,
        buyInCount: 1,
        totalBuyIn: cleanBuyIn,
        finalStack: cleanBuyIn,
      })),
    };

    setData((prev) => ({
      ...prev,
      sessions: [newSession, ...prev.sessions],
      activeSessionId: newSession.id,
    }));

    if (isSupabaseConfigured) {
      syncSessionToSupabase(newSession).catch(() => {});
    }

    return newSession;
  }, []);

  const joinTableByCode = useCallback(
    async (rawCode: string, rawPlayerName: string): Promise<JoinTableResult> => {
      const code = normalizeJoinCode(rawCode);
      const playerName = rawPlayerName.trim();
      if (code.length !== 6) {
        return { ok: false, message: "Enter a 6-character table code (e.g. UCL-482)." };
      }
      if (!playerName) {
        return { ok: false, message: "Enter your display name to take a seat." };
      }

      // 1. Check local sessions first
      const localMatch = data.sessions.find(
        (s) => normalizeJoinCode(s.joinCode) === code,
      );
      if (localMatch) {
        const existingPlayer = localMatch.players.find(
          (p) => p.name.toLowerCase() === playerName.toLowerCase(),
        );
        const newPlayer: PlayerEntry = existingPlayer ?? {
          id: createClientUuid(),
          name: playerName,
          buyInCount: 1,
          totalBuyIn: localMatch.defaultBuyIn,
          finalStack: localMatch.defaultBuyIn,
          joinedViaQr: true,
        };

        setData((prev) => ({
          ...prev,
          activeSessionId: localMatch.id,
          userDisplayName: playerName,
          sessions: prev.sessions.map((s) =>
            s.id === localMatch.id && !existingPlayer
              ? { ...s, players: [...s.players, newPlayer] }
              : s,
          ),
        }));

        if (!existingPlayer && isSupabaseConfigured) {
          syncPlayerToSupabase(localMatch.id, newPlayer).catch(() => {});
        }

        return {
          ok: true,
          message: existingPlayer
            ? `Rejoined ${localMatch.title} as ${existingPlayer.name}.`
            : `Joined ${localMatch.title} as ${playerName}!`,
          sessionId: localMatch.id,
          playerId: newPlayer.id,
        };
      }

      // 2. Check Supabase cloud tables if configured
      if (isSupabaseConfigured) {
        const remote = await fetchSessionByJoinCode(code);
        if (remote) {
          const existingPlayer = remote.session.players.find(
            (p) => p.name.toLowerCase() === playerName.toLowerCase(),
          );
          const newPlayer: PlayerEntry = existingPlayer ?? {
            id: createClientUuid(),
            name: playerName,
            buyInCount: 1,
            totalBuyIn: remote.session.defaultBuyIn,
            finalStack: remote.session.defaultBuyIn,
            joinedViaQr: true,
          };

          const hydratedSession: PokerSession = existingPlayer
            ? remote.session
            : {
                ...remote.session,
                players: [...remote.session.players, newPlayer],
              };

          setData((prev) => {
            const otherSessions = prev.sessions.filter((s) => s.id !== hydratedSession.id);
            const existingHlIds = new Set(prev.highlights.map((h) => h.id));
            const mergedHighlights = [
              ...remote.highlights.filter((h) => !existingHlIds.has(h.id)),
              ...prev.highlights,
            ];
            return {
              ...prev,
              activeSessionId: hydratedSession.id,
              userDisplayName: playerName,
              sessions: [hydratedSession, ...otherSessions],
              highlights: mergedHighlights,
            };
          });

          if (!existingPlayer) {
            syncPlayerToSupabase(hydratedSession.id, newPlayer).catch(() => {});
          }

          return {
            ok: true,
            message: `Joined live table "${hydratedSession.title}" as ${playerName}!`,
            sessionId: hydratedSession.id,
            playerId: newPlayer.id,
          };
        }
      }

      return {
        ok: false,
        message: isSupabaseConfigured
          ? `No active table found for code ${code}. Double-check with the host.`
          : `No local table matches ${code}. Try UCL-482 or connect Supabase for cross-device sync.`,
      };
    },
    [data.sessions],
  );

  const toggleSessionStatus = useCallback((sessionId: string) => {
    setData((prev) => {
      const nextSessions = prev.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, status: (s.status === "active" ? "completed" : "active") as "active" | "completed" }
          : s,
      );
      const updated = nextSessions.find((s) => s.id === sessionId);
      if (updated && isSupabaseConfigured) {
        syncSessionToSupabase(updated).catch(() => {});
      }
      return { ...prev, sessions: nextSessions };
    });
  }, []);

  const addPlayerToSession = useCallback(
    (sessionId: string, name: string, joinedViaQr = false) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          const newPlayer: PlayerEntry = {
            id: createClientUuid(),
            name: trimmed,
            buyInCount: 1,
            totalBuyIn: s.defaultBuyIn,
            finalStack: s.defaultBuyIn,
            joinedViaQr,
          };
          if (isSupabaseConfigured) {
            syncPlayerToSupabase(sessionId, newPlayer).catch(() => {});
          }
          return {
            ...s,
            players: [...s.players, newPlayer],
          };
        }),
      }));
    },
    [],
  );

  const removePlayerFromSession = useCallback((sessionId: string, playerId: string) => {
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, players: s.players.filter((p) => p.id !== playerId) }
          : s,
      ),
    }));
    if (isSupabaseConfigured) {
      deletePlayerFromSupabase(playerId).catch(() => {});
    }
  }, []);

  const adjustPlayerBuyInCount = useCallback(
    (sessionId: string, playerId: string, delta: 1 | -1) => {
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            players: s.players.map((p) => {
              if (p.id !== playerId) return p;
              const nextCount = Math.max(1, p.buyInCount + delta);
              const diff = nextCount - p.buyInCount;
              const updated: PlayerEntry = {
                ...p,
                buyInCount: nextCount,
                totalBuyIn: Math.max(0, p.totalBuyIn + diff * s.defaultBuyIn),
              };
              if (isSupabaseConfigured) {
                syncPlayerToSupabase(sessionId, updated).catch(() => {});
              }
              return updated;
            }),
          };
        }),
      }));
    },
    [],
  );

  const addRebuyToPlayer = useCallback(
    (sessionId: string, playerId: string) => {
      adjustPlayerBuyInCount(sessionId, playerId, 1);
    },
    [adjustPlayerBuyInCount],
  );

  const updatePlayerFinalStack = useCallback(
    (sessionId: string, playerId: string, finalStack: number) => {
      const safeStack = Math.max(0, Math.round(finalStack));
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            players: s.players.map((p) => {
              if (p.id !== playerId) return p;
              const updated = { ...p, finalStack: safeStack };
              if (isSupabaseConfigured) {
                syncPlayerToSupabase(sessionId, updated).catch(() => {});
              }
              return updated;
            }),
          };
        }),
      }));
    },
    [],
  );

  const addHighlight = useCallback((input: AddHighlightInput): Highlight => {
    const newHighlight: Highlight = {
      id: createClientUuid(),
      sessionId: input.sessionId,
      campus: input.campus,
      type: input.type,
      playerName: input.playerName.trim() || "Table Regular",
      cards: input.cards.slice(0, 2),
      potSize: input.potSize && input.potSize > 0 ? Math.round(input.potSize) : undefined,
      caption: input.caption.trim(),
      createdAt: new Date().toISOString(),
      reactions: { fire: 1, skull: 0, clown: 0 },
      userReacted: { fire: true },
    };

    setData((prev) => ({
      ...prev,
      highlights: [newHighlight, ...prev.highlights],
    }));

    if (isSupabaseConfigured) {
      syncHighlightToSupabase(newHighlight).catch(() => {});
    }

    return newHighlight;
  }, []);

  const toggleHighlightReaction = useCallback(
    (highlightId: string, reaction: ReactionKey) => {
      setData((prev) => ({
        ...prev,
        highlights: prev.highlights.map((h) => {
          if (h.id !== highlightId) return h;
          const already = Boolean(h.userReacted?.[reaction]);
          const updated: Highlight = {
            ...h,
            reactions: {
              ...h.reactions,
              [reaction]: Math.max(0, h.reactions[reaction] + (already ? -1 : 1)),
            },
            userReacted: {
              ...h.userReacted,
              [reaction]: !already,
            },
          };
          if (isSupabaseConfigured) {
            syncHighlightToSupabase(updated).catch(() => {});
          }
          return updated;
        }),
      }));
    },
    [],
  );

  const createInvite = useCallback((input: CreateInviteInput): GameInvite => {
    const newInvite: GameInvite = {
      id: makeId("inv"),
      title: input.title.trim() || "Dorm Poker Night",
      campus: input.campus,
      location: input.location.trim() || "De Neve Lounge",
      dateTimeLabel: input.dateTimeLabel.trim() || "Tonight · 9:00 PM",
      maxSeats: Math.max(2, Math.min(12, Math.round(input.maxSeats || 8))),
      mode: input.mode,
      hostName: "Daksh",
      startingChips: Math.max(100, Math.round(input.startingChips || 1000)),
      notes: input.notes.trim(),
      rsvps: ["Daksh"],
      waitlist: [],
      userStatus: "going",
    };

    setData((prev) => {
      const me = prev.userDisplayName?.trim() || "Daksh";
      const personalized: GameInvite = { ...newInvite, hostName: me, rsvps: [me] };
      return {
        ...prev,
        invites: [personalized, ...prev.invites],
      };
    });
    return newInvite;
  }, []);

  const toggleInviteRsvp = useCallback((inviteId: string) => {
    setData((prev) => {
      const me = prev.userDisplayName || "Daksh";
      return {
        ...prev,
        invites: prev.invites.map((inv) => {
          if (inv.id !== inviteId) return inv;

          if (inv.userStatus === "going") {
            const nextRsvps = inv.rsvps.filter((n) => n !== me);
            const nextWaitlist = [...inv.waitlist];
            if (nextRsvps.length < inv.maxSeats && nextWaitlist.length > 0) {
              const promoted = nextWaitlist.shift()!;
              nextRsvps.push(promoted);
            }
            return {
              ...inv,
              rsvps: nextRsvps,
              waitlist: nextWaitlist,
              userStatus: "none",
            };
          }

          if (inv.userStatus === "waitlist") {
            return {
              ...inv,
              waitlist: inv.waitlist.filter((n) => n !== me),
              userStatus: "none",
            };
          }

          if (inv.rsvps.length < inv.maxSeats) {
            return {
              ...inv,
              rsvps: [...inv.rsvps, me],
              userStatus: "going",
            };
          }
          return {
            ...inv,
            waitlist: [...inv.waitlist, me],
            userStatus: "waitlist",
          };
        }),
      };
    });
  }, []);

  const addGuestToInvite = useCallback((inviteId: string, guestName: string) => {
    const trimmed = guestName.trim();
    if (!trimmed) return;
    setData((prev) => ({
      ...prev,
      invites: prev.invites.map((inv) => {
        if (inv.id !== inviteId) return inv;
        if (inv.rsvps.includes(trimmed) || inv.waitlist.includes(trimmed)) {
          return inv;
        }
        if (inv.rsvps.length < inv.maxSeats) {
          return { ...inv, rsvps: [...inv.rsvps, trimmed] };
        }
        return { ...inv, waitlist: [...inv.waitlist, trimmed] };
      }),
    }));
  }, []);

  const toggleTournamentRunning = useCallback(() => {
    setData((prev) => ({
      ...prev,
      tournament: {
        ...prev.tournament,
        isRunning: !prev.tournament.isRunning,
      },
    }));
  }, []);

  const skipTournamentLevel = useCallback((delta: 1 | -1) => {
    setData((prev) => ({
      ...prev,
      tournament: skipBlindLevel(prev.tournament, delta),
    }));
  }, []);

  const resetTournamentTimer = useCallback(() => {
    setData((prev) => {
      const levels =
        prev.tournament.levels.length > 0
          ? prev.tournament.levels
          : createDefaultBlindLevels();
      return {
        ...prev,
        tournament: {
          ...prev.tournament,
          isRunning: false,
          currentLevelIndex: 0,
          secondsRemaining: levels[0].durationMinutes * 60,
          levels,
        },
      };
    });
  }, []);

  const updateTournamentMeta = useCallback(
    (patch: {
      name?: string;
      startingStack?: number;
      totalEntrants?: number;
      playersRemaining?: number;
    }) => {
      setData((prev) => {
        const nextEntrants = Math.max(
          2,
          patch.totalEntrants ?? prev.tournament.totalEntrants,
        );
        const nextRemaining = Math.max(
          1,
          Math.min(
            nextEntrants,
            patch.playersRemaining ?? prev.tournament.playersRemaining,
          ),
        );
        return {
          ...prev,
          tournament: {
            ...prev.tournament,
            name: patch.name ?? prev.tournament.name,
            startingStack: Math.max(
              100,
              patch.startingStack ?? prev.tournament.startingStack,
            ),
            totalEntrants: nextEntrants,
            playersRemaining: nextRemaining,
          },
        };
      });
    },
    [],
  );

  const recordKnockout = useCallback(() => {
    setData((prev) => ({
      ...prev,
      tournament: {
        ...prev.tournament,
        playersRemaining: Math.max(1, prev.tournament.playersRemaining - 1),
      },
    }));
  }, []);

  const addTournamentEntrant = useCallback(() => {
    setData((prev) => ({
      ...prev,
      tournament: {
        ...prev.tournament,
        totalEntrants: prev.tournament.totalEntrants + 1,
        playersRemaining: prev.tournament.playersRemaining + 1,
      },
    }));
  }, []);

  const updateBlindLevel = useCallback(
    (levelId: string, patch: Partial<Omit<BlindLevel, "id" | "level">>) => {
      setData((prev) => {
        const nextLevels = prev.tournament.levels.map((lvl) => {
          if (lvl.id !== levelId) return lvl;
          return {
            ...lvl,
            smallBlind: Math.max(5, patch.smallBlind ?? lvl.smallBlind),
            bigBlind: Math.max(10, patch.bigBlind ?? lvl.bigBlind),
            ante: Math.max(0, patch.ante ?? lvl.ante),
            durationMinutes: Math.max(1, patch.durationMinutes ?? lvl.durationMinutes),
          };
        });
        const currentLvl = nextLevels[prev.tournament.currentLevelIndex];
        const secondsRemaining =
          currentLvl && currentLvl.id === levelId && patch.durationMinutes !== undefined
            ? currentLvl.durationMinutes * 60
            : prev.tournament.secondsRemaining;
        return {
          ...prev,
          tournament: {
            ...prev.tournament,
            levels: nextLevels,
            secondsRemaining,
          },
        };
      });
    },
    [],
  );

  const addBlindLevel = useCallback(() => {
    setData((prev) => {
      const levels = prev.tournament.levels;
      const last = levels[levels.length - 1];
      const nextNum = levels.length + 1;
      const nextLevel: BlindLevel = {
        id: makeId("lvl"),
        level: nextNum,
        smallBlind: last ? last.smallBlind * 2 : 25,
        bigBlind: last ? last.bigBlind * 2 : 50,
        ante: last ? Math.max(25, last.ante * 2) : 0,
        durationMinutes: last ? last.durationMinutes : 15,
      };
      return {
        ...prev,
        tournament: {
          ...prev.tournament,
          levels: [...levels, nextLevel],
        },
      };
    });
  }, []);

  const removeBlindLevel = useCallback((levelId: string) => {
    setData((prev) => {
      if (prev.tournament.levels.length <= 1) return prev;
      const filtered = prev.tournament.levels
        .filter((l) => l.id !== levelId)
        .map((l, idx) => ({ ...l, level: idx + 1 }));
      const nextIndex = Math.min(
        prev.tournament.currentLevelIndex,
        filtered.length - 1,
      );
      return {
        ...prev,
        tournament: {
          ...prev.tournament,
          levels: filtered,
          currentLevelIndex: nextIndex,
          secondsRemaining: filtered[nextIndex].durationMinutes * 60,
        },
      };
    });
  }, []);

  const completeOnboarding = useCallback((displayName: string, campus: CampusId) => {
    const trimmed = displayName.trim();
    setData((prev) => ({
      ...prev,
      onboardingCompleted: true,
      selectedCampus: campus,
      userDisplayName: trimmed || prev.userDisplayName,
    }));
  }, []);

  const openOnboarding = useCallback(() => {
    setData((prev) => ({ ...prev, onboardingCompleted: false }));
  }, []);

  const dismissTip = useCallback((tab: TipTab) => {
    setData((prev) => ({
      ...prev,
      dismissedTips: { ...(prev.dismissedTips ?? {}), [tab]: true },
    }));
  }, []);

  const resetDemoData = useCallback(async () => {
    const fresh = createSeedData();
    setData(fresh);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)).catch(() => {});
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      data,
      isHydrated,
      syncMode,
      realtimeConnected,
      setSelectedCampus,
      setActiveSessionId,
      setUserDisplayName,
      createSession,
      joinTableByCode,
      toggleSessionStatus,
      addPlayerToSession,
      removePlayerFromSession,
      addRebuyToPlayer,
      adjustPlayerBuyInCount,
      updatePlayerFinalStack,
      addHighlight,
      toggleHighlightReaction,
      createInvite,
      toggleInviteRsvp,
      addGuestToInvite,
      toggleTournamentRunning,
      skipTournamentLevel,
      resetTournamentTimer,
      updateTournamentMeta,
      recordKnockout,
      addTournamentEntrant,
      updateBlindLevel,
      addBlindLevel,
      removeBlindLevel,
      resetDemoData,
      completeOnboarding,
      openOnboarding,
      dismissTip,
    }),
    [
      data,
      isHydrated,
      syncMode,
      realtimeConnected,
      setSelectedCampus,
      setActiveSessionId,
      setUserDisplayName,
      createSession,
      joinTableByCode,
      toggleSessionStatus,
      addPlayerToSession,
      removePlayerFromSession,
      addRebuyToPlayer,
      adjustPlayerBuyInCount,
      updatePlayerFinalStack,
      addHighlight,
      toggleHighlightReaction,
      createInvite,
      toggleInviteRsvp,
      addGuestToInvite,
      toggleTournamentRunning,
      skipTournamentLevel,
      resetTournamentTimer,
      updateTournamentMeta,
      recordKnockout,
      addTournamentEntrant,
      updateBlindLevel,
      addBlindLevel,
      removeBlindLevel,
      resetDemoData,
      completeOnboarding,
      openOnboarding,
      dismissTip,
    ],
  );

  return (
    <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return ctx;
}
