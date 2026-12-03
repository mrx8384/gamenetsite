/**
 * Pure rules of the staff Bale bot (no network, no database) — unit-tested.
 * Linking: a staff member opens `https://ble.ir/<bot>?start=<USER token>` (private chat); the notification
 * group is linked by sending `/connect <GROUP token>` in the group (or `/start` with it, via `?startgroup=`).
 */

export const SECOND_FACTOR_ROLES = ["ADMIN", "SUPPORT"] as const;
export const SECOND_FACTOR_CODE_TTL_MS = 5 * 60 * 1000;
export const SECOND_FACTOR_MAX_ATTEMPTS = 5;
export const SECOND_FACTOR_RESEND_SECONDS = 60;
export const LINK_TOKEN_TTL_MS = 10 * 60 * 1000;

/** USER tokens: `u` + 24 hex; GROUP tokens are short so they can be typed: `g` + 10 hex. */
export const USER_TOKEN_RE = /^u[0-9a-f]{24}$/;
export const GROUP_TOKEN_RE = /^g[0-9a-f]{10}$/;

export type ChatType = "private" | "group" | "supergroup" | "channel" | string | undefined;
export type LinkCommand = { kind: "USER" | "GROUP"; token: string };

/** «/start TOKEN» in a private chat links a staff member; «/connect TOKEN» or «/start TOKEN» in a group links the group. */
export function linkCommandFrom(text: string | undefined | null, chatType: ChatType): LinkCommand | null {
  const m = (text ?? "").trim().match(/^\/(start|connect)(?:@\w+)?\s+(\S+)$/i);
  if (!m) return null;
  const token = m[2].toLowerCase();
  if (chatType === "private") return m[1].toLowerCase() === "start" && USER_TOKEN_RE.test(token) ? { kind: "USER", token } : null;
  if (chatType === "group" || chatType === "supergroup") return GROUP_TOKEN_RE.test(token) ? { kind: "GROUP", token } : null;
  return null;
}

export const isGroupChat = (t: ChatType) => t === "group" || t === "supergroup" || t === "channel";

/** A Bale chat id as stored (numbers, group ids are negative). */
export const CHAT_ID_RE = /^-?\d{3,20}$/;

const cut = (s: string, max: number) => (s.length <= max ? s : s.slice(0, max - 1) + "…");
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function secondFactorText(code: string, ip?: string | null): string {
  return [
    `🔐 کد ورود به پنل اتم گیم کلاب: ${code}`,
    "این کد ۵ دقیقه اعتبار دارد. آن را به هیچ‌کس ندهید.",
    ip ? `درخواست از IP: ${ip}` : null,
    "اگر خودتان وارد نمی‌شوید، فوراً رمز عبور را عوض کنید.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function gameRequestText(r: {
  code: string;
  name: string;
  phone: string;
  console: string;
  note?: string | null;
  items: { name: string; platform: string }[];
  url: string;
}): string {
  const shown = r.items.slice(0, 30);
  return [
    `🎮 لیست بازی جدید — ${r.code}`,
    `👤 ${oneLine(r.name)}`,
    `📞 ${r.phone}`,
    `🕹 کنسول: ${r.console}`,
    r.note ? `📝 ${cut(oneLine(r.note), 300)}` : null,
    "",
    `بازی‌ها (${r.items.length}):`,
    ...shown.map((it, i) => `${i + 1}. ${cut(oneLine(it.name), 80)} (${it.platform})`),
    r.items.length > shown.length ? `… و ${r.items.length - shown.length} بازی دیگر` : null,
    "",
    `مشاهده: ${r.url}`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export function supportText(s: { name: string; body: string; url: string }): string {
  return [`💬 پیام جدید در پشتیبانی آنلاین`, `👤 ${oneLine(s.name)}`, `«${cut(oneLine(s.body), 400)}»`, "", `پاسخ: ${s.url}`].join("\n");
}

/** Seconds until «ارسال دوبارهٔ کد» is allowed (0 = now). */
export function resendSecondsLeft(sentAt: Date | null, now: number = Date.now()): number {
  if (!sentAt) return 0;
  return Math.max(0, SECOND_FACTOR_RESEND_SECONDS - Math.floor((now - sentAt.getTime()) / 1000));
}
