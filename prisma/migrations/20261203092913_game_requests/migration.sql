-- CreateEnum
CREATE TYPE "GameRequestStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'DONE');

-- CreateTable
CREATE TABLE "game_requests" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(12) NOT NULL,
    "userId" TEXT,
    "firstName" VARCHAR(60) NOT NULL,
    "lastName" VARCHAR(60) NOT NULL,
    "phone" VARCHAR(11) NOT NULL,
    "console" VARCHAR(20) NOT NULL,
    "note" VARCHAR(500),
    "status" "GameRequestStatus" NOT NULL DEFAULT 'NEW',
    "staffNote" VARCHAR(1000),
    "handledById" TEXT,
    "handledAt" TIMESTAMP(3),
    "ipHash" CHAR(64),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "game_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_request_items" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "gameId" VARCHAR(12),
    "name" VARCHAR(80) NOT NULL,
    "platform" "CatalogPlatform" NOT NULL,
    "imageId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "game_request_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "game_requests_code_key" ON "game_requests"("code");

-- CreateIndex
CREATE INDEX "game_requests_status_createdAt_idx" ON "game_requests"("status", "createdAt");

-- CreateIndex
CREATE INDEX "game_request_items_requestId_position_idx" ON "game_request_items"("requestId", "position");

-- CreateIndex
CREATE INDEX "game_request_items_imageId_idx" ON "game_request_items"("imageId");

-- AddForeignKey
ALTER TABLE "game_requests" ADD CONSTRAINT "game_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_requests" ADD CONSTRAINT "game_requests_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_request_items" ADD CONSTRAINT "game_request_items_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "game_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_request_items" ADD CONSTRAINT "game_request_items_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "catalog_games"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_request_items" ADD CONSTRAINT "game_request_items_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
