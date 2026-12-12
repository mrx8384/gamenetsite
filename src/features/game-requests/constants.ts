/** Game requests: customers pick games in the public catalog and send the list to staff. */

export const GAME_REQUEST_MAX_GAMES = 40;

export const GAME_REQUEST_CONSOLES = [
  { key: "PS4", label: "PS4" },
  { key: "PS4_PRO", label: "PS4 Pro" },
  { key: "PS5", label: "PS5" },
  { key: "PS5_PRO", label: "PS5 Pro" },
  { key: "OTHER", label: "سایر" },
] as const;
export type GameRequestConsole = (typeof GAME_REQUEST_CONSOLES)[number]["key"];
export const GAME_REQUEST_CONSOLE_KEYS = GAME_REQUEST_CONSOLES.map((c) => c.key) as [GameRequestConsole, ...GameRequestConsole[]];

export function consoleLabel(key: string): string {
  return GAME_REQUEST_CONSOLES.find((c) => c.key === key)?.label ?? key;
}

export const GAME_REQUEST_STATUSES = ["NEW", "IN_PROGRESS", "DONE"] as const;
export type GameRequestStatusKey = (typeof GAME_REQUEST_STATUSES)[number];
export const GAME_REQUEST_STATUS_LABELS: Record<GameRequestStatusKey, string> = {
  NEW: "جدید",
  IN_PROGRESS: "در حال انجام",
  DONE: "انجام شد",
};

/** What the customer sees in «لیست‌های بازی من» (the staff labels above are internal wording). */
export const GAME_REQUEST_CUSTOMER_STATUS_LABELS: Record<GameRequestStatusKey, string> = {
  NEW: "ثبت شد",
  IN_PROGRESS: "در حال انجام",
  DONE: "آماده تحویل",
};
export const GAME_REQUEST_CUSTOMER_STATUS_HINTS: Record<GameRequestStatusKey, string> = {
  NEW: "لیست شما ثبت شد و به‌زودی بررسی می‌شود.",
  IN_PROGRESS: "پشتیبان در حال ریختن بازی‌ها روی کنسول شماست.",
  DONE: "بازی‌های شما ریخته شد؛ کنسول آمادهٔ تحویل است.",
};

/** Short code like G-4821 (no 0/O/1/I to avoid confusion on the phone). */
export function newGameRequestCode(random: () => number = Math.random): string {
  const alphabet = "23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += alphabet[Math.floor(random() * alphabet.length)];
  return `G-${s}`;
}
