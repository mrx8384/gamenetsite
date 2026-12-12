"use client";

import * as React from "react";
import Image from "next/image";
import { Check, CheckCircle2, ListChecks, Plus, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { usePathname, useRouter } from "next/navigation";
import { getGameRequestAuth, submitGameRequest } from "@/features/game-requests/actions";
import { GAME_REQUEST_CONSOLES, GAME_REQUEST_MAX_GAMES } from "@/features/game-requests/constants";
import { formatNumber } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

/** A game the visitor picked; kept on this device until sent (the server re-reads names/images from the catalog). */
export interface PickedGame {
  id: string;
  name: string;
  imageKey: string;
  platform: "PS4" | "PS5";
}

export interface GameRequestTexts {
  hint: string;
  buttonText: string;
  formTitle: string;
  formIntro: string;
  successText: string;
}

const PICKS_KEY = "catalog-picks";
const CONTACT_KEY = "catalog-request-contact";
const EMPTY: PickedGame[] = [];

// ── Picked games store (localStorage, shared between the PS4 and PS5 pages and tabs) ──
const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cacheValue: PickedGame[] = EMPTY;
let memoryRaw = "[]";

function readRaw(): string {
  try {
    return localStorage.getItem(PICKS_KEY) ?? "[]";
  } catch {
    return memoryRaw;
  }
}
function readPicks(): PickedGame[] {
  const raw = readRaw();
  if (raw === cacheRaw) return cacheValue;
  cacheRaw = raw;
  try {
    const v = JSON.parse(raw) as unknown;
    cacheValue = Array.isArray(v)
      ? v.filter((g): g is PickedGame => !!g && typeof g.id === "string" && typeof g.name === "string" && typeof g.imageKey === "string" && (g.platform === "PS4" || g.platform === "PS5"))
      : EMPTY;
  } catch {
    cacheValue = EMPTY;
  }
  return cacheValue;
}
function writePicks(next: PickedGame[]) {
  memoryRaw = JSON.stringify(next);
  try {
    localStorage.setItem(PICKS_KEY, memoryRaw);
  } catch {}
  listeners.forEach((cb) => cb());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function useGamePicks() {
  const picks = React.useSyncExternalStore(subscribe, readPicks, () => EMPTY);
  const ids = React.useMemo(() => new Set(picks.map((p) => p.id)), [picks]);
  const toggle = React.useCallback((game: PickedGame) => {
    const current = readPicks();
    if (current.some((p) => p.id === game.id)) return writePicks(current.filter((p) => p.id !== game.id));
    if (current.length >= GAME_REQUEST_MAX_GAMES) {
      toast.error(`حداکثر ${formatNumber(GAME_REQUEST_MAX_GAMES)} بازی در هر لیست.`);
      return;
    }
    writePicks([...current, game]);
  }, []);
  const remove = React.useCallback((id: string) => writePicks(readPicks().filter((p) => p.id !== id)), []);
  const clear = React.useCallback(() => writePicks([]), []);
  return { picks, ids, toggle, remove, clear };
}

/** Round «+ / ✓» button on a game cover. */
export function PickToggle({ picked, name, onToggle, className }: { picked: boolean; name: string; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={picked}
      aria-label={picked ? `حذف «${name}» از لیست` : `افزودن «${name}» به لیست`}
      className={cn(
        "flex size-9 cursor-pointer items-center justify-center rounded-full border-2 shadow-md transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
        picked ? "border-brand-black bg-brand-green text-brand-black" : "border-white bg-brand-black/70 text-white backdrop-blur",
        className,
      )}
    >
      {picked ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <Plus className="size-5" strokeWidth={3} aria-hidden />}
    </button>
  );
}

interface Contact {
  firstName: string;
  lastName: string;
  phone: string;
  console: string;
}
const emptyContact: Contact = { firstName: "", lastName: "", phone: "", console: "" };

function loadContact(): Contact {
  try {
    const v = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? "{}") as Partial<Contact>;
    return {
      firstName: typeof v.firstName === "string" ? v.firstName : "",
      lastName: typeof v.lastName === "string" ? v.lastName : "",
      phone: typeof v.phone === "string" ? v.phone : "",
      console: typeof v.console === "string" ? v.console : "",
    };
  } catch {
    return emptyContact;
  }
}

/** Floating bar with the number of picked games + the send form (name, mobile and console are required). */
export function GameRequestBar({ texts, defaultConsole }: { texts: GameRequestTexts; defaultConsole: "PS4" | "PS5" }) {
  const { picks, remove, clear } = useGamePicks();
  const [open, setOpen] = React.useState(false);
  const [contact, setContact] = React.useState<Contact>(emptyContact);
  const [note, setNote] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [pending, startTransition] = React.useTransition();
  const [sentCode, setSentCode] = React.useState<string | null>(null);
  const startedAt = React.useRef(0);
  const honeypot = React.useRef<HTMLInputElement>(null);

  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = React.useState(false);

  /** Sending a list needs a login: anonymous visitors go to the login page and come back here (the picked games stay on the device). */
  async function openForm() {
    setChecking(true);
    const auth = await getGameRequestAuth().catch(() => null);
    setChecking(false);
    if (!auth) return toast.error("خطایی رخ داد. لطفاً دوباره تلاش کنید.");
    if (!auth.loggedIn) {
      toast.info("برای ارسال لیست بازی ابتدا وارد حساب کاربری شوید. بازی‌های انتخاب‌شده می‌مانند.");
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const saved = loadContact();
    setContact({
      firstName: saved.firstName || auth.firstName,
      lastName: saved.lastName || auth.lastName,
      phone: saved.phone || auth.phone,
      console: saved.console || defaultConsole,
    });
    setErrors({});
    setSentCode(null);
    startedAt.current = Date.now();
    setOpen(true);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (contact.firstName.trim().length < 2) local.firstName = "نام را وارد کنید";
    if (contact.lastName.trim().length < 2) local.lastName = "نام خانوادگی را وارد کنید";
    if (!contact.phone.trim()) local.phone = "شمارهٔ موبایل را وارد کنید";
    if (!contact.console) local.console = "نوع کنسول را انتخاب کنید";
    if (picks.length === 0) local.gameIds = "حداقل یک بازی انتخاب کنید";
    setErrors(local);
    if (Object.keys(local).length) return;
    startTransition(async () => {
      const res = await submitGameRequest({ ...contact, note, gameIds: picks.map((p) => p.id), website: honeypot.current?.value ?? "", startedAt: startedAt.current });
      if (!res.ok) {
        if (res.error.includes("وارد حساب")) {
          setOpen(false);
          router.push(`/login?next=${encodeURIComponent(pathname)}`);
        }
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }
      try {
        localStorage.setItem(CONTACT_KEY, JSON.stringify(contact));
      } catch {}
      setSentCode(res.data.code);
      setNote("");
      clear();
    });
  }

  const field = (key: keyof Contact) => ({
    value: contact[key],
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `gr-${key}-error` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setContact({ ...contact, [key]: e.target.value }),
  });
  const err = (key: string) => (errors[key] ? <p id={`gr-${key}-error`} className="text-xs text-destructive">{errors[key]}</p> : null);

  return (
    <>
      {picks.length > 0 ? (
        <div className="fixed start-3 end-20 bottom-4 z-30 mx-auto flex max-w-xl items-center gap-1.5 rounded-2xl border border-brand-green/60 bg-brand-black p-2 ps-3 text-brand-cream shadow-2xl sm:end-24 sm:gap-2 sm:ps-4 print:hidden" role="region" aria-label="لیست بازی‌های انتخاب‌شده">
          <ListChecks className="size-5 shrink-0 text-brand-green" aria-hidden />
          <p className="min-w-0 flex-1 truncate text-sm font-semibold" aria-live="polite">
            {formatNumber(picks.length)} بازی<span className="hidden sm:inline"> انتخاب شده</span>
          </p>
          <button type="button" onClick={clear} aria-label="پاک کردن لیست" title="پاک کردن لیست" className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-brand-cream/70 hover:bg-white/10 hover:text-brand-cream">
            <Trash2 className="size-4" aria-hidden />
          </button>
          <Button type="button" size="sm" className="shrink-0" loading={checking} onClick={openForm}>
            <Send aria-hidden /> {texts.buttonText}
          </Button>
        </div>
      ) : null}

      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
          {sentCode ? (
            <div className="space-y-4 py-4 text-center">
              <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden />
              <DialogTitle className="text-xl">ارسال شد</DialogTitle>
              <DialogDescription className="leading-7">{texts.successText}</DialogDescription>
              <p className="text-sm">
                کد پیگیری: <span className="ltr font-mono text-base font-bold">{sentCode}</span>
              </p>
              <p className="text-xs leading-6 text-muted-foreground">وضعیت لیست را هر زمان در «حساب کاربری ← لیست‌های بازی من» ببینید.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" variant="outline" onClick={() => router.push("/account/game-lists")}>
                  مشاهدهٔ لیست‌های من
                </Button>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  بستن
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <DialogHeader>
                <DialogTitle>{texts.formTitle}</DialogTitle>
                <DialogDescription className="leading-7">{texts.formIntro}</DialogDescription>
              </DialogHeader>

              <div className="space-y-2">
                <p className="text-sm font-semibold">بازی‌های انتخاب‌شده ({formatNumber(picks.length)})</p>
                {picks.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-3 text-center text-sm text-muted-foreground">لیست خالی است؛ از کاتالوگ بازی انتخاب کنید.</p>
                ) : (
                  <ul className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto rounded-lg border bg-secondary/40 p-2 sm:grid-cols-5">
                    {picks.map((g) => (
                      <li key={g.id} className="relative">
                        <span className="relative block aspect-[3/4] overflow-hidden rounded-md border bg-secondary">
                          <Image src={mediaUrl(g.imageKey)} alt="" fill sizes="90px" className="object-cover" />
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-[11px] leading-4">{g.name}</span>
                        <button
                          type="button"
                          onClick={() => remove(g.id)}
                          aria-label={`حذف «${g.name}»`}
                          className="absolute -top-1.5 -end-1.5 flex size-6 cursor-pointer items-center justify-center rounded-full bg-brand-black text-white shadow"
                        >
                          <X className="size-3.5" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {err("gameIds")}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="gr-firstName">نام *</Label>
                  <Input id="gr-firstName" autoComplete="given-name" maxLength={60} required {...field("firstName")} />
                  {err("firstName")}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gr-lastName">نام خانوادگی *</Label>
                  <Input id="gr-lastName" autoComplete="family-name" maxLength={60} required {...field("lastName")} />
                  {err("lastName")}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gr-phone">شمارهٔ موبایل *</Label>
                  <Input id="gr-phone" type="tel" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="09121234567" maxLength={20} required className="text-end" {...field("phone")} />
                  {err("phone")}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gr-console">نوع کنسول *</Label>
                  <NativeSelect id="gr-console" required {...field("console")}>
                    <option value="">انتخاب کنید…</option>
                    {GAME_REQUEST_CONSOLES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </NativeSelect>
                  {err("console")}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gr-note">توضیحات (اختیاری)</Label>
                <Textarea id="gr-note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً ظرفیت حافظهٔ کنسول یا زمان مناسب تماس" />
                {err("note")}
              </div>
              {/* Honeypot: hidden from people, bots fill it. */}
              <input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {picks.length > 0 ? (
                  <button type="button" onClick={clear} className="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground hover:text-destructive">
                    <Trash2 className="size-3.5" aria-hidden /> خالی کردن لیست
                  </button>
                ) : (
                  <span />
                )}
                <Button type="submit" loading={pending} disabled={picks.length === 0}>
                  <Send aria-hidden /> {texts.buttonText}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
