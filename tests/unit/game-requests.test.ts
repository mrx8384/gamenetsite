import { describe, expect, it } from "vitest";
import { consoleLabel, GAME_REQUEST_MAX_GAMES, newGameRequestCode } from "@/features/game-requests/constants";
import { gameRequestSchema } from "@/features/game-requests/schemas";
import { sectionVisibilitySchema } from "@/features/settings/sections-schema";

const base = { firstName: "علی", lastName: "رضایی", phone: "۰۹۱۲ ۱۲۳ ۴۵۶۷", console: "PS5", gameIds: ["0123456789ab"] };

describe("game request form", () => {
  it("accepts a valid request and normalizes the mobile", () => {
    const r = gameRequestSchema.parse(base);
    expect(r.phone).toBe("09121234567");
    expect(r.note).toBe("");
  });

  it("requires name, family name, mobile and console", () => {
    const r = gameRequestSchema.safeParse({ ...base, firstName: "", lastName: " ", phone: "123", console: "" });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["firstName", "lastName", "phone", "console"]));
  });

  it("needs 1..max games with catalog-style ids, duplicates removed", () => {
    expect(gameRequestSchema.safeParse({ ...base, gameIds: [] }).success).toBe(false);
    expect(gameRequestSchema.safeParse({ ...base, gameIds: ["../etc"] }).success).toBe(false);
    const many = Array.from({ length: GAME_REQUEST_MAX_GAMES + 1 }, (_, i) => i.toString(16).padStart(12, "0"));
    expect(gameRequestSchema.safeParse({ ...base, gameIds: many }).success).toBe(false);
    expect(gameRequestSchema.parse({ ...base, gameIds: ["0123456789ab", "0123456789ab"] }).gameIds).toEqual(["0123456789ab"]);
  });

  it("makes short readable codes and console labels", () => {
    expect(newGameRequestCode()).toMatch(/^G-[2-9]{5}$/);
    expect(consoleLabel("PS5_PRO")).toBe("PS5 Pro");
  });

  it("is on by default in the section switches", () => {
    expect(sectionVisibilitySchema.parse({}).gameRequests).toBe(true);
  });
});
