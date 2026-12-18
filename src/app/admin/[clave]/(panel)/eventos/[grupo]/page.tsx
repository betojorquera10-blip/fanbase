import { notFound } from "next/navigation";
import { exigirSesion } from "@/lib/admin/sesion";
import { generosConocidos, leerEvento, lugaresConocidos } from "@/lib/admin/manuales";
import { opcionesArtistas } from "@/lib/admin/artistas";
import { FormularioEvento } from "../formulario-evento";

export default async function EditarEvento({ params }: PageProps<"/admin/[clave]/eventos/[grupo]">) {
  const { clave, grupo } = await params;
  await exigirSesion(clave);
  const [evento, generos, lugares, artistas] = await Promise.all([leerEvento(grupo), generosConocidos(), lugaresConocidos(), opcionesArtistas()]);
  if (!evento) notFound();
  return (
    <>
      <section className="adm-titulo">
        <h1>Editar evento</h1>
        <p className="muted">{evento.nombre}</p>
      </section>
      <FormularioEvento inicial={evento} grupo={grupo} generos={generos} lugares={lugares} artistas={artistas} />
    </>
  );
}

// Herramienta interna: puede esperar a la base de datos al cargar.
export const instant = false;
