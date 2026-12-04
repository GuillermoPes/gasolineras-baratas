// Generador estático: .cache/raw.json + data/historico.json -> dist/ (HTML, sitemap, RSS, robots, llms.txt, ads.txt, IndexNow).
import { mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, FUELS, leerRaw, leerHistorico, agregar, mediaDe, delta, ranking, baratas, rejilla, cercanas, slugify, diaAnterior } from './lib.mjs';
import { esc, fmtFechaLarga, p3, eurL, cut, varia, dif, layout, legal, amazonBox, tendencia, cards, notFoundPage } from './site/templates.mjs';

// ponytail: Cloudflare Pages Free admite 20 000 ficheros; si el total supera MAX_FICHEROS se omiten páginas de estación de los municipios más pequeños. Workers Paid (100 000) lo evita.
const MAX_FICHEROS = 19000;
const RESERVA = 12; // assets, sitemap, robots, llms, ads, rss, clave IndexNow, 404...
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
  const fijas = 1 + 2 + LEGALES.length + provs.size + muniList.length + RESERVA;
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
  mkdirSync(join(out, 'assets'), { recursive: true }); copyFileSync(join(root, 'src/site/style.css'), join(out, 'assets/style.css')); files++;

  // Enlaces y tablas
  const sLink = (s) => (incl.has(s.id) ? `<a href="${s.url}">${esc(s.rotulo)}</a>` : esc(s.rotulo));
  const mapa = (s) => `https://www.openstreetmap.org/directions?route=%3B${s.lat}%2C${s.lon}`;
  const comoLlegar = (s) => `<a href="${mapa(s)}" rel="noopener nofollow" target="_blank">Cómo llegar</a>`;
  const provAvg = (s, k) => mediaDe(provs.get(s.pid).avg, k);
  const tabla = (cab, filas) => `<div class="tw"><table class="t"><thead><tr>${cab.map((c, i) => `<th${c.startsWith('>') ? ' class="n"' : ''}>${c.replace(/^>/, '')}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c, i) => `<td${cab[i].startsWith('>') ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const cabMuni = ['Estación', 'Horario', '>Precio', '>Vs media prov.', ''];
  const filasMuni = (sts, k) => sts.map((s) => [`${sLink(s)}<br><span class="small">${esc(s.dir)}${s.cp ? `, ${esc(s.cp)}` : ''}</span>`, esc(s.horario), `<strong>${p3(s.p[k])}</strong>`, dif(delta(s.p[k], provAvg(s, k))), comoLlegar(s)]);
  const filasTop = (sts, k) => sts.map((s, i) => [String(i + 1), `${sLink(s)}<br><span class="small">${esc(s.dir)}</span>`, `<a href="${s.m.url}">${esc(s.muni)}</a>`, `<strong>${p3(s.p[k])}</strong>`, dif(delta(s.p[k], provAvg(s, k)))]);
  const cabTop = ['#', 'Estación', 'Municipio', '>Precio', '>Vs media prov.'];
  const media = (p, k) => mediaDe(p.avg, k);
  const provLista = (ps, k, n, asc) => `<ol>${ranking(ps, (p) => media(p, k), asc).slice(0, n).map((p) => `<li><a href="${p.url}">${esc(p.nombre)}</a> · <strong>${p3(media(p, k))}</strong></li>`).join('')}</ol>`;
  const pen = provList.filter((p) => !p.isla), isl = provList.filter((p) => p.isla);
  const chips = (ps) => `<ul class="chips">${ps.map((p) => `<li><a href="${p.url}">${esc(p.nombre)}</a></li>`).join('')}</ul>`;
  const g95 = (arr) => mediaDe(arr, 'g95'), goa = (arr) => mediaDe(arr, 'goa');
  const serie = [{ k: 'g95', c: '#0b6b3a', n: 'Gasolina 95' }, { k: 'goa', c: '#92400e', n: 'Gasóleo A' }];

  // Portada
  page('/', layout(ctx, {
    home: true, path: '/',
    title: `Precio de la gasolina y el diésel hoy en España, ${fechaL}`,
    desc: `Precio medio hoy, ${fechaL}: gasolina 95 a ${eurL(g95(agg.pen))} y gasóleo A a ${eurL(goa(agg.pen))} en la España peninsular. Gasolineras más baratas por provincia y municipio.`,
    summary: `<h1>Precio de la gasolina y el diésel hoy en España</h1><p class="lead">Medias del ${esc(fechaL)} (datos de las ${esc(hora)} h) de unas ${stations.length.toLocaleString('es-ES')} gasolineras. Encuentra la más barata de tu municipio.</p>`,
    body: `<h2>Península y Baleares</h2>${cards(agg.pen, prev?.pen)}
