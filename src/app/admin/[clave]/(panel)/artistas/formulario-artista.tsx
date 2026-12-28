"use client";

// Ficha de un artista por descubrir: presentación, fotos, videos, redes e
// historial de conciertos antiguos. Los conciertos de la cartelera se vinculan
// aparte (conciertos-artista.tsx), una vez creado el artista.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DatosArtista, Integrante } from "@/lib/admin/artistas";
import { idYoutube, INSTRUMENTOS, MAX_FOTOS_GALERIA, MAX_FRASE, MAX_VIDEOS, TARIFAS } from "@/lib/artistas-comun";
import { guardarArtistaAccion } from "../acciones";
import { EncuadreFoto } from "../encuadre-foto";
import { GaleriaFotos } from "../galeria-fotos";
import { Errores, SelectorRegionComuna, SubirFoto, useClave, useEnvio } from "../componentes";

interface Props {
  inicial: DatosArtista;
  id: number | null;
  generos: string[];
}

// La key: ver FormularioEvento.
export function FormularioArtista(props: Props) {
  return <Formulario key={useRouter().bfcacheId} {...props} />;
}

type Concierto = DatosArtista["historial"][number];

const INTEGRANTE_VACIO: Integrante = {
  nombre: "", fotoUrl: "", instrumentos: "", equipos: "", telefonos: "", correo: "", linkedin: "", activo: true, desde: "", hasta: "",
};

