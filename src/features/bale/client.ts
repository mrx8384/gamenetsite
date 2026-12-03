import "server-only";
import { env } from "@/lib/env";
import { bale, botUsername } from "@/features/payments/providers/bale/api";

/** The staff bot works with BALE_BOT_TOKEN alone (the wallet payment token is not needed). */
export const baleBotConfigured = () => !!env.BALE_BOT_TOKEN;

export async function sendBaleText(chatId: string | number, text: string): Promise<void> {
  await bale("sendMessage", { chat_id: chatId, text: text.slice(0, 4000) });
}

export { botUsername };
