import "server-only";
import { env } from "@/lib/env";
import { sendTemplateSms } from "@/lib/notify/sms";

export type GameRequestSmsKind = "received" | "ready";

/**
 * Customer SMS for a game list (SMS.ir verify templates, variable #ORDERID# by default = tracking code; the name comes from SMS_GAME_REQUEST_PARAM).
 * received → «درخواست بازی شما ثبت شد»; ready → «کنسول شما آماده تحویل است».
 * Never throws: a failed SMS must not break the customer's request or the staff's status change.
 */
export async function sendGameRequestSms(kind: GameRequestSmsKind, phone: string, code: string): Promise<void> {
  const templateId = kind === "received" ? env.SMS_GAME_REQUEST_RECEIVED_TEMPLATE_ID : env.SMS_GAME_REQUEST_READY_TEMPLATE_ID;
  if (!templateId && env.SMS_PROVIDER !== "log") return; // not configured → no SMS
  try {
    await sendTemplateSms(phone, templateId ?? 0, [{ name: env.SMS_GAME_REQUEST_PARAM, value: code }]);
  } catch (e) {
    console.error(`[game-requests] ${kind} SMS failed:`, e instanceof Error ? e.message : e);
  }
}
