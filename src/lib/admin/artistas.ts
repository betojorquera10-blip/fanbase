// Artistas por descubrir: fichas cargadas desde el panel de administración.
//
// Cada artista tiene su ficha pública en /artistas/<slug>, con galería de
// fotos, videos de YouTube, conciertos vinculados (eventos de la cartelera,
// manuales o de ticketeras) y un historial de conciertos antiguos.

import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { hoyEnChile } from "@/lib/fechas";
import { REGIONES, ubicarComuna } from "@/lib/regiones";
import { esTarifa, idYoutube, leerFoco, MAX_FOTOS_GALERIA, MAX_FRASE, MAX_VIDEOS, slugDe, TARIFAS } from "@/lib/artistas-comun";
import { borrarFotosSinUso, type Errores } from "@/lib/admin/manuales";
import { FUENTE_MANUAL } from "@/lib/admin/opciones";

export interface DatosArtista {
  nombre: string;
  estilos: string; // "Rock, Indie": se guarda como lista
  region: string;
  comuna: string;
  frase: string;
  propuesta: string;
  imagenUrl: string;
  imagenFoco: string; // "x y" en %; "" = centro
  instagram: string;
  spotify: string;
  youtube: string;
  tiktok: string;
  sitioWeb: string;
  contacto: string;
  tarifas: string[]; // ids de TARIFAS
  fotos: string[];
  videos: string[];
  historial: { fecha: string; lugar: string; comuna: string; descripcion: string; imagenUrl: string }[];
  integrantes: Integrante[];
  visible: boolean;
}

// En la ficha pública solo salen foto, nombre, instrumentos y período.
export interface Integrante {
  nombre: string;
  fotoUrl: string;
  instrumentos: string; // "Guitarra, Voz": se guarda como lista
  equipos: string;
  telefonos: string;
  correo: string;
  linkedin: string;
  activo: boolean;
  desde: string; // "YYYY-MM-DD" o ""
  hasta: string; // "YYYY-MM-DD" o ""; con activo no se usa (hasta el día de hoy)
}



const limpio = (t: string | undefined | null) => (t ?? "").trim();
const oNulo = (t: string | undefined | null) => limpio(t) || null;
const esLink = (t: string) => /^https?:\/\/\S+\.\S+/.test(t);
const esFecha = (t: string) => /^\d{4}-\d{2}-\d{2}$/.test(t) && new Date(`${t}T12:00:00Z`).toJSON()?.slice(0, 10) === t;
const separarEstilos = (t: string) => [...new Set(t.split(",").map((x) => x.trim()).filter(Boolean))];
const esCorreo = (t: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);

// Filas vacías (ej. un video agregado y no completado) no se validan ni se guardan.
export function limpiarArtista(d: DatosArtista): DatosArtista {
  return {
    ...d,
    fotos: d.fotos.filter(Boolean),
    videos: d.videos.map(limpio).filter(Boolean),
    historial: d.historial.filter((h) => limpio(h.fecha) || limpio(h.lugar) || limpio(h.descripcion) || h.imagenUrl),
    integrantes: d.integrantes.filter((x) =>
      [x.nombre, x.fotoUrl, x.instrumentos, x.equipos, x.telefonos, x.correo, x.linkedin, x.desde, x.hasta].some((t) => limpio(t)),
    ),
  };
}

