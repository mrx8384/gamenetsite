/**
 * Emergency switch: turns off two-step login (Bale code) for one account, e.g. when the admin lost access to Bale.
 *
 *   pnpm admin:2fa-off 09121234567      (or an email address)
 *
 * Pending logins of that account are removed; the Bale link itself stays (turn the code on again in Admin → ربات بله).
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseIdentifier } from "../src/lib/identifiers";

try {
  process.loadEnvFile(".env");
} catch {
  /* use real environment */
}

async function main() {
  const raw = process.argv[2] ?? "";
  const id = parseIdentifier(raw);
  if (!id) {
    console.error("Usage: pnpm admin:2fa-off <mobile or email>");
    process.exit(1);
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const user = await db.user.findUnique({ where: id.kind === "phone" ? { phone: id.value } : { email: id.value }, select: { id: true, name: true, twoFactorBale: true } });
    if (!user) {
      console.error("No account with this mobile/email.");
      process.exit(1);
    }
    await db.user.update({ where: { id: user.id }, data: { twoFactorBale: false } });
    const { count } = await db.session.deleteMany({ where: { userId: user.id, pendingSecondFactor: true } });
    await db.auditLog.create({ data: { actorId: null, action: "auth.2fa_disabled", entity: "user", entityId: user.id, meta: { via: "cli" } } });
    console.log(`Two-step login is now OFF for "${user.name}"${user.twoFactorBale ? "" : " (it was already off)"}; ${count} pending login(s) removed.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
