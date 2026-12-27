import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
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
  deriveDisplayNameFromEmail,
  resolveEduEmail,
} from "../lib/eduDomain";
import {
  dealRandomHoleCards,
  determineHandWinners,
  type HandShowdownOutcome,
} from "../lib/pokerEvaluator";
import {
  createUuid,
  fetchProfileFromSupabase,
  generateJoinCode,
  invokeAnalyzeHandEdge,
  isSupabaseConfigured,
  normalizeJoinCode,
  sendEduOtp,
  signOutSupabase,
  supabase,
  syncHandRevealToSupabase,
  syncInviteToSupabase,
  syncSeatToSupabase,
  syncTableToSupabase,
  updateHandClipUrlInSupabase,
  upsertProfileToSupabase,
  verifyEduOtp,
} from "../lib/supabase";
import {
  inferClipMediaType,
  isPlayableClipUri,
  uploadTableClip,
} from "../lib/videoStorage";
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

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface AppStateContextValue {
  state: PersistedAppState;
  hydrated: boolean;
  syncMode: "live" | "local";
  isAuthenticated: boolean;
  uploadingClip: boolean;
  activeTable: LiveTable | null;
  activeSeat: SeatedPlayer | null;
  completeOnboarding: (name: string, campus: CampusId) => void;
  reopenOnboarding: () => void;
  updateProfile: (name: string, campus: CampusId) => void;
  sendEduCode: (rawEmail: string) => Promise<AuthActionResult>;
  verifyEduCode: (rawEmail: string, code: string) => Promise<AuthActionResult>;
  previewEduVerifiedDemo: (rawEmail: string) => AuthActionResult;
  signOut: () => Promise<void>;
  hostTable: (input: HostTableInput) => LiveTable;
  openExistingTableAsHost: (tableId: string) => void;
  joinTableByCode: (code: string) => JoinTableResult;
  leaveActiveTable: () => void;
  lockMyHoleCards: (cards: PlayingCard[]) => void;
  addDemoFriendToTable: () => void;
  setActiveTableClip: (
    uri: string | undefined,
    durationSec?: number,
    mimeType?: string,
  ) => void;
  attachHandClip: (
    handId: string,
    localUri: string,
    mimeType?: string,
  ) => Promise<LoggedHand | null>;
  revealHandAndLog: (
    boardCards: PlayingCard[],
    note?: string,
    options?: RevealHandOptions,
  ) => Promise<LoggedHand | null>;
  toggleHandReaction: (handId: string, emoji: "fire" | "skull") => void;
  togglePublicGameRsvp: (gameId: string) => void;
  resetDemoData: () => Promise<void>;
}

export interface RevealHandOptions {
  // Players who folded (AI-detected or host-marked) — excluded from the showdown.
  foldedPlayers?: string[];
  // AI vision play-by-play to store with the hand.
  actionLog?: string[];
  potEstimate?: string;
  // AI vision broadcast summary; used instead of a second commentary call.
  aiSummary?: string;
  visionUsed?: boolean;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedAppState>(() =>
    createInitialSeedState(),
  );
  const [hydrated, setHydrated] = useState(false);
  const [authSession, setAuthSession] = useState<Session | null>(null);
  const [uploadingClip, setUploadingClip] = useState(false);

  // 1. Hydrate local AsyncStorage state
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