export function validarArtista(d: DatosArtista): Errores {
  const errores: Errores = [];
  const hoy = hoyEnChile();
  if (!limpio(d.nombre)) errores.push("Escribe el nombre del artista o banda.");
  else if (!slugDe(d.nombre)) errores.push("El nombre debe tener al menos una letra o número.");
  if (separarEstilos(d.estilos).length === 0) errores.push("Escribe al menos un estilo de música (ej. Rock, Folk).");
  const r = REGIONES.find((x) => x.nombre === d.region);
  if (!r) errores.push("Elige la región.");
  else if (!r.comunas.includes(d.comuna)) errores.push("Elige la comuna.");
  if (limpio(d.frase).length > MAX_FRASE) errores.push(`La frase corta tiene ${limpio(d.frase).length} letras: el máximo es ${MAX_FRASE}.`);
  for (const [campo, nombre] of [["spotify", "Spotify"], ["youtube", "YouTube"], ["sitioWeb", "sitio web"]] as const) {
    if (limpio(d[campo]) && !esLink(limpio(d[campo]))) errores.push(`El link de ${nombre} debe empezar con https://`);
  }
  if (d.imagenFoco && !leerFoco(d.imagenFoco)) errores.push("El encuadre de la foto principal no es válido: vuelve a elegirlo.");
  if (d.tarifas.some((t) => !esTarifa(t))) errores.push("Una de las tarifas marcadas no existe: vuelve a marcarlas.");
  if (d.fotos.length > MAX_FOTOS_GALERIA) errores.push(`La galería admite hasta ${MAX_FOTOS_GALERIA} fotos.`);
  if (d.videos.length > MAX_VIDEOS) errores.push(`Se pueden mostrar hasta ${MAX_VIDEOS} videos.`);
  d.videos.forEach((v, i) => {
    if (!idYoutube(v)) errores.push(`El video ${i + 1} no es un link de YouTube (ej. https://www.youtube.com/watch?v=...).`);
  });
  d.historial.forEach((h, i) => {
    const n = `concierto anterior ${i + 1}`;
    if (!esFecha(h.fecha)) errores.push(`Elige la fecha del ${n}.`);
    else if (h.fecha > hoy) errores.push(`La fecha del ${n} todavía no llega: los próximos conciertos se cargan como evento.`);
    if (!limpio(h.lugar)) errores.push(`Escribe dónde fue el ${n}.`);
  });
  d.integrantes.forEach((x, i) => {
    const n = limpio(x.nombre) ? `de ${limpio(x.nombre)}` : `del integrante ${i + 1}`;
    if (!limpio(x.nombre)) errores.push(`Escribe el nombre del integrante ${i + 1}.`);
    if (limpio(x.correo) && !esCorreo(limpio(x.correo))) errores.push(`El correo ${n} no es válido.`);
    if (limpio(x.linkedin) && !esLink(limpio(x.linkedin))) errores.push(`El LinkedIn ${n} debe ser un link que empiece con https://`);
    if (limpio(x.desde) && !esFecha(x.desde)) errores.push(`La fecha de ingreso ${n} no es válida.`);
    else if (x.desde > hoy) errores.push(`La fecha de ingreso ${n} todavía no llega.`);
    if (!x.activo && limpio(x.hasta)) {
      if (!esFecha(x.hasta)) errores.push(`La fecha de salida ${n} no es válida.`);
      else if (x.hasta > hoy) errores.push(`La fecha de salida ${n} todavía no llega: mientras siga en el grupo, déjalo como integrante activo.`);
      else if (esFecha(x.desde) && x.hasta < x.desde) errores.push(`La fecha de salida ${n} es anterior a su fecha de ingreso.`);
    }
  });
  return errores;
}

function datosTabla(d: DatosArtista) {
  return {
    nombre: limpio(d.nombre),
    estilos: separarEstilos(d.estilos),
    comuna: ubicarComuna(d.comuna).comuna ?? d.comuna,
    frase: oNulo(d.frase),
    propuesta: oNulo(d.propuesta),
    imagenUrl: oNulo(d.imagenUrl),
    imagenFoco: limpio(d.imagenUrl) ? oNulo(d.imagenFoco) : null,
    instagram: oNulo(d.instagram),
    spotify: oNulo(d.spotify),
    youtube: oNulo(d.youtube),
    tiktok: oNulo(d.tiktok),
    sitioWeb: oNulo(d.sitioWeb),
    contacto: oNulo(d.contacto),
    tarifas: TARIFAS.filter((t) => d.tarifas.includes(t.id)).map((t) => t.id),
    activo: d.visible,
  };
}

