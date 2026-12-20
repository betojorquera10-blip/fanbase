// Locales (bares, restaurantes, cafés y lugares de comida). Se ingresan a mano
// desde el panel de administración (tablas bares y bares_programacion); acá se
// leen para el sitio: tarjetas de la portada y ficha pública (/locales/<slug>).

import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { DIAS_SEMANA } from "@/lib/dias";
import { hoyEnChile } from "@/lib/fechas";
import { ubicarComuna } from "@/lib/regiones";
import { nombreClave } from "@/lib/lugares";
import { posicionFoco } from "@/lib/artistas-comun";
import { FUENTE_MANUAL } from "@/lib/admin/opciones";

const programacionOrdenada = (p: { dia: string; evento: string; hora: string }[]) =>
  p
    .map((s) => ({ dia: s.dia as (typeof DIAS_SEMANA)[number], evento: s.evento, hora: s.hora }))
    .sort((x, y) => DIAS_SEMANA.indexOf(x.dia) - DIAS_SEMANA.indexOf(y.dia) || x.hora.localeCompare(y.hora));

export async function listarBares() {
  const bares = await prisma.bar.findMany({
    where: { activo: true },
    include: { programacion: true },
    orderBy: { nombre: "asc" },
  });
  return bares.map((b) => ({
    id: b.id,
    // Sin slug no tiene ficha todavía (locales de ejemplo, o anteriores a las fichas).
    slug: b.slug,
    nombre: b.nombre,
    tipo: b.tipo,
    musicaEnVivo: b.musicaEnVivo,
    imagen: b.imagenUrl,
    encuadre: posicionFoco(b.imagenFoco),
    horario: b.horario,
    telefono: b.telefono,
    comuna: b.comuna,
    direccion: b.direccion,
    genero: b.genero,
    nivelPrecio: b.nivelPrecio,
    entradaLiberada: b.entradaLiberada,
    descripcion: b.descripcion,
    instagram: b.instagram,
    sitioWeb: b.sitioWeb,
    esEjemplo: b.esEjemplo,
    // De lunes a domingo, y dentro del día por hora.
    programacion: programacionOrdenada(b.programacion),
  }));
}

export type Bar = Awaited<ReturnType<typeof listarBares>>[number];

// ── Lugares de los eventos → locales del panel ──

export interface LocalDeRecinto {
  id: number;
  slug: string | null;
  nombre: string;
}

// Devuelve una función que dice a qué local (visible y real) corresponde el
// recinto de un evento: el vinculado en el panel, o si no tiene vínculo, el
// local con el mismo nombre (sin tildes ni mayúsculas) y de la misma región.
export async function resolverLocales() {
  const bares = await prisma.bar.findMany({
    where: { activo: true, esEjemplo: false },
    select: { id: true, slug: true, nombre: true, comuna: true },
  });
  const porId = new Map(bares.map((b) => [b.id, b]));
  const porNombre = new Map<string, (typeof bares)[number][]>();
  for (const b of bares) porNombre.set(nombreClave(b.nombre), [...(porNombre.get(nombreClave(b.nombre)) ?? []), b]);
  const local = (b: (typeof bares)[number]): LocalDeRecinto => ({ id: b.id, slug: b.slug, nombre: b.nombre });

  return (r: { nombre: string; comuna: string; barId: number | null }): LocalDeRecinto | null => {
    if (r.barId != null) {
      const b = porId.get(r.barId);
      return b ? local(b) : null;
    }
    const region = ubicarComuna(r.comuna).region;
    const b = (porNombre.get(nombreClave(r.nombre)) ?? []).find((x) => !region || ubicarComuna(x.comuna).region === region);
    return b ? local(b) : null;
  };
}

// Recintos de un local: los vinculados y los que se le unen solos por nombre.
export async function recintosDelLocal(barId: number) {
  const [resolver, recintos] = await Promise.all([
    resolverLocales(),
    prisma.recinto.findMany({ where: { OR: [{ barId }, { barId: null }] }, select: { id: true, nombre: true, comuna: true, barId: true } }),
  ]);
  return recintos.filter((r) => resolver(r)?.id === barId);
}

// ── Ficha pública ──

const proximos = (hoy: string): Prisma.EventoWhereInput => ({
  activo: true,
  OR: [{ fechaFin: { gte: hoy } }, { fechaFin: null, fechaInicio: { gte: hoy } }],
});

export async function fichaLocal(slug: string) {
  const b = await prisma.bar.findUnique({ where: { slug }, include: { programacion: true } });
  if (!b || !b.activo) return null;
  const hoy = hoyEnChile();
  const recintos = await recintosDelLocal(b.id);
  const eventos = recintos.length
    ? await prisma.evento.findMany({
        where: { AND: [proximos(hoy), { recintoId: { in: recintos.map((r) => r.id) } }] },
        orderBy: [{ fechaInicio: "asc" }, { hora: "asc" }],
      })
    : [];
  // Uno por evento (las funciones de un mismo evento juntas).
  const vistos = new Set<string>();
  const proximosEventos = eventos
    .filter((e) => {
      const clave = e.fuenteId === FUENTE_MANUAL.id ? `${e.fuenteId}|${e.idExterno.split("/")[0]}` : `${e.fuenteId}|${e.url}|${e.nombre}`;
      return !vistos.has(clave) && vistos.add(clave);
    })
    .map((e) => ({
      id: e.id,
      nombre: e.nombre,
      fecha: e.fechaInicio,
      fechaFin: e.fechaFin !== e.fechaInicio ? e.fechaFin : null,
      hora: e.hora,
      categoria: e.categoria,
      gratis: e.precioBaseMin === 0 || e.precioTotalMin === 0,
      precioDesde: e.precioBaseMin ?? e.precioTotalMin,
      agotado: e.agotado,
    }));

  return {
    slug: b.slug!,
    nombre: b.nombre,
    tipo: b.tipo,
    musicaEnVivo: b.musicaEnVivo,
    genero: b.genero,
    descripcion: b.descripcion,
    comuna: ubicarComuna(b.comuna).comuna ?? b.comuna,
    direccion: b.direccion,
    imagen: b.imagenUrl,
    encuadre: posicionFoco(b.imagenFoco),
    fotos: b.fotos,
    horario: b.horario,
    telefono: b.telefono,
    instagram: b.instagram,
    sitioWeb: b.sitioWeb,
    nivelPrecio: b.nivelPrecio,
    entradaLiberada: b.entradaLiberada,
    esEjemplo: b.esEjemplo,
    programacion: programacionOrdenada(b.programacion),
    proximos: proximosEventos,
  };
}

export type FichaLocal = NonNullable<Awaited<ReturnType<typeof fichaLocal>>>;

// Para el sitemap: los locales reales con ficha.
export async function slugsLocales() {
  const bares = await prisma.bar.findMany({
    where: { activo: true, esEjemplo: false, slug: { not: null } },
    select: { slug: true, actualizadoEn: true },
  });
  return bares.map((b) => ({ slug: b.slug!, actualizadoEn: b.actualizadoEn }));
}
