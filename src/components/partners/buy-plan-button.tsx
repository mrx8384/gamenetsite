"use client";

import * as React from "react";
import { CreditCard, TicketPercent, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkDiscountCode, type CodePreview } from "@/features/discounts/actions";
import { buySubscription } from "@/features/subscriptions/purchase-actions";
import { formatToman } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Buy a plan: before the gateway the partner is asked «کد تخفیف دارید؟». The preview is only a hint —
 * the server checks the code again (with a row lock) when the payment is created.
 */
export function BuyPlanButton({ planId, planName, price }: { planId: string; planName: string; price: string }) {
  const [open, setOpen] = React.useState(false);
  const [hasCode, setHasCode] = React.useState<boolean | null>(null);
  const [codeInput, setCodeInput] = React.useState("");
  const [code, setCode] = React.useState<CodePreview | null>(null);
  const [checking, startChecking] = React.useTransition();
  const [paying, startPaying] = React.useTransition();

  const full = BigInt(price);
  const discount = code ? BigInt(code.discount) : BigInt(0);
  const toPay = full - discount;

  function reset() {
    setHasCode(null);
    setCodeInput("");
    setCode(null);
  }

  function applyCode() {
    if (!codeInput.trim()) return void toast.error("کد تخفیف را وارد کنید.");
    startChecking(async () => {
      const res = await checkDiscountCode({ code: codeInput, scope: "SUBSCRIPTION", amount: price });
      if (!res.ok) {
        setCode(null);
        return void toast.error(res.error);
      }
      setCode(res.data);
      toast.success(`کد «${res.data.title}» اعمال شد.`);
    });
  }

  function pay() {
    if (hasCode && codeInput.trim() && !code) return void toast.error("اول کد تخفیف را با «اعمال» بررسی کنید، یا «کد تخفیف ندارم» را بزنید.");
    startPaying(async () => {
      const res = await buySubscription(planId, code?.code ?? "");
      if (!res.ok) return void toast.error(res.error);
      window.location.assign(res.data.redirectTo); // gateway page (may be external)
    });
  }

  return (
    <>
      <Button
        className="mt-4"
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        <CreditCard /> خرید و پرداخت آنلاین
      </Button>
      <Dialog open={open} onOpenChange={(o) => !paying && setOpen(o)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>خرید اشتراک {planName}</DialogTitle>
            <DialogDescription>قبل از رفتن به درگاه پرداخت، اگر کد تخفیف دارید وارد کنید.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-semibold">کد تخفیف دارید؟</legend>
              <div className="grid grid-cols-2 gap-2">
                {([
                  [true, "بله، دارم"],
                  [false, "نه، ندارم"],
                ] as const).map(([v, label]) => (
                  <label
                    key={label}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors",
                      hasCode === v ? "border-brand-green bg-brand-green/10 font-semibold" : "bg-surface hover:bg-secondary",
                    )}
                  >
                    <input
                      type="radio"
                      name={`has-code-${planId}`}
                      checked={hasCode === v}
                      onChange={() => {
                        setHasCode(v);
                        if (!v) {
                          setCode(null);
                          setCodeInput("");
                        }
                      }}
                      className="size-4 accent-[var(--brand-green-dark)]"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            {hasCode ? (
              <div className="space-y-1.5">
                <Label htmlFor={`plan-code-${planId}`}>کد تخفیف</Label>
                {code ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-success/40 bg-success-soft px-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <TicketPercent className="size-4 text-success" aria-hidden />
                      <span className="ltr font-mono font-bold">{code.code}</span>
                      <span className="text-muted-foreground">{code.title !== code.code ? code.title : ""}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCode(null);
                        setCodeInput("");
                      }}
                      aria-label="حذف کد تخفیف"
                      className="cursor-pointer rounded-md p-1 hover:bg-white/60"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      id={`plan-code-${planId}`}
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          applyCode();
                        }
                      }}
                      dir="ltr"
                      autoComplete="off"
                      maxLength={40}
                      placeholder="مثلاً PARTNER20"
                      className="flex-1 uppercase"
                    />
                    <Button type="button" variant="outline" loading={checking} onClick={applyCode}>
                      اعمال
                    </Button>
                  </div>
                )}
              </div>
            ) : null}

            <dl className="space-y-1.5 rounded-xl bg-secondary/50 p-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">قیمت اشتراک</dt>
                <dd>{formatToman(full)}</dd>
              </div>
              {discount > BigInt(0) ? (
                <div className="flex justify-between text-success">
                  <dt>تخفیف</dt>
                  <dd>− {formatToman(discount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t pt-1.5 text-base font-bold">
                <dt>مبلغ قابل پرداخت</dt>
                <dd>{formatToman(toPay)}</dd>
              </div>
            </dl>

            <Button className="w-full" size="lg" loading={paying} disabled={hasCode === null || checking} onClick={pay}>
              <CreditCard /> {hasCode === null ? "اول به سؤال کد تخفیف پاسخ دهید" : "پرداخت و فعال‌سازی"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
