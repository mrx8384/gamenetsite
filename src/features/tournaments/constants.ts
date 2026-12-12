/** Shared labels and rules for tournaments (client + server). */
export const TOURNAMENT_FORMATS = ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN", "GROUPS_KNOCKOUT", "SWISS", "LEADERBOARD"] as const;
export type TournamentFormatKey = (typeof TOURNAMENT_FORMATS)[number];

export const FORMAT_LABELS: Record<TournamentFormatKey, string> = {
  SINGLE_ELIMINATION: "حذفی یک‌باخت",
  DOUBLE_ELIMINATION: "حذفی دوباخت",
  ROUND_ROBIN: "لیگی (همه با همه)",
  GROUPS_KNOCKOUT: "گروهی + حذفی",
  SWISS: "سوئیسی",
  LEADERBOARD: "جدول امتیاز (بتل رویال / مسابقه‌ای)",
};

export const FORMAT_HINTS: Record<TournamentFormatKey, string> = {
  SINGLE_ELIMINATION: "بازنده حذف می‌شود؛ امکان بازی رده‌بندی.",
  DOUBLE_ELIMINATION: "هر بازیکن با دو باخت حذف می‌شود (جدول بالا و پایین + فینال).",
  ROUND_ROBIN: "همه با هم بازی می‌کنند؛ رتبه با جدول امتیازات.",
  GROUPS_KNOCKOUT: "مرحلهٔ گروهی، سپس صعودکنندگان به مرحلهٔ حذفی می‌روند.",
  SWISS: "چند دور؛ در هر دور بازیکنان هم‌امتیاز با هم بازی می‌کنند (بدون بازی تکراری). مناسب تعداد زیاد.",
  LEADERBOARD: "بدون جدول بازی؛ در هر دور/مسابقه به هر نفر امتیاز می‌دهید و جمع امتیازها رتبه را تعیین می‌کند.",
};

export const GRAND_FINAL_MODES = ["reset", "single", "none"] as const;
export const GRAND_FINAL_LABELS: Record<(typeof GRAND_FINAL_MODES)[number], string> = {
  reset: "فینال بزرگ + بازی دوم اگر نفر جدول بازندگان برد (استاندارد)",
  single: "فقط یک بازی فینال بزرگ",
  none: "بدون فینال بزرگ (قهرمان جدول اصلی قهرمان است)",
};

export const TIEBREAKS = ["goal_difference", "head_to_head"] as const;
export const TIEBREAK_LABELS: Record<(typeof TIEBREAKS)[number], string> = {
  goal_difference: "بعد از امتیاز: تفاضل گل، گل زده، نتیجهٔ رو در رو",
  head_to_head: "بعد از امتیاز: نتیجهٔ رو در رو، تفاضل گل، گل زده",
};

export type TournamentStatusKey = "DRAFT" | "REGISTRATION" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export const STATUS_LABELS: Record<TournamentStatusKey, string> = {
  DRAFT: "پیش‌نویس",
  REGISTRATION: "ثبت‌نام باز",
  IN_PROGRESS: "در حال برگزاری",
  COMPLETED: "پایان‌یافته",
  CANCELLED: "لغوشده",
};

export const STATUS_BADGE: Record<TournamentStatusKey, "outline" | "success" | "warning" | "secondary" | "destructive"> = {
  DRAFT: "outline",
  REGISTRATION: "success",
  IN_PROGRESS: "warning",
  COMPLETED: "secondary",
  CANCELLED: "destructive",
};

export const ELIMINATION_STAGES = ["WINNERS", "LOSERS", "GRAND_FINAL", "GRAND_FINAL_RESET", "THIRD_PLACE"] as const;
export const isEliminationStage = (stage: string) => (ELIMINATION_STAGES as readonly string[]).includes(stage);

export const STAGE_LABELS: Record<string, string> = {
  WINNERS: "جدول اصلی",
  LOSERS: "جدول بازندگان",
  GRAND_FINAL: "فینال بزرگ",
  GRAND_FINAL_RESET: "فینال بزرگ (بازی دوم)",
  THIRD_PLACE: "رده‌بندی",
  ROUND_ROBIN: "لیگ",
  GROUP: "مرحلهٔ گروهی",
  SWISS: "سوئیسی",
};

