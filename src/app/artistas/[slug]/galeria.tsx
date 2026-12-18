"use client";

// Videos y fotos de la ficha de un artista.

import { useEffect, useState } from "react";

// Cada video muestra su miniatura y recién al tocarlo carga el reproductor de
// YouTube: así la ficha abre rápido en el celular, aunque tenga varios videos.
export function Videos({ ids, nombre }: { ids: string[]; nombre: string }) {
  const [activos, setActivos] = useState<string[]>([]);
  return (
    <div className="ficha-videos">
      {ids.map((id, i) =>
        activos.includes(id) ? (
          <iframe
            key={id}
            className="ficha-video"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={`Video ${i + 1} de ${nombre}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button key={id} type="button" className="ficha-video ficha-video-vista" onClick={() => setActivos((a) => [...a, id])} aria-label={`Ver video ${i + 1} de ${nombre}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de YouTube */}
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
            <span className="ficha-play" aria-hidden>▶</span>
          </button>
        ),
      )}
    </div>
  );
}

// Fotos en cuadrícula; al tocar una se ve en grande, con flechas para pasar.
export function Fotos({ fotos, nombre }: { fotos: string[]; nombre: string }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const pasar = (paso: number) => setAbierta((i) => (i == null ? i : (i + paso + fotos.length) % fotos.length));

  useEffect(() => {
    if (abierta == null) return;
    const teclas = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setAbierta(null);
      if (ev.key === "ArrowRight") setAbierta((i) => (i == null ? i : (i + 1) % fotos.length));
      if (ev.key === "ArrowLeft") setAbierta((i) => (i == null ? i : (i - 1 + fotos.length) % fotos.length));
    };
    window.addEventListener("keydown", teclas);
    return () => window.removeEventListener("keydown", teclas);
  }, [abierta, fotos.length]);

  return (
    <>
      <div className="ficha-fotos">
        {fotos.map((url, i) => (
          <button key={url} type="button" className="ficha-foto" onClick={() => setAbierta(i)} aria-label={`Ver foto ${i + 1} de ${nombre} en grande`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- foto subida al panel (ya achicada) */}
            <img src={url} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      {abierta != null && (
        <div className="visor" role="dialog" aria-modal="true" aria-label={`Foto ${abierta + 1} de ${fotos.length}`} onClick={(ev) => ev.target === ev.currentTarget && setAbierta(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto en grande */}
          <img src={fotos[abierta]} alt={`Foto ${abierta + 1} de ${nombre}`} />
          <button type="button" className="visor-cerrar" onClick={() => setAbierta(null)} aria-label="Cerrar">×</button>
          {fotos.length > 1 && (
            <>
              <button type="button" className="visor-flecha visor-anterior" onClick={() => pasar(-1)} aria-label="Foto anterior">‹</button>
              <button type="button" className="visor-flecha visor-siguiente" onClick={() => pasar(1)} aria-label="Foto siguiente">›</button>
              <span className="visor-cuenta">{abierta + 1} / {fotos.length}</span>
            </>
          )}
        </div>
      )}
    </>
  );
}
