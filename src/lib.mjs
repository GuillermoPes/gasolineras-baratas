// Lógica de datos: parseo del feed de MITECO, agregados, rankings, slugs, distancia, histórico.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const RAW = join(root, '.cache/raw.json');
export const HIST = join(root, 'data/historico.json');
export const STATE = join(root, 'data/state.json');
export const URL_MITECO = 'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/EstacionesTerrestres/';

export const FUELS = [
  { k: 'g95', f: 'Precio Gasolina 95 E5', n: 'Gasolina 95 E5' },
  { k: 'g98', f: 'Precio Gasolina 98 E5', n: 'Gasolina 98 E5' },
  { k: 'goa', f: 'Precio Gasoleo A', n: 'Gasóleo A' },
  { k: 'gop', f: 'Precio Gasoleo Premium', n: 'Gasóleo Premium' },
  { k: 'glp', f: 'Precio Gases licuados del petróleo', n: 'GLP (autogás)' },
];
export const FUEL = Object.fromEntries(FUELS.map((f) => [f.k, f]));
const MAIN = new Set(FUELS.map((f) => f.f));
// Canarias (35, 38), Ceuta (51) y Melilla (52): otros impuestos (IGIC/IPSI en lugar de IVA).
export const ISLAS = new Set(['35', '38', '51', '52']);

// "1,399" -> 1.399; vacío = no se vende. ponytail: rango 0,2–6 €/l descarta erratas del feed; ajustar si el precio sale de ahí.
export const parsePrecio = (s) => {
  const t = String(s ?? '').trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0.2 && n < 6 ? n : null;
};
const parseCoord = (s) => { const n = Number(String(s ?? '').trim().replace(',', '.')); return Number.isFinite(n) && n !== 0 ? n : null; };
export const slugify = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// "04/12/2026 21:50:02" -> { dia: '2026-12-04', hora: '21:50' }
export const parseFecha = (s) => { const m = /(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)/.exec(s || ''); return m ? { dia: `${m[3]}-${m[2]}-${m[1]}`, hora: m[4] } : null; };

const SMALL = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en']);
// "CORUÑA (A)" -> "A Coruña"; "PALMAS (LAS)" -> "Las Palmas"
export const articulo = (s) => s.replace(/^(.*?)\s*\((A|AS|O|OS|EL|LA|LAS|LOS|L'|ELS|LES|ILLES)\)$/i, (_, n, art) => (art.endsWith("'") ? art + n : `${art} ${n}`));
export const titulo = (s) => articulo(s.trim()).toLowerCase().replace(/(^|[\s/(-])(\S)/g, (m, a, b, off, str) => {
  const w = str.slice(off + a.length).split(/[\s/)-]/)[0];
  return a + (off > 0 && SMALL.has(w) ? b : b.toUpperCase());
});
export const nombreMuni = (s) => { const t = articulo(String(s).trim()); return t === t.toUpperCase() ? titulo(t) : t; };

// Dirección corta para distinguir estaciones del mismo rótulo: "Avenida Fabregada, 55" -> "Av. Fabregada, 55".
export const dirCorta = (d, n = 32) => {
  const t = String(d).replace(/^(Calle|Carrer)\s+(de\s+)?/i, 'C/ ').replace(/^Avenida\s+(de\s+)?/i, 'Av. ').replace(/^Carretera\s+/i, 'Ctra. ').replace(/,?\s*(S\/N|SN)$/i, '').trim();
  return t.length <= n ? t : t.slice(0, n - 1).replace(/[\s,]+\S*$/, '') + '…';
};

// Calidad de datos. Venta restringida (Tipo Venta "R", solo socios) y precios atípicos (< 75 % de la mediana provincial del combustible)
// no entran en rankings, medias ni «la más barata»; se muestran marcados.
export const UMBRAL_ATIPICO = 0.75, MIN_MEDIANA = 5; // ponytail: con menos de 5 precios en la provincia la mediana no es fiable y no se marca nada.
export const mediana = (xs) => { const a = [...xs].sort((x, y) => x - y), n = a.length; return n ? (n % 2 ? a[n >> 1] : (a[n / 2 - 1] + a[n / 2]) / 2) : null; };
export function marcar(stations) {
  const g = {};
  for (const s of stations) if (!s.restr) for (const f of FUELS) if (s.p[f.k] != null) (g[s.pid + f.k] ||= []).push(s.p[f.k]);
  const med = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.length >= MIN_MEDIANA ? mediana(v) : null]));
  for (const s of stations) { s.out = {}; for (const f of FUELS) { const m = med[s.pid + f.k]; if (m && s.p[f.k] != null && s.p[f.k] < m * UMBRAL_ATIPICO) s.out[f.k] = true; } }
  return stations;
}
export const elegible = (s, k) => s.p[k] != null && !s.restr && !s.out?.[k];

