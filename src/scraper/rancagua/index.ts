// ============================================================================
// Corporación de la Cultura y las Artes de Rancagua (rancaguacultura.cl) —
// SIN IA. Región de O'Higgins: Teatro Regional Lucho Gatica, Espacio Cultural
// La Merced, Medialuna... Su robots.txt solo bloquea el administrador.
//
// LISTADO: el sitemap de eventos (wp-sitemap-posts-tribe_events-1.xml, del
//   plugin The Events Calendar) con la fecha de modificación de cada página.
// DETALLE: cada evento trae sus datos en schema.org (JSON-LD): nombre, inicio
//   y fin con hora, lugar con dirección y ciudad, afiche. El precio no viene:
//   el título dice "INVITACIONES GRATUITAS" o "ENTRADAS A LA VENTA EN TICKETPRO.CL".
// ============================================================================

import * as cheerio from "cheerio";
import { hoyEnChile, normalizar } from "@/lib/fechas";
import { ubicarComuna } from "@/lib/regiones";
import { clasificar } from "@/scraper/clasificar";
import { descargarHtml } from "@/scraper/http";
import { fechaHoraChile, leerJsonLd, textoPlano, tiposDe } from "@/scraper/extraer";
import { sincronizarPorPaginas, type FuentePorPaginas, type OpcionesPorPaginas, type PaginaListada, type ResultadoPagina } from "@/scraper/paginas";

const COMUNA = "Rancagua";
const RE_ENTRADAS = /invitacion|entrada|gratuit|liberad|a la venta|ticket/;
const RE_LUGAR = /teatro|medialuna|espacio|centro|plaza|parque|sala|museo|biblioteca|estadio|casa de la cultura/;

// Sin lugar en los datos, el último tramo del título suele serlo: "… – MEDIALUNA DE RANCAGUA".
export function lugarDelTitulo(titulo: string): string | null {
  const ultimo = titulo.split(/\s+[–—-]\s+/).pop()?.trim() ?? "";
  if (!RE_LUGAR.test(normalizar(ultimo)) || ultimo === titulo.trim()) return null;
  return enTitulo(ultimo);
}

// "MEDIALUNA DE RANCAGUA" → "Medialuna de Rancagua". Mayúscula al inicio de
// cada palabra (conserva nombres propios) y conectores en minúscula.
export function enTitulo(t: string): string {
  return t
    .toLowerCase()
    .replace(/(^|[\s«"“(¿¡])(\p{L})/gu, (m) => m.toUpperCase())
    .replace(/(?<=\s)(De|Del|La|Las|Los|El|Y|E|En|A|Al|Con|Por|Para|O|U)(?=\s)/g, (m) => m.toLowerCase());
}

// Los tramos del título escritos todo en mayúsculas pasan a escritura normal.
const sinMayusculas = (t: string) => (/\p{Lu}/u.test(t) && !/\p{Ll}/u.test(t) ? enTitulo(t) : t);

async function listar(urlSitemap: string): Promise<PaginaListada[]> {
  const xml = await descargarHtml(urlSitemap);
  return [...xml.matchAll(/<loc>(https:\/\/rancaguacultura\.cl\/[^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map(
    ([, url, lastmod]) => ({ url, modificadaEn: lastmod ? new Date(lastmod) : undefined }),
  );
}

// "NOCHE DE BALLET – Gala de la Escuela… – INVITACIONES GRATUITAS – TEATRO REGIONAL LUCHO GATICA"
// → "NOCHE DE BALLET – Gala de la Escuela…": sin cómo se consiguen las entradas ni el lugar.
export function nombreLimpio(titulo: string, lugar: string): string {
  const partes = titulo.split(/\s+[–—-]\s+/).map((p) => p.trim()).filter(Boolean);
  const util = partes.filter((p, i) => i === 0 || (!RE_ENTRADAS.test(normalizar(p)) && normalizar(p) !== normalizar(lugar)));
  return util.map(sinMayusculas).join(" – ");
}

// La página a veces no trae texto, solo el afiche: categorías vistas en el
// afiche, por el comienzo del nombre (sin tildes ni mayúsculas).
const CATEGORIA_POR_NOMBRE: [RegExp, string][] = [
  [/^«?lumina\b/, "Circo"], // «Lúmina, el gran show»: payasos, acróbatas, fuego (afiche de ene-2027)
];
const RE_EXPOSICION = /\b(muestra|exposicion|exhibicion)\b/;

const texto = (v: unknown) => (typeof v === "string" ? v : "");

function leer(html: string, pagina: { url: string }): ResultadoPagina {
  const ld = leerJsonLd(html).find((o) => tiposDe(o).some((t) => /event/i.test(t)));
  if (!ld) return { omitir: "sin datos de evento (¿cambió la página?)" };
  const titulo = textoPlano(texto(ld.name)) ?? "";
  const inicio = texto(ld.startDate);
  if (!titulo || !inicio) return { omitir: "sin nombre o sin fecha" };
  const desde = fechaHoraChile(inicio);
  const hasta = ld.endDate ? fechaHoraChile(texto(ld.endDate)) : desde;
  if (hasta.fecha < hoyEnChile()) return { omitir: "ya pasó" };

  const lugar = (ld.location ?? {}) as Record<string, unknown>;
  const direccion = (lugar.address ?? {}) as Record<string, unknown>;
  const nombreLugar = textoPlano(texto(lugar.name)) ?? lugarDelTitulo(titulo) ?? "";
  const ciudad = ubicarComuna(texto(direccion.addressRegion) || texto(direccion.addressLocality)).comuna ?? COMUNA;

  const $ = cheerio.load(html);
  const descripcion = textoPlano($(".tribe-events-single-event-description").first().html()) ?? (textoPlano(texto(ld.description)) || null);
  const nombre = nombreLimpio(titulo, nombreLugar);
  const norma = normalizar(nombre);
  const fija = CATEGORIA_POR_NOMBRE.find(([re]) => re.test(norma))?.[1] ?? (RE_EXPOSICION.test(norma) ? "Exposición" : null);
  const clase = fija ? { categoria: fija, genero: null } : clasificar([], "", nombre, `${descripcion ?? ""} ${nombreLugar}`);
  if ("omitir" in clase) return clase;

  const gratis = /gratuit|liberad|gratis/.test(normalizar(`${titulo} ${descripcion ?? ""}`));
  const id = new URL(pagina.url).pathname.split("/").filter(Boolean).pop() ?? pagina.url;
  return {
    eventos: [
      {
        idExterno: id,
        nombre,
        categoria: clase.categoria,
        generoOriginal: clase.genero,
        descripcion,
        fechaInicio: desde.fecha,
        fechaFin: hasta.fecha,
        hora: desde.hora,
        recinto: nombreLugar ? { nombre: nombreLugar, comuna: ciudad, direccion: textoPlano(texto(direccion.streetAddress)) } : null,
        sectores: [],
        precioBaseMin: gratis ? 0 : null,
        agotado: false,
        url: pagina.url,
        imagenUrl: texto(ld.image) || null,
      },
    ],
  };
}

export const RANCAGUA: FuentePorPaginas = {
  id: "rancagua",
  listar,
  leer,
  pausaMs: 2000,
  limitePorCorrida: 60,
};

export const sincronizarRancagua = (opciones?: OpcionesPorPaginas) => sincronizarPorPaginas(RANCAGUA, opciones);
