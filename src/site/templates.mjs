// Plantillas HTML (template literals). TODO texto que venga de los datos pasa por esc().
import { FUELS, FUEL, mediaDe, delta, dirCorta } from '../lib.mjs';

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
export const dif = (d) => (d == null ? '' : Math.abs(d) < 0.0005 ? '<span class="v">= media</span>' : d > 0 ? `<span class="v up">+${p3(d)} vs media</span>` : `<span class="v dn">−${p3(-d)} vs media</span>`);

export const ML_DIR = '/vendor/maplibre-gl-6.21.0/'; // versión fijada en vendor/ (ver LICENSES.md)
export const gmaps = (s) => `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;

// Iconos SVG inline propios (trazo 1.75, 20 px).
const ic = (d) => `<svg class="ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  pin: ic('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),
  nav: ic('<path d="M3 11l18-8-8 18-2-8-8-2z"/>'),
  map: ic('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>'),
  menu: ic('<path d="M4 7h16M4 12h16M4 17h16"/>'),
};
const LOGO = `<svg class="logo" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0e7490"/><stop offset="1" stop-color="#0891b2"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#lg)"/><path d="M16 6c-4 5-6.500 8-6.500 11.500a6.500 6.500 0 0 0 13 0C22.500 14 20 11 16 6z" fill="#fff"/><path d="M16 14.500v6M13 17.500h6" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/></svg>`;
const LEGAL = [['aviso-legal', 'Aviso legal'], ['privacidad', 'Privacidad'], ['cookies', 'Cookies'], ['afiliacion', 'Afiliación']];
export const AMAZON_DISCLOSURE = 'En calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.';

// Publicidad (solo con ADSENSE_CLIENT): altura reservada para que no haya CLS.
const ad = (ctx) => (ctx.adsense ? `<aside class="adbox" aria-label="Publicidad"><small>Publicidad</small><ins class="adsbygoogle" style="display:block;min-height:250px" data-ad-client="${esc(ctx.adsense)}"${ctx.adslot ? ` data-ad-slot="${esc(ctx.adslot)}"` : ''} data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({})</script></aside>` : '');