  // 2. Persist state to AsyncStorage
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state, hydrated]);

  // 3. Hydrate Supabase Auth session & subscribe to auth state changes
  const hydrateProfileFromSession = useCallback(async (session: Session) => {
    const user = session.user;
    const email = user.email ?? "";
    const resolved = resolveEduEmail(email);
    const remote = await fetchProfileFromSupabase(user.id);

    const campus: CampusId =
      remote?.university ?? resolved.campus ?? "ucla";
    const eduVerified = Boolean(remote?.edu_verified || resolved.valid);
    const displayName =
      remote?.display_name ||
      (typeof user.user_metadata?.display_name === "string" &&
      user.user_metadata.display_name.trim()
        ? user.user_metadata.display_name.trim()
        : deriveDisplayNameFromEmail(email));

    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        userId: user.id,
        email: email || prev.profile.email,
        name: displayName || prev.profile.name,
        campus,
        eduVerified,
      },
    }));
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setAuthSession(data.session ?? null);
        if (data.session) {
          void hydrateProfileFromSession(data.session);
        }
      })
      .catch(() => {});

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;
        setAuthSession(session ?? null);
        if (session) {
          void hydrateProfileFromSession(session);
        }
      },
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [hydrateProfileFromSession]);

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
    setState((prev) => {
      const nextProfile = {
        ...prev.profile,
        name: cleanName,
        campus: prev.profile.eduVerified ? prev.profile.campus : campus,
      };
      if (nextProfile.userId) {
        void upsertProfileToSupabase({
          id: nextProfile.userId,
          display_name: nextProfile.name,
          email: nextProfile.email ?? null,
          university: nextProfile.campus,
          edu_verified: Boolean(nextProfile.eduVerified),
        });
      }
      return {
        ...prev,
        profile: nextProfile,
        hasCompletedOnboarding: true,
      };
    });
  }, []);

  const reopenOnboarding = useCallback(() => {
    setState((prev) => ({ ...prev, hasCompletedOnboarding: false }));
  }, []);

  const updateProfile = useCallback((name: string, campus: CampusId) => {
    const cleanName = name.trim() || "Player";
    setState((prev) => {
      const nextProfile = {
        ...prev.profile,
        name: cleanName,
        campus,
      };
      if (nextProfile.userId) {
        void upsertProfileToSupabase({
          id: nextProfile.userId,
          display_name: nextProfile.name,
          email: nextProfile.email ?? null,
          university: nextProfile.campus,
          edu_verified: Boolean(nextProfile.eduVerified),
        });
      }
      return {
        ...prev,
        profile: nextProfile,
      };
    });
  }, []);

  const sendEduCode = useCallback(
    async (rawEmail: string): Promise<AuthActionResult> => {
      const resolved = resolveEduEmail(rawEmail);
      if (!resolved.valid || !resolved.campus) {
        return { ok: false, error: resolved.error ?? "Invalid .edu email." };
      }
      const res = await sendEduOtp(
        resolved.normalizedEmail,
        state.profile.name,
      );
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      return { ok: true };
    },
    [state.profile.name],
  );

  const verifyEduCode = useCallback(
    async (rawEmail: string, code: string): Promise<AuthActionResult> => {
      const resolved = resolveEduEmail(rawEmail);
      if (!resolved.valid || !resolved.campus) {
        return { ok: false, error: resolved.error ?? "Invalid .edu email." };
      }
      const cleanCode = code.replace(/\D/g, "");
      if (cleanCode.length !== 6) {
        return { ok: false, error: "Enter the 6-digit code from your email." };
      }

      const res = await verifyEduOtp(resolved.normalizedEmail, cleanCode);
      if (!res.ok || !res.session) {
        return {
          ok: false,
          error: res.error ?? "Code verification failed. Try again.",
        };
      }

      const userId = res.session.user.id;
      const displayName =
        state.profile.name.trim() ||
        deriveDisplayNameFromEmail(resolved.normalizedEmail);

      await upsertProfileToSupabase({
        id: userId,
        display_name: displayName,
        email: resolved.normalizedEmail,
        university: resolved.campus,
        edu_verified: true,
      });

      setAuthSession(res.session);
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          userId,
          email: resolved.normalizedEmail,
          name: displayName,
          campus: resolved.campus!,
          eduVerified: true,
        },
      }));

      return { ok: true };
    },
    [state.profile.name],
  );

  const previewEduVerifiedDemo = useCallback(
    (rawEmail: string): AuthActionResult => {
      const resolved = resolveEduEmail(rawEmail);
      if (!resolved.valid || !resolved.campus) {
        return { ok: false, error: resolved.error ?? "Invalid .edu email." };
      }
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          email: resolved.normalizedEmail,
          campus: resolved.campus!,
          eduVerified: true,
          name:
            prev.profile.name.trim() ||
            deriveDisplayNameFromEmail(resolved.normalizedEmail),
        },
      }));
      return { ok: true };
    },
    [],
  );

  const signOut = useCallback(async () => {
    await signOutSupabase();
    setAuthSession(null);
    setState((prev) => ({
      ...prev,
      profile: {
        name: prev.profile.name,
        campus: prev.profile.campus,
        userId: undefined,
        email: undefined,
        eduVerified: false,
      },
    }));
  }, []);

  const hostTable = useCallback(
    (input: HostTableInput): LiveTable => {
      const id = createUuid();
      const joinCode = generateJoinCode(state.profile.campus);
      const hostName = state.profile.name.trim() || "Host";
      const hostCampus = state.profile.campus;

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
        title:
          input.title.trim() ||
          (input.mode === "tourney" ? "Dorm Tourney" : "Friday Dorm Table"),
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
      if (newPublicListing) {
        void syncInviteToSupabase(newPublicListing);
      }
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
        return {
          ok: false,
          message: "Enter a 6-character table code (e.g. UCL-482).",
        };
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
      const seatObj: SeatedPlayer = existingSeat
        ? { ...existingSeat, university: myUni }
        : {
            id: seatId,
            name: myName,
            university: myUni,
            holeCards: [],
            locked: false,
            joinedViaQr: true,
          };

      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => {
          if (t.id !== found.id) return t;
          if (existingSeat) {
            return {
              ...t,
              seats: t.seats.map((s) => (s.id === existingSeat.id ? seatObj : s)),
            };
          }
          return {
            ...t,
            seats: [...t.seats, seatObj],
          };
        }),
        activeTableId: found.id,
        activeRole: "player",
        activeSeatPlayerId: seatId,
      }));

      void syncSeatToSupabase(found.id, seatObj);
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

      const existingNames = new Set(
        table.seats.map((s) => s.name.toLowerCase()),
      );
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

      void syncSeatToSupabase(table.id, newSeat);

      return {
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === table.id ? { ...t, seats: [...t.seats, newSeat] } : t,
        ),
      };
    });
  }, []);

  const setActiveTableClip = useCallback(
    (uri: string | undefined, durationSec?: number, mimeType?: string) => {
      setState((prev) => {
        if (!prev.activeTableId) return prev;
        return {
          ...prev,
          tables: prev.tables.map((t) =>
            t.id === prev.activeTableId
              ? {
                  ...t,
                  activeClipUri: uri,
                  activeClipDurationSec: durationSec,
                  activeClipMimeType: mimeType,
                }
              : t,
          ),
        };
      });
    },
    [],
  );

  const attachHandClip = useCallback(
    async (
      handId: string,
      localUri: string,
      mimeType?: string,
    ): Promise<LoggedHand | null> => {
      const target = state.hands.find((h) => h.id === handId);
      if (!target) return null;

      setUploadingClip(true);
      try {
        const uploaded = await uploadTableClip({
          localUri,
          sessionId: target.tableId,
          handId: target.id,
          mimeType,
        });

        const updatedHand: LoggedHand = {
          ...target,
          clipUri: uploaded.publicUrl,
          clipMediaType: uploaded.mediaType,
        };

        setState((prev) => ({
          ...prev,
          hands: prev.hands.map((h) => (h.id === handId ? updatedHand : h)),
        }));

        void updateHandClipUrlInSupabase(handId, uploaded.publicUrl);
        return updatedHand;
      } finally {
        setUploadingClip(false);
      }
    },
    [state.hands],
  );

  const revealHandAndLog = useCallback(
    async (
      boardCards: PlayingCard[],
      note?: string,
      options?: RevealHandOptions,
    ): Promise<LoggedHand | null> => {
      if (!activeTable) return null;

      const lockedPlayers = activeTable.seats.filter(
        (s) => s.locked && s.holeCards.length === 2,
      );
      if (lockedPlayers.length === 0) return null;

      const foldedSet = new Set(
        (options?.foldedPlayers ?? []).map((n) => n.trim().toLowerCase()),
      );
      let contenders = lockedPlayers.filter(
        (s) => !foldedSet.has(s.name.trim().toLowerCase()),
      );
      // Never fold everyone out of the hand.
      if (contenders.length === 0) contenders = lockedPlayers;
      const wonByFold = contenders.length === 1 && contenders.length < lockedPlayers.length;

      // Normally the full 5-card board is required; if everyone else folded,
      // the last player standing wins even if the board never ran out.
      if (boardCards.length !== 5 && !(wonByFold && boardCards.length <= 5)) {
        return null;
      }
      if (!wonByFold && boardCards.length < 3) return null;

      let outcome: HandShowdownOutcome | null = null;
      if (!wonByFold) {
        outcome = determineHandWinners(
          boardCards,
          contenders.map((s) => ({
            id: s.id,
            name: s.name,
            university: s.university,
            holeCards: s.holeCards,
          })),
        );
      }

      const primaryWinner = outcome
        ? outcome.winners[0]
        : {
            name: contenders[0].name,
            university: contenders[0].university,
            evaluation: { rankName: "Won by fold", detail: "Everyone else folded" },
          };
      const headline = outcome
        ? outcome.headline
        : `${primaryWinner.name} (${primaryWinner.university.toUpperCase()}) won — everyone else folded`;
      let aiSummary = note?.trim()
        ? `${headline}. ${note.trim()}`
        : `${primaryWinner.name} (${primaryWinner.university.toUpperCase()}) takes down Hand #${activeTable.handNumber} with ${primaryWinner.evaluation.detail} at ${activeTable.title}.`;

      const handId = createUuid();

      // Upload clip to Supabase Storage (or keep local URI in Demo mode) in parallel with AI summary
      setUploadingClip(Boolean(activeTable.activeClipUri && isPlayableClipUri(activeTable.activeClipUri)));
      let finalClipUri = activeTable.activeClipUri;
      let finalClipMediaType = activeTable.activeClipUri
        ? inferClipMediaType(activeTable.activeClipUri, activeTable.activeClipMimeType)
        : undefined;

      try {
        const [edgeRes, uploadRes] = await Promise.all([
          invokeAnalyzeHandEdge({
            tableTitle: activeTable.title,
            transcript: note,
            boardCards,
            players: (outcome
              ? outcome.results
              : contenders.map((s) => ({
                  name: s.name,
                  university: s.university,
                  holeCards: s.holeCards,
                  evaluation: { rankName: "Won by fold" },
                }))
            ).map((r) => ({
              name: r.name,
              university: r.university,
              cards: r.holeCards,
              handRank: r.evaluation.rankName,
            })),
            winnerName: primaryWinner.name,
            winnerUniversity: primaryWinner.university,
            winnerHandRank: primaryWinner.evaluation.rankName,
          }),
          activeTable.activeClipUri && isPlayableClipUri(activeTable.activeClipUri)
            ? uploadTableClip({
                localUri: activeTable.activeClipUri,
                sessionId: activeTable.id,
                handId,
                mimeType: activeTable.activeClipMimeType,
              })
            : Promise.resolve(null),
        ]);

        if (options?.aiSummary?.trim()) {
          // Keep the AI video vision broadcast summary from the analysis step.
          aiSummary = options.aiSummary.trim();
        } else if (edgeRes?.aiSummary) {
          aiSummary = edgeRes.aiSummary;
        }
        if (uploadRes) {
          finalClipUri = uploadRes.publicUrl;
          finalClipMediaType = uploadRes.mediaType;
        }
      } finally {
        setUploadingClip(false);
      }

      const revealedHand: LoggedHand = {
        id: handId,
        tableId: activeTable.id,
        tableTitle: activeTable.title,
        tableMode: activeTable.mode,
        campus: activeTable.campus,
        location: activeTable.location,
        handNumber: activeTable.handNumber,
        boardCards,
        players: [
          ...(outcome
            ? outcome.results.map((r) => ({
                name: r.name,
                university: r.university,
                cards: r.holeCards,
                handRank: r.evaluation.rankName,
                detail: r.evaluation.detail,
                isWinner: r.isWinner,
              }))
            : contenders.map((s) => ({
                name: s.name,
                university: s.university,
                cards: s.holeCards,
                handRank: "Won by fold",
                detail: "Everyone else folded",
                isWinner: true,
              }))),
          ...lockedPlayers
            .filter((s) => !contenders.includes(s))
            .map((s) => ({
              name: s.name,
              university: s.university,
              cards: s.holeCards,
              handRank: "Folded",
              detail: "Folded",
              isWinner: false,
              folded: true,
            })),
        ],
        winnerName: primaryWinner.name,
        winnerUniversity: primaryWinner.university,
        winnerHandRank: primaryWinner.evaluation.rankName,
        aiSummary,
        actionLog: options?.actionLog?.length ? options.actionLog : undefined,
        potEstimate: options?.potEstimate?.trim() || undefined,
        visionUsed: options?.visionUsed || undefined,
        clipUri: finalClipUri,
        clipMediaType: finalClipMediaType,
        reactions: { fire: 1, skull: 0 },
        userReactions: { fire: true },
        revealedAt: new Date().toISOString(),
      };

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
            activeClipMimeType: undefined,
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
          const nextListing = exists
            ? {
                ...g,
                rsvps: g.rsvps.filter(
                  (r) => r.name.toLowerCase() !== me.name.toLowerCase(),
                ),
              }
            : g.rsvps.length >= g.maxSeats
              ? g
              : { ...g, rsvps: [...g.rsvps, me] };
          void syncInviteToSupabase(nextListing);
          return nextListing;
        }),
      }));
    },
    [state.profile],
  );

  const resetDemoData = useCallback(async () => {
    await signOutSupabase();
    setAuthSession(null);
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
    setState(createInitialSeedState());
  }, []);

  const value: AppStateContextValue = {
    state,
    hydrated,
    syncMode: isSupabaseConfigured ? "live" : "local",
    isAuthenticated: Boolean(authSession?.user || state.profile.eduVerified),
    uploadingClip,
    activeTable,
    activeSeat,
    completeOnboarding,
    reopenOnboarding,
    updateProfile,
    sendEduCode,
    verifyEduCode,
    previewEduVerifiedDemo,
    signOut,
    hostTable,
    openExistingTableAsHost,
    joinTableByCode,
    leaveActiveTable,
    lockMyHoleCards,
    addDemoFriendToTable,
    setActiveTableClip,
    attachHandClip,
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
