import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { BaleGroupCard } from "@/components/admin/bale/group-card";
import { MyBaleCard } from "@/components/admin/bale/my-bale-card";
import { Alert } from "@/components/ui/alert";
import { LoadingRows } from "@/components/ui/states";
import { baleBotConfigured, botUsername, separateStaffBot } from "@/features/bale/client";
import { getBaleNotifySettings } from "@/features/bale/settings";
import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "ربات بله" };

export default function BalePage() {
  return (
    <>
      <AdminPageHeader title="ربات بله" description="ورود دومرحله‌ای با کدی که ربات بله می‌فرستد، و اعلان لیست بازی‌ها و پشتیبانی در گروه بلهٔ کارکنان." />
      <Suspense fallback={<LoadingRows rows={6} />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  // SUPPORT staff may secure their own login here; the group section is ADMIN-only (and its actions check again).
  const me = await requireRole(["ADMIN", "SUPPORT"], "/admin/bale");
  const configured = baleBotConfigured();
  const [user, bot, group] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: me.id }, select: { baleChatId: true, baleLinkedAt: true, twoFactorBale: true } }),
    configured ? botUsername().then((u) => ({ ok: true as const, username: u })).catch(() => ({ ok: false as const })) : null,
    me.role === "ADMIN" ? getBaleNotifySettings() : null,
  ]);

  return (
    <div className="max-w-3xl space-y-6">
      {!configured ? (
        <Alert variant="warning" title="ربات بله روی سرور تنظیم نشده است">توکن ربات (BALE_BOT_TOKEN) باید در فایل .env سرور باشد و بعد دستور pnpm bale:webhook اجرا شود.</Alert>
      ) : bot && !bot.ok ? (
        <Alert variant="warning" title="ارتباط با ربات بله برقرار نشد">توکن ربات را بررسی کنید یا کمی بعد دوباره صفحه را باز کنید.</Alert>
      ) : bot?.ok ? (
        <p className="text-sm text-muted-foreground">
          ربات کارکنان: <span className="ltr font-semibold text-foreground">@{bot.username}</span>
          {separateStaffBot() ? " (جدا از ربات پرداخت)" : " (همان ربات پرداخت)"}
        </p>
      ) : null}

      <MyBaleCard
        disabled={!configured}
        linked={!!user.baleChatId}
        linkedAt={user.baleLinkedAt ? formatDateTime(user.baleLinkedAt) : null}
        enabled={user.twoFactorBale}
      />

      {group ? (
        <BaleGroupCard
          disabled={!configured}
          groupChatId={group.groupChatId}
          groupTitle={group.groupTitle}
          gameRequests={group.gameRequests}
          support={group.support}
        />
      ) : null}
    </div>
  );
}
