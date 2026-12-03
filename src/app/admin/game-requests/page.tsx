import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageOff, ListChecks, Phone, Search, UserRound } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { AdminPageHeader } from "@/components/admin/page-header";
import { GameRequestActions } from "@/components/admin/game-requests/request-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState, LoadingRows } from "@/components/ui/states";
import { consoleLabel, GAME_REQUEST_STATUS_LABELS, GAME_REQUEST_STATUSES, type GameRequestStatusKey } from "@/features/game-requests/constants";
import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { formatDateTime, formatNumber, toEnglishDigits } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "لیست بازی‌ها" };
const PAGE_SIZE = 20;
const STATUS_BADGE: Record<GameRequestStatusKey, "warning" | "info" | "success"> = { NEW: "warning", IN_PROGRESS: "info", DONE: "success" };

type SP = { status?: string; q?: string; page?: string };

export default function GameRequestsPage({ searchParams }: PageProps<"/admin/game-requests">) {
  return (
    <>
      <AdminPageHeader title="لیست بازی‌ها" description="بازی‌هایی که مشتری‌ها در کاتالوگ انتخاب کرده‌اند و برای پشتیبان فرستاده‌اند." />
      <Suspense fallback={<LoadingRows rows={6} />}>
        <Requests searchParams={searchParams as Promise<SP>} />
      </Suspense>
    </>
  );
}

function hrefWith(sp: { status: string; q: string }, page = 1) {
  const p = new URLSearchParams();
  if (sp.status) p.set("status", sp.status);
  if (sp.q) p.set("q", sp.q);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `/admin/game-requests?${s}` : "/admin/game-requests";
}

