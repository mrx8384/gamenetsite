import { timingSafeEqual } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { separateStaffBot, staffWebhookSecret } from "@/features/bale/client";
import { handleStaffBaleMessage, type StaffBaleMessage } from "@/features/bale/updates";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Webhook of the separate staff bot (BALE_STAFF_BOT_TOKEN; registered with `pnpm bale:webhook staff`):
 * linking staff chats and the notification group. Private messages that are not link commands get a short hint.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ secret: string }> }) {
  await connection();
  const { secret } = await params;
  if (!separateStaffBot() || !same(secret, staffWebhookSecret())) return new NextResponse(null, { status: 404 });
  let update: { message?: StaffBaleMessage };
  try {
    update = (await req.json()) as { message?: StaffBaleMessage };
  } catch {
    return NextResponse.json({ ok: true });
  }
  try {
    if (update.message) await handleStaffBaleMessage(update.message, { hintInPrivate: true });
  } catch (e) {
    console.error("[bale-staff] update failed:", e instanceof Error ? e.message : e);
  }
  return NextResponse.json({ ok: true });
}