export const MAX_PARTICIPANTS = 256;
export const MAX_SIGNUP_QUESTIONS = 5;
export const MAX_CO_ORGANIZERS = 10;
export const RESERVED_SLUGS = new Set(["gamepad-tester", "new"]);

export const groupName = (i: number) => `گروه ${"ABCDEFGHIJKLMNOP"[i] ?? i + 1}`;

/** The check-in window: from `minutes` before the start until the organizer starts the tournament. Pure. */
export function checkInOpen(startsAt: Date, minutes: number, now = new Date()): boolean {
  return now.getTime() >= startsAt.getTime() - minutes * 60_000;
}

/** Where `now` falls in the optional online sign-up window. Pure. */
export function registrationPhase(t: { registrationOpensAt: Date | string | null; registrationClosesAt: Date | string | null }, now = new Date()): "before" | "open" | "closed" {
  const opens = t.registrationOpensAt ? new Date(t.registrationOpensAt).getTime() : null;
  const closes = t.registrationClosesAt ? new Date(t.registrationClosesAt).getTime() : null;
  if (opens !== null && now.getTime() < opens) return "before";
  if (closes !== null && now.getTime() >= closes) return "closed";
  return "open";
}

/**
 * Paid reserve list is open: switched on, the tournament has an online fee, and either registration
 * is full or the tournament is running (reserves replace players who drop out). Pure.
 */
export function reserveOpen(t: { reserveEnabled: boolean; entryFee: bigint | string; allowSelfRegistration: boolean; status: string; maxParticipants: number | null }, participantCount: number): boolean {
  if (!t.reserveEnabled || !t.allowSelfRegistration || BigInt(t.entryFee) <= BigInt(0)) return false;
  if (t.status === "IN_PROGRESS") return true;
  return t.status === "REGISTRATION" && t.maxParticipants !== null && participantCount >= t.maxParticipants;
}

/**
 * The status badge shown on cards and pages. While registration is open and every place is taken it says so:
 * «لیست رزرو فعال است» when the paid reserve list is open, otherwise «ثبت‌نام تکمیل شد». Pure.
 */
export function statusBadge(
  t: { status: TournamentStatusKey; maxParticipants: number | null; entryFee: bigint | string; allowSelfRegistration: boolean; reserveEnabled: boolean },
  participantCount: number,
): { label: string; variant: (typeof STATUS_BADGE)[TournamentStatusKey] } {
  if (t.status === "REGISTRATION" && t.maxParticipants !== null && participantCount >= t.maxParticipants) {
    return reserveOpen(t, participantCount) ? { label: "لیست رزرو فعال است", variant: "warning" } : { label: "ثبت‌نام تکمیل شد", variant: "secondary" };
  }
  return { label: STATUS_LABELS[t.status], variant: STATUS_BADGE[t.status] };
}

/** How long a completed tournament stays on the public site (owner request 2026-12-03). null = always. */
export const PUBLIC_AFTER_END_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "همیشه در سایت بماند" },
  { value: 0, label: "بلافاصله بعد از پایان مخفی شود" },
  { value: 1, label: "۱ روز بعد از پایان" },
  { value: 3, label: "۳ روز بعد از پایان" },
  { value: 7, label: "۱ هفته بعد از پایان" },
  { value: 14, label: "۲ هفته بعد از پایان" },
  { value: 30, label: "۱ ماه بعد از پایان" },
  { value: 90, label: "۳ ماه بعد از پایان" },
];
export const PUBLIC_AFTER_END_MAX_DAYS = 365;

/** When a completed tournament leaves the public site, or null if it stays (not completed / no limit). */
export function publicHideAt(t: { status: string; completedAt: Date | null; publicDaysAfterEnd: number | null }): Date | null {
  if (t.status !== "COMPLETED" || !t.completedAt || t.publicDaysAfterEnd === null) return null;
  return new Date(t.completedAt.getTime() + t.publicDaysAfterEnd * 86_400_000);
}

export function hiddenFromPublic(t: { status: string; completedAt: Date | null; publicDaysAfterEnd: number | null }, now: Date): boolean {
  const at = publicHideAt(t);
  return at !== null && at <= now;
}
