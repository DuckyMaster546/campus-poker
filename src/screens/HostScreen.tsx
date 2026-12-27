import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { QuickTipBanner } from "../components/QuickTipBanner";
import {
  copyText,
  SectionTitle,
  shareTextNative,
  StatusBanner,
} from "../components/UIPrimitives";
import {
  computeAverageStack,
  formatClock,
  formatInviteText,
} from "../lib/tournament";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_IDS, CAMPUS_META, COLORS, type CampusId } from "../theme";
import type { BlindLevel, LedgerMode } from "../types";

export function HostScreen() {
  const {
    data,
    createInvite,
    toggleInviteRsvp,
    addGuestToInvite,
    toggleTournamentRunning,
    skipTournamentLevel,
    resetTournamentTimer,
    recordKnockout,
    addTournamentEntrant,
    updateBlindLevel,
    addBlindLevel,
    removeBlindLevel,
  } = useAppState();

  const [subTab, setSubTab] = useState<"invites" | "tournament">("invites");
  const [toast, setToast] = useState<string | null>(null);
  const [guestDraftByInvite, setGuestDraftByInvite] = useState<Record<string, string>>({});

  // Create Invite modal state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [invTitle, setInvTitle] = useState("");
  const [invCampus, setInvCampus] = useState<CampusId>("ucla");
  const [invLocation, setInvLocation] = useState("Boelter / De Neve");
  const [invDateTime, setInvDateTime] = useState("Fri · 9:00 PM PST");
  const [invMaxSeats, setInvMaxSeats] = useState("8");
  const [invMode, setInvMode] = useState<LedgerMode>("play_chips");
  const [invChips, setInvChips] = useState("1000");
  const [invNotes, setInvNotes] = useState("");

  // Edit blind level modal
  const [editingLevel, setEditingLevel] = useState<BlindLevel | null>(null);
  const [sbDraft, setSbDraft] = useState("");
  const [bbDraft, setBbDraft] = useState("");
  const [anteDraft, setAnteDraft] = useState("");
  const [durDraft, setDurDraft] = useState("");

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const handleCreateInvite = () => {
    createInvite({
      title: invTitle || "Dorm Poker Night",
      campus: invCampus,
      location: invLocation || "De Neve Lounge",
      dateTimeLabel: invDateTime || "Tonight · 9:00 PM",
      maxSeats: Number(invMaxSeats.replace(/[^0-9]/g, "")) || 8,
      mode: invMode,
      startingChips: Number(invChips.replace(/[^0-9]/g, "")) || 1000,
      notes: invNotes,
    });
    setShowInviteModal(false);
    setInvTitle("");
    setInvNotes("");
    flashToast("Invite created! Share it in the dorm group chat.");
  };

  const openLevelEditor = (lvl: BlindLevel) => {
    setEditingLevel(lvl);
    setSbDraft(String(lvl.smallBlind));
    setBbDraft(String(lvl.bigBlind));
    setAnteDraft(String(lvl.ante));
    setDurDraft(String(lvl.durationMinutes));
  };

  const saveLevelEdit = () => {
    if (!editingLevel) return;
    updateBlindLevel(editingLevel.id, {
      smallBlind: Number(sbDraft) || editingLevel.smallBlind,
      bigBlind: Number(bbDraft) || editingLevel.bigBlind,
      ante: Number(anteDraft) || 0,
      durationMinutes: Number(durDraft) || editingLevel.durationMinutes,
    });
    setEditingLevel(null);
    flashToast(`Updated Level ${editingLevel.level}`);
  };

  const t = data.tournament;
  const currentLevel = t.levels[t.currentLevelIndex] ?? t.levels[0];
  const nextLevel = t.levels[t.currentLevelIndex + 1] ?? null;
  const avgStack = computeAverageStack(
    t.startingStack,
    t.totalEntrants,
    t.playersRemaining,
  );

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <StatusBanner message={toast} />

        <QuickTipBanner tab="host" />

        <View style={styles.headerRow}>
          <Text style={styles.screenTitle}>Host &amp; Tourney</Text>
          {subTab === "invites" ? (
            <Pressable
              onPress={() => setShowInviteModal(true)}
              style={styles.createPillBtn}
            >
              <Ionicons name="add" size={16} color="#052E16" />
              <Text style={styles.createPillText}>Host Game</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Sub-tab toggle */}
        <View style={styles.segmented}>
          <Pressable
            onPress={() => setSubTab("invites")}
            style={[styles.segBtn, subTab === "invites" && styles.segBtnActive]}
          >
            <Text
              style={[
                styles.segText,
                subTab === "invites" && styles.segTextActive,
              ]}
            >
              🎟️ Game Invites
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSubTab("tournament")}
            style={[styles.segBtn, subTab === "tournament" && styles.segBtnActive]}
          >
            <Text
              style={[
                styles.segText,
                subTab === "tournament" && styles.segTextActive,
              ]}
            >
              ⏱️ Blind Timer
            </Text>
          </Pressable>
        </View>

        {subTab === "invites" ? (
          <View style={styles.listGap}>
            {data.invites.map((inv) => {
              const campus = CAMPUS_META[inv.campus];
              const isFull = inv.rsvps.length >= inv.maxSeats;
              const pct = Math.min(100, Math.round((inv.rsvps.length / inv.maxSeats) * 100));
              const guestDraft = guestDraftByInvite[inv.id] ?? "";

              return (
                <View key={inv.id} style={styles.inviteCard}>
                  <View style={styles.inviteTopRow}>
                    <View
                      style={[
                        styles.campusTag,
                        { backgroundColor: campus.badgeBg, borderColor: campus.accent },
                      ]}
                    >
                      <Text style={[styles.campusTagText, { color: campus.accent }]}>
                        {campus.name}
                      </Text>
                    </View>
                    <Text style={styles.modeLabel}>
                      {inv.mode === "play_chips" ? "Play Chips" : "Friendly Ledger"} ·{" "}
                      {inv.startingChips.toLocaleString("en-US")} stack
                    </Text>
                  </View>

                  <Text style={styles.inviteTitle}>{inv.title}</Text>
                  <Text style={styles.inviteMeta}>
                    🗓️ {inv.dateTimeLabel} · 📍 {inv.location}
                  </Text>
                  {inv.notes ? (
                    <Text style={styles.inviteNotes}>{inv.notes}</Text>
                  ) : null}

                  {/* Seat capacity bar */}
                  <View style={styles.seatBarWrap}>
                    <View style={styles.seatBarHeader}>
                      <Text style={styles.seatBarLabel}>
                        {inv.rsvps.length}/{inv.maxSeats} seats filled
                      </Text>
                      <Text
                        style={[
                          styles.seatBarStatus,
                          { color: isFull ? COLORS.gold : COLORS.emerald },
                        ]}
                      >
                        {isFull
                          ? `Waitlist (${inv.waitlist.length})`
                          : `${inv.maxSeats - inv.rsvps.length} open`}
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${pct}%`,
                            backgroundColor: isFull ? COLORS.gold : COLORS.emerald,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* Roster pills */}
                  <View style={styles.rosterWrap}>
                    {inv.rsvps.map((name) => (
                      <View key={name} style={styles.rsvpChip}>
                        <Text style={styles.rsvpChipText}>{name}</Text>
                      </View>
                    ))}
                    {inv.waitlist.map((name) => (
                      <View key={`wl-${name}`} style={styles.waitlistChip}>
                        <Text style={styles.waitlistChipText}>⏳ {name}</Text>
                      </View>
                    ))}
                  </View>

                  {/* Quick add friend */}
                  <View style={styles.addGuestRow}>
                    <TextInput
                      value={guestDraft}
                      onChangeText={(txt) =>
                        setGuestDraftByInvite((prev) => ({ ...prev, [inv.id]: txt }))
                      }
                      placeholder="Add friend to RSVP / waitlist..."
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.addGuestInput}
                    />
                    <Pressable
                      onPress={() => {
                        if (!guestDraft.trim()) return;
                        addGuestToInvite(inv.id, guestDraft);
                        setGuestDraftByInvite((prev) => ({ ...prev, [inv.id]: "" }));
                        flashToast("Added to roster!");
                      }}
                      style={styles.addGuestBtn}
                    >
                      <Text style={styles.addGuestBtnText}>+ Seat</Text>
                    </Pressable>
                  </View>

                  {/* Actions */}
                  <View style={styles.inviteActions}>
                    <Pressable
                      onPress={() => toggleInviteRsvp(inv.id)}
                      style={[
                        styles.rsvpToggleBtn,
                        inv.userStatus === "going"
                          ? styles.rsvpGoing
                          : inv.userStatus === "waitlist"
                            ? styles.rsvpWaitlist
                            : styles.rsvpJoin,
                      ]}
                    >
                      <Text style={styles.rsvpToggleText}>
                        {inv.userStatus === "going"
                          ? "✓ You're In (Tap to Leave)"
                          : inv.userStatus === "waitlist"
                            ? "⏳ On Waitlist (Leave)"
                            : isFull
                              ? "Join Waitlist"
                              : "RSVP Now"}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={async () => {
                        await copyText(formatInviteText(inv));
                        flashToast("Invite copied!");
                      }}
                      style={styles.iconActionBtn}
                    >
                      <Ionicons name="copy-outline" size={18} color={COLORS.text} />
                    </Pressable>

                    <Pressable
                      onPress={async () => {
                        const res = await shareTextNative(
                          inv.title,
                          formatInviteText(inv),
                        );
                        flashToast(
                          res === "shared"
                            ? "Invite shared!"
                            : "Invite copied for group chat!",
                        );
                      }}
                      style={styles.iconActionBtn}
                    >
                      <Ionicons name="share-outline" size={18} color={COLORS.emerald} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <View style={styles.listGap}>
            {/* Dorm Tournament Blind Timer */}
            <View style={styles.timerCard}>
              <View style={styles.timerTopRow}>
                <Text style={styles.timerName}>{t.name}</Text>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelBadgeText}>
                    LEVEL {currentLevel.level} / {t.levels.length}
                  </Text>
                </View>
              </View>

              <Text style={styles.clockDigits}>{formatClock(t.secondsRemaining)}</Text>

              <View style={styles.blindsHero}>
                <View style={styles.blindStat}>
                  <Text style={styles.blindStatLabel}>BLINDS</Text>
                  <Text style={styles.blindStatValue}>
                    {currentLevel.smallBlind} / {currentLevel.bigBlind}
                  </Text>
                </View>
                <View style={styles.blindDivider} />
                <View style={styles.blindStat}>
                  <Text style={styles.blindStatLabel}>ANTE</Text>
                  <Text style={styles.blindStatValue}>{currentLevel.ante}</Text>
                </View>
              </View>

              <Text style={styles.nextLevelText}>
                {nextLevel
                  ? `Next: Level ${nextLevel.level} — ${nextLevel.smallBlind}/${nextLevel.bigBlind} (Ante ${nextLevel.ante})`
                  : "Final blind level reached"}
              </Text>

              <View style={styles.timerControls}>
                <Pressable
                  onPress={() => skipTournamentLevel(-1)}
                  style={styles.timerSecondaryBtn}
                >
                  <Ionicons name="play-skip-back" size={18} color={COLORS.text} />
                </Pressable>

                <Pressable
                  onPress={toggleTournamentRunning}
                  style={[
                    styles.timerPrimaryBtn,
                    t.isRunning && { backgroundColor: COLORS.gold },
                  ]}
                >
                  <Ionicons
                    name={t.isRunning ? "pause" : "play"}
                    size={20}
                    color="#052E16"
                  />
                  <Text style={styles.timerPrimaryText}>
                    {t.isRunning ? "Pause" : "Start Clock"}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => skipTournamentLevel(1)}
                  style={styles.timerSecondaryBtn}
                >
                  <Ionicons name="play-skip-forward" size={18} color={COLORS.text} />
                </Pressable>

                <Pressable
                  onPress={resetTournamentTimer}
                  style={styles.timerSecondaryBtn}
                >
                  <Ionicons name="refresh" size={18} color={COLORS.textSecondary} />
                </Pressable>
              </View>
            </View>

            {/* Players & Average Stack Tracker */}
            <View style={styles.statsCard}>
              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>REMAINING</Text>
                  <Text style={styles.statVal}>
                    {t.playersRemaining}/{t.totalEntrants}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>AVG STACK</Text>
                  <Text style={[styles.statVal, { color: COLORS.emerald }]}>
                    {avgStack.toLocaleString("en-US")}
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>START STACK</Text>
                  <Text style={styles.statVal}>
                    {t.startingStack.toLocaleString("en-US")}
                  </Text>
                </View>
              </View>

              <View style={styles.koRow}>
                <Pressable onPress={addTournamentEntrant} style={styles.entrantBtn}>
                  <Ionicons name="person-add-outline" size={16} color={COLORS.text} />
                  <Text style={styles.entrantBtnText}>+ Entrant / Re-entry</Text>
                </Pressable>
                <Pressable onPress={recordKnockout} style={styles.koBtn}>
                  <Ionicons name="skull-outline" size={16} color={COLORS.crimson} />
                  <Text style={styles.koBtnText}>Knockout (−1)</Text>
                </Pressable>
              </View>
            </View>

            {/* Editable Blind Structure */}
            <SectionTitle
              title="Blind Structure"
              subtitle="Tap any level to edit SB / BB / Ante / Duration"
              right={
                <Pressable onPress={addBlindLevel} style={styles.addLevelBtn}>
                  <Text style={styles.addLevelBtnText}>+ Level</Text>
                </Pressable>
              }
            />

            <View style={styles.listGap}>
              {t.levels.map((lvl, idx) => {
                const isCurrent = idx === t.currentLevelIndex;
                return (
                  <Pressable
                    key={lvl.id}
                    onPress={() => openLevelEditor(lvl)}
                    style={[
                      styles.levelRow,
                      isCurrent && styles.levelRowCurrent,
                    ]}
                  >
                    <Text
                      style={[
                        styles.levelNum,
                        isCurrent && { color: COLORS.emerald },
                      ]}
                    >
                      L{lvl.level}
                    </Text>
                    <Text style={styles.levelBlinds}>
                      {lvl.smallBlind} / {lvl.bigBlind}
                      {lvl.ante > 0 ? ` · Ante ${lvl.ante}` : ""}
                    </Text>
                    <Text style={styles.levelDur}>{lvl.durationMinutes}m</Text>
                    {t.levels.length > 1 ? (
                      <Pressable
                        onPress={() => removeBlindLevel(lvl.id)}
                        hitSlop={8}
                      >
                        <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                      </Pressable>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Create Invite Modal */}
      <Modal
        visible={showInviteModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowInviteModal(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.modalTitle}>Create Game Invite</Text>
              <Pressable onPress={() => setShowInviteModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              <Text style={styles.fieldLabel}>Event Title</Text>
              <TextInput
                value={invTitle}
                onChangeText={setInvTitle}
                placeholder="e.g. Rieber Hall Saturday Chips"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Campus</Text>
              <View style={styles.pillWrap}>
                {CAMPUS_IDS.map((cid) => {
                  const active = invCampus === cid;
                  return (
                    <Pressable
                      key={cid}
                      onPress={() => setInvCampus(cid)}
                      style={[styles.choicePill, active && styles.choicePillActive]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          active && styles.choicePillTextActive,
                        ]}
                      >
                        {CAMPUS_META[cid].name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Location</Text>
              <TextInput
                value={invLocation}
                onChangeText={setInvLocation}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Date &amp; Time</Text>
              <TextInput
                value={invDateTime}
                onChangeText={setInvDateTime}
                style={styles.input}
              />

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Max Seats</Text>
                  <TextInput
                    value={invMaxSeats}
                    onChangeText={setInvMaxSeats}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Starting Chips</Text>
                  <TextInput
                    value={invChips}
                    onChangeText={setInvChips}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Mode</Text>
              <View style={styles.pillWrap}>
                {(
                  [
                    { key: "play_chips", label: "Play Chips" },
                    { key: "friendly_ledger", label: "Friendly Ledger" },
                  ] as const
                ).map((m) => {
                  const active = invMode === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setInvMode(m.key)}
                      style={[styles.choicePill, active && styles.choicePillActive]}
                    >
                      <Text
                        style={[
                          styles.choicePillText,
                          active && styles.choicePillTextActive,
                        ]}
                      >
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Notes (optional)</Text>
              <TextInput
                value={invNotes}
                onChangeText={setInvNotes}
                placeholder="Snacks, 7-2 game, beginner friendly..."
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />

              <Pressable onPress={handleCreateInvite} style={styles.primarySaveBtn}>
                <Text style={styles.primarySaveText}>Publish Invite Card</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Edit Blind Level Modal */}
      <Modal
        visible={Boolean(editingLevel)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingLevel(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.smallModal}>
            <Text style={styles.modalTitle}>
              Edit Blind Level {editingLevel?.level}
            </Text>
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Small Blind</Text>
                <TextInput
                  value={sbDraft}
                  onChangeText={setSbDraft}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Big Blind</Text>
                <TextInput
                  value={bbDraft}
                  onChangeText={setBbDraft}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Ante</Text>
                <TextInput
                  value={anteDraft}
                  onChangeText={setAnteDraft}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Minutes</Text>
                <TextInput
                  value={durDraft}
                  onChangeText={setDurDraft}
                  keyboardType="numeric"
                  style={styles.input}
                />
              </View>
            </View>
            <View style={styles.twoCol}>
              <Pressable
                onPress={() => setEditingLevel(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveLevelEdit} style={styles.saveSmallBtn}>
                <Text style={styles.saveSmallBtnText}>Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
    alignItems: "center",
    justifyContent: "space-between",
  },
  screenTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  createPillBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  createPillText: {
    color: "#052E16",
    fontSize: 13,
    fontWeight: "800",
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: 13,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 10,
  },
  segBtnActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  segText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  segTextActive: {
    color: COLORS.text,
  },
  listGap: {
    gap: 12,
  },
  inviteCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  inviteTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  campusTag: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  campusTagText: {
    fontSize: 11,
    fontWeight: "800",
  },
  modeLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  inviteTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
  },
  inviteMeta: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  inviteNotes: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
  },
  seatBarWrap: {
    gap: 6,
  },
  seatBarHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  seatBarLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  seatBarStatus: {
    fontSize: 12,
    fontWeight: "800",
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceSubtle,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 4,
  },
  rosterWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  rsvpChip: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rsvpChipText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "700",
  },
  waitlistChip: {
    backgroundColor: COLORS.goldSoft,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  waitlistChipText: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: "700",
  },
  addGuestRow: {
    flexDirection: "row",
    gap: 8,
  },
  addGuestInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    color: COLORS.text,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  addGuestBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 10,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  addGuestBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  inviteActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  rsvpToggleBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 1,
  },
  rsvpJoin: {
    backgroundColor: COLORS.emerald,
    borderColor: COLORS.emerald,
  },
  rsvpGoing: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: COLORS.emerald,
  },
  rsvpWaitlist: {
    backgroundColor: COLORS.goldSoft,
    borderColor: COLORS.gold,
  },
  rsvpToggleText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "800",
  },
  iconActionBtn: {
    width: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  timerCard: {
    backgroundColor: "#0C251D",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#1D4D3F",
    padding: 18,
    alignItems: "center",
    gap: 12,
  },
  timerTopRow: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timerName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  levelBadge: {
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  levelBadgeText: {
    color: COLORS.emerald,
    fontSize: 11,
    fontWeight: "800",
  },
  clockDigits: {
    color: COLORS.text,
    fontSize: 60,
    fontWeight: "900",
    fontVariant: ["tabular-nums"],
    letterSpacing: 2,
  },
  blindsHero: {
    width: "100%",
    flexDirection: "row",
    backgroundColor: "rgba(10, 15, 20, 0.55)",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  blindStat: {
    flex: 1,
    alignItems: "center",
  },
  blindDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.border,
  },
  blindStatLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  blindStatValue: {
    color: COLORS.gold,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 2,
  },
  nextLevelText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  timerControls: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  timerPrimaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.emerald,
    borderRadius: 12,
    paddingVertical: 13,
  },
  timerPrimaryText: {
    color: "#052E16",
    fontSize: 15,
    fontWeight: "900",
  },
  timerSecondaryBtn: {
    width: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 12,
  },
  statsRow: {
    flexDirection: "row",
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 11,
    padding: 10,
    alignItems: "center",
  },
  statLabel: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  statVal: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 3,
  },
  koRow: {
    flexDirection: "row",
    gap: 10,
  },
  entrantBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 11,
    paddingVertical: 11,
  },
  entrantBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  koBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.crimsonSoft,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.35)",
    borderRadius: 11,
    paddingVertical: 11,
  },
  koBtnText: {
    color: COLORS.crimson,
    fontSize: 13,
    fontWeight: "800",
  },
  addLevelBtn: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  addLevelBtnText: {
    color: COLORS.emerald,
    fontSize: 12,
    fontWeight: "800",
  },
  levelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  levelRowCurrent: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.surfaceElevated,
  },
  levelNum: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "800",
    width: 30,
  },
  levelBlinds: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },
  levelDur: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    maxHeight: "88%",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetBody: {
    gap: 10,
    paddingBottom: 24,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 20,
  },
  smallModal: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 4,
  },
  input: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
  },
  pillWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  choicePillActive: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: COLORS.emerald,
  },
  choicePillText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "600",
  },
  choicePillTextActive: {
    color: COLORS.text,
    fontWeight: "700",
  },
  primarySaveBtn: {
    marginTop: 10,
    backgroundColor: COLORS.emerald,
    borderRadius: 13,
    paddingVertical: 14,
    alignItems: "center",
  },
  primarySaveText: {
    color: "#052E16",
    fontSize: 15,
    fontWeight: "800",
  },
  cancelBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceElevated,
  },
  cancelBtnText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  saveSmallBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.emerald,
  },
  saveSmallBtnText: {
    color: "#052E16",
    fontSize: 14,
    fontWeight: "800",
  },
});
