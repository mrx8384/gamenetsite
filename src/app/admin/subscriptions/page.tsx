import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown, Pencil, Plus, Repeat } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { DeleteButton } from "@/components/admin/store/delete-button";
import { PlanDialog } from "@/components/admin/subscriptions/plan-dialog";
import { Alert } from "@/components/ui/alert";
import { getPaymentProvider } from "@/features/payments";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, LoadingRows } from "@/components/ui/states";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deletePlan } from "@/features/subscriptions/admin-actions";
import { ENTITLEMENTS, SUBSCRIPTION_PHASE_LABELS, type EntitlementKey } from "@/features/subscriptions/constants";
import { summarizeSubscriptions } from "@/features/subscriptions/sales-summary";
import { requireRole } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { formatDate, formatNumber, formatToman } from "@/lib/format";

export const metadata: Metadata = { title: "اشتراک‌ها" };

export default function SubscriptionsPage() {
  return (
    <>
      <AdminPageHeader
        title="اشتراک‌ها"
        description="تعریف اشتراک‌های همکاران و امکاناتی که هر اشتراک فعال می‌کند."
        actions={<PlanDialog trigger={<Button><Plus /> اشتراک جدید</Button>} />}
      />
      <Suspense fallback={<LoadingRows rows={5} />}>
        <SubscriptionsContent />
      </Suspense>
    </>
  );
}

