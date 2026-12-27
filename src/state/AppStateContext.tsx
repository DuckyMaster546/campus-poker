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
  PlayingCard,
  PokerSession,
  ReactionKey,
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

interface AppStateContextValue {
  data: AppData;
  isHydrated: boolean;
  setSelectedCampus: (campus: CampusId) => void;
  setActiveSessionId: (sessionId: string) => void;
  createSession: (input: CreateSessionInput) => PokerSession;
  toggleSessionStatus: (sessionId: string) => void;
  addPlayerToSession: (sessionId: string, name: string) => void;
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
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(() => createSeedData());
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        try {
          const parsed = JSON.parse(raw) as AppData;
          if (parsed && Array.isArray(parsed.sessions) && parsed.tournament) {
            setData({
              ...parsed,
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

  const createSession = useCallback((input: CreateSessionInput): PokerSession => {
    const cleanBuyIn = Math.max(10, Math.round(input.defaultBuyIn || 1000));
    const names = input.initialPlayers
      .map((n) => n.trim())
      .filter(Boolean);
    const finalNames = names.length > 0 ? names : ["Daksh", "Guest 1"];

    const newSession: PokerSession = {
      id: makeId("session"),
      title: input.title.trim() || "Dorm Poker Night",
      campus: input.campus,
      location: input.location.trim() || "Campus Lounge",
      mode: input.mode,
      defaultBuyIn: cleanBuyIn,
      status: "active",
      createdAt: new Date().toISOString(),
      players: finalNames.map((name) => ({
        id: makeId("player"),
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

    return newSession;
  }, []);

  const toggleSessionStatus = useCallback((sessionId: string) => {
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, status: s.status === "active" ? "completed" : "active" }
          : s,
      ),
    }));
  }, []);

  const addPlayerToSession = useCallback((sessionId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        return {
          ...s,
          players: [
            ...s.players,
            {
              id: makeId("player"),
              name: trimmed,
              buyInCount: 1,
              totalBuyIn: s.defaultBuyIn,
              finalStack: s.defaultBuyIn,
            },
          ],
        };
      }),
    }));
  }, []);

  const removePlayerFromSession = useCallback((sessionId: string, playerId: string) => {
    setData((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, players: s.players.filter((p) => p.id !== playerId) }
          : s,
      ),
    }));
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
              return {
                ...p,
                buyInCount: nextCount,
                totalBuyIn: Math.max(0, p.totalBuyIn + diff * s.defaultBuyIn),
              };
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
            players: s.players.map((p) =>
              p.id === playerId ? { ...p, finalStack: safeStack } : p,
            ),
          };
        }),
      }));
    },
    [],
  );

  const addHighlight = useCallback((input: AddHighlightInput): Highlight => {
    const newHighlight: Highlight = {
      id: makeId("hl"),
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

    return newHighlight;
  }, []);

  const toggleHighlightReaction = useCallback(
    (highlightId: string, reaction: ReactionKey) => {
      setData((prev) => ({
        ...prev,
        highlights: prev.highlights.map((h) => {
          if (h.id !== highlightId) return h;
          const already = Boolean(h.userReacted?.[reaction]);
          return {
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

    setData((prev) => ({
      ...prev,
      invites: [newInvite, ...prev.invites],
    }));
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
            // Promote first person on waitlist if seat opens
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

          // Currently "none" -> join seat if open, else waitlist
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

  const resetDemoData = useCallback(async () => {
    const fresh = createSeedData();
    setData(fresh);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)).catch(() => {});
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      data,
      isHydrated,
      setSelectedCampus,
      setActiveSessionId,
      createSession,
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
    }),
    [
      data,
      isHydrated,
      setSelectedCampus,
      setActiveSessionId,
      createSession,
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
