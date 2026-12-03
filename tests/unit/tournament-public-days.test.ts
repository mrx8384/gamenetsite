import { describe, expect, it } from "vitest";
import { hiddenFromPublic, PUBLIC_AFTER_END_OPTIONS, publicHideAt } from "@/features/tournaments/constants";

const done = new Date("2026-12-03T10:00:00Z");
const t = (p: Partial<{ status: string; completedAt: Date | null; publicDaysAfterEnd: number | null }> = {}) => ({ status: "COMPLETED", completedAt: done, publicDaysAfterEnd: 3, ...p });

describe("public visibility after a tournament ends", () => {
  it("stays forever without a limit, and while not completed", () => {
    expect(publicHideAt(t({ publicDaysAfterEnd: null }))).toBeNull();
    expect(publicHideAt(t({ status: "IN_PROGRESS" }))).toBeNull();
    expect(publicHideAt(t({ completedAt: null }))).toBeNull();
    expect(hiddenFromPublic(t({ status: "REGISTRATION" }), new Date("2030-01-01"))).toBe(false);
  });

  it("hides N days after completion", () => {
    expect(publicHideAt(t())?.toISOString()).toBe("2026-12-06T10:00:00.000Z");
    expect(hiddenFromPublic(t(), new Date("2026-12-06T09:59:00Z"))).toBe(false);
    expect(hiddenFromPublic(t(), new Date("2026-12-06T10:00:00Z"))).toBe(true);
  });

  it("0 days hides right away", () => {
    expect(hiddenFromPublic(t({ publicDaysAfterEnd: 0 }), done)).toBe(true);
  });

  it("offers «always» first", () => {
    expect(PUBLIC_AFTER_END_OPTIONS[0].value).toBeNull();
  });
});
