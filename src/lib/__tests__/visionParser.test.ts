import { describe, expect, it } from "vitest";
import {
  evaluateVisionShowdown,
  normalizeBoardCards,
  normalizeFoldedPlayers,
  normalizeVisionCard,
  normalizeVisionResponse,
  visionBadgeLabel,
} from "../visionParser";
import type { PlayingCard } from "../../types";

const c = (s: string): PlayingCard => {
  const card = normalizeVisionCard(s);
  if (!card) throw new Error(`bad card ${s}`);
  return card;
};

describe("visionParser card normalization", () => {
  it("normalizes 10 and T to the internal T rank and accepts lowercase suits", () => {
    expect(normalizeVisionCard({ rank: "10", suit: "hearts" })).toEqual({ rank: "T", suit: "hearts" });
    expect(normalizeVisionCard({ rank: "T", suit: "Spades" })).toEqual({ rank: "T", suit: "spades" });
    expect(normalizeVisionCard({ rank: "a", suit: "CLUBS" })).toEqual({ rank: "A", suit: "clubs" });
    expect(normalizeVisionCard("kd")).toEqual({ rank: "K", suit: "diamonds" });
    expect(normalizeVisionCard("10♠")).toEqual({ rank: "T", suit: "spades" });
    expect(normalizeVisionCard("Q of hearts")).toEqual({ rank: "Q", suit: "hearts" });
  });

  it("rejects invalid ranks and suits", () => {
    expect(normalizeVisionCard({ rank: "1", suit: "hearts" })).toBeNull();
    expect(normalizeVisionCard({ rank: "A", suit: "stars" })).toBeNull();
    expect(normalizeVisionCard(null)).toBeNull();
    expect(normalizeVisionCard(42)).toBeNull();
  });

  it("parses a valid board, drops invalid cards, removes duplicates and caps at 5", () => {
    const board = normalizeBoardCards([
      { rank: "10", suit: "spades" },
      { rank: "J", suit: "spades" },
      { rank: "j", suit: "SPADES" }, // duplicate
      { rank: "X", suit: "hearts" }, // invalid
      "Qh",
      { rank: "K", suit: "diamonds" },
      { rank: "2", suit: "clubs" },
      { rank: "3", suit: "clubs" }, // 6th valid -> capped
    ]);
    expect(board).toEqual([
      { rank: "T", suit: "spades" },
      { rank: "J", suit: "spades" },
      { rank: "Q", suit: "hearts" },
      { rank: "K", suit: "diamonds" },
      { rank: "2", suit: "clubs" },
    ]);
  });

  it("deduplicates board cards against locked player hole cards", () => {
    const locked: PlayingCard[] = [c("Ah"), c("Kd")];
    const board = normalizeBoardCards(
      [
        { rank: "A", suit: "hearts" }, // locked hole card -> dropped
        { rank: "7", suit: "clubs" },
        { rank: "K", suit: "diamonds" }, // locked hole card -> dropped
        { rank: "2", suit: "spades" },
      ],
      locked,
    );
    expect(board).toEqual([
      { rank: "7", suit: "clubs" },
      { rank: "2", suit: "spades" },
    ]);
  });
});

describe("visionParser folded players", () => {
  const seated = ["Maya", "Jordan", "Devon"];

  it("matches folded names case-insensitively to seated players", () => {
    expect(normalizeFoldedPlayers(["jordan", "Nobody"], seated)).toEqual(["Jordan"]);
    expect(normalizeFoldedPlayers([{ name: "DEVON" }], seated)).toEqual(["Devon"]);
  });

  it("never marks every seated player folded", () => {
    expect(normalizeFoldedPlayers(["Maya", "Jordan", "Devon"], seated)).toHaveLength(2);
  });

  it("filters folded players before winner evaluation", () => {
    const board = [c("Ah"), c("Kh"), c("Qh"), c("2c"), c("3d")];
    const players = [
      { name: "Maya", university: "ucla" as const, holeCards: [c("Jh"), c("Th")] }, // royal flush
      { name: "Jordan", university: "usc" as const, holeCards: [c("2s"), c("2h")] }, // full house? trips
      { name: "Devon", university: "berkeley" as const, holeCards: [c("9c"), c("9d")] },
    ];
    const all = evaluateVisionShowdown(board, players, []);
    expect(all.outcome?.winners.map((w) => w.name)).toEqual(["Maya"]);

    const foldedMaya = evaluateVisionShowdown(board, players, ["maya"]);
    expect(foldedMaya.contenders.map((p) => p.name)).toEqual(["Jordan", "Devon"]);
    expect(foldedMaya.outcome?.winners.map((w) => w.name)).not.toContain("Maya");
    expect(foldedMaya.folded.map((p) => p.name)).toEqual(["Maya"]);
  });

  it("declares the last remaining player the winner when everyone else folded", () => {
    const players = [
      { name: "Maya", university: "ucla" as const, holeCards: [c("Jh"), c("Th")] },
      { name: "Jordan", university: "usc" as const, holeCards: [c("2s"), c("2h")] },
    ];
    const res = evaluateVisionShowdown([], players, ["Jordan"]);
    expect(res.wonByFold).toBe(true);
    expect(res.contenders.map((p) => p.name)).toEqual(["Maya"]);
  });
});

describe("visionParser malformed responses", () => {
  it("handles null, strings and partial objects gracefully", () => {
    for (const raw of [null, undefined, "oops", 12, [], {}]) {
      const v = normalizeVisionResponse(raw);
      expect(v.boardCards).toEqual([]);
      expect(v.foldedPlayers).toEqual([]);
      expect(v.actionLog).toEqual([]);
      expect(v.confidence).toBe("low");
      expect(v.visionUsed).toBe(false);
      expect(v.aiSummary).toBe("");
    }
  });

  it("keeps valid fields from a partial response and sanitizes the rest", () => {
    const v = normalizeVisionResponse(
      {
        boardCards: [{ rank: "10", suit: "hearts" }, "bad", { rank: "A", suit: "clubs" }],
        foldedPlayers: "Maya",
        actionLog: ["Flop Th Ac 7s", 5, { text: "Jordan folds" }],
        confidence: "HIGH",
        visionUsed: true,
        mode: "gemini-video",
        aiSummary: "  Maya ships it.  ",
      },
      { seatedNames: ["Maya", "Jordan"] },
    );
    expect(v.boardCards).toEqual([
      { rank: "T", suit: "hearts" },
      { rank: "A", suit: "clubs" },
    ]);
    expect(v.foldedPlayers).toEqual([]);
    expect(v.actionLog).toEqual(["Flop Th Ac 7s", "Jordan folds"]);
    expect(v.confidence).toBe("high");
    expect(v.aiSummary).toBe("Maya ships it.");
    expect(visionBadgeLabel(v, true)).toContain("AI Vision · High confidence");
  });

  it("labels demo mode clearly", () => {
    const v = normalizeVisionResponse({ mode: "demo", visionUsed: false });
    expect(visionBadgeLabel(v, false)).toBe(
      "Demo Mode · Connect Supabase + Gemini key for live AI vision",
    );
  });
});
