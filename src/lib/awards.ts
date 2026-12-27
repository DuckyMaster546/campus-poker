import { CAMPUS_META, type CampusId } from "../theme";
import type { Highlight, HighlightType, PlayingCard, PokerSession } from "../types";
import { computeGreedySettlement, formatUnits } from "./settlement";

export interface AwardWinner {
  playerName: string;
  value: number;
  label: string;
}

export interface SessionAwards {
  biggestHeater: AwardWinner | null;
  atmAward: AwardWinner | null;
  topHighlight: Highlight | null;
}

export interface LeaderboardEntry {
  playerName: string;
  value: number;
  subtitle: string;
}

export interface CampusLeaderboards {
  biggestHeater: LeaderboardEntry[];
  atmAward: LeaderboardEntry[];
  mostHighlights: LeaderboardEntry[];
}

export interface RivalryStats {
  ucla: {
    sessions: number;
    highlights: number;
    totalReactions: number;
    score: number;
  };
  usc: {
    sessions: number;
    highlights: number;
    totalReactions: number;
    score: number;
  };
  leader: "ucla" | "usc" | "tied";
}

export const SUIT_SYMBOL: Record<PlayingCard["suit"], string> = {
  spades: "♠",
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
};

export const HIGHLIGHT_TYPE_LABEL: Record<HighlightType, string> = {
  crazy_hand: "Crazy Hand",
  bad_beat: "Bad Beat",
  insane_bluff: "Insane Bluff",
  table_quote: "Table Quote",
};

export function formatCardCode(card: PlayingCard): string {
  return `${card.rank}${SUIT_SYMBOL[card.suit]}`;
}

export function totalReactionsForHighlight(h: Highlight): number {
  return h.reactions.fire + h.reactions.skull + h.reactions.clown;
}

export function computeSessionAwards(
  session: PokerSession,
  allHighlights: Highlight[],
): SessionAwards {
  const summary = computeGreedySettlement(session.players);

  const topWinner = summary.playerResults.find((p) => p.net > 0) ?? null;
  const biggestHeater: AwardWinner | null = topWinner
    ? {
        playerName: topWinner.name,
        value: topWinner.net,
        label: formatUnits(topWinner.net, session.mode, true),
      }
    : null;

  const byRebuys = [...session.players].sort(
    (a, b) =>
      b.buyInCount - a.buyInCount ||
      b.totalBuyIn - a.totalBuyIn ||
      a.name.localeCompare(b.name),
  );
  const topAtm = byRebuys[0] && byRebuys[0].buyInCount >= 2 ? byRebuys[0] : byRebuys[0] ?? null;
  const atmAward: AwardWinner | null = topAtm
    ? {
        playerName: topAtm.name,
        value: topAtm.buyInCount,
        label: `${topAtm.buyInCount} ${topAtm.buyInCount === 1 ? "buy-in" : "buy-ins"}`,
      }
    : null;

  const sessionHighlights = allHighlights
    .filter((h) => h.sessionId === session.id)
    .sort(
      (a, b) =>
        totalReactionsForHighlight(b) - totalReactionsForHighlight(a) ||
        b.createdAt.localeCompare(a.createdAt),
    );

  return {
    biggestHeater,
    atmAward,
    topHighlight: sessionHighlights[0] ?? null,
  };
}

