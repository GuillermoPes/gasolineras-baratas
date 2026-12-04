// Generador estático: .cache/raw.json + data/historico.json -> dist/ (HTML, sitemap, RSS, robots, llms.txt, ads.txt, IndexNow).
import { mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, FUELS, FUEL, leerRaw, leerHistorico, agregar, mediaDe, delta, ranking, baratas, rejilla, cercanas, slugify, diaAnterior, elegible } from './lib.mjs';
import { esc, fmtFechaLarga, p3, eurL, cut, dif, layout, legal, amazonBox, tendencia, cards, notFoundPage, fila, mapBox, reg, gmaps, avisos, ML_DIR, ICON } from './site/templates.mjs';

// ponytail: Cloudflare Pages Free admite 20 000 ficheros; si el total supera MAX_FICHEROS se omiten páginas de estación de los municipios más pequeños. Workers Paid (100 000) lo evita.
const MAX_FICHEROS = 19000;
const RESERVA = 30; // assets, vendor, sitemap, robots, llms, ads, rss, clave IndexNow, 404, municipios.json... (+ celdas, se suma aparte)
const CELDA = 0.5; // grados; JSON de estaciones por celda para «Cerca de mí»
const celda = (v) => Math.floor(v / CELDA);
const LEGALES = ['aviso-legal', 'privacidad', 'cookies', 'afiliacion'];

