// Descarga el feed de MITECO a .cache/raw.json (no se versiona) y añade las medias de hoy a data/historico.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { URL_MITECO, RAW, normalizar, agregar, leerHistorico, guardarHistorico, actualizarHistorico } from './lib.mjs';

let json;
for (let i = 1; i <= 4; i++) {
  try {
    const r = await fetch(URL_MITECO, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    json = JSON.parse(await r.text()); // el feed puede traer BOM
    if (json.ResultadoConsulta === 'OK' && json.ListaEESSPrecio?.length > 5000) break;
    throw new Error('respuesta incompleta');
  } catch (e) {
    console.error(`fetch: intento ${i} fallido: ${e.message}`);
    json = null;
    await new Promise((r) => setTimeout(r, 5000 * i));
  }
}
if (!json) process.exit(1);
mkdirSync(dirname(RAW), { recursive: true });
writeFileSync(RAW, JSON.stringify(json));
const { fecha, stations } = normalizar(json);
if (!fecha) { console.error('fetch: fecha ilegible: ' + json.Fecha); process.exit(1); }
guardarHistorico(actualizarHistorico(leerHistorico(), fecha.dia, agregar(stations)));
console.log(`fetch: ${stations.length} estaciones, datos de ${fecha.dia} ${fecha.hora}`);