export function normalizar(json) {
  const fecha = parseFecha(json.Fecha);
  const vistos = new Set();
  const stations = json.ListaEESSPrecio.filter((e) => !vistos.has(e.IDEESS) && vistos.add(e.IDEESS)).map((e) => {
    const lat = parseCoord(e.Latitud), lon = parseCoord(e['Longitud (WGS84)']);
    const p = {};
    for (const f of FUELS) p[f.k] = parsePrecio(e[f.f]);
    const otros = Object.entries(e).filter(([k, v]) => k.startsWith('Precio ') && !MAIN.has(k) && parsePrecio(v)).map(([k, v]) => [k.slice(7), parsePrecio(v)]);
    return { id: e.IDEESS, rotulo: (e['Rótulo'] || 'Gasolinera').trim(), dir: titulo(e['Dirección'] || ''), cp: e['C.P.'], muni: nombreMuni(e.Municipio), mid: e.IDMunicipio, prov: titulo(e.Provincia), pid: e.IDProvincia, lat, lon, horario: (e.Horario || '').trim(), restr: String(e['Tipo Venta'] || '').trim().toUpperCase() === 'R', p, otros, isla: ISLAS.has(e.IDProvincia) };
  }).filter((s) => s.lat != null && s.lon != null && Object.values(s.p).some(Boolean));
  return { fecha, stations: marcar(stations) };
}

export const media = (xs) => { xs = xs.filter((x) => x != null); return xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 1e4) / 1e4 : null; };
const medias = (sts) => FUELS.map((f) => media(sts.map((s) => (elegible(s, f.k) ? s.p[f.k] : null))));
// Entrada de histórico: { pen:[5], isl:[5], prov:{pid:[5]} } (orden de FUELS).
export function agregar(stations) {
  const pids = [...new Set(stations.map((s) => s.pid))].sort();
  return { pen: medias(stations.filter((s) => !s.isla)), isl: medias(stations.filter((s) => s.isla)), prov: Object.fromEntries(pids.map((id) => [id, medias(stations.filter((s) => s.pid === id))])) };
}
export const mediaDe = (arr, k) => arr?.[FUELS.findIndex((f) => f.k === k)] ?? null;
export const delta = (hoy, ayer) => (hoy == null || ayer == null ? null : Math.round((hoy - ayer) * 1e4) / 1e4);

export const ranking = (items, get, asc = true) => items.map((x) => [x, get(x)]).filter(([, v]) => v != null).sort((a, b) => (asc ? a[1] - b[1] : b[1] - a[1]) || String(a[0].id ?? a[0]).localeCompare(String(b[0].id ?? b[0]))).map(([x]) => x);
export const baratas = (sts, k, n) => ranking(sts.filter((s) => elegible(s, k)), (s) => s.p[k]).slice(0, n);

export function haversine(a, b) {
  const r = (x) => (x * Math.PI) / 180, dl = r(b.lat - a.lat), dn = r(b.lon - a.lon);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
// Rejilla de 0,2° (~22 km de lat) para no comparar todas contra todas.
const celda = (v) => Math.floor(v / 0.2);
export function rejilla(stations) {
  const g = new Map();
  for (const s of stations) { const key = `${celda(s.lat)},${celda(s.lon)}`; (g.get(key) || g.set(key, []).get(key)).push(s); }
  return g;
}
export function cercanas(s, g, k, { km = 5, n = 5 } = {}) {
  const cx = celda(s.lat), cy = celda(s.lon), c = [];
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of g.get(`${cx + i},${cy + j}`) || []) {
    if (o.id === s.id || !elegible(o, k)) continue;
    const d = haversine(s, o);
    if (d <= km) c.push({ ...o, d });
  }
  return c.sort((a, b) => a.p[k] - b.p[k] || a.d - b.d || a.id.localeCompare(b.id)).slice(0, n);
}

const readJson = (f, dflt) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : dflt);
export const leerHistorico = () => readJson(HIST, {});
export const leerEstado = () => readJson(STATE, {});
export function guardarEstado(s) { mkdirSync(dirname(STATE), { recursive: true }); writeFileSync(STATE, JSON.stringify(s, null, 1) + '\n'); }
export const leerRaw = () => normalizar(JSON.parse(readFileSync(RAW, 'utf8')));
// Una línea por día (diffs pequeños). ponytail: 400 días (~1 MB); recortar o dividir por año si crece.
export function actualizarHistorico(h, dia, entrada, max = 400) {
  const out = { ...h, [dia]: entrada };
  return Object.fromEntries(Object.keys(out).sort().slice(-max).map((k) => [k, out[k]]));
}
export const guardarHistorico = (h) => { mkdirSync(dirname(HIST), { recursive: true }); writeFileSync(HIST, '{\n' + Object.entries(h).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n'); };
export const diaAnterior = (h, dia) => Object.keys(h).filter((k) => k < dia).sort().pop() ?? null;
