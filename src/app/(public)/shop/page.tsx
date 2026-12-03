import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown, CornerDownLeft, Search, ShoppingBag } from "lucide-react";
import { Container } from "@/components/layout/container";
import { ProductCard } from "@/components/store/product-card";
import { ProductGridSkeleton } from "@/components/home/featured-products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyState } from "@/components/ui/states";
import { getShopCategories, getShopProducts, SHOP_PAGE_SIZE, SHOP_SORTS, type ShopFilters, type ShopSort } from "@/features/store/queries";
import { formatNumber, toEnglishDigits } from "@/lib/format";
import { normalizePersian } from "@/lib/text";
import { cn } from "@/lib/utils";

export const metadata: Metadata = pageMetadata({ title: "فروشگاه محصولات گیمینگ", description: "خرید دسته، لوازم جانبی و محصولات گیمینگ PS4 و PS5 از فروشگاه اتم گیم کلاب با قیمت شفاف و ارسال مطمئن.", path: "/shop" });

type SP = Record<string, string | string[] | undefined>;

function parseFilters(sp: SP): ShopFilters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]) ?? "";
  const sort = SHOP_SORTS.includes(one("sort") as ShopSort) ? (one("sort") as ShopSort) : "newest";
  return {
    q: normalizePersian(toEnglishDigits(one("q"))).slice(0, 80),
    category: one("category") ? one("category").slice(0, 100) : null,
    sort,
    inStock: one("stock") === "1",
    page: Math.min(500, Math.max(1, Number.parseInt(one("page"), 10) || 1)),
  };
}

