// ============================================================================
// Instituto Francés de Chile (institutofrances.cl) — SIN IA. Teatro, cine,
// charlas, talleres y festivales, en su sede (Francisco Noguera 176,
// Providencia) y en otros espacios (GAM, Teatro a Mil...). Su robots.txt pide
// 10 segundos entre visitas: se respeta con la pausa entre páginas.
//
// LISTADO: la página de eventos muestra los próximos 10 (plugin Modern Events
//   Calendar, con sus datos en JSON-LD); el resto se pide con un botón. Para no
//   perder los que vienen más adelante se suman las páginas del sitemap de
//   eventos (wp-sitemap-posts-mec-events-1.xml) modificadas hace poco: el
//   sitemap completo trae años de eventos antiguos.
// DETALLE: JSON-LD con nombre, fechas de inicio y fin y afiche; la hora en
//   .mec-single-event-time ("11:00 - 13:00"); el lugar y el precio en la
//   descripción, marcados con emojis:
//     "📌 Sala A2 del Centro Cultural Gabriela Mistral (GAM)"
//     "🎟️ Entrada: $3.500 socios Mediateca / $6.500 público general."
// ============================================================================

import * as cheerio from "cheerio";
import { hoyEnChile, normalizar, sumarDias } from "@/lib/fechas";
import { REGIONES } from "@/lib/regiones";
import { clasificar } from "@/scraper/clasificar";
import { descargarHtml, esperar } from "@/scraper/http";
import { leerJsonLd, tiposDe } from "@/scraper/extraer";
import { parsearPrecios } from "@/scraper/lascondes/parse";
import { sincronizarPorPaginas, type EventoLeido, type FuentePorPaginas, type OpcionesPorPaginas, type PaginaListada, type ResultadoPagina } from "@/scraper/paginas";

const SITIO = "https://www.institutofrances.cl";
const SITEMAP = `${SITIO}/wp-sitemap-posts-mec-events-1.xml`;
// Un evento que se publica con meses de anticipación igual se edita antes de la fecha.
const DIAS_SITEMAP = 60;

const SEDE = { nombre: "Instituto Francés de Chile", comuna: "Providencia", direccion: "Francisco Noguera 176" };
// Lugares frecuentes fuera de la sede (el texto no trae la comuna).
const LUGARES: { patron: RegExp; nombre: string; comuna: string; direccion?: string }[] = [
  { patron: /instituto frances|mediateca|francisco noguera/, ...SEDE },
  { patron: /gabriela mistral|\bgam\b/, nombre: "Centro Cultural Gabriela Mistral (GAM)", comuna: "Santiago", direccion: "Av. Libertador Bernardo O'Higgins 227" },
  { patron: /matucana 100|\bm100\b/, nombre: "Matucana 100", comuna: "Estación Central", direccion: "Av. Matucana 100" },
  { patron: /teatro municipal de santiago|municipal de santiago/, nombre: "Teatro Municipal de Santiago", comuna: "Santiago", direccion: "Agustinas 794" },
  { patron: /centro cultural la moneda/, nombre: "Centro Cultural La Moneda", comuna: "Santiago" },
  { patron: /teatro nescafe|nescafe de las artes/, nombre: "Teatro Nescafé de las Artes", comuna: "Providencia", direccion: "Manuel Montt 032" },
  { patron: /estacion mapocho/, nombre: "Centro Cultural Estación Mapocho", comuna: "Santiago", direccion: "Plaza de la Cultura s/n" },
];

// Para reconocer una comuna escrita en el texto del lugar ("…, Valparaíso").
const COMUNAS = REGIONES.flatMap((r) => r.comunas).sort((a, b) => b.length - a.length);

