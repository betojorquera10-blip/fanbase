// Piezas de los artistas que usan tanto el servidor como el navegador (panel y
// ficha pública). Sin base de datos.

import { normalizar } from "@/lib/fechas";

// "Los del Barrio (Valpo)" → "los-del-barrio-valpo"
export function slugDe(nombre: string): string {
  return normalizar(nombre)
    .replace(/ñ/g, "n")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

// Id del video en un link de YouTube (watch, youtu.be, shorts, embed, live);
// null si no es de YouTube.
export function idYoutube(link: string): string | null {
  try {
    const u = new URL(link.trim());
    const host = u.hostname.replace(/^(www|m|music)\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/)?.[1] ?? null;
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

// Link a una red: acepta "@usuario" o el link completo.
export function enlaceRed(red: "instagram" | "tiktok", valor: string): string {
  const v = valor.trim();
  if (/^https?:\/\//.test(v)) return v;
  const usuario = v.replace(/^@/, "");
  return red === "instagram" ? `https://www.instagram.com/${usuario}` : `https://www.tiktok.com/@${usuario}`;
}

// Link para un teléfono (WhatsApp) o correo; null si es otra cosa.
export function enlaceContacto(contacto: string): string | null {
  if (contacto.includes("@") && !contacto.startsWith("@")) return `mailto:${contacto.trim()}`;
  const digitos = contacto.replace(/\D/g, "");
  if (digitos.length === 9 && digitos.startsWith("9")) return `https://wa.me/56${digitos}`; // celular chileno sin +56
  if (digitos.length >= 10) return `https://wa.me/${digitos}`;
  return null;
}

// Cuánto cobra un artista por evento. Puede marcar varias: por ejemplo, tocar
// sin costo para darse a conocer y cobrar un rango en eventos privados.
export const TARIFAS = [
  { id: "sin-costo", nombre: "Sin costo (para darse a conocer)" },
  { id: "porcentaje", nombre: "Un % de las entradas" },
  { id: "0-100", nombre: "Hasta $100.000" },
  { id: "100-300", nombre: "$100.000 a $300.000" },
  { id: "300-500", nombre: "$300.000 a $500.000" },
  { id: "500-750", nombre: "$500.000 a $750.000" },
  { id: "750-1000", nombre: "$750.000 a $1.000.000" },
  { id: "1000-2000", nombre: "$1 a $2 millones" },
  { id: "2000-3000", nombre: "$2 a $3 millones" },
  { id: "3000-5000", nombre: "$3 a $5 millones" },
  { id: "5000+", nombre: "Más de $5 millones" },
] as const;

export type Tarifa = (typeof TARIFAS)[number]["id"];

export const esTarifa = (id: string): id is Tarifa => TARIFAS.some((t) => t.id === id);

// Las tarifas de un artista en el orden de la lista, con su nombre.
export const nombresTarifas = (ids: string[]) => TARIFAS.filter((t) => ids.includes(t.id)).map((t) => t.nombre);

// Encuadre de una foto: "x y" en % (de 0 a 100). Al recortarla para la
// tarjeta o la portada de la ficha, se corre hacia ese punto (object-position).
export function leerFoco(foco: string | null | undefined): { x: number; y: number } | null {
  const m = (foco ?? "").trim().match(/^(\d{1,3}) (\d{1,3})$/);
  if (!m) return null;
  const [x, y] = [Number(m[1]), Number(m[2])];
  return x <= 100 && y <= 100 ? { x, y } : null;
}

// Para el estilo objectPosition; "50% 50%" (centro) si no hay encuadre.
export function posicionFoco(foco: string | null | undefined): string {
  const f = leerFoco(foco);
  return f ? `${f.x}% ${f.y}%` : "50% 50%";
}

export const MAX_FOTOS_GALERIA = 8;
export const MAX_VIDEOS = 6;
export const MAX_FRASE = 90; // frase corta de la tarjeta

// Sugerencias para el campo de instrumentos del panel (se puede escribir otro).
export const INSTRUMENTOS = [
  "Voz", "Coros", "Guitarra", "Guitarra eléctrica", "Guitarra acústica", "Bajo", "Batería", "Percusión",
  "Teclados", "Piano", "Sintetizador", "Saxofón", "Trompeta", "Trombón", "Violín", "Viola", "Violonchelo",
  "Contrabajo", "Flauta", "Clarinete", "Acordeón", "Charango", "Cuatro", "Ukelele", "Armónica", "DJ", "Programación",
];

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const mesAnio = (f: string) => `${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`;

// Período de un integrante para la ficha: "Desde marzo 2019", "Marzo 2015 – junio 2019",
// "Hasta junio 2019". Vacío si no hay fechas.
export function periodoIntegrante(desde: string | null, hasta: string | null, activo: boolean): string {
  const t = activo || !hasta
    ? desde ? `Desde ${mesAnio(desde)}` : ""
    : desde ? `${mesAnio(desde)} – ${mesAnio(hasta)}` : `Hasta ${mesAnio(hasta)}`;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
