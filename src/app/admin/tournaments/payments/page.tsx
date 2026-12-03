import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Ticket } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { EntriesTable, entrySelect } from "@/components/tournaments/manage/entries";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, LoadingRows } from "@/components/ui/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { STATUS_BADGE, STATUS_LABELS } from "@/features/tournaments/constants";
import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { formatDate, formatNumber, formatToman } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "پرداخت‌های تورنومنت" };

export default function TournamentPaymentsPage({ searchParams }: PageProps<"/admin/tournaments/payments">) {
  return (
    <>
      <Link href="/admin/tournaments" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronRight className="size-4" /> تورنومنت‌ها</Link>
      <AdminPageHeader title="پرداخت‌های تورنومنت" description="هزینه‌های ثبت‌نام آنلاین همهٔ تورنومنت‌ها (اتم و همکاران). مبلغ‌ها به حساب درگاه سایت واریز می‌شوند؛ سهم همکاران را از جدول «جمع برای هر برگزارکننده» تسویه کنید." />
      <Suspense fallback={<LoadingRows rows={6} />}>
        <Content searchParams={searchParams as Promise<{ organizer?: string }>} />
      </Suspense>
    </>
  );
}

const organizerSelect = { organizer: { select: { id: true, name: true, role: true, partnerProfile: { select: { businessName: true } } } } } as const;
type Org = { id: string; name: string; role: string; partnerProfile: { businessName: string } | null } | null | undefined;
/** Partner tournaments are settled per partner; everything else (admins, deleted organizers) is Atom's. */
const orgKey = (o: Org) => (o && o.role === "PARTNER" ? o.id : "atom");
const orgName = (o: Org) => (o && o.role === "PARTNER" ? (o.partnerProfile?.businessName ?? o.name) : "اتم گیم کلاب");

