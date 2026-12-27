import { describe, expect, it } from "vitest";
import { parseHighlightSentence } from "../highlightParser";

describe("parseHighlightSentence", () => {
  it("extracts player, 7-2 offsuit, pot size, and type from a spoken sentence", () => {
    const result = parseHighlightSentence(
      "Jake just rivered a straight with 7-2 offsuit for a 400 chip pot",
      ["Daksh", "Maya", "Jake"],
    );

    expect(result.playerName).toBe("Jake");
    expect(result.type).toBe("crazy_hand");
    expect(result.potSize).toBe(400);
    expect(result.cards).toEqual([
      { rank: "7", suit: "clubs" },
      { rank: "2", suit: "diamonds" },
    ]);
    expect(result.caption).toContain("Jake just rivered");
  });

  it("extracts suited hands and insane_bluff type", () => {
    const result = parseHighlightSentence(
      "Maya bluffed Alex with Ace King suited for 250 chips",
      ["Daksh", "Maya", "Alex"],
    );

    expect(result.playerName).toBe("Maya");
    expect(result.type).toBe("insane_bluff");
    expect(result.potSize).toBe(250);
    expect(result.cards).toEqual([
      { rank: "A", suit: "spades" },
      { rank: "K", suit: "spades" },
    ]);
  });

  it("extracts pocket pairs and bad_beat type", () => {
    const result = parseHighlightSentence(
      "Leo took a bad beat with pocket aces cracked for a 600 chip pot",
      ["Daksh", "Leo"],
    );

    expect(result.playerName).toBe("Leo");
    expect(result.type).toBe("bad_beat");
    expect(result.potSize).toBe(600);
    expect(result.cards).toEqual([
      { rank: "A", suit: "spades" },
      { rank: "A", suit: "hearts" },
    ]);
  });

  it("detects table quotes and shorthand notation", () => {
    const quote = parseHighlightSentence(
      'Ethan yelled "I only fold laundry" after calling 300 chips',
      ["Ethan"],
    );
    expect(quote.playerName).toBe("Ethan");
    expect(quote.type).toBe("table_quote");
    expect(quote.potSize).toBe(300);

    const shorthand = parseHighlightSentence("Priya jammed QJs for a 520 pot", ["Priya"]);
    expect(shorthand.cards).toEqual([
      { rank: "Q", suit: "spades" },
      { rank: "J", suit: "spades" },
    ]);
    expect(shorthand.potSize).toBe(520);
  });
});
