import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { sendBaleText } from "./client";
import { consumeLinkToken } from "./link";
import { isGroupChat, linkCommandFrom, type ChatType } from "./logic";
import { saveBaleNotifySettings } from "./settings";

export interface StaffBaleMessage {
  chat?: { id?: number | string; type?: ChatType; title?: string };
  text?: string;
}

const reply = (chatId: number | string, text: string) => sendBaleText(chatId, text).catch((e) => console.error("[bale] reply failed:", e instanceof Error ? e.message : e));

/**
 * Staff side of the bot: linking a staff member's chat or the notification group.
 * Returns true when the message was for this (or came from a group, which the payment bot must ignore).
 */
export async function handleStaffBaleMessage(m: StaffBaleMessage, opts: { hintInPrivate?: boolean } = {}): Promise<boolean> {
  const chatId = m.chat?.id;
  if (chatId === undefined) return false;
  const cmd = linkCommandFrom(m.text, m.chat?.type);
  if (!cmd) {
    if (isGroupChat(m.chat?.type)) return true; // group chatter is never answered
    // Separate staff bot: tell people what it is for (only text messages; nothing else is processed).
    if (opts.hintInPrivate && typeof m.text === "string") await reply(chatId, "این ربات برای کارکنان اتم گیم کلاب است. برای اتصال، در پنل مدیریت سایت به «ربات بله» بروید و «اتصال حساب بله» را بزنید.");
    return false;
  }

  const user = await consumeLinkToken(cmd.token, cmd.kind);
  if (!user) {
    await reply(chatId, "این کد اتصال معتبر نیست یا منقضی شده است. از پنل مدیریت سایت کد جدید بگیرید.");
    return true;
  }
  if (cmd.kind === "USER") {
    await db.user.update({ where: { id: user.id }, data: { baleChatId: String(chatId), baleLinkedAt: new Date(), twoFactorBale: false } });
    await audit({ actorId: user.id, action: "bale.user_linked", entity: "user", entityId: user.id });
    await reply(chatId, `✅ حساب «${user.name}» به این گفت‌وگوی بله وصل شد.\nبرای روشن کردن ورود دومرحله‌ای به صفحهٔ «ربات بله» در پنل مدیریت برگردید.`);
  } else {
    await saveBaleNotifySettings({ groupChatId: String(chatId), groupTitle: m.chat?.title?.slice(0, 200) ?? null });
    await audit({ actorId: user.id, action: "bale.group_linked", entity: "setting", entityId: "baleNotify", meta: { title: m.chat?.title ?? null } });
    await reply(chatId, "✅ این گروه برای اعلان‌های اتم گیم کلاب (لیست بازی‌ها و پشتیبانی) وصل شد.");
  }
  return true;
}
