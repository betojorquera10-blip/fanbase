import { exigirSesion } from "@/lib/admin/sesion";
import { generosConocidos } from "@/lib/admin/manuales";
import { ARTISTA_VACIO } from "@/lib/admin/opciones";
import { FormularioArtista } from "../formulario-artista";

export default async function NuevoArtista({ params }: PageProps<"/admin/[clave]/artistas/nuevo">) {
  await exigirSesion((await params).clave);
  const generos = await generosConocidos();
  return (
    <>
      <section className="adm-titulo">
        <h1>Nuevo artista</h1>
        <p className="muted">Los campos con * son obligatorios. Después de publicarlo podrás vincular sus conciertos.</p>
      </section>
      <FormularioArtista inicial={ARTISTA_VACIO} id={null} generos={generos} />
    </>
  );
}

// Herramienta interna: puede esperar a la base de datos al cargar.
export const instant = false;