// La dirección de la ficha: el nombre, y si ya existe, con -2, -3...
async function slugLibre(nombre: string, tx: Prisma.TransactionClient): Promise<string> {
  const base = slugDe(nombre);
  const usados = new Set((await tx.artista.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((a) => a.slug));
  if (!usados.has(base)) return base;
  let n = 2;
  while (usados.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export async function guardarArtista(d: DatosArtista, id?: number): Promise<number> {
  const medios = [
    ...d.fotos.map((url, orden) => ({ tipo: "foto", url, orden })),
    ...d.videos.map((url, orden) => ({ tipo: "video", url, orden })),
  ];
  const historial = d.historial.map((h) => ({
    fecha: h.fecha,
    lugar: limpio(h.lugar),
    comuna: oNulo(h.comuna),
    descripcion: oNulo(h.descripcion),
    imagenUrl: oNulo(h.imagenUrl),
  }));
  const integrantes = d.integrantes.map((x, orden) => ({
    nombre: limpio(x.nombre),
    fotoUrl: oNulo(x.fotoUrl),
    instrumentos: separarEstilos(x.instrumentos),
    equipos: oNulo(x.equipos),
    telefonos: oNulo(x.telefonos),
    correo: oNulo(x.correo),
    linkedin: oNulo(x.linkedin),
    activo: x.activo,
    desde: oNulo(x.desde),
    hasta: x.activo ? null : oNulo(x.hasta), // activo = hasta el día de hoy
    orden,
  }));
  const hijos = { medios: { create: medios }, historial: { create: historial }, integrantes: { create: integrantes } };
  const guardado = await prisma.$transaction(async (tx) => {
    if (id == null) {
      const a = await tx.artista.create({ data: { ...datosTabla(d), slug: await slugLibre(d.nombre, tx), ...hijos } });
      return a.id;
    }
    // Se reemplazan galería, historial e integrantes completos: así agregar, quitar u ordenar es simple.
    await tx.artistaMedio.deleteMany({ where: { artistaId: id } });
    await tx.artistaHistorial.deleteMany({ where: { artistaId: id } });
    await tx.artistaIntegrante.deleteMany({ where: { artistaId: id } });
    await tx.artista.update({ where: { id }, data: { ...datosTabla(d), ...hijos } });
    return id;
  }, { timeout: 20_000, maxWait: 10_000 });
  await borrarFotosSinUso();
  return guardado;
}

export async function existeArtista(id: number): Promise<boolean> {
  return (await prisma.artista.count({ where: { id } })) > 0;
}

export async function listarArtistasPanel() {
  const hoy = hoyEnChile();
  const artistas = await prisma.artista.findMany({
    orderBy: { nombre: "asc" },
    include: { eventos: { where: { activo: true, OR: [{ fechaFin: { gte: hoy } }, { fechaFin: null, fechaInicio: { gte: hoy } }] }, select: { id: true } } },
  });
  return artistas.map((a) => ({
    id: a.id,
    slug: a.slug,
    nombre: a.nombre,
    estilos: a.estilos,
    comuna: a.comuna,
    imagen: a.imagenUrl,
    proximos: a.eventos.length,
    visible: a.activo,
  }));
}

// Para elegir el artista en el formulario de eventos.
export async function opcionesArtistas() {
  return prisma.artista.findMany({ orderBy: { nombre: "asc" }, select: { id: true, nombre: true } });
}

export async function leerArtista(id: number): Promise<{ datos: DatosArtista; slug: string } | null> {
  const a = await prisma.artista.findUnique({
    where: { id },
    include: { medios: { orderBy: { orden: "asc" } }, historial: { orderBy: { fecha: "desc" } }, integrantes: { orderBy: { orden: "asc" } } },
  });
  if (!a) return null;
  const lugar = ubicarComuna(a.comuna);
  return {
    slug: a.slug,
    datos: {
      nombre: a.nombre,
      estilos: a.estilos.join(", "),
      region: lugar.region ?? "",
      comuna: lugar.comuna ?? a.comuna,
      frase: a.frase ?? "",
      propuesta: a.propuesta ?? "",
      imagenUrl: a.imagenUrl ?? "",
      imagenFoco: a.imagenFoco ?? "",
      instagram: a.instagram ?? "",
      spotify: a.spotify ?? "",
      youtube: a.youtube ?? "",
      tiktok: a.tiktok ?? "",
      sitioWeb: a.sitioWeb ?? "",
      contacto: a.contacto ?? "",
      tarifas: a.tarifas,
      fotos: a.medios.filter((m) => m.tipo === "foto").map((m) => m.url),
      videos: a.medios.filter((m) => m.tipo === "video").map((m) => m.url),
      historial: a.historial.map((h) => ({
        fecha: h.fecha,
        lugar: h.lugar,
        comuna: h.comuna ?? "",
        descripcion: h.descripcion ?? "",
        imagenUrl: h.imagenUrl ?? "",
      })),
      integrantes: a.integrantes.map((x) => ({
        nombre: x.nombre,
        fotoUrl: x.fotoUrl ?? "",
        instrumentos: x.instrumentos.join(", "),
        equipos: x.equipos ?? "",
        telefonos: x.telefonos ?? "",
        correo: x.correo ?? "",
        linkedin: x.linkedin ?? "",
        activo: x.activo,
        desde: x.desde ?? "",
        hasta: x.hasta ?? "",
      })),
      visible: a.activo,
    },
  };
}

export async function cambiarVisibilidadArtista(id: number, visible: boolean) {
  await prisma.artista.updateMany({ where: { id }, data: { activo: visible } });
}

// Los eventos vinculados quedan sin artista (no se borran).
export async function borrarArtista(id: number) {
  await prisma.artista.deleteMany({ where: { id } });
  await borrarFotosSinUso();
}

// ── Conciertos vinculados ───────────────────────────────────────────────

const seleccionEvento = {
  id: true, nombre: true, fechaInicio: true, fechaFin: true, hora: true, activo: true, fuenteId: true, idExterno: true, url: true,
  fuente: { select: { nombre: true } },
  recinto: { select: { nombre: true, comuna: true } },
} satisfies Prisma.EventoSelect;
type FilaEvento = Prisma.EventoGetPayload<{ select: typeof seleccionEvento }>;

// Las funciones de un mismo evento (como las agrupa la cartelera) van juntas.
const claveGrupo = (e: Pick<FilaEvento, "fuenteId" | "idExterno" | "url" | "nombre">) =>
  e.fuenteId === FUENTE_MANUAL.id ? `${e.fuenteId}|${e.idExterno.split("/")[0]}` : `${e.fuenteId}|${e.url}|${e.nombre}`;

function agrupar(filas: FilaEvento[]) {
  const grupos = new Map<string, FilaEvento[]>();
  for (const e of filas) grupos.set(claveGrupo(e), [...(grupos.get(claveGrupo(e)) ?? []), e]);
  return [...grupos.values()].map((fs) => {
    const e = fs[0];
    const manual = e.fuenteId === FUENTE_MANUAL.id;
    return {
      id: e.id,
      nombre: e.nombre,
      fechas: fs.map((f) => f.fechaInicio).filter((f): f is string => Boolean(f)),
      lugar: e.recinto ? `${e.recinto.nombre} · ${e.recinto.comuna}` : "",
      fuente: manual ? "Evento manual" : e.fuente.nombre,
      grupoManual: manual ? e.idExterno.split("/")[0] : null,
      visible: e.activo,
    };
  });
}

export async function eventosDelArtista(artistaId: number) {
  const filas = await prisma.evento.findMany({
    where: { fichaArtistaId: artistaId },
    select: seleccionEvento,
    orderBy: [{ fechaInicio: "desc" }, { hora: "asc" }],
  });
  return agrupar(filas);
}

// Eventos de la cartelera (de cualquier fuente) para vincular, por nombre o artista.
export async function buscarEventosParaVincular(artistaId: number, texto: string) {
  const t = texto.trim();
  if (t.length < 3) return [];
  const filas = await prisma.evento.findMany({
    where: {
      OR: [{ fichaArtistaId: null }, { fichaArtistaId: { not: artistaId } }],
      AND: [{ OR: [{ nombre: { contains: t, mode: "insensitive" } }, { artista: { contains: t, mode: "insensitive" } }] }],
    },
    select: seleccionEvento,
    orderBy: [{ fechaInicio: "desc" }],
    take: 60,
  });
  return agrupar(filas).slice(0, 15);
}

// Vincula o suelta todas las funciones del evento al que pertenece `eventoId`.
export async function vincularEvento(eventoId: number, artistaId: number | null) {
  const e = await prisma.evento.findUnique({ where: { id: eventoId }, select: { fuenteId: true, idExterno: true, url: true, nombre: true } });
  if (!e) return;
  const mismoGrupo: Prisma.EventoWhereInput =
    e.fuenteId === FUENTE_MANUAL.id
      ? { fuenteId: e.fuenteId, idExterno: { startsWith: `${e.idExterno.split("/")[0]}/` } }
      : { fuenteId: e.fuenteId, url: e.url, nombre: e.nombre };
  await prisma.evento.updateMany({ where: mismoGrupo, data: { fichaArtistaId: artistaId } });
}

export type EventoVinculado = Awaited<ReturnType<typeof eventosDelArtista>>[number];
