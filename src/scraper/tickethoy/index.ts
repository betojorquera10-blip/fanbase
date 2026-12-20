// ============================================================================
// TicketHoy Santiago (scl.tickethoy.com) — SIN IA. Vende las entradas de La
// Batuta y otros locales chicos. Su robots.txt permite leer todo el sitio.
//
// LISTADO: /search-home (el mismo pedido que hace su portada) devuelve en JSON
//   todos los eventos a la venta, con su categoría, dirección y fecha.
// DETALLE: la página de cada evento trae el nombre, la descripción, las
//   funciones ("Viernes 8 de Enero 23:00 hs.", sin año) con los precios por
//   tipo de entrada ("CLP $8.000,00 + CLP $1.040,00 *" = precio + cargo), y el
//   lugar con dirección, comuna y coordenadas.
// ============================================================================

import * as cheerio from "cheerio";
import { hoyEnChile, normalizar, sumarDias } from "@/lib/fechas";
import { clasificar } from "@/scraper/clasificar";
import { descargarHtml } from "@/scraper/http";
import { meta, textoPlano } from "@/scraper/extraer";
import { sincronizarPorPaginas, type EventoLeido, type FuentePorPaginas, type OpcionesPorPaginas, type PaginaListada, type ResultadoPagina, type SectorLeido } from "@/scraper/paginas";

const SITIO = "https://scl.tickethoy.com";

interface EventoListado {
  id: number;
  tipoEvento: string; // "evento" (también hay paquetes)
  eventoSlug: string;
  categoriaSlug: string; // "entradas-musica"
  Fecha_Publicar: string; // fecha y hora de la función: "2026-12-25 23:00:00"
}

async function listar(urlListado: string): Promise<PaginaListada[]> {
  const datos = JSON.parse(await descargarHtml(urlListado)) as EventoListado[];
  if (!Array.isArray(datos)) throw new Error("El listado de TicketHoy no vino como lista: puede que cambiaron su sitio.");
  const hoy = hoyEnChile();
  return datos
    .filter((e) => e.tipoEvento === "evento" && e.eventoSlug && e.categoriaSlug)
    // La fecha puede venir vacía en eventos con varias funciones: esos se miran en el detalle.
    .filter((e) => !e.Fecha_Publicar || e.Fecha_Publicar.slice(0, 10) >= hoy)
    .map((e) => ({ url: `${SITIO}/${e.categoriaSlug}/${e.eventoSlug}`, categoria: e.categoriaSlug.replace(/^entradas-/, "") }));
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];

// "Viernes 8 de Enero 23:00 hs." → { fecha: "2027-01-08", hora: "23:00" }. No
// trae el año: es el próximo en que ese día cae en ese día de la semana.
export function leerFuncion(texto: string, hoy = hoyEnChile()): { fecha: string; hora: string | null } | null {
  const m = normalizar(texto).match(/(?:(\p{L}+)\s+)?(\d{1,2})\s+de\s+(\p{L}+)(?:\s+(\d{1,2}):(\d{2}))?/u);
  if (!m) return null;
  const [, diaSemana, dia, mesTexto, hh, mm] = m;
  const mes = MESES.indexOf(mesTexto);
  if (mes < 0) return null;
  const anio = Number(hoy.slice(0, 4));
  const candidatos = [anio - 1, anio, anio + 1]
    .map((a) => `${a}-${String(mes + 1).padStart(2, "0")}-${dia.padStart(2, "0")}`)
    .filter((f) => !Number.isNaN(Date.parse(`${f}T12:00:00Z`)) && new Date(`${f}T12:00:00Z`).toJSON().slice(0, 10) === f);
  const calzaDia = (f: string) => !diaSemana || !DIAS.includes(diaSemana) || DIAS[new Date(`${f}T12:00:00Z`).getUTCDay()] === diaSemana;
  // Primero el que calza con el día de la semana y no pasó hace más de un día.
  const fecha =
    candidatos.find((f) => calzaDia(f) && f >= sumarDias(hoy, -1)) ??
    candidatos.find((f) => f >= sumarDias(hoy, -1)) ??
    null;
  if (!fecha) return null;
  return { fecha, hora: hh ? `${hh.padStart(2, "0")}:${mm}` : null };
}

// "8.000,00" → 8000
const pesos = (t: string) => Math.round(Number(t.replace(/\./g, "").replace(",", ".")));

function leerSector(nombre: string, valor: string): SectorLeido | null {
  const montos = [...valor.matchAll(/\$\s*([\d.]+(?:,\d+)?)/g)].map((x) => pesos(x[1]));
  if (montos.length === 0 || montos.some((n) => !Number.isFinite(n))) return null;
  const [precio, cargo] = montos;
  return {
    nombre: nombre || "Entrada",
    precio,
    cargo: cargo ?? null,
    total: cargo != null ? precio + cargo : precio,
    agotado: /agotad/i.test(`${nombre} ${valor}`) ? true : null,
  };
}

