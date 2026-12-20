"use client";

// Filtro «Local o recinto» de la portada: se escribe parte del nombre ("bat")
// y sugiere los lugares que calzan (La Batuta · Ñuñoa). Los locales del panel
// van primero; después, los recintos con más eventos.

import { useId, useState } from "react";
import { normalizar } from "@/lib/fechas";

export interface OpcionLugar {
  clave: string; // ver claveLugar (src/lib/lugares.ts)
  nombre: string;
  comuna: string | null;
  region: string | null;
  destacado: boolean; // local cargado en el panel
  eventos: number;
}

const MAX_SUGERENCIAS = 8;

export function FiltroLugar({ opciones, elegido, onCambio }: {
  opciones: OpcionLugar[]; // las de la región y comuna elegidas
  elegido: OpcionLugar | null;
  onCambio: (clave: string) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);

  if (elegido) {
    return (
      <div className="filtro-lugar filtro-lugar-elegido">
        <span title={elegido.nombre}>📍 {elegido.nombre}</span>
        <button type="button" aria-label={`Quitar el filtro de ${elegido.nombre}`} onClick={() => onCambio("")}>✕</button>
      </div>
    );
  }

  const busqueda = normalizar(texto);
  const sugerencias = opciones
    .filter((o) => !busqueda || normalizar(`${o.nombre} ${o.comuna ?? ""}`).includes(busqueda))
    .sort((a, b) => Number(b.destacado) - Number(a.destacado) || b.eventos - a.eventos || a.nombre.localeCompare(b.nombre, "es"))
    .slice(0, MAX_SUGERENCIAS);

  function elegir(o: OpcionLugar) {
    onCambio(o.clave);
    setTexto("");
    setAbierto(false);
  }

  return (
    <div className="filtro-lugar">
      <input
        className="filter-select"
        value={texto}
        placeholder="Local o recinto"
        aria-label="Local o recinto"
        role="combobox"
        aria-expanded={abierto && sugerencias.length > 0}
        aria-controls={`${id}-lista`}
        aria-autocomplete="list"
        aria-activedescendant={abierto && sugerencias[activo] ? `${id}-${activo}` : undefined}
        onChange={(ev) => {
          setTexto(ev.target.value);
          setAbierto(true);
          setActivo(0);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setAbierto(false)}
        onKeyDown={(ev) => {
          if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
            ev.preventDefault();
            setAbierto(true);
            const n = sugerencias.length;
            if (n) setActivo((a) => (a + (ev.key === "ArrowDown" ? 1 : n - 1)) % n);
          } else if (ev.key === "Enter" && abierto && sugerencias[activo]) {
            ev.preventDefault();
            elegir(sugerencias[activo]);
          } else if (ev.key === "Escape") {
            setAbierto(false);
          }
        }}
      />
      {abierto && (
        <ul className="filtro-lugar-lista" id={`${id}-lista`} role="listbox">
          {sugerencias.length === 0 ? (
            <li className="filtro-lugar-vacio">No hay lugares con ese nombre{opciones.length ? "" : " en esa zona"}.</li>
          ) : (
            sugerencias.map((o, i) => (
              <li
                key={o.clave}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === activo}
                className={i === activo ? "activo" : ""}
                // mousedown y no click: el input pierde el foco antes del click y cerraría la lista.
                onMouseDown={(ev) => {
                  ev.preventDefault();
                  elegir(o);
                }}
                onMouseEnter={() => setActivo(i)}
              >
                <strong>{o.nombre}</strong>
                <span>
                  {[o.comuna, o.eventos ? `${o.eventos} ${o.eventos === 1 ? "evento" : "eventos"}` : null].filter(Boolean).join(" · ")}
                  {o.destacado && <em> · Local</em>}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
