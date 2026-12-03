"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { audit } from "@/lib/audit";
import { hmacHex } from "@/lib/auth/crypto";
import { assertRole, AuthorizationError, getCurrentUser } from "@/lib/auth/dal";
import { fail, GENERIC_ERROR, isUniqueViolation, ok, RATE_LIMIT_ERROR, zodFieldErrors, type ActionResult } from "@/lib/action-result";
import { rateLimit } from "@/lib/rate-limit";
import { getRequestInfo } from "@/lib/request-info";
import { deleteUnusedMedia } from "@/features/media/storage";
import { getSectionVisibility } from "@/features/settings/sections";
import { notifyBaleGroup } from "@/features/bale/notify";
import { gameRequestText } from "@/features/bale/logic";
import { consoleLabel, newGameRequestCode } from "./constants";
import { gameRequestSchema, gameRequestStatusSchema, staffNoteSchema } from "./schemas";

/** Public: a visitor sends the games picked in the catalog. Login is optional; name, mobile and console are required. */
export async function submitGameRequest(input: unknown): Promise<ActionResult<{ code: string }>> {
  const sections = await getSectionVisibility();
  if (!sections.gameCatalog || !sections.gameRequests) return fail("ارسال لیست بازی در حال حاضر غیرفعال است.");

  const parsed = gameRequestSchema.safeParse(input);
  if (!parsed.success) return fail("لطفاً خطاهای فرم را برطرف کنید.", zodFieldErrors(parsed.error.issues));
  const { website, startedAt, gameIds, note, ...contact } = parsed.data;

  // Bots: pretend success so they don't adapt, but store nothing.
  if (website || (startedAt > 0 && Date.now() - startedAt < 2000)) return ok({ code: newGameRequestCode() });

  const { ip } = await getRequestInfo();
  const [byIp, byDay] = await Promise.all([rateLimit(`game-request:ip:${ip}`, 6, 60 * 60), rateLimit(`game-request:day:${ip}`, 20, 24 * 60 * 60)]);
  if (!byIp.allowed || !byDay.allowed) return fail(RATE_LIMIT_ERROR);

  const games = await db.catalogGame.findMany({ where: { id: { in: gameIds } }, select: { id: true, name: true, platform: true, imageId: true } });
  if (games.length === 0) return fail("بازی‌های انتخاب‌شده دیگر در کاتالوگ نیستند. لطفاً دوباره انتخاب کنید.");
  const byId = new Map(games.map((g) => [g.id, g]));
  const ordered = gameIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));

  const user = await getCurrentUser();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newGameRequestCode();
    try {
      await db.gameRequest.create({
        data: {
          code,
          ...contact,
          note: note || null,
          userId: user?.id ?? null,
          ipHash: hmacHex(env.AUTH_SECRET, `ip:${ip}`), // privacy: raw IPs are not stored
          items: { create: ordered.map((g, i) => ({ gameId: g.id, name: g.name, platform: g.platform, imageId: g.imageId, position: i })) },
        },
      });
      // Staff group in Bale (Admin → ربات بله); runs after the response, never fails the customer's request.
      const text = gameRequestText({
        code,
        name: `${contact.firstName} ${contact.lastName}`,
        phone: contact.phone,
        console: consoleLabel(contact.console),
        note,
        items: ordered,
        url: `${env.APP_URL.replace(/\/+$/, "")}/admin/game-requests?q=${code}`,
      });
      after(() => notifyBaleGroup("gameRequests", text));
      return ok({ code }, "لیست بازی‌های شما برای پشتیبانی ارسال شد.");
    } catch (error) {
      if (isUniqueViolation(error)) continue; // code collision: try another
      console.error("[game-requests] create failed", error);
      return fail(GENERIC_ERROR);
    }
  }
  return fail(GENERIC_ERROR);
}

async function staff(roles: ("ADMIN" | "SUPPORT")[] = ["ADMIN", "SUPPORT"]) {
  try {
    return (await assertRole(roles)).user;
  } catch (e) {
    if (e instanceof AuthorizationError) return null;
    throw e;
  }
}

export async function setGameRequestStatus(id: unknown, status: unknown): Promise<ActionResult<undefined>> {
  const me = await staff();
  if (!me) return fail("دسترسی غیرمجاز.");
  const parsed = gameRequestStatusSchema.safeParse(status);
  if (!parsed.success || typeof id !== "string") return fail("درخواست نامعتبر است.");
  const done = parsed.data === "NEW" ? { handledById: null, handledAt: null } : { handledById: me.id, handledAt: new Date() };
  const { count } = await db.gameRequest.updateMany({ where: { id }, data: { status: parsed.data, ...done } });
  if (!count) return fail("درخواست پیدا نشد.");
  await audit({ actorId: me.id, action: "game_request.status", entity: "GameRequest", entityId: id, meta: { status: parsed.data } });
  revalidatePath("/admin/game-requests");
  return ok(undefined, "وضعیت به‌روزرسانی شد.");
}

export async function saveGameRequestNote(id: unknown, note: unknown): Promise<ActionResult<undefined>> {
  const me = await staff();
  if (!me) return fail("دسترسی غیرمجاز.");
  const parsed = staffNoteSchema.safeParse(note);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "یادداشت نامعتبر است.");
  if (typeof id !== "string") return fail("درخواست نامعتبر است.");
  const { count } = await db.gameRequest.updateMany({ where: { id }, data: { staffNote: parsed.data || null } });
  if (!count) return fail("درخواست پیدا نشد.");
  revalidatePath("/admin/game-requests");
  return ok(undefined, "یادداشت ذخیره شد.");
}

/** Only admins delete; images that were used only by this request are cleaned up. */
export async function deleteGameRequest(id: unknown): Promise<ActionResult<undefined>> {
  const me = await staff(["ADMIN"]);
  if (!me) return fail("فقط مدیر می‌تواند درخواست را حذف کند.");
  if (typeof id !== "string") return fail("درخواست نامعتبر است.");
  const row = await db.gameRequest.findUnique({ where: { id }, select: { code: true, items: { select: { imageId: true } } } });
  if (!row) return fail("درخواست پیدا نشد.");
  await db.gameRequest.delete({ where: { id } });
  await deleteUnusedMedia(row.items.flatMap((i) => (i.imageId ? [i.imageId] : [])));
  await audit({ actorId: me.id, action: "game_request.delete", entity: "GameRequest", entityId: id, meta: { code: row.code } });
  revalidatePath("/admin/game-requests");
  return ok(undefined, "درخواست حذف شد.");
}
