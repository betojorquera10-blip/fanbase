"use client";

// Mapa de Google del local. Se carga recién al tocarlo: así la ficha abre
// rápido y Google no recibe la visita de quien no lo pide.

import { useState } from "react";

export function Mapa({ consulta, nombre }: { consulta: string; nombre: string }) {
  const [visible, setVisible] = useState(false);
  if (!visible) {
    return (
      <button type="button" className="ficha-mapa ficha-mapa-vista" onClick={() => setVisible(true)}>
        <span aria-hidden>🗺️</span>
        Ver mapa de {nombre}
      </button>
    );
  }
  return (
    <iframe
      className="ficha-mapa"
      src={`https://maps.google.com/maps?q=${encodeURIComponent(consulta)}&z=16&output=embed`}
      title={`Mapa de ${nombre}`}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
    />
  );
}
