import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once at first import.
 * Never expose these values to the client (no NEXT_PUBLIC_ prefix for secrets).
 */
/** Treat empty strings from .env files as "not set". */
const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

/**
 * An optional add-on setting: an invalid value only disables that add-on (with a warning in the log)
 * instead of stopping the whole site. The value itself is never logged (it may be a key).
 */
function optionalFeature(name: string, schema: z.ZodType<string>) {
  return z.preprocess((v) => {
    if (v === "" || v === undefined) return undefined;
    if (schema.safeParse(v).success) return v;
    console.warn(`[env] ${name} is invalid and is ignored (the related feature stays off). Fix it in .env.`);
    return undefined;
  }, z.string().optional());
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.url().refine((v) => v.startsWith("postgres"), "DATABASE_URL must be a PostgreSQL URL"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  APP_URL: z.url(),
  UPLOAD_DIR: z.string().min(1).default("./storage/uploads"),

  // Optional integrations — features stay disabled until configured.
  /** "sandbox" is a local test gateway and is refused in production. Real providers are added when credentials arrive. */
  PAYMENT_PROVIDER: z.enum(["disabled", "sandbox", "bale"]).default("disabled"),
  /** «پرداخت با کیف پول بله»: bot token (from @botfather in Bale) and the bot's wallet payment token. */
  BALE_BOT_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  BALE_PROVIDER_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  /**
   * Optional second bot for staff: two-step login codes and the staff group (Admin → ربات بله). Empty → the
   * payment bot (BALE_BOT_TOKEN) does both. Its webhook is registered with `pnpm bale:webhook staff`.
   */
  BALE_STAFF_BOT_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
  PAYMENT_MERCHANT_ID: z.string().optional(),
  SMS_PROVIDER: z.enum(["log", "smsir"]).default("log"),
  SMS_API_KEY: z.string().optional(),
  /** SMS.ir "verify" template ID (created and approved in the SMS.ir panel). */
  SMS_TEMPLATE_ID: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
  /** Template variable name that receives the code, e.g. #CODE# → "CODE". */
  SMS_TEMPLATE_PARAM: z.string().default("CODE"),
  /** Optional SMS.ir templates for the support chat, each with the variable #NAME#. Unset → no SMS. */
  SMS_SUPPORT_STAFF_TEMPLATE_ID: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
  SMS_SUPPORT_REPLY_TEMPLATE_ID: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
  /** Variable name used in the game-list SMS.ir templates for the tracking code G-xxxxx (#ORDERID# → "ORDERID"). */
  SMS_GAME_REQUEST_PARAM: z.preprocess(emptyToUndefined, z.string().regex(/^[A-Za-z0-9_]{1,30}$/).default("ORDERID")),
  /** Optional SMS.ir templates for game lists (variable #ORDERID# = tracking code G-xxxxx). 1: request received; 2: console ready for pickup. Unset → no SMS. */
  SMS_GAME_REQUEST_RECEIVED_TEMPLATE_ID: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
  SMS_GAME_REQUEST_READY_TEMPLATE_ID: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
  /** «ادامه با گوگل»: OAuth client from Google Cloud Console. The button appears only when both are set. */
  GOOGLE_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess(emptyToUndefined, z.string().optional()),
  MAIL_PROVIDER: z.enum(["log", "smtp"]).default("log"),
  /** Either SMTP_URL (smtps://user:pass@host:465, password URL-encoded) or the separate SMTP_* values below. */
  SMTP_URL: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_HOST: z.preprocess(emptyToUndefined, z.string().optional()),
  /** 465 = TLS from the start (default), 587 = STARTTLS. */
  SMTP_PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().default(465)),
  SMTP_USER: z.preprocess(emptyToUndefined, z.string().optional()),
  SMTP_PASSWORD: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Sender shown to users, e.g. "اتم گیم کلاب <info@atomgclub.ir>". Defaults to SMTP_USER. */
  MAIL_FROM: z.preprocess(emptyToUndefined, z.string().optional()),
  /**
   * «نرم‌افزار مدیریت گیم‌نت»: سرور لایسنس (مثلاً https://license.atomgclub.ir) و کلید API ساخته‌شده در
   * پنل مدیریت آن (امنیت ← کلیدهای API). تا هر دو تنظیم نشوند، بخش نرم‌افزار در پنل همکار نمایش داده نمی‌شود.
   */
  GAMENET_LICENSE_API_URL: optionalFeature("GAMENET_LICENSE_API_URL", z.url()),
  GAMENET_LICENSE_API_KEY: optionalFeature("GAMENET_LICENSE_API_KEY", z.string().startsWith("gnk_")),
  /** Optional download page or file for the Windows app, shown to partners who have an account. */
  GAMENET_APP_DOWNLOAD_URL: optionalFeature("GAMENET_APP_DOWNLOAD_URL", z.url()),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  const env = parsed.data;
  if (env.PAYMENT_PROVIDER === "bale" && (!env.BALE_BOT_TOKEN || !env.BALE_PROVIDER_TOKEN)) {
    throw new Error("PAYMENT_PROVIDER=bale requires BALE_BOT_TOKEN and BALE_PROVIDER_TOKEN");
  }
  if (env.NODE_ENV === "production" && env.PAYMENT_PROVIDER === "sandbox") {
    throw new Error("PAYMENT_PROVIDER=sandbox is for development only");
  }
  if (env.SMS_PROVIDER === "smsir" && (!env.SMS_API_KEY || !env.SMS_TEMPLATE_ID)) {
    throw new Error("SMS_PROVIDER=smsir requires SMS_API_KEY and SMS_TEMPLATE_ID");
  }
  if (env.MAIL_PROVIDER === "smtp" && !env.SMTP_URL && !(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD)) {
    throw new Error("MAIL_PROVIDER=smtp requires SMTP_URL or SMTP_HOST + SMTP_USER + SMTP_PASSWORD");
  }
  if (!!env.GAMENET_LICENSE_API_URL !== !!env.GAMENET_LICENSE_API_KEY) {
    // Only one of the pair: the GameNet section stays off instead of taking the whole site down.
    console.warn("[env] GAMENET_LICENSE_API_URL and GAMENET_LICENSE_API_KEY must be set together — GameNet software section disabled.");
    env.GAMENET_LICENSE_API_URL = undefined;
    env.GAMENET_LICENSE_API_KEY = undefined;
  }
  if (env.NODE_ENV === "production") {
    if (env.SMS_PROVIDER === "log") console.warn("[env] SMS_PROVIDER=log in production: SMS will not be sent.");
    if (env.MAIL_PROVIDER === "log") console.warn("[env] MAIL_PROVIDER=log in production: emails will not be sent.");
  }
  return env;
}

export const env = loadEnv();
