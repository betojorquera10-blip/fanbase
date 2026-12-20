import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { permitirIndexacion, URL_SITIO } from "@/lib/indexacion";
import { slugsArtistas } from "@/lib/artistas";
import { slugsLocales } from "@/lib/bares";

// Las fichas visibles, guardadas unas horas (el panel las refresca al guardar).
async function fichas() {
  "use cache";
  cacheLife("hours");
  cacheTag("cartelera");
  const [artistas, locales] = await Promise.all([slugsArtistas(), slugsLocales()]);
  return { artistas, locales };
}

// sitemap.xml: le indica a Google las páginas públicas: la cartelera y la
// ficha de cada artista y de cada local. En staging queda vacío: ese sitio no se indexa.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!permitirIndexacion) return [];
  const { artistas, locales } = await fichas();
  return [
    { url: `${URL_SITIO}/`, changeFrequency: "daily", priority: 1 },
    ...artistas.map((a) => ({ url: `${URL_SITIO}/artistas/${a.slug}`, lastModified: a.actualizadoEn, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...locales.map((l) => ({ url: `${URL_SITIO}/locales/${l.slug}`, lastModified: l.actualizadoEn, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
