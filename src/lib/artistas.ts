// Artistas por descubrir, tal como los muestra el sitio: tarjetas de la
// portada y ficha pública (/artistas/<slug>). Se cargan desde el panel
// (src/lib/admin/artistas.ts).

import { prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { hoyEnChile } from "@/lib/fechas";
import { ubicarComuna } from "@/lib/regiones";
import { idYoutube, periodoIntegrante, posicionFoco } from "@/lib/artistas-comun";
import { FUENTE_MANUAL } from "@/lib/admin/opciones";
import { resolverLocales } from "@/lib/bares";
import { claveLugar } from "@/lib/lugares";

// Eventos que terminan hoy o después.
const proximos = (hoy: string): Prisma.EventoWhereInput => ({
  activo: true,
  OR: [{ fechaFin: { gte: hoy } }, { fechaFin: null, fechaInicio: { gte: hoy } }],
});

export async function listarArtistasPortada() {
  const hoy = hoyEnChile();
  const [artistas, localDe] = await Promise.all([
    prisma.artista.findMany({
      where: { activo: true },
      include: {
        eventos: {
          where: proximos(hoy),
          select: { fechaInicio: true, fechaFin: true, recinto: { select: { nombre: true, comuna: true, barId: true } } },
          orderBy: { fechaInicio: "asc" },
        },
      },
      orderBy: { creadoEn: "desc" },
    }),
    resolverLocales(),
  ]);
  return artistas.map((a) => ({
    id: a.id,
    slug: a.slug,
    nombre: a.nombre,
    estilos: a.estilos,
    // Nombre de comuna unificado y su región, para los filtros.
    ...ubicarComuna(a.comuna),
    frase: a.frase,
    imagen: a.imagenUrl,
    // Encuadre de la foto (objectPosition).
    encuadre: posicionFoco(a.imagenFoco),
    tarifas: a.tarifas,
    // Fechas y lugar de sus próximos conciertos (filtros de fecha y de lugar de la portada).
    conciertos: a.eventos.filter((e) => e.fechaInicio).map((e) => ({
      desde: e.fechaInicio!,
      hasta: e.fechaFin ?? e.fechaInicio!,
      lugar: e.recinto ? claveLugar({ nombre: e.recinto.nombre, region: ubicarComuna(e.recinto.comuna).region, localId: localDe(e.recinto)?.id }) : null,
    })),
  }));
}

export type ArtistaPortada = Awaited<ReturnType<typeof listarArtistasPortada>>[number];

export async function fichaArtista(slug: string) {
  const a = await prisma.artista.findUnique({
    where: { slug },
    include: {
      medios: { orderBy: { orden: "asc" } },
      historial: true,
      integrantes: { orderBy: { orden: "asc" } },
      eventos: {
        include: { recinto: true },
        orderBy: [{ fechaInicio: "asc" }, { hora: "asc" }],
      },
    },
  });
  if (!a || !a.activo) return null;
  const hoy = hoyEnChile();
  const termina = (e: { fechaInicio: string | null; fechaFin: string | null }) => e.fechaFin ?? e.fechaInicio ?? "";

  // Próximos: uno por evento (las funciones de un mismo evento juntas).
  const vistos = new Set<string>();
  const proximosConciertos = a.eventos
    .filter((e) => e.activo && termina(e) >= hoy)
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
      lugar: e.recinto?.nombre ?? null,
      comuna: ubicarComuna(e.recinto?.comuna).comuna ?? e.recinto?.comuna ?? null,
      gratis: e.precioBaseMin === 0 || e.precioTotalMin === 0,
      precioDesde: e.precioBaseMin ?? e.precioTotalMin,
      agotado: e.agotado,
    }));

  // Historial: los conciertos vinculados que ya pasaron (menos los manuales
  // ocultos) y los antiguos cargados a mano, del más reciente al más antiguo.
  const pasados = a.eventos
    .filter((e) => e.fechaInicio && termina(e) < hoy && (e.fuenteId !== FUENTE_MANUAL.id || e.activo))
    .map((e) => ({
      clave: `e${e.id}`,
      fecha: e.fechaInicio!,
      titulo: e.nombre,
      lugar: e.recinto?.nombre ?? null,
      comuna: ubicarComuna(e.recinto?.comuna).comuna ?? e.recinto?.comuna ?? null,
      descripcion: null as string | null,
      imagen: e.imagenUrl,
    }));
  const antiguos = a.historial.map((h) => ({
    clave: `h${h.id}`,
    fecha: h.fecha,
    titulo: null as string | null,
    lugar: h.lugar,
    comuna: h.comuna,
    descripcion: h.descripcion,
    imagen: h.imagenUrl,
  }));
  const historial = [...pasados, ...antiguos].sort((x, y) => y.fecha.localeCompare(x.fecha));

  return {
    slug: a.slug,
    nombre: a.nombre,
    estilos: a.estilos,
    comuna: ubicarComuna(a.comuna).comuna ?? a.comuna,
    frase: a.frase,
    propuesta: a.propuesta,
    imagen: a.imagenUrl,
    encuadre: posicionFoco(a.imagenFoco),
    redes: {
      instagram: a.instagram,
      tiktok: a.tiktok,
      spotify: a.spotify,
      youtube: a.youtube,
      sitioWeb: a.sitioWeb,
    },
    contacto: a.contacto,
    tarifas: a.tarifas,
    fotos: a.medios.filter((m) => m.tipo === "foto").map((m) => m.url),
    videos: a.medios.filter((m) => m.tipo === "video").map((m) => idYoutube(m.url)).filter((id): id is string => Boolean(id)),
    proximos: proximosConciertos,
    historial,
    // Solo lo público: teléfonos, correo, LinkedIn y equipos no salen del panel.
    integrantes: a.integrantes.map((x) => ({
      id: x.id,
      nombre: x.nombre,
      foto: x.fotoUrl,
      instrumentos: x.instrumentos,
      activo: x.activo,
      periodo: periodoIntegrante(x.desde, x.hasta, x.activo),
    })),
    actualizado: a.actualizadoEn.toISOString(),
  };
}

export type FichaArtista = NonNullable<Awaited<ReturnType<typeof fichaArtista>>>;

// Para el sitemap.
export async function slugsArtistas() {
  return prisma.artista.findMany({ where: { activo: true }, select: { slug: true, actualizadoEn: true } });
}
