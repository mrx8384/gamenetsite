-- AlterTable
ALTER TABLE "tournaments" ADD COLUMN     "chanceCount" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "tournament_participants" ADD COLUMN     "chances" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "tournament_entries" ADD COLUMN     "chances" INTEGER NOT NULL DEFAULT 1;
