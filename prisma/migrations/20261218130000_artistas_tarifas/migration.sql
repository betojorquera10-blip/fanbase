-- Tarifa por evento de cada artista (una o varias opciones; ver TARIFAS en src/lib/artistas-comun.ts).
ALTER TABLE "artistas" ADD COLUMN "tarifas" TEXT[] DEFAULT ARRAY[]::TEXT[];
