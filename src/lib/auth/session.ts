import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { mergeGuestCartIntoUser } from "@/features/cart/service";
import { needsBaleSecondFactor, sendSecondFactorCode } from "@/features/bale/second-factor";
import { generateToken, sha256Hex } from "./crypto";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const TOUCH_INTERVAL_MS = 60 * 60 * 1000; // update lastSeenAt at most hourly
/** A login waiting for the Bale code lives at most this long. */
export const PENDING_SESSION_TTL_MS = 10 * 60 * 1000;

const secureCookies = env.APP_URL.startsWith("https://");
/** `__Host-` prefix forces Secure, Path=/ and no Domain (only possible over HTTPS). */
export const SESSION_COOKIE = secureCookies ? "__Host-atom_session" : "atom_session";

/** Mirrors the Prisma `Role` enum. SUPPORT may only use the support inbox in the admin panel. */
export type UserRole = "ADMIN" | "USER" | "PARTNER" | "SUPPORT";

export interface SessionUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
}

export interface ValidSession {
  sessionId: string;
  user: SessionUser;
}

function setSessionCookie(store: Awaited<ReturnType<typeof cookies>>, token: string, expiresAt: Date) {
  store.set(SESSION_COOKIE, token, { httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/", expires: expiresAt });
}

/**
 * Creates a DB session and sets the cookie. Call only from Server Actions / Route Handlers.
 * Staff with two-step login on get a *pending* session instead (not logged in until the code sent to their
 * Bale chat is entered at /login/two-factor) → `{ secondFactor: true }`; callers redirect with `loginRedirect()`.
 */
export async function createSession(userId: string, meta: { ip?: string; userAgent?: string | null }): Promise<{ secondFactor: boolean }> {
  const token = generateToken();
  const store = await cookies();
  const chatId = await needsBaleSecondFactor(userId);
  if (chatId) {
    const expiresAt = new Date(Date.now() + PENDING_SESSION_TTL_MS);
    const session = await db.session.create({
      data: { tokenHash: sha256Hex(token), userId, expiresAt, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null, pendingSecondFactor: true },
      select: { id: true },
    });
    setSessionCookie(store, token, expiresAt);
    // A failed send is shown on the code page (with «ارسال دوباره»); the login itself is not lost.
    await sendSecondFactorCode(session.id, chatId, meta.ip).catch((e) => console.error("[2fa] send failed:", e instanceof Error ? e.message : e));
    return { secondFactor: true };
  }
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.$transaction([
    db.session.create({
      data: { tokenHash: sha256Hex(token), userId, expiresAt, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null },
    }),
    db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } }),
  ]);
  setSessionCookie(store, token, expiresAt);
  // Keep what a guest added to the cart before logging in.
  await mergeGuestCartIntoUser(userId).catch((e) => console.error("[cart] merge failed", e));
  return { secondFactor: false };
}

/** Where to send the visitor after `createSession`: the Bale code page when a second step is due. */
export function loginRedirect(result: { secondFactor: boolean }, next: string): string {
  return result.secondFactor ? `/login/two-factor?next=${encodeURIComponent(next)}` : next;
}

/** The session cookie's pending (two-step) login, if any — only for the code page and its actions. */
export async function getPendingLogin() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: sha256Hex(token) },
    select: {
      id: true,
      expiresAt: true,
      pendingSecondFactor: true,
      secondFactorCodeHash: true,
      secondFactorAttempts: true,
      secondFactorSentAt: true,
      user: { select: { id: true, name: true, isActive: true, baleChatId: true, twoFactorBale: true } },
    },
  });
  if (!s || !s.pendingSecondFactor || s.expiresAt.getTime() <= Date.now() || !s.user.isActive) return null;
  return { ...s, token };
}

/** Turns a pending session into a normal 30-day login (after the right Bale code). */
export async function completePendingLogin(sessionId: string, token: string, userId: string): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.$transaction([
    db.session.update({
      where: { id: sessionId },
      data: { pendingSecondFactor: false, secondFactorCodeHash: null, secondFactorAttempts: 0, expiresAt, lastSeenAt: new Date() },
    }),
    db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } }),
  ]);
  setSessionCookie(await cookies(), token, expiresAt);
  await mergeGuestCartIntoUser(userId).catch((e) => console.error("[cart] merge failed", e));
}

/** Reads and validates the session cookie. Returns null for missing/expired/revoked sessions or inactive users. */
export async function validateSession(): Promise<ValidSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: sha256Hex(token) },
    select: {
      id: true,
      expiresAt: true,
      lastSeenAt: true,
      pendingSecondFactor: true,
      user: { select: { id: true, name: true, email: true, phone: true, role: true, isActive: true } },
    },
  });
  // A login still waiting for its Bale code is not a login (see getPendingLogin).
  if (!session || session.pendingSecondFactor) return null;

  const now = Date.now();
  if (session.expiresAt.getTime() <= now || !session.user.isActive) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  if (now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date(now) } }).catch(() => {});
  }

  const { id, name, email, phone, role } = session.user;
  return { sessionId: session.id, user: { id, name, email, phone, role } };
}

/** Logs out the current device. */
export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256Hex(token) } });
  store.delete(SESSION_COOKIE);
}

/** Revokes all sessions of a user (optionally keeping one). */
export async function revokeUserSessions(userId: string, exceptSessionId?: string): Promise<number> {
  const { count } = await db.session.deleteMany({
    where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
  });
  return count;
}

export async function purgeExpiredSessions(): Promise<number> {
  const { count } = await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  return count;
}