<h2>Canarias, Ceuta y Melilla</h2><p class="small">Tienen otros impuestos (IGIC e IPSI en lugar de IVA y otro régimen de hidrocarburos), así que no se comparan con la península.</p>${cards(agg.isl, prev?.isl)}
<h2>Tendencia de 30 días</h2>${tendencia(hist, serie)}
<h2>Provincias más baratas y más caras hoy</h2><p class="small">Media por provincia en Península y Baleares, €/l.</p>
<div class="cols"><div><h3>Gasolina 95 más barata</h3>${provLista(pen, 'g95', 5, true)}</div><div><h3>Gasolina 95 más cara</h3>${provLista(pen, 'g95', 5, false)}</div><div><h3>Diésel más barato</h3>${provLista(pen, 'goa', 5, true)}</div><div><h3>Diésel más caro</h3>${provLista(pen, 'goa', 5, false)}</div></div>
<p><a class="btn" href="/precio-gasolina-hoy/">Precio gasolina hoy</a> <a class="btn" href="/precio-diesel-hoy/">Precio diésel hoy</a></p>
<h2 id="provincias">Busca tu provincia</h2><h3>Península y Baleares</h3>${chips(pen)}<h3>Canarias, Ceuta y Melilla</h3>${chips(isl)}`,
  }), false);

  // Nacionales
  const nacional = (slug, h, ks, k1, nombre) => {
    const f = ks.map((k) => FUELS.find((x) => x.k === k));
    const top = baratas(stations.filter((s) => !s.isla), k1, 10);
    const t2 = (ps) => tabla(['Provincia', ...f.map((x) => '>' + x.n)], ranking(ps, (p) => media(p, k1), true).map((p) => [`<a href="${p.url}">${esc(p.nombre)}</a>`, ...ks.map((k) => `<strong>${p3(media(p, k))}</strong>`)]));
    page(`/${slug}/`, layout(ctx, {
      path: `/${slug}/`, crumbs: [[h, `/${slug}/`]],
      title: `Precio de ${nombre} hoy, ${fechaL}: media y provincias más baratas`,
      desc: `Precio medio de ${nombre} hoy, ${fechaL}: ${eurL(mediaDe(agg.pen, k1))} en la península. Ranking de provincias y las 10 gasolineras más baratas.`,
      summary: `<h1>Precio de ${esc(nombre)} hoy</h1><p class="lead">Media del ${esc(fechaL)} (datos de las ${esc(hora)} h) en Península y Baleares: <strong>${eurL(mediaDe(agg.pen, k1))}</strong>.</p>`,
      body: `<h2>Media nacional</h2>${cards(agg.pen, prev?.pen, f)}<h3>Canarias, Ceuta y Melilla</h3>${cards(agg.isl, prev?.isl, f)}
