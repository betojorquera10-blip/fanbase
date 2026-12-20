"use client";

// Lugares de las ticketeras que son este local. Sus eventos salen en la ficha
// del local y en el filtro «Local o recinto» de la portada.

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RecintoPanel } from "@/lib/admin/locales";
import { buscarRecintosAccion, vincularRecintoAccion } from "../acciones";
import { useClave, useEnvio } from "../componentes";

const eventos = (n: number) => (n === 0 ? "Sin eventos próximos" : `${n} ${n === 1 ? "evento próximo" : "eventos próximos"}`);

export function RecintosLocal({ barId, nombre, recintos, esEjemplo }: { barId: number; nombre: string; recintos: RecintoPanel[]; esEjemplo: boolean }) {
  const clave = useClave();
  const router = useRouter();
  const { estado, pendiente, enviar } = useEnvio();
  const [texto, setTexto] = useState(nombre);
  const [resultados, setResultados] = useState<RecintoPanel[] | null>(null);
  const [errorBusqueda, setErrorBusqueda] = useState<string>();
  const [buscando, iniciarBusqueda] = useTransition();

  const vincular = (recintoId: number, local: number | null) =>
    enviar(async () => {
      const r = await vincularRecintoAccion(clave, recintoId, local);
      if (r.errores.length === 0) {
        setResultados((rs) => rs?.filter((x) => x.id !== recintoId) ?? null);
        router.refresh();
      }
      return r;
    });

  const buscar = () =>
    iniciarBusqueda(async () => {
      try {
        const r = await buscarRecintosAccion(clave, barId, texto);
        setResultados(r.recintos);
        setErrorBusqueda(r.error);
      } catch {
        setErrorBusqueda("No se pudo buscar. Revisa tu internet e intenta de nuevo.");
      }
    });

  return (
    <section className="adm-form adm-conciertos">
      <fieldset>
        <legend>Lugares en las ticketeras</legend>
        <p className="muted">
          Cada ticketera escribe el lugar a su manera («La Batuta», «Bar La Batuta - Ñuñoa»). Vincula aquí los que son este local: sus
          eventos aparecen en su ficha y en el filtro «Local o recinto» de la portada.
        </p>
        {esEjemplo && <p className="adm-error-texto">Es un local de ejemplo: guárdalo con sus datos reales para que se una con los lugares de las ticketeras.</p>}
        {recintos.length === 0 ? (
          <p className="muted">Todavía no tiene lugares vinculados.</p>
        ) : (
          <div className="adm-lista">
            {recintos.map((r) => (
              <div key={r.id} className="adm-item">
                <div className="adm-item-texto">
                  <strong>{r.nombre}</strong>
                  <span className="muted">{[r.comuna, r.direccion].filter(Boolean).join(" · ") || "Sin dirección"}</span>
                  <span className="muted">
                    {eventos(r.proximos)}
                    {r.automatico && " · Unido solo, por tener el mismo nombre"}
                  </span>
                </div>
                <div className="adm-acciones">
                  {!r.automatico && (
                    <button type="button" className="ghost adm-peligro" disabled={pendiente} onClick={() => vincular(r.id, null)}>Quitar</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {estado.errores.map((e) => <p key={e} className="adm-error-texto" role="alert">{e}</p>)}

        <h3>Buscar un lugar para vincular</h3>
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
            <span>Nombre del lugar</span>
            <input value={texto} onChange={(ev) => setTexto(ev.target.value)} placeholder="Al menos 3 letras, ej. batuta" />
          </label>
          <button type="button" className="ghost" disabled={buscando || texto.trim().length < 3} onClick={buscar}>{buscando ? "Buscando…" : "Buscar"}</button>
        </div>
        {errorBusqueda && <p className="adm-error-texto">{errorBusqueda}</p>}
        {resultados && !buscando && (
          resultados.length === 0 ? (
            <p className="muted">No hay lugares con ese nombre en las ticketeras (sin contar los que ya son de este local). Prueba con una parte del nombre.</p>
          ) : (
            <div className="adm-lista">
              {resultados.map((r) => (
                <div key={r.id} className="adm-item">
                  <div className="adm-item-texto">
                    <strong>{r.nombre}</strong>
                    <span className="muted">{[r.comuna, r.direccion].filter(Boolean).join(" · ") || "Sin dirección"}</span>
                    <span className="muted">
                      {eventos(r.proximos)}
                      {r.otroLocal && ` · Hoy es de «${r.otroLocal}»`}
                    </span>
                  </div>
                  <div className="adm-acciones">
                    <button type="button" className="ghost" disabled={pendiente} onClick={() => vincular(r.id, barId)}>Vincular</button>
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
