"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { safeEqualHex } from "@/lib/auth/crypto";
import { assertRole, AuthorizationError } from "@/lib/auth/dal";
import { completePendingLogin, destroyCurrentSession, getPendingLogin } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { fail, ok, RATE_LIMIT_ERROR, type ActionResult } from "@/lib/action-result";
import { safeRedirectPath } from "@/lib/identifiers";
import { rateLimit } from "@/lib/rate-limit";
import { getRequestInfo } from "@/lib/request-info";
import { toEnglishDigits } from "@/lib/format";
import { baleBotConfigured, botUsername, sendBaleText } from "./client";
import { createLinkToken } from "./link";
import { CHAT_ID_RE, SECOND_FACTOR_CODE_TTL_MS, SECOND_FACTOR_MAX_ATTEMPTS, SECOND_FACTOR_RESEND_SECONDS } from "./logic";
import { secondFactorHash, sendSecondFactorCode } from "./second-factor";
import { getBaleNotifySettings, saveBaleNotifySettings } from "./settings";

const codeSchema = z.string().transform((v) => toEnglishDigits(v).replace(/\s+/g, "")).pipe(z.string().regex(/^\d{6}$/, "کد ۶ رقمی را کامل وارد کنید."));
const NO_BOT = "ربات بله روی سرور تنظیم نشده است (BALE_BOT_TOKEN در فایل .env).";

/** Staff guard for actions: returns null instead of throwing, so the UI gets a clean message. */
async function staff(roles: ("ADMIN" | "SUPPORT")[] = ["ADMIN", "SUPPORT"]) {
  try {
    return await assertRole(roles);
  } catch (e) {
    if (e instanceof AuthorizationError) return null;
    throw e;
  }
}

/** Checks a code against the hash stored on a session row (pending login, or the current session when enabling). */
function checkCode(s: { id: string; secondFactorCodeHash: string | null; secondFactorAttempts: number; secondFactorSentAt: Date | null }, code: string) {
  if (!s.secondFactorCodeHash || !s.secondFactorSentAt) return "none" as const;
  if (s.secondFactorAttempts >= SECOND_FACTOR_MAX_ATTEMPTS) return "too_many" as const;
  if (Date.now() - s.secondFactorSentAt.getTime() > SECOND_FACTOR_CODE_TTL_MS) return "expired" as const;
  return safeEqualHex(s.secondFactorCodeHash, secondFactorHash(s.id, code)) ? ("ok" as const) : ("wrong" as const);
}

const CODE_ERRORS = {
  none: "کدی ارسال نشده است؛ «ارسال دوبارهٔ کد» را بزنید.",
  expired: "کد منقضی شده است. کد جدید بگیرید.",
  too_many: "تعداد تلاش‌های نادرست زیاد بود.",
  wrong: "کد وارد شده صحیح نیست.",
} as const;

// ───────────── Login: second step ─────────────

export async function verifyLoginCode(input: { code: unknown; next?: unknown }): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = codeSchema.safeParse(input.code);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? CODE_ERRORS.wrong);
  const { ip } = await getRequestInfo();
  if (!(await rateLimit(`2fa:verify:ip:${ip}`, 30, 15 * 60)).allowed) return fail(RATE_LIMIT_ERROR);

  const p = await getPendingLogin();
  if (!p) return fail("زمان ورود تمام شده است. دوباره وارد شوید.");
  const result = checkCode(p, parsed.data);
  if (result === "wrong") {
    const attempts = p.secondFactorAttempts + 1;
    if (attempts >= SECOND_FACTOR_MAX_ATTEMPTS) {
      await destroyCurrentSession(); // too many wrong codes: start the login again
      await audit({ actorId: p.user.id, action: "auth.2fa_failed", entity: "user", entityId: p.user.id, ip, meta: { locked: true } });
      return fail("کد چند بار اشتباه وارد شد. برای امنیت، دوباره از اول وارد شوید.");
    }
    await db.session.update({ where: { id: p.id }, data: { secondFactorAttempts: attempts } });
    return fail(CODE_ERRORS.wrong);
  }
  if (result !== "ok") return fail(CODE_ERRORS[result]);

  await completePendingLogin(p.id, p.token, p.user.id);
  await audit({ actorId: p.user.id, action: "auth.2fa_ok", entity: "user", entityId: p.user.id, ip });
  return ok({ redirectTo: safeRedirectPath(typeof input.next === "string" ? input.next : "", "/admin") });
}