export function layout(ctx, { title, desc, path, crumbs = [], summary = '', body, ld = [], noindex = false, home = false, app = false }) {
  const url = ctx.site + path;
  const list = [['Inicio', '/'], ...crumbs];
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ctx.site + p })) };
  const all = [...(home ? [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Gasolineras Baratas Hoy', url: ctx.site + '/', inLanguage: 'es' }] : []), bc, ...ld];
  const nav = [['/precio-gasolina-hoy/', 'Gasolina'], ['/precio-diesel-hoy/', 'Diésel'], ['/#provincias', 'Provincias']];
  const migas = crumbs.length ? `<nav class="crumbs" aria-label="Migas de pan"><a href="/">Inicio</a>${crumbs.map(([n, p], i) => (i < crumbs.length - 1 ? ` <span aria-hidden="true">›</span> <a href="${p}">${esc(n)}</a>` : ` <span aria-hidden="true">›</span> <span aria-current="page">${esc(cut(n, 40))}</span>`)).join('')}</nav>` : '';
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="Gasolineras Baratas Hoy"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
${home && ctx.gsc ? `<meta name="google-site-verification" content="${esc(ctx.gsc)}">` : ''}<meta name="theme-color" content="#0e7490"><link rel="icon" href="data:,">
<link rel="alternate" type="application/rss+xml" title="Gasolineras Baratas Hoy" href="/rss/hoy.xml">
<script>document.documentElement.className='js'</script>
<link rel="stylesheet" href="/assets/style.css">${ctx.adsense ? `\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ctx.adsense)}" crossorigin="anonymous"></script>` : ''}
${all.map(jsonLd).join('\n')}
</head><body>
<a class="skip" href="#main">Saltar al contenido</a>
<header class="top"><div class="wrap bar"><a class="brand" href="/">${LOGO}<span>Gasolineras Baratas <b>Hoy</b></span></a>
<nav class="nav" aria-label="Principal">${nav.map(([h, n]) => `<a href="${h}">${n}</a>`).join('')}</nav>
<a class="btn pri sm cta" href="/#cerca">${ICON.nav}<span>Cerca de mí</span></a>
<details class="menu"><summary aria-label="Menú">${ICON.menu}</summary><div>${nav.map(([h, n]) => `<a href="${h}">${n}</a>`).join('')}<a href="/#cerca">Cerca de mí</a></div></details></div></header>
<main id="main">
<section class="${home ? 'hero' : 'phead'}"><div class="wrap">${migas}${summary}</div></section>
<div class="wrap">${ad(ctx)}${body}${ad(ctx)}</div>
</main>
<footer class="foot"><div class="wrap fgrid">
<div><strong>Gasolineras Baratas Hoy</strong><p>Fuente de los datos: Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO), Geoportal de Gasolineras. Datos del ${esc(fmtFechaLarga(ctx.dia))} a las ${esc(ctx.hora)} h (la fuente se actualiza cada 30 minutos; esta web, dos veces al día).</p><p>Sitio independiente, no oficial: el Ministerio no lo patrocina ni lo respalda. Mapa © OpenStreetMap contributors · OpenFreeMap.</p></div>
<nav aria-label="Explorar"><strong>Explorar</strong><a href="/precio-gasolina-hoy/">Precio gasolina hoy</a><a href="/precio-diesel-hoy/">Precio diésel hoy</a><a href="/#provincias">Todas las provincias</a><a href="/#cerca">Gasolineras cerca de mí</a><a href="/rss/hoy.xml">RSS</a></nav>
<div><strong>Más webs</strong><a href="${esc(ctx.luz)}" rel="noopener">Precio de la luz por horas</a><a href="https://radarayudas.pages.dev" rel="noopener">Ayudas y subvenciones</a>${ctx.telegram ? `<a href="${esc(ctx.telegram)}" rel="noopener">Canal de Telegram</a>` : ''}</div>
<nav aria-label="Legal"><strong>Legal</strong>${LEGAL.map(([s, n]) => `<a href="/${s}/">${n}</a>`).join('')}</nav>
${ctx.amazon ? `<p class="small amzd">${AMAZON_DISCLOSURE}</p>` : ''}
</div></footer>
${app ? `<script defer src="/assets/app.js" data-ml="${ML_DIR}"></script>` : ''}
</body></html>`;
}

// ---- Mapa y filas de estación ----
// Registro compacto de estación para el JSON del mapa y las celdas: [id, lat, lon, rótulo, dirección corta, horario, url, precios×5, flags].
// flags: bit 0 = venta restringida; bit 1+i = precio atípico del combustible i (orden de FUELS).
export const reg = (s, url) => [s.id, Math.round(s.lat * 1e5) / 1e5, Math.round(s.lon * 1e5) / 1e5, s.rotulo, dirCorta(s.dir), s.horario, url, FUELS.map((f) => s.p[f.k]), (s.restr ? 1 : 0) | FUELS.reduce((a, f, i) => a | (s.out?.[f.k] ? 2 << i : 0), 0)];

export function mapBox(data, { fuels, fuel, title }) {
  const sel = fuels.length > 1 ? `<label class="fsel">Combustible <select>${fuels.map((k) => `<option value="${k}"${k === fuel ? ' selected' : ''}>${FUEL[k].n}</option>`).join('')}</select></label>` : '';
  return `<div class="mapcol" data-fuel="${fuel}">${sel}<div class="mapa" role="region" aria-label="${esc(title)}"><button class="btn pri mapbtn" type="button">${ICON.map}<span>Ver mapa</span></button></div><p class="small credit">Mapa © OpenStreetMap contributors · OpenFreeMap. Se carga al verlo.</p><script type="application/json" class="mapdata">${JSON.stringify(data).replace(/</g, '\\u003c')}</script></div>`;
}

export const avisos = (s, k) => [s.restr && '<span class="badge warn" title="Solo pueden repostar socios o clientes autorizados. No entra en rankings.">Venta restringida a socios</span>', k && s.out?.[k] && '<span class="badge warn" title="Precio por debajo del 75 % de la mediana provincial: probable error o condiciones especiales. No entra en rankings.">Precio atípico</span>'].filter(Boolean).join('');

// Fila de ranking: s = estación, k = combustible, url = ficha (o null), o = { rank, best, vs, muni:[nombre,url], extra }.
export function fila(s, k, url, { rank, best, vs = '', muni, extra = '' } = {}) {
  const nm = url ? `<a class="nm" href="${url}">${esc(s.rotulo)}</a>` : `<span class="nm">${esc(s.rotulo)}</span>`;
  return `<li class="row${best ? ' best' : ''}${s.restr || s.out?.[k] ? ' bad' : ''}" data-id="${esc(s.id)}"><div class="who">${rank ? `<span class="rk">${rank}</span>` : ''}<div>${nm}${best ? ' <span class="badge hot">Más barata</span>' : ''} ${avisos(s, k)}<span class="sub">${esc(s.dir)}${s.cp ? `, ${esc(s.cp)}` : ''}${muni ? ` · <a href="${muni[1]}">${esc(muni[0])}</a>` : ''}</span>${s.horario ? `<span class="sub">${esc(s.horario)}</span>` : ''}</div></div>
<div class="pr"><strong>${p3(s.p[k])}</strong><small>€/l</small>${vs}${extra}</div>
<div class="act"><a class="btn sm" href="${gmaps(s)}" target="_blank" rel="noopener nofollow">${ICON.nav}<span>Cómo llegar</span></a><button class="btn sm ghost vmap" type="button">${ICON.pin}<span>Ver en el mapa</span></button></div></li>`;
}

// Caja de afiliación (solo con AMAZON_TAG): 6 búsquedas, sin precios ni imágenes.
export const AMAZON_TERMS = ['baliza v16 homologada dgt conectada', 'compresor aire portátil coche', 'cámara coche dashcam', 'soporte móvil coche magnético', 'cargador coche usb c', 'aspirador coche sin cable'];
export const amazonBox = (ctx) => (ctx.amazon ? `<aside class="amz" aria-labelledby="amz-h"><span class="badge">Enlace de afiliado</span><h2 id="amz-h">Para tu coche</h2><ul>${AMAZON_TERMS.map((q) => `<li><a href="https://www.amazon.es/s?k=${encodeURIComponent(q)}&amp;tag=${esc(ctx.amazon)}" rel="sponsored nofollow noopener" target="_blank">${esc(q[0].toUpperCase() + q.slice(1))}</a></li>`).join('')}</ul><p class="small">${AMAZON_DISCLOSURE}</p></aside>` : '');

// Tendencia SVG inline, sin JS. series: [{k, c (color), n}]; hist: {dia: {pen:[..]}}
export function tendencia(hist, series, dias = 30) {
  const keys = Object.keys(hist).sort().slice(-dias);
  const pts = (s) => keys.map((d, i) => [i, mediaDe(hist[d].pen, s.k)]).filter(([, v]) => v != null);
  if (keys.length < 2) return '<p class="small">La gráfica de tendencia aparecerá cuando haya al menos dos días de histórico. Se acumula cada día.</p>';
  const vals = series.flatMap((s) => pts(s).map(([, v]) => v));
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo || 0.02) * 0.15;
  const y0 = lo - pad, y1 = hi + pad, W = 640, H = 220, L = 48, R = 12, T = 12, B = 28;
  const x = (i) => L + (i / (keys.length - 1)) * (W - L - R), y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const lines = series.map((s) => { const p = pts(s); return `<polyline fill="none" style="stroke:${s.c}" stroke-width="2.5" stroke-linejoin="round" points="${p.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(p.at(-1)[0]).toFixed(1)}" cy="${y(p.at(-1)[1]).toFixed(1)}" r="4" style="fill:${s.c}"/>`; }).join('');
  const grid = [lo, (lo + hi) / 2, hi].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="gl"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" class="ax">${p3(v)}</text>`).join('');
  const desc = series.map((s) => { const p = pts(s); return `${s.n}: de ${p3(p[0][1])} a ${p3(p.at(-1)[1])} €/l`; }).join('; ');
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tendencia de ${keys.length} días. ${esc(desc)}"><title>Tendencia de ${keys.length} días (€/l)</title>${grid}${lines}<text x="${L}" y="${H - 8}" font-size="11" class="ax">${fmtCorta(keys[0])}</text><text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="11" class="ax">${fmtCorta(keys.at(-1))}</text></svg><figcaption>${series.map((s) => `<span class="key" style="--c:${s.c}">${s.n}</span>`).join(' ')} · Media en Península y Baleares, €/l</figcaption></figure>`;
}

