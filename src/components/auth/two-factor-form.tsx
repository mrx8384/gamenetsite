"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cancelPendingLogin, resendLoginCode, verifyLoginCode } from "@/features/bale/actions";
import { toPersianDigits } from "@/lib/format";
import { goAfterAuth } from "@/lib/nav";
import { useCountdown } from "./use-countdown";

/** Second login step for staff: the code sent by the Bale bot. */
export function TwoFactorForm({ name, next, sent, cooldown }: { name: string; next: string; sent: boolean; cooldown: number }) {
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string>();
  const [pending, start] = React.useTransition();
  const [resending, startResend] = React.useTransition();
  const { seconds, start: startCountdown } = useCountdown();
  const id = React.useId();

  React.useEffect(() => startCountdown(cooldown), [cooldown, startCountdown]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    start(async () => {
      const res = await verifyLoginCode({ code, next });
      if (!res.ok) {
        setError(res.error);
        if (res.error.includes("دوباره از اول")) setTimeout(() => router.replace(`/login?next=${encodeURIComponent(next)}`), 1500);
        return;
      }
      toast.success("خوش آمدید!");
      goAfterAuth(router, res.data.redirectTo);
    });
  }

  function resend() {
    startResend(async () => {
      const res = await resendLoginCode();
      if (!res.ok) return void toast.error(res.error);
      toast.success(res.message ?? "کد جدید فرستاده شد.");
      startCountdown(res.data.cooldownSeconds);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <p className="text-sm leading-7 text-muted-foreground">
        {name} عزیز، {sent ? "کد ورود به گفت‌وگوی شما با ربات بلهٔ اتم گیم کلاب فرستاده شد." : "ارسال کد به بله انجام نشد؛ «ارسال دوبارهٔ کد» را بزنید."}
      </p>
      <div className="grid gap-1.5">
        <Label htmlFor={id}>کد ورود</Label>
        <Input
          id={id}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          dir="ltr"
          autoFocus
          aria-invalid={!!error}
          className="h-12 text-center text-xl tracking-[0.5em]"
          placeholder="------"
        />
        {error ? (
          <p role="alert" className="text-xs font-medium text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="lg" loading={pending}>
        ورود
      </Button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={() => void cancelPendingLogin()} className="cursor-pointer text-muted-foreground hover:text-foreground">
          انصراف
        </button>
        {seconds > 0 ? (
          <span className="text-muted-foreground">ارسال دوباره تا {toPersianDigits(seconds)} ثانیه</span>
        ) : (
          <Button type="button" variant="link" size="sm" onClick={resend} disabled={resending}>
            ارسال دوبارهٔ کد
          </Button>
        )}
      </div>
    </form>
  );
}
