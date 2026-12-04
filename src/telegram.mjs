// Publica en Telegram el resumen diario (una vez por día de datos). Sin token o canal: no hace nada (código 0).
import { leerRaw, leerHistorico, leerEstado, guardarEstado, agregar, mediaDe, delta, ranking, baratas, diaAnterior, dirCorta } from './lib.mjs';
import { fmtFechaLarga, p3 } from './site/templates.mjs';

// parse_mode HTML de Telegram: solo hay que escapar & < > (y una sola vez; con esc() de la web salía L&amp;#39;Hospitalet).
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const flecha = (d) => (d == null ? '' : Math.abs(d) < 0.0005 ? ' =' : d > 0 ? ` ▲ +${p3(d)}` : ` ▼ −${p3(-d)}`);

export function mensaje({ dia, hora, stations }, hist, site) {
  stations = [...new Map(stations.map((s) => [s.id, s])).values()]; // una sola vez por id de estación
  const agg = agregar(stations), prev = hist[diaAnterior(hist, dia)];
  const pen = stations.filter((s) => !s.isla);
  const provs = Object.entries(agg.prov).filter(([id]) => !['35', '38', '51', '52'].includes(id)).map(([id, avg]) => ({ id, avg, nombre: stations.find((s) => s.pid === id).prov }));
  const linea = (k, nom) => {
    const hoy = mediaDe(agg.pen, k), ps = ranking(provs, (p) => mediaDe(p.avg, k)), top = baratas(pen, k, 3);
    return `<b>${nom}</b>: ${p3(hoy)} €/l${flecha(delta(hoy, mediaDe(prev?.pen, k)))}
Más barata: ${esc(ps[0].nombre)} (${p3(mediaDe(ps[0].avg, k))}) · Más cara: ${esc(ps.at(-1).nombre)} (${p3(mediaDe(ps.at(-1).avg, k))})
${top.map((s, i) => `${i + 1}. ${p3(s.p[k])} € · ${esc(s.rotulo)}, ${esc(dirCorta(s.dir, 26))} (${esc(s.muni)})`).join('\n')}`;
  };
  return `⛽ <b>Precio de los carburantes hoy, ${esc(fmtFechaLarga(dia))}</b>
Media en Península y Baleares (datos de las ${esc(hora)} h)

${linea('g95', 'Gasolina 95')}

${linea('goa', 'Diésel')}

🔎 Busca tu municipio: ${esc(site)}`;
}

export async function main(env = process.env) {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHANNEL: canal } = env;
  if (!token || !canal) return console.log('post: sin token o canal, nada que hacer');
  const data = leerRaw(), st = leerEstado();
  if ((st.lastPosted || '') >= data.fecha.dia) return console.log('post: ya publicado hoy');
  const site = (env.SITE_URL || 'https://gasolinerasbaratas-2dg.pages.dev').replace(/\/+$/, '');
  const text = mensaje({ ...data.fecha, stations: data.stations }, leerHistorico(), site);
  if (text.length >= 4096) throw new Error('mensaje demasiado largo');
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: canal, text, parse_mode: 'HTML', disable_web_page_preview: true }) });
  if (!r.ok) { console.error(`post: Telegram HTTP ${r.status} ${(await r.text()).replaceAll(token, '***').slice(0, 200)}`); process.exit(1); }
  guardarEstado({ ...st, lastPosted: data.fecha.dia });
  console.log('post: publicado', data.fecha.dia);
  console.log(text);
}

if (process.argv[1]?.endsWith('telegram.mjs')) await main();
