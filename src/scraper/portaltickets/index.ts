// ============================================================================
// PortalTickets (portaldisc.com) — SIN IA. La ticketera de PortalDisc: música
// independiente en bares y salas chicas de todo Chile. Su robots.txt permite
// leer los eventos (bloquea solo descargas, compras y buscador).
//
// LISTADO: /lista_eventos trae todos los eventos a la venta en una página, con
//   el nombre, la fecha ("Martes 29 de diciembre 2026, 19:30" o "Del 4 de
//   diciembre 2026 al 10 de enero 2027") y el lugar ("Sala Master, Providencia").
// DETALLE: cada /evento/<nombre> trae los tipos de entrada con su precio
//   ("Entrada General: $5.000 + Cargo", sin el monto del cargo), si están
//   agotadas, el lugar con dirección y comuna, y la descripción.
// ============================================================================

import * as cheerio from "cheerio";
import { hoyEnChile, normalizar } from "@/lib/fechas";
import { clasificar } from "@/scraper/clasificar";
import { descargarHtml } from "@/scraper/http";
import { meta, textoPlano } from "@/scraper/extraer";
import { sincronizarPorPaginas, type EventoLeido, type FuentePorPaginas, type OpcionesPorPaginas, type PaginaListada, type ResultadoPagina, type SectorLeido } from "@/scraper/paginas";

const SITIO = "https://www.portaldisc.com";
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// "Martes 29 de diciembre 2026, 19:30" → inicio = fin = 2026-12-29, 19:30.
// "Del 4 de diciembre 2026 al 10 de enero 2027" → del 2026-12-04 al 2027-01-10.
export function leerFechas(texto: string): { inicio: string; fin: string; hora: string | null } | null {
  const t = normalizar(texto);
  const fechas = [...t.matchAll(/(\d{1,2})\s+de\s+(\p{L}+)(?:\s+de)?\s+(\d{4})/gu)]
    .map(([, dia, mes, anio]) => ({ dia, mes: MESES.indexOf(mes), anio }))
    .filter((f) => f.mes >= 0)
    .map((f) => `${f.anio}-${String(f.mes + 1).padStart(2, "0")}-${f.dia.padStart(2, "0")}`);
  if (fechas.length === 0) return null;
  const hora = t.match(/(\d{1,2}):(\d{2})/);
  return { inicio: fechas[0], fin: fechas[fechas.length - 1], hora: hora ? `${hora[1].padStart(2, "0")}:${hora[2]}` : null };
}

async function listar(urlListado: string): Promise<PaginaListada[]> {
  const $ = cheerio.load(await descargarHtml(urlListado));
  const hoy = hoyEnChile();
  const urls = new Set<string>();
  $(".info_responsivo a[href^='/evento/']").each((_, a) => {
    const fecha = $(a).find("p").eq(1).text();
    const f = leerFechas(fecha);
    // Sin fecha legible se mira igual en el detalle; los que ya pasaron, no.
    if (f && f.fin < hoy) return;
    urls.add(`${SITIO}${$(a).attr("href")}`);
  });
  return [...urls].map((url) => ({ url }));
}

// "Teatro Dedópolis, Rancagua" o "La Casa en el Aire, Constitución 40, local 56, Providencia".
export function leerLugar(texto: string): EventoLeido["recinto"] {
  const partes = texto.replace(/\(\+\)/g, "").split(",").map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (partes.length === 0) return null;
  if (partes.length === 1) return { nombre: partes[0], comuna: "" };
  return {
    nombre: partes[0],
    comuna: partes[partes.length - 1],
    direccion: partes.length > 2 ? partes.slice(1, -1).join(", ") : null,
  };
}

// "Entrada General: $5.000 + Cargo QUEDAN 5" → Entrada General, 5000 (el cargo no lo publican).
function leerSector(titulo: string, agotada: boolean): SectorLeido | null {
  const m = titulo.match(/^(.*?):\s*\$\s*([\d.]+)/);
  // "Inscripción Gratuita:" o "Invitación:": gratis. Las cortesías no se venden al público.
  if (!m) {
    const nombre = titulo.replace(/:.*$/, "").trim();
    if (!/gratuit|liberad|invitaci|gratis/.test(normalizar(nombre))) return null;
    return { nombre: nombre || "Entrada gratuita", precio: 0, cargo: null, total: 0, agotado: agotada ? true : null };
  }
  return { nombre: m[1].trim() || "Entrada", precio: Number(m[2].replace(/\./g, "")), cargo: null, total: null, agotado: agotada ? true : null };
}

function leer(html: string, pagina: { url: string; categoria: string | null }): ResultadoPagina {
  const $ = cheerio.load(html);
  const nombre = (meta($, "og:title") ?? "").replace(/\s+/g, " ").trim();
  if (!nombre) return { omitir: "sin datos de evento (¿cambió la página?)" };

  const dato = (titulo: string) =>
    $("#detalles_evento li")
      .filter((_, li) => normalizar($(li).find("h5").first().text()).startsWith(titulo))
      .first()
      .find("p")
      .first()
      .text()
      .replace(/\s+/g, " ")
      .trim();
  const fechas = leerFechas(dato("fecha"));
  if (!fechas) return { omitir: "sin fecha" };
  if (fechas.fin < hoyEnChile()) return { omitir: "ya pasó" };

  const recinto = leerLugar(dato("lugar"));
  const descripcion = textoPlano($("#info_evento").clone().find("h4").remove().end().html());
  const clase = clasificar([], "", nombre, `${descripcion ?? ""} ${recinto?.nombre ?? ""}`);
  if ("omitir" in clase) return clase;

  // Cada entrada: una fila con el nombre y el precio, y la siguiente con
  // "Comprar o Regalar" o "AGOTADA".
  const sectores: SectorLeido[] = [];
  $("#tickets_compra tr[id^='ticket_']").each((_, tr) => {
    const titulo = $(tr).find("h3").first().text().replace(/\s+/g, " ").trim();
    const boton = $(tr).nextUntil("tr[id^='ticket_']").addBack().find("a.buy").text();
    const s = leerSector(titulo, /agotad/i.test(boton));
    if (s) sectores.push(s);
  });
  const gratis = sectores.length === 0 && /gratuit|liberad|gratis/.test(normalizar(`${nombre} ${$("#tickets_compra").text()}`));

  const id = new URL(pagina.url).pathname.replace(/^\/evento\//, "").replace(/\/$/, "");
  const evento: EventoLeido = {
    idExterno: id,
    nombre,
    categoria: clase.categoria,
    generoOriginal: clase.genero,
    descripcion,
    fechaInicio: fechas.inicio,
    fechaFin: fechas.fin,
    hora: fechas.hora,
    recinto,
    sectores,
    precioBaseMin: gratis ? 0 : null,
    agotado: sectores.length > 0 && sectores.every((s) => s.agotado) ? true : false,
    url: pagina.url,
    imagenUrl: meta($, "og:image"),
  };
  return { eventos: [evento] };
}

export const PORTALTICKETS: FuentePorPaginas = {
  id: "portaltickets",
  listar,
  leer,
  pausaMs: 2000,
  // Son cientos: la primera carga se reparte en varias corridas.
  limitePorCorrida: 150,
};

export const sincronizarPortalTickets = (opciones?: OpcionesPorPaginas) => sincronizarPorPaginas(PORTALTICKETS, opciones);
