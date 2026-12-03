import { describe, expect, it } from "vitest";
import { gameRequestText, GROUP_TOKEN_RE, linkCommandFrom, secondFactorText, supportText, USER_TOKEN_RE } from "@/features/bale/logic";

const userToken = "u" + "a1".repeat(12);
const groupToken = "g0123456789";

describe("Bale staff bot: link commands", () => {
  it("token formats", () => {
    expect(USER_TOKEN_RE.test(userToken)).toBe(true);
    expect(GROUP_TOKEN_RE.test(groupToken)).toBe(true);
    expect(GROUP_TOKEN_RE.test(userToken)).toBe(false);
  });

  it("links a staff member only from a private chat with /start", () => {
    expect(linkCommandFrom(`/start ${userToken}`, "private")).toEqual({ kind: "USER", token: userToken });
    expect(linkCommandFrom(`/connect ${userToken}`, "private")).toBeNull();
    expect(linkCommandFrom(`/start ${userToken}`, "group")).toBeNull();
    expect(linkCommandFrom(`/start ${groupToken}`, "private")).toBeNull();
  });

  it("links a group with /connect or /start (also /connect@bot), case-insensitive token", () => {
    expect(linkCommandFrom(`/connect ${groupToken}`, "group")).toEqual({ kind: "GROUP", token: groupToken });
    expect(linkCommandFrom(`/connect@atom_bot ${groupToken.toUpperCase()}`, "supergroup")).toEqual({ kind: "GROUP", token: groupToken });
    expect(linkCommandFrom(`/start ${groupToken}`, "group")).toEqual({ kind: "GROUP", token: groupToken });
    expect(linkCommandFrom(`/connect ${groupToken}`, "channel")).toBeNull();
  });

  it("ignores ordinary text and payment codes", () => {
    expect(linkCommandFrom("سلام", "private")).toBeNull();
    expect(linkCommandFrom("/start ATOMabcdefghijklmnop", "private")).toBeNull();
    expect(linkCommandFrom(undefined, "group")).toBeNull();
  });
});

describe("Bale staff bot: messages", () => {
  it("login code text carries the code and the IP", () => {
    const t = secondFactorText("048213", "1.2.3.4");
    expect(t).toContain("048213");
    expect(t).toContain("1.2.3.4");
  });

  it("game list text lists every game (capped) with a link", () => {
    const items = Array.from({ length: 35 }, (_, i) => ({ name: `Game ${i + 1}`, platform: "PS5" }));
    const t = gameRequestText({ code: "G-12345", name: "علی  رضایی", phone: "09120000000", console: "PS5", note: "خط\nدوم", items, url: "https://x/admin/game-requests?q=G-12345" });
    expect(t).toContain("G-12345");
    expect(t).toContain("علی رضایی");
    expect(t).toContain("1. Game 1 (PS5)");
    expect(t).toContain("30. Game 30 (PS5)");
    expect(t).not.toContain("31. Game 31");
    expect(t).toContain("و 5 بازی دیگر");
    expect(t).toContain("خط دوم");
    expect(t.endsWith("https://x/admin/game-requests?q=G-12345")).toBe(true);
  });

  it("support text shortens long messages", () => {
    const t = supportText({ name: "کاربر", body: "ا".repeat(1000), url: "https://x/admin/support/1" });
    expect(t.length).toBeLessThan(600);
    expect(t).toContain("https://x/admin/support/1");
  });
});
