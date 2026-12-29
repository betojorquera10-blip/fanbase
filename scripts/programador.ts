// Buscador diario en el VPS (servicio "buscador" de EasyPanel). Queda siempre
// encendido y una vez al día, desde las 10:00 hora de Chile:
//   1. lee las fuentes (`npm run scrape`, contra DATABASE_URL = producción),
//   2. copia producción a staging (`npm run copiar-a-staging`).
// Omite las fuentes de OMITIR_FUENTES (por defecto "ticketmaster,rancagua":
// bloquean las direcciones de servidores, así que las lee la tarea programada
// de Windows, scripts/scrape-programado.ps1). Vacía ("") para leerlas todas.
//
//   npm run programador
//
// Variables: DATABASE_URL (producción), PRODUCCION_DATABASE_URL y
// STAGING_DATABASE_URL (para la copia). HORA_BUSCADOR cambia la hora ("10:00").
//
// Recuerda en un archivo el último día que corrió. Si el servicio se reinicia
// después de las 10:00 sin ese archivo, vuelve a correr: no es grave, porque
// cada fuente respeta su frecuencia y solo lee lo que le toca.

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const HORA = process.env.HORA_BUSCADOR ?? "10:00";
const ARCHIVO = path.join(process.env.CARPETA_ESTADO ?? "/tmp", "fanbase-ultimo-dia.txt");

const ahoraEnChile = () => {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date());
  const p = (t: string) => partes.find((x) => x.type === t)!.value;
  return { dia: `${p("year")}-${p("month")}-${p("day")}`, hora: `${p("hour")}:${p("minute")}` };
};

const ultimoDia = () => {
  try {
    return fs.readFileSync(ARCHIVO, "utf8").trim();
  } catch {
    return "";
  }
};

const OMITIR = process.env.OMITIR_FUENTES ?? "ticketmaster,rancagua";

const correr = (script: string, extra: string[] = []) =>
  new Promise<number>((listo) => {
    const p = spawn("npm", ["run", script, ...(extra.length ? ["--", ...extra] : [])], { stdio: "inherit" });
    p.on("close", (codigo) => listo(codigo ?? 1));
    p.on("error", () => listo(1));
  });

let corriendo = false;

async function revisar() {
  const { dia, hora } = ahoraEnChile();
  if (corriendo || hora < HORA || ultimoDia() === dia) return;
  corriendo = true;
  try {
    console.log(`[programador] ${dia} ${hora}: empieza el buscador diario.`);
    const scrape = await correr("scrape", OMITIR.trim() ? ["--omitir", OMITIR.trim()] : []);
    console.log(`[programador] Fuentes listas (código ${scrape}). Copiando a staging…`);
    // Copia aunque alguna fuente haya fallado: lo que sí se actualizó también sirve.
    const copia = await correr("copiar-a-staging");
    console.log(`[programador] Copia a staging lista (código ${copia}).`);
    fs.writeFileSync(ARCHIVO, dia);
  } catch (err) {
    console.error("[programador] ERROR:", err);
  } finally {
    corriendo = false;
  }
}

console.log(`[programador] Encendido. Corre todos los días desde las ${HORA} (hora de Chile).`);
revisar();
setInterval(revisar, 60_000);
