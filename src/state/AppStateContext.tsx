import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createInitialSeedState } from "../data/seedData";
import {
  dealRandomHoleCards,
  determineHandWinners,
} from "../lib/pokerEvaluator";
import {
  createUuid,
  generateJoinCode,
  invokeAnalyzeHandEdge,
  isSupabaseConfigured,
  normalizeJoinCode,
  syncHandRevealToSupabase,
  syncTableToSupabase,
} from "../lib/supabase";
import type { CampusId } from "../theme";
import type {
  LiveTable,
  LoggedHand,
  PersistedAppState,
  PlayingCard,
  PublicGameListing,
  SeatedPlayer,
  TableMode,
  TableVisibility,
} from "../types";

const STORAGE_KEY = "@campus_poker_v3_table_cam";

const DEMO_FRIENDS: { name: string; university: CampusId }[] = [
  { name: "Maya", university: "ucla" },
  { name: "Noah", university: "ucla" },
  { name: "Chloe", university: "usc" },
  { name: "Ethan", university: "ucla" },
  { name: "Aarav", university: "berkeley" },
  { name: "Tessa", university: "stanford" },
  { name: "Devon", university: "usc" },
];

export interface HostTableInput {
  title: string;
  mode: TableMode;
  visibility: TableVisibility;
  location: string;
}

export interface JoinTableResult {
  ok: boolean;
  message: string;
  tableId?: string;
}

