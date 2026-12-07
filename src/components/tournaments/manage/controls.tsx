"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Ban, Check, ExternalLink, ListPlus, Megaphone, Play, RotateCcw, Shuffle, Trash2, Undo2, UserPlus, UserX, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addParticipant,
  addParticipantsBulk,
  type BulkAddResult,
  deleteTournament,
  disqualifyParticipant,
  moveParticipant,
  reinstateParticipant,
  setParticipantCheckIn,
  setParticipantChances,
  removeParticipant,
  resetTournament,
  setTournamentStatus,
  shuffleParticipants,
  startTournament,
} from "@/features/tournaments/actions";
import { BULK_MAX_LINES, parseBulkNames } from "@/features/tournaments/bulk";
import { Answers, EditParticipantButton } from "./community";
import { setParticipantSettled } from "@/features/tournaments/community-actions";
import type { TournamentStatusKey } from "@/features/tournaments/constants";
import type { ActionResult } from "@/lib/action-result";

function useAction() {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, after?: () => void) =>
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      if (res.message) toast.success(res.message);
      after?.();
      router.refresh();
    });
  return { pending, run, router };
}

type Confirm = { title: string; description: string; label: string; destructive?: boolean; fn: () => Promise<ActionResult<unknown>>; after?: () => void };

export function StatusControls({ id, slug, status, participantCount, basePath, owner = true, notCheckedIn = null, hasFee = false, reserveEnabled = false }: { id: string; slug: string; status: TournamentStatusKey; participantCount: number; basePath: string; owner?: boolean; notCheckedIn?: number | null; hasFee?: boolean; reserveEnabled?: boolean }) {
  const { pending, run, router } = useAction();
  const [confirm, setConfirm] = React.useState<Confirm | null>(null);
  const [startOpen, setStartOpen] = React.useState(false);
  const started = status === "IN_PROGRESS" || status === "COMPLETED";
  return (
    <div className="flex flex-wrap gap-2">
      {owner && (status === "DRAFT" || status === "CANCELLED") ? (
        <Button loading={pending} onClick={() => run(() => setTournamentStatus(id, "REGISTRATION"))}><Megaphone /> انتشار و باز کردن ثبت‌نام</Button>
      ) : null}
      {status === "DRAFT" || status === "REGISTRATION" ? (
        <Button
          variant={status === "REGISTRATION" ? "default" : "outline"}
          disabled={participantCount < 2}
          onClick={() => setStartOpen(true)}
        >
          <Play /> شروع تورنومنت
        </Button>
      ) : null}
      {owner && status === "REGISTRATION" ? (
        <Button variant="outline" loading={pending} onClick={() => run(() => setTournamentStatus(id, "DRAFT"))}><Undo2 /> بازگشت به پیش‌نویس</Button>
      ) : null}
      {started ? (
        <Button variant="outline" onClick={() => setConfirm({ title: "بازنشانی جدول؟", description: "همهٔ بازی‌ها و نتایج پاک می‌شود و تورنومنت به مرحلهٔ ثبت‌نام برمی‌گردد. شرکت‌کنندگان حفظ می‌شوند.", label: "بله، بازنشانی شود", destructive: true, fn: () => resetTournament(id) })}>
          <RotateCcw /> بازنشانی جدول
        </Button>
      ) : null}
      {owner && status !== "CANCELLED" && status !== "COMPLETED" ? (
        <Button variant="outline" className="text-destructive" onClick={() => setConfirm({ title: "لغو تورنومنت؟", description: "تورنومنت با برچسب «لغوشده» نمایش داده می‌شود.", label: "لغو تورنومنت", destructive: true, fn: () => setTournamentStatus(id, "CANCELLED") })}>
          <Ban /> لغو
        </Button>
      ) : null}
      {owner ? (
        <Button variant="outline" className="text-destructive" onClick={() => setConfirm({ title: "حذف کامل تورنومنت؟", description: "تورنومنت، شرکت‌کنندگان و همهٔ نتایج برای همیشه حذف می‌شود.", label: "حذف", destructive: true, fn: () => deleteTournament(id), after: () => router.push(basePath) })}>
          <Trash2 /> حذف
        </Button>
      ) : null}
      {status !== "DRAFT" ? (
        <Button asChild variant="ghost"><Link href={`/tournaments/${slug}`} target="_blank"><ExternalLink /> مشاهده در سایت</Link></Button>
      ) : null}
      {startOpen ? <StartDialog id={id} hasFee={hasFee} reserveEnabled={reserveEnabled} notCheckedIn={notCheckedIn} onClose={() => setStartOpen(false)} /> : null}
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        destructive={confirm?.destructive}
        title={confirm?.title ?? ""}
        description={confirm?.description}
        confirmLabel={confirm?.label}
        onConfirm={async () => {
          if (!confirm) return;
          const res = await confirm.fn();
          if (!res.ok) return void toast.error(res.error);
          if (res.message) toast.success(res.message);
          confirm.after?.();
          router.refresh();
        }}
      />
    </div>
  );
}

