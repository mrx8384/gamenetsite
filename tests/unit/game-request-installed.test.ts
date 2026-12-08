import { describe, expect, it } from "vitest";
import { gameRequestItemInstalledSchema } from "@/features/game-requests/schemas";

describe("game request item «ریخته شد» mark", () => {
  it("accepts an item id and the wanted state", () => {
    expect(gameRequestItemInstalledSchema.safeParse({ itemId: "cm9abc123", installed: true }).success).toBe(true);
    expect(gameRequestItemInstalledSchema.safeParse({ itemId: "cm9abc123", installed: false }).success).toBe(true);
  });
  it("rejects a missing / oversized id and a non-boolean state (no toggling, no type tricks)", () => {
    expect(gameRequestItemInstalledSchema.safeParse({ itemId: "", installed: true }).success).toBe(false);
    expect(gameRequestItemInstalledSchema.safeParse({ itemId: "x".repeat(41), installed: true }).success).toBe(false);
    expect(gameRequestItemInstalledSchema.safeParse({ itemId: "cm9abc123", installed: "true" }).success).toBe(false);
    expect(gameRequestItemInstalledSchema.safeParse({ itemId: 5, installed: true }).success).toBe(false);
    expect(gameRequestItemInstalledSchema.safeParse({}).success).toBe(false);
  });
});
