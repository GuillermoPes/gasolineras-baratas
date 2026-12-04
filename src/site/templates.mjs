// Plantillas HTML (template literals). TODO texto que venga de los datos pasa por esc().
import { FUELS, FUEL, mediaDe, delta } from '../lib.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fmtFechaLarga = (d) => `${+d.slice(8, 10)} de ${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}`;
export const fmtCorta = (d) => `${+d.slice(8, 10)}/${+d.slice(5, 7)}`;
export const p3 = (n) => (n == null ? '—' : n.toLocaleString('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
export const eurL = (n) => (n == null ? '—' : `${p3(n)} €/l`);
export const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
export const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
// Variación con flecha y signo (no solo color, por accesibilidad).
export function varia(d) {
  if (d == null) return '<span class="v">sin dato de ayer</span>';
  if (Math.abs(d) < 0.0005) return '<span class="v">= igual que ayer</span>';
  return d > 0 ? `<span class="v up">▲ +${p3(d)} vs ayer</span>` : `<span class="v dn">▼ −${p3(-d)} vs ayer</span>`;
}
export const dif = (d) => (d == null ? '' : Math.abs(d) < 0.0005 ? '<span class="v">= media</span>' : d > 0 ? `<span class="v up">+${p3(d)}</span>` : `<span class="v dn">−${p3(-d)}</span>`);

const LOGO = `<svg class="logo" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M16 3C11 10 7 14 7 19a9 9 0 0 0 18 0c0-5-4-9-9-16z" fill="#fbbf24"/><text x="16" y="24" text-anchor="middle" font-size="12" font-weight="700" fill="#0f2f4f">€</text></svg>`;
const LEGAL = [['aviso-legal', 'Aviso legal'], ['privacidad', 'Privacidad'], ['cookies', 'Cookies'], ['afiliacion', 'Afiliación']];
export const AMAZON_DISCLOSURE = 'En calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.';

const ad = (ctx) => (ctx.adsense ? `<ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ctx.adsense)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({})</script>` : '');

export function layout(ctx, { title, desc, path, crumbs = [], summary = '', body, ld = [], noindex = false, home = false }) {
  const url = ctx.site + path;
  const list = [['Inicio', '/'], ...crumbs];
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ctx.site + p })) };
  const all = [...(home ? [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Gasolineras Baratas Hoy', url: ctx.site + '/', inLanguage: 'es' }] : []), bc, ...ld];
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="Gasolineras Baratas Hoy"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
<meta name="theme-color" content="#0f2f4f"><link rel="icon" href="data:,">
<link rel="alternate" type="application/rss+xml" title="Gasolineras Baratas Hoy" href="/rss/hoy.xml">
<link rel="stylesheet" href="/assets/style.css">${ctx.adsense ? `\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ctx.adsense)}" crossorigin="anonymous"></script>` : ''}
${all.map(jsonLd).join('\n')}
</head><body>
<header class="top"><div class="wrap bar"><a class="brand" href="/">${LOGO}<span>Gasolineras Baratas Hoy</span></a><nav aria-label="Principal"><a href="/precio-gasolina-hoy/">Gasolina</a><a href="/precio-diesel-hoy/">Diésel</a><a href="/#provincias">Provincias</a></nav></div></header>
<main class="wrap">${summary}${ad(ctx)}${body}${ad(ctx)}</main>
<footer class="foot"><div class="wrap">
<p>Fuente de los datos: Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO), Geoportal de Gasolineras. Datos del ${esc(fmtFechaLarga(ctx.dia))} a las ${esc(ctx.hora)} h (la fuente se actualiza cada 30 minutos; esta web, dos veces al día). Sitio independiente, no oficial: el Ministerio no lo patrocina ni lo respalda.</p>
<p>Más webs: <a href="${esc(ctx.luz)}" rel="noopener">Precio de la luz por horas</a> · <a href="https://radarayudas.pages.dev" rel="noopener">Ayudas y subvenciones</a>${ctx.telegram ? ` · <a href="${esc(ctx.telegram)}" rel="noopener">Canal de Telegram</a>` : ''}</p>
${ctx.amazon ? `<p>${AMAZON_DISCLOSURE}</p>` : ''}
<nav aria-label="Legal">${LEGAL.map(([s, n]) => `<a href="/${s}/">${n}</a>`).join(' · ')} · <a href="/rss/hoy.xml">RSS</a></nav></div></footer>
</body></html>`;
}

// Caja de afiliación: solo búsquedas, sin precios de Amazon.
export const amazonBox = (ctx) => {
  if (!ctx.amazon) return '';
  const l = [['compresor de aire portátil para coche', 'Compresor de aire portátil: con la presión correcta de los neumáticos se gasta menos'], ['soporte móvil coche', 'Soporte de móvil para el coche: navega sin distracciones'], ['cargador usb-c coche', 'Cargador USB-C de coche']];
  return `<aside class="amz"><h2>Ahorra combustible</h2><ul>${l.map(([q, t]) => `<li><a href="https://www.amazon.es/s?k=${encodeURIComponent(q)}&amp;tag=${esc(ctx.amazon)}" rel="sponsored nofollow noopener" target="_blank">${t}</a></li>`).join('')}</ul><p class="small">Enlaces de afiliado. ${AMAZON_DISCLOSURE}</p></aside>`;
};

// Tendencia SVG inline, sin JS. series: [{k, c (color), n}]; hist: {dia: {pen:[..]}}
export function tendencia(hist, series, dias = 30) {
  const keys = Object.keys(hist).sort().slice(-dias);
  const pts = (s) => keys.map((d, i) => [i, mediaDe(hist[d].pen, s.k)]).filter(([, v]) => v != null);
  if (keys.length < 2) return '<p class="small">La gráfica de tendencia aparecerá cuando haya al menos dos días de histórico. Se acumula cada día.</p>';
  const vals = series.flatMap((s) => pts(s).map(([, v]) => v));
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo || 0.02) * 0.15;
  const y0 = lo - pad, y1 = hi + pad, W = 640, H = 220, L = 48, R = 12, T = 12, B = 28;
  const x = (i) => L + (i / (keys.length - 1)) * (W - L - R), y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const lines = series.map((s) => { const p = pts(s); return `<polyline fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round" points="${p.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(p.at(-1)[0]).toFixed(1)}" cy="${y(p.at(-1)[1]).toFixed(1)}" r="4" fill="${s.c}"/>`; }).join('');
  const grid = [lo, (lo + hi) / 2, hi].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#d5dbe4"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#475569">${p3(v)}</text>`).join('');
  const desc = series.map((s) => { const p = pts(s); return `${s.n}: de ${p3(p[0][1])} a ${p3(p.at(-1)[1])} €/l`; }).join('; ');
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tendencia de ${keys.length} días. ${esc(desc)}"><title>Tendencia de ${keys.length} días (€/l)</title>${grid}${lines}<text x="${L}" y="${H - 8}" font-size="11" fill="#475569">${fmtCorta(keys[0])}</text><text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="11" fill="#475569">${fmtCorta(keys.at(-1))}</text></svg><figcaption>${series.map((s) => `<span class="key" style="--c:${s.c}">${s.n}</span>`).join(' ')} · Media en Península y Baleares, €/l</figcaption></figure>`;
}

// Tarjetas con media y variación. ent = entrada de histórico (pen|isl), prev = la de ayer.
export const cards = (arr, prevArr, fuels = FUELS) => `<div class="stats">${fuels.map((f) => { const v = mediaDe(arr, f.k); return v == null ? '' : `<div><span>${f.n}</span><strong>${p3(v)} <small>€/l</small></strong>${varia(delta(v, mediaDe(prevArr, f.k)))}</div>`; }).join('')}</div>`;

export const notFoundPage = (ctx) => layout(ctx, { title: 'Página no encontrada | Gasolineras Baratas Hoy', desc: 'La página que buscas no existe.', path: '/404.html', noindex: true, body: '<h1>Página no encontrada</h1><p>Prueba desde la <a href="/">portada</a> o busca tu <a href="/#provincias">provincia</a>.</p>' });

export function legal(ctx, name) {
  const dueño = ctx.owner || 'el titular del proyecto «Gasolineras Baratas Hoy»';
  const pages = {
    'aviso-legal': ['Aviso legal', `<h1>Aviso legal</h1>
<p>Gasolineras Baratas Hoy (${esc(ctx.site)}) es un sitio web informativo e independiente, titularidad de ${esc(dueño)}. Contacto: ${esc(ctx.email || 'abre una incidencia en github.com/GuillermoPes/gasolineras-baratas')}.</p>
<h2>Origen de los datos y reutilización</h2><p>Los precios proceden del Geoportal de Gasolineras del Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO), publicados como información del sector público y reutilizados citando la fuente y la fecha de actualización, conforme al aviso legal del Ministerio. Este sitio no es oficial; MITECO no participa, patrocina ni apoya esta reutilización.</p>
<h2>Exactitud</h2><p>Los precios los comunican las propias estaciones de servicio y pueden cambiar en cualquier momento o contener errores. Comprueba el precio en el surtidor. Las medias son aritméticas simples entre estaciones, sin ponderar por ventas. No nos hacemos responsables de decisiones tomadas a partir de esta información.</p>
<h2>Propiedad intelectual</h2><p>El diseño y el código de este sitio son del titular; los datos conservan las condiciones de su fuente.</p>`],
    privacidad: ['Política de privacidad', `<h1>Política de privacidad</h1>
<p>Este sitio no recoge datos personales: no hay registro, formularios, comentarios ni cuentas, y no usamos cookies propias ni analítica.</p>
<p>El servidor que lo aloja (Cloudflare Pages) puede registrar de forma técnica y temporal datos de conexión como la dirección IP para garantizar la seguridad y el funcionamiento del servicio.</p>
${ctx.adsense ? '<p>Este sitio muestra anuncios de Google AdSense. Google y sus socios pueden usar cookies o identificadores para personalizar y medir los anuncios, según su política: policies.google.com/technologies/ads.</p>' : '<p>Este sitio no muestra anuncios de terceros.</p>'}
<p>Los enlaces a Amazon, OpenStreetMap, Telegram y otros sitios llevan a servicios de terceros con su propia política de privacidad.</p>`],
    cookies: ['Política de cookies', `<h1>Política de cookies</h1>
${ctx.adsense ? '<p>Este sitio no instala cookies propias. Los anuncios de Google AdSense pueden utilizar cookies de terceros; puedes gestionarlas en los ajustes de anuncios de Google y en tu navegador.</p>' : '<p>Este sitio no utiliza cookies propias ni de terceros, ni carga fuentes o scripts externos.</p>'}
<p>Si más adelante se activan anuncios, esta página se actualizará.</p>`],
    afiliacion: ['Afiliación y publicidad', `<h1>Afiliación y publicidad</h1>
<p>Este sitio puede financiarse con enlaces de afiliado y anuncios. Nunca influyen en los rankings de precios, que se calculan solo con los datos oficiales.</p>
<p>${AMAZON_DISCLOSURE} Los enlaces a Amazon son búsquedas de productos; el precio que pagas es el mismo y nosotros podemos recibir una pequeña comisión. Las cajas «Ahorra combustible» solo aparecen si la afiliación está activa.</p>
<p>Si se activan anuncios (Google AdSense), se señalarán como publicidad de terceros.</p>`],
  };
  const [t, html] = pages[name];
  return layout(ctx, { title: `${t} | Gasolineras Baratas Hoy`, desc: cut(html.match(/<p>([\s\S]*?)<\/p>/)[1].replace(/<[^>]+>/g, ''), 155), path: `/${name}/`, crumbs: [[t, `/${name}/`]], body: `<article class="legal">${html}</article>` });
}
