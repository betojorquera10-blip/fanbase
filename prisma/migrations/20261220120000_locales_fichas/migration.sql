-- Fichas de locales (/locales/<slug>) y vínculo de los lugares de las ticketeras con los locales del panel.
-- AlterTable
ALTER TABLE "recintos" ADD COLUMN     "bar_id" INTEGER;

-- AlterTable
ALTER TABLE "bares" ADD COLUMN     "fotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "imagen_foco" TEXT,
ADD COLUMN     "slug" TEXT;

-- CreateIndex
CREATE INDEX "recintos_bar_id_idx" ON "recintos"("bar_id");

-- CreateIndex
CREATE UNIQUE INDEX "bares_slug_key" ON "bares"("slug");

-- AddForeignKey
ALTER TABLE "recintos" ADD CONSTRAINT "recintos_bar_id_fkey" FOREIGN KEY ("bar_id") REFERENCES "bares"("id") ON DELETE SET NULL ON UPDATE CASCADE;