async function listar(urlListado: string): Promise<PaginaListada[]> {
  const urls = new Set<string>();
  for (const o of leerJsonLd(await descargarHtml(urlListado))) {
    const oferta = (o.offers ?? {}) as Record<string, unknown>;
    const url = typeof oferta.url === "string" ? oferta.url : typeof o.url === "string" ? o.url : "";
    if (tiposDe(o).includes("Event") && url.startsWith(`${SITIO}/eventos/`)) urls.add(url);
  }
  await esperar(INSTITUTO_FRANCES.pausaMs);
  // Solo la versión en español: el sitemap también lista /fr/.
  const desde = new Date(`${sumarDias(hoyEnChile(), -DIAS_SITEMAP)}T00:00:00-03:00`);
  const xml = await descargarHtml(SITEMAP);
  for (const [, url, lastmod] of xml.matchAll(/<loc>(https:\/\/www\.institutofrances\.cl\/eventos\/[^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)) {
    if (lastmod && new Date(lastmod) >= desde) urls.add(url);
  }
  return [...urls].map((url) => ({ url }));
}

// La línea de la descripción que empieza con un emoji ("📌", "🎟️"), sin él.
function lineaCon(lineas: string[], emoji: RegExp): string | null {
  const l = lineas.find((x) => emoji.test(x.slice(0, 3)));
  return l ? l.replace(emoji, "").replace(/^[\s️:]+/, "").trim() : null;
}

// "📌 Sala A2 del GAM" → GAM, Santiago; "📍 Valparaíso" → Valparaíso. Sin
// línea de lugar se busca una comuna en las líneas de fecha ("📅 10 de enero,
// 21 h, Estadio … de Antofagasta"); si tampoco hay, queda sin lugar.
export function ubicarLugar(texto: string | null, otras: string[] = []): EventoLeido["recinto"] {
  if (!texto) {
    const t = normalizar(otras.join(" "));
    const conocido = LUGARES.find((l) => l.patron.test(t));
    if (conocido) return { nombre: conocido.nombre, comuna: conocido.comuna, direccion: conocido.direccion ?? null };
    const comuna = COMUNAS.find((c) => new RegExp(`\\b${normalizar(c)}\\b`).test(t));
    return comuna ? { nombre: comuna, comuna } : null;
  }
  const t = normalizar(texto);
  const conocido = LUGARES.find((l) => l.patron.test(t));
  if (conocido) return { nombre: conocido.nombre, comuna: conocido.comuna, direccion: conocido.direccion ?? null };
  const comuna = COMUNAS.find((c) => new RegExp(`\\b${normalizar(c)}\\b`).test(t));
  return { nombre: texto.split(/\s+[–—-]\s+|,/)[0].trim().slice(0, 120), comuna: comuna ?? "" };
}

function leer(html: string, pagina: { url: string }): ResultadoPagina {
  const ld = leerJsonLd(html).find((o) => tiposDe(o).includes("Event"));
  const $ = cheerio.load(html);
  const nombre = ($("h1").first().text() || (typeof ld?.name === "string" ? ld.name : "")).replace(/\s+/g, " ").trim();
  const inicio = typeof ld?.startDate === "string" ? ld.startDate.slice(0, 10) : "";
  if (!nombre || !/^\d{4}-\d{2}-\d{2}$/.test(inicio)) return { omitir: "sin nombre o sin fecha" };
  const fin = typeof ld?.endDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(ld.endDate) ? ld.endDate.slice(0, 10) : inicio;
  if (fin < hoyEnChile()) return { omitir: "ya pasó" };

  const cuerpo = $(".mec-single-event-description").first();
  // Una línea por párrafo o salto de línea, para encontrar las marcadas con emoji.
  cuerpo.find("br").replaceWith("\n");
  cuerpo.find("p, li, div").each((_, el) => { $(el).append("\n"); });
  const lineas = cuerpo.text().split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const descripcion = lineas.filter((l) => !/^[\u{1F300}-\u{1FAFF}☀-➿]/u.test(l) && !/^ver m[aá]s$/i.test(l)).join("\n").slice(0, 4000) || null;

  // Sin ninguna pista de lugar, lo de la Mediateca es en la sede.
  const recinto =
    ubicarLugar(lineaCon(lineas, /^(?:📌|📍)/u), lineas.filter((l) => /^(?:📅|🗓)/u.test(l))) ??
    (/mediateca/.test(normalizar(descripcion ?? "")) ? { ...SEDE } : null);
  const lineaPrecio = lineaCon(lineas, /^🎟️?/u);
  const precios = lineaPrecio ? parsearPrecios([lineaPrecio]) : { sectores: [], precioBase: null };
  const gratis = precios.sectores.length === 0 && /gratuit|liberad|gratis/.test(normalizar(`${lineaPrecio ?? ""} ${nombre}`));

  const hora = $(".mec-single-event-time").first().text().match(/(\d{1,2}):(\d{2})/);
  // La descripción menciona música en casi todo (álbumes, festivales): el tipo
  // de actividad se toma primero del nombre.
  const n = normalizar(nombre);
  const pista =
    /taller|charla|conversatorio|seminario|encuentro|noche de las ideas|mesa redonda/.test(n) ? "charla" :
    /\blibros?\b|lectura|litter|literatur/.test(n) ? "literatura" :
    /exposicion|muestra/.test(n) ? "exposicion" : "";
  const clase = /\bcirque\b|\bcirco\b/.test(`${n} ${normalizar((descripcion ?? "").slice(0, 400))}`)
    ? { categoria: "Circo", genero: null }
    : /festival|\bfest\b/.test(n) && !pista
      ? { categoria: "Ferias y festivales", genero: null }
      : clasificar([], pista, nombre, `${descripcion ?? ""} ${recinto?.nombre ?? ""}`);
  if ("omitir" in clase) return clase;

  const id = new URL(pagina.url).pathname.split("/").filter(Boolean).pop() ?? pagina.url;
  return {
    eventos: [
      {
        idExterno: id,
        nombre,
        categoria: clase.categoria,
        generoOriginal: clase.genero,
        descripcion,
        fechaInicio: inicio,
        fechaFin: fin,
        hora: hora ? `${hora[1].padStart(2, "0")}:${hora[2]}` : null,
        recinto,
        sectores: precios.sectores.map((s) => ({ nombre: s.nombre, precio: s.precio, cargo: null, total: s.precio, agotado: null })),
        precioBaseMin: gratis ? 0 : precios.precioBase,
        agotado: false,
        url: pagina.url,
        imagenUrl: typeof ld?.image === "string" && ld.image ? ld.image : null,
      },
    ],
  };
}

export const INSTITUTO_FRANCES: FuentePorPaginas = {
  id: "institutofrances",
  listar,
  leer,
  pausaMs: 10_000, // Crawl-delay: 10 en su robots.txt
  limitePorCorrida: 40,
};

export const sincronizarInstitutoFrances = (opciones?: OpcionesPorPaginas) => sincronizarPorPaginas(INSTITUTO_FRANCES, opciones);
