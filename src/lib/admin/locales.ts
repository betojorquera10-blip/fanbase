// Lugares de las ticketeras vinculados a un local del panel. Cada ticketera
// escribe el lugar a su manera ("La Batuta", "Bar La Batuta - Ñuñoa"); al
// vincularlos, sus eventos salen en la ficha del local y en el filtro
// «Local o recinto» de la portada. Los que se llaman igual que el local (sin
// tildes ni mayúsculas) y están en la misma región se unen solos.

import { prisma } from "@/lib/db";
import { hoyEnChile } from "@/lib/fechas";
import { nombreClave } from "@/lib/lugares";
import { resolverLocales } from "@/lib/bares";

export interface RecintoPanel {
  id: number;
  nombre: string;
  comuna: string;
  direccion: string | null;
  proximos: number; // eventos visibles que no han pasado
  automatico: boolean; // unido por el nombre, sin vínculo guardado
  otroLocal: string | null; // en la búsqueda: si ya es de otro local
}

const MAX_RESULTADOS = 15;

async function contarProximos(ids: number[]) {
  if (ids.length === 0) return new Map<number, number>();
  const hoy = hoyEnChile();
  const filas = await prisma.evento.groupBy({
    by: ["recintoId"],
    where: { recintoId: { in: ids }, activo: true, OR: [{ fechaFin: { gte: hoy } }, { fechaFin: null, fechaInicio: { gte: hoy } }] },
    _count: { _all: true },
  });
  return new Map(filas.map((f) => [f.recintoId!, f._count._all]));
}

export async function recintosDelLocalPanel(barId: number): Promise<RecintoPanel[]> {
  const [resolver, recintos] = await Promise.all([
    resolverLocales(),
    prisma.recinto.findMany({ where: { OR: [{ barId }, { barId: null }] }, orderBy: { nombre: "asc" } }),
  ]);
  // Un local oculto o de ejemplo no se une solo con nadie: ahí cuentan solo los vinculados.
  const delLocal = recintos.filter((r) => r.barId === barId || resolver(r)?.id === barId);
  const proximos = await contarProximos(delLocal.map((r) => r.id));
  return delLocal.map((r) => ({
    id: r.id,
    nombre: r.nombre,
    comuna: r.comuna,
    direccion: r.direccion,
    proximos: proximos.get(r.id) ?? 0,
    automatico: r.barId == null,
    otroLocal: null,
  }));
}

// Recintos cuyo nombre contiene el texto (sin tildes ni mayúsculas), menos los
// que ya son de este local. Primero los que tienen eventos próximos.
export async function buscarRecintos(barId: number, texto: string): Promise<{ recintos: RecintoPanel[]; error?: string }> {
  const t = nombreClave(texto);
  if (t.length < 3) return { recintos: [], error: "Escribe al menos 3 letras." };
  const [resolver, recintos] = await Promise.all([
    resolverLocales(),
    prisma.recinto.findMany({ include: { bar: { select: { nombre: true } } } }),
  ]);
  const candidatos = recintos.filter((r) => nombreClave(r.nombre).includes(t) && r.barId !== barId && resolver(r)?.id !== barId);
  const proximos = await contarProximos(candidatos.map((r) => r.id));
  const lista = candidatos
    .map((r) => ({
      id: r.id,
      nombre: r.nombre,
      comuna: r.comuna,
      direccion: r.direccion,
      proximos: proximos.get(r.id) ?? 0,
      automatico: false,
      otroLocal: r.bar?.nombre ?? resolver(r)?.nombre ?? null,
    }))
    .sort((a, b) => b.proximos - a.proximos || a.nombre.localeCompare(b.nombre, "es"));
  return { recintos: lista.slice(0, MAX_RESULTADOS) };
}

export async function vincularRecinto(recintoId: number, barId: number | null) {
  await prisma.recinto.update({ where: { id: recintoId }, data: { barId } });
}

export async function existeRecinto(id: number) {
  return (await prisma.recinto.count({ where: { id } })) > 0;
}