function leer(html: string, pagina: { url: string; categoria: string | null }): ResultadoPagina {
  const $ = cheerio.load(html);
  const id = $("#Id_Evento").attr("value");
  const nombre = $(".espectaculo-info .title-section h3").first().text().replace(/\s+/g, " ").trim();
  if (!id || !nombre) return { omitir: "sin datos de evento (¿cambió la página?)" };

  // Lugar: "<strong>La Batuta</strong><br/>Jorge Washington 52, Ñuñoa.<br/>56-2-...".
  const info = $(".gMapInfo").first();
  const nombreLugar = info.find(".gMapName").text().trim() || $(".ubicacion-text").first().text().trim();
  const lineas = (info.html() ?? "")
    .split(/<br\s*\/?>/i)
    // De cada tramo, su primera línea con texto (el teléfono viene en la línea siguiente).
    .map((l) => cheerio.load(`<div>${l}</div>`)("div").text().split("\n").map((x) => x.trim()).find(Boolean) ?? "")
    .filter(Boolean);
  const lineaDireccion = lineas[1] ?? "";
  const coma = lineaDireccion.lastIndexOf(",");
  const direccion = coma > 0 ? lineaDireccion.slice(0, coma).trim() : lineaDireccion.replace(/\.$/, "").trim() || null;
  const comuna = coma > 0 ? lineaDireccion.slice(coma + 1).replace(/\.$/, "").trim() : "";
  const latitud = Number($("#ShowMapGeoCodeLat").attr("value"));
  const longitud = Number($("#ShowMapGeoCodeLng").attr("value"));

  // Algunas páginas repiten el texto dos veces seguidas: se deja una.
  const textoInfo = textoPlano($(".informacion.text .content").first().html());
  const mitad = textoInfo ? Math.floor(textoInfo.length / 2) : 0;
  const descripcion = textoInfo && textoInfo.slice(0, mitad).trim() === textoInfo.slice(mitad).trim() ? textoInfo.slice(0, mitad).trim() : textoInfo;
  const clase = clasificar([], pagina.categoria ?? "", nombre, `${descripcion ?? ""} ${nombreLugar}`);
  if ("omitir" in clase) return clase;

  // Funciones: un <h4> con la fecha y, debajo, su tabla de precios.
  const funciones: { fecha: string; hora: string | null; sectores: SectorLeido[] }[] = [];
  $("#fechas-acc h4").each((_, h4) => {
    const cuando = leerFuncion($(h4).text());
    if (!cuando) return;
    const sectores: SectorLeido[] = [];
    $(h4).next(".content").find("tr").each((__, tr) => {
      const celdas = $(tr).find("td");
      const s = leerSector(celdas.eq(0).text().replace(/\s+/g, " ").trim(), celdas.eq(1).text());
      if (s) sectores.push(s);
    });
    funciones.push({ ...cuando, sectores });
  });
  if (funciones.length === 0) return { omitir: "sin fecha" };

  const recinto = nombreLugar
    ? {
        nombre: nombreLugar,
        comuna,
        direccion,
        latitud: Number.isFinite(latitud) && latitud !== 0 ? latitud : null,
        longitud: Number.isFinite(longitud) && longitud !== 0 ? longitud : null,
      }
    : null;
  const imagen = meta($, "og:image");

  const eventos: EventoLeido[] = funciones.map((f) => ({
    // Con una función, el número del evento; con varias, uno por fecha.
    idExterno: funciones.length === 1 ? id : `${id}/${f.fecha}${f.hora ? `-${f.hora}` : ""}`,
    nombre,
    categoria: clase.categoria,
    categoriaFuente: pagina.categoria,
    generoOriginal: clase.genero,
    descripcion,
    fechaInicio: f.fecha,
    fechaFin: f.fecha,
    hora: f.hora,
    recinto,
    sectores: f.sectores,
    agotado: f.sectores.length > 0 && f.sectores.every((s) => s.agotado) ? true : /agotad/i.test($(".central").text()) ? true : false,
    url: pagina.url,
    imagenUrl: imagen,
  }));
  return { eventos };
}

export const TICKETHOY: FuentePorPaginas = {
  id: "tickethoy",
  listar,
  leer,
  pausaMs: 1500,
  limitePorCorrida: 100,
};

export const sincronizarTicketHoy = (opciones?: OpcionesPorPaginas) => sincronizarPorPaginas(TICKETHOY, opciones);
