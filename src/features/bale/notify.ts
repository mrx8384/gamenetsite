import "server-only";
import { baleBotConfigured, sendBaleText } from "./client";
import { getBaleNotifySettings, type BaleNotifyEvent } from "./settings";

/** Is a group linked and this kind of notification switched on? */
export async function baleGroupWants(event: BaleNotifyEvent): Promise<boolean> {
  if (!baleBotConfigured()) return false;
  const s = await getBaleNotifySettings();
  return !!s.groupChatId && s[event];
}

/** Posts to the staff group. Never throws (a notification must not break the customer's action). */
export async function notifyBaleGroup(event: BaleNotifyEvent, text: string): Promise<void> {
  try {
    if (!baleBotConfigured()) return;
    const s = await getBaleNotifySettings();
    if (!s.groupChatId || !s[event]) return;
    await sendBaleText(s.groupChatId, text);
  } catch (e) {
    console.error(`[bale] group notification (${event}) failed:`, e instanceof Error ? e.message : e);
  }
}
