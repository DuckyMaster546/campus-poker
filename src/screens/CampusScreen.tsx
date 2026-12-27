import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CardBadge } from "../components/CardBadge";
import { RecapCardModal } from "../components/RecapCardModal";
import { ReelsHudModal } from "../components/ReelsHudModal";
import { SectionTitle, StatusBanner } from "../components/UIPrimitives";
import {
  computeCampusLeaderboards,
  computeRivalryStats,
  HIGHLIGHT_TYPE_LABEL,
} from "../lib/awards";
import { computeGreedySettlement, formatUnits } from "../lib/settlement";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_IDS, CAMPUS_META, COLORS } from "../theme";
import type { Highlight, PokerSession, ReactionKey } from "../types";
import { QuickTipBanner } from "../components/QuickTipBanner";

type BoardTab = "heater" | "atm" | "highlights";

const REACTIONS: { key: ReactionKey; emoji: string }[] = [
  { key: "fire", emoji: "🔥" },
  { key: "skull", emoji: "💀" },
  { key: "clown", emoji: "🤡" },
];

export function CampusScreen() {
  const {
    data,
    setSelectedCampus,
    toggleHighlightReaction,
    resetDemoData,
  } = useAppState();

  const [boardTab, setBoardTab] = useState<BoardTab>("heater");
  const [recapSession, setRecapSession] = useState<PokerSession | null>(null);
  const [reelsHighlight, setReelsHighlight] = useState<Highlight | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const selectedCampus = data.selectedCampus;
  const campusMeta = CAMPUS_META[selectedCampus];

  const leaderboards = useMemo(
    () =>
      computeCampusLeaderboards(
        selectedCampus,
        data.sessions,
        data.highlights,
      ),
    [selectedCampus, data.sessions, data.highlights],
  );

  const rivalry = useMemo(
    () => computeRivalryStats(data.sessions, data.highlights),
    [data.sessions, data.highlights],
  );

  const campusSessions = useMemo(
    () => data.sessions.filter((s) => s.campus === selectedCampus),
    [data.sessions, selectedCampus],
  );

  const campusHighlights = useMemo(
    () => data.highlights.filter((h) => h.campus === selectedCampus),
    [data.highlights, selectedCampus],
  );

  const activeBoardRows = useMemo(() => {
    if (boardTab === "heater") return leaderboards.biggestHeater;
    if (boardTab === "atm") return leaderboards.atmAward;
    return leaderboards.mostHighlights;
  }, [boardTab, leaderboards]);

  const totalRivalryPts = Math.max(1, rivalry.ucla.score + rivalry.usc.score);
  const uclaPct = Math.round((rivalry.ucla.score / totalRivalryPts) * 100);

  const handleReset = async () => {
    await resetDemoData();
    setToast("Demo data restored to fresh UCLA & SoCal defaults!");
    setTimeout(() => setToast(null), 2600);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <StatusBanner message={toast} />

        <QuickTipBanner tab="campus" />

        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>Campus Hub</Text>
            <Text style={styles.screenSub}>
              {campusMeta.fullName} · {campusMeta.mascot}
            </Text>
          </View>
          <View
            style={[
              styles.campusCountPill,
              { backgroundColor: campusMeta.badgeBg, borderColor: campusMeta.accent },
            ]}
          >
            <Text style={[styles.campusCountText, { color: campusMeta.accent }]}>
              {campusSessions.length} tables · {campusHighlights.length} clips
            </Text>
          </View>
        </View>

        {/* Campus Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.campusRow}
        >
          {CAMPUS_IDS.map((cid) => {
            const meta = CAMPUS_META[cid];
            const active = cid === selectedCampus;
            return (
              <Pressable
                key={cid}
                onPress={() => setSelectedCampus(cid)}
                style={[
                  styles.campusBtn,
                  active && {
                    borderColor: meta.accent,
                    backgroundColor: meta.badgeBg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.campusBtnText,
                    active && { color: meta.accent },
                  ]}
                >
                  {meta.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* UCLA vs USC Rivalry Card */}
        <View style={styles.rivalryCard}>
          <View style={styles.rivalryTop}>
            <Text style={styles.rivalryKicker}>🏆 CROSS-CAMPUS RIVALRY CUP</Text>
            <Text style={styles.rivalryLeader}>
              {rivalry.leader === "ucla"
                ? "UCLA Leads"
                : rivalry.leader === "usc"
                  ? "USC Leads"
                  : "All Tied"}
            </Text>
          </View>

          <View style={styles.rivalryScoreRow}>
            <View style={styles.rivalrySide}>
              <Text style={[styles.rivalrySchool, { color: CAMPUS_META.ucla.accent }]}>
                UCLA
              </Text>
              <Text style={styles.rivalryPoints}>{rivalry.ucla.score} pts</Text>
              <Text style={styles.rivalryBreakdown}>
                {rivalry.ucla.sessions} games · {rivalry.ucla.highlights} moments
              </Text>
            </View>

            <Text style={styles.vsBadge}>VS</Text>

            <View style={[styles.rivalrySide, { alignItems: "flex-end" }]}>
              <Text style={[styles.rivalrySchool, { color: CAMPUS_META.usc.accent }]}>
                USC
              </Text>
              <Text style={styles.rivalryPoints}>{rivalry.usc.score} pts</Text>
              <Text style={styles.rivalryBreakdown}>
                {rivalry.usc.sessions} games · {rivalry.usc.highlights} moments
              </Text>
            </View>
          </View>

          <View style={styles.tugTrack}>
            <View style={[styles.tugUcla, { width: `${uclaPct}%` }]} />
            <View style={[styles.tugUsc, { width: `${100 - uclaPct}%` }]} />
          </View>
          <Text style={styles.rivalryFormula}>
            10 pts / session · 5 pts / highlight · 1 pt / reaction
          </Text>
        </View>

        {/* Fun Non-Toxic Leaderboards */}
        <View style={styles.boardCard}>
          <SectionTitle
            title={`${campusMeta.name} Leaderboards`}
            subtitle="Live stats computed from logged sessions & highlights"
          />

          <View style={styles.boardTabs}>
            {(
              [
                { key: "heater", label: "🔥 Heater" },
                { key: "atm", label: "🏧 ATM" },
                { key: "highlights", label: "🎬 Highlights" },
              ] as const
            ).map((tab) => {
              const active = boardTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setBoardTab(tab.key)}
                  style={[styles.boardTabBtn, active && styles.boardTabBtnActive]}
                >
                  <Text
                    style={[
                      styles.boardTabText,
                      active && styles.boardTabTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeBoardRows.length === 0 ? (
            <Text style={styles.emptyText}>
              Log a session or highlight for {campusMeta.name} to populate this board.
            </Text>
          ) : (
            <View style={styles.boardList}>
              {activeBoardRows.map((row, idx) => (
                <View key={row.playerName} style={styles.boardRow}>
                  <Text style={styles.boardRank}>
                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.boardName}>{row.playerName}</Text>
                    <Text style={styles.boardSub}>{row.subtitle}</Text>
                  </View>
                  <Text
                    style={[
                      styles.boardVal,
                      boardTab === "heater" && {
                        color:
                          row.value > 0
                            ? COLORS.emerald
                            : row.value < 0
                              ? COLORS.crimson
                              : COLORS.textSecondary,
                      },
                      boardTab === "atm" && { color: COLORS.gold },
                      boardTab === "highlights" && { color: COLORS.sky },
                    ]}
                  >
                    {boardTab === "heater"
                      ? `${row.value > 0 ? "+" : ""}${row.value.toLocaleString("en-US")}`
                      : boardTab === "atm"
                        ? `${row.value} buy-ins`
                        : `${row.value} clips`}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Campus Feed: Highlights */}
        <SectionTitle
          title={`${campusMeta.name} Highlight Feed`}
          subtitle="Tap reactions — saved locally on device"
        />

        {campusHighlights.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No highlights posted at {campusMeta.name} yet. Log one from the Game tab!
            </Text>
          </View>
        ) : (
          <View style={styles.feedGap}>
            {campusHighlights.map((h) => (
              <View key={h.id} style={styles.feedCard}>
                <View style={styles.feedTop}>
                  <View style={styles.feedAuthorRow}>
                    <Text style={styles.feedAuthor}>{h.playerName}</Text>
                    <View style={styles.typePill}>
                      <Text style={styles.typePillText}>
                        {HIGHLIGHT_TYPE_LABEL[h.type]}
                      </Text>
                    </View>
                  </View>
                  {h.cards.length > 0 ? (
                    <View style={styles.cardsRow}>
                      {h.cards.map((c, idx) => (
                        <CardBadge key={idx} card={c} size="sm" />
                      ))}
                    </View>
                  ) : null}
                </View>

                <Text style={styles.feedCaption}>{h.caption}</Text>

                <View style={styles.feedFooter}>
                  <View style={styles.reactionRow}>
                    {REACTIONS.map((r) => {
                      const active = Boolean(h.userReacted?.[r.key]);
                      return (
                        <Pressable
                          key={r.key}
                          onPress={() => toggleHighlightReaction(h.id, r.key)}
                          style={[
                            styles.reactionBtn,
                            active && styles.reactionBtnActive,
                          ]}
                        >
                          <Text style={styles.reactionText}>
                            {r.emoji} {h.reactions[r.key]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={styles.feedFooterRight}>
                    {h.potSize ? (
                      <Text style={styles.potTag}>
                        Pot {h.potSize.toLocaleString("en-US")}
                      </Text>
                    ) : null}
                    <Pressable
                      onPress={() => setReelsHighlight(h)}
                      style={styles.reelsBtn}
                    >
                      <Ionicons name="videocam-outline" size={13} color={COLORS.violet} />
                      <Text style={styles.reelsBtnText}>Reels HUD</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Recent Session Recaps */}
        <SectionTitle
          title={`${campusMeta.name} Recent Tables`}
          subtitle="Open any session's 9:16 Story Recap Card"
        />

        <View style={styles.feedGap}>
          {campusSessions.map((s) => {
            const sum = computeGreedySettlement(s.players);
            const winner = sum.playerResults[0];
            return (
              <View key={s.id} style={styles.sessionRecapCard}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={styles.sessionTitle}>{s.title}</Text>
                  <Text style={styles.sessionMeta}>
                    📍 {s.location} · {s.players.length} players
                  </Text>
                  {winner ? (
                    <Text style={styles.sessionWinner}>
                      🔥 Top stack: {winner.name} (
                      {formatUnits(winner.net, s.mode, true)})
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => setRecapSession(s)}
                  style={styles.recapBtn}
                >
                  <Ionicons name="sparkles" size={14} color="#052E16" />
                  <Text style={styles.recapBtnText}>Recap</Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        {/* Demo Reset Footer */}
        <View style={styles.footerCard}>
          <Text style={styles.footerText}>
            Campus Poker is a play-chips social ledger built for college home games and club nights.
          </Text>
          <Pressable onPress={handleReset} style={styles.resetBtn}>
            <Ionicons name="refresh-outline" size={15} color={COLORS.textSecondary} />
            <Text style={styles.resetBtnText}>Reset Demo Data</Text>
          </Pressable>
        </View>
      </ScrollView>

      <ReelsHudModal
        visible={Boolean(reelsHighlight)}
        highlight={reelsHighlight}
        onClose={() => setReelsHighlight(null)}
      />

      {recapSession ? (
        <RecapCardModal
          visible={Boolean(recapSession)}
          session={recapSession}
          highlights={data.highlights}
          onClose={() => setRecapSession(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  screenSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  campusCountPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  campusCountText: {
    fontSize: 11,
    fontWeight: "800",
  },
  campusRow: {
    gap: 8,
    paddingVertical: 2,
  },
  campusBtn: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  campusBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "800",
  },
  rivalryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 16,
    gap: 10,
  },
  rivalryTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rivalryKicker: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  rivalryLeader: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "800",
  },
  rivalryScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rivalrySide: {
    flex: 1,
  },
  rivalrySchool: {
    fontSize: 18,
    fontWeight: "900",
  },
  rivalryPoints: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 2,
  },
  rivalryBreakdown: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  vsBadge: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: "900",
    paddingHorizontal: 10,
  },
  tugTrack: {
    flexDirection: "row",
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: COLORS.surfaceSubtle,
  },
  tugUcla: {
    backgroundColor: CAMPUS_META.ucla.accent,
  },
  tugUsc: {
    backgroundColor: CAMPUS_META.usc.accent,
  },
  rivalryFormula: {
    color: COLORS.textMuted,
    fontSize: 11,
    textAlign: "center",
  },
  boardCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 12,
  },
  boardTabs: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 11,
    padding: 4,
  },
  boardTabBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 8,
  },
  boardTabBtnActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  boardTabText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  boardTabTextActive: {
    color: COLORS.text,
  },
  boardList: {
    gap: 8,
  },
  boardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  boardRank: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "800",
    width: 28,
    textAlign: "center",
  },
  boardName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  boardSub: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  boardVal: {
    fontSize: 14,
    fontWeight: "800",
  },
  feedGap: {
    gap: 10,
  },
  feedCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 9,
  },
  feedTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  feedAuthorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  feedAuthor: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  typePill: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  typePillText: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: "700",
  },
  cardsRow: {
    flexDirection: "row",
    gap: 4,
  },
  feedCaption: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
  },
  feedFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  reactionRow: {
    flexDirection: "row",
    gap: 8,
  },
  reactionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  reactionBtnActive: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: COLORS.emerald,
  },
  reactionText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  feedFooterRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  reelsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.violetSoft,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.4)",
  },
  reelsBtnText: {
    color: COLORS.violet,
    fontSize: 11,
    fontWeight: "800",
  },
  potTag: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "700",
  },
  sessionRecapCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  sessionTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  sessionMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
  sessionWinner: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
  },
  recapBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  recapBtnText: {
    color: "#052E16",
    fontSize: 12,
    fontWeight: "800",
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  footerCard: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    alignItems: "center",
    gap: 10,
    marginTop: 6,
  },
  footerText: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 17,
  },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resetBtnText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
});
