"use server";

import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { assertUser, AuthorizationError } from "@/lib/auth/dal";
import { fail, ok, RATE_LIMIT_ERROR, type ActionResult } from "@/lib/action-result";
import { rateLimit } from "@/lib/rate-limit";
import { getRequestInfo } from "@/lib/request-info";
import { getPaymentProvider } from "@/features/payments";
import { capForGateway } from "@/features/discounts/rules";
import { DiscountError, lockDiscount, recordRedemption } from "@/features/discounts/service";
import { openGatewayPayment, paymentBlockedForTestMode, TEST_MODE_ERROR } from "@/features/payments/targets";
import { SUBSCRIPTION_PURCHASE_ENABLED } from "./constants";
import { expireStaleSubscriptionPurchases } from "./purchase";

/**
 * An approved partner buys a plan online, optionally with a discount code (scope SUBSCRIPTION).
 * Free (0 Toman) plans are activated by the payment flow too, so they are not offered here.
 */
export async function buySubscription(planId: unknown, discountCode: unknown = ""): Promise<ActionResult<{ redirectTo: string }>> {
  let s;
  try {
    s = await assertUser();
  } catch (e) {
    if (e instanceof AuthorizationError) return fail("برای خرید اشتراک وارد حساب کاربری شوید.");
    throw e;
  }
  const user = s.user;
  if (typeof planId !== "string" || !planId) return fail("اشتراک پیدا نشد.");
  const code = typeof discountCode === "string" ? discountCode.trim().slice(0, 40) : "";
  if (!SUBSCRIPTION_PURCHASE_ENABLED || !(await getPaymentProvider())) return fail("خرید آنلاین اشتراک در حال حاضر فعال نیست.");
  if (await paymentBlockedForTestMode(user.role)) return fail(TEST_MODE_ERROR);
  if (!(await rateLimit(`subscription-buy:${user.id}`, 10, 60 * 60)).allowed) return fail(RATE_LIMIT_ERROR);

  const partner = await db.partnerProfile.findUnique({ where: { userId: user.id }, select: { id: true, status: true, businessName: true } });
  if (!partner || partner.status !== "APPROVED") return fail("خرید اشتراک فقط برای همکاران تأییدشده ممکن است.");
  const plan = await db.subscriptionPlan.findUnique({ where: { id: planId }, select: { id: true, name: true, price: true, isActive: true, isVisible: true } });
  if (!plan || !plan.isActive || !plan.isVisible) return fail("این اشتراک برای خرید فعال نیست.");
  if (plan.price <= BigInt(0)) return fail("این اشتراک رایگان است و توسط مدیر سایت فعال می‌شود.");

  await expireStaleSubscriptionPurchases();
  // One open purchase at a time: an earlier unpaid attempt is replaced.
  await db.partnerSubscription.updateMany({ where: { partnerId: partner.id, status: "INACTIVE", payment: { status: "INITIATED" } }, data: { status: "CANCELLED", note: "جایگزین با خرید جدید" } });

  const provider = (await getPaymentProvider())!;
  let created: { paymentId: string; subId: string; amount: bigint; discount: bigint; code: string | null };
  try {
    // The code row is locked inside the transaction, so usage limits hold when two partners pay at once.
    created = await db.$transaction(async (tx) => {
      let use: { codeId: string; code: string; amount: bigint } | null = null;
      if (code) {
        const d = await lockDiscount(tx, { code, scope: "SUBSCRIPTION", amount: plan.price, userId: user.id });
        const off = capForGateway(plan.price, d.discount);
        if (off > BigInt(0)) use = { codeId: d.id, code: d.code, amount: off };
      }
      const amount = plan.price - (use?.amount ?? BigInt(0));
      const payment = await tx.payment.create({ data: { provider: provider.key, amount }, select: { id: true } });
      const note = use ? `در انتظار پرداخت — کد تخفیف ${use.code}` : "در انتظار پرداخت";
      const sub = await tx.partnerSubscription.create({ data: { partnerId: partner.id, planId: plan.id, status: "INACTIVE", paymentId: payment.id, note }, select: { id: true } });
      if (use) await recordRedemption(tx, { codeId: use.codeId, userId: user.id, scope: "SUBSCRIPTION", amount: use.amount, partnerSubscriptionId: sub.id });
      return { paymentId: payment.id, subId: sub.id, amount, discount: use?.amount ?? BigInt(0), code: use?.code ?? null };
    });
  } catch (e) {
    if (e instanceof DiscountError) return fail(`کد تخفیف: ${e.message}`);
    throw e;
  }
  const payment = { id: created.paymentId };
  const sub = { id: created.subId };
  const { ip } = await getRequestInfo();
  await audit({
    actorId: user.id,
    action: "subscriptions.purchase_started",
    entity: "partner",
    entityId: partner.id,
    ip,
    meta: { subscriptionId: sub.id, plan: plan.name, amount: created.amount.toString(), ...(created.code ? { discountCode: created.code, discount: created.discount.toString() } : {}) },
  });
  try {
    const redirectTo = await openGatewayPayment(payment.id, { amount: created.amount, description: `اشتراک ${plan.name} — ${partner.businessName}`, mobile: user.phone });
    return ok({ redirectTo });
  } catch (e) {
    console.error("[subscriptions] payment start failed", e);
    await db.$transaction([
      db.payment.update({ where: { id: payment.id }, data: { status: "CANCELLED" } }),
      db.partnerSubscription.update({ where: { id: sub.id }, data: { status: "CANCELLED", note: "خطا در اتصال به درگاه" } }),
    ]);
    return fail("اتصال به درگاه پرداخت ناموفق بود؛ لطفاً دوباره تلاش کنید.");
  }
}