export function build(env = process.env) {
  const t0 = Date.now();
  const out = resolve(env.OUT_DIR || join(root, 'dist'));
  const site = (env.SITE_URL || 'https://gasolinerasbaratas-2dg.pages.dev').replace(/\/+$/, '');
  const { fecha, stations } = leerRaw();
  const { dia, hora } = fecha;
  const hist = leerHistorico();
  const agg = agregar(stations);
  hist[dia] = agg; // por si el histórico no incluye aún el día
  const prev = hist[diaAnterior(hist, dia)] ?? null;
  const ctx = {
    site, dia, hora, hist,
    amazon: /^[\w-]+$/.test(env.AMAZON_TAG || '') ? env.AMAZON_TAG : '',
    adsense: /^ca-pub-\d+$/.test(env.ADSENSE_CLIENT || '') ? env.ADSENSE_CLIENT : '',
    gsc: /^[\w-]+$/.test(env.GSC_VERIFICATION || '') ? env.GSC_VERIFICATION : '',
    adslot: /^\d+$/.test(env.ADSENSE_SLOT || '') ? env.ADSENSE_SLOT : '',
    luz: env.LUZ_URL || 'https://horasbaratas-82e.pages.dev', telegram: env.TELEGRAM_CHANNEL_URL || '',
    owner: env.OWNER_NAME || '', email: env.OWNER_EMAIL || '',
  };
  const fechaL = fmtFechaLarga(dia);

  // Provincias y municipios con slugs únicos.
  const provs = new Map();
  for (const s of stations) {
    const p = provs.get(s.pid) || provs.set(s.pid, { id: s.pid, nombre: s.prov, slug: slugify(s.prov), isla: s.isla, avg: agg.prov[s.pid], stations: [], munis: new Map() }).get(s.pid);
    p.stations.push(s);
    (p.munis.get(s.mid) || p.munis.set(s.mid, { id: s.mid, nombre: s.muni, prov: p, stations: [] }).get(s.mid)).stations.push(s);
  }
  const nombres = new Map();
  for (const p of provs.values()) {
    const usados = new Set();
    for (const m of p.munis.values()) {
      const base = slugify(m.nombre) || m.id;
      m.slug = usados.has(base) ? `${base}-${m.id}` : base;
      usados.add(m.slug);
      m.url = `/municipio/${p.slug}/${m.slug}/`;
      nombres.set(m.nombre, (nombres.get(m.nombre) || 0) + 1);
    }
    p.url = `/provincia/${p.slug}/`;
  }
  const provList = [...provs.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const muniList = provList.flatMap((p) => [...p.munis.values()]);

  // Estaciones con página: todas salvo que se supere el límite de ficheros.
  const celdas = new Map();
  for (const s of stations) { const k = `${celda(s.lat)}_${celda(s.lon)}`; (celdas.get(k) || celdas.set(k, []).get(k)).push(s); }
  const fijas = 1 + 2 + LEGALES.length + provs.size + muniList.length + RESERVA + celdas.size;
  const cupo = MAX_FICHEROS - fijas;
  const porInteres = [...stations].sort((a, b) => provs.get(b.pid).munis.get(b.mid).stations.length - provs.get(a.pid).munis.get(a.mid).stations.length || a.id.localeCompare(b.id));
  const incl = new Set(porInteres.slice(0, Math.max(0, cupo)).map((s) => s.id));
  for (const s of stations) { s.slug = slugify(`${s.id} ${s.rotulo} ${s.muni}`).slice(0, 70).replace(/-$/, ''); s.url = `/gasolinera/${s.slug}/`; s.m = provs.get(s.pid).munis.get(s.mid); }
  const grid = rejilla(stations);

  let files = 0;
  const urls = [], indexnow = [site + '/'];
  rmSync(out, { recursive: true, force: true });
  const w = (rel, txt) => { const f = join(out, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, txt); files++; };
  const page = (path, html, nowIdx = false) => { w(`${path.slice(1)}index.html`, html); urls.push(site + path); if (nowIdx) indexnow.push(site + path); };
  // Assets: CSS, JS del cliente y MapLibre GL JS (vendor, versión fijada; sin CDN).
  mkdirSync(join(out, 'assets'), { recursive: true });
  for (const f of ['style.css', 'app.js']) { copyFileSync(join(root, 'src/site', f), join(out, 'assets', f)); files++; }
  mkdirSync(join(out, ML_DIR), { recursive: true });
  for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css', 'LICENSE.txt']) { copyFileSync(join(root, ML_DIR, f), join(out, ML_DIR, f)); files++; }

  // Enlaces y listas
  const stUrl = (s) => (incl.has(s.id) ? s.url : null);
  const provAvg = (s, k) => mediaDe(provs.get(s.pid).avg, k);
  const vs = (s, k) => (elegible(s, k) ? dif(delta(s.p[k], provAvg(s, k))) : '');
  const tabla = (cab, filas) => `<div class="tw"><table class="t"><thead><tr>${cab.map((c) => `<th${c.startsWith('>') ? ' class="n"' : ''}>${c.replace(/^>/, '')}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c, i) => `<td${cab[i].startsWith('>') ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const media = (p, k) => mediaDe(p.avg, k);
  const provLista = (ps, k, n, asc) => `<ol class="top">${ranking(ps, (p) => media(p, k), asc).slice(0, n).map((p) => `<li><a href="${p.url}">${esc(p.nombre)}</a><strong>${p3(media(p, k))}</strong></li>`).join('')}</ol>`;
  const pen = provList.filter((p) => !p.isla), isl = provList.filter((p) => p.isla);
  const chips = (ps) => `<ul class="chips">${ps.map((p) => `<li><a href="${p.url}">${esc(p.nombre)}</a></li>`).join('')}</ul>`;
  const g95 = (arr) => mediaDe(arr, 'g95'), goa = (arr) => mediaDe(arr, 'goa');
  const serie = [{ k: 'g95', c: 'var(--accent)', n: 'Gasolina 95' }, { k: 'goa', c: 'var(--s2)', n: 'Gasóleo A' }];
  const pensts = stations.filter((s) => !s.isla);
  const NAC = { g95: '/precio-gasolina-hoy/', g98: '/precio-gasolina-hoy/', goa: '/precio-diesel-hoy/', gop: '/precio-diesel-hoy/' };
  // Lista de ranking: elegibles ordenadas y numeradas; la primera es «Más barata». Las marcadas (restringidas/atípicas) van al final, sin número.
  const rank = (sts, k, o = {}) => baratas(sts, k, o.n ?? sts.length).map((s, i) => fila(s, k, stUrl(s), { rank: i + 1, best: i === 0, vs: vs(s, k), muni: o.muni ? [s.muni, s.m.url] : null }));
  const marcadas = (sts, k) => sts.filter((s) => s.p[k] != null && !elegible(s, k)).map((s) => fila(s, k, stUrl(s), {}));
  const seccion = (k, h, items) => `<section class="lista" data-lista="${k}"><h2>${h}</h2><ol class="rows">${items.join('')}</ol></section>`;
  const mapaData = (sts, extra = {}) => ({ s: sts.map((s) => reg(s, stUrl(s) || s.m.url)), ...extra });
  const defFuel = (ks) => (ks.includes('g95') ? 'g95' : ks.includes('goa') ? 'goa' : ks[0]);

  // Portada
  const top1 = (k) => baratas(pensts, k, 1)[0];
  const barata = top1('g95');
  const extraBarata = (k) => { const b = top1(k); return b ? `Más barata: <a href="${stUrl(b) || b.m.url}">${esc(b.rotulo)}, ${esc(b.muni)}</a> a <b class="hot">${p3(b.p[k])}</b>` : ''; };
  const faq = [
    ['¿De dónde salen los precios?', 'Del Geoportal de Gasolineras del Ministerio para la Transición Ecológica (MITECO). Cada estación comunica sus precios y la fuente se actualiza cada 30 minutos. Esta web los recalcula dos veces al día.'],
    ['¿Por qué algunas gasolineras salen marcadas?', 'Las de «venta restringida» solo atienden a socios o clientes autorizados, y los precios «atípicos» (por debajo del 75 % de la mediana de su provincia) suelen ser errores o condiciones especiales. Ninguno entra en rankings ni en «la más barata», pero los mostramos con su etiqueta.'],
    ['¿Cómo funciona «Cerca de mí»?', 'Tu navegador calcula tu posición y nosotros no la recibimos: se descargan ficheros estáticos por zonas y las distancias se calculan en tu dispositivo.'],
  ];
  page('/', layout(ctx, {
    home: true, path: '/', app: true,
    title: `Precio de la gasolina y el diésel hoy en España, ${fechaL}`,
    desc: `Precio medio hoy, ${fechaL}: gasolina 95 a ${eurL(g95(agg.pen))} y gasóleo A a ${eurL(goa(agg.pen))} en la España peninsular. Gasolineras más baratas por provincia y municipio.`,
    summary: `<p class="kicker">Datos del ${esc(fechaL)}, ${esc(hora)} h · ${stations.length.toLocaleString('es-ES')} gasolineras</p><h1>Gasolina 95 hoy: <span class="big">${p3(g95(agg.pen))} €/l</span> de media</h1><p class="lead">${barata ? `La más barata de España: <a href="${stUrl(barata) || barata.m.url}">${esc(barata.rotulo)}, ${esc(barata.muni)}</a>, a <strong class="hot">${p3(barata.p.g95)} €/l</strong>. ` : ''}El diésel está a ${p3(goa(agg.pen))} €/l de media. <span class="small">Península y Baleares.</span></p>
<div class="cta"><a class="btn pri lg" href="#cerca" id="cta-cerca">Gasolineras baratas cerca de mí</a><a class="btn lg" href="#provincias">Buscar mi provincia</a></div>`,
    body: `<h2>Precio medio por combustible</h2>${cards(agg.pen, prev?.pen, FUELS, { extra: extraBarata, href: (k) => NAC[k] || '' })}
<section id="cerca" class="cerca" aria-labelledby="cerca-h"><div class="chead"><h2 id="cerca-h">Gasolineras baratas cerca de ti</h2><p>Las 20 más baratas a menos de 10 km. Tu ubicación se queda en tu navegador: no se envía a ningún sitio.</p></div>
<noscript><p>Necesitas JavaScript para esta función. Sin él, elige tu provincia más abajo.</p></noscript>
<div class="ctrl js-only"><button id="locate" class="btn pri" type="button">${ICON.nav}<span>Usar mi ubicación</span></button>
<label class="fsel">Combustible <select id="cf">${FUELS.map((f) => `<option value="${f.k}">${f.n}</option>`).join('')}</select></label>
<label class="fsel">Ordenar por <select id="co"><option value="p">Precio</option><option value="d">Distancia</option></select></label></div>
<div class="finder js-only"><label for="q">O busca tu municipio</label><input id="q" type="search" autocomplete="off" placeholder="Ej.: Getafe, Albacete, Gijón…" role="combobox" aria-expanded="false" aria-controls="qres"><ul id="qres" class="qres" role="listbox" hidden></ul></div>
<p id="cmsg" class="small" role="status" aria-live="polite"></p>
<div class="split" id="csplit" hidden><div class="mapcol"><div class="mapa" id="cmapa" role="region" aria-label="Mapa de gasolineras cercanas"></div><p class="small credit">Mapa © OpenStreetMap contributors · OpenFreeMap.</p></div><ol class="rows listcol" id="clist"></ol></div></section>
<h2>Canarias, Ceuta y Melilla</h2><p class="small">Tienen otros impuestos (IGIC e IPSI en lugar de IVA y otro régimen de hidrocarburos), así que no se comparan con la península.</p>${cards(agg.isl, prev?.isl)}
<h2>Tendencia de 30 días</h2>${tendencia(hist, serie)}
<h2>Provincias más baratas y más caras hoy</h2><p class="small">Media por provincia en Península y Baleares, €/l.</p>
<div class="cols"><div class="card"><h3>Gasolina 95 más barata</h3>${provLista(pen, 'g95', 5, true)}</div><div class="card"><h3>Gasolina 95 más cara</h3>${provLista(pen, 'g95', 5, false)}</div><div class="card"><h3>Diésel más barato</h3>${provLista(pen, 'goa', 5, true)}</div><div class="card"><h3>Diésel más caro</h3>${provLista(pen, 'goa', 5, false)}</div></div>
<p><a class="btn pri" href="/precio-gasolina-hoy/">Precio gasolina hoy</a> <a class="btn" href="/precio-diesel-hoy/">Precio diésel hoy</a></p>
<h2 id="provincias">Busca tu provincia</h2><h3>Península y Baleares</h3>${chips(pen)}<h3>Canarias, Ceuta y Melilla</h3>${chips(isl)}
${amazonBox(ctx)}
<h2>Preguntas frecuentes</h2><div class="faq">${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`,
  }), false);

  // Nacionales
  const nacional = (slug, h, ks, k1, nombre) => {
    const f = ks.map((k) => FUELS.find((x) => x.k === k));
    const top = baratas(pensts, k1, 10);
    const t2 = (ps) => tabla(['Provincia', ...f.map((x) => '>' + x.n)], ranking(ps, (p) => media(p, k1), true).map((p) => [`<a href="${p.url}">${esc(p.nombre)}</a>`, ...ks.map((k) => `<strong>${p3(media(p, k))}</strong>`)]));
    page(`/${slug}/`, layout(ctx, {
      path: `/${slug}/`, crumbs: [[h, `/${slug}/`]],
      title: `Precio de ${nombre} hoy, ${fechaL}: media y provincias más baratas`,
      desc: `Precio medio de ${nombre} hoy, ${fechaL}: ${eurL(mediaDe(agg.pen, k1))} en la península. Ranking de provincias y las 10 gasolineras más baratas.`,
      summary: `<h1>Precio de ${esc(nombre)} hoy</h1><p class="lead">Media del ${esc(fechaL)} (datos de las ${esc(hora)} h) en Península y Baleares: <strong>${eurL(mediaDe(agg.pen, k1))}</strong>.</p>`,
      body: `<h2>Media nacional</h2>${cards(agg.pen, prev?.pen, f)}<h3>Canarias, Ceuta y Melilla</h3>${cards(agg.isl, prev?.isl, f)}
<h2>Tendencia de 30 días</h2>${tendencia(hist, serie.filter((s) => ks.includes(s.k) || s.k === k1))}
<h2>Las 10 gasolineras más baratas (Península y Baleares)</h2><ol class="rows">${rank(top, k1, { muni: true })}</ol>
<h2>Provincias de la península, de más barata a más cara</h2>${t2(pen)}<h2>Canarias, Ceuta y Melilla</h2>${t2(isl)}`,
    }), true);
  };
  nacional('precio-gasolina-hoy', 'Precio gasolina hoy', ['g95', 'g98'], 'g95', 'la gasolina');
  nacional('precio-diesel-hoy', 'Precio diésel hoy', ['goa', 'gop'], 'goa', 'el diésel');

  // Provincias: mapa con las 50 más baratas y lista de las 20 primeras.
  for (const p of provList) {
    const MK = ['g95', 'goa'], t50 = Object.fromEntries(MK.map((k) => [k, baratas(p.stations, k, 50)]));
    const union = [...new Map(MK.flatMap((k) => t50[k]).map((s) => [s.id, s])).values()];
    const mapa = union.length ? mapBox(mapaData(union, { sets: Object.fromEntries(MK.map((k) => [k, t50[k].map((s) => s.id)])) }), { fuels: MK.filter((k) => t50[k].length), fuel: defFuel(MK.filter((k) => t50[k].length)), title: `Mapa de las 50 gasolineras más baratas en ${p.nombre}` }) : '';
    page(p.url, layout(ctx, {
      path: p.url, crumbs: [[p.nombre, p.url]], app: true,
      title: `Gasolineras más baratas en ${p.nombre} hoy, ${fechaL}`,
      desc: `Gasolina 95 a ${eurL(media(p, 'g95'))} y gasóleo A a ${eurL(media(p, 'goa'))} de media en ${p.nombre} hoy, ${fechaL}. Las 20 gasolineras más baratas y ${p.munis.size} municipios.`,
      summary: `<h1>Gasolineras más baratas en ${esc(p.nombre)}</h1><p class="lead">${p.stations.length} gasolineras · datos del ${esc(fechaL)}, ${esc(hora)} h.</p>`,
      body: `<h2>Precio medio hoy</h2>${cards(p.avg, prev?.prov?.[p.id])}${p.isla ? '<p class="small">Territorio con otros impuestos (IGIC/IPSI): no comparable con la península.</p>' : ''}
<h2>Mapa: las 50 más baratas</h2><div class="split">${mapa}<div class="listcol">${MK.map((k) => seccion(k, `Las 20 más baratas: ${FUEL[k].n}`, rank(p.stations, k, { n: 20, muni: true }))).join('')}</div></div>
<h2>Municipios de ${esc(p.nombre)}</h2><ul class="chips">${[...p.munis.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((m) => `<li><a href="${m.url}">${esc(m.nombre)}</a></li>`).join('')}</ul>${amazonBox(ctx)}`,
    }), true);
  }

  // Municipios: mapa con un marcador por estación (precio y color por cuantil) sincronizado con la lista.
  for (const m of muniList) {
    const p = m.prov, ambiguo = nombres.get(m.nombre) > 1, sts = m.stations;
    const en = ambiguo ? `${m.nombre} (${p.nombre})` : m.nombre;
    const b95 = baratas(sts, 'g95', 1)[0], bgo = baratas(sts, 'goa', 1)[0];
    const ks = FUELS.map((f) => f.k).filter((k) => sts.some((s) => s.p[k] != null));
    const listas = ks.map((k) => seccion(k, `${FUEL[k].n}, de más barata a más cara`, [...rank(sts, k), ...marcadas(sts, k)])).join('') || '<p>Ninguna estación de este municipio tiene precios.</p>';
    const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: `Gasolineras en ${en}`, itemListElement: sts.filter((s) => incl.has(s.id)).slice(0, 50).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: site + s.url, name: `${s.rotulo}, ${s.dir}` })) };
    page(m.url, layout(ctx, {
      path: m.url, crumbs: [[p.nombre, p.url], [m.nombre, m.url]], ld: [ld], app: true,
      title: `Gasolineras más baratas en ${en} hoy, ${fechaL}`,
      desc: `${sts.length} gasolineras en ${m.nombre} (${p.nombre}) hoy, ${fechaL}.${b95 ? ` Gasolina 95 desde ${eurL(b95.p.g95)}.` : ''}${bgo ? ` Diésel desde ${eurL(bgo.p.goa)}.` : ''} Precios, horarios y cómo llegar.`,
      summary: `<h1>Gasolineras en ${esc(m.nombre)}: precios hoy</h1><p class="lead">${sts.length} ${sts.length === 1 ? 'gasolinera' : 'gasolineras'} en ${esc(m.nombre)} (<a href="${p.url}">${esc(p.nombre)}</a>), datos del ${esc(fechaL)}, ${esc(hora)} h. ${b95 ? `La gasolina 95 más barata: <strong class="hot">${p3(b95.p.g95)} €/l</strong>. ` : ''}${bgo ? `El diésel más barato: <strong class="hot">${p3(bgo.p.goa)} €/l</strong>.` : ''}</p>`,
      body: `<div class="split">${ks.length ? mapBox(mapaData(sts), { fuels: ks, fuel: defFuel(ks), title: `Mapa de gasolineras en ${en}` }) : ''}<div class="listcol">${listas}</div></div>
<p class="small">«Vs media» compara con la media de la provincia de ${esc(p.nombre)}. Verde y flecha abajo: más barata que la media. Las estaciones de venta restringida o con precio atípico se muestran marcadas y no entran en los rankings.</p>${amazonBox(ctx)}`,
    }));
  }

  // Estaciones: mapa pequeño, «Cómo llegar» y las más baratas a menos de 5 km.
  for (const s of stations) {
    if (!incl.has(s.id)) continue;
    const p = provs.get(s.pid), m = s.m;
    const vende = FUELS.map((f) => f.k).filter((k) => s.p[k] != null);
    const alts = Object.fromEntries(vende.map((k) => [k, cercanas(s, grid, k)]));
    const conAlt = vende.filter((k) => alts[k].length);
    const union = [s, ...new Map(conAlt.flatMap((k) => alts[k]).map((o) => [o.id, o])).values()];
    const precios = FUELS.filter((f) => s.p[f.k] != null).map((f) => `<div class="pc${s.out?.[f.k] ? ' bad' : ''}"><span class="lab">${f.n}</span><strong>${p3(s.p[f.k])}<small> €/l</small></strong>${vs(s, f.k)}${avisos({ ...s, restr: false }, f.k)}</div>`).join('') + s.otros.map(([n, v]) => `<div class="pc"><span class="lab">${esc(n)}</span><strong>${p3(v)}<small> €/l</small></strong></div>`).join('');
    const altSec = conAlt.map((k) => seccion(k, `Más baratas a menos de 5 km: ${FUEL[k].n}`, alts[k].map((o, i) => fila(o, k, stUrl(o), { rank: i + 1, best: o.p[k] < s.p[k] && i === 0, vs: s.p[k] == null ? '' : dif(delta(o.p[k], s.p[k])).replace('vs media', 'vs esta'), extra: `<span class="sub">${o.d.toFixed(1).replace('.', ',')} km</span>`, muni: o.mid === s.mid ? null : [o.muni, o.m.url] })))).join('');
    const nombre = `${s.rotulo}, ${s.dir}`;
    const ld = {
      '@context': 'https://schema.org', '@type': 'GasStation', name: s.rotulo, url: site + s.url,
      address: { '@type': 'PostalAddress', streetAddress: s.dir, addressLocality: s.muni, postalCode: s.cp, addressRegion: p.nombre, addressCountry: 'ES' },
      geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lon },
      makesOffer: FUELS.filter((f) => elegible(s, f.k)).map((f) => ({ '@type': 'Offer', itemOffered: { '@type': 'Product', name: f.n }, priceSpecification: { '@type': 'UnitPriceSpecification', price: s.p[f.k], priceCurrency: 'EUR', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'LTR' }, validFrom: dia } })),
    };
    const sets = Object.fromEntries(vende.map((k) => [k, [s.id, ...alts[k].map((o) => o.id)]]));
    page(s.url, layout(ctx, {
      path: s.url, crumbs: [[p.nombre, p.url], [m.nombre, m.url], [cut(nombre, 50), s.url]], ld: [ld], app: true,
      title: cut(`${nombre}, ${s.muni}: precios hoy, ${fechaL}`, 110),
      desc: cut(`Precios de ${s.rotulo} en ${s.dir}, ${s.muni} (${p.nombre}) hoy, ${fechaL}:${s.p.g95 ? ` gasolina 95 ${eurL(s.p.g95)}` : ''}${s.p.goa ? `${s.p.g95 ? ',' : ''} gasóleo A ${eurL(s.p.goa)}` : ''}. Horario y alternativas cercanas más baratas.`, 160),
      summary: `<h1>${esc(s.rotulo)} · ${esc(s.dir)}, ${esc(s.muni)}</h1><p class="lead">Precios del ${esc(fechaL)}, ${esc(hora)} h. ${s.p.g95 ? `Gasolina 95: <strong>${p3(s.p.g95)} €/l</strong>. ` : ''}${s.p.goa ? `Diésel: <strong>${p3(s.p.goa)} €/l</strong>.` : ''}</p>${avisos(s) ? `<p>${avisos(s)} <span class="small">Esta estación no entra en los rankings.</span></p>` : ''}<p><a class="btn pri" href="${gmaps(s)}" target="_blank" rel="noopener nofollow">Cómo llegar</a></p>`,
      body: `<h2>Todos los precios</h2><div class="pgrid">${precios}</div>
<div class="split">${vende.length ? mapBox({ s: union.map((o) => reg(o, stUrl(o) || o.m.url)), sets, me: s.id }, { fuels: vende, fuel: defFuel(vende), title: `Mapa de ${s.rotulo} y gasolineras cercanas` }) : ''}<div class="listcol"><h2>Datos de la estación</h2><ul class="info"><li>Dirección: ${esc(s.dir)}, ${esc(s.cp)} ${esc(s.muni)} (${esc(p.nombre)})</li><li>Horario: ${esc(s.horario || 'no indicado')}</li><li>Tipo de venta: ${s.restr ? 'restringida a socios' : 'público en general'}</li><li>Más gasolineras en <a href="${m.url}">${esc(m.nombre)}</a> y en <a href="${p.url}">${esc(p.nombre)}</a></li></ul></div></div>
<div class="split alt"><div class="listcol">${altSec || '<h2>Alternativas cercanas</h2><p>No hay otras estaciones con precio a menos de 5 km.</p>'}</div></div>${amazonBox(ctx)}`,
    }));
  }

  // JSON estático para «Cerca de mí»: una celda de 0,5° por fichero + índice de municipios para el buscador.
  for (const [k, sts] of celdas) w(`data/c/${k}.json`, JSON.stringify(sts.map((s) => { const r = reg(s, stUrl(s) || s.m.url); r[5] = ''; return r; })));
  w('data/municipios.json', JSON.stringify(muniList.map((m) => [m.nombre, m.prov.nombre, m.url]).sort((a, b) => a[0].localeCompare(b[0], 'es'))));

  for (const n of LEGALES) page(`/${n}/`, legal(ctx, n));
  w('404.html', notFoundPage(ctx));

  // RSS diario (una entrada por día del histórico)
  const dias = Object.keys(hist).sort().slice(-30).reverse();
  const item = (d) => { const e = hist[d], t = `Precio de los carburantes hoy, ${fmtFechaLarga(d)}`; return `<item><title>${esc(t)}</title><link>${site}/</link><guid isPermaLink="false">${site}/#${d}</guid><pubDate>${new Date(d + 'T12:00:00Z').toUTCString()}</pubDate><description>${esc(`Media península y Baleares: gasolina 95 ${eurL(mediaDe(e.pen, 'g95'))}, gasóleo A ${eurL(mediaDe(e.pen, 'goa'))}.`)}</description></item>`; };
  w('rss/hoy.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>Gasolineras Baratas Hoy</title><link>${site}/</link><description>Precio diario de los carburantes en España. Fuente: MITECO.</description><language>es</language>${dias.map(item).join('')}</channel></rss>`);
  w('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${esc(u)}</loc><lastmod>${dia}</lastmod></url>`).join('')}</urlset>`);
  w('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
  w('llms.txt', `# Gasolineras Baratas Hoy\n\n> Precio de los carburantes de cada gasolinera de España, actualizado a diario con los datos abiertos del Geoportal de Gasolineras de MITECO. Sitio independiente, no oficial.\n\n## Secciones\n- [Portada](${site}/): medias nacionales, variación y tendencia\n- [Precio gasolina hoy](${site}/precio-gasolina-hoy/)\n- [Precio diésel hoy](${site}/precio-diesel-hoy/)\n- Provincias: ${site}/provincia/<provincia>/ (52)\n- Municipios: ${site}/municipio/<provincia>/<municipio>/\n- Gasolineras: ${site}/gasolinera/<id>-<nombre>/\n- [RSS](${site}/rss/hoy.xml)\n`);
  if (ctx.adsense) w('ads.txt', `google.com, ${ctx.adsense.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
  if (env.INDEXNOW_KEY) {
    w(`${env.INDEXNOW_KEY}.txt`, env.INDEXNOW_KEY);
    mkdirSync(join(root, 'out'), { recursive: true });
    // Solo portada, nacionales y provincias (nunca las estaciones).
    writeFileSync(join(root, 'out/indexnow.json'), JSON.stringify({ host: new URL(site).host, key: env.INDEXNOW_KEY, keyLocation: `${site}/${env.INDEXNOW_KEY}.txt`, urlList: indexnow }));
  }
  const nest = incl.size;
  console.log(`build: ${urls.length} páginas (${provs.size} provincias, ${muniList.length} municipios, ${nest}/${stations.length} estaciones), ${files} ficheros, ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out}`);
  if (files > 20000) { console.error('build: se supera el límite de 20 000 ficheros'); process.exit(1); }
  return files;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
