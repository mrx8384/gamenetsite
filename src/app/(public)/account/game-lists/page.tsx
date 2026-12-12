import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, ListChecks } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingRows } from "@/components/ui/states";
import { consoleLabel, GAME_REQUEST_CUSTOMER_STATUS_HINTS, GAME_REQUEST_CUSTOMER_STATUS_LABELS, type GameRequestStatusKey } from "@/features/game-requests/constants";
import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { formatDateTime, formatNumber } from "@/lib/format";
import { mediaUrl } from "@/lib/media";

export const metadata: Metadata = { title: "لیست‌های بازی من", robots: { index: false } };

const BADGE: Record<GameRequestStatusKey, "warning" | "info" | "success"> = { NEW: "warning", IN_PROGRESS: "info", DONE: "success" };

export default function MyGameListsPage() {
  return (
    <>
      <h1 className="text-2xl font-black">لیست‌های بازی من</h1>
      <Suspense fallback={<LoadingRows rows={3} />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  const user = await requireUser("/account/game-lists");
  const rows = await db.gameRequest.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      code: true,
      status: true,
      console: true,
      createdAt: true,
      items: { orderBy: { position: "asc" }, select: { id: true, name: true, platform: true, image: { select: { storageKey: true } } } },
    },
  });
  // Staff-only data (internal note, the per-game «ریخته شد» marks) is deliberately not selected here.
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={ListChecks}
        title="هنوز لیست بازی نفرستاده‌اید"
        description="در کاتالوگ بازی‌ها روی + بزنید و لیست را برای پشتیبان بفرستید؛ وضعیت آن همین‌جا دیده می‌شود."
        action={<Button asChild><Link href="/game-catalog/ps5">کاتالوگ بازی‌ها</Link></Button>}
      />
    );
  }
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.id} className="space-y-3 rounded-xl border bg-surface p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex flex-wrap items-center gap-2 font-bold">
              لیست <span className="ltr font-mono" dir="ltr">{r.code}</span>
              <Badge variant="strong" className="ltr">{consoleLabel(r.console)}</Badge>
            </p>
            <Badge variant={BADGE[r.status]}>{GAME_REQUEST_CUSTOMER_STATUS_LABELS[r.status]}</Badge>
          </div>
          <p className="text-muted-foreground">
            {formatDateTime(r.createdAt)} · {formatNumber(r.items.length)} بازی
          </p>
          <p className="text-xs leading-6 text-muted-foreground">{GAME_REQUEST_CUSTOMER_STATUS_HINTS[r.status]}</p>
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
            {r.items.map((it) => (
              <li key={it.id} className="space-y-1">
                <span className="relative block aspect-[3/4] overflow-hidden rounded-lg border bg-secondary">
                  {it.image ? (
                    <Image src={mediaUrl(it.image.storageKey)} alt="" fill sizes="(min-width:1024px) 10vw, (min-width:640px) 14vw, 22vw" className="object-cover" />
                  ) : (
                    <ImageOff className="absolute inset-0 m-auto size-5 text-muted-foreground" aria-hidden />
                  )}
                </span>
                <span className="line-clamp-2 block text-[11px] font-medium leading-4">{it.name}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
