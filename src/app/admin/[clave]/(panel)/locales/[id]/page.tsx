import { notFound } from "next/navigation";
import { exigirSesion } from "@/lib/admin/sesion";
import { generosConocidos, leerLocal, slugDelLocal } from "@/lib/admin/manuales";
import { recintosDelLocalPanel } from "@/lib/admin/locales";
import { prisma } from "@/lib/db";
import { FormularioLocal } from "../formulario-local";
import { RecintosLocal } from "../recintos-local";

export default async function EditarLocal({ params, searchParams }: PageProps<"/admin/[clave]/locales/[id]">) {
  const { clave, id } = await params;
  await exigirSesion(clave);
  const { listo } = await searchParams;
  const n = Number(id);
  const valido = Number.isInteger(n) && n > 0;
  const [local, generos, slug, recintos, ejemplo] = await Promise.all([
    valido ? leerLocal(n) : null,
    generosConocidos(),
    valido ? slugDelLocal(n) : null,
    valido ? recintosDelLocalPanel(n) : [],
    valido ? prisma.bar.findUnique({ where: { id: n }, select: { esEjemplo: true } }) : null,
  ]);
  if (!local) notFound();
  return (
    <>
      <section className="adm-titulo">
        <h1>Editar local</h1>
        <p className="muted">
          {local.nombre}
          {slug ? (
            <> · Ficha pública: <a href={`/locales/${slug}`} target="_blank" rel="noopener">/locales/{slug} ↗</a></>
          ) : (
            " · Al guardarlo se crea su ficha pública."
          )}
        </p>
      </section>
      {listo === "creado" && <div className="adm-aviso">✓ Local publicado. Ahora puedes vincular sus lugares de las ticketeras más abajo.</div>}
      <FormularioLocal inicial={local} id={n} generos={generos} />
      <RecintosLocal barId={n} nombre={local.nombre} recintos={recintos} esEjemplo={Boolean(ejemplo?.esEjemplo)} />
    </>
  );
}

// Herramienta interna: puede esperar a la base de datos al cargar.
export const instant = false;