export async function resendLoginCode(): Promise<ActionResult<{ cooldownSeconds: number }>> {
  const p = await getPendingLogin();
  if (!p) return fail("زمان ورود تمام شده است. دوباره وارد شوید.");
  if (!p.user.baleChatId || !baleBotConfigured()) return fail("ارسال کد به بله ممکن نیست؛ با مدیر سایت تماس بگیرید.");
  if (p.secondFactorSentAt && Date.now() - p.secondFactorSentAt.getTime() < SECOND_FACTOR_RESEND_SECONDS * 1000) return fail("کمی صبر کنید و دوباره بزنید.");
  if (!(await rateLimit(`2fa:resend:${p.user.id}`, 6, 60 * 60)).allowed) return fail(RATE_LIMIT_ERROR);
  const { ip } = await getRequestInfo();
  try {
    await sendSecondFactorCode(p.id, p.user.baleChatId, ip);
  } catch (e) {
    console.error("[2fa] resend failed:", e instanceof Error ? e.message : e);
    return fail("ارسال پیام به بله انجام نشد. کمی بعد دوباره تلاش کنید.");
  }
  return ok({ cooldownSeconds: SECOND_FACTOR_RESEND_SECONDS }, "کد جدید به بله فرستاده شد.");
}

export async function cancelPendingLogin(): Promise<void> {
  if (await getPendingLogin()) await destroyCurrentSession();
  redirect("/login");
}

// ───────────── Admin → ربات بله: my account ─────────────

export async function createMyBaleLink(): Promise<ActionResult<{ url: string }>> {
  const s = await staff();
  if (!s) return fail("دسترسی غیرمجاز.");
  if (!baleBotConfigured()) return fail(NO_BOT);
  if (!(await rateLimit(`bale:link:${s.user.id}`, 10, 60 * 60)).allowed) return fail(RATE_LIMIT_ERROR);
  try {
    const username = await botUsername();
    const token = await createLinkToken(s.user.id, "USER");
    return ok({ url: `https://ble.ir/${encodeURIComponent(username.replace(/^@/, ""))}?start=${token}` });
  } catch (e) {
    console.error("[bale] link failed:", e instanceof Error ? e.message : e);
    return fail("ارتباط با ربات بله برقرار نشد. کمی بعد دوباره تلاش کنید.");
  }
}

/** Has the bot linked my chat yet? (polled by the page while waiting) */
export async function myBaleLinked(): Promise<boolean> {
  const s = await staff();
  if (!s) return false;
  const u = await db.user.findUnique({ where: { id: s.user.id }, select: { baleChatId: true } });
  return !!u?.baleChatId;
}

/** Sends a test code to my Bale chat; stored on the current session until confirmed. */
export async function sendEnableCode(): Promise<ActionResult> {
  const s = await staff();
  if (!s) return fail("دسترسی غیرمجاز.");
  const u = await db.user.findUnique({ where: { id: s.user.id }, select: { baleChatId: true } });
  if (!u?.baleChatId) return fail("اول حساب بله را وصل کنید.");
  if (!baleBotConfigured()) return fail(NO_BOT);
  if (!(await rateLimit(`2fa:enable:${s.user.id}`, 6, 60 * 60)).allowed) return fail(RATE_LIMIT_ERROR);
  const { ip } = await getRequestInfo();
  try {
    await sendSecondFactorCode(s.sessionId, u.baleChatId, ip);
  } catch (e) {
    console.error("[2fa] enable code failed:", e instanceof Error ? e.message : e);
    return fail("ارسال پیام به بله انجام نشد. اگر ربات را در بله بسته‌اید (Block)، دوباره Start کنید.");
  }
  return ok(undefined, "کد به بله فرستاده شد.");
}

export async function confirmEnable(code: unknown): Promise<ActionResult> {
  const s = await staff();
  if (!s) return fail("دسترسی غیرمجاز.");
  const parsed = codeSchema.safeParse(code);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? CODE_ERRORS.wrong);
  const row = await db.session.findUnique({ where: { id: s.sessionId }, select: { id: true, secondFactorCodeHash: true, secondFactorAttempts: true, secondFactorSentAt: true } });
  if (!row) return fail("دسترسی غیرمجاز.");
  const result = checkCode(row, parsed.data);
  if (result === "wrong") await db.session.update({ where: { id: row.id }, data: { secondFactorAttempts: { increment: 1 } } });
  if (result !== "ok") return fail(CODE_ERRORS[result]);
  await db.$transaction([
    db.session.update({ where: { id: row.id }, data: { secondFactorCodeHash: null, secondFactorAttempts: 0 } }),
    db.user.update({ where: { id: s.user.id }, data: { twoFactorBale: true } }),
  ]);
  await audit({ actorId: s.user.id, action: "auth.2fa_enabled", entity: "user", entityId: s.user.id });
  return ok(undefined, "ورود دومرحله‌ای روشن شد.");
}

