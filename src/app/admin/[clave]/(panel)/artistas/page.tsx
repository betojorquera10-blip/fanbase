import Link from "next/link";
import { exigirSesion } from "@/lib/admin/sesion";
import { listarArtistasPanel } from "@/lib/admin/artistas";
import { borrarArtistaAccion, visibilidadArtistaAccion } from "../acciones";
import { AccionesFila } from "../componentes";

const AVISOS: Record<string, string> = { editado: "Cambios guardados." };

export default async function Artistas({ params, searchParams }: PageProps<"/admin/[clave]/artistas">) {
  const { clave } = await params;
  await exigirSesion(clave);
  const { listo } = await searchParams;
  const artistas = await listarArtistasPanel();

  return (
    <>
      <section className="adm-titulo adm-titulo-con-boton">
        <div>
          <h1>Artistas</h1>
          <p className="muted">Artistas por descubrir: cada uno tiene su ficha pública con fotos, videos y conciertos, y aparece en la portada.</p>
        </div>
        <Link className="primary" href={`/admin/${clave}/artistas/nuevo`}>+ Nuevo artista</Link>
      </section>
      {typeof listo === "string" && AVISOS[listo] && <div className="adm-aviso">✓ {AVISOS[listo]}</div>}

      {artistas.length === 0 ? (
        <div className="empty">Todavía no hay artistas.</div>
      ) : (
        <div className="adm-lista">
          {artistas.map((a) => (
            <div key={a.id} className={`adm-item ${a.visible ? "" : "adm-inactiva"}`}>
              <div className="adm-item-foto">
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del panel */}
                {a.imagen ? <img src={a.imagen} alt="" /> : <span>Artista</span>}
              </div>
              <div className="adm-item-texto">
                <strong>{a.nombre}</strong>
                <span className="muted">{a.estilos.join(", ")} · {a.comuna}</span>
                <span className="muted">
                  {a.proximos ? `${a.proximos} ${a.proximos === 1 ? "concierto próximo" : "conciertos próximos"}` : "Sin conciertos próximos"}
                  {" · "}
                  <a href={`/artistas/${a.slug}`} target="_blank" rel="noopener">Ver ficha ↗</a>
                  {!a.visible && " · Oculto"}
                </span>
              </div>
              <AccionesFila
                visible={a.visible}
                nombre={a.nombre}
                editar={`/admin/${clave}/artistas/${a.id}`}
                onVisible={visibilidadArtistaAccion.bind(null, clave, a.id)}
                onBorrar={borrarArtistaAccion.bind(null, clave, a.id)}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// Herramienta interna: puede esperar a la base de datos al cargar.
export const instant = false;
