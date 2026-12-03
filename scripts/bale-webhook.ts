/**
 * Registers this site as the Bale bot's webhook («پرداخت با کیف پول بله»). Run on the server after setting
 * BALE_BOT_TOKEN / BALE_PROVIDER_TOKEN / PAYMENT_PROVIDER=bale in .env:
 *
 *   pnpm bale:webhook          # set the webhook and show its status
 *   pnpm bale:webhook info     # only show the status
 *   pnpm bale:webhook delete   # remove the webhook
 *
 * Separate staff bot (BALE_STAFF_BOT_TOKEN: two-step login codes + staff group), same modes:
 *
 *   pnpm bale:webhook staff          (or: staff info / staff delete)
 *
 * The token is never printed. The secret URL segment matches src/features/payments/providers/bale/api.ts.
 */
import { createHash } from "node:crypto";

try {
  process.loadEnvFile(".env");
} catch {
  /* use real environment */
}

const args = process.argv.slice(2);
const staff = args[0] === "staff";
if (staff) args.shift();
const tokenName = staff ? "BALE_STAFF_BOT_TOKEN" : "BALE_BOT_TOKEN";
const token = process.env[tokenName];
const appUrl = (process.env.APP_URL ?? "").replace(/\/+$/, "");
if (!token || !appUrl) {
  console.error(`${tokenName} and APP_URL must be set in .env`);
  process.exit(1);
}
// Must match src/features/payments/providers/bale/api.ts (payment bot) and src/features/bale/client.ts (staff bot).
const secret = createHash("sha256").update(`${staff ? "atom-bale-staff-webhook" : "atom-bale-webhook"}:${token}`).digest("hex").slice(0, 40);
const path = staff ? "/api/bale/staff/webhook/" : "/api/payments/bale/webhook/";
const url = `${appUrl}${path}${secret}`;

async function call(method: string, params: Record<string, unknown> = {}) {
  const res = await fetch(`https://tapi.bale.ai/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as { ok?: boolean; result?: unknown; description?: string } | null;
  if (!body?.ok) throw new Error(`${method}: HTTP ${res.status} ${body?.description ?? ""}`);
  return body.result;
}

async function main() {
  const mode = args[0] ?? "set";
  const me = (await call("getMe")) as { username?: string };
  console.log(`${staff ? "staff bot" : "payment bot"}: @${me.username}`);
  if (mode === "delete") {
    await call("deleteWebhook");
    console.log("webhook removed");
  } else if (mode === "set") {
    await call("setWebhook", { url });
    console.log(`webhook set: ${appUrl}${path}••••`);
  }
  const info = (await call("getWebhookInfo").catch((e: Error) => ({ error: e.message }))) as Record<string, unknown>;
  const { url: current, ...rest } = info;
  console.log("status:", JSON.stringify({ ...rest, url: typeof current === "string" ? (current === url ? "this site ✓" : current ? "another address!" : "(none)") : undefined }));
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
