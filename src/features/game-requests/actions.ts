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
import { sendGameRequestSms } from "./sms";
import { gameRequestSchema, gameRequestStatusSchema, staffNoteSchema, gameRequestItemInstalledSchema } from "./schemas";

const LOGIN_REQUIRED_ERROR = "برای ارسال لیست بازی ابتدا وارد حساب کاربری شوید.";

/** For the catalog form: login is required to send a list; a logged-in customer gets name and mobile prefilled. */
export async function getGameRequestAuth(): Promise<{ loggedIn: boolean; firstName: string; lastName: string; phone: string }> {
  const user = await getCurrentUser();
  if (!user) return { loggedIn: false, firstName: "", lastName: "", phone: "" };
  const [firstName = "", ...rest] = user.name.trim().split(/\s+/);
  return { loggedIn: true, firstName, lastName: rest.join(" "), phone: user.phone ?? "" };
}

/** Public catalog, but sending a list needs a login; name, mobile and console are required. */
export async function submitGameRequest(input: unknown): Promise<ActionResult<{ code: string }>> {
  const sections = await getSectionVisibility();
  if (!sections.gameCatalog || !sections.gameRequests) return fail("ارسال لیست بازی در حال حاضر غیرفعال است.");

  const user = await getCurrentUser();
  if (!user) return fail(LOGIN_REQUIRED_ERROR);

  const parsed = gameRequestSchema.safeParse(input);
  if (!parsed.success) return fail("لطفاً خطاهای فرم را برطرف کنید.", zodFieldErrors(parsed.error.issues));
  const { website, startedAt, gameIds, note, ...contact } = parsed.data;

  // Bots: pretend success so they don't adapt, but store nothing.
  if (website || (startedAt > 0 && Date.now() - startedAt < 2000)) return ok({ code: newGameRequestCode() });

  const { ip } = await getRequestInfo();
  const [byIp, byDay, byUser] = await Promise.all([
    rateLimit(`game-request:ip:${ip}`, 6, 60 * 60),
    rateLimit(`game-request:day:${ip}`, 20, 24 * 60 * 60),
    rateLimit(`game-request:user:${user.id}`, 10, 24 * 60 * 60),
  ]);
  if (!byIp.allowed || !byDay.allowed || !byUser.allowed) return fail(RATE_LIMIT_ERROR);

  const games = await db.catalogGame.findMany({ where: { id: { in: gameIds } }, select: { id: true, name: true, platform: true, imageId: true } });
  if (games.length === 0) return fail("بازی‌های انتخاب‌شده دیگر در کاتالوگ نیستند. لطفاً دوباره انتخاب کنید.");
  const byId = new Map(games.map((g) => [g.id, g]));
  const ordered = gameIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newGameRequestCode();
    try {
      await db.gameRequest.create({
        data: {
          code,
          ...contact,
          note: note || null,
          userId: user.id,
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
      // SMS template 1 to the customer — the mobile is typed in the form, so cap it per number
      // (otherwise the form could be used to SMS-bomb a stranger and burn SMS credit).
      const smsAllowed = (await rateLimit(`game-request:sms:${contact.phone}`, 3, 24 * 60 * 60)).allowed;
      if (smsAllowed) after(() => sendGameRequestSms("received", contact.phone, code));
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

/**
 * Staff-only (ADMIN + SUPPORT): marks one game of a request as copied to the console («ریخته شد») or removes the mark.
 * Stored on the request item, so it survives reloads, is shared between staff and is independent per request.
 * It never changes the request's own status.
 */
export async function setGameRequestItemInstalled(itemId: unknown, installed: unknown): Promise<ActionResult<{ installed: boolean }>> {
  const me = await staff();
  if (!me) return fail("دسترسی غیرمجاز.");
  const parsed = gameRequestItemInstalledSchema.safeParse({ itemId, installed });
  if (!parsed.success) return fail("درخواست نامعتبر است.");
  const want = parsed.data.installed;
  const { count } = await db.gameRequestItem.updateMany({
    where: { id: parsed.data.itemId },
    data: want ? { installedAt: new Date(), installedById: me.id } : { installedAt: null, installedById: null },
  });
  if (!count) return fail("بازی پیدا نشد (شاید درخواست حذف شده است).");
  revalidatePath("/admin/game-requests");
  return ok({ installed: want }, want ? "علامت «ریخته شد» خورد." : "علامت برداشته شد.");
}

export async function setGameRequestStatus(id: unknown, status: unknown): Promise<ActionResult<undefined>> {
  const me = await staff();
  if (!me) return fail("دسترسی غیرمجاز.");
  const parsed = gameRequestStatusSchema.safeParse(status);
  if (!parsed.success || typeof id !== "string") return fail("درخواست نامعتبر است.");
  const before = await db.gameRequest.findUnique({ where: { id }, select: { status: true, phone: true, code: true } });
  if (!before) return fail("درخواست پیدا نشد.");
  const done = parsed.data === "NEW" ? { handledById: null, handledAt: null } : { handledById: me.id, handledAt: new Date() };
  const { count } = await db.gameRequest.updateMany({ where: { id }, data: { status: parsed.data, ...done } });
  if (!count) return fail("درخواست پیدا نشد.");
  await audit({ actorId: me.id, action: "game_request.status", entity: "GameRequest", entityId: id, meta: { status: parsed.data } });
  revalidatePath("/admin/game-requests");
  // SMS template 2: only when the request becomes «انجام شد» (not again if it already was).
  if (parsed.data === "DONE" && before.status !== "DONE") {
    after(() => sendGameRequestSms("ready", before.phone, before.code));
    return ok(undefined, "وضعیت به‌روزرسانی شد و پیامک «آماده تحویل» برای مشتری ارسال می‌شود.");
  }
  return ok(undefined, "وضعیت به‌روزرسانی شد.");
}

export async function saveGameRequestNote(id: unknown, note: unknown): Promise<ActionResult<undefined>> {
  const me = await staff();
  if (!me) return fail("دسترسی غیرمجاز.");
  const parsed = staffNoteSchema.safeParse(note);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "یادداشت نامعتبر است.");
  if (typeof id !== "string") return fail("درخواست نامعتبر است.");
  const before = await db.gameRequest.findUnique({ where: { id }, select: { code: true, firstName: true, lastName: true, staffNote: true } });
  if (!before) return fail("درخواست پیدا نشد.");
  await db.gameRequest.update({ where: { id }, data: { staffNote: parsed.data || null } });
  revalidatePath("/admin/game-requests");
  // A new or changed note is also posted to the staff group in Bale (never fails the save).
  if (parsed.data && parsed.data !== (before.staffNote ?? "")) {
    const text = [
      `📝 یادداشت لیست بازی ${before.code} — ${before.firstName} ${before.lastName}`,
      parsed.data,
      `ثبت‌کننده: ${me.name}`,
      `${env.APP_URL.replace(/\/+$/, "")}/admin/game-requests?q=${before.code}`,
    ].join("\n");
    after(() => notifyBaleGroup("gameRequests", text));
  }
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