function Formulario({ inicial, id, generos }: Props) {
  const clave = useClave();
  const [d, setD] = useState<DatosArtista>(inicial);
  const { estado, pendiente, enviar } = useEnvio();
  // Cuántas fotos van subiendo (pueden ser varias a la vez).
  const [subiendo, setSubiendo] = useState(0);
  const alSubir = (s: boolean) => setSubiendo((n) => Math.max(0, n + (s ? 1 : -1)));
  const cambiar = (parcial: Partial<DatosArtista>) => setD((x) => ({ ...x, ...parcial }));
  const cambiarConcierto = (i: number, parcial: Partial<Concierto>) =>
    setD((x) => ({ ...x, historial: x.historial.map((h, k) => (k === i ? { ...h, ...parcial } : h)) }));
  const cambiarIntegrante = (i: number, parcial: Partial<Integrante>) =>
    setD((x) => ({ ...x, integrantes: x.integrantes.map((m, k) => (k === i ? { ...m, ...parcial } : m)) }));
  // Cambia de lugar al integrante i con el de al lado (-1 arriba, +1 abajo).
  const moverIntegrante = (i: number, paso: -1 | 1) =>
    setD((x) => {
      const lista = [...x.integrantes];
      [lista[i], lista[i + paso]] = [lista[i + paso], lista[i]];
      return { ...x, integrantes: lista };
    });

  return (
    <form
      className="adm-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        enviar(() => guardarArtistaAccion(clave, id, d));
      }}
    >
      <fieldset>
        <legend>1. El artista</legend>
        <div className="adm-grilla">
          <label className="adm-campo adm-ancho">
            <span>Nombre del artista o banda *</span>
            <input value={d.nombre} onChange={(ev) => cambiar({ nombre: ev.target.value })} placeholder="Ej. Los del Barrio" />
          </label>
          <label className="adm-campo adm-ancho">
            <span>Estilos de música * (separados por coma)</span>
            <input value={d.estilos} onChange={(ev) => cambiar({ estilos: ev.target.value })} list="generos-artista" placeholder="Ej. Rock, Indie" />
            <datalist id="generos-artista">{generos.map((g) => <option key={g} value={g} />)}</datalist>
          </label>
          <label className="adm-campo adm-ancho">
            <span>Frase corta (sale en la tarjeta de la portada) · {d.frase.trim().length}/{MAX_FRASE}</span>
            <input value={d.frase} onChange={(ev) => cambiar({ frase: ev.target.value })} placeholder="Ej. Rock porteño con bronces" />
          </label>
          <label className="adm-campo adm-ancho">
            <span>La propuesta</span>
            <textarea
              rows={6}
              value={d.propuesta}
              onChange={(ev) => cambiar({ propuesta: ev.target.value })}
              placeholder="Quiénes son, qué tocan, sus influencias, formatos (banda completa, acústico)… Deja una línea en blanco para separar párrafos."
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>2. De dónde son</legend>
        <p className="muted">Sirve para los filtros de región y comuna de la portada.</p>
        <div className="adm-grilla">
          <SelectorRegionComuna region={d.region} comuna={d.comuna} onCambio={(region, comuna) => cambiar({ region, comuna })} />
        </div>
      </fieldset>

      <fieldset>
        <legend>3. Foto principal</legend>
        {/* Foto nueva: el encuadre anterior era de otra foto, vuelve al centro. */}
        <SubirFoto url={d.imagenUrl} onCambio={(imagenUrl) => cambiar({ imagenUrl, imagenFoco: "" })} onSubiendo={alSubir} texto="La que se ve en la tarjeta y arriba de la ficha. Mejor horizontal." />
        {d.imagenUrl && <EncuadreFoto url={d.imagenUrl} foco={d.imagenFoco} onCambio={(imagenFoco) => cambiar({ imagenFoco })} />}
      </fieldset>

      <fieldset>
        <legend>4. Galería de fotos ({d.fotos.length}/{MAX_FOTOS_GALERIA})</legend>
        <GaleriaFotos
          fotos={d.fotos}
          onCambio={(fotos) => cambiar({ fotos })}
          onAgregar={(url) => setD((x) => ({ ...x, fotos: [...x.fotos, url] }))}
          onSubiendo={alSubir}
          texto="Fotos en vivo, de estudio o de prensa. Se agregan de a una."
        />
      </fieldset>

      <fieldset>
        <legend>5. Videos de YouTube ({d.videos.length}/{MAX_VIDEOS})</legend>
        <p className="muted">Pega el link del video. En la ficha se ven incrustados.</p>
        {d.videos.map((v, i) => {
          const idVideo = idYoutube(v);
          return (
            <div key={i} className="adm-fila">
              <div className="adm-video-vista">
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de YouTube */}
                {idVideo ? <img src={`https://i.ytimg.com/vi/${idVideo}/mqdefault.jpg`} alt="" /> : <span>{v.trim() ? "Link no válido" : "Sin video"}</span>}
              </div>
              <label className="adm-campo adm-crece">
                <span>Link del video {i + 1}</span>
                <input value={v} onChange={(ev) => cambiar({ videos: d.videos.map((x, k) => (k === i ? ev.target.value : x)) })} placeholder="https://www.youtube.com/watch?v=..." />
              </label>
              <button type="button" className="adm-link adm-quitar" onClick={() => cambiar({ videos: d.videos.filter((_, k) => k !== i) })}>Quitar</button>
            </div>
          );
        })}
        {d.videos.length < MAX_VIDEOS && (
          <button type="button" className="ghost" onClick={() => cambiar({ videos: [...d.videos, ""] })}>+ Agregar video</button>
        )}
      </fieldset>

      <fieldset>
        <legend>6. Redes, contacto y tarifa</legend>
        <div className="adm-grilla">
          <label className="adm-campo"><span>Instagram</span><input value={d.instagram} onChange={(ev) => cambiar({ instagram: ev.target.value })} placeholder="@artista" /></label>
          <label className="adm-campo"><span>TikTok</span><input value={d.tiktok} onChange={(ev) => cambiar({ tiktok: ev.target.value })} placeholder="@artista" /></label>
          <label className="adm-campo"><span>Spotify</span><input type="url" value={d.spotify} onChange={(ev) => cambiar({ spotify: ev.target.value })} placeholder="https://open.spotify.com/artist/..." /></label>
          <label className="adm-campo"><span>Canal de YouTube</span><input type="url" value={d.youtube} onChange={(ev) => cambiar({ youtube: ev.target.value })} placeholder="https://www.youtube.com/@..." /></label>
          <label className="adm-campo"><span>Sitio web</span><input type="url" value={d.sitioWeb} onChange={(ev) => cambiar({ sitioWeb: ev.target.value })} placeholder="https://" /></label>
          <label className="adm-campo">
            <span>Contacto para contratar</span>
            <input value={d.contacto} onChange={(ev) => cambiar({ contacto: ev.target.value })} placeholder="Teléfono, WhatsApp o correo" />
          </label>
        </div>
        <p className="muted">
          <strong>Tarifa por evento</strong> (cumpleaños, matrimonios, fiestas). Se puede marcar más de una: por ejemplo, sin costo
          para darse a conocer y un rango para eventos privados. Sin marcar, la ficha dice «a convenir».
        </p>
        <div className="adm-tarifas">
          {TARIFAS.map((t) => (
            <label key={t.id} className="adm-check">
              <input
                type="checkbox"
                checked={d.tarifas.includes(t.id)}
                onChange={(ev) => cambiar({ tarifas: ev.target.checked ? [...d.tarifas, t.id] : d.tarifas.filter((x) => x !== t.id) })}
              />{" "}
              {t.nombre}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>7. Integrantes ({d.integrantes.filter((m) => m.activo).length} activos)</legend>
        <p className="muted">
          En la ficha pública solo salen la foto, el nombre, los instrumentos y el período. Teléfonos, correo, LinkedIn y equipos
          quedan solo en el panel.
        </p>
        <datalist id="instrumentos-integrante">{INSTRUMENTOS.map((t) => <option key={t} value={t} />)}</datalist>
        {d.integrantes.map((m, i) => (
          <div key={i} className="adm-historial adm-integrante">
            <div className="adm-fila">
              <label className="adm-campo adm-crece"><span>Nombre *</span><input value={m.nombre} onChange={(ev) => cambiarIntegrante(i, { nombre: ev.target.value })} placeholder="Ej. Camila Rojas" /></label>
              <label className="adm-campo adm-crece">
                <span>Instrumentos (separados por coma)</span>
                <input value={m.instrumentos} onChange={(ev) => cambiarIntegrante(i, { instrumentos: ev.target.value })} list="instrumentos-integrante" placeholder="Ej. Guitarra, Voz" />
              </label>
              <span className="adm-orden">
                <button type="button" className="adm-link" disabled={i === 0} onClick={() => moverIntegrante(i, -1)} aria-label={`Subir a ${m.nombre || `integrante ${i + 1}`}`}>↑</button>
                <button type="button" className="adm-link" disabled={i === d.integrantes.length - 1} onClick={() => moverIntegrante(i, 1)} aria-label={`Bajar a ${m.nombre || `integrante ${i + 1}`}`}>↓</button>
                <button type="button" className="adm-link adm-quitar" onClick={() => cambiar({ integrantes: d.integrantes.filter((_, k) => k !== i) })}>Quitar</button>
              </span>
            </div>
            <SubirFoto url={m.fotoUrl} onCambio={(fotoUrl) => cambiarIntegrante(i, { fotoUrl })} onSubiendo={alSubir} texto="Foto del integrante (opcional). Mejor cuadrada, con la cara al centro." />
            <div className="adm-fila">
              <label className="adm-campo adm-crece"><span>Teléfonos</span><input value={m.telefonos} onChange={(ev) => cambiarIntegrante(i, { telefonos: ev.target.value })} placeholder="Ej. +56 9 1234 5678" /></label>
              <label className="adm-campo adm-crece"><span>Correo</span><input type="email" value={m.correo} onChange={(ev) => cambiarIntegrante(i, { correo: ev.target.value })} placeholder="nombre@correo.cl" /></label>
              <label className="adm-campo adm-crece"><span>LinkedIn</span><input type="url" value={m.linkedin} onChange={(ev) => cambiarIntegrante(i, { linkedin: ev.target.value })} placeholder="https://www.linkedin.com/in/..." /></label>
            </div>
            <label className="adm-campo adm-ancho">
              <span>Equipos que tiene</span>
              <textarea rows={3} value={m.equipos} onChange={(ev) => cambiarIntegrante(i, { equipos: ev.target.value })} placeholder="Ej. Guitarra Fender Stratocaster, amplificador Vox AC30, pedalera Boss GT-1…" />
            </label>
            <div className="adm-fila">
              <label className="adm-check">
                <input type="checkbox" checked={m.activo} onChange={(ev) => cambiarIntegrante(i, { activo: ev.target.checked })} /> Integrante activo
              </label>
              <label className="adm-campo"><span>En el grupo desde</span><input type="date" value={m.desde} onChange={(ev) => cambiarIntegrante(i, { desde: ev.target.value })} /></label>
              {m.activo ? (
                <label className="adm-campo"><span>Hasta</span><input value="Hasta el día de hoy" disabled /></label>
              ) : (
                <label className="adm-campo"><span>Se fue el</span><input type="date" value={m.hasta} onChange={(ev) => cambiarIntegrante(i, { hasta: ev.target.value })} /></label>
              )}
            </div>
          </div>
        ))}
        <button type="button" className="ghost" onClick={() => cambiar({ integrantes: [...d.integrantes, INTEGRANTE_VACIO] })}>
          + Agregar integrante
        </button>
      </fieldset>

      <fieldset>
        <legend>8. Conciertos anteriores</legend>
        <p className="muted">
          Shows que ya pasaron y no están en la cartelera, con una foto si la hay. Los conciertos vinculados que ya pasaron se suman solos al historial.
        </p>
        {d.historial.map((h, i) => (
          <div key={i} className="adm-historial">
            <div className="adm-fila">
              <label className="adm-campo"><span>Fecha</span><input type="date" value={h.fecha} onChange={(ev) => cambiarConcierto(i, { fecha: ev.target.value })} /></label>
              <label className="adm-campo adm-crece"><span>Lugar</span><input value={h.lugar} onChange={(ev) => cambiarConcierto(i, { lugar: ev.target.value })} placeholder="Ej. Bar La Batuta" /></label>
              <label className="adm-campo"><span>Comuna o ciudad</span><input value={h.comuna} onChange={(ev) => cambiarConcierto(i, { comuna: ev.target.value })} placeholder="Ej. Ñuñoa" /></label>
              <button type="button" className="adm-link adm-quitar" onClick={() => cambiar({ historial: d.historial.filter((_, k) => k !== i) })}>Quitar</button>
            </div>
            <label className="adm-campo adm-ancho">
              <span>Descripción (opcional)</span>
              <input value={h.descripcion} onChange={(ev) => cambiarConcierto(i, { descripcion: ev.target.value })} placeholder="Ej. Lanzamiento del disco, junto a…" />
            </label>
            <SubirFoto url={h.imagenUrl} onCambio={(imagenUrl) => cambiarConcierto(i, { imagenUrl })} onSubiendo={alSubir} texto="Foto del show (opcional)." />
          </div>
        ))}
        <button type="button" className="ghost" onClick={() => cambiar({ historial: [...d.historial, { fecha: "", lugar: "", comuna: "", descripcion: "", imagenUrl: "" }] })}>
          + Agregar concierto anterior
        </button>
      </fieldset>

      <fieldset>
        <legend>9. Publicación</legend>
        <label className="adm-check">
          <input type="checkbox" checked={d.visible} onChange={(ev) => cambiar({ visible: ev.target.checked })} /> Visible en el sitio
        </label>
      </fieldset>

      <Errores errores={estado.errores} />
      <div className="adm-botonera">
        <button className="primary" disabled={pendiente || subiendo > 0}>
          {subiendo > 0 ? "Subiendo fotos…" : pendiente ? "Guardando…" : id ? "Guardar cambios" : "Publicar artista"}
        </button>
        <Link className="ghost" href={`/admin/${clave}/artistas`}>Cancelar</Link>
      </div>
    </form>
  );
}
