import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";

/** Stored in site_settings under this key (read per notification, never cached: it changes rarely and reads are cheap). */
export const BALE_NOTIFY_KEY = "baleNotify";

export const baleNotifySchema = z.object({
  groupChatId: z.string().max(32).nullable().default(null),
  groupTitle: z.string().max(200).nullable().default(null),
  /** New game list from the catalog (Admin → لیست بازی‌ها). */
  gameRequests: z.boolean().default(true),
  /** New customer message in the online support chat (throttled per conversation, like the staff SMS). */
  support: z.boolean().default(true),
});
export type BaleNotifySettings = z.infer<typeof baleNotifySchema>;
export type BaleNotifyEvent = "gameRequests" | "support";

export async function getBaleNotifySettings(): Promise<BaleNotifySettings> {
  const row = await db.siteSetting.findUnique({ where: { key: BALE_NOTIFY_KEY } });
  const parsed = baleNotifySchema.safeParse(row?.value ?? {});
  return parsed.success ? parsed.data : baleNotifySchema.parse({});
}

export async function saveBaleNotifySettings(patch: Partial<BaleNotifySettings>): Promise<BaleNotifySettings> {
  const next = baleNotifySchema.parse({ ...(await getBaleNotifySettings()), ...patch });
  await db.siteSetting.upsert({ where: { key: BALE_NOTIFY_KEY }, create: { key: BALE_NOTIFY_KEY, value: next }, update: { value: next } });
  return next;
}