<h2>Tendencia de 30 días</h2>${tendencia(hist, serie.filter((s) => ks.includes(s.k) || s.k === k1))}
<h2>Las 10 gasolineras más baratas (Península y Baleares)</h2>${tabla(cabTop, filasTop(top, k1))}
<h2>Provincias de la península, de más barata a más cara</h2>${t2(pen)}<h2>Canarias, Ceuta y Melilla</h2>${t2(isl)}`,
    }), true);
  };
  nacional('precio-gasolina-hoy', 'Precio gasolina hoy', ['g95', 'g98'], 'g95', 'la gasolina');
  nacional('precio-diesel-hoy', 'Precio diésel hoy', ['goa', 'gop'], 'goa', 'el diésel');

  // Provincias
  for (const p of provList) {
    const t20 = (k) => tabla(cabTop, filasTop(baratas(p.stations, k, 20), k));
    page(p.url, layout(ctx, {
      path: p.url, crumbs: [[p.nombre, p.url]],
      title: `Gasolineras más baratas en ${p.nombre} hoy, ${fechaL}`,
      desc: `Gasolina 95 a ${eurL(media(p, 'g95'))} y gasóleo A a ${eurL(media(p, 'goa'))} de media en ${p.nombre} hoy, ${fechaL}. Las 20 gasolineras más baratas y ${p.munis.size} municipios.`,
      summary: `<h1>Gasolineras más baratas en ${esc(p.nombre)}</h1><p class="lead">${p.stations.length} gasolineras · datos del ${esc(fechaL)}, ${esc(hora)} h.</p>`,
      body: `<h2>Precio medio hoy</h2>${cards(p.avg, prev?.prov?.[p.id])}${p.isla ? '<p class="small">Territorio con otros impuestos (IGIC/IPSI): no comparable con la península.</p>' : ''}
