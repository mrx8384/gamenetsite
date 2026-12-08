import { describe, expect, it, vi } from "vitest";

// The service module talks to the database; only the pure ranking helper is exercised here.
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/features/tournaments/entries", () => ({ markEntryForRefund: vi.fn(), refundUnusedReserves: vi.fn() }));

import { chanceQualifiers } from "@/features/tournaments/service";

type Row = Parameters<typeof chanceQualifiers>[2][number];
const row = (o: Partial<Row> & Pick<Row, "stage" | "round" | "player1Id" | "player2Id" | "winnerSlot" | "groupIndex">): Row => ({
  player2Bye: false,
  status: "COMPLETED",
  score1: null,
  score2: null,
  ...o,
});

const base = { chanceCount: 3, advancePerGroup: 1, losersBracket: false, pointsWin: 3, pointsDraw: 1, pointsLoss: 0, tiebreak: "goal_difference" };
const players = [
  { id: "p1", seed: 1, groupIndex: null, chances: 3 },
  { id: "p2", seed: 2, groupIndex: null, chances: 1 },
  { id: "p3", seed: 3, groupIndex: null, chances: 2 },
  { id: "p4", seed: 4, groupIndex: null, chances: 1 },
];
// table 0 (everyone): p1-p4 and p2-p3 in the semi-finals, p3 beats p1 in the final; table 1 (p1, p3): p1 wins the final; table 2: only p1.
const matches: Row[] = [
  row({ stage: "WINNERS", round: 1, player1Id: "p1", player2Id: "p4", winnerSlot: 1, groupIndex: 0 }),
  row({ stage: "WINNERS", round: 1, player1Id: "p2", player2Id: "p3", winnerSlot: 2, groupIndex: 0 }),
  row({ stage: "WINNERS", round: 2, player1Id: "p1", player2Id: "p3", winnerSlot: 2, groupIndex: 0 }),
  row({ stage: "WINNERS", round: 1, player1Id: "p1", player2Id: "p3", winnerSlot: 1, groupIndex: 1 }),
];

describe("chanceQualifiers with the losers bracket off (single-elimination tables)", () => {
  it("takes the champion of every table; a table with one player qualifies that player; one person may qualify twice", () => {
    expect(chanceQualifiers(base, players, matches)).toEqual([["p3"], ["p1"], ["p1"]]);
  });

  it("takes the top K per table: champion, finalist, then by round of elimination (ties by seed)", () => {
    const two = chanceQualifiers({ ...base, advancePerGroup: 2 }, players, matches);
    expect(two[0]).toEqual(["p3", "p1"]);
    expect(two[1]).toEqual(["p1", "p3"]);
    const three = chanceQualifiers({ ...base, advancePerGroup: 3 }, players, matches);
    expect(three[0]).toEqual(["p3", "p1", "p2"]); // p2 and p4 lost a semi-final → tie → lower seed number first
  });

  it("double-elimination tables (default) are still ranked with the double-elimination rules", () => {
    // 2 players, winners final p1 beats p2, grand final p1 beats p2
    const de: Row[] = [
      row({ stage: "WINNERS", round: 1, player1Id: "p1", player2Id: "p2", winnerSlot: 1, groupIndex: 0 }),
      row({ stage: "GRAND_FINAL", round: 1, player1Id: "p1", player2Id: "p2", winnerSlot: 1, groupIndex: 0 }),
    ];
    const q = chanceQualifiers({ ...base, chanceCount: 1, losersBracket: true }, players.slice(0, 2).map((p) => ({ ...p, chances: 1 })), de);
    expect(q).toEqual([["p1"]]);
  });
});
