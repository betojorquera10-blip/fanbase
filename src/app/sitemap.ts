import type { MetadataRoute } from "next";
import { permitirIndexacion, URL_SITIO } from "@/lib/indexacion";

// sitemap.xml: le indica a Google las páginas públicas (por ahora, solo la
// cartelera). En staging queda vacío: ese sitio no se indexa.
export default function sitemap(): MetadataRoute.Sitemap {
  if (!permitirIndexacion) return [];
  return [{ url: `${URL_SITIO}/`, changeFrequency: "daily", priority: 1 }];
}
