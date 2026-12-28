-- CreateTable
CREATE TABLE "artistas_integrantes" (
    "id" SERIAL NOT NULL,
    "artista_id" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "foto_url" TEXT,
    "instrumentos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "equipos" TEXT,
    "telefonos" TEXT,
    "correo" TEXT,
    "linkedin" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "desde" TEXT,
    "hasta" TEXT,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "artistas_integrantes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "artistas_integrantes_artista_id_idx" ON "artistas_integrantes"("artista_id");

-- AddForeignKey
ALTER TABLE "artistas_integrantes" ADD CONSTRAINT "artistas_integrantes_artista_id_fkey" FOREIGN KEY ("artista_id") REFERENCES "artistas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

