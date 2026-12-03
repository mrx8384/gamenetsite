import "server-only";
import { createHash } from "node:crypto";
import { env } from "@/lib/env";
import { baleWith, botUsernameOf } from "@/features/payments/providers/bale/api";

/**
 * Staff bot (two-step login codes, staff group): BALE_STAFF_BOT_TOKEN when set, otherwise the payment bot.
 * Only the bot token is needed (no wallet payment token).
 */
const staffToken = () => env.BALE_STAFF_BOT_TOKEN ?? env.BALE_BOT_TOKEN ?? "";
export const baleBotConfigured = () => !!staffToken();
/** True when staff messages come in through their own bot and webhook (not the payment bot's). */
export const separateStaffBot = () => !!env.BALE_STAFF_BOT_TOKEN && env.BALE_STAFF_BOT_TOKEN !== env.BALE_BOT_TOKEN;

export async function sendBaleText(chatId: string | number, text: string): Promise<void> {
  await baleWith(staffToken(), "sendMessage", { chat_id: chatId, text: text.slice(0, 4000) });
}

export const botUsername = () => botUsernameOf(staffToken());

/** Secret part of the staff bot's webhook URL (derived from its token; matches scripts/bale-webhook.ts). */
export function staffWebhookSecret(): string {
  return createHash("sha256").update(`atom-bale-staff-webhook:${env.BALE_STAFF_BOT_TOKEN ?? ""}`).digest("hex").slice(0, 40);
}
