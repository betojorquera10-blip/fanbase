"use client";

// Encuadre de la foto principal de un artista: se toca (o arrastra) sobre la
// foto la parte que siempre debe verse, por ejemplo las caras. Al lado, cómo
// queda recortada en la tarjeta de la portada y arriba de la ficha.

import { useRef, useState } from "react";
import { leerFoco, posicionFoco } from "@/lib/artistas-comun";

// Formas de los recortes del sitio (ver .cover y .ficha-portada en globals.css).
const VISTAS = [
  { nombre: "Tarjeta de la portada", proporcion: "380 / 150" },
  { nombre: "Ficha en computador", proporcion: "16 / 8" },
  { nombre: "Ficha en celular", proporcion: "4 / 3" },
];

const limitar = (n: number) => Math.round(Math.min(100, Math.max(0, n)));

export function EncuadreFoto({ url, foco, onCambio }: { url: string; foco: string; onCambio: (foco: string) => void }) {
  const zona = useRef<HTMLDivElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const punto = leerFoco(foco) ?? { x: 50, y: 50 };
  const posicion = posicionFoco(foco);

  function mover(ev: React.PointerEvent) {
    const r = zona.current?.getBoundingClientRect();
    if (!r) return;
    onCambio(`${limitar(((ev.clientX - r.left) / r.width) * 100)} ${limitar(((ev.clientY - r.top) / r.height) * 100)}`);
  }

  // Con el teclado: flechas de a 5 %.
  function tecla(ev: React.KeyboardEvent) {
    const paso = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[ev.key];
    if (!paso) return;
    ev.preventDefault();
    onCambio(`${limitar(punto.x + paso[0])} ${limitar(punto.y + paso[1])}`);
  }

  return (
    <div className="adm-encuadre">
      <div>
        <p className="muted">
          <strong>Encuadre:</strong> toca o arrastra sobre la foto la parte que siempre debe verse (por ejemplo, las caras).
        </p>
        <div
          ref={zona}
          className="adm-encuadre-zona"
          role="slider"
          tabIndex={0}
          aria-label="Encuadre de la foto (altura)"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={punto.y}
          aria-valuetext={`${punto.x}% desde la izquierda, ${punto.y}% desde arriba`}
          onPointerDown={(ev) => {
            ev.currentTarget.setPointerCapture(ev.pointerId);
            setArrastrando(true);
            mover(ev);
          }}
          onPointerMove={(ev) => arrastrando && mover(ev)}
          onPointerUp={() => setArrastrando(false)}
          onPointerCancel={() => setArrastrando(false)}
          onKeyDown={tecla}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- foto recién subida, completa */}
          <img src={url} alt="" draggable={false} />
          <span className="adm-encuadre-punto" style={{ left: `${punto.x}%`, top: `${punto.y}%` }} aria-hidden />
        </div>
        <button type="button" className="adm-link" onClick={() => onCambio("")} disabled={!foco}>
          Volver al centro
        </button>
      </div>
      <div className="adm-encuadre-vistas">
        {VISTAS.map((v) => (
          <figure key={v.nombre}>
            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa del recorte */}
            <img src={url} alt="" style={{ aspectRatio: v.proporcion, objectPosition: posicion }} />
            <figcaption>{v.nombre}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
