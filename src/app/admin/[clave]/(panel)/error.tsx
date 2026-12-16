"use client";

// Si una pantalla del panel no se puede cargar (ej. la base no responde).

import { useEffect } from "react";

export default function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="adm-errores" role="alert">
      <strong>No se pudo cargar esta pantalla.</strong>
      <p>Puede ser un problema momentáneo de conexión con la base de datos.</p>
      <button className="ghost" onClick={() => retry()}>Intentar de nuevo</button>
    </div>
  );
}