// Tarjetas de dato por combustible. extra(k) -> línea de contexto HTML; href(k) -> enlace de la tarjeta (o '').
export const cards = (arr, prevArr, fuels = FUELS, { extra = () => '', href = () => '' } = {}) => `<div class="stats">${fuels.map((f) => { const v = mediaDe(arr, f.k); if (v == null) return ''; const h = href(f.k); return `<div class="stat"><span class="lab">${h ? `<a href="${h}">${f.n}</a>` : f.n}</span><strong>${p3(v)}<small> €/l</small></strong>${varia(delta(v, mediaDe(prevArr, f.k)))}${extra(f.k) ? `<span class="ctx">${extra(f.k)}</span>` : ''}</div>`; }).join('')}</div>`;

export const notFoundPage = (ctx) => layout(ctx, { title: 'Página no encontrada | Gasolineras Baratas Hoy', desc: 'La página que buscas no existe.', path: '/404.html', noindex: true, summary: '<h1>Página no encontrada</h1>', body: '<p>Prueba desde la <a href="/">portada</a> o busca tu <a href="/#provincias">provincia</a>.</p>' });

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
<h2>Mapas</h2><p>Los mapas se cargan solo cuando los ves o los pides. Al hacerlo, tu navegador descarga teselas vectoriales de OpenFreeMap (tiles.openfreemap.org), que recibe tu dirección IP como cualquier servidor web. OpenFreeMap declara que no usa claves, registro de usuarios ni cookies. Los datos del mapa son © OpenStreetMap contributors. La biblioteca del mapa (MapLibre GL JS) se sirve desde este mismo sitio.</p>
<h2>Ubicación</h2><p>El botón «Gasolineras baratas cerca de mí» usa la geolocalización de tu navegador, solo si la aceptas. Tu posición se procesa en tu dispositivo y no se envía a ningún servidor: para buscar se descargan ficheros estáticos por zonas de 0,5° (unos 50 km), y los cálculos de distancia se hacen en tu navegador. El servidor solo puede saber qué zona general has pedido, nunca tus coordenadas.</p>
${ctx.adsense ? '<h2>Publicidad</h2><p>Este sitio muestra anuncios de Google AdSense. Google y sus socios pueden usar cookies o identificadores para personalizar y medir los anuncios, según su política: policies.google.com/technologies/ads. En el Espacio Económico Europeo se te pedirá tu consentimiento mediante la plataforma de gestión del consentimiento de Google.</p>' : '<p>Este sitio no muestra anuncios de terceros.</p>'}
${ctx.amazon ? '<h2>Enlaces de afiliado</h2><p>Los enlaces a Amazon son de afiliación. Al pulsarlos sales de este sitio y Amazon aplica su propia política de privacidad y de cookies.</p>' : ''}
<p>Los enlaces a Google Maps, OpenStreetMap, Telegram y otros sitios llevan a servicios de terceros con su propia política de privacidad.</p>`],
    cookies: ['Política de cookies', `<h1>Política de cookies</h1>
