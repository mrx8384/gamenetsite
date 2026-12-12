import { describe, expect, it } from "vitest";
import { jalaliMonthRange, summarizeSubscriptions, type SubscriptionRowInput } from "@/features/subscriptions/sales-summary";

const d = (s: string) => new Date(s);
const BIG = (n: number) => BigInt(n);
const sub = (o: Partial<SubscriptionRowInput> & Pick<SubscriptionRowInput, "id" | "partner">): SubscriptionRowInput => ({
  status: "ACTIVE",
  startsAt: d("2026-11-20T00:00:00Z"),
  endsAt: d("2027-01-20T00:00:00Z"),
  createdAt: d("2026-11-20T00:00:00Z"),
  plan: { name: "ماهانه" },
  payment: null,
  ...o,
});
const A = { id: "a", businessName: "گیمنت برنابئو" };
const B = { id: "b", businessName: "کافه گیم اینفینیتی" };

describe("Jalali month range (Tehran time)", () => {
  it("1405-09-18 (9 Dec 2026) is in آذر 1405: 1 Azar 1405 = 22 Nov 2026 00:00 Tehran, 1 Dey = 22 Dec 2026", () => {
    const m = jalaliMonthRange(d("2026-12-09T08:00:00Z"));
    expect([m.jy, m.jm, m.name, m.label]).toEqual([1405, 9, "آذر", "آذر ۱۴۰۵"]);
    expect(m.start.toISOString()).toBe("2026-11-21T20:30:00.000Z");
    expect(m.end.toISOString()).toBe("2026-12-21T20:30:00.000Z");
  });
  it("the month changes at Tehran midnight, not UTC midnight", () => {
    expect(jalaliMonthRange(d("2026-12-21T20:29:00Z")).jm).toBe(9);
    expect(jalaliMonthRange(d("2026-12-21T20:31:00Z")).jm).toBe(10);
  });
  it("rolls over the year (Esfand → Farvardin)", () => {
    const m = jalaliMonthRange(d("2027-03-10T12:00:00Z")); // 19 Esfand 1405
    expect([m.jy, m.jm]).toEqual([1405, 12]);
    expect(m.end.getTime()).toBeGreaterThan(m.start.getTime());
  });
});

describe("subscription sales summary", () => {
  const now = d("2026-12-09T08:00:00Z"); // آذر ۱۴۰۵
  const rows = [
    sub({ id: "1", partner: A, payment: { status: "SUCCEEDED", amount: BIG(5_000_000), createdAt: d("2026-12-01T10:00:00Z") } }), // this month
    sub({ id: "2", partner: A, createdAt: d("2026-10-01T00:00:00Z"), startsAt: d("2026-10-01T00:00:00Z"), endsAt: d("2026-11-01T00:00:00Z"), payment: { status: "SUCCEEDED", amount: BIG(3_000_000), createdAt: d("2026-10-01T10:00:00Z") } }), // older
    sub({ id: "3", partner: B, status: "INACTIVE", createdAt: d("2026-12-05T00:00:00Z"), payment: { status: "FAILED", amount: BIG(9_000_000), createdAt: d("2026-12-05T10:00:00Z") } }), // failed payment: not a sale
    sub({ id: "4", partner: B, createdAt: d("2026-09-01T00:00:00Z"), startsAt: d("2026-09-01T00:00:00Z"), endsAt: d("2026-10-01T00:00:00Z") }), // free grant, expired
  ];
  const s = summarizeSubscriptions(rows, now);

  it("counts only succeeded payments, per month and in total", () => {
    expect(s.monthTotal).toBe(BIG(5_000_000));
    expect(s.monthPurchases).toBe(1);
    const a = s.groups.find((g) => g.partner.id === "a")!;
    expect(a.totalPaid).toBe(BIG(8_000_000));
    expect(a.monthPaid).toBe(BIG(5_000_000));
    const b = s.groups.find((g) => g.partner.id === "b")!;
    expect(b.totalPaid).toBe(BIG(0));
    expect(b.subscriptions.map((x) => x.paid)).toEqual([BIG(0), BIG(0)]);
  });

  it("groups by partner, newest first, with the current subscription and partners that have one first", () => {
    expect(s.groups.map((g) => g.partner.id)).toEqual(["a", "b"]);
    expect(s.groups[0]!.subscriptions.map((x) => x.id)).toEqual(["1", "2"]);
    expect(s.groups[0]!.current?.id).toBe("1");
    expect(s.partnersWithCurrent).toBe(1); // B only has a failed (INACTIVE) purchase and an expired grant
  });

  it("a partner with no current subscription sorts after those who have one", () => {
    const only = summarizeSubscriptions([rows[3]!, rows[0]!], now);
    expect(only.groups.map((g) => g.partner.id)).toEqual(["a", "b"]);
    expect(only.groups[1]!.current).toBeNull();
  });
});
