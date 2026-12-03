import "server-only";
import { db } from "@/lib/db";
import { generateNumericCode, sha256Hex } from "@/lib/auth/crypto";
import { baleBotConfigured, sendBaleText } from "./client";
import { SECOND_FACTOR_ROLES, secondFactorText } from "./logic";

/** The Bale chat to send a login code to, or null when this user logs in with one step. */
export async function needsBaleSecondFactor(userId: string): Promise<string | null> {
  if (!baleBotConfigured()) return null;
  const u = await db.user.findUnique({ where: { id: userId }, select: { role: true, twoFactorBale: true, baleChatId: true } });
  if (!u?.twoFactorBale || !u.baleChatId) return null;
  return (SECOND_FACTOR_ROLES as readonly string[]).includes(u.role) ? u.baleChatId : null;
}

/** Hash stored for a code; bound to the session so a code can't be used for another login. */
export const secondFactorHash = (sessionId: string, code: string) => sha256Hex(`2fa:${sessionId}:${code}`);

/** New code for a pending session (resets attempts), then sends it. */
export async function sendSecondFactorCode(sessionId: string, chatId: string, ip?: string | null): Promise<void> {
  const code = generateNumericCode(6);
  await db.session.update({
    where: { id: sessionId },
    data: { secondFactorCodeHash: secondFactorHash(sessionId, code), secondFactorAttempts: 0, secondFactorSentAt: new Date() },
  });
  await sendBaleText(chatId, secondFactorText(code, ip));
}
