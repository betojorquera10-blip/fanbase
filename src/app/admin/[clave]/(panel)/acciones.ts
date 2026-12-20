"use server";

// Acciones del panel de administración. Cada una revisa el link secreto y la
// sesión: una acción se puede llamar directamente, sin pasar por la página.
// Ninguna lanza errores hacia la pantalla: los devuelve como texto, para que no
// se pierda lo escrito (en producción Next oculta el mensaje de los que se lanzan).

import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { haySesion, salir } from "@/lib/admin/sesion";
import {
  borrarEvento, borrarLocal, cambiarVisibilidadEvento, cambiarVisibilidadLocal, direccionCompartida, fechasDeEvento, guardarEvento,
  guardarFoto, guardarFuente, guardarLocal, leerLocal, limpiarEvento, limpiarLocal, problemaFoto, validarEvento, validarLocal,
  type DatosEvento, type DatosLocal, type Errores,
} from "@/lib/admin/manuales";
import {
  borrarArtista, buscarEventosParaVincular, cambiarVisibilidadArtista, existeArtista, guardarArtista, limpiarArtista, validarArtista,
  vincularEvento, type DatosArtista, type EventoVinculado,
} from "@/lib/admin/artistas";
import { buscarRecintos, existeRecinto, vincularRecinto, type RecintoPanel } from "@/lib/admin/locales";

export interface Estado {
  errores: Errores;
  ok?: string;
  ir?: string; // a qué pantalla pasar después de guardar
  confirmar?: { direccion: string; eventos: number }; // ver direccionCompartida
}

const SIN_SESION = "Tu sesión terminó. Abre el panel en otra pestaña, ingresa de nuevo y vuelve a intentarlo aquí: lo que escribiste no se pierde.";

async function conSesion(clave: string, accion: () => Promise<Estado>): Promise<Estado> {
  try {
    if (!(await haySesion(clave))) return { errores: [SIN_SESION] };
    return await accion();
  } catch (err) {
    console.error("[panel]", err);
    return { errores: ["No se pudo completar por un error del servidor o de la base de datos. Intenta de nuevo en un momento."] };
  }
}

export async function salirAccion(clave: string) {
  await salir();
  redirect(`/admin/${clave}/entrar`);
}

// El sitio guarda la cartelera unos minutos; tras un cambio se refresca al tiro.
function listo(resto: Omit<Estado, "errores"> = {}): Estado {
  updateTag("cartelera");
  return { errores: [], ...resto };
}

// ── Eventos ──

export async function guardarEventoAccion(clave: string, grupo: string | null, escrito: DatosEvento, cambiarDireccion: boolean): Promise<Estado> {
  return conSesion(clave, async () => {
    const datos = limpiarEvento(escrito);
    const errores = validarEvento(datos, grupo ? await fechasDeEvento(grupo) : []);
    if (datos.artistaId != null && !(await existeArtista(datos.artistaId))) errores.push("El artista elegido ya no existe: alguien lo borró. Elige otro o «Ninguno».");
    if (errores.length) return { errores };
    if (!cambiarDireccion) {
      const confirmar = await direccionCompartida(datos, grupo ?? undefined);
      if (confirmar) return { errores: [], confirmar };
    }
    await guardarEvento(datos, grupo ?? undefined);
    return listo({ ir: `/admin/${clave}/eventos?listo=${grupo ? "editado" : "creado"}` });
  });
}

export async function visibilidadEventoAccion(clave: string, grupo: string, visible: boolean): Promise<Estado> {
  return conSesion(clave, async () => {
    await cambiarVisibilidadEvento(grupo, visible);
    return listo();
  });
}

export async function borrarEventoAccion(clave: string, grupo: string): Promise<Estado> {
  return conSesion(clave, async () => {
    await borrarEvento(grupo);
    return listo();
  });
}

// ── Locales ──

export async function guardarLocalAccion(clave: string, id: number | null, escrito: DatosLocal): Promise<Estado> {
  return conSesion(clave, async () => {
    const datos = limpiarLocal(escrito);
    const errores = validarLocal(datos);
    if (errores.length) return { errores };
    if (id != null && !(await leerLocal(id))) return { errores: ["Este local ya no existe: alguien lo borró. Para publicarlo, créalo como local nuevo."] };
    const nuevo = await guardarLocal(datos, id ?? undefined);
    // Al crearlo se sigue editando: ahí se vinculan sus lugares de las ticketeras.
    return listo({ ir: id ? `/admin/${clave}/locales?listo=editado` : `/admin/${clave}/locales/${nuevo}?listo=creado` });
  });
}

