"use client";

// Cargador manual de eventos: los mismos datos que tienen los eventos de las
// ticketeras, para que en el sitio se vean y filtren igual.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORIA_MUSICA } from "@/lib/categorias";
import { CATEGORIAS, formasCompra, pideContacto, pideEnlace } from "@/lib/admin/opciones";
import type { DatosEvento, LugarConocido } from "@/lib/admin/manuales";
import { guardarEventoAccion } from "../acciones";
import { Errores, SelectorRegionComuna, SubirFoto, UsarLugarConocido, useClave, useEnvio } from "../componentes";

interface Props {
  inicial: DatosEvento;
  grupo: string | null;
  generos: string[];
  lugares: LugarConocido[];
  artistas: { id: number; nombre: string }[];
}

// Next conserva las pantallas al navegar: sin la key, «+ Nuevo evento» se abriría
// con lo escrito la vez anterior. Con Atrás/Adelante sí se conserva.
export function FormularioEvento(props: Props) {
  return <Formulario key={useRouter().bfcacheId} {...props} />;
}

function Formulario({ inicial, grupo, generos, lugares, artistas }: Props) {
  const clave = useClave();
  const [d, setD] = useState<DatosEvento>(inicial);
  const { estado, pendiente, enviar } = useEnvio();
  const [subiendo, setSubiendo] = useState(false);
  const guardar = (datos: DatosEvento, cambiarDireccion = false) => enviar(() => guardarEventoAccion(clave, grupo, datos, cambiarDireccion));
  const cambiar = (parcial: Partial<DatosEvento>) => setD((x) => ({ ...x, ...parcial }));
  const cambiarFuncion = (i: number, parcial: Partial<DatosEvento["funciones"][number]>) =>
    cambiar({ funciones: d.funciones.map((f, k) => (k === i ? { ...f, ...parcial } : f)) });
  const cambiarEntrada = (i: number, parcial: Partial<DatosEvento["entradas"][number]>) =>
    cambiar({ entradas: d.entradas.map((e, k) => (k === i ? { ...e, ...parcial } : e)) });
  const musica = d.categoria === CATEGORIA_MUSICA;

  return (
    <form
      className="adm-form"
      onSubmit={(ev) => {
        ev.preventDefault();
        guardar(d);
      }}
    >
      <fieldset>
        <legend>1. El evento</legend>
        <div className="adm-grilla">
          <label className="adm-campo adm-ancho">
            <span>Nombre del evento *</span>
            <input value={d.nombre} onChange={(ev) => cambiar({ nombre: ev.target.value })} placeholder="Ej. Festival de bandas del Colegio San Andrés" />
          </label>
          <label className="adm-campo">
            <span>Categoría *</span>
            <select value={d.categoria} onChange={(ev) => cambiar({ categoria: ev.target.value })}>
              {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          {musica ? (
            <label className="adm-campo">
              <span>Género musical</span>
              <input value={d.genero} onChange={(ev) => cambiar({ genero: ev.target.value })} list="generos" placeholder="Ej. Rock, Jazz, Cumbia" />
              <datalist id="generos">{generos.map((g) => <option key={g} value={g} />)}</datalist>
            </label>
          ) : <span />}
          <label className="adm-campo adm-ancho">
            <span>Artista, elenco u organizador</span>
            <input value={d.artista} onChange={(ev) => cambiar({ artista: ev.target.value })} placeholder="Opcional" />
          </label>
          {artistas.length > 0 && (
            <label className="adm-campo adm-ancho">
              <span>Ficha de artista (panel → Artistas)</span>
              <select
                value={d.artistaId ?? ""}
                onChange={(ev) => {
                  const artistaId = ev.target.value ? Number(ev.target.value) : null;
                  const nombre = artistas.find((a) => a.id === artistaId)?.nombre;
                  // Si el campo de artista está vacío, se llena con el nombre de la ficha.
                  cambiar({ artistaId, ...(nombre && !d.artista.trim() ? { artista: nombre } : {}) });
                }}
              >
                <option value="">Ninguna</option>
                {artistas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
              <small className="muted">El evento muestra «Conoce al artista» y aparece en su ficha.</small>
            </label>
          )}
          <label className="adm-campo adm-ancho">
            <span>Descripción</span>
            <textarea
              rows={5}
              value={d.descripcion}
              onChange={(ev) => cambiar({ descripcion: ev.target.value })}
              placeholder={"La primera línea se muestra como bajada.\n\nDeja una línea en blanco entre párrafos."}
            />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>2. Fechas</legend>
        <p className="muted">Si el evento tiene varias funciones, agrega una fila por cada una. Para exposiciones o ferias de varios días, usa «Hasta».</p>
        {d.funciones.map((f, i) => (
          <div key={i} className="adm-fila">
            <label className="adm-campo"><span>Fecha *</span><input type="date" value={f.fecha} onChange={(ev) => cambiarFuncion(i, { fecha: ev.target.value })} /></label>
            <label className="adm-campo"><span>Hora</span><input type="time" value={f.hora} onChange={(ev) => cambiarFuncion(i, { hora: ev.target.value })} /></label>
            <label className="adm-campo"><span>Hasta (opcional)</span><input type="date" value={f.fechaFin} min={f.fecha} onChange={(ev) => cambiarFuncion(i, { fechaFin: ev.target.value })} /></label>
            {d.funciones.length > 1 && (
              <button type="button" className="adm-link adm-quitar" onClick={() => cambiar({ funciones: d.funciones.filter((_, k) => k !== i) })}>Quitar</button>
            )}
          </div>
        ))}
        <button type="button" className="ghost" onClick={() => cambiar({ funciones: [...d.funciones, { ...d.funciones[d.funciones.length - 1], fecha: "", fechaFin: "" }] })}>
          + Agregar otra función
        </button>
      </fieldset>

      <fieldset>
        <legend>3. Lugar</legend>
        <div className="adm-grilla">
          <UsarLugarConocido lugares={lugares} onElegir={(l) => cambiar({ lugar: { nombre: l.nombre, region: l.region, comuna: l.comuna, direccion: l.direccion } })} />
          <label className="adm-campo adm-ancho">
            <span>Nombre del lugar *</span>
            <input value={d.lugar.nombre} onChange={(ev) => cambiar({ lugar: { ...d.lugar, nombre: ev.target.value } })} placeholder="Ej. Gimnasio Colegio San Andrés" />
          </label>
          <SelectorRegionComuna region={d.lugar.region} comuna={d.lugar.comuna} onCambio={(region, comuna) => cambiar({ lugar: { ...d.lugar, region, comuna } })} />
          <label className="adm-campo adm-ancho">
            <span>Dirección *</span>
            <input value={d.lugar.direccion} onChange={(ev) => cambiar({ lugar: { ...d.lugar, direccion: ev.target.value } })} placeholder="Ej. Av. Pedro de Valdivia 1234" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>4. Foto o afiche</legend>
        <SubirFoto url={d.imagenUrl} onCambio={(imagenUrl) => cambiar({ imagenUrl })} onSubiendo={setSubiendo} texto="Se muestra en la tarjeta del evento. Mejor horizontal." />
      </fieldset>

      <fieldset>
        <legend>5. Entradas</legend>
        <label className="adm-check">
          <input type="checkbox" checked={d.gratis} onChange={(ev) => cambiar({ gratis: ev.target.checked, formaCompra: formasCompra(ev.target.checked)[0].id })} /> Evento gratis
        </label>
        {!d.gratis && (
          <>
            <p className="muted">Un tipo de entrada por fila (General, Estudiante, VIP…). El precio en pesos, sin puntos.</p>
            {d.entradas.map((e, i) => (
              <div key={i} className="adm-fila">
                <label className="adm-campo"><span>Tipo de entrada</span><input value={e.nombre} onChange={(ev) => cambiarEntrada(i, { nombre: ev.target.value })} /></label>
                <label className="adm-campo"><span>Precio $</span><input inputMode="numeric" value={e.precio} onChange={(ev) => cambiarEntrada(i, { precio: ev.target.value })} placeholder="5000" /></label>
                <label className="adm-check"><input type="checkbox" checked={e.agotado} onChange={(ev) => cambiarEntrada(i, { agotado: ev.target.checked })} /> Agotada</label>
                {d.entradas.length > 1 && (
                  <button type="button" className="adm-link adm-quitar" onClick={() => cambiar({ entradas: d.entradas.filter((_, k) => k !== i) })}>Quitar</button>
                )}
              </div>
            ))}
            <button type="button" className="ghost" onClick={() => cambiar({ entradas: [...d.entradas, { nombre: "", precio: "", agotado: false }] })}>
              + Agregar tipo de entrada
            </button>
          </>
        )}
        <div className="adm-grilla adm-separado">
          <label className="adm-campo adm-ancho">
            <span>{d.gratis ? "¿Cómo se entra? *" : "¿Cómo se consiguen las entradas? *"}</span>
            <select value={d.formaCompra} onChange={(ev) => cambiar({ formaCompra: ev.target.value as DatosEvento["formaCompra"] })}>
              {formasCompra(d.gratis).map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          </label>
          {pideEnlace(d.formaCompra) && (
            <label className="adm-campo adm-ancho">
              <span>{d.formaCompra === "link" ? "Link de compra *" : "Link de inscripción"}</span>
              <input type="url" value={d.enlace} onChange={(ev) => cambiar({ enlace: ev.target.value })} placeholder="https://" />
            </label>
          )}
          {pideContacto(d.formaCompra) && (
            <label className="adm-campo adm-ancho">
              <span>{d.formaCompra === "contacto" ? "Teléfono, WhatsApp o correo *" : "Contacto para inscribirse"}</span>
              <input value={d.contacto} onChange={(ev) => cambiar({ contacto: ev.target.value })} placeholder="+56 9 1234 5678 o correo@ejemplo.cl" />
            </label>
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend>6. Publicación</legend>
        <label className="adm-check">
          <input type="checkbox" checked={d.visible} onChange={(ev) => cambiar({ visible: ev.target.checked })} /> Visible en el sitio
        </label>
        <p className="muted">En el sitio aparece como «Publicado por FanBase».</p>
      </fieldset>

      <Errores errores={estado.errores} />
      {estado.confirmar && !pendiente && (
        <div className="adm-errores" role="alert">
          <strong>Este lugar ya tiene otra dirección: «{estado.confirmar.direccion}»</strong>
          <p>
            {estado.confirmar.eventos === 1 ? "La usa otro evento" : `La usan otros ${estado.confirmar.eventos} eventos`}. Si la cambias, cambia en{" "}
            {estado.confirmar.eventos === 1 ? "los dos" : "todos"}. Si en realidad es otro lugar, escríbele otro nombre.
          </p>
          <div className="adm-botonera">
            <button
              type="button"
              className="ghost"
              onClick={() => {
                const conLaRegistrada = { ...d, lugar: { ...d.lugar, direccion: estado.confirmar!.direccion } };
                setD(conLaRegistrada);
                guardar(conLaRegistrada);
              }}
            >
              Guardar con la dirección ya registrada
            </button>
            <button type="button" className="ghost" onClick={() => guardar(d, true)}>Cambiarla en todos</button>
          </div>
        </div>
      )}
      <div className="adm-botonera">
        <button className="primary" disabled={pendiente || subiendo}>{subiendo ? "Subiendo la foto…" : pendiente ? "Guardando…" : grupo ? "Guardar cambios" : "Publicar evento"}</button>
        <Link className="ghost" href={`/admin/${clave}/eventos`}>Cancelar</Link>
      </div>
    </form>
  );
}