async function Requests({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await requireRole(["ADMIN", "SUPPORT"], "/admin/game-requests");
  const sp = await searchParams;
  const status = (GAME_REQUEST_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as GameRequestStatusKey) : sp.status === "all" ? "all" : "open";
  const q = toEnglishDigits(String(sp.q ?? "")).trim().slice(0, 60);
  const page = Math.min(500, Math.max(1, Number.parseInt(String(sp.page ?? "1"), 10) || 1));

  const where: Prisma.GameRequestWhereInput = {
    ...(status === "open" ? { status: { in: ["NEW", "IN_PROGRESS"] } } : status === "all" ? {} : { status }),
    ...(q
      ? {
          OR: [
            { code: { contains: q, mode: "insensitive" } },
            { phone: { contains: q.replace(/^\+98/, "0") } },
            { firstName: { contains: q, mode: "insensitive" } },
            { lastName: { contains: q, mode: "insensitive" } },
            { items: { some: { name: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
  const [total, rows, counts] = await Promise.all([
    db.gameRequest.count({ where }),
    db.gameRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        items: { orderBy: { position: "asc" }, select: { id: true, name: true, platform: true, image: { select: { storageKey: true } } } },
        user: { select: { id: true } },
        handledBy: { select: { name: true } },
      },
    }),
    db.gameRequest.groupBy({ by: ["status"], _count: true }),
  ]);
  const countOf = (s: GameRequestStatusKey) => counts.find((c) => c.status === s)?._count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const tabs: [string, string, number | null][] = [
    ["open", "باز", countOf("NEW") + countOf("IN_PROGRESS")],
    ["NEW", GAME_REQUEST_STATUS_LABELS.NEW, countOf("NEW")],
    ["IN_PROGRESS", GAME_REQUEST_STATUS_LABELS.IN_PROGRESS, countOf("IN_PROGRESS")],
    ["DONE", GAME_REQUEST_STATUS_LABELS.DONE, null],
    ["all", "همه", null],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-2" aria-label="فیلتر وضعیت">
          {tabs.map(([key, label, n]) => (
            <Link
              key={key}
              href={hrefWith({ status: key === "open" ? "" : key, q })}
              aria-current={status === key ? "page" : undefined}
              className={cn("rounded-full border px-4 py-1.5 text-sm", status === key ? "border-brand-green bg-brand-green/10 font-semibold" : "bg-surface hover:bg-secondary")}
            >
              {label}
              {n ? ` (${formatNumber(n)})` : ""}
            </Link>
          ))}
        </nav>
        <form action="/admin/game-requests" className="flex gap-2" role="search">
          {status !== "open" ? <input type="hidden" name="status" value={status} /> : null}
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input name="q" defaultValue={q} placeholder="نام، موبایل، کد یا نام بازی" aria-label="جست‌وجو" className="w-64 ps-9" />
          </div>
          <Button type="submit" variant="outline">جست‌وجو</Button>
        </form>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={ListChecks} title={q ? "چیزی پیدا نشد" : "لیستی در این بخش نیست"} description={q ? "عبارت دیگری را جست‌وجو کنید." : "وقتی مشتری از کاتالوگ بازی‌ها لیست بفرستد، اینجا دیده می‌شود."} />
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => {
            const copyText = [`${r.firstName} ${r.lastName} — ${r.phone} — ${consoleLabel(r.console)} — ${r.code}`, ...r.items.map((it, i) => `${i + 1}. ${it.name} (${it.platform})`)].join("\n");
            return (
              <li key={r.id}>
                <Card className={cn("space-y-4 p-4 sm:p-5", r.status === "NEW" && "border-brand-green/70 shadow-md")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
                        {r.firstName} {r.lastName}
                        <Badge variant={STATUS_BADGE[r.status]}>{GAME_REQUEST_STATUS_LABELS[r.status]}</Badge>
                        <Badge variant="strong" className="ltr">{consoleLabel(r.console)}</Badge>
                      </p>
                      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 font-semibold text-link hover:underline">
                          <Phone className="size-4" aria-hidden /> <span className="ltr">{r.phone}</span>
                        </a>
                        <span>
                          کد: <span className="ltr font-mono">{r.code}</span>
                        </span>
                        <span>{formatDateTime(r.createdAt)}</span>
                        {r.user && me.role === "ADMIN" ? (
                          <Link href={`/admin/users?q=${encodeURIComponent(r.phone)}`} className="inline-flex items-center gap-1 text-link hover:underline">
                            <UserRound className="size-4" aria-hidden /> کاربر سایت
                          </Link>
                        ) : null}
                        {r.handledBy && r.status !== "NEW" ? <span>رسیدگی: {r.handledBy.name ?? "—"}</span> : null}
                      </p>
                      {r.note ? <p className="rounded-lg bg-secondary/60 px-3 py-2 text-sm leading-7">توضیح مشتری: {r.note}</p> : null}
                    </div>
                    <p className="text-sm font-semibold">{formatNumber(r.items.length)} بازی</p>
                  </div>

                  <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
                    {r.items.map((it) => (
                      <li key={it.id}>
                        <span className="relative block aspect-[3/4] overflow-hidden rounded-lg border bg-secondary">
                          {it.image ? (
                            <Image src={mediaUrl(it.image.storageKey)} alt={it.name} fill sizes="(min-width:1024px) 10vw, (min-width:640px) 18vw, 30vw" className="object-cover" />
                          ) : (
                            <ImageOff className="absolute inset-0 m-auto size-6 text-muted-foreground" aria-hidden />
                          )}
                          <span className="ltr absolute bottom-1 start-1 rounded bg-brand-black/75 px-1.5 text-[10px] font-bold text-white">{it.platform}</span>
                        </span>
                        <span className="mt-1 line-clamp-2 block text-xs font-medium leading-5">{it.name}</span>
                      </li>
                    ))}
                  </ul>

                  <GameRequestActions id={r.id} status={r.status} staffNote={r.staffNote ?? ""} canDelete={me.role === "ADMIN"} copyText={copyText} />
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 ? (
        <nav aria-label="صفحه‌بندی" className="flex items-center justify-center gap-2 pt-2">
          {page > 1 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={hrefWith({ status: status === "open" ? "" : status, q }, page - 1)}>قبلی</Link>
            </Button>
          ) : null}
          <span className="px-3 text-sm text-muted-foreground">
            صفحهٔ {formatNumber(page)} از {formatNumber(pages)}
          </span>
          {page < pages ? (
            <Button asChild variant="outline" size="sm">
              <Link href={hrefWith({ status: status === "open" ? "" : status, q }, page + 1)}>بعدی</Link>
            </Button>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
