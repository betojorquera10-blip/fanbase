"use client";

// Piezas compartidas de las pantallas del panel de administración.

import { useState, useTransition } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { REGIONES } from "@/lib/regiones";
import type { LugarConocido } from "@/lib/admin/manuales";
import { guardarFuenteAccion, subirFotoAccion, type Estado } from "./acciones";

export function useClave(): string {
  return String(useParams<{ clave: string }>().clave);
}

// Envía un formulario sin que el navegador lo reinicie: con <form action>, React
// devuelve listas y casillas a su valor inicial al terminar, y se vería algo
// distinto de lo que se va a guardar. Si algo falla, lo escrito sigue ahí.
export function useEnvio() {
  const [estado, setEstado] = useState<Estado>({ errores: [] });
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();
  const enviar = (accion: () => Promise<Estado>) =>
    iniciar(async () => {
      let r: Estado;
      try {
        r = await accion();
      } catch {
        r = { errores: ["No se pudo conectar con el servidor. Revisa tu internet e intenta de nuevo: lo que escribiste sigue aquí."] };
      }
      setEstado(r);
      // replace: con «Atrás» no se vuelve a un formulario ya guardado.
      if (r.ir) router.replace(r.ir);
    });
  return { estado, pendiente, enviar };
}

export function NavAdmin() {
  const clave = useClave();
  const ruta = usePathname();
  const base = `/admin/${clave}`;
  const secciones = [
    { href: base, nombre: "Resumen" },
    { href: `${base}/eventos`, nombre: "Eventos manuales" },
    { href: `${base}/locales`, nombre: "Locales" },
    { href: `${base}/artistas`, nombre: "Artistas" },
  ];
  return (
    <nav className="nav adm-nav">
      {secciones.map((s) => {
        const activa = s.href === base ? ruta === base : ruta.startsWith(s.href);
        return (
          <Link key={s.href} href={s.href} className={`nav-link ${activa ? "active" : ""}`}>
            {s.nombre}
          </Link>
        );
      })}
      <a href="/" target="_blank" rel="noopener" className="nav-link">Ver sitio ↗</a>
    </nav>
  );
}

export function Errores({ errores }: { errores: string[] }) {
  if (errores.length === 0) return null;
  return (
    <div className="adm-errores" role="alert">
      <strong>No se guardó todavía:</strong>
      <ul>{[...new Set(errores)].map((e) => <li key={e}>{e}</li>)}</ul>
    </div>
  );
}

// Región → comuna. Al cambiar de región se suelta la comuna.
export function SelectorRegionComuna({ region, comuna, onCambio }: {
  region: string;
  comuna: string;
  onCambio: (region: string, comuna: string) => void;
}) {
  const comunas = REGIONES.find((r) => r.nombre === region)?.comunas ?? [];
  return (
    <>
      <label className="adm-campo">
        <span>Región *</span>
        <select value={region} onChange={(ev) => onCambio(ev.target.value, "")}>
          <option value="">Elige la región</option>
          {REGIONES.map((r) => <option key={r.nombre} value={r.nombre}>{r.nombre === "Metropolitana" ? "Región Metropolitana" : r.nombre}</option>)}
        </select>
      </label>
      <label className="adm-campo">
        <span>Comuna *</span>
        <select value={comuna} onChange={(ev) => onCambio(region, ev.target.value)} disabled={!region}>
          <option value="">{region ? "Elige la comuna" : "Primero elige la región"}</option>
          {[...comunas].sort((a, b) => a.localeCompare(b, "es")).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </label>
    </>
  );
}

// Para no reescribir un lugar que ya se usó.
export function UsarLugarConocido({ lugares, onElegir }: { lugares: LugarConocido[]; onElegir: (l: LugarConocido) => void }) {
  if (lugares.length === 0) return null;
  return (
    <label className="adm-campo adm-ancho">
      <span>Usar un lugar ya registrado (opcional)</span>
      <select
        value=""
        onChange={(ev) => {
          const l = lugares[Number(ev.target.value)];
          if (l) onElegir(l);
        }}
      >
        <option value="">Elegir…</option>
        {lugares.map((l, i) => <option key={`${l.nombre}|${l.comuna}`} value={i}>{l.nombre} · {l.comuna}</option>)}
      </select>
    </label>
  );
}

// Achica la foto en el navegador antes de subirla (máx. 1600 px, JPG): así
// pesa unos cientos de KB aunque venga directo de la cámara del celular.
async function achicar(archivo: File): Promise<Blob> {
  const MAX = 1600;
  const bitmap = await createImageBitmap(archivo).catch(() => {
    throw new Error("No se pudo leer la foto. Prueba con otra en JPG, PNG o WebP.");
  });
  const escala = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  const ctx = canvas.getContext("2d")!;
  // JPG no tiene transparencia: sin fondo, lo transparente de un PNG queda negro.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo procesar la foto."))), "image/jpeg", 0.85));
}

// onSubiendo: para no dejar guardar mientras la foto va en camino.
export function SubirFoto({ url, onCambio, onSubiendo, texto }: {
  url: string;
  onCambio: (url: string) => void;
  onSubiendo: (subiendo: boolean) => void;
  texto: string;
}) {
  const clave = useClave();
  const [estado, setEstado] = useState<{ subiendo: boolean; error?: string }>({ subiendo: false });

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    setEstado({ subiendo: true });
    onSubiendo(true);
    let error: string | undefined;
    let foto: File;
    try {
      foto = new File([await achicar(archivo)], "foto.jpg", { type: "image/jpeg" });
    } catch (err) {
      setEstado({ subiendo: false, error: err instanceof Error ? err.message : "No se pudo procesar la foto." });
      onSubiendo(false);
      return;
    }
    try {
      const fd = new FormData();
      fd.append("foto", foto);
      const r = await subirFotoAccion(clave, fd);
      if (r.url) onCambio(r.url);
      error = r.error;
    } catch {
      error = "No se pudo subir la foto. Revisa tu internet e intenta de nuevo.";
    }
    setEstado({ subiendo: false, error });
    onSubiendo(false);
  }

  return (
    <div className="adm-foto">
      <div className="adm-foto-vista">
        {/* eslint-disable-next-line @next/next/no-img-element -- vista previa de una foto recién subida */}
        {url ? <img src={url} alt="" /> : <span>Sin foto</span>}
      </div>
      <div className="adm-foto-acciones">
        <p className="muted">{texto}</p>
        <label className="ghost adm-boton-archivo">
          {estado.subiendo ? "Subiendo…" : url ? "Cambiar foto" : "Elegir foto"}
          <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={estado.subiendo} onChange={(ev) => {
            const archivo = ev.target.files?.[0];
            ev.target.value = ""; // para poder elegir de nuevo el mismo archivo
            elegir(archivo);
          }} />
        </label>
        {url && <button type="button" className="adm-link" disabled={estado.subiendo} onClick={() => onCambio("")}>Quitar foto</button>}
        {estado.error && <p className="adm-error-texto">{estado.error}</p>}
      </div>
    </div>
  );
}