async function Content({ searchParams }: { searchParams: Promise<{ organizer?: string }> }) {
  await requireRole(["ADMIN"], "/admin/tournaments/payments");
  const selected = typeof (await searchParams).organizer === "string" ? (await searchParams).organizer! : null;

  const [entries, paid] = await Promise.all([
    db.tournamentEntry.findMany({
      where: { status: { in: ["PAID", "REFUND_NEEDED", "REFUNDED"] } },
      orderBy: [{ paidAt: "desc" }],
      take: 300,
      select: { ...entrySelect, tournament: { select: organizerSelect } },
    }),
    // Totals use every real paid entry (not only the latest 300 shown below).
    db.tournamentEntry.findMany({
      where: { status: "PAID", isTest: false },
      orderBy: [{ paidAt: "desc" }],
      select: { ...entrySelect, tournamentId: true, tournament: { select: { id: true, name: true, startsAt: true, completedAt: true, status: true, ...organizerSelect } } },
    }),
  ]);
  if (entries.length === 0) return <EmptyState icon={Ticket} title="هنوز پرداختی نیست" description="وقتی برای تورنومنتی «هزینهٔ ثبت‌نام آنلاین» بگذارید و بازیکنان پرداخت کنند، این‌جا دیده می‌شود." />;

  const refunds = entries.filter((e) => e.status === "REFUND_NEEDED");
  const byOrganizer = new Map<string, { key: string; name: string; count: number; total: bigint; tournaments: Set<string> }>();
  for (const e of paid) {
    const o = e.tournament?.organizer;
    const key = orgKey(o);
    const row = byOrganizer.get(key) ?? { key, name: orgName(o), count: 0, total: BigInt(0), tournaments: new Set<string>() };
    row.count += 1;
    row.total += e.amount;
    row.tournaments.add(e.tournamentId ?? `deleted:${e.tournamentName}`);
    byOrganizer.set(key, row);
  }
  const current = selected ? byOrganizer.get(selected) : undefined;

  // One block per tournament of the chosen organizer: date, status, its payments and subtotal.
  const groups = new Map<string, { id: string | null; name: string; date: Date | null; status: keyof typeof STATUS_LABELS | null; entries: typeof paid; total: bigint }>();
  if (current) {
    for (const e of paid) {
      if (orgKey(e.tournament?.organizer) !== current.key) continue;
      const k = e.tournamentId ?? `deleted:${e.tournamentName}`;
      const g = groups.get(k) ?? { id: e.tournament?.id ?? null, name: e.tournament?.name ?? e.tournamentName, date: e.tournament?.startsAt ?? e.tournament?.completedAt ?? null, status: e.tournament?.status ?? null, entries: [], total: BigInt(0) };
      g.entries.push(e);
      g.total += e.amount;
      if (!g.date && e.paidAt) g.date = e.paidAt;
      groups.set(k, g);
    }
  }
  const tournamentsOfOrg = [...groups.values()].sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));

  return (
    <div className="space-y-6">
      {refunds.length ? (
        <Card className="border-destructive/40">
          <CardHeader><CardTitle className="text-base">نیاز به بازپرداخت ({formatNumber(refunds.length)})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">این بازیکنان پول داده‌اند ولی در تورنومنت نیستند (ظرفیت پر شد، تورنومنت لغو/حذف شد یا برگزارکننده حذفشان کرد). مبلغ را برگردانید و «بازپرداخت شد» را بزنید.</p>
            <EntriesTable entries={refunds} isAdmin showTournament />
          </CardContent>
        </Card>
      ) : null}

      {byOrganizer.size ? (
        <Card id="organizers">
          <CardHeader><CardTitle className="text-base">جمع برای هر برگزارکننده</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>برگزارکننده</TableHead>
                  <TableHead>تورنومنت‌ها</TableHead>
                  <TableHead>تعداد پرداخت</TableHead>
                  <TableHead>جمع</TableHead>
                  <TableHead><span className="sr-only">جزئیات</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...byOrganizer.values()].map((r) => {
                  const active = current?.key === r.key;
                  const href = active ? "/admin/tournaments/payments#organizers" : `/admin/tournaments/payments?organizer=${encodeURIComponent(r.key)}#organizer-detail`;
                  return (
                    <TableRow key={r.key} className={cn(active && "bg-brand-green/10")}>
                      <TableCell className="font-medium"><Link href={href} className="text-link hover:underline">{r.name}</Link></TableCell>
                      <TableCell>{formatNumber(r.tournaments.size)}</TableCell>
                      <TableCell>{formatNumber(r.count)}</TableCell>
                      <TableCell className="whitespace-nowrap font-semibold">{formatToman(r.total)}</TableCell>
                      <TableCell>
                        <Link href={href} className="inline-flex items-center gap-1 whitespace-nowrap text-sm text-link hover:underline">
                          {active ? "بستن جزئیات" : <>ریز پرداخت‌ها <ChevronLeft className="size-4" aria-hidden /></>}
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <p className="mt-2 text-xs text-muted-foreground">بدون پرداخت‌های آزمایشی و بازگردانده‌شده. برای دیدن ریز پرداخت‌ها به تفکیک تورنومنت، روی نام برگزارکننده بزنید.</p>
          </CardContent>
        </Card>
      ) : null}

      {current ? (
        <Card id="organizer-detail" className="border-brand-green/50">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
              <span>ریز پرداخت‌های «{current.name}»</span>
              <span className="text-sm font-normal text-muted-foreground">
                {formatNumber(current.tournaments.size)} تورنومنت · {formatNumber(current.count)} پرداخت · جمع <b className="text-foreground">{formatToman(current.total)}</b>
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {tournamentsOfOrg.map((g) => (
              <section key={g.id ?? g.name} className="rounded-xl border">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-secondary/40 px-4 py-3">
                  <div className="space-y-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      {g.id ? <Link href={`/admin/tournaments/${g.id}`} className="text-link hover:underline">{g.name}</Link> : g.name}
                      {g.status ? <Badge variant={STATUS_BADGE[g.status]}>{STATUS_LABELS[g.status]}</Badge> : <Badge variant="outline">حذف‌شده</Badge>}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarDays className="size-3.5" aria-hidden /> {g.date ? formatDate(g.date) : "بدون تاریخ"}
                    </p>
                  </div>
                  <p className="text-sm">
                    {formatNumber(g.entries.length)} پرداخت · جمع <b>{formatToman(g.total)}</b>
                  </p>
                </header>
                <div className="px-2 pb-2">
                  <EntriesTable entries={g.entries} isAdmin={false} />
                </div>
              </section>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader><CardTitle className="text-base">همهٔ پرداخت‌ها</CardTitle></CardHeader>
        <CardContent><EntriesTable entries={entries} isAdmin={false} showTournament /></CardContent>
      </Card>
    </div>
  );
}
