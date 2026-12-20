// Ficha pública de un local (bar, restaurante, café): datos, dirección con
// mapa, horario, programación semanal, próximos eventos (los de la cartelera
// en ese lugar, de cualquier ticketera, con link al evento) y fotos.
// Se carga desde el panel de administración (Locales).

import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";
import { fichaLocal } from "@/lib/bares";
import { enlaceContacto, enlaceRed } from "@/lib/artistas-comun";
import { nombreDia } from "@/lib/dias";
import { formatearFecha } from "@/lib/fechas";
import { enlaceMapa } from "@/lib/lugares";
import { nombreTipoLocal } from "@/lib/admin/opciones";
import { permitirIndexacion } from "@/lib/indexacion";
import { Fotos } from "../../artistas/[slug]/galeria";
import { Mapa } from "./mapa";

// Igual que la portada: se guarda unos minutos y el panel la refresca al guardar.
async function cargar(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("cartelera");
  return fichaLocal(slug);
}

export async function generateMetadata({ params }: PageProps<"/locales/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const l = await cargar(slug);
  if (!l) return { title: "Local no encontrado — FanBase" };
  const tipo = nombreTipoLocal(l.tipo);
  const titulo = `${l.nombre} — ${tipo} en ${l.comuna} | FanBase`;
  const descripcion =
    l.descripcion?.slice(0, 160) ??
    `${tipo}${l.musicaEnVivo ? ` con música en vivo (${l.genero})` : ` · ${l.genero}`} en ${l.comuna}. Dirección, horario y próximos eventos en FanBase.`;
  return {
    title: titulo,
    description: descripcion,
    alternates: permitirIndexacion ? { canonical: `/locales/${l.slug}` } : undefined,
    // Los locales de ejemplo no van a Google.
    robots: l.esEjemplo ? { index: false } : undefined,
    openGraph: { title: l.nombre, description: descripcion, type: "website", siteName: "FanBase", images: l.imagen ? [l.imagen] : undefined },
  };
}