<h2>Las 20 gasolineras con la gasolina 95 más barata</h2>${t20('g95')}<h2>Las 20 gasolineras con el diésel más barato</h2>${t20('goa')}
<h2>Municipios de ${esc(p.nombre)}</h2><ul class="chips">${[...p.munis.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((m) => `<li><a href="${m.url}">${esc(m.nombre)}</a></li>`).join('')}</ul>`,
    }), true);
  }

  // Municipios
  for (const m of muniList) {
    const p = m.prov, ambiguo = nombres.get(m.nombre) > 1, sts = m.stations;
    const en = ambiguo ? `${m.nombre} (${p.nombre})` : m.nombre;
    const b95 = baratas(sts, 'g95', 1)[0], bgo = baratas(sts, 'goa', 1)[0];
    const lista = (k) => { const r = baratas(sts, k, sts.length); return r.length ? tabla(cabMuni, filasMuni(r, k)) : '<p>Ninguna estación de este municipio vende este carburante.</p>'; };
    const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: `Gasolineras en ${en}`, itemListElement: sts.filter((s) => incl.has(s.id)).slice(0, 50).map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: site + s.url, name: `${s.rotulo}, ${s.dir}` })) };
    page(m.url, layout(ctx, {
      path: m.url, crumbs: [[p.nombre, p.url], [m.nombre, m.url]], ld: [ld],
      title: `Gasolineras más baratas en ${en} hoy, ${fechaL}`,
      desc: `${sts.length} gasolineras en ${m.nombre} (${p.nombre}) hoy, ${fechaL}.${b95 ? ` Gasolina 95 desde ${eurL(b95.p.g95)}.` : ''}${bgo ? ` Diésel desde ${eurL(bgo.p.goa)}.` : ''} Precios, horarios y cómo llegar.`,
      summary: `<h1>Gasolineras en ${esc(m.nombre)}: precios hoy</h1><p class="lead">${sts.length} ${sts.length === 1 ? 'gasolinera' : 'gasolineras'} en ${esc(m.nombre)} (<a href="${p.url}">${esc(p.nombre)}</a>), datos del ${esc(fechaL)}, ${esc(hora)} h. ${b95 ? `La gasolina 95 más barata: <strong>${p3(b95.p.g95)} €/l</strong>. ` : ''}${bgo ? `El diésel más barato: <strong>${p3(bgo.p.goa)} €/l</strong>.` : ''}</p>`,
      body: `<h2>Gasolina 95 E5, de más barata a más cara</h2>${lista('g95')}<h2>Gasóleo A (diésel), de más barato a más caro</h2>${lista('goa')}${amazonBox(ctx)}
<p class="small">La diferencia se calcula frente a la media de la provincia de ${esc(p.nombre)}. Verde y flecha abajo: más barata que la media.</p>`,
    }));
  }

  // Estaciones
  for (const s of stations) {
    if (!incl.has(s.id)) continue;
    const p = provs.get(s.pid), m = s.m;
    const filas = [...FUELS.filter((f) => s.p[f.k] != null).map((f) => [f.n, `<strong>${p3(s.p[f.k])}</strong>`, dif(delta(s.p[f.k], provAvg(s, f.k)))]), ...s.otros.map(([n, v]) => [esc(n), `<strong>${p3(v)}</strong>`, ''])];
    const alt = (k, nom) => {
      const c = cercanas(s, grid, k);
      if (!c.length) return '';
      return `<h3>${nom}</h3>${tabla(['Estación', '>Distancia', '>Precio', '>Vs esta'], c.map((o) => [`${sLink(o)} <span class="small">${esc(o.muni)}</span><br><span class="small">${esc(o.dir)}</span>`, `${o.d.toFixed(1).replace('.', ',')} km`, `<strong>${p3(o.p[k])}</strong>`, s.p[k] == null ? '' : dif(delta(o.p[k], s.p[k]))]))}`;
    };
    const nombre = `${s.rotulo}, ${s.dir}`;
    const ld = {
      '@context': 'https://schema.org', '@type': 'GasStation', name: s.rotulo, url: site + s.url,
      address: { '@type': 'PostalAddress', streetAddress: s.dir, addressLocality: s.muni, postalCode: s.cp, addressRegion: p.nombre, addressCountry: 'ES' },
      geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lon },
      makesOffer: FUELS.filter((f) => s.p[f.k] != null).map((f) => ({ '@type': 'Offer', itemOffered: { '@type': 'Product', name: f.n }, priceSpecification: { '@type': 'UnitPriceSpecification', price: s.p[f.k], priceCurrency: 'EUR', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'LTR' }, validFrom: dia } })),
    };
    page(s.url, layout(ctx, {
      path: s.url, crumbs: [[p.nombre, p.url], [m.nombre, m.url], [cut(nombre, 50), s.url]], ld: [ld],
      title: cut(`${nombre}, ${s.muni}: precios hoy, ${fechaL}`, 110),
      desc: cut(`Precios de ${s.rotulo} en ${s.dir}, ${s.muni} (${p.nombre}) hoy, ${fechaL}:${s.p.g95 ? ` gasolina 95 ${eurL(s.p.g95)}` : ''}${s.p.goa ? `${s.p.g95 ? ',' : ''} gasóleo A ${eurL(s.p.goa)}` : ''}. Horario y alternativas cercanas más baratas.`, 160),
      summary: `<h1>${esc(s.rotulo)} · ${esc(s.dir)}, ${esc(s.muni)}</h1><p class="lead">Precios del ${esc(fechaL)}, ${esc(hora)} h. ${s.p.g95 ? `Gasolina 95: <strong>${p3(s.p.g95)} €/l</strong>. ` : ''}${s.p.goa ? `Diésel: <strong>${p3(s.p.goa)} €/l</strong>.` : ''}</p>`,
      body: `<h2>Todos los precios</h2>${tabla(['Carburante', '>Precio €/l', '>Vs media prov.'], filas)}
<h2>Datos de la estación</h2><ul><li>Dirección: ${esc(s.dir)}, ${esc(s.cp)} ${esc(s.muni)} (${esc(p.nombre)})</li><li>Horario: ${esc(s.horario || 'no indicado')}</li><li>${comoLlegar(s)} · <a href="https://www.openstreetmap.org/?mlat=${s.lat}&amp;mlon=${s.lon}#map=17/${s.lat}/${s.lon}" rel="noopener nofollow" target="_blank">Ver en el mapa</a></li><li>Más gasolineras en <a href="${m.url}">${esc(m.nombre)}</a> y en <a href="${p.url}">${esc(p.nombre)}</a></li></ul>
<h2>Alternativas más baratas a menos de 10 km</h2>${alt('g95', 'Gasolina 95') + alt('goa', 'Diésel') || '<p>No hay otras estaciones con precio a menos de 10 km.</p>'}${amazonBox(ctx)}`,
    }));
  }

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