async function SubscriptionsContent() {
  await requireRole(["ADMIN"], "/admin/subscriptions");
  const provider = await getPaymentProvider();
  const [plans, subs] = await Promise.all([
    db.subscriptionPlan.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: { _count: { select: { subscriptions: true } } } }),
    db.partnerSubscription.findMany({
      orderBy: { createdAt: "desc" },
      take: 1000,
      include: { plan: { select: { name: true } }, partner: { select: { id: true, businessName: true } }, payment: { select: { status: true, amount: true, createdAt: true } } },
    }),
  ]);
  const summary = summarizeSubscriptions(subs);
  return (
    <div className="space-y-6">
      <Alert variant={provider ? "info" : "warning"}>
        {provider
          ? `اشتراکی که «قابل خرید آنلاین» باشد را همکاران تأییدشده از پنل همکار با ${provider!.label} می‌خرند و خودکار فعال می‌شود. اشتراک رایگان را از صفحهٔ همان همکار با «اعطای اشتراک رایگان» بدهید.`
          : "درگاه پرداخت روی سرور تنظیم نشده است؛ تا آن موقع اشتراک‌ها با «به‌زودی» نمایش داده می‌شوند. اشتراک رایگان را از صفحهٔ همکار اعطا کنید."}
      </Alert>
      {plans.length === 0 ? (
        <EmptyState icon={Repeat} title="هنوز اشتراکی تعریف نشده" description="اشتراک‌ها را از همین حالا تعریف کنید؛ خرید بعداً فعال می‌شود." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>نام</TableHead>
              <TableHead>قیمت</TableHead>
              <TableHead>مدت</TableHead>
              <TableHead>امکانات</TableHead>
              <TableHead>نمایش</TableHead>
              <TableHead>خرید</TableHead>
              <TableHead className="w-24"><span className="sr-only">عملیات</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <p className="font-medium">{p.name}</p>
                  <p className="ltr text-start text-xs text-muted-foreground">{p.code}</p>
                </TableCell>
                <TableCell className="whitespace-nowrap">{p.price === BigInt(0) ? "رایگان" : formatToman(p.price)}</TableCell>
                <TableCell>{formatNumber(p.durationDays)} روز</TableCell>
                <TableCell className="text-sm">{p.features.length ? p.features.map((f) => ENTITLEMENTS[f as EntitlementKey] ?? f).join("، ") : "—"}</TableCell>
                <TableCell>{p.isVisible ? <Badge variant="info">نمایش</Badge> : <Badge variant="outline">مخفی</Badge>}</TableCell>
                <TableCell>{p.isActive ? <Badge variant="success">آنلاین</Badge> : <Badge variant="outline">«به‌زودی»</Badge>}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <PlanDialog
                      plan={{ id: p.id, code: p.code, name: p.name, description: p.description ?? "", priceToman: (p.price / BigInt(10)).toString(), durationDays: String(p.durationDays), features: p.features.filter((f): f is EntitlementKey => f in ENTITLEMENTS), isVisible: p.isVisible, isActive: p.isActive, sortOrder: String(p.sortOrder) }}
                      trigger={<Button variant="ghost" size="icon-sm" aria-label={`ویرایش ${p.name}`}><Pencil /></Button>}
                    />
                    <DeleteButton title={`حذف «${p.name}»؟`} description={p._count.subscriptions ? "این اشتراک سابقهٔ استفاده دارد و حذف نمی‌شود." : "این اشتراک حذف می‌شود."} action={deletePlan.bind(null, p.id)} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Card>
        <CardHeader><CardTitle>اشتراک‌های همکاران</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-secondary/40 p-3">
              <dt className="text-xs text-muted-foreground">فروش اشتراک در {summary.month.label}</dt>
              <dd className="mt-1 text-lg font-black">{formatToman(summary.monthTotal)}</dd>
            </div>
            <div className="rounded-xl border bg-secondary/40 p-3">
              <dt className="text-xs text-muted-foreground">خرید آنلاین در این ماه</dt>
              <dd className="mt-1 text-lg font-black">{formatNumber(summary.monthPurchases)} خرید</dd>
            </div>
            <div className="rounded-xl border bg-secondary/40 p-3">
              <dt className="text-xs text-muted-foreground">همکاران با اشتراک فعال</dt>
              <dd className="mt-1 text-lg font-black">{formatNumber(summary.partnersWithCurrent)} از {formatNumber(summary.groups.length)}</dd>
            </div>
          </dl>
          {summary.groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">هنوز هیچ همکاری اشتراک ندارد.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {summary.groups.map((g) => (
                <li key={g.partner.id}>
                  <details className="group rounded-xl border bg-surface open:shadow-sm">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-xl p-3 hover:bg-secondary/40 [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-2 font-semibold">
                        <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                        {g.partner.businessName}
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-muted-foreground">
                        {g.current ? (
                          <>
                            {g.current.plan.name}
                            {g.current.endsAt ? ` · تا ${formatDate(g.current.endsAt)}` : null}
                            <Badge variant="success">فعال</Badge>
                          </>
                        ) : (
                          <Badge variant="outline">بدون اشتراک فعال</Badge>
                        )}
                        {g.monthPaid > BigInt(0) ? <Badge variant="info">این ماه: {formatToman(g.monthPaid)}</Badge> : null}
                      </span>
                    </summary>
                    <div className="space-y-3 border-t p-3">
                      <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          جمع پرداخت این همکار: <b className="text-foreground">{formatToman(g.totalPaid)}</b> · در {summary.month.name}: <b className="text-foreground">{formatToman(g.monthPaid)}</b>
                          {g.monthPurchases ? ` (${formatNumber(g.monthPurchases)} خرید)` : ""} · {formatNumber(g.subscriptions.length)} اشتراک
                        </span>
                        <Link href={`/admin/partners/${g.partner.id}`} className="text-link hover:underline">صفحهٔ همکار</Link>
                      </p>
                      <ul className="divide-y">
                        {g.subscriptions.map((s) => (
                          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                            <span className="font-medium">{s.plan.name}</span>
                            <span className="flex flex-wrap items-center gap-2 text-muted-foreground">
                              {s.endsAt ? `تا ${formatDate(s.endsAt)}` : null}
                              <span>{s.paid > BigInt(0) ? formatToman(s.paid) : "رایگان / اعطاشده"}</span>
                              <Badge variant={s.phase === "current" ? "success" : "outline"}>{SUBSCRIPTION_PHASE_LABELS[s.phase]}</Badge>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
