"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, ShieldCheck, ShieldOff } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confirmEnable, createMyBaleLink, disableMyTwoFactor, myBaleLinked, sendEnableCode, unlinkMyBale } from "@/features/bale/actions";

/** Polls `check` every 3 s (at most 10 minutes) while `active`; calls `onDone` once it returns true. */
function usePoll(active: boolean, check: () => Promise<boolean>, onDone: () => void) {
  React.useEffect(() => {
    if (!active) return;
    const started = Date.now();
    let stop = false;
    const t = setInterval(async () => {
      if (stop) return;
      if (Date.now() - started > 10 * 60_000) return clearInterval(t);
      if (await check().catch(() => false)) {
        stop = true;
        clearInterval(t);
        onDone();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [active, check, onDone]);
}

export function MyBaleCard({ disabled, linked, linkedAt, enabled }: { disabled: boolean; linked: boolean; linkedAt: string | null; enabled: boolean }) {
  const router = useRouter();
  const [link, setLink] = React.useState<string | null>(null);
  const [codeSent, setCodeSent] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [busy, start] = React.useTransition();
  const [confirm, setConfirm] = React.useState<"disable" | "unlink" | null>(null);

  const onLinked = React.useCallback(() => {
    setLink(null);
    toast.success("حساب بله وصل شد.");
    router.refresh();
  }, [router]);
  usePoll(!!link && !linked, myBaleLinked, onLinked);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      if (res.message) toast.success(res.message);
      after?.();
      router.refresh();
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          ورود دومرحله‌ای (حساب خودم)
          {enabled ? (
            <Badge variant="success">
              <ShieldCheck className="size-3.5" aria-hidden /> روشن
            </Badge>
          ) : (
            <Badge variant="outline">خاموش</Badge>
          )}
        </CardTitle>
        <CardDescription>
          وقتی روشن باشد، بعد از رمز عبور (یا کد یا گوگل) یک کد ۶ رقمی در بله برایتان می‌آید و بدون آن کسی نمی‌تواند با حساب شما وارد پنل شود.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {!linked ? (
          <ol className="list-decimal space-y-3 ps-5 leading-7">
            <li>
              <Button
                disabled={disabled}
                loading={busy && !link}
                onClick={() =>
                  start(async () => {
                    const res = await createMyBaleLink();
                    if (!res.ok) return void toast.error(res.error);
                    setLink(res.data.url);
                    window.open(res.data.url, "_blank", "noopener");
                  })
                }
              >
                اتصال حساب بله
              </Button>
            </li>
            <li>در بله روی «شروع» (Start) بزنید. این صفحه خودش متوجه اتصال می‌شود.</li>
            {link ? (
              <li className="list-none rounded-xl border border-dashed p-3">
                اگر بله باز نشد، این لینک را در گوشی‌ای که بله دارد باز کنید (تا ۱۰ دقیقه معتبر است):
                <a href={link} target="_blank" rel="noopener noreferrer" className="ltr mt-1 flex items-center gap-1 break-all font-mono text-xs text-link hover:underline">
                  {link} <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                </a>
                <p className="mt-2 text-xs text-muted-foreground">در انتظار اتصال…</p>
              </li>
            ) : null}
          </ol>
        ) : (
          <>
            <p className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-success" aria-hidden /> حساب بله وصل است{linkedAt ? ` (از ${linkedAt})` : ""}.
            </p>

            {!enabled ? (
              <div className="space-y-3 rounded-xl border p-4">
                <p className="font-semibold">روشن کردن ورود دومرحله‌ای</p>
                <p className="text-muted-foreground">برای اطمینان از رسیدن پیام‌ها، یک کد آزمایشی به بله فرستاده می‌شود؛ آن را این‌جا وارد کنید.</p>
                {!codeSent ? (
                  <Button disabled={disabled} loading={busy} onClick={() => run(sendEnableCode, () => setCodeSent(true))}>
                    ارسال کد آزمایشی به بله
                  </Button>
                ) : (
                  <form
                    className="flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(() => confirmEnable(code), () => {
                        setCodeSent(false);
                        setCode("");
                      });
                    }}
                  >
                    <div className="grid gap-1.5">
                      <Label htmlFor="enable-code">کد ۶ رقمی</Label>
                      <Input id="enable-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className="w-40 text-center tracking-[0.3em]" />
                    </div>
                    <Button type="submit" loading={busy}>
                      تأیید و روشن کردن
                    </Button>
                    <Button type="button" variant="link" size="sm" disabled={busy} onClick={() => run(sendEnableCode)}>
                      ارسال دوباره
                    </Button>
                  </form>
                )}
              </div>
            ) : (
              <p className="rounded-xl bg-success-soft p-3 leading-7">
                از این به بعد هر بار که وارد سایت می‌شوید، کد ورود در بله برایتان می‌آید. اگر به بله دسترسی ندارید، مدیر سرور می‌تواند با دستور <span className="ltr font-mono">pnpm admin:2fa-off</span> آن را خاموش کند.
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t pt-4">
              {enabled ? (
                <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm("disable")}>
                  <ShieldOff /> خاموش کردن ورود دومرحله‌ای
                </Button>
              ) : null}
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirm("unlink")}>
                جدا کردن حساب بله
              </Button>
            </div>
          </>
        )}
      </CardContent>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === "disable" ? "ورود دومرحله‌ای خاموش شود؟" : "حساب بله جدا شود؟"}
        description={confirm === "disable" ? "بعد از این، فقط با رمز عبور (یا کد) وارد پنل می‌شوید." : "ورود دومرحله‌ای هم خاموش می‌شود. برای استفادهٔ دوباره باید از نو وصل کنید."}
        confirmLabel={confirm === "disable" ? "خاموش شود" : "جدا شود"}
        destructive
        onConfirm={async () => {
          const res = confirm === "disable" ? await disableMyTwoFactor() : await unlinkMyBale();
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message ?? "انجام شد.");
          router.refresh();
        }}
      />
    </Card>
  );
}