interface AppStateContextValue {
  state: PersistedAppState;
  hydrated: boolean;
  syncMode: "live" | "local";
  activeTable: LiveTable | null;
  activeSeat: SeatedPlayer | null;
  completeOnboarding: (name: string, campus: CampusId) => void;
  reopenOnboarding: () => void;
  updateProfile: (name: string, campus: CampusId) => void;
  hostTable: (input: HostTableInput) => LiveTable;
  openExistingTableAsHost: (tableId: string) => void;
  joinTableByCode: (code: string) => JoinTableResult;
  leaveActiveTable: () => void;
  lockMyHoleCards: (cards: PlayingCard[]) => void;
  addDemoFriendToTable: () => void;
  setActiveTableClip: (uri: string | undefined, durationSec?: number) => void;
  revealHandAndLog: (
    boardCards: PlayingCard[],
    note?: string,
  ) => Promise<LoggedHand | null>;
  toggleHandReaction: (handId: string, emoji: "fire" | "skull") => void;
  togglePublicGameRsvp: (gameId: string) => void;
  resetDemoData: () => Promise<void>;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedAppState>(() =>
    createInitialSeedState(),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        try {
          const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
          if (parsed && parsed.profile && Array.isArray(parsed.tables)) {
            setState((prev) => ({
              ...prev,
              ...parsed,
            }));
          }
        } catch {
          // ignore malformed storage
        }
      })
      .finally(() => {
        if (mounted) setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, hydrated]);

  const activeTable = useMemo(() => {
    if (!state.activeTableId) return null;
    return state.tables.find((t) => t.id === state.activeTableId) ?? null;
  }, [state.tables, state.activeTableId]);

  const activeSeat = useMemo(() => {
    if (!activeTable || !state.activeSeatPlayerId) return null;
    return (
      activeTable.seats.find((s) => s.id === state.activeSeatPlayerId) ?? null
    );
  }, [activeTable, state.activeSeatPlayerId]);

  const completeOnboarding = useCallback((name: string, campus: CampusId) => {
    const cleanName = name.trim() || "Daksh";
    setState((prev) => ({
      ...prev,
      profile: { name: cleanName, campus },
      hasCompletedOnboarding: true,
    }));
  }, []);

  const reopenOnboarding = useCallback(() => {
    setState((prev) => ({ ...prev, hasCompletedOnboarding: false }));
  }, []);

  const updateProfile = useCallback((name: string, campus: CampusId) => {
    const cleanName = name.trim() || "Player";
    setState((prev) => ({
      ...prev,
      profile: { name: cleanName, campus },
    }));
  }, []);

  const hostTable = useCallback(
    (input: HostTableInput): LiveTable => {
      const id = createUuid();
      const joinCode = generateJoinCode(state.profile.campus);
      const hostName = state.profile.name.trim() || "Host";
      const hostCampus = state.profile.campus;

      // Deal host 2 starter cards (they can also lock/change anytime) + 2 pre-seated friends in demo so reveal works fast
      const hostCards = dealRandomHoleCards([]);
      const friend1Cards = dealRandomHoleCards(hostCards);
      const friend2Cards = dealRandomHoleCards([...hostCards, ...friend1Cards]);

      const hostSeat: SeatedPlayer = {
        id: createUuid(),
        name: hostName,
        university: hostCampus,
        holeCards: hostCards,
        locked: true,
      };

      const friend1: SeatedPlayer = {
        id: createUuid(),
        name: hostName.toLowerCase() === "maya" ? "Noah" : "Maya",
        university: hostCampus,
        holeCards: friend1Cards,
        locked: true,
        joinedViaQr: true,
      };

      const friend2: SeatedPlayer = {
        id: createUuid(),
        name: "Chloe",
        university: hostCampus === "ucla" ? "usc" : "ucla",
        holeCards: friend2Cards,
        locked: true,
        joinedViaQr: true,
      };

      const newTable: LiveTable = {
        id,
        joinCode,
        title: input.title.trim() || (input.mode === "tourney" ? "Dorm Tourney" : "Friday Dorm Table"),
        campus: hostCampus,
        hostName,
        hostUniversity: hostCampus,
        mode: input.mode,
        visibility: input.visibility,
        location: input.location.trim() || "Dorm Lounge",
        maxSeats: input.mode === "tourney" ? 16 : 8,
        seats: [hostSeat, friend1, friend2],
        handNumber: 1,
        status: "live",
        createdAt: new Date().toISOString(),
      };

      const newPublicListing: PublicGameListing | null =
        input.visibility === "public"
          ? {
              id: `pub-${id}`,
              title: newTable.title,
              campus: hostCampus,
              hostName,
              hostUniversity: hostCampus,
              mode: input.mode,
              location: newTable.location,
              startsAt: "LIVE NOW",
              maxSeats: newTable.maxSeats,
              rsvps: newTable.seats.map((s) => ({
                name: s.name,
                university: s.university,
              })),
              liveJoinCode: joinCode,
            }
          : null;

      setState((prev) => ({
        ...prev,
        tables: [newTable, ...prev.tables],
        publicGames: newPublicListing
          ? [newPublicListing, ...prev.publicGames]
          : prev.publicGames,
        activeTableId: newTable.id,
        activeRole: "host",
        activeSeatPlayerId: hostSeat.id,
      }));

      void syncTableToSupabase(newTable);
      return newTable;
    },
    [state.profile],
  );

  const openExistingTableAsHost = useCallback((tableId: string) => {
    setState((prev) => {
      const table = prev.tables.find((t) => t.id === tableId);
      if (!table) return prev;
      return {
        ...prev,
        activeTableId: table.id,
        activeRole: "host",
        activeSeatPlayerId: table.seats[0]?.id ?? null,
      };
    });
  }, []);

  const joinTableByCode = useCallback(
    (rawCode: string): JoinTableResult => {
      const clean = normalizeJoinCode(rawCode);
      if (clean.length !== 6) {
        return { ok: false, message: "Enter a 6-character table code (e.g. UCL-482)." };
      }

      const found = state.tables.find(
        (t) => normalizeJoinCode(t.joinCode) === clean,
      );
      if (!found) {
        return {
          ok: false,
          message: `No live table found for ${clean}. Try UCL-482 to test.`,
        };
      }

      const myName = state.profile.name.trim() || "Player";
      const myUni = state.profile.campus;
      const existingSeat = found.seats.find(
        (s) => s.name.toLowerCase() === myName.toLowerCase(),
      );
      const seatId = existingSeat ? existingSeat.id : createUuid();

      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== found.id) return t;
          if (existingSeat) {
            return {
              ...t,
              seats: t.seats.map((s) =>
                s.id === existingSeat.id ? { ...s, university: myUni } : s,
              ),
            };
          }
          return {
            ...t,
            seats: [
              ...t.seats,
              {
                id: seatId,
                name: myName,
                university: myUni,
                holeCards: [],
                locked: false,
                joinedViaQr: true,
              },
            ],
          };
        }),
        activeTableId: found.id,
        activeRole: "player",
        activeSeatPlayerId: seatId,
      }));

      return { ok: true, message: `Joined ${found.title}`, tableId: found.id };
    },
    [state.tables, state.profile],
  );

  const leaveActiveTable = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeTableId: null,
      activeRole: null,
      activeSeatPlayerId: null,
    }));
  }, []);

  const lockMyHoleCards = useCallback((cards: PlayingCard[]) => {
    if (cards.length !== 2) return;
    setState((prev) => {
      if (!prev.activeTableId || !prev.activeSeatPlayerId) return prev;
      return {
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== prev.activeTableId) return t;
          return {
            ...t,
            seats: t.seats.map((s) =>
              s.id === prev.activeSeatPlayerId
                ? { ...s, holeCards: cards, locked: true }
                : s,
            ),
          };
        }),
      };
    });
  }, []);

  const addDemoFriendToTable = useCallback(() => {
    setState((prev) => {
      if (!prev.activeTableId) return prev;
      const table = prev.tables.find((t) => t.id === prev.activeTableId);
      if (!table || table.seats.length >= table.maxSeats) return prev;

      const existingNames = new Set(table.seats.map((s) => s.name.toLowerCase()));
      const nextFriend =
        DEMO_FRIENDS.find((f) => !existingNames.has(f.name.toLowerCase())) ?? {
          name: `Player ${table.seats.length + 1}`,
          university: table.campus,
        };

      const usedCards = table.seats.flatMap((s) => s.holeCards);
      const dealt = dealRandomHoleCards(usedCards);

      const newSeat: SeatedPlayer = {
        id: createUuid(),
        name: nextFriend.name,
        university: nextFriend.university,
        holeCards: dealt,
        locked: true,
        joinedViaQr: true,
      };

      return {
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === table.id ? { ...t, seats: [...t.seats, newSeat] } : t,
        ),
      };
    });
  }, []);

  const setActiveTableClip = useCallback(
    (uri: string | undefined, durationSec?: number) => {
      setState((prev) => {
        if (!prev.activeTableId) return prev;
        return {
          ...prev,
          tables: prev.tables.map((t) =>
            t.id === prev.activeTableId
              ? { ...t, activeClipUri: uri, activeClipDurationSec: durationSec }
              : t,
          ),
        };
      });
    },
    [],
  );

  const revealHandAndLog = useCallback(
    async (
      boardCards: PlayingCard[],
      note?: string,
    ): Promise<LoggedHand | null> => {
      if (!activeTable || boardCards.length !== 5) return null;

      // Ensure every seated player has 2 cards to evaluate
      const lockedPlayers = activeTable.seats.filter(
        (s) => s.locked && s.holeCards.length === 2,
      );
      if (lockedPlayers.length === 0) return null;

      const outcome = determineHandWinners(
        boardCards,
        lockedPlayers.map((s) => ({
          id: s.id,
          name: s.name,
          university: s.university,
          holeCards: s.holeCards,
        })),
      );

      const primaryWinner = outcome.winners[0];
      let aiSummary = note?.trim()
        ? `${outcome.headline}. ${note.trim()}`
        : `${primaryWinner.name} (${primaryWinner.university.toUpperCase()}) takes down Hand #${activeTable.handNumber} with ${primaryWinner.evaluation.detail} at ${activeTable.title}.`;

      // Try Supabase Edge Function analyze-hand for AI broadcast summary
      const edgeRes = await invokeAnalyzeHandEdge({
        tableTitle: activeTable.title,
        transcript: note,
        boardCards,
        players: outcome.results.map((r) => ({
          name: r.name,
          university: r.university,
          cards: r.holeCards,
          handRank: r.evaluation.rankName,
        })),
        winnerName: primaryWinner.name,
        winnerUniversity: primaryWinner.university,
        winnerHandRank: primaryWinner.evaluation.rankName,
      });

      if (edgeRes?.aiSummary) {
        aiSummary = edgeRes.aiSummary;
      }

      const handId = createUuid();
      const revealedHand: LoggedHand = {
        id: handId,
        tableId: activeTable.id,
        tableTitle: activeTable.title,
        tableMode: activeTable.mode,
        campus: activeTable.campus,
        location: activeTable.location,
        handNumber: activeTable.handNumber,
        boardCards,
        players: outcome.results.map((r) => ({
          name: r.name,
          university: r.university,
          cards: r.holeCards,
          handRank: r.evaluation.rankName,
          detail: r.evaluation.detail,
          isWinner: r.isWinner,
        })),
        winnerName: primaryWinner.name,
        winnerUniversity: primaryWinner.university,
        winnerHandRank: primaryWinner.evaluation.rankName,
        aiSummary,
        clipUri: activeTable.activeClipUri,
        reactions: { fire: 1, skull: 0 },
        userReactions: { fire: true },
        revealedAt: new Date().toISOString(),
      };

      // Advance table to next hand and deal fresh locked demo cards for friends
      setState((prev) => ({
        ...prev,
        hands: [revealedHand, ...prev.hands],
        tables: prev.tables.map((t) => {
          if (t.id !== activeTable.id) return t;
          const used: PlayingCard[] = [];
          const refreshedSeats = t.seats.map((seat) => {
            const fresh = dealRandomHoleCards(used);
            used.push(...fresh);
            return {
              ...seat,
              holeCards: fresh,
              locked: true,
            };
          });
          return {
            ...t,
            handNumber: t.handNumber + 1,
            activeClipUri: undefined,
            activeClipDurationSec: undefined,
            seats: refreshedSeats,
          };
        }),
      }));

      void syncHandRevealToSupabase(revealedHand);
      return revealedHand;
    },
    [activeTable],
  );

  const toggleHandReaction = useCallback(
    (handId: string, emoji: "fire" | "skull") => {
      setState((prev) => ({
        ...prev,
        hands: prev.hands.map((h) => {
          if (h.id !== handId) return h;
          const already = Boolean(h.userReactions[emoji]);
          return {
            ...h,
            reactions: {
              ...h.reactions,
              [emoji]: Math.max(0, h.reactions[emoji] + (already ? -1 : 1)),
            },
            userReactions: {
              ...h.userReactions,
              [emoji]: !already,
            },
          };
        }),
      }));
    },
    [],
  );

  const togglePublicGameRsvp = useCallback(
    (gameId: string) => {
      const me = { name: state.profile.name, university: state.profile.campus };
      setState((prev) => ({
        ...prev,
        publicGames: prev.publicGames.map((g) => {
          if (g.id !== gameId) return g;
          const exists = g.rsvps.some(
            (r) => r.name.toLowerCase() === me.name.toLowerCase(),
          );
          if (exists) {
            return {
              ...g,
              rsvps: g.rsvps.filter(
                (r) => r.name.toLowerCase() !== me.name.toLowerCase(),
              ),
            };
          }
          if (g.rsvps.length >= g.maxSeats) return g;
          return { ...g, rsvps: [...g.rsvps, me] };
        }),
      }));
    },
    [state.profile],
  );

  const resetDemoData = useCallback(async () => {
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    setState(createInitialSeedState());
  }, []);

  const value: AppStateContextValue = {
    state,
    hydrated,
    syncMode: isSupabaseConfigured ? "live" : "local",
    activeTable,
    activeSeat,
    completeOnboarding,
    reopenOnboarding,
    updateProfile,
    hostTable,
    openExistingTableAsHost,
    joinTableByCode,
    leaveActiveTable,
    lockMyHoleCards,
    addDemoFriendToTable,
    setActiveTableClip,
    revealHandAndLog,
    toggleHandReaction,
    togglePublicGameRsvp,
    resetDemoData,
  };

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return ctx;
}