<p>Este sitio no instala cookies propias, no usa analítica y no carga fuentes externas. Los mapas descargan teselas de OpenFreeMap, que declara no usar cookies; la geolocalización se procesa en tu navegador y no se guarda.</p>
${ctx.adsense ? '<p>Los anuncios de Google AdSense pueden utilizar cookies de terceros; en el Espacio Económico Europeo se gestionan con la plataforma de consentimiento de Google. Puedes cambiarlas en los ajustes de anuncios de Google y en tu navegador.</p>' : ''}
${ctx.amazon ? '<p>Si pulsas un enlace de afiliado, Amazon puede instalar sus propias cookies en su sitio.</p>' : ''}
<p>Si más adelante se activan anuncios o afiliación, esta página se actualizará.</p>`],
    afiliacion: ['Afiliación y publicidad', `<h1>Afiliación y publicidad</h1>
<p>Este sitio puede financiarse con enlaces de afiliado y anuncios. Nunca influyen en los rankings de precios, que se calculan solo con los datos oficiales.</p>
<p>${AMAZON_DISCLOSURE} Los enlaces a Amazon son búsquedas de productos; el precio que pagas es el mismo y nosotros podemos recibir una pequeña comisión. Las cajas «Ahorra combustible» solo aparecen si la afiliación está activa.</p>
<p>Si se activan anuncios (Google AdSense), se señalarán como publicidad de terceros.</p>`],
  };
  const [t, html] = pages[name], h1 = html.match(/<h1>[\s\S]*?<\/h1>/)[0];
  return layout(ctx, { title: `${t} | Gasolineras Baratas Hoy`, desc: cut(html.match(/<p>([\s\S]*?)<\/p>/)[1].replace(/<[^>]+>/g, ''), 155), path: `/${name}/`, crumbs: [[t, `/${name}/`]], summary: h1, body: `<article class="legal">${html.replace(h1, '')}</article>` });
}
