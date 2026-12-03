-- AlterTable
ALTER TABLE "discount_redemptions" ADD COLUMN     "partnerSubscriptionId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "discount_redemptions_partnerSubscriptionId_key" ON "discount_redemptions"("partnerSubscriptionId");

-- AddForeignKey
ALTER TABLE "discount_redemptions" ADD CONSTRAINT "discount_redemptions_partnerSubscriptionId_fkey" FOREIGN KEY ("partnerSubscriptionId") REFERENCES "partner_subscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

