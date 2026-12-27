import { describe, expect, it } from "vitest";
import { computeGreedySettlement, formatSettlementText } from "../settlement";
import type { PlayerEntry, PokerSession } from "../../types";

describe("computeGreedySettlement", () => {
  it("computes minimal transfers for a balanced 4-player game", () => {
    const players: PlayerEntry[] = [
      { id: "1", name: "Daksh", buyInCount: 1, totalBuyIn: 1000, finalStack: 1800 },
      { id: "2", name: "Maya", buyInCount: 1, totalBuyIn: 1000, finalStack: 1200 },
      { id: "3", name: "Leo", buyInCount: 2, totalBuyIn: 2000, finalStack: 1100 },
      { id: "4", name: "Sam", buyInCount: 1, totalBuyIn: 1000, finalStack: 900 },
    ];

    const summary = computeGreedySettlement(players);
    expect(summary.isBalanced).toBe(true);
    expect(summary.discrepancy).toBe(0);
    expect(summary.totalBuyIns).toBe(5000);
    expect(summary.totalStacks).toBe(5000);

    // Leo (-900) pays Daksh (+800) 800, then pays Maya (+200) 100; Sam (-100) pays Maya 100 -> 3 transfers
    expect(summary.transfers).toEqual([
      { from: "Leo", to: "Daksh", amount: 800 },
      { from: "Leo", to: "Maya", amount: 100 },
      { from: "Sam", to: "Maya", amount: 100 },
    ]);
  });

  it("detects surplus or deficit when chip counts do not match buy-ins", () => {
    const players: PlayerEntry[] = [
      { id: "1", name: "A", buyInCount: 1, totalBuyIn: 500, finalStack: 700 },
      { id: "2", name: "B", buyInCount: 1, totalBuyIn: 500, finalStack: 250 },
    ];

    const summary = computeGreedySettlement(players);
    expect(summary.isBalanced).toBe(false);
    expect(summary.discrepancy).toBe(-50);
  });

  it("returns zero transfers when everyone breaks even", () => {
    const players: PlayerEntry[] = [
      { id: "1", name: "A", buyInCount: 1, totalBuyIn: 500, finalStack: 500 },
      { id: "2", name: "B", buyInCount: 1, totalBuyIn: 500, finalStack: 500 },
    ];
    const summary = computeGreedySettlement(players);
    expect(summary.transfers).toEqual([]);
    expect(summary.isBalanced).toBe(true);
  });

  it("formats a clean shareable summary string", () => {
    const session: PokerSession = {
      id: "s1",
      joinCode: "UCL303",
      title: "Boelter Night",
      campus: "ucla",
      location: "Boelter 5440",
      mode: "play_chips",
      defaultBuyIn: 1000,
      status: "completed",
      createdAt: "2026-12-26T04:00:00Z",
      players: [
        { id: "1", name: "Daksh", buyInCount: 1, totalBuyIn: 1000, finalStack: 1500 },
        { id: "2", name: "Kai", buyInCount: 1, totalBuyIn: 1000, finalStack: 500 },
      ],
    };
    const summary = computeGreedySettlement(session.players);
    const text = formatSettlementText(session, summary);
    expect(text).toContain("Boelter Night — UCLA");
    expect(text).toContain("Kai → Daksh: 500 chips");
  });
});