function hrefWith(f: ShopFilters, patch: Partial<ShopFilters>): string {
  const n = { ...f, ...patch };
  const p = new URLSearchParams();
  if (n.q) p.set("q", n.q);
  if (n.category) p.set("category", n.category);
  if (n.sort !== "newest") p.set("sort", n.sort);
  if (n.inStock) p.set("stock", "1");
  if (n.page > 1) p.set("page", String(n.page));
  const s = p.toString();
  return s ? `/shop?${s}` : "/shop";
}

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <Container className="py-8 sm:py-12">
      <div className="mb-8 space-y-2">
        <h1 className="flex items-center gap-3 text-3xl font-black">
          <span className="h-8 w-1.5 rounded-full bg-brand-green" aria-hidden />
          فروشگاه
        </h1>
        <p className="text-muted-foreground">محصولات منتخب گیمینگ با قیمت شفاف.</p>
      </div>
      <Suspense fallback={<ProductGridSkeleton />}>
        <ShopContent searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function ShopContent({ searchParams }: { searchParams: Promise<SP> }) {
  const filters = parseFilters(await searchParams);
  const [categories, { items, total }] = await Promise.all([getShopCategories(), getShopProducts(filters)]);
  const pages = Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE));
  const roots = categories.filter((c) => !c.parentId);
  const childrenOf = (id: string) => categories.filter((s) => s.parentId === id);
  const selected = categories.find((c) => c.slug === filters.category) ?? null;
  const activeRoot = selected ? (selected.parentId ? (roots.find((r) => r.id === selected.parentId) ?? null) : selected) : null;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="mb-3 text-sm font-bold">دسته‌بندی‌ها</p>

        {/* Phone / tablet: main categories in one row, sub-categories of the chosen one in a second row. */}
        <div className="space-y-2 lg:hidden">
          <ul className="flex gap-2 overflow-x-auto pb-2">
            <li>
              <CategoryLink href={hrefWith(filters, { category: null, page: 1 })} active={!filters.category} label="همهٔ محصولات" />
            </li>
            {roots.map((c) => (
              <li key={c.id}>
                <CategoryLink
                  href={hrefWith(filters, { category: c.slug, page: 1 })}
                  active={filters.category === c.slug || activeRoot?.id === c.id}
                  label={c.name}
                  count={c.productCount}
                  hasSub={childrenOf(c.id).length > 0}
                />
              </li>
            ))}
          </ul>
          {activeRoot && childrenOf(activeRoot.id).length > 0 ? (
            <div className="rounded-xl border border-dashed border-brand-green/50 bg-brand-green/5 p-2">
              <p className="mb-2 flex items-center gap-1 px-1 text-xs font-semibold text-muted-foreground">
                <CornerDownLeft className="size-3.5" aria-hidden />
                زیرمجموعه‌های «{activeRoot.name}»
              </p>
              <ul className="flex gap-2 overflow-x-auto pb-1">
                {childrenOf(activeRoot.id).map((s) => (
                  <li key={s.id}>
                    <CategoryLink href={hrefWith(filters, { category: s.slug, page: 1 })} active={filters.category === s.slug} label={s.name} count={s.productCount} sub />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Desktop: a tree — sub-categories nested under their main category with a guide line. */}
        <ul className="hidden space-y-1 lg:block">
          <li>
            <CategoryLink href={hrefWith(filters, { category: null, page: 1 })} active={!filters.category} label="همهٔ محصولات" />
          </li>
          {roots.map((c) => {
            const subs = childrenOf(c.id);
            return (
              <li key={c.id}>
                <CategoryLink href={hrefWith(filters, { category: c.slug, page: 1 })} active={filters.category === c.slug} label={c.name} count={c.productCount} hasSub={subs.length > 0} />
                {subs.length > 0 ? (
                  <ul aria-label={`زیرمجموعه‌های ${c.name}`} className="ms-4 mt-1 mb-2 space-y-0.5 border-s-2 border-brand-green/40 ps-2">
                    {subs.map((s) => (
                      <li key={s.id}>
                        <CategoryLink href={hrefWith(filters, { category: s.slug, page: 1 })} active={filters.category === s.slug} label={s.name} count={s.productCount} sub />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </aside>

      <div className="min-w-0 space-y-5">
        <form action="/shop" className="grid gap-3 rounded-xl border bg-surface p-3 sm:grid-cols-[1fr_170px_auto_auto] sm:items-center" role="search">
          {filters.category ? <input type="hidden" name="category" value={filters.category} /> : null}
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input name="q" defaultValue={filters.q} placeholder="جست‌وجوی محصول یا کد کالا" className="ps-9" aria-label="جست‌وجو" />
          </div>
          <NativeSelect name="sort" defaultValue={filters.sort} aria-label="مرتب‌سازی">
            <option value="newest">جدیدترین</option>
            <option value="price-asc">ارزان‌ترین</option>
            <option value="price-desc">گران‌ترین</option>
          </NativeSelect>
          <label className="flex cursor-pointer items-center gap-2 px-1 text-sm whitespace-nowrap">
            <input type="checkbox" name="stock" value="1" defaultChecked={filters.inStock} className="size-4 accent-[var(--brand-green-dark)]" />
            فقط موجود
          </label>
          <Button type="submit" variant="strong">
            اعمال
          </Button>
        </form>

        <p className="text-sm text-muted-foreground">{formatNumber(total)} محصول</p>

        {items.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={filters.q || filters.category || filters.inStock ? "محصولی با این مشخصات پیدا نشد" : "هنوز محصولی اضافه نشده"}
            description={filters.q || filters.category || filters.inStock ? "فیلترها را تغییر دهید یا عبارت دیگری جست‌وجو کنید." : "محصولات به‌زودی اضافه می‌شوند."}
            action={
              filters.q || filters.category || filters.inStock ? (
                <Button asChild variant="outline">
                  <Link href="/shop">حذف فیلترها</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
            <h2 className="sr-only">محصولات</h2>
            {items.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 2} />
            ))}
          </div>
        )}

        {pages > 1 ? (
          <nav aria-label="صفحه‌بندی" className="flex items-center justify-center gap-2 pt-2">
            {filters.page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={hrefWith(filters, { page: filters.page - 1 })}>قبلی</Link>
              </Button>
            ) : null}
            <span className="px-3 text-sm text-muted-foreground">
              صفحهٔ {formatNumber(filters.page)} از {formatNumber(pages)}
            </span>
            {filters.page < pages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={hrefWith(filters, { page: filters.page + 1 })}>بعدی</Link>
              </Button>
            ) : null}
          </nav>
        ) : null}
      </div>
    </div>
  );
}

function CategoryLink({ href, active, label, count, sub, hasSub }: { href: string; active: boolean; label: string; count?: number; sub?: boolean; hasSub?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex shrink-0 items-center justify-between gap-3 rounded-lg border px-3 py-2 whitespace-nowrap transition-colors lg:border-transparent",
        sub ? "text-[13px]" : "text-sm font-semibold",
        active ? "border-brand-green bg-brand-green/10 font-bold lg:border-brand-green/0" : "bg-surface hover:bg-secondary lg:bg-transparent",
        sub && !active && "text-foreground/80",
      )}
    >
      <span className="flex items-center gap-1.5">
        {sub ? <span className="size-1.5 shrink-0 rounded-full bg-brand-green/70" aria-hidden /> : null}
        {label}
        {hasSub ? <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden /> : null}
      </span>
      {count !== undefined ? <span className="text-xs font-normal text-muted-foreground">{formatNumber(count)}</span> : null}
    </Link>
  );
}
