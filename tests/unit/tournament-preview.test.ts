import { describe, expect, it } from "vitest";
import { doubleElimination, groupStage, singleElimination } from "@/features/tournaments/engine";
import { knockoutFromLabels, placeLabel, startPreview, type PreviewSlot } from "@/features/tournaments/preview";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const base = { groupCount: null, doubleRoundRobin: false };
const pid = (s: PreviewSlot) => (s.kind === "player" ? s.id : s.kind === "bye" ? null : `?${s.label}`);

describe("start preview = what the start builds", () => {
  it("single elimination: seed 1 meets the last seed, top seeds get the byes, later rounds are placeholders", () => {
    const p = startPreview({ ...base, format: "SINGLE_ELIMINATION" }, ids(8));
    const rounds = p!.sections[0]!.rounds!;
    expect(rounds).toHaveLength(3);
    expect(rounds[0]!.matches.map((m) => [pid(m.a), pid(m.b)])).toContainEqual(["p1", "p8"]);
    expect(rounds[1]!.matches.every((m) => m.a.kind === "tbd" && m.b.kind === "tbd")).toBe(true);
    const five = startPreview({ ...base, format: "SINGLE_ELIMINATION" }, ids(5))!.sections[0]!.rounds![0]!;
    expect(five.matches.filter((m) => m.a.kind === "bye" || m.b.kind === "bye")).toHaveLength(3); // 8 slots, 3 byes
    // a bye winner is already known in round 2
    const r2 = startPreview({ ...base, format: "SINGLE_ELIMINATION" }, ids(5))!.sections[0]!.rounds![1]!;
    expect(r2.matches.some((m) => m.a.kind === "player" || m.b.kind === "player")).toBe(true);
  });

  it("double elimination: first round equals the real winners-bracket round 1; losers bracket and grand final are listed", () => {
    for (const n of [4, 6, 9, 16]) {
      const p = startPreview({ ...base, format: "DOUBLE_ELIMINATION" }, ids(n))!;
      const rounds = p.sections[0]!.rounds!;
      const real = doubleElimination(ids(n)).filter((m) => m.stage === "WINNERS" && m.round === 1).sort((a, b) => a.position - b.position).map((m) => [m.player1, m.player2]);
      expect(rounds[0]!.matches.map((m) => [pid(m.a), pid(m.b)])).toEqual(real);
      expect(rounds.some((r) => r.name.startsWith("جدول بازندگان"))).toBe(true);
      expect(rounds.some((r) => r.name === "فینال بزرگ")).toBe(true);
    }
  });

  it("double elimination without losers bracket is a single bracket", () => {
    const p = startPreview({ ...base, format: "DOUBLE_ELIMINATION", losersBracket: false }, ids(8))!;
    expect(p.sections[0]!.rounds).toHaveLength(singleElimination(ids(8)).reduce((m, s) => Math.max(m, s.round), 0));
  });

  it("swapping two players in the list swaps them in the pairs", () => {
    const list = ids(8);
    [list[1], list[7]] = [list[7], list[1]]; // p2 <-> p8
    const p = startPreview({ ...base, format: "SINGLE_ELIMINATION" }, list)!;
    expect(p.sections[0]!.rounds![0]!.matches.map((m) => [pid(m.a), pid(m.b)])).toContainEqual(["p1", "p2"]);
  });

  it("league: every pair meets exactly once", () => {
    const p = startPreview({ ...base, format: "ROUND_ROBIN" }, ids(6))!;
    const rounds = p.sections[0]!.rounds!;
    expect(rounds).toHaveLength(5);
    const pairs = rounds.flatMap((r) => r.matches.map((m) => [pid(m.a), pid(m.b)].sort().join("-")));
    expect(new Set(pairs).size).toBe(15);
  });

  it("groups: real groups plus a knockout with placeholders (first of A meets second of B)", () => {
    const g = startPreview({ format: "GROUPS_KNOCKOUT", groupCount: 2, doubleRoundRobin: false, advancePerGroup: 2 }, ids(8))!;
    expect(g.sections[0]!.groups).toEqual(groupStage(ids(8), 2).groups);
    expect(g.sections[1]!.title).toBe("بازی‌های گروه A"); // group fixtures come right after the groups
    const ko = g.sections.find((s) => s.title === "مرحلهٔ حذفی")!.rounds!;
    expect(ko).toHaveLength(2); // semi-final + final
    expect(ko[0]!.matches.map((m) => [pid(m.a), pid(m.b)])).toContainEqual(["?اول گروه A", "?دوم گروه B"]);
    expect(startPreview({ format: "GROUPS_KNOCKOUT", groupCount: 4, doubleRoundRobin: false }, ids(6))).toBeNull();
  });

  it("«سهم» mode: one section per table plus the champions' final", () => {
    const chances = { p1: 3, p2: 2, p3: 2, p4: 1 };
    const p = startPreview({ ...base, format: "DOUBLE_ELIMINATION", chanceCount: 3, advancePerGroup: 1 }, ["p1", "p2", "p3", "p4"], chances)!;
    expect(p.sections).toHaveLength(4); // 3 tables + final
    expect(p.sections[0]!.title).toContain("جدول سهم ۱");
    expect(p.sections[2]!.note).toContain("خودکار"); // table 3 has only p1
    expect(p.sections[3]!.title).toBe("فینال قهرمانان");
  });

  it("«سهم» mode with the losers bracket off: single-elimination tables, no losers bracket / grand final", () => {
    const chances = { p1: 2, p2: 2, p3: 1, p4: 1 };
    const p = startPreview({ ...base, format: "DOUBLE_ELIMINATION", chanceCount: 2, advancePerGroup: 1, losersBracket: false }, ["p1", "p2", "p3", "p4"], chances)!;
    expect(p.sections).toHaveLength(3); // 2 tables + champions' final
    const names = p.sections.flatMap((s) => (s.rounds ?? []).map((r) => r.name));
    expect(names.some((n) => n.includes("بازندگان") || n.includes("فینال بزرگ"))).toBe(false);
    expect(p.sections[0]!.rounds!.map((r) => r.matches.length)).toEqual([2, 1]); // 4 players: semi-finals + final
    expect(p.sections[1]!.rounds!).toHaveLength(1); // 2 players: just the final
    expect(p.sections[2]!.title).toBe("فینال قهرمانان");
  });

  it("swiss shows round 1 only; leaderboard and too few players have no preview", () => {
    const s = startPreview({ ...base, format: "SWISS" }, ids(5))!;
    expect(s.sections[0]!.rounds).toHaveLength(1);
    expect(s.sections[0]!.rounds![0]!.matches.some((m) => m.b.kind === "bye")).toBe(true);
    expect(startPreview({ ...base, format: "LEADERBOARD" }, ids(6))).toBeNull();
    expect(startPreview({ ...base, format: "SINGLE_ELIMINATION" }, ids(1))).toBeNull();
  });
});

describe("knockout preview from labels (shown while the groups are being played)", () => {
  it("pairs group winners with runners-up of another group and shows current leaders", () => {
    const labels = [["علی · اول گروه A (فعلاً)", "دوم گروه A"], ["اول گروه B", "رضا · دوم گروه B (فعلاً)"]];
    const rounds = knockoutFromLabels(labels, false);
    expect(rounds).toHaveLength(2);
    const first = rounds[0]!.matches.map((m) => [pid(m.a), pid(m.b)]);
    expect(first).toContainEqual(["?علی · اول گروه A (فعلاً)", "?رضا · دوم گروه B (فعلاً)"]);
    expect(knockoutFromLabels([["اول گروه A"]], false)).toEqual([]);
    expect(placeLabel(0)).toBe("اول");
    expect(placeLabel(1)).toBe("دوم");
  });
});

