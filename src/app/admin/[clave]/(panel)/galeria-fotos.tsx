"use client";

// Galería de fotos de una ficha (artista o local): se suben de a una, se
// reordenan con las flechas y se quitan.

import { MAX_FOTOS_GALERIA } from "@/lib/artistas-comun";
import { SubirFoto } from "./componentes";

const mover = (lista: string[], i: number, paso: number) => {
  const j = i + paso;
  if (j < 0 || j >= lista.length) return lista;
  const copia = [...lista];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
};

export function GaleriaFotos({ fotos, onCambio, onAgregar, onSubiendo, texto }: {
  fotos: string[];
  onCambio: (fotos: string[]) => void;
  // Aparte de onCambio: la foto termina de subir después, cuando la lista ya pudo cambiar.
  onAgregar: (url: string) => void;
  onSubiendo: (subiendo: boolean) => void;
  texto: string;
}) {
  return (
    <>
      {fotos.length > 0 && (
        <div className="adm-galeria">
          {fotos.map((url, i) => (
            <div key={url} className="adm-galeria-item">
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa del panel */}
              <img src={url} alt="" />
              <div className="adm-galeria-botones">
                <button type="button" className="adm-link" disabled={i === 0} onClick={() => onCambio(mover(fotos, i, -1))} aria-label="Mover antes">←</button>
                <button type="button" className="adm-link" onClick={() => onCambio(fotos.filter((_, k) => k !== i))}>Quitar</button>
                <button type="button" className="adm-link" disabled={i === fotos.length - 1} onClick={() => onCambio(mover(fotos, i, 1))} aria-label="Mover después">→</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {fotos.length < MAX_FOTOS_GALERIA && (
        <SubirFoto key={fotos.length} url="" onCambio={(url) => url && onAgregar(url)} onSubiendo={onSubiendo} texto={texto} />
      )}
    </>
  );
}
