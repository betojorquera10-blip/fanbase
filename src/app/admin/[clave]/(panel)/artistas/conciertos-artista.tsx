"use client";

// Conciertos de un artista: eventos de la cartelera (manuales o de ticketeras)
// vinculados a su ficha. Desde la ficha se llega al evento y desde el evento a
// la ficha.

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatearFecha, hoyEnChile } from "@/lib/fechas";
import type { EventoVinculado } from "@/lib/admin/artistas";
import { buscarEventosAccion, vincularEventoAccion } from "../acciones";
import { useClave, useEnvio } from "../componentes";

const fechas = (e: EventoVinculado) => {
  const lista = [...e.fechas].sort();
  if (lista.length === 0) return "Sin fecha";
  const texto = (f: string) => `${formatearFecha(f)} ${f.slice(0, 4)}`;
  return lista.length === 1 ? texto(lista[0]) : `${texto(lista[0])} y ${lista.length - 1} ${lista.length === 2 ? "función más" : "funciones más"}`;
};

export function ConciertosArtista({ artistaId, eventos }: { artistaId: number; eventos: EventoVinculado[] }) {
  const clave = useClave();
  const router = useRouter();
  const { estado, pendiente, enviar } = useEnvio();
  const [texto, setTexto] = useState("");
  const [resultados, setResultados] = useState<EventoVinculado[] | null>(null);
  const [errorBusqueda, setErrorBusqueda] = useState<string>();
  const [buscando, iniciarBusqueda] = useTransition();
  const hoy = hoyEnChile();
  const yaPaso = (e: EventoVinculado) => e.fechas.length > 0 && e.fechas.every((f) => f < hoy);

  const vincular = (eventoId: number, artista: number | null) =>
    enviar(async () => {
      const r = await vincularEventoAccion(clave, eventoId, artista);
      if (r.errores.length === 0) {
        setResultados((rs) => rs?.filter((x) => x.id !== eventoId) ?? null);
        router.refresh();
      }
      return r;
    });

  const buscar = () =>
    iniciarBusqueda(async () => {
      try {
        const r = await buscarEventosAccion(clave, artistaId, texto);
        setResultados(r.eventos);
        setErrorBusqueda(r.error);
      } catch {
        setErrorBusqueda("No se pudo buscar. Revisa tu internet e intenta de nuevo.");
      }
    });

  return (
    <section className="adm-form adm-conciertos">
      <fieldset>
        <legend>Conciertos en FanBase</legend>
        <p className="muted">
          Eventos de la cartelera de este artista. Los próximos salen en su ficha con link al evento, y el evento muestra «Conoce al artista».
          Cuando pasa la fecha, quedan en su historial.
        </p>
        {eventos.length === 0 ? (
          <p className="muted">Todavía no tiene conciertos vinculados.</p>
        ) : (
          <div className="adm-lista">
            {eventos.map((e) => (
              <div key={e.id} className={`adm-item ${e.visible ? "" : "adm-inactiva"}`}>
                <div className="adm-item-texto">
                  <strong>{e.nombre}</strong>
                  <span className="muted">{fechas(e)}{e.lugar && ` · ${e.lugar}`}</span>
                  <span className="muted">{e.fuente}{yaPaso(e) ? " · Ya pasó (va al historial)" : ""}{!e.visible && " · No visible en la cartelera"}</span>
                </div>
                <div className="adm-acciones">
                  {e.grupoManual && <Link className="ghost" href={`/admin/${clave}/eventos/${e.grupoManual}`}>Editar evento</Link>}
                  <button type="button" className="ghost adm-peligro" disabled={pendiente} onClick={() => vincular(e.id, null)}>Quitar del artista</button>
                </div>
              </div>
            ))}
          </div>
        )}
        {estado.errores.map((e) => <p key={e} className="adm-error-texto" role="alert">{e}</p>)}

        <div className="adm-botonera">
          <Link className="primary" href={`/admin/${clave}/eventos/nuevo?artista=${artistaId}`}>+ Crear concierto</Link>
        </div>

        <h3>Vincular un evento que ya está en la cartelera</h3>
        <p className="muted">Por ejemplo, un show suyo publicado en una ticketera. Busca por el nombre del evento o del artista.</p>
        <div
          className="adm-fila"
          onKeyDown={(ev) => {
            if (ev.key === "Enter") {
              ev.preventDefault();
              buscar();
            }
          }}
        >
          <label className="adm-campo adm-crece">
            <span>Buscar evento</span>
            <input value={texto} onChange={(ev) => setTexto(ev.target.value)} placeholder="Al menos 3 letras" />
          </label>
          <button type="button" className="ghost" disabled={buscando || texto.trim().length < 3} onClick={buscar}>{buscando ? "Buscando…" : "Buscar"}</button>
        </div>
        {errorBusqueda && <p className="adm-error-texto">{errorBusqueda}</p>}
        {resultados && !buscando && (
          resultados.length === 0 ? (
            <p className="muted">No hay eventos con ese nombre (sin contar los que ya están vinculados a este artista).</p>
          ) : (
            <div className="adm-lista">
              {resultados.map((e) => (
                <div key={e.id} className="adm-item">
                  <div className="adm-item-texto">
                    <strong>{e.nombre}</strong>
                    <span className="muted">{fechas(e)}{e.lugar && ` · ${e.lugar}`}</span>
                    <span className="muted">{e.fuente}</span>
                  </div>
                  <div className="adm-acciones">
                    <button type="button" className="ghost" disabled={pendiente} onClick={() => vincular(e.id, artistaId)}>Vincular</button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </fieldset>
    </section>
  );
}