export default function PaginaLocal({ params }: PageProps<"/locales/[slug]">) {
  return (
    <>
      <header>
        <div className="header-inner">
          <Link href="/" className="brand ficha-brand">
            <div className="brand-mark">F</div>
            <div>
              FANBASE
              <small>Música en vivo, simple.</small>
            </div>
          </Link>
          <Link href="/" className="ghost ficha-volver">← Cartelera</Link>
        </div>
      </header>
      <main className="app ficha">
        <Suspense fallback={<p className="muted ficha-cargando">Cargando…</p>}>
          <Ficha params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Ficha({ params }: { params: PageProps<"/locales/[slug]">["params"] }) {
  const { slug } = await params;
  const l = await cargar(slug);
  if (!l) notFound();
  const telefono = l.telefono && enlaceContacto(l.telefono);
  const parrafos = (l.descripcion ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const lugarMapa = [l.direccion || l.nombre, l.comuna, "Chile"].filter(Boolean).join(", ");
  const links = [
    l.instagram && { nombre: "Instagram", href: enlaceRed("instagram", l.instagram) },
    l.sitioWeb && { nombre: "Sitio web", href: l.sitioWeb },
  ].filter((x): x is { nombre: string; href: string } => Boolean(x));

  return (
    <article>
      {l.imagen && (
        <section className="ficha-portada">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto subida al panel (ya achicada) */}
          <img src={l.imagen} alt={`Foto de ${l.nombre}`} style={{ objectPosition: l.encuadre }} />
        </section>
      )}

      <section className="ficha-cabecera">
        <div className="eyebrow">{nombreTipoLocal(l.tipo)}{l.musicaEnVivo ? " · Música en vivo" : ""}</div>
        <h1>{l.nombre}</h1>
        <p className="ficha-datos">{[l.genero, l.comuna, l.nivelPrecio].join(" · ")}</p>
        {links.length > 0 && (
          <div className="ficha-redes">
            {links.map((x) => <a key={x.nombre} className="ghost" href={x.href} target="_blank" rel="noopener noreferrer">{x.nombre} ↗</a>)}
          </div>
        )}
        {l.esEjemplo && <div className="notice">Dato de ejemplo: este local es ficticio mientras cargamos locales reales.</div>}
      </section>

      <section className="ficha-seccion">
        <div className="detail-grid ficha-local-datos">
          <div className="detail-box">
            <small>Dirección</small>
            <strong>{l.direccion || "Por confirmar"}</strong>
            <span className="muted">{l.comuna}</span>
          </div>
          {l.horario && <div className="detail-box"><small>Horario</small><strong>{l.horario}</strong></div>}
          {l.telefono && (
            <div className="detail-box">
              <small>Teléfono</small>
              <strong>{telefono ? <a href={telefono} target="_blank" rel="noopener noreferrer">{l.telefono}</a> : l.telefono}</strong>
            </div>
          )}
          {l.musicaEnVivo && <div className="detail-box"><small>Entrada</small><strong>{l.entradaLiberada ? "Liberada" : "Consultar en el local"}</strong></div>}
        </div>
        <div className="detail-actions">
          <a className="primary" href={enlaceMapa(l.direccion, l.comuna, l.nombre)} target="_blank" rel="noopener noreferrer">Cómo llegar ↗</a>
        </div>
      </section>

      {parrafos.length > 0 && (
        <section className="ficha-seccion">
          <h2>El lugar</h2>
          <div className="descripcion">{parrafos.map((p, i) => <p key={i}>{p}</p>)}</div>
        </section>
      )}

      <section className="ficha-seccion">
        <h2>Próximos eventos</h2>
        {l.proximos.length === 0 ? (
          <p className="muted">No hay eventos publicados por ahora.{l.programacion.length > 0 ? " Revisa su programación semanal." : ""}</p>
        ) : (
          <div className="ficha-conciertos">
            {l.proximos.map((e) => (
              // Link normal (no de Next): la portada abre el evento al cargar.
              <a key={e.id} className="ficha-concierto" href={`/?evento=${e.id}`}>
                <span className="ficha-concierto-fecha">
                  <strong>{e.fecha ? formatearFecha(e.fecha) : "Por confirmar"}</strong>
                  {e.hora && <small>{e.hora}</small>}
                </span>
                <span className="ficha-concierto-texto">
                  <strong>{e.nombre}</strong>
                  <small className="muted">
                    {e.categoria}
                    {e.fechaFin && ` · hasta ${formatearFecha(e.fechaFin)}`}
                  </small>
                </span>
                <span className="ficha-concierto-precio">
                  {e.agotado ? "Agotado" : e.gratis ? "Gratis" : e.precioDesde != null ? `Desde $${e.precioDesde.toLocaleString("es-CL")}` : ""}
                  <span aria-hidden> →</span>
                </span>
              </a>
            ))}
          </div>
        )}
      </section>

      {l.musicaEnVivo && l.programacion.length > 0 && (
        <section className="ficha-seccion">
          <h2>Programación semanal</h2>
          <div className="schedule">
            {l.programacion.map((s, i) => (
              <div key={i} className="schedule-row">
                <span>
                  <strong>{nombreDia(s.dia)}</strong>
                  <br />
                  <span className="muted">{s.evento}</span>
                </span>
                <strong>{s.hora}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {l.fotos.length > 0 && (
        <section className="ficha-seccion">
          <h2>Fotos</h2>
          <Fotos fotos={l.fotos} nombre={l.nombre} />
        </section>
      )}

      <section className="ficha-seccion">
        <h2>Cómo llegar</h2>
        <Mapa consulta={lugarMapa} nombre={l.nombre} />
      </section>

      <div className="notice ficha-nota">
        ¿Tienes un local con música en vivo y quieres tu ficha en FanBase? Escríbenos a <a href="mailto:info@fanbase.cl">info@fanbase.cl</a>.
      </div>
    </article>
  );
}
