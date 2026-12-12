import "server-only";
import { revalidateTag } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/cache-tags";

/** How long a started (unpaid) registration holds a place. */
export const ENTRY_PAYMENT_MINUTES = 20;

type Tx = Prisma.TransactionClient;
type Result = { ok: true; referenceId: string; cardPanMasked?: string; raw?: unknown } | { ok: false; reason: string; raw?: unknown };

/** Places taken in a tournament: real participants + unpaid registrations still inside their window. */
export async function takenPlaces(tx: Tx, tournamentId: string, now = new Date()): Promise<number> {
  const [participants, holding] = await Promise.all([
    tx.tournamentParticipant.count({ where: { tournamentId } }),
    tx.tournamentEntry.count({ where: { tournamentId, kind: "PARTICIPANT", status: "AWAITING_PAYMENT", paymentDeadline: { gt: now } } }),
  ]);
  return participants + holding;
}

/**
 * Before the start, with free places: the paid reserves (oldest payment first) join the participants automatically.
 * Free places = capacity minus real participants and unpaid registrations still inside their payment window, so
 * someone who is paying for the freed place is not overtaken. During the tournament a reserve replaces a specific
 * dropped player instead (organizer action), so nothing happens here. Returns how many reserves were admitted.
 */
export async function promoteReserves(tx: Tx, tournamentId: string): Promise<number> {
  const t = await tx.tournament.findUnique({ where: { id: tournamentId }, select: { status: true, maxParticipants: true } });
  if (!t || t.status !== "REGISTRATION" || !t.maxParticipants) return 0;
  let added = 0;
  for (;;) {
    const taken = await takenPlaces(tx, tournamentId);
    if (taken >= t.maxParticipants) break;
    const entry = await tx.tournamentEntry.findFirst({
      where: { tournamentId, kind: "RESERVE", status: "PAID", participantId: null },
      orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
    });
    if (!entry) break;
    if (await tx.tournamentParticipant.findFirst({ where: { tournamentId, userId: entry.userId }, select: { id: true } })) {
      // Already a player (e.g. registered normally afterwards): this reserve payment is not needed.
      await tx.tournamentEntry.update({ where: { id: entry.id }, data: { status: "REFUND_NEEDED", note: "کاربر از قبل در تورنومنت بود؛ مبلغ رزرو باید برگردانده شود" } });
      continue;
    }
    const count = await tx.tournamentParticipant.count({ where: { tournamentId } });
    let name = entry.name;
    for (let k = 2; await tx.tournamentParticipant.findFirst({ where: { tournamentId, name }, select: { id: true } }); k++) name = `${entry.name.slice(0, 55)} (${k})`;
    const p = await tx.tournamentParticipant.create({
      data: { tournamentId, userId: entry.userId, name, seed: count + 1, chances: entry.chances, members: entry.members, answers: entry.answers ?? undefined },
    });
    await tx.tournamentEntry.update({ where: { id: entry.id }, data: { participantId: p.id, note: "از لیست رزرو خودکار به شرکت‌کنندگان اضافه شد" } });
    added++;
  }
  return added;
}

/**
 * Gateway result for a paid registration. The player joins the tournament only now, inside a lock on the
 * tournament. If that is no longer possible (registration closed, full, name taken), the money is kept on
 * record as REFUND_NEEDED for an admin to return.
 */
