"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkInToTournament, registerForTournament, withdrawFromTournament } from "@/features/tournaments/actions";
import { leaveWaitlist } from "@/features/tournaments/community-actions";
import { registerReserve } from "@/features/tournaments/actions";

/** Re-renders the page every 30 s (or `seconds`) while a tournament is running (new results appear without reload). */
export function LiveRefresh({ active, seconds = 30 }: { active: boolean; seconds?: number }) {
  const router = useRouter();
  React.useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(t);
  }, [active, router, seconds]);
  return null;
}

export function RegistrationBox({
  tournamentId,
  state,
  defaultName,
  entryName,
  slug,
  feeLabel,
  chanceCount = 1,
  feePerChanceToman = 0,
  paid = false,
  checkIn,
  teamSize = null,
  questions = [],
  waitlistPosition,
}: {
  tournamentId: string;
  /** "waitlist" = full, but new sign-ups join the waiting list; "waitlisted" = this user is on it. */
  /** "reserve": pay to join the paid reserve list. */
  state: "guest" | "open" | "registered" | "full" | "waitlist" | "waitlisted" | "reserve";
  defaultName: string;
  entryName?: string;
  slug: string;
  /** e.g. «۵۰٬۰۰۰ تومان» when registration is paid online. */
  feeLabel?: string;
  /** «سهم» mode: how many chances (tables) can be bought; 1 = off. */
  chanceCount?: number;
  feePerChanceToman?: number;
  /** The player paid online (withdrawing goes through support). */
  paid?: boolean;
  /** Check-in state when the tournament uses check-in. */
  checkIn?: { open: boolean; done: boolean; opensAt: string };
  /** Team tournaments: players per team incl. the captain. */
  teamSize?: number | null;
  questions?: { label: string; required: boolean }[];
  waitlistPosition?: number;
}) {
  const router = useRouter();
  const [name, setName] = React.useState(teamSize ? "" : defaultName);
  const [members, setMembers] = React.useState<string[]>(() => Array.from({ length: teamSize ? teamSize - 1 : 0 }, () => ""));
  const [answers, setAnswers] = React.useState<string[]>(() => questions.map(() => ""));
  const [error, setError] = React.useState<string | null>(null);
  const [discountCode, setDiscountCode] = React.useState("");
  const [chances, setChances] = React.useState(1);
  const chanceMode = chanceCount > 1 && !!feeLabel && state === "open";
  const totalLabel = chanceMode ? `${(feePerChanceToman * chances).toLocaleString("fa-IR")} تومان` : feeLabel;
  const [pending, startTransition] = React.useTransition();

  if (state === "guest") {
    return (
      <div className="space-y-2 text-sm">
        <p>برای ثبت‌نام وارد حساب کاربری شوید.</p>
        <Button asChild variant="strong"><Link href={`/login?next=${encodeURIComponent(`/tournaments/${slug}`)}`}>ورود و ثبت‌نام</Link></Button>
      </div>
    );
  }
  if (state === "full") return <p className="text-sm font-medium text-warning">ظرفیت تکمیل است.</p>;
  if (state === "waitlisted") {
    return (
      <div className="space-y-2 text-sm">
        <p className="font-bold text-warning">شما در لیست انتظار هستید{waitlistPosition ? ` (نفر ${waitlistPosition.toLocaleString("fa-IR")})` : ""}. اگر جایی خالی شود، خودکار به شرکت‌کنندگان اضافه می‌شوید.</p>
        <Button
          variant="outline"
          size="sm"
          loading={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await leaveWaitlist(tournamentId);
              if (!res.ok) return void toast.error(res.error);
              toast.success(res.message);
              router.refresh();
            })
          }
        >
          خروج از لیست انتظار
        </Button>
      </div>
    );
  }
  if (state === "registered") {
    return (
      <div className="space-y-2 text-sm">
        <p className="font-bold text-success">شما با نام «{entryName}» ثبت‌نام کرده‌اید.{paid ? " هزینهٔ ثبت‌نام پرداخت شده است." : ""}</p>
        {checkIn ? (
          checkIn.done ? (
            <p className="font-semibold text-success">✓ حضور شما تأیید شده است.</p>
          ) : checkIn.open ? (
            <div className="space-y-1 rounded-lg border border-warning/40 bg-warning-soft p-3">
              <p className="font-semibold">چک‌این باز است: حضورتان را تأیید کنید، وگرنه موقع شروع از فهرست حذف می‌شوید.</p>
              <Button
                size="sm"
                loading={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await checkInToTournament(tournamentId);
                    if (!res.ok) return void toast.error(res.error);
                    toast.success(res.message);
                    router.refresh();
                  })
                }
              >
                تأیید حضور (چک‌این)
              </Button>
            </div>
          ) : (
            <p className="text-muted-foreground">چک‌این از {new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", dateStyle: "medium", timeStyle: "short" }).format(new Date(checkIn.opensAt))} باز می‌شود؛ آن موقع حضورتان را تأیید کنید.</p>
          )
        ) : null}
        {paid ? (
          <p className="text-muted-foreground">برای انصراف و بازگشت هزینه با پشتیبانی اتم تماس بگیرید.</p>
        ) : (
        <Button
          variant="outline"
          size="sm"
          loading={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await withdrawFromTournament(tournamentId);
              if (!res.ok) return void toast.error(res.error);
              toast.success(res.message);
              router.refresh();
            })
          }
        >
          انصراف از تورنومنت
        </Button>
        )}
      </div>
    );
  }
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = state === "reserve" ? await registerReserve(tournamentId, { name, members, answers }) : await registerForTournament(tournamentId, { name, members, answers, discountCode, chances: chanceMode ? chances : 1 });
          if (!res.ok) {
            setError(res.error);
            return void toast.error(res.error);
          }
          setError(null);
          if (res.data.redirectTo) return void window.location.assign(res.data.redirectTo); // gateway page (may be external)
          toast.success(res.message);
          router.refresh();
        });
      }}
    >
      {state === "reserve" ? <p className="text-sm leading-7 text-muted-foreground">با پرداخت {feeLabel} در لیست رزرو قرار می‌گیرید. قبل از شروع تورنومنت، اگر بازیکنی انصراف دهد یا ظرفیت باز شود، به‌ترتیب نوبت خودکار به بازیکنان اضافه می‌شوید؛ بعد از شروع، برگزارکننده شما را جای بازیکنی که کنار رفته می‌گذارد. اگر جایی خالی نشد، مبلغ برگردانده می‌شود.</p> : null}
      {state === "waitlist" ? <p className="text-sm font-medium text-warning">ظرفیت پر است؛ با ثبت‌نام در لیست انتظار قرار می‌گیرید و اگر جایی خالی شود خودکار اضافه می‌شوید.</p> : null}
      <Label htmlFor="reg-name">{teamSize ? "نام تیم" : "نام شما در جدول (گیمرتگ)"}</Label>
      <Input id="reg-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-invalid={!!error} aria-describedby={error ? "reg-error" : undefined} />
      {members.length ? (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">هم‌تیمی‌ها (شما سرگروه هستید)</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {members.map((m, i) => (
              <Input key={i} aria-label={`هم‌تیمی ${(i + 1).toLocaleString("fa-IR")}`} placeholder={`هم‌تیمی ${(i + 1).toLocaleString("fa-IR")}`} value={m} maxLength={60} onChange={(e) => setMembers((x) => x.map((y, j) => (j === i ? e.target.value : y)))} />
            ))}
          </div>
        </fieldset>
      ) : null}
      {questions.map((q, i) => (
        <div key={i} className="grid gap-1.5">
          <Label htmlFor={`reg-q-${i}`}>{q.label}{q.required ? " *" : " (اختیاری)"}</Label>
          <Input id={`reg-q-${i}`} value={answers[i] ?? ""} maxLength={500} required={q.required} onChange={(e) => setAnswers((x) => x.map((y, j) => (j === i ? e.target.value : y)))} />
        </div>
      ))}
      {questions.length ? <p className="text-xs text-muted-foreground">پاسخ‌ها فقط به برگزارکننده نمایش داده می‌شود.</p> : null}
      {chanceMode ? (
        <fieldset className="grid gap-1.5">
          <legend className="mb-1 text-sm font-medium">تعداد سهم</legend>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: chanceCount }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" aria-pressed={chances === n} onClick={() => setChances(n)} className={chances === n ? "rounded-lg border border-primary bg-primary/10 px-3 py-1.5 text-sm font-bold" : "rounded-lg border px-3 py-1.5 text-sm"}>
                {n.toLocaleString("fa-IR")} سهم
              </button>
            ))}
          </div>
          <p className="text-xs leading-6 text-muted-foreground">هر سهم شما را در یک جدول حذفی دوباخت جداگانه قرار می‌دهد؛ هزینهٔ هر سهم {feeLabel} است. سهم را فقط همین‌جا هنگام ثبت‌نام می‌توانید بخرید.</p>
        </fieldset>
      ) : null}
      {feeLabel && state !== "reserve" && state !== "waitlist" ? (
        <div className="grid gap-1.5">
          <Label htmlFor="reg-discount">کد تخفیف (اختیاری)</Label>
          <Input id="reg-discount" dir="ltr" className="font-mono" value={discountCode} onChange={(e) => setDiscountCode(e.target.value)} maxLength={40} autoComplete="off" />
        </div>
      ) : null}
      <Button type="submit" loading={pending}>{state === "reserve" ? `رزرو و پرداخت ${feeLabel}` : state === "waitlist" ? "ثبت در لیست انتظار" : feeLabel ? `ثبت‌نام و پرداخت ${totalLabel}` : "ثبت‌نام"}</Button>
      {feeLabel ? <p className="text-xs leading-6 text-muted-foreground">هزینهٔ ثبت‌نام آنلاین پرداخت می‌شود؛ بعد از پرداخت، نام شما به فهرست شرکت‌کنندگان اضافه می‌شود.</p> : null}
      {error ? <p id="reg-error" role="alert" className="text-xs font-medium text-destructive">{error}</p> : null}
    </form>
  );
}
