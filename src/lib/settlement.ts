import { CAMPUS_META } from "../theme";
import type { LedgerMode, PlayerEntry, PokerSession } from "../types";

export interface PlayerNetResult {
  playerId: string;
  name: string;
  buyInCount: number;
  totalBuyIn: number;
  finalStack: number;
  net: number;
}

export interface SettlementTransfer {
  from: string;
  to: string;
  amount: number;
}

export interface SessionBalanceSummary {
  totalBuyIns: number;
  totalStacks: number;
  /** Positive means surplus chips on table; negative means missing chips */
  discrepancy: number;
  isBalanced: boolean;
  playerResults: PlayerNetResult[];
  transfers: SettlementTransfer[];
}

export function formatUnits(amount: number, mode: LedgerMode, signed = false): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString("en-US");
  const sign = signed ? (rounded > 0 ? "+" : rounded < 0 ? "-" : "") : rounded < 0 ? "-" : "";
  if (mode === "friendly_ledger") {
    return `${sign}${abs} pts`;
  }
  return `${sign}${abs} chips`;
}

/**
 * Computes net results for every player in a session and solves minimal transfers
 * using a deterministic greedy largest-debtor to largest-creditor matching algorithm.
 */
export function computeGreedySettlement(
  players: PlayerEntry[],
): SessionBalanceSummary {
  let totalBuyIns = 0;
  let totalStacks = 0;

  const playerResults: PlayerNetResult[] = players.map((p) => {
    const buyIn = Math.max(0, Math.round(p.totalBuyIn));
    const stack = Math.max(0, Math.round(p.finalStack));
    totalBuyIns += buyIn;
    totalStacks += stack;
    return {
      playerId: p.id,
      name: p.name,
      buyInCount: p.buyInCount,
      totalBuyIn: buyIn,
      finalStack: stack,
      net: stack - buyIn,
    };
  });

  playerResults.sort((a, b) => b.net - a.net || a.name.localeCompare(b.name));

  const discrepancy = totalStacks - totalBuyIns;
  const isBalanced = discrepancy === 0;

  // Build mutable debtor & creditor lists for greedy minimum-transfer settlement
  const creditors = playerResults
    .filter((p) => p.net > 0)
    .map((p) => ({ name: p.name, remaining: p.net }));

  const debtors = playerResults
    .filter((p) => p.net < 0)
    .map((p) => ({ name: p.name, remaining: Math.abs(p.net) }))
    .sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name));

  const transfers: SettlementTransfer[] = [];

  let cIdx = 0;
  let dIdx = 0;

  while (cIdx < creditors.length && dIdx < debtors.length) {
    // Re-sort remaining tails so largest remaining matches largest remaining
    const creditor = creditors[cIdx];
    const debtor = debtors[dIdx];

    const payAmount = Math.min(creditor.remaining, debtor.remaining);
    if (payAmount > 0) {
      transfers.push({
        from: debtor.name,
        to: creditor.name,
        amount: payAmount,
      });
      creditor.remaining -= payAmount;
      debtor.remaining -= payAmount;
    }

    if (creditor.remaining === 0) cIdx++;
    if (debtor.remaining === 0) dIdx++;
  }

  return {
    totalBuyIns,
    totalStacks,
    discrepancy,
    isBalanced,
    playerResults,
    transfers,
  };
}

export function formatSettlementText(
  session: PokerSession,
  summary: SessionBalanceSummary,
): string {
  const campusLabel = CAMPUS_META[session.campus].name;
  const modeLabel =
    session.mode === "friendly_ledger" ? "Friendly Ledger (Points)" : "Play Chips";

  const lines: string[] = [
    `♠️ ${session.title} — ${campusLabel}`,
    `📍 ${session.location} · ${modeLabel}`,
    `Total in play: ${formatUnits(summary.totalBuyIns, session.mode)}`,
    "",
    "📊 Final Standings:",
  ];

  for (const p of summary.playerResults) {
    const rebuyNote = p.buyInCount > 1 ? ` (${p.buyInCount} buy-ins)` : "";
    lines.push(
      `• ${p.name}: ${formatUnits(p.net, session.mode, true)}${rebuyNote}`,
    );
  }

  lines.push("");
  if (!summary.isBalanced) {
    const dir = summary.discrepancy > 0 ? "surplus" : "short";
    lines.push(
      `⚠️ Ledger off by ${Math.abs(summary.discrepancy).toLocaleString("en-US")} (${dir}) — verify final stacks.`,
    );
    lines.push("");
  }

  lines.push("🤝 Minimal Settlement:");
  if (summary.transfers.length === 0) {
    lines.push("• Everyone broke even — no transfers needed!");
  } else {
    for (const t of summary.transfers) {
      lines.push(
        `• ${t.from} → ${t.to}: ${formatUnits(t.amount, session.mode)}`,
      );
    }
  }

  lines.push("");
  lines.push("Logged on Campus Poker (social play-chips ledger)");
  return lines.join("\n");
}