type ManagedParticipant = { id: string; name: string; seed: number; chances?: number; userId: string | null; finalRank: number | null; checkedInAt: Date | null; disqualifiedAt: Date | null; members: string[] };

export function ParticipantsManager({
  tournamentId,
  participants,
  editable,
  max,
  checkIn = false,
  inProgress = false,
  teamSize = null,
  answers = {},
  questions = [],
  payment = {},
  chanceCount = 1,
}: {
  tournamentId: string;
  participants: ManagedParticipant[];
  editable: boolean;
  max: number | null;
  /** The tournament uses check-in (organizer can confirm for each player). */
  checkIn?: boolean;
  /** Running: players can be disqualified (their remaining matches go to the opponents). */
  inProgress?: boolean;
  teamSize?: number | null;
  /** Sign-up answers per participant id (organizers only). */
  answers?: Record<string, { q: string; a: string }[]>;
  /** The tournament's sign-up questions (asked for players added by hand too). */
  questions?: { label: string; required: boolean }[];
  /** Fee status per participant id. */
  payment?: Record<string, { paidOnline: boolean; settled: boolean }>;
  /** «سهم» mode: number of tables (1 = off). */
  chanceCount?: number;
}) {
  const { pending, run, router } = useAction();
  const [dq, setDq] = React.useState<ManagedParticipant | null>(null);
  const [name, setName] = React.useState("");
  const extraMembers = teamSize ? teamSize - 1 : 0;
  const [members, setMembers] = React.useState<string[]>(() => Array.from({ length: extraMembers }, () => ""));
  const [qa, setQa] = React.useState<string[]>(() => questions.map(() => ""));
  const [newChances, setNewChances] = React.useState(1);
  const chanceOptions = Array.from({ length: chanceCount }, (_, i) => i + 1);
  const missing = (id: string) => questions.some((q) => q.required && !answers[id]?.some((x) => x.q === q.label && x.a));
  const fa = (n: number) => n.toLocaleString("fa-IR");
  return (
    <div className="space-y-4">
      {editable ? (
        <>
        <form
          className="grid gap-2 rounded-xl border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => addParticipant(tournamentId, { name, members, answers: qa, chances: newChances }), () => {
              setName("");
              setNewChances(1);
              setMembers((m) => m.map(() => ""));
              setQa((q) => q.map(() => ""));
            });
          }}
        >
          <p className="text-sm font-medium">افزودن بازیکن (ثبت‌نام حضوری)</p>
          <Input aria-label={teamSize ? "نام تیم" : "نام شرکت‌کننده"} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={teamSize ? "نام تیم" : "نام بازیکن"} />
          {members.map((m, i) => (
            <Input key={i} aria-label={`هم‌تیمی ${fa(i + 1)}`} placeholder={`هم‌تیمی ${fa(i + 1)}`} value={m} maxLength={60} onChange={(e) => setMembers((x) => x.map((y, j) => (j === i ? e.target.value : y)))} />
          ))}
          {questions.map((q, i) => (
            <Input key={q.label} aria-label={q.label} placeholder={`${q.label}${q.required ? " *" : " (اختیاری)"}`} value={qa[i] ?? ""} maxLength={500} required={q.required} onChange={(e) => setQa((x) => x.map((y, j) => (j === i ? e.target.value : y)))} />
          ))}
          {questions.some((q) => q.required) ? <p className="text-xs text-muted-foreground">موارد ستاره‌دار اجباری‌اند، مثل ثبت‌نام آنلاین.</p> : null}
          {chanceCount > 1 ? (
            <label className="flex items-center gap-2 text-sm">
              تعداد سهم
              <select aria-label="تعداد سهم" value={newChances} onChange={(e) => setNewChances(Number(e.target.value))} className="rounded-lg border bg-surface px-2 py-1.5">
                {chanceOptions.map((n) => <option key={n} value={n}>{fa(n)}</option>)}
              </select>
            </label>
          ) : null}
          <Button type="submit" variant="strong" className="justify-self-start" disabled={!name.trim() || pending}><UserPlus /> افزودن</Button>
        </form>
        <BulkAdd tournamentId={tournamentId} free={max ? Math.max(0, max - participants.length) : null} />
        </>
      ) : (
        <p className="text-xs text-muted-foreground">بعد از شروع تورنومنت، فهرست شرکت‌کنندگان قفل است.{inProgress ? " برای کنار گذاشتن بازیکنی که نمی‌آید، «حذف از مسابقات» را بزنید." : ""}</p>
      )}
      {editable && checkIn ? (
        <p className="rounded-lg bg-info-soft p-2 text-xs text-info">چک‌این فعال است: {fa(participants.filter((p) => p.checkedInAt).length)} از {fa(participants.length)} نفر حضورشان را تأیید کرده‌اند.</p>
      ) : null}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{fa(participants.length)}{max ? ` از ${fa(max)}` : ""} نفر — ترتیب فهرست همان سیدبندی است.</span>
        {editable && participants.length > 1 ? <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => shuffleParticipants(tournamentId))}><Shuffle /> ترتیب تصادفی</Button> : null}
      </div>
      {participants.length === 0 ? (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">هنوز کسی ثبت‌نام نکرده است.</p>
      ) : (
        <ol className="divide-y rounded-xl border">
          {participants.map((p, i) => (
            <li key={p.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
              <span className="w-7 text-muted-foreground">{fa(p.seed)}</span>
              <div className="min-w-40 flex-1">
                <p className="truncate font-medium">{p.name}</p>
                {p.members.length ? <p className="text-xs text-muted-foreground">اعضا: {p.members.join("، ")}</p> : null}
                <Answers answers={answers[p.id]} />
                {missing(p.id) ? <p className="text-xs font-bold text-warning">اطلاعات ناقص — با دکمهٔ ویرایش کامل کنید</p> : null}
              </div>
              <EditParticipantButton participant={p} teamSize={teamSize} questions={questions} answers={answers[p.id]} />
              {chanceCount > 1 ? (
                editable ? (
                  <label className="flex items-center gap-1 text-xs text-muted-foreground">
                    سهم
                    <select
                      aria-label={`تعداد سهم ${p.name}`}
                      value={p.chances ?? 1}
                      disabled={pending}
                      onChange={(e) => run(() => setParticipantChances(p.id, Number(e.target.value)))}
                      className="rounded-lg border bg-surface px-1.5 py-1 text-sm text-foreground"
                    >
                      {chanceOptions.map((n) => <option key={n} value={n}>{fa(n)}</option>)}
                    </select>
                  </label>
                ) : (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">{fa(p.chances ?? 1)} سهم</span>
                )
              ) : null}
              {payment[p.id]?.paidOnline ? (
                <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">پرداخت آنلاین</span>
              ) : (
                <Button
                  variant={payment[p.id]?.settled ? "secondary" : "outline"}
                  size="sm"
                  className={payment[p.id]?.settled ? "text-success" : "text-warning"}
                  disabled={pending}
                  onClick={() => run(() => setParticipantSettled(p.id, !payment[p.id]?.settled))}
                  aria-label={payment[p.id]?.settled ? `برداشتن تسویهٔ ${p.name}` : `ثبت تسویهٔ ${p.name}`}
                >
                  {payment[p.id]?.settled ? <><Check /> تسویه شده</> : "تسویه نشده"}
                </Button>
              )}
              {p.userId ? <span className="text-xs text-success">ثبت‌نام آنلاین</span> : <span className="text-xs text-muted-foreground">دستی</span>}
              {p.finalRank ? <span className="text-xs font-bold">رتبهٔ {fa(p.finalRank)}</span> : null}
              {editable && checkIn ? (
                <Button
                  variant={p.checkedInAt ? "secondary" : "outline"}
                  size="sm"
                  className={p.checkedInAt ? "text-success" : ""}
                  disabled={pending}
                  onClick={() => run(() => setParticipantCheckIn(p.id, !p.checkedInAt))}
                  aria-label={p.checkedInAt ? `برداشتن تأیید حضور ${p.name}` : `تأیید حضور ${p.name}`}
                >
                  {p.checkedInAt ? <><Check /> حاضر</> : "تأیید حضور"}
                </Button>
              ) : null}
              {p.disqualifiedAt ? (
                <>
                  <span className="text-xs font-bold text-destructive">حذف‌شده</span>
                  {inProgress ? <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => reinstateParticipant(p.id))}>برگرداندن</Button> : null}
                </>
              ) : inProgress ? (
                <Button variant="ghost" size="sm" className="text-destructive" disabled={pending} onClick={() => setDq(p)}><UserX /> حذف از مسابقات</Button>
              ) : null}
              {editable ? (
                <span className="flex">
                  <Button variant="ghost" size="icon-sm" aria-label={`بالا بردن ${p.name}`} disabled={pending || i === 0} onClick={() => run(() => moveParticipant(p.id, "up"))}><ArrowUp /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`پایین بردن ${p.name}`} disabled={pending || i === participants.length - 1} onClick={() => run(() => moveParticipant(p.id, "down"))}><ArrowDown /></Button>
                  <Button variant="ghost" size="icon-sm" aria-label={`حذف ${p.name}`} className="text-destructive" disabled={pending} onClick={() => run(() => removeParticipant(p.id))}><X /></Button>
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      <ConfirmDialog
        open={dq !== null}
        onOpenChange={(o) => !o && setDq(null)}
        destructive
        title={dq ? `حذف «${dq.name}» از مسابقات؟` : ""}
        description="همهٔ بازی‌های باقی‌ماندهٔ این بازیکن (از جمله بازی‌هایی که بعداً به آن‌ها می‌رسد) با برد فنی به حریفش داده می‌شود. نتیجه‌های قبلی او می‌مانند."
        confirmLabel="حذف از مسابقات"
        onConfirm={async () => {
          if (!dq) return;
          const res = await disqualifyParticipant(dq.id);
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message);
          setDq(null);
          router.refresh();
        }}
      />
    </div>
  );
}

/** Paste a list of names (one per line) and add them all at once. */
function BulkAdd({ tournamentId, free }: { tournamentId: string; free: number | null }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [text, setText] = React.useState("");
  const [report, setReport] = React.useState<BulkAddResult | null>(null);
  const [pending, startTransition] = React.useTransition();
  const fa = (n: number) => n.toLocaleString("fa-IR");
  const { names, repeated } = React.useMemo(() => parseBulkNames(text), [text]);
  const tooMany = names.length > BULK_MAX_LINES;

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <ListPlus /> افزودن دسته‌جمعی
      </Button>
    );
  }

  const submit = () =>
    startTransition(async () => {
      const res = await addParticipantsBulk(tournamentId, text);
      if (!res.ok) return void toast.error(res.error);
      if (res.data.added) toast.success(res.message);
      else toast.warning(res.message);
      setReport(res.data);
      // Names worth fixing and retrying stay in the box; added ones and duplicates are removed.
      setText([...res.data.invalid, ...res.data.overCapacity].join("\n"));
      router.refresh();
    });

  return (
    <div className="space-y-3 rounded-xl border bg-secondary/40 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold">افزودن دسته‌جمعی</p>
        <Button variant="ghost" size="icon-sm" aria-label="بستن افزودن دسته‌جمعی" onClick={() => { setOpen(false); setReport(null); }}><X /></Button>
      </div>
      <Textarea
        aria-label="فهرست نام بازیکنان"
        value={text}
        onChange={(e) => { setText(e.target.value); setReport(null); }}
        rows={7}
        placeholder={"هر نام در یک خط، مثلاً:\nارش\nامیر\nسینا"}
        disabled={pending}
      />
      <p className="text-xs text-muted-foreground">
        هر نام در یک خط (یا جدا با «،»). شماره یا علامت اول خط مثل «۱.» یا «-» خودکار حذف می‌شود و نام‌های تکراری اضافه نمی‌شوند.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={tooMany ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {fa(names.length)} نام
          {repeated.length ? ` (${fa(repeated.length)} تکراری حذف می‌شود)` : ""}
          {free !== null ? ` — ظرفیت خالی: ${fa(free)}` : ""}
          {tooMany ? ` — حداکثر ${fa(BULK_MAX_LINES)} نام در هر بار` : ""}
        </span>
        <Button variant="strong" size="sm" loading={pending} disabled={names.length === 0 || tooMany || free === 0} onClick={submit}>
          <ListPlus /> افزودن {names.length ? `${fa(names.length)} نفر` : ""}
        </Button>
      </div>
      {report && report.duplicates.length + report.invalid.length + report.overCapacity.length > 0 ? (
        <ul className="space-y-1 rounded-lg border bg-surface p-3 text-xs" aria-live="polite">
          {report.duplicates.length ? <li><span className="font-bold">تکراری (اضافه نشد):</span> {report.duplicates.join("، ")}</li> : null}
          {report.invalid.length ? <li className="text-destructive"><span className="font-bold">نام نامعتبر (۲ تا ۶۰ حرف):</span> {report.invalid.join("، ")}</li> : null}
          {report.overCapacity.length ? <li className="text-destructive"><span className="font-bold">ظرفیت تکمیل شد، اضافه نشد:</span> {report.overCapacity.join("، ")}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

/** Start confirmation; with an online fee it also asks whether to open the paid reserve list. */
function StartDialog({ id, hasFee, reserveEnabled, notCheckedIn, onClose }: { id: string; hasFee: boolean; reserveEnabled: boolean; notCheckedIn: number | null; onClose: () => void }) {
  const { pending, run } = useAction();
  const [reserve, setReserve] = React.useState(reserveEnabled);
  return (
    <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>شروع تورنومنت؟</DialogTitle>
          <DialogDescription className="leading-7">
            ثبت‌نام بسته و جدول بازی‌ها بر اساس ترتیب فعلی شرکت‌کنندگان ساخته می‌شود. فهرست شرکت‌کنندگان بعد از شروع قفل است.
            {notCheckedIn ? ` ${notCheckedIn.toLocaleString("fa-IR")} نفر حضورشان را تأیید نکرده‌اند و حذف می‌شوند.` : ""}
          </DialogDescription>
        </DialogHeader>
        {hasFee ? (
          <label className="flex items-start gap-2 rounded-xl border p-3 text-sm">
            <input type="checkbox" checked={reserve} onChange={(e) => setReserve(e.target.checked)} className="mt-1 size-4 accent-[var(--brand-green-dark)]" />
            <span>
              <span className="font-semibold">لیست رزرو با پرداخت را فعال کنم؟</span>
              <span className="block text-xs leading-6 text-muted-foreground">افراد در طول تورنومنت با پرداخت هزینهٔ ثبت‌نام رزرو می‌شوند تا اگر بازیکنی کنار رفت، جایش را بگیرند. هزینهٔ رزروهای استفاده‌نشده را خودتان برمی‌گردانید.</span>
            </span>
          </label>
        ) : null}
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={pending}>انصراف</Button>
          <Button type="button" loading={pending} onClick={() => run(() => startTournament(id, hasFee ? { reserve } : undefined), onClose)}><Play /> شروع و ساخت جدول</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
