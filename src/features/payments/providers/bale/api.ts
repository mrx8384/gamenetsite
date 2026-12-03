import "server-only";
import { createHash } from "node:crypto";
import { env } from "@/lib/env";

export class BaleApiError extends Error {}

/** Calls the payment bot (BALE_BOT_TOKEN). */
export function bale<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
  return baleWith<T>(env.BALE_BOT_TOKEN ?? "", method, params);
}

/** Calls the Bale bot API (https://tapi.bale.ai/bot<token>/<method>) with a given bot token. Never logs the token. */
export async function baleWith<T>(token: string, method: string, params: Record<string, unknown> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`https://tapi.bale.ai/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(8_000),
    });
  } catch (e) {
    const cause = e instanceof Error && e.cause instanceof Error ? ` (${(e.cause as NodeJS.ErrnoException).code ?? e.cause.message})` : "";
    throw new BaleApiError(`Bale ${method} request failed: ${e instanceof Error ? e.message : String(e)}${cause}`);
  }
  const body = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string; error_code?: number } | null;
  if (!res.ok || !body?.ok) throw new BaleApiError(`Bale ${method} error: HTTP ${res.status} ${body?.error_code ?? ""} ${body?.description ?? ""}`.trim());
  return body.result as T;
}

const usernameCache = new Map<string, { value: string; at: number }>();

/** A bot's username for links (getMe, cached for an hour per token). */
export async function botUsernameOf(token: string): Promise<string> {
  const hit = usernameCache.get(token);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.value;
  const me = await baleWith<{ username?: string }>(token, "getMe");
  if (!me.username) throw new BaleApiError("Bale getMe returned no username");
  usernameCache.set(token, { value: me.username, at: Date.now() });
  return me.username;
}

/** The payment bot's username. */
export const botUsername = () => botUsernameOf(env.BALE_BOT_TOKEN ?? "");

/** Secret part of the webhook URL, derived from the bot token (nothing extra to configure). */
export function webhookSecret(): string {
  return createHash("sha256").update(`atom-bale-webhook:${env.BALE_BOT_TOKEN ?? ""}`).digest("hex").slice(0, 40);
}

export function isTestToken(): boolean {
  return (env.BALE_PROVIDER_TOKEN ?? "").startsWith("WALLET-TEST");
}
