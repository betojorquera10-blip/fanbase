-- AlterTable
ALTER TABLE "eventos" ADD COLUMN     "artista_id" INTEGER;

-- CreateTable
CREATE TABLE "artistas" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "estilos" TEXT[],
    "comuna" TEXT NOT NULL,
    "frase" TEXT,
    "propuesta" TEXT,
    "imagen_url" TEXT,
    "instagram" TEXT,
    "spotify" TEXT,
    "youtube" TEXT,
    "tiktok" TEXT,
    "sitio_web" TEXT,
    "contacto" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artistas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artistas_medios" (
    "id" SERIAL NOT NULL,
    "artista_id" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "artistas_medios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artistas_historial" (
    "id" SERIAL NOT NULL,
    "artista_id" INTEGER NOT NULL,
    "fecha" TEXT NOT NULL,
    "lugar" TEXT NOT NULL,
    "comuna" TEXT,
    "descripcion" TEXT,
    "imagen_url" TEXT,

    CONSTRAINT "artistas_historial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "artistas_slug_key" ON "artistas"("slug");

-- CreateIndex
CREATE INDEX "artistas_medios_artista_id_idx" ON "artistas_medios"("artista_id");

-- CreateIndex
CREATE INDEX "artistas_historial_artista_id_idx" ON "artistas_historial"("artista_id");

-- CreateIndex
CREATE INDEX "eventos_artista_id_idx" ON "eventos"("artista_id");

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_artista_id_fkey" FOREIGN KEY ("artista_id") REFERENCES "artistas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artistas_medios" ADD CONSTRAINT "artistas_medios_artista_id_fkey" FOREIGN KEY ("artista_id") REFERENCES "artistas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artistas_historial" ADD CONSTRAINT "artistas_historial_artista_id_fkey" FOREIGN KEY ("artista_id") REFERENCES "artistas"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Como las demás tablas del panel: sin políticas RLS nadie las lee ni escribe
-- por la API pública de Supabase; el sitio entra como dueño y no se ve afectado.
ALTER TABLE "artistas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "artistas_medios" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "artistas_historial" ENABLE ROW LEVEL SECURITY;