export async function applyEntryPayment(paymentId: string, result: Result): Promise<"paid" | "failed" | "already_processed" | "late_paid_needs_refund"> {
  const entry = await db.tournamentEntry.findUnique({ where: { paymentId }, select: { id: true } });
  if (!entry) throw new Error("payment_without_entry");

  if (!result.ok) {
    const changed = await db.$transaction(async (tx) => {
      const c = await tx.payment.updateMany({ where: { id: paymentId, status: "INITIATED" }, data: { status: "FAILED", raw: (result.raw ?? { reason: result.reason }) as Prisma.InputJsonValue } });
      if (c.count) await tx.tournamentEntry.updateMany({ where: { id: entry.id, status: "AWAITING_PAYMENT" }, data: { status: "CANCELLED", note: `پرداخت ناموفق (${result.reason})`.slice(0, 300) } });
      return c.count > 0;
    });
    return changed ? "failed" : "already_processed";
  }

  const outcome = await db.$transaction(async (tx) => {
    const c = await tx.payment.updateMany({
      where: { id: paymentId, status: "INITIATED" },
      data: { status: "SUCCEEDED", referenceId: result.referenceId, cardPanMasked: result.cardPanMasked ?? null, raw: (result.raw ?? {}) as Prisma.InputJsonValue },
    });
    if (!c.count) return "already_processed" as const;
    const e = await tx.tournamentEntry.findUniqueOrThrow({ where: { id: entry.id } });
    if (e.status !== "AWAITING_PAYMENT" && e.status !== "CANCELLED") return "already_processed" as const;
    const refund = async (why: string) => {
      await tx.tournamentEntry.update({ where: { id: e.id }, data: { status: "REFUND_NEEDED", paidAt: new Date(), note: why } });
      return "late_paid_needs_refund" as const;
    };
    if (!e.tournamentId) return refund("تورنومنت حذف شده است");
    await tx.$queryRaw`SELECT id FROM tournaments WHERE id = ${e.tournamentId} FOR UPDATE`;
    if (e.kind === "RESERVE") {
      // Paid reserve: waits in the reserve list until the organizer puts them in a player's place.
      const rt = await tx.tournament.findUnique({ where: { id: e.tournamentId }, select: { status: true } });
      if (!rt || rt.status === "COMPLETED" || rt.status === "CANCELLED") return refund("تورنومنت تمام یا لغو شده بود");
      await tx.tournamentEntry.update({ where: { id: e.id }, data: { status: "PAID", paidAt: new Date(), note: null } });
      await promoteReserves(tx, e.tournamentId); // a place may already be free (someone left while this one was paying)
      return "paid" as const;
    }
    const t = await tx.tournament.findUnique({ where: { id: e.tournamentId }, select: { status: true, maxParticipants: true } });
    if (!t || t.status !== "REGISTRATION") return refund("ثبت‌نام تورنومنت بسته شده بود");
    const count = await tx.tournamentParticipant.count({ where: { tournamentId: e.tournamentId } });
    // This entry's own hold (if still valid) is part of takenPlaces, so compare against real participants.
    if (t.maxParticipants && count >= t.maxParticipants) return refund("ظرفیت تکمیل شده بود");
    const clash = await tx.tournamentParticipant.findFirst({ where: { tournamentId: e.tournamentId, OR: [{ userId: e.userId }, { name: e.name }] }, select: { userId: true } });
    if (clash) return refund(clash.userId === e.userId ? "کاربر از قبل در تورنومنت بود" : "نام انتخابی تکراری شده بود");
    const p = await tx.tournamentParticipant.create({ data: { tournamentId: e.tournamentId, userId: e.userId, name: e.name, seed: count + 1, chances: e.chances, members: e.members, answers: e.answers ?? undefined }, select: { id: true } });
    await tx.tournamentEntry.update({ where: { id: e.id }, data: { status: "PAID", paidAt: new Date(), participantId: p.id, note: null } });
    return "paid" as const;
  });
  if (outcome === "paid") revalidateTag(CACHE_TAGS.tournaments, { expire: 0 });
  return outcome;
}

/** Unpaid registrations past their window stop holding a place. */
export async function expireStaleEntries(now = new Date()): Promise<number> {
  const { count } = await db.tournamentEntry.updateMany({ where: { status: "AWAITING_PAYMENT", paymentDeadline: { lt: now } }, data: { status: "CANCELLED", note: "مهلت پرداخت تمام شد" } });
  return count;
}

/** When a paid player leaves the tournament (removed by the organizer), their money must be returned. */
export async function markEntryForRefund(tx: Tx, participantId: string, why: string): Promise<void> {
  await tx.tournamentEntry.updateMany({ where: { participantId, status: "PAID" }, data: { status: "REFUND_NEEDED", note: why.slice(0, 300) } });
}

/** Reserves still waiting when the tournament ends (or is cancelled) get their money back. */
export async function refundUnusedReserves(tx: Tx, tournamentId: string, why: string): Promise<number> {
  const { count } = await tx.tournamentEntry.updateMany({ where: { tournamentId, kind: "RESERVE", status: "PAID", participantId: null }, data: { status: "REFUND_NEEDED", note: why.slice(0, 300) } });
  return count;
}
