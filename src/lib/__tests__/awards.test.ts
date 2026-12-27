import { describe, expect, it } from "vitest";
import {
  computeCampusLeaderboards,
  computeRivalryStats,
  computeSessionAwards,
  formatRecapText,
} from "../awards";
import type { Highlight, PokerSession } from "../../types";

const sampleSessions: PokerSession[] = [
  {
    id: "s-ucla-1",
    joinCode: "UCL101",
    title: "Westwood Friday",
    campus: "ucla",
    location: "De Neve Lounge",
    mode: "play_chips",
    defaultBuyIn: 1000,
    status: "completed",
    createdAt: "2026-12-25T05:00:00Z",
    players: [
      { id: "p1", name: "Daksh", buyInCount: 1, totalBuyIn: 1000, finalStack: 2400 },
      { id: "p2", name: "Ethan", buyInCount: 3, totalBuyIn: 3000, finalStack: 1600 },
    ],
  },
  {
    id: "s-usc-1",
    joinCode: "UCL101",
    title: "Trojan Turbo",
    campus: "usc",
    location: "USC Village",
    mode: "play_chips",
    defaultBuyIn: 1000,
    status: "completed",
    createdAt: "2026-12-25T06:00:00Z",
    players: [
      { id: "p3", name: "Chloe", buyInCount: 1, totalBuyIn: 1000, finalStack: 1400 },
      { id: "p4", name: "Noah", buyInCount: 1, totalBuyIn: 1000, finalStack: 600 },
    ],
  },
];

const sampleHighlights: Highlight[] = [
  {
    id: "h1",
    sessionId: "s-ucla-1",
    campus: "ucla",
    type: "insane_bluff",
    playerName: "Daksh",
    cards: [
      { rank: "7", suit: "clubs" },
      { rank: "2", suit: "diamonds" },
    ],
    potSize: 1200,
    caption: "Shoved 7-2 offsuit on the river and showed",
    createdAt: "2026-12-25T06:10:00Z",
    reactions: { fire: 8, skull: 3, clown: 5 },
  },
];

describe("awards & campus leaderboards", () => {
  it("computes Biggest Heater, ATM Award, and Top Highlight", () => {
    const awards = computeSessionAwards(sampleSessions[0], sampleHighlights);
    expect(awards.biggestHeater?.playerName).toBe("Daksh");
    expect(awards.biggestHeater?.value).toBe(1400);
    expect(awards.atmAward?.playerName).toBe("Ethan");
    expect(awards.atmAward?.value).toBe(3);
    expect(awards.topHighlight?.id).toBe("h1");
  });

  it("derives campus leaderboards dynamically", () => {
    const boards = computeCampusLeaderboards("ucla", sampleSessions, sampleHighlights);
    expect(boards.biggestHeater[0].playerName).toBe("Daksh");
    expect(boards.atmAward[0].playerName).toBe("Ethan");
    expect(boards.mostHighlights[0].playerName).toBe("Daksh");
    expect(boards.mostHighlights[0].value).toBe(1);
  });

  it("computes UCLA vs USC rivalry trophy score", () => {
    const rivalry = computeRivalryStats(sampleSessions, sampleHighlights);
    expect(rivalry.ucla.score).toBe(10 + 5 + 16);
    expect(rivalry.usc.score).toBe(10);
    expect(rivalry.leader).toBe("ucla");
  });

  it("formats recap text with cards and awards", () => {
    const recap = formatRecapText(sampleSessions[0], sampleHighlights);
    expect(recap).toContain("UCLA POKER NIGHT RECAP");
    expect(recap).toContain("7♣ 2♦");
    expect(recap).toContain("Biggest Heater: Daksh");
  });
});
