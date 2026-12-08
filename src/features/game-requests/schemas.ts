import { z } from "zod";
import { normalizeIranMobile } from "@/lib/identifiers";
import { GAME_REQUEST_CONSOLE_KEYS, GAME_REQUEST_MAX_GAMES, GAME_REQUEST_STATUSES } from "./constants";

const GAME_ID = /^[0-9a-f]{12}$/;

export const gameRequestSchema = z.object({
  firstName: z.string().trim().min(2, "نام را وارد کنید").max(60),
  lastName: z.string().trim().min(2, "نام خانوادگی را وارد کنید").max(60),
  phone: z
    .string()
    .trim()
    .max(20)
    .transform((v, ctx) => {
      const n = normalizeIranMobile(v);
      if (!n) {
        ctx.addIssue({ code: "custom", message: "شمارهٔ موبایل معتبر نیست (مثل ۰۹۱۲۱۲۳۴۵۶۷)" });
        return z.NEVER;
      }
      return n;
    }),
  console: z.enum(GAME_REQUEST_CONSOLE_KEYS, { error: "نوع کنسول را انتخاب کنید" }),
  note: z.string().trim().max(500, "حداکثر ۵۰۰ کاراکتر").default(""),
  gameIds: z
    .array(z.string().regex(GAME_ID))
    .min(1, "حداقل یک بازی انتخاب کنید")
    .max(GAME_REQUEST_MAX_GAMES, `حداکثر ${GAME_REQUEST_MAX_GAMES.toLocaleString("fa-IR")} بازی در هر درخواست`)
    .transform((ids) => [...new Set(ids)]),
  /** Honeypot: hidden from humans, bots fill it. */
  website: z.string().max(200).default(""),
  /** ms timestamp when the form was opened (very fast submissions are bots). */
  startedAt: z.coerce.number().int().default(0),
});
export type GameRequestInput = z.input<typeof gameRequestSchema>;

export const gameRequestStatusSchema = z.enum(GAME_REQUEST_STATUSES);
/** Staff mark «ریخته شد» on one game of one request: the wanted state is sent (not a toggle), so two clicks can't flip each other. */
export const gameRequestItemInstalledSchema = z.object({ itemId: z.string().min(1).max(40), installed: z.boolean() });

export const staffNoteSchema = z.string().trim().max(1000, "حداکثر ۱۰۰۰ کاراکتر");