export async function disableMyTwoFactor(): Promise<ActionResult> {
  const s = await staff();
  if (!s) return fail("دسترسی غیرمجاز.");
  await db.user.update({ where: { id: s.user.id }, data: { twoFactorBale: false } });
  await audit({ actorId: s.user.id, action: "auth.2fa_disabled", entity: "user", entityId: s.user.id });
  return ok(undefined, "ورود دومرحله‌ای خاموش شد.");
}

export async function unlinkMyBale(): Promise<ActionResult> {
  const s = await staff();
  if (!s) return fail("دسترسی غیرمجاز.");
  await db.user.update({ where: { id: s.user.id }, data: { baleChatId: null, baleLinkedAt: null, twoFactorBale: false } });
  await audit({ actorId: s.user.id, action: "bale.user_unlinked", entity: "user", entityId: s.user.id });
  return ok(undefined, "اتصال بله برداشته شد.");
}

// ───────────── Admin → ربات بله: notification group (ADMIN only) ─────────────

export async function createGroupLinkCode(): Promise<ActionResult<{ command: string; addUrl: string | null }>> {
  const s = await staff(["ADMIN"]);
  if (!s) return fail("دسترسی غیرمجاز.");
  if (!baleBotConfigured()) return fail(NO_BOT);
  if (!(await rateLimit(`bale:group:${s.user.id}`, 10, 60 * 60)).allowed) return fail(RATE_LIMIT_ERROR);
  const token = await createLinkToken(s.user.id, "GROUP");
  const username = await botUsername().catch(() => null);
  return ok({ command: `/connect ${token}`, addUrl: username ? `https://ble.ir/${encodeURIComponent(username.replace(/^@/, ""))}?startgroup=${token}` : null });
}

/** Is a group linked yet? (polled while the admin sends the command) */
export async function groupLinked(): Promise<string | null> {
  const s = await staff(["ADMIN"]);
  if (!s) return null;
  return (await getBaleNotifySettings()).groupChatId;
}

const manualSchema = z.string().transform((v) => toEnglishDigits(v).trim()).pipe(z.string().regex(CHAT_ID_RE, "شناسهٔ گروه فقط عدد است (معمولاً با منفی شروع می‌شود)."));

export async function setGroupManually(chatId: unknown): Promise<ActionResult> {
  const s = await staff(["ADMIN"]);
  if (!s) return fail("دسترسی غیرمجاز.");
  const parsed = manualSchema.safeParse(chatId);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "شناسه نامعتبر است.");
  if (!baleBotConfigured()) return fail(NO_BOT);
  try {
    await sendBaleText(parsed.data, "✅ این گروه برای اعلان‌های اتم گیم کلاب وصل شد.");
  } catch {
    return fail("ربات نتوانست در این گروه پیام بفرستد. ربات را عضو گروه کنید و شناسه را دوباره بررسی کنید.");
  }
  await saveBaleNotifySettings({ groupChatId: parsed.data, groupTitle: null });
  await audit({ actorId: s.user.id, action: "bale.group_linked", entity: "setting", entityId: "baleNotify", meta: { manual: true } });
  return ok(undefined, "گروه وصل شد.");
}

export async function setGroupEvents(input: { gameRequests: unknown; support: unknown }): Promise<ActionResult> {
  const s = await staff(["ADMIN"]);
  if (!s) return fail("دسترسی غیرمجاز.");
  const parsed = z.object({ gameRequests: z.boolean(), support: z.boolean() }).safeParse(input);
  if (!parsed.success) return fail("اطلاعات نامعتبر است.");
  await saveBaleNotifySettings(parsed.data);
  return ok(undefined, "ذخیره شد.");
}

export async function sendGroupTest(): Promise<ActionResult> {
  const s = await staff(["ADMIN"]);
  if (!s) return fail("دسترسی غیرمجاز.");
  const g = await getBaleNotifySettings();
  if (!g.groupChatId) return fail("هنوز گروهی وصل نشده است.");
  if (!baleBotConfigured()) return fail(NO_BOT);
  if (!(await rateLimit(`bale:test:${s.user.id}`, 10, 60 * 60)).allowed) return fail(RATE_LIMIT_ERROR);
  try {
    await sendBaleText(g.groupChatId, `🔔 پیام آزمایشی از سایت اتم گیم کلاب (فرستنده: ${s.user.name}).`);
  } catch {
    return fail("ارسال به گروه انجام نشد. شاید ربات از گروه حذف شده باشد.");
  }
  return ok(undefined, "پیام آزمایشی فرستاده شد.");
}

export async function disconnectGroup(): Promise<ActionResult> {
  const s = await staff(["ADMIN"]);
  if (!s) return fail("دسترسی غیرمجاز.");
  await saveBaleNotifySettings({ groupChatId: null, groupTitle: null });
  await audit({ actorId: s.user.id, action: "bale.group_unlinked", entity: "setting", entityId: "baleNotify" });
  return ok(undefined, "گروه جدا شد.");
}
