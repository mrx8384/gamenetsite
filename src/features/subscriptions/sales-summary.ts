import { JALALI_MONTHS, toGregorian, toJalali } from "@/lib/jalali";
import { subscriptionPhase, type SubscriptionPeriod, type SubscriptionPhase } from "./entitlement-rules";

const faDigits = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);

/** Tehran has had no daylight saving since 2022: a fixed +03:30 offset. */
const TEHRAN_OFFSET_MS = (3 * 60 + 30) * 60 * 1000;

export interface MonthRange {
  start: Date;
  end: Date;
  jy: number;
  jm: number;
  name: string;
  /** e.g. «آذر ۱۴۰۵». */
  label: string;
}

/** Start (inclusive) and end (exclusive) of the Jalali month that contains `now`, in Tehran time. */
export function jalaliMonthRange(now: Date = new Date()): MonthRange {
  const t = new Date(now.getTime() + TEHRAN_OFFSET_MS); // UTC fields now read as Tehran wall-clock
  const { jy, jm } = toJalali(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  const first = toGregorian(jy, jm, 1);
  const nextJy = jm === 12 ? jy + 1 : jy;
  const nextJm = jm === 12 ? 1 : jm + 1;
  const next = toGregorian(nextJy, nextJm, 1);
  const at = (g: { gy: number; gm: number; gd: number }) => new Date(Date.UTC(g.gy, g.gm - 1, g.gd) - TEHRAN_OFFSET_MS);
  const name = JALALI_MONTHS[jm - 1]!;
  return { start: at(first), end: at(next), jy, jm, name, label: `${name} ${faDigits(jy)}` };
}

export interface SubscriptionRowInput {
  id: string;
  status: SubscriptionPeriod["status"];
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
  plan: { name: string };
  partner: { id: string; businessName: string };
  /** Online purchase; null for a free grant by the admin. */
  payment: { status: string; amount: bigint; createdAt: Date } | null;
}

export interface SubscriptionRowView extends SubscriptionRowInput {
  phase: SubscriptionPhase;
  /** Rial actually paid online (0 for a free grant or a payment that did not succeed). */
  paid: bigint;
}

export interface PartnerSubscriptionGroup {
  partner: { id: string; businessName: string };
  current: SubscriptionRowView | null;
  subscriptions: SubscriptionRowView[];
  /** Rial paid online, all time. */
  totalPaid: bigint;
  /** Rial paid online during the given month, and how many purchases that was. */
  monthPaid: bigint;
  monthPurchases: number;
}

export interface SalesSummary {
  month: MonthRange;
  /** Total online sales (Rial) and number of purchases in the month, over all partners. */
  monthTotal: bigint;
  monthPurchases: number;
  partnersWithCurrent: number;
  groups: PartnerSubscriptionGroup[];
}

const ZERO = BigInt(0);

/**
 * One group per partner: their subscriptions (newest first), the current one, and what they paid — in total and in
 * the current Jalali month. Only payments with status SUCCEEDED count as sales; free grants count as 0.
 */
export function summarizeSubscriptions(rows: SubscriptionRowInput[], now: Date = new Date()): SalesSummary {
  const month = jalaliMonthRange(now);
  const byPartner = new Map<string, PartnerSubscriptionGroup>();
  for (const r of [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())) {
    const paid = r.payment && r.payment.status === "SUCCEEDED" ? r.payment.amount : ZERO;
    const view: SubscriptionRowView = { ...r, phase: subscriptionPhase(r, now), paid };
    let g = byPartner.get(r.partner.id);
    if (!g) {
      g = { partner: r.partner, current: null, subscriptions: [], totalPaid: ZERO, monthPaid: ZERO, monthPurchases: 0 };
      byPartner.set(r.partner.id, g);
    }
    g.subscriptions.push(view);
    if (view.phase === "current" && (!g.current || (view.endsAt?.getTime() ?? 0) > (g.current.endsAt?.getTime() ?? 0))) g.current = view;
    if (paid > ZERO) {
      g.totalPaid += paid;
      const when = r.payment!.createdAt;
      if (when >= month.start && when < month.end) {
        g.monthPaid += paid;
        g.monthPurchases += 1;
      }
    }
  }
  // Partners with a current subscription first, then the most recently active.
  const groups = [...byPartner.values()].sort((a, b) => Number(!!b.current) - Number(!!a.current) || b.subscriptions[0]!.createdAt.getTime() - a.subscriptions[0]!.createdAt.getTime());
  return {
    month,
    monthTotal: groups.reduce((s, g) => s + g.monthPaid, ZERO),
    monthPurchases: groups.reduce((s, g) => s + g.monthPurchases, 0),
    partnersWithCurrent: groups.filter((g) => g.current).length,
    groups,
  };
}
