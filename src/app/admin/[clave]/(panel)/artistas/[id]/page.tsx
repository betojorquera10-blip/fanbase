import { notFound } from "next/navigation";
import { exigirSesion } from "@/lib/admin/sesion";
import { generosConocidos } from "@/lib/admin/manuales";
import { eventosDelArtista, leerArtista } from "@/lib/admin/artistas";
import { FormularioArtista } from "../formulario-artista";
import { ConciertosArtista } from "../conciertos-artista";

export default async function EditarArtista({ params, searchParams }: PageProps<"/admin/[clave]/artistas/[id]">) {
  const { clave, id } = await params;
  await exigirSesion(clave);
  const { listo } = await searchParams;
  const n = Number(id);
  const valido = Number.isInteger(n) && n > 0;
  const [artista, generos, eventos] = await Promise.all([valido ? leerArtista(n) : null, generosConocidos(), valido ? eventosDelArtista(n) : []]);
  if (!artista) notFound();
  return (
    <>
      <section className="adm-titulo">
        <h1>Editar artista</h1>
        <p className="muted">
          {artista.datos.nombre} · Ficha pública: <a href={`/artistas/${artista.slug}`} target="_blank" rel="noopener">/artistas/{artista.slug} ↗</a>
        </p>
      </section>
      {listo === "creado" && <div className="adm-aviso">✓ Artista publicado. Ahora puedes vincular sus conciertos más abajo.</div>}
      <FormularioArtista inicial={artista.datos} id={n} generos={generos} />
      <ConciertosArtista artistaId={n} eventos={eventos} />
    </>
  );
}

// Herramienta interna: puede esperar a la base de datos al cargar.
export const instant = false;
