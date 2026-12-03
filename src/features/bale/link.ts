import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { sha256Hex } from "@/lib/auth/crypto";
import { LINK_TOKEN_TTL_MS } from "./logic";

/** Creates a one-time link token (older unused ones of the same user and kind are dropped). */
export async function createLinkToken(userId: string, kind: "USER" | "GROUP"): Promise<string> {
  const token = kind === "USER" ? `u${randomBytes(12).toString("hex")}` : `g${randomBytes(5).toString("hex")}`;
  await db.$transaction([
    db.baleLinkToken.deleteMany({ where: { OR: [{ userId, kind }, { expiresAt: { lt: new Date() } }] } }),
    db.baleLinkToken.create({ data: { tokenHash: sha256Hex(token), kind, userId, expiresAt: new Date(Date.now() + LINK_TOKEN_TTL_MS) } }),
  ]);
  return token;
}

/** Uses a token once. Returns the staff member who created it, if still valid and still staff. */
export async function consumeLinkToken(token: string, kind: "USER" | "GROUP") {
  const row = await db.baleLinkToken.delete({ where: { tokenHash: sha256Hex(token) }, include: { user: { select: { id: true, name: true, role: true, isActive: true } } } }).catch(() => null);
  if (!row || row.kind !== kind || row.expiresAt.getTime() <= Date.now() || !row.user.isActive) return null;
  if (kind === "GROUP" && row.user.role !== "ADMIN") return null;
  if (kind === "USER" && row.user.role !== "ADMIN" && row.user.role !== "SUPPORT") return null;
  return row.user;
}
