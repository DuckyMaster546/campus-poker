import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CardBadge } from "../components/CardBadge";
import { ChipScannerModal } from "../components/ChipScannerModal";
import { HighlightModal } from "../components/HighlightModal";
import { RecapCardModal } from "../components/RecapCardModal";
import { ReelsHudModal } from "../components/ReelsHudModal";
import { TableJoinModal } from "../components/TableJoinModal";
import { QuickTipBanner } from "../components/QuickTipBanner";
import {
  copyText,
  SectionTitle,
  shareTextNative,
  StatusBanner,
} from "../components/UIPrimitives";
import { HIGHLIGHT_TYPE_LABEL } from "../lib/awards";
import {
  computeGreedySettlement,
  formatSettlementText,
  formatUnits,
} from "../lib/settlement";
import { formatJoinCode } from "../lib/supabase";
import { useAppState } from "../state/AppStateContext";
import { CAMPUS_IDS, CAMPUS_META, COLORS, type CampusId } from "../theme";
import type { Highlight, LedgerMode, PlayerEntry } from "../types";

export function GameScreen() {
  const {
    data,
    syncMode,
    realtimeConnected,
    setActiveSessionId,
    createSession,
    joinTableByCode,
    toggleSessionStatus,
    addPlayerToSession,
    removePlayerFromSession,
    adjustPlayerBuyInCount,
    updatePlayerFinalStack,
    addHighlight,
  } = useAppState();

  const session = useMemo(() => {
    return (
      data.sessions.find((s) => s.id === data.activeSessionId) ?? data.sessions[0]
    );
  }, [data.sessions, data.activeSessionId]);

  const [newPlayerName, setNewPlayerName] = useState("");
  const [editingPlayer, setEditingPlayer] = useState<PlayerEntry | null>(null);
  const [stackDraft, setStackDraft] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showHighlightModal, setShowHighlightModal] = useState(false);
  const [showRecapModal, setShowRecapModal] = useState(false);
  const [showTableJoinModal, setShowTableJoinModal] = useState(false);
  const [scannerPlayer, setScannerPlayer] = useState<PlayerEntry | null>(null);
  const [reelsHighlight, setReelsHighlight] = useState<Highlight | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create Session form state
  const [newTitle, setNewTitle] = useState("");
  const [newCampus, setNewCampus] = useState<CampusId>("ucla");
  const [newLocation, setNewLocation] = useState("De Neve Lounge");
  const [newMode, setNewMode] = useState<LedgerMode>("play_chips");
  const [newBuyInText, setNewBuyInText] = useState("1000");
  const [newPlayersText, setNewPlayersText] = useState("Daksh, Maya, Leo, Priya");

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const summary = useMemo(
    () => (session ? computeGreedySettlement(session.players) : null),
    [session],
  );

  const sessionHighlights = useMemo(
    () =>
      session
        ? data.highlights.filter((h) => h.sessionId === session.id)
        : [],
    [data.highlights, session],
  );

  const openStackEditor = (player: PlayerEntry) => {
    setEditingPlayer(player);
    setStackDraft(String(player.finalStack));
  };

  const saveStackEdit = () => {
    if (!session || !editingPlayer) return;
    const parsed = Number(stackDraft.replace(/[^0-9]/g, ""));
    updatePlayerFinalStack(session.id, editingPlayer.id, Number.isNaN(parsed) ? 0 : parsed);
    setEditingPlayer(null);
  };

  const handleAddPlayer = () => {
    if (!session || !newPlayerName.trim()) return;
    addPlayerToSession(session.id, newPlayerName);
    setNewPlayerName("");
  };

  const handleCreateSession = () => {
    const buyInVal = Number(newBuyInText.replace(/[^0-9]/g, "")) || 1000;
    const players = newPlayersText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    createSession({
      title: newTitle || "Campus Poker Night",
      campus: newCampus,
      location: newLocation || "Dorm Lounge",
      mode: newMode,
      defaultBuyIn: buyInVal,
      initialPlayers: players,
    });
    setShowCreateModal(false);
    setNewTitle("");
    flashToast("New session started!");
  };

  const handleShareSettlement = async () => {
    if (!session || !summary) return;
    const text = formatSettlementText(session, summary);
    const res = await shareTextNative(`${session.title} Settlement`, text);
    flashToast(
      res === "shared"
        ? "Opened share sheet!"
        : "Settlement copied to clipboard!",
    );
  };

  const handleCopySettlement = async () => {
    if (!session || !summary) return;
    const text = formatSettlementText(session, summary);
    await copyText(text);
    flashToast("Settlement copied — ready for group chat!");
  };

  if (!session || !summary) {
    return null;
  }

  const campusMeta = CAMPUS_META[session.campus];

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <StatusBanner message={toast} />

        <QuickTipBanner tab="game" />

        {/* Session Switcher */}
        <View style={styles.switcherHeader}>
          <Text style={styles.screenTitle}>Live Ledger</Text>
          <Pressable
            onPress={() => setShowCreateModal(true)}
            style={styles.newSessionBtn}
          >
            <Ionicons name="add" size={16} color="#052E16" />
            <Text style={styles.newSessionBtnText}>New Game</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sessionPills}
        >
          {data.sessions.map((s) => {
            const active = s.id === session.id;
            const c = CAMPUS_META[s.campus];
            return (
              <Pressable
                key={s.id}
                onPress={() => setActiveSessionId(s.id)}
                style={[styles.sessionPill, active && styles.sessionPillActive]}
              >
                <View
                  style={[
                    styles.statusDot,
                    {
                      backgroundColor:
                        s.status === "active" ? COLORS.emerald : COLORS.textMuted,
                    },
                  ]}
                />
                <View>
                  <Text
                    style={[
                      styles.sessionPillTitle,
                      active && styles.sessionPillTitleActive,
                    ]}
                    numberOfLines={1}
                  >
                    {s.title}
                  </Text>
                  <Text style={styles.sessionPillSub}>
                    {c.name} · {s.status === "active" ? "Live" : "Done"}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Active Session Overview Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.badge,
                  { backgroundColor: campusMeta.badgeBg, borderColor: campusMeta.accent },
                ]}
              >
                <Text style={[styles.badgeText, { color: campusMeta.accent }]}>
                  {campusMeta.name}
                </Text>
              </View>
              <View style={styles.modeBadge}>
                <Text style={styles.modeBadgeText}>
                  {session.mode === "play_chips" ? "Play Chips" : "Friendly Ledger"}
                </Text>
              </View>
            </View>
            <View style={styles.heroTopActions}>
              <Pressable
                onPress={() => setShowTableJoinModal(true)}
                style={styles.qrHeaderBtn}
              >
                <Ionicons name="qr-code-outline" size={14} color={COLORS.emerald} />
                <Text style={styles.qrHeaderBtnText}>
                  {formatJoinCode(session.joinCode || "UCL482")}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => toggleSessionStatus(session.id)}
                style={styles.statusToggle}
              >
              <Ionicons
                name={session.status === "active" ? "checkmark-circle-outline" : "refresh"}
                size={15}
                color={COLORS.textSecondary}
              />
              <Text style={styles.statusToggleText}>
                {session.status === "active" ? "Finish" : "Reopen"}
              </Text>
            </Pressable>
            </View>
          </View>

          <Text style={styles.heroTitle}>{session.title}</Text>
          <Text style={styles.heroMeta}>
            📍 {session.location} · Default buy-in{" "}
            {formatUnits(session.defaultBuyIn, session.mode)}
          </Text>

          {/* Chip Balance Indicator */}
          <View
            style={[
              styles.balanceBanner,
              summary.isBalanced ? styles.balanceGood : styles.balanceWarn,
            ]}
          >
            <Ionicons
              name={summary.isBalanced ? "checkmark-circle" : "alert-circle"}
              size={18}
              color={summary.isBalanced ? COLORS.emerald : COLORS.gold}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.balanceTitle,
                  { color: summary.isBalanced ? COLORS.emerald : COLORS.gold },
                ]}
              >
                {summary.isBalanced
                  ? "Chips Balanced · Ready to Settle"
                  : summary.discrepancy > 0
                    ? `Surplus of +${summary.discrepancy.toLocaleString("en-US")} on table`
                    : `Short by ${Math.abs(summary.discrepancy).toLocaleString("en-US")} on table`}
              </Text>
              <Text style={styles.balanceSub}>
                Buy-ins: {summary.totalBuyIns.toLocaleString("en-US")} · Counted stacks:{" "}
                {summary.totalStacks.toLocaleString("en-US")}
              </Text>
            </View>
          </View>

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => setShowHighlightModal(true)}
              style={styles.heroBtnSecondary}
            >
              <Ionicons name="sparkles-outline" size={16} color={COLORS.gold} />
              <Text style={[styles.heroBtnText, { color: COLORS.gold }]}>
                Log Highlight
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setShowRecapModal(true)}
              style={styles.heroBtnPrimary}
            >
              <Ionicons name="phone-portrait-outline" size={16} color="#052E16" />
              <Text style={[styles.heroBtnText, { color: "#052E16" }]}>
                9:16 Recap Card
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Players Ledger */}
        <SectionTitle
          title={`Players (${session.players.length})`}
          subtitle="Tap Final Stack to cash out · +Rebuy adds one buy-in"
        />

        <View style={styles.addPlayerRow}>
          <TextInput
            value={newPlayerName}
            onChangeText={setNewPlayerName}
            placeholder="Add player name..."
            placeholderTextColor={COLORS.textMuted}
            onSubmitEditing={handleAddPlayer}
            style={styles.addPlayerInput}
          />
          <Pressable onPress={handleAddPlayer} style={styles.addPlayerBtn}>
            <Ionicons name="person-add-outline" size={16} color="#052E16" />
            <Text style={styles.addPlayerBtnText}>Add</Text>
          </Pressable>
        </View>

        <View style={styles.cardList}>
          {session.players.map((p) => {
            const net = p.finalStack - p.totalBuyIn;
            return (
              <View key={p.id} style={styles.playerCard}>
                <View style={styles.playerTop}>
                  <View style={styles.playerIdentity}>
                    <View style={styles.playerNameRow}>
                        <Text style={styles.playerName}>{p.name}</Text>
                        {p.joinedViaQr ? (
                          <View style={styles.qrSeatBadge}>
                            <Text style={styles.qrSeatBadgeText}>QR</Text>
                          </View>
                        ) : null}
                      </View>
                    <Text style={styles.playerSub}>
                      {p.buyInCount} {p.buyInCount === 1 ? "buy-in" : "buy-ins"} (
                      {p.totalBuyIn.toLocaleString("en-US")})
                    </Text>
                  </View>

                  <View style={styles.playerRight}>
                    <Text
                      style={[
                        styles.netBadge,
                        {
                          color:
                            net > 0
                              ? COLORS.emerald
                              : net < 0
                                ? COLORS.crimson
                                : COLORS.textSecondary,
                        },
                      ]}
                    >
                      {formatUnits(net, session.mode, true)}
                    </Text>
                    <Pressable
                      onPress={() => removePlayerFromSession(session.id, p.id)}
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={16} color={COLORS.textMuted} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.playerControls}>
                  <View style={styles.rebuyGroup}>
                    <Pressable
                      onPress={() => adjustPlayerBuyInCount(session.id, p.id, -1)}
                      style={styles.smallStepBtn}
                    >
                      <Text style={styles.smallStepText}>−1</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => adjustPlayerBuyInCount(session.id, p.id, 1)}
                      style={styles.rebuyBtn}
                    >
                      <Text style={styles.rebuyBtnText}>+ Rebuy</Text>
                    </Pressable>
                  </View>

                  <View style={styles.stackActionGroup}>
                    <Pressable
                      onPress={() => setScannerPlayer(p)}
                      style={styles.scanChipBtn}
                    >
                      <Ionicons name="camera-outline" size={15} color={COLORS.sky} />
                      <Text style={styles.scanChipBtnText}>Scan</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => openStackEditor(p)}
                      style={styles.stackBtn}
                    >
                      <Text style={styles.stackBtnLabel}>Final Stack</Text>
                      <Text style={styles.stackBtnValue}>
                        {p.finalStack.toLocaleString("en-US")} ✎
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* Greedy Minimum-Transfer Settlement */}
        <View style={styles.settlementCard}>
          <SectionTitle
            title="Minimal Settlement"
            subtitle={`${summary.transfers.length} ${summary.transfers.length === 1 ? "transfer" : "transfers"} to square everyone up`}
          />

          {summary.transfers.length === 0 ? (
            <Text style={styles.emptyTransfers}>
              Everyone is square — no transfers needed!
            </Text>
          ) : (
            <View style={styles.transferList}>
              {summary.transfers.map((t, idx) => (
                <View key={idx} style={styles.transferRow}>
                  <View style={styles.transferPeople}>
                    <Text style={styles.transferFrom}>{t.from}</Text>
                    <Ionicons name="arrow-forward" size={14} color={COLORS.emerald} />
                    <Text style={styles.transferTo}>{t.to}</Text>
                  </View>
                  <Text style={styles.transferAmt}>
                    {formatUnits(t.amount, session.mode)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.shareRow}>
            <Pressable onPress={handleCopySettlement} style={styles.copyBtn}>
              <Ionicons name="copy-outline" size={15} color={COLORS.text} />
              <Text style={styles.copyBtnText}>Copy Summary</Text>
            </Pressable>
            <Pressable onPress={handleShareSettlement} style={styles.shareBtn}>
              <Ionicons name="share-outline" size={15} color="#052E16" />
              <Text style={styles.shareBtnText}>Share to Chat</Text>
            </Pressable>
          </View>
        </View>

        {/* Session Highlights */}
        <SectionTitle
          title={`Session Highlights (${sessionHighlights.length})`}
          subtitle="Auto-synced to your Campus Feed"
          right={
            <Pressable
              onPress={() => setShowHighlightModal(true)}
              style={styles.inlineAddBtn}
            >
              <Text style={styles.inlineAddBtnText}>+ Log</Text>
            </Pressable>
          }
        />

        {sessionHighlights.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyBoxText}>
              No highlights logged yet. Tap "+ Log" when someone pulls off a 7-2 bluff or suffers a bad beat!
            </Text>
          </View>
        ) : (
          <View style={styles.cardList}>
            {sessionHighlights.map((h) => (
              <View key={h.id} style={styles.highlightCard}>
                <View style={styles.hlTop}>
                  <Text style={styles.hlType}>
                    {HIGHLIGHT_TYPE_LABEL[h.type]} · {h.playerName}
                  </Text>
                  {h.cards.length > 0 ? (
                    <View style={styles.hlCards}>
                      {h.cards.map((c, idx) => (
                        <CardBadge key={idx} card={c} size="sm" />
                      ))}
                    </View>
                  ) : null}
                </View>
                <Text style={styles.hlCaption}>{h.caption}</Text>
                <View style={styles.hlFooterRow}>
                  {h.potSize ? (
                    <Text style={styles.hlPot}>
                      Pot: {h.potSize.toLocaleString("en-US")} chips
                    </Text>
                  ) : (
                    <View />
                  )}
                  <Pressable
                    onPress={() => setReelsHighlight(h)}
                    style={styles.reelsHudBtn}
                  >
                    <Ionicons name="videocam-outline" size={13} color={COLORS.violet} />
                    <Text style={styles.reelsHudBtnText}>Reels HUD</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.disclaimer}>
          Strictly play-chips &amp; friendly social ledger for campus entertainment. No real-money processing or rake.
        </Text>
      </ScrollView>

      {/* Edit Final Stack Modal */}
      <Modal
        visible={Boolean(editingPlayer)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingPlayer(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.smallModal}>
            <Text style={styles.modalTitle}>
              Edit Stack · {editingPlayer?.name}
            </Text>
            <Text style={styles.modalSub}>
              Total buy-in: {editingPlayer?.totalBuyIn.toLocaleString("en-US")}
            </Text>
            <TextInput
              value={stackDraft}
              onChangeText={setStackDraft}
              keyboardType="numeric"
              autoFocus
              style={styles.stackInput}
            />
            <View style={styles.quickAdjustRow}>
              {[-500, -100, 100, 500].map((delta) => (
                <Pressable
                  key={delta}
                  onPress={() => {
                    const cur = Number(stackDraft.replace(/[^0-9]/g, "")) || 0;
                    setStackDraft(String(Math.max(0, cur + delta)));
                  }}
                  style={styles.quickChipBtn}
                >
                  <Text style={styles.quickChipText}>
                    {delta > 0 ? `+${delta}` : String(delta)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setEditingPlayer(null)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={saveStackEdit} style={styles.modalSaveBtn}>
                <Text style={styles.modalSaveText}>Save Stack</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Create Session Modal */}
      <Modal
        visible={showCreateModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.modalTitle}>Start New Poker Session</Text>
              <Pressable onPress={() => setShowCreateModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.sheetBody}>
              <Text style={styles.fieldLabel}>Session Title</Text>
              <TextInput
                value={newTitle}
                onChangeText={setNewTitle}
                placeholder="e.g. Hedrick Hall Friday Night"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Campus</Text>
              <View style={styles.pillWrap}>
                {CAMPUS_IDS.map((cid) => {
                  const active = newCampus === cid;
                  return (
                    <Pressable
                      key={cid}
                      onPress={() => setNewCampus(cid)}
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
                value={newLocation}
                onChangeText={setNewLocation}
                placeholder="e.g. Boelter 5440 / De Neve"
                placeholderTextColor={COLORS.textMuted}
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Ledger Mode</Text>
              <View style={styles.pillWrap}>
                {(
                  [
                    { key: "play_chips", label: "Play Chips" },
                    { key: "friendly_ledger", label: "Friendly Ledger (Points)" },
                  ] as const
                ).map((m) => {
                  const active = newMode === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setNewMode(m.key)}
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

              <Text style={styles.fieldLabel}>Default Buy-in (Chips / Points)</Text>
              <TextInput
                value={newBuyInText}
                onChangeText={setNewBuyInText}
                keyboardType="numeric"
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Starting Players (comma separated)</Text>
              <TextInput
                value={newPlayersText}
                onChangeText={setNewPlayersText}
                style={styles.input}
              />

              <Pressable onPress={handleCreateSession} style={styles.createBtn}>
                <Text style={styles.createBtnText}>Launch Table Ledger</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Highlight Logger Modal */}
      <HighlightModal
        visible={showHighlightModal}
        session={session}
        defaultPlayerName={data.userDisplayName}
        onClose={() => setShowHighlightModal(false)}
        onSave={(payload) => {
          addHighlight({
            sessionId: session.id,
            campus: session.campus,
            ...payload,
          });
          flashToast("Highlight saved & posted to Campus Feed!");
        }}
      />

      {/* 9:16 Recap Card Modal */}
      <TableJoinModal
        visible={showTableJoinModal}
        session={session}
        syncMode={syncMode}
        realtimeConnected={realtimeConnected}
        defaultPlayerName={data.userDisplayName}
        onClose={() => setShowTableJoinModal(false)}
        onJoinTable={async (code, name) => {
          const res = await joinTableByCode(code, name);
          if (res.ok) flashToast(res.message);
          return res;
        }}
      />

      <ChipScannerModal
        visible={Boolean(scannerPlayer)}
        playerName={scannerPlayer?.name ?? ""}
        currentStack={scannerPlayer?.finalStack ?? 0}
        onClose={() => setScannerPlayer(null)}
        onApplyStack={(total) => {
          if (!scannerPlayer) return;
          updatePlayerFinalStack(session.id, scannerPlayer.id, total);
          flashToast(`Updated ${scannerPlayer.name}'s stack to ${total.toLocaleString("en-US")}`);
        }}
      />

      <ReelsHudModal
        visible={Boolean(reelsHighlight)}
        highlight={reelsHighlight}
        onClose={() => setReelsHighlight(null)}
      />

      <RecapCardModal
        visible={showRecapModal}
        session={session}
        highlights={data.highlights}
        onClose={() => setShowRecapModal(false)}
      />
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
    paddingBottom: 34,
    gap: 14,
  },
  switcherHeader: {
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
  newSessionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.emerald,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  newSessionBtnText: {
    color: "#052E16",
    fontSize: 13,
    fontWeight: "800",
  },
  sessionPills: {
    gap: 10,
    paddingVertical: 2,
  },
  sessionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    maxWidth: 215,
  },
  sessionPillActive: {
    borderColor: COLORS.emerald,
    backgroundColor: COLORS.surfaceElevated,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sessionPillTitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "700",
  },
  sessionPillTitleActive: {
    color: COLORS.text,
  },
  sessionPillSub: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  modeBadge: {
    borderRadius: 999,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  modeBadgeText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  heroTopActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  qrHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.emeraldSoft,
    borderWidth: 1,
    borderColor: COLORS.emerald,
  },
  qrHeaderBtnText: {
    color: COLORS.emerald,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  playerNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  qrSeatBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: COLORS.skySoft,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
  },
  qrSeatBadgeText: {
    color: COLORS.sky,
    fontSize: 9,
    fontWeight: "900",
  },
  stackActionGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  scanChipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.skySoft,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
  },
  scanChipBtnText: {
    color: COLORS.sky,
    fontSize: 12,
    fontWeight: "800",
  },
  hlFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  reelsHudBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.violetSoft,
    borderWidth: 1,
    borderColor: "rgba(167, 139, 250, 0.4)",
  },
  reelsHudBtnText: {
    color: COLORS.violet,
    fontSize: 11,
    fontWeight: "800",
  },
  statusToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceSubtle,
  },
  statusToggleText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
  },
  heroMeta: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  balanceBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  balanceGood: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: "rgba(16, 185, 129, 0.35)",
  },
  balanceWarn: {
    backgroundColor: COLORS.goldSoft,
    borderColor: "rgba(245, 158, 11, 0.4)",
  },
  balanceTitle: {
    fontSize: 13,
    fontWeight: "800",
  },
  balanceSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  heroActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },
  heroBtnSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.4)",
  },
  heroBtnPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.emerald,
  },
  heroBtnText: {
    fontSize: 13,
    fontWeight: "800",
  },
  addPlayerRow: {
    flexDirection: "row",
    gap: 8,
  },
  addPlayerInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    color: COLORS.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addPlayerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.emerald,
    borderRadius: 11,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  addPlayerBtnText: {
    color: "#052E16",
    fontSize: 13,
    fontWeight: "800",
  },
  cardList: {
    gap: 10,
  },
  playerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 10,
  },
  playerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  playerIdentity: {
    flex: 1,
  },
  playerName: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  playerSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  playerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  netBadge: {
    fontSize: 15,
    fontWeight: "800",
  },
  playerControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  rebuyGroup: {
    flexDirection: "row",
    gap: 6,
  },
  smallStepBtn: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  smallStepText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  rebuyBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  rebuyBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  stackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.emeraldDark,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  stackBtnLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  stackBtnValue: {
    color: COLORS.emerald,
    fontSize: 13,
    fontWeight: "800",
  },
  settlementCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    gap: 10,
  },
  emptyTransfers: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  transferList: {
    gap: 8,
  },
  transferRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  transferPeople: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  transferFrom: {
    color: COLORS.crimson,
    fontSize: 14,
    fontWeight: "700",
  },
  transferTo: {
    color: COLORS.emerald,
    fontSize: 14,
    fontWeight: "700",
  },
  transferAmt: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  shareRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  copyBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  copyBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  shareBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    borderRadius: 11,
    backgroundColor: COLORS.emerald,
  },
  shareBtnText: {
    color: "#052E16",
    fontSize: 13,
    fontWeight: "800",
  },
  inlineAddBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.goldSoft,
  },
  inlineAddBtnText: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: "800",
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  emptyBoxText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  highlightCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 13,
    gap: 6,
  },
  hlTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  hlType: {
    color: COLORS.gold,
    fontSize: 12,
    fontWeight: "800",
  },
  hlCards: {
    flexDirection: "row",
    gap: 4,
  },
  hlCaption: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 19,
  },
  hlPot: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  disclaimer: {
    color: COLORS.textMuted,
    fontSize: 11,
    textAlign: "center",
    marginTop: 8,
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
  modalSub: {
    color: COLORS.textSecondary,
    fontSize: 13,
  },
  stackInput: {
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.emerald,
    borderRadius: 12,
    color: COLORS.text,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    paddingVertical: 12,
  },
  quickAdjustRow: {
    flexDirection: "row",
    gap: 8,
  },
  quickChipBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: COLORS.surfaceElevated,
  },
  quickChipText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceElevated,
  },
  modalCancelText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: "700",
  },
  modalSaveBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 11,
    backgroundColor: COLORS.emerald,
  },
  modalSaveText: {
    color: "#052E16",
    fontSize: 14,
    fontWeight: "800",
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
  createBtn: {
    marginTop: 10,
    backgroundColor: COLORS.emerald,
    borderRadius: 13,
    paddingVertical: 14,
    alignItems: "center",
  },
  createBtnText: {
    color: "#052E16",
    fontSize: 15,
    fontWeight: "800",
  },
});
