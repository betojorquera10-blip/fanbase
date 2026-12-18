import { exigirSesion } from "@/lib/admin/sesion";
import { generosConocidos, lugaresConocidos } from "@/lib/admin/manuales";
import { EVENTO_VACIO } from "@/lib/admin/opciones";
import { opcionesArtistas } from "@/lib/admin/artistas";
import { FormularioEvento } from "../formulario-evento";

export default async function NuevoEvento({ params, searchParams }: PageProps<"/admin/[clave]/eventos/nuevo">) {
  await exigirSesion((await params).clave);
  const [generos, lugares, artistas] = await Promise.all([generosConocidos(), lugaresConocidos(), opcionesArtistas()]);
  // Desde la ficha de un artista («+ Crear concierto») llega ?artista=<id>.
  const { artista: pedido } = await searchParams;
  const artista = artistas.find((a) => String(a.id) === pedido);
  const inicial = artista ? { ...EVENTO_VACIO, artistaId: artista.id, artista: artista.nombre } : EVENTO_VACIO;
  return (
    <>
      <section className="adm-titulo">
        <h1>Nuevo evento</h1>
        <p className="muted">Los campos con * son obligatorios.</p>
      </section>
      <FormularioEvento inicial={inicial} grupo={null} generos={generos} lugares={lugares} artistas={artistas} />
    </>
  );
}

// Herramienta interna: puede esperar a la base de datos al cargar.
export const instant = false;
