// Lugares de la cartelera: los recintos de los eventos (como los escribe cada
// ticketera) y los locales del panel. Sirve al servidor y al navegador (filtro
// «Local o recinto» de la portada). Sin base de datos.

import { normalizar } from "@/lib/fechas";

// "Club Subterráneo" y "Club Subterraneo" → "club subterraneo": sin tildes,
// mayúsculas ni signos, para unir el mismo lugar escrito distinto.
export function nombreClave(nombre: string): string {
  return normalizar(nombre).replace(/[^a-z0-9ñ]+/g, " ").trim();
}

// Clave de un lugar para el filtro. Un recinto vinculado a un local del panel
// usa la del local; si no, la del nombre y la región (hay teatros con el mismo
// nombre en distintas ciudades).
export function claveLugar(lugar: { nombre: string; region: string | null; localId?: number | null }): string {
  return lugar.localId ? `local:${lugar.localId}` : `recinto:${nombreClave(lugar.nombre)}|${lugar.region ?? ""}`;
}

export const claveLocal = (id: number) => `local:${id}`;

// Link a Google Maps con la dirección.
export function enlaceMapa(direccion: string | null, comuna: string, nombre: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([direccion || nombre, comuna, "Chile"].filter(Boolean).join(", "))}`;
}
