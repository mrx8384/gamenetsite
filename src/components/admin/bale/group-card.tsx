"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Copy, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createGroupLinkCode, disconnectGroup, groupLinked, sendGroupTest, setGroupEvents, setGroupManually } from "@/features/bale/actions";

export function BaleGroupCard(props: { disabled: boolean; groupChatId: string | null; groupTitle: string | null; gameRequests: boolean; support: boolean }) {
  const router = useRouter();
  const [busy, start] = React.useTransition();
  const [command, setCommand] = React.useState<string | null>(null);
  const [manual, setManual] = React.useState("");
  const [showManual, setShowManual] = React.useState(false);
  const [events, setEvents] = React.useState({ gameRequests: props.gameRequests, support: props.support });
  const [confirmOff, setConfirmOff] = React.useState(false);

  // While the admin sends the command in the group, watch for the link.
  React.useEffect(() => {
    if (!command || props.groupChatId) return;
    const started = Date.now();
    const t = setInterval(async () => {
      if (Date.now() - started > 10 * 60_000) return clearInterval(t);
      if (await groupLinked().catch(() => null)) {
        clearInterval(t);
        setCommand(null);
        toast.success("گروه وصل شد.");
        router.refresh();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [command, props.groupChatId, router]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(res.error);
      if (res.message) toast.success(res.message);
      after?.();
      router.refresh();
    });

  function toggle(key: "gameRequests" | "support", value: boolean) {
    const next = { ...events, [key]: value };
    setEvents(next);
    run(() => setGroupEvents(next));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">گروه اعلان‌های کارکنان</CardTitle>
        <CardDescription>هر لیست بازی جدید و هر پیام تازهٔ مشتری در پشتیبانی آنلاین، در این گروه بله اعلام می‌شود (پیام‌های پشتیبانی هر گفت‌وگو حداکثر هر ۱۵ دقیقه یک بار).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {props.groupChatId ? (
          <>
            <p className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="size-4 text-success" aria-hidden /> وصل به گروه
              <b>{props.groupTitle ?? "بدون نام"}</b>
              <span className="ltr font-mono text-xs text-muted-foreground">{props.groupChatId}</span>
            </p>
            <fieldset className="space-y-2 rounded-xl border p-4" disabled={busy}>
              <legend className="px-1 font-semibold">چه چیزهایی در گروه بیاید؟</legend>
              {([
                ["gameRequests", "لیست بازی‌های جدید (از کاتالوگ)"],
                ["support", "پیام‌های جدید پشتیبانی آنلاین"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={events[key]} onChange={(e) => toggle(key, e.target.checked)} className="size-4 accent-[var(--brand-green-dark)]" />
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" loading={busy} disabled={props.disabled} onClick={() => run(sendGroupTest)}>
                <Send /> ارسال پیام آزمایشی
              </Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirmOff(true)}>
                جدا کردن گروه
              </Button>
            </div>
          </>
        ) : (
          <ol className="list-decimal space-y-3 ps-5 leading-7">
            <li>در بله یک گروه برای کارکنان بسازید (یا گروه فعلی را باز کنید) و ربات سایت را عضو گروه کنید.</li>
            <li>
              <Button
                size="sm"
                disabled={props.disabled}
                loading={busy && !command}
                onClick={() =>
                  start(async () => {
                    const res = await createGroupLinkCode();
                    if (!res.ok) return void toast.error(res.error);
                    setCommand(res.data.command);
                  })
                }
              >
                گرفتن کد اتصال گروه
              </Button>
            </li>
            {command ? (
              <li className="list-none space-y-2 rounded-xl border border-dashed p-3">
                <p>این پیام را <b>داخل همان گروه</b> بفرستید (تا ۱۰ دقیقه معتبر است):</p>
                <div className="flex items-center gap-2">
                  <code className="ltr rounded-lg bg-secondary px-3 py-2 font-mono text-base font-bold">{command}</code>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigator.clipboard.writeText(command).then(() => toast.success("کپی شد."), () => toast.error("کپی نشد؛ دستی بنویسید."))}
                  >
                    <Copy /> کپی
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">در انتظار پیام در گروه… وقتی ربات جواب «✅ وصل شد» داد، این صفحه خودش به‌روز می‌شود.</p>
              </li>
            ) : null}
            <li className="list-none">
              <button type="button" className="cursor-pointer text-xs text-link hover:underline" onClick={() => setShowManual((v) => !v)}>
                ربات جواب نمی‌دهد؟ شناسهٔ گروه را دستی وارد کنید
              </button>
              {showManual ? (
                <form
                  className="mt-2 flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(() => setGroupManually(manual), () => setManual(""));
                  }}
                >
                  <div className="grid gap-1.5">
                    <Label htmlFor="group-id">شناسهٔ عددی گروه</Label>
                    <Input id="group-id" value={manual} onChange={(e) => setManual(e.target.value)} dir="ltr" placeholder="-1001234567890" className="w-56" />
                  </div>
                  <Button type="submit" variant="outline" loading={busy} disabled={props.disabled}>
                    ذخیره و آزمایش
                  </Button>
                </form>
              ) : null}
            </li>
          </ol>
        )}
      </CardContent>
      <ConfirmDialog
        open={confirmOff}
        onOpenChange={setConfirmOff}
        title="گروه جدا شود؟"
        description="دیگر اعلانی به این گروه فرستاده نمی‌شود."
        confirmLabel="جدا شود"
        destructive
        onConfirm={async () => {
          const res = await disconnectGroup();
          if (!res.ok) return void toast.error(res.error);
          toast.success(res.message ?? "انجام شد.");
          router.refresh();
        }}
      />
    </Card>
  );
}
