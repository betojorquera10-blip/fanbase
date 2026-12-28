// Ficha pública de un artista por descubrir: presentación, redes, próximos
// conciertos (con link al evento en la cartelera), videos, fotos e historial.
// Se carga desde el panel de administración (Artistas).

import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";
import { fichaArtista, type FichaArtista } from "@/lib/artistas";
import { enlaceContacto, nombresTarifas, enlaceRed } from "@/lib/artistas-comun";
import { formatearFecha } from "@/lib/fechas";
import { permitirIndexacion } from "@/lib/indexacion";
import { Fotos, Videos } from "./galeria";

// Igual que la portada: se guarda unos minutos y el panel la refresca al guardar.
async function cargar(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("cartelera");
  return fichaArtista(slug);
}

export async function generateMetadata({ params }: PageProps<"/artistas/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const a = await cargar(slug);
  if (!a) return { title: "Artista no encontrado — FanBase" };
  const titulo = `${a.nombre} — Artista por descubrir en FanBase`;
  const descripcion = a.frase ?? `${a.estilos.join(", ")} desde ${a.comuna}. Conoce su música, videos y próximos conciertos en FanBase.`;
  return {
    title: titulo,
    description: descripcion,
    // Cada ficha es su propia página para Google (la portada declara "/").
    alternates: permitirIndexacion ? { canonical: `/artistas/${a.slug}` } : undefined,
    // Vista previa al compartir el link (WhatsApp, Instagram...).
    openGraph: { title: a.nombre, description: descripcion, type: "profile", siteName: "FanBase", images: a.imagen ? [a.imagen] : undefined },
  };
}