export async function buscarRecintosAccion(clave: string, barId: number, texto: string): Promise<{ recintos: RecintoPanel[]; error?: string }> {
  try {
    if (!(await haySesion(clave))) return { recintos: [], error: SIN_SESION };
    return await buscarRecintos(barId, texto);
  } catch (err) {
    console.error("[panel]", err);
    return { recintos: [], error: "No se pudo buscar. Intenta de nuevo en un momento." };
  }
}

// barId null = quitar el vínculo.
export async function vincularRecintoAccion(clave: string, recintoId: number, barId: number | null): Promise<Estado> {
  return conSesion(clave, async () => {
    if (!(await existeRecinto(recintoId))) return { errores: ["Ese lugar ya no existe. Recarga la página."] };
    if (barId != null && !(await leerLocal(barId))) return { errores: ["Este local ya no existe: alguien lo borró."] };
    await vincularRecinto(recintoId, barId);
    return listo();
  });
}

export async function visibilidadLocalAccion(clave: string, id: number, visible: boolean): Promise<Estado> {
  return conSesion(clave, async () => {
    await cambiarVisibilidadLocal(id, visible);
    return listo();
  });
}

export async function borrarLocalAccion(clave: string, id: number): Promise<Estado> {
  return conSesion(clave, async () => {
    await borrarLocal(id);
    return listo();
  });
}

// ── Artistas ──

export async function guardarArtistaAccion(clave: string, id: number | null, escrito: DatosArtista): Promise<Estado> {
  return conSesion(clave, async () => {
    const datos = limpiarArtista(escrito);
    const errores = validarArtista(datos);
    if (errores.length) return { errores };
    if (id != null && !(await existeArtista(id))) return { errores: ["Este artista ya no existe: alguien lo borró. Para publicarlo, créalo como artista nuevo."] };
    const nuevo = await guardarArtista(datos, id ?? undefined);
    // Al crearlo se sigue editando: ahí se vinculan sus conciertos.
    return listo({ ir: id ? `/admin/${clave}/artistas?listo=editado` : `/admin/${clave}/artistas/${nuevo}?listo=creado` });
  });
}

export async function visibilidadArtistaAccion(clave: string, id: number, visible: boolean): Promise<Estado> {
  return conSesion(clave, async () => {
    await cambiarVisibilidadArtista(id, visible);
    return listo();
  });
}

export async function borrarArtistaAccion(clave: string, id: number): Promise<Estado> {
  return conSesion(clave, async () => {
    await borrarArtista(id);
    return listo();
  });
}

export async function buscarEventosAccion(clave: string, artistaId: number, texto: string): Promise<{ eventos: EventoVinculado[]; error?: string }> {
  let eventos: EventoVinculado[] = [];
  const r = await conSesion(clave, async () => {
    eventos = await buscarEventosParaVincular(artistaId, texto);
    return { errores: [] };
  });
  return { eventos, error: r.errores[0] };
}

// artistaId null: suelta el evento del artista.
export async function vincularEventoAccion(clave: string, eventoId: number, artistaId: number | null): Promise<Estado> {
  return conSesion(clave, async () => {
    if (artistaId != null && !(await existeArtista(artistaId))) return { errores: ["Este artista ya no existe."] };
    await vincularEvento(eventoId, artistaId);
    return listo();
  });
}

// ── Fotos ──

export async function subirFotoAccion(clave: string, formData: FormData): Promise<{ url?: string; error?: string }> {
  let url: string | undefined;
  const r = await conSesion(clave, async () => {
    const archivo = formData.get("foto");
    if (!(archivo instanceof File) || archivo.size === 0) return { errores: ["No llegó ninguna foto."] };
    const problema = problemaFoto(archivo);
    if (problema) return { errores: [problema] };
    url = await guardarFoto(archivo);
    return { errores: [] };
  });
  return { url, error: r.errores[0] };
}

// ── Fuentes ──

export async function guardarFuenteAccion(clave: string, id: string, formData: FormData): Promise<Estado> {
  return conSesion(clave, async () => {
    const errores = await guardarFuente(id, {
      activa: formData.get("activa") === "on",
      horasEntreListados: Number(formData.get("horas")),
      diasDelMes: String(formData.get("dias") ?? "").trim() || null,
    });
    return errores.length ? { errores } : { errores: [], ok: "Guardado" };
  });
}
