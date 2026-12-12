import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

import { promoteReserves } from "@/features/tournaments/entries";
import { statusBadge } from "@/features/tournaments/constants";

/** Tiny in-memory stand-in for the Prisma transaction: only what promoteReserves touches. */
function fakeTx(init: { status?: string; max?: number | null; participants?: { id: string; userId: string; name: string }[]; holds?: number; reserves?: { id: string; userId: string; name: string; paidAt: number }[] }) {
  const state = {
    tournament: { status: init.status ?? "REGISTRATION", maxParticipants: init.max === undefined ? 4 : init.max },
    participants: [...(init.participants ?? [])],
    holds: init.holds ?? 0,
    reserves: (init.reserves ?? []).map((r) => ({ ...r, kind: "RESERVE", status: "PAID", participantId: null as string | null, note: null as string | null, chances: 1, members: null, answers: null })),
  };
  const tx = {
    tournament: { findUnique: async () => state.tournament },
    tournamentParticipant: {
      count: async () => state.participants.length,
      findFirst: async ({ where }: { where: { userId?: string; name?: string } }) => state.participants.find((p) => (where.userId ? p.userId === where.userId : p.name === where.name)) ?? null,
      create: async ({ data }: { data: { userId: string; name: string } }) => {
        const p = { id: `p${state.participants.length + 1}`, userId: data.userId, name: data.name };
        state.participants.push(p);
        return p;
      },
    },
    tournamentEntry: {
      count: async () => state.holds,
      findFirst: async () => [...state.reserves].filter((r) => r.status === "PAID" && !r.participantId).sort((a, b) => a.paidAt - b.paidAt)[0] ?? null,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        Object.assign(state.reserves.find((r) => r.id === where.id)!, data);
      },
    },
  };
  return { tx: tx as never, state };
}

const R = (id: string, userId: string, name: string, paidAt: number) => ({ id, userId, name, paidAt });

describe("paid reserves join automatically when a place opens (before the start)", () => {
  it("fills the free places in the order the reserves paid", async () => {
    const { tx, state } = fakeTx({ max: 4, participants: [{ id: "p1", userId: "u1", name: "a" }, { id: "p2", userId: "u2", name: "b" }], reserves: [R("r2", "u4", "d", 20), R("r1", "u3", "c", 10), R("r3", "u5", "e", 30)] });
    expect(await promoteReserves(tx, "t")).toBe(2);
    expect(state.participants.map((p) => p.name)).toEqual(["a", "b", "c", "d"]);
    expect(state.reserves.find((r) => r.id === "r3")!.participantId).toBeNull(); // still waiting: the tournament is full again
    expect(state.reserves.find((r) => r.id === "r1")!.participantId).toBe("p3");
  });

  it("does nothing while full, without a capacity, after the start, or when no reserve waits", async () => {
    const full = fakeTx({ max: 2, participants: [{ id: "p1", userId: "u1", name: "a" }, { id: "p2", userId: "u2", name: "b" }], reserves: [R("r1", "u3", "c", 1)] });
    expect(await promoteReserves(full.tx, "t")).toBe(0);
    expect(await promoteReserves(fakeTx({ max: null, reserves: [R("r1", "u3", "c", 1)] }).tx, "t")).toBe(0);
    expect(await promoteReserves(fakeTx({ status: "IN_PROGRESS", reserves: [R("r1", "u3", "c", 1)] }).tx, "t")).toBe(0);
    expect(await promoteReserves(fakeTx({}).tx, "t")).toBe(0);
  });

  it("does not take a place somebody is paying for right now", async () => {
    const { tx, state } = fakeTx({ max: 3, participants: [{ id: "p1", userId: "u1", name: "a" }, { id: "p2", userId: "u2", name: "b" }], holds: 1, reserves: [R("r1", "u3", "c", 1)] });
    expect(await promoteReserves(tx, "t")).toBe(0);
    expect(state.participants).toHaveLength(2);
  });

  it("a reserve whose person is already a player is marked for refund; names stay unique", async () => {
    const { tx, state } = fakeTx({ max: 4, participants: [{ id: "p1", userId: "u1", name: "علی" }], reserves: [R("r1", "u1", "علی", 1), R("r2", "u9", "علی", 2)] });
    expect(await promoteReserves(tx, "t")).toBe(1);
    expect(state.reserves.find((r) => r.id === "r1")!.status).toBe("REFUND_NEEDED");
    expect(state.participants.map((p) => p.name)).toEqual(["علی", "علی (2)"]);
  });
});

describe("registration badge", () => {
  const base = { status: "REGISTRATION" as const, maxParticipants: 16, entryFee: "0", allowSelfRegistration: true, reserveEnabled: false };
  it("is «ثبت‌نام باز» while there is room, «ثبت‌نام تکمیل شد» when full", () => {
    expect(statusBadge(base, 10).label).toBe("ثبت‌نام باز");
    expect(statusBadge(base, 16).label).toBe("ثبت‌نام تکمیل شد");
    expect(statusBadge({ ...base, maxParticipants: null }, 500).label).toBe("ثبت‌نام باز");
  });
  it("is «لیست رزرو فعال است» when full and the paid reserve list is open", () => {
    expect(statusBadge({ ...base, entryFee: "500000", reserveEnabled: true }, 16).label).toBe("لیست رزرو فعال است");
    expect(statusBadge({ ...base, entryFee: "500000", reserveEnabled: true }, 15).label).toBe("ثبت‌نام باز");
    expect(statusBadge({ ...base, entryFee: "0", reserveEnabled: true }, 16).label).toBe("ثبت‌نام تکمیل شد"); // reserve needs a fee
  });
  it("other statuses keep their normal label", () => {
    expect(statusBadge({ ...base, status: "IN_PROGRESS" as never }, 16).label).toBe("در حال برگزاری");
  });
});