export default function PaginaArtista({ params }: PageProps<"/artistas/[slug]">) {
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

async function Ficha({ params }: { params: PageProps<"/artistas/[slug]">["params"] }) {
  const { slug } = await params;
  const a = await cargar(slug);
  if (!a) notFound();
  const [bajada, ...parrafos] = (a.propuesta ?? "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const contacto = a.contacto && enlaceContacto(a.contacto);

  return (
    <article>
      <section className="ficha-portada">
        {a.imagen && (
          // eslint-disable-next-line @next/next/no-img-element -- foto subida al panel (ya achicada)
          <img src={a.imagen} alt={`Foto de ${a.nombre}`} style={{ objectPosition: a.encuadre }} />
        )}
      </section>

      <section className="ficha-cabecera">
        <div className="eyebrow">Artista por descubrir</div>
        <h1>{a.nombre}</h1>
        <p className="ficha-datos">{[...a.estilos, a.comuna].join(" · ")}</p>
        {a.frase && <p className="ficha-frase">«{a.frase}»</p>}
        <Redes a={a} />
        {a.contacto && (
          <p className="muted ficha-contacto">
            Para contratar:{" "}
            {contacto ? <a href={contacto} target="_blank" rel="noopener noreferrer">{a.contacto}</a> : <strong>{a.contacto}</strong>}
          </p>
        )}
        {(a.contacto || a.tarifas.length > 0) && (
          <p className="muted ficha-contacto">
            Tarifa por evento: <strong>{a.tarifas.length ? nombresTarifas(a.tarifas).join(" · ") : "a convenir"}</strong>
          </p>
        )}
      </section>

      {(bajada || parrafos.length > 0) && (
        <section className="ficha-seccion">
          <h2>La propuesta</h2>
          <div className="descripcion">
            {[bajada, ...parrafos].map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </section>
      )}

      {a.integrantes.length > 0 && (
        <section className="ficha-seccion">
          <h2>Integrantes</h2>
          <Integrantes lista={a.integrantes.filter((m) => m.activo)} />
          {a.integrantes.some((m) => !m.activo) && (
            <>
              <h3 className="ficha-subtitulo">Ex integrantes</h3>
              <Integrantes lista={a.integrantes.filter((m) => !m.activo)} />
            </>
          )}
        </section>
      )}

      <section className="ficha-seccion">
        <h2>Próximos conciertos</h2>
        {a.proximos.length === 0 ? (
          <p className="muted">Pronto anunciará nuevas fechas.</p>
        ) : (
          <div className="ficha-conciertos">
            {a.proximos.map((c) => (
              // Link normal (no de Next): la portada abre el evento al cargar.
              <a key={c.id} className="ficha-concierto" href={`/?evento=${c.id}`}>
                <span className="ficha-concierto-fecha">
                  <strong>{c.fecha ? formatearFecha(c.fecha) : "Por confirmar"}</strong>
                  {c.hora && <small>{c.hora}</small>}
                </span>
                <span className="ficha-concierto-texto">
                  <strong>{c.nombre}</strong>
                  <small className="muted">
                    {[c.lugar, c.comuna].filter(Boolean).join(" · ")}
                    {c.fechaFin && ` · hasta ${formatearFecha(c.fechaFin)}`}
                  </small>
                </span>
                <span className="ficha-concierto-precio">
                  {c.agotado ? "Agotado" : c.gratis ? "Gratis" : c.precioDesde != null ? `Desde $${c.precioDesde.toLocaleString("es-CL")}` : ""}
                  <span aria-hidden> →</span>
                </span>
              </a>
            ))}
          </div>
        )}
      </section>

      {a.videos.length > 0 && (
        <section className="ficha-seccion">
          <h2>Videos</h2>
          <Videos ids={a.videos} nombre={a.nombre} />
        </section>
      )}

      {a.fotos.length > 0 && (
        <section className="ficha-seccion">
          <h2>Fotos</h2>
          <Fotos fotos={a.fotos} nombre={a.nombre} />
        </section>
      )}

      {a.historial.length > 0 && (
        <section className="ficha-seccion">
          <h2>Historial de conciertos</h2>
          <p className="muted">Lugares donde se ha presentado.</p>
          <div className="ficha-historial">
            {a.historial.map((h) => (
              <div key={h.clave} className="ficha-historial-item">
                <div className="ficha-historial-foto">
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto del show o afiche del evento */}
                  {h.imagen ? <img src={h.imagen} alt="" loading="lazy" /> : <span>{h.fecha.slice(0, 4)}</span>}
                </div>
                <div className="ficha-historial-texto">
                  <small className="muted">{formatearFecha(h.fecha)} {h.fecha.slice(0, 4)}</small>
                  <strong>{h.titulo ?? h.lugar}</strong>
                  <span className="muted">{[h.titulo ? h.lugar : null, h.comuna].filter(Boolean).join(" · ")}</span>
                  {h.descripcion && <span>{h.descripcion}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="notice ficha-nota">
        ¿Eres artista y quieres tu ficha en FanBase? Escríbenos a <a href="mailto:info@fanbase.cl">info@fanbase.cl</a>.
      </div>
    </article>
  );
}

function Redes({ a }: { a: FichaArtista }) {
  const { instagram, tiktok, spotify, youtube, sitioWeb } = a.redes;
  const links = [
    instagram && { nombre: "Instagram", href: enlaceRed("instagram", instagram) },
    spotify && { nombre: "Spotify", href: spotify },
    youtube && { nombre: "YouTube", href: youtube },
    tiktok && { nombre: "TikTok", href: enlaceRed("tiktok", tiktok) },
    sitioWeb && { nombre: "Sitio web", href: sitioWeb },
  ].filter((x): x is { nombre: string; href: string } => Boolean(x));
  if (links.length === 0) return null;
  return (
    <div className="ficha-redes">
      {links.map((l) => <a key={l.nombre} className="ghost" href={l.href} target="_blank" rel="noopener noreferrer">{l.nombre} ↗</a>)}
    </div>
  );
}

function Integrantes({ lista }: { lista: FichaArtista["integrantes"] }) {
  if (lista.length === 0) return null;
  return (
    <div className="ficha-integrantes">
      {lista.map((m) => (
        <div key={m.id} className={`ficha-integrante ${m.activo ? "" : "ex"}`}>
          <div className="ficha-integrante-foto">
            {/* eslint-disable-next-line @next/next/no-img-element -- foto subida desde el panel */}
            {m.foto ? <img src={m.foto} alt="" loading="lazy" /> : <span aria-hidden>{m.nombre.charAt(0).toUpperCase()}</span>}
          </div>
          <strong>{m.nombre}</strong>
          {m.instrumentos.length > 0 && <span className="muted">{m.instrumentos.join(" · ")}</span>}
          {m.periodo && <small className="muted">{m.periodo}</small>}
        </div>
      ))}
    </div>
  );
}