export function computeCampusLeaderboards(
  campus: CampusId,
  sessions: PokerSession[],
  highlights: Highlight[],
): CampusLeaderboards {
  const campusSessions = sessions.filter((s) => s.campus === campus);
  const campusHighlights = highlights.filter((h) => h.campus === campus);

  const netByPlayer = new Map<string, { net: number; sessions: number }>();
  const rebuysByPlayer = new Map<string, { buyIns: number; rebuys: number }>();

  for (const session of campusSessions) {
    const summary = computeGreedySettlement(session.players);
    for (const p of summary.playerResults) {
      const prevNet = netByPlayer.get(p.name) ?? { net: 0, sessions: 0 };
      netByPlayer.set(p.name, {
        net: prevNet.net + p.net,
        sessions: prevNet.sessions + 1,
      });

      const prevAtm = rebuysByPlayer.get(p.name) ?? { buyIns: 0, rebuys: 0 };
      rebuysByPlayer.set(p.name, {
        buyIns: prevAtm.buyIns + p.buyInCount,
        rebuys: prevAtm.rebuys + Math.max(0, p.buyInCount - 1),
      });
    }
  }

  const highlightsByPlayer = new Map<string, { count: number; reactions: number }>();
  for (const h of campusHighlights) {
    const prev = highlightsByPlayer.get(h.playerName) ?? { count: 0, reactions: 0 };
    highlightsByPlayer.set(h.playerName, {
      count: prev.count + 1,
      reactions: prev.reactions + totalReactionsForHighlight(h),
    });
  }

  const biggestHeater: LeaderboardEntry[] = Array.from(netByPlayer.entries())
    .sort((a, b) => b[1].net - a[1].net || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([playerName, data]) => ({
      playerName,
      value: data.net,
      subtitle: `${data.sessions} ${data.sessions === 1 ? "session" : "sessions"}`,
    }));

  const atmAward: LeaderboardEntry[] = Array.from(rebuysByPlayer.entries())
    .sort((a, b) => b[1].buyIns - a[1].buyIns || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([playerName, data]) => ({
      playerName,
      value: data.buyIns,
      subtitle: `${data.rebuys} ${data.rebuys === 1 ? "rebuy" : "rebuys"}`,
    }));

  const mostHighlights: LeaderboardEntry[] = Array.from(highlightsByPlayer.entries())
    .sort(
      (a, b) =>
        b[1].count - a[1].count ||
        b[1].reactions - a[1].reactions ||
        a[0].localeCompare(b[0]),
    )
    .slice(0, 5)
    .map(([playerName, data]) => ({
      playerName,
      value: data.count,
      subtitle: `${data.reactions} reactions`,
    }));

  return {
    biggestHeater,
    atmAward,
    mostHighlights,
  };
}

/**
 * Rivalry trophy score: 10 pts per logged session + 5 pts per highlight + 1 pt per reaction.
 */
export function computeRivalryStats(
  sessions: PokerSession[],
  highlights: Highlight[],
): RivalryStats {
  const calc = (campus: "ucla" | "usc") => {
    const sCount = sessions.filter((s) => s.campus === campus).length;
    const hList = highlights.filter((h) => h.campus === campus);
    const reactions = hList.reduce((acc, h) => acc + totalReactionsForHighlight(h), 0);
    return {
      sessions: sCount,
      highlights: hList.length,
      totalReactions: reactions,
      score: sCount * 10 + hList.length * 5 + reactions,
    };
  };

  const ucla = calc("ucla");
  const usc = calc("usc");
  const leader =
    ucla.score > usc.score ? "ucla" : usc.score > ucla.score ? "usc" : "tied";

  return { ucla, usc, leader };
}

export function formatRecapText(
  session: PokerSession,
  highlights: Highlight[],
): string {
  const campus = CAMPUS_META[session.campus].name;
  const summary = computeGreedySettlement(session.players);
  const awards = computeSessionAwards(session, highlights);

  const lines: string[] = [
    `🃏 ${campus} POKER NIGHT RECAP — ${session.title}`,
    `📍 ${session.location}`,
    "",
  ];

  if (awards.biggestHeater) {
    lines.push(
      `🔥 Biggest Heater: ${awards.biggestHeater.playerName} (${awards.biggestHeater.label})`,
    );
  }
  if (awards.atmAward) {
    lines.push(
      `🏧 ATM Award: ${awards.atmAward.playerName} (${awards.atmAward.label})`,
    );
  }
  if (awards.topHighlight) {
    const cardsStr =
      awards.topHighlight.cards.length > 0
        ? ` [${awards.topHighlight.cards.map(formatCardCode).join(" ")}]`
        : "";
    lines.push(
      `🎬 Top Moment: ${awards.topHighlight.playerName}${cardsStr} — "${awards.topHighlight.caption}"`,
    );
  }

  lines.push("", "🏆 Top Standings:");
  for (const p of summary.playerResults.slice(0, 4)) {
    lines.push(`• ${p.name}: ${formatUnits(p.net, session.mode, true)}`);
  }

  lines.push("", "Tracked with Campus Poker (Play-Chips Social Ledger)");
  return lines.join("\n");
}
