// Listas de opciones de los formularios del panel de administración.
// Archivo aparte para que el navegador lo pueda usar sin cargar la base.

import { CATEGORIA_MUSICA } from "@/lib/categorias";
import type { DatosEvento, DatosLocal } from "@/lib/admin/manuales";
import type { DatosArtista } from "@/lib/admin/artistas";

// Los eventos cargados a mano se guardan con esta fuente.
export const FUENTE_MANUAL = { id: "fanbase", nombre: "FanBase" } as const;

// Las mismas categorías que usan las fuentes automáticas (sin deportes por ahora).
export const CATEGORIAS = [
  CATEGORIA_MUSICA, "Teatro", "Humor", "Danza", "Cine", "Circo", "Exposición", "Charlas",
  "Ferias y festivales", "Infantil", "Gastronomía", "Otros",
];

const FORMAS_COMPRA = [
  { id: "link", nombre: "Compra en un sitio web (link)", gratis: false },
  { id: "contacto", nombre: "Por teléfono, WhatsApp o correo", gratis: false },
  { id: "puerta", nombre: "Venta en la puerta", gratis: false },
  { id: "libre", nombre: "Entrada libre, sin inscripción", gratis: true },
  { id: "inscripcion", nombre: "Gratis con inscripción", gratis: true },
] as const;
export type FormaCompra = (typeof FORMAS_COMPRA)[number]["id"];

// Las formas que corresponden a un evento gratis o pagado. La primera es la que
// queda elegida al marcar o desmarcar "Evento gratis".
export const formasCompra = (gratis: boolean) => FORMAS_COMPRA.filter((f) => f.gratis === gratis);
export const pideEnlace = (forma: FormaCompra) => forma === "link" || forma === "inscripcion";
export const pideContacto = (forma: FormaCompra) => forma === "contacto" || forma === "inscripcion";

export const TIPOS_LOCAL = [
  { id: "bar", nombre: "Bar" },
  { id: "restaurante", nombre: "Restaurante" },
  { id: "cafe", nombre: "Café" },
  { id: "comida", nombre: "Lugar de comida" },
] as const;
export type TipoLocal = (typeof TIPOS_LOCAL)[number]["id"];

export const nombreTipoLocal = (id: string) => TIPOS_LOCAL.find((t) => t.id === id)?.nombre ?? "Local";

export const NIVELES_PRECIO = ["$", "$$", "$$$"];

// Formularios en blanco.
export const EVENTO_VACIO: DatosEvento = {
  nombre: "",
  artista: "",
  artistaId: null,
  categoria: CATEGORIA_MUSICA,
  genero: "",
  descripcion: "",
  funciones: [{ fecha: "", hora: "", fechaFin: "" }],
  lugar: { nombre: "", region: "Metropolitana", comuna: "", direccion: "" },
  imagenUrl: "",
  gratis: false,
  entradas: [{ nombre: "General", precio: "", agotado: false }],
  formaCompra: "link",
  enlace: "",
  contacto: "",
  visible: true,
};

export const LOCAL_VACIO: DatosLocal = {
  nombre: "",
  tipo: "bar",
  musicaEnVivo: true,
  genero: "",
  descripcion: "",
  region: "Metropolitana",
  comuna: "",
  direccion: "",
  imagenUrl: "",
  imagenFoco: "",
  fotos: [],
  horario: "",
  telefono: "",
  instagram: "",
  sitioWeb: "",
  nivelPrecio: "$$",
  entradaLiberada: false,
  programacion: [],
  visible: true,
};

export const ARTISTA_VACIO: DatosArtista = {
  nombre: "",
  estilos: "",
  region: "Metropolitana",
  comuna: "",
  frase: "",
  propuesta: "",
  imagenUrl: "",
  imagenFoco: "",
  instagram: "",
  spotify: "",
  youtube: "",
  tiktok: "",
  sitioWeb: "",
  contacto: "",
  tarifas: [],
  fotos: [],
  videos: [],
  historial: [],
  integrantes: [],
  visible: true,
};