// Botones Editar, Ocultar/Mostrar y Borrar de una fila de la lista.
export function AccionesFila({ visible, nombre, onVisible, onBorrar, editar }: {
  visible: boolean;
  nombre: string;
  onVisible: (visible: boolean) => Promise<Estado>;
  onBorrar: () => Promise<Estado>;
  editar: string;
}) {
  const { estado, pendiente, enviar } = useEnvio();
  const router = useRouter();
  const correr = (accion: () => Promise<Estado>) =>
    enviar(async () => {
      const r = await accion();
      if (r.errores.length === 0) router.refresh();
      return r;
    });
  return (
    <div className="adm-acciones">
      <Link className="ghost" href={editar}>Editar</Link>
      <button className="ghost" disabled={pendiente} onClick={() => correr(() => onVisible(!visible))}>
        {visible ? "Ocultar" : "Mostrar"}
      </button>
      <button
        className="ghost adm-peligro"
        disabled={pendiente}
        onClick={() => confirm(`¿Borrar "${nombre}"? No se puede deshacer.`) && correr(onBorrar)}
      >
        Borrar
      </button>
      {estado.errores.map((e) => <p key={e} className="adm-error-texto" role="alert">{e}</p>)}
    </div>
  );
}

// Una fuente del panel resumen: activa, cada cuántas horas y qué días del mes.
export function FormFuente({ id, activa, horas, dias }: { id: string; activa: boolean; horas: number; dias: string | null }) {
  const clave = useClave();
  const { estado, pendiente, enviar } = useEnvio();
  const router = useRouter();
  return (
    <form
      className="adm-fuente-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        const datos = new FormData(ev.currentTarget);
        enviar(async () => {
          const r = await guardarFuenteAccion(clave, id, datos);
          if (r.ok) router.refresh();
          return r;
        });
      }}
    >
      <label className="adm-check"><input type="checkbox" name="activa" defaultChecked={activa} /> Activa</label>
      <label>Cada <input name="horas" type="number" min={1} max={744} required defaultValue={horas} /> h</label>
      <label>Días del mes <input name="dias" defaultValue={dias ?? ""} placeholder="todos" size={7} /></label>
      <button className="ghost" disabled={pendiente}>{pendiente ? "…" : "Guardar"}</button>
      {estado.ok && !pendiente && <span className="adm-ok-texto">✓ {estado.ok}</span>}
      {!pendiente && estado.errores.map((e) => <span key={e} className="adm-error-texto">{e}</span>)}
    </form>
  );
}
