-- CreateEnum
CREATE TYPE "BaleLinkKind" AS ENUM ('USER', 'GROUP');

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "pendingSecondFactor" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "secondFactorAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "secondFactorCodeHash" CHAR(64),
ADD COLUMN     "secondFactorSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "baleChatId" VARCHAR(32),
ADD COLUMN     "baleLinkedAt" TIMESTAMP(3),
ADD COLUMN     "twoFactorBale" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "bale_link_tokens" (
    "tokenHash" CHAR(64) NOT NULL,
    "kind" "BaleLinkKind" NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bale_link_tokens_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateIndex
CREATE INDEX "bale_link_tokens_expiresAt_idx" ON "bale_link_tokens"("expiresAt");

-- AddForeignKey
ALTER TABLE "bale_link_tokens" ADD CONSTRAINT "bale_link_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

