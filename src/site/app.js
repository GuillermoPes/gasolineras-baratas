// Mejora progresiva: mapas MapLibre en diferido, lista sincronizada, «Cerca de mí» y buscador de municipios. Sin JS la web sigue funcionando.
// Registro de estación (ver reg() en templates.mjs): [id, lat, lon, rótulo, dirección corta, horario, url, precios×5, flags].
const ML = document.currentScript.dataset.ml;
const STYLE = 'https://tiles.openfreemap.org/styles/liberty'; // OpenFreeMap (sin clave, uso comercial permitido)
const FUELS = [['g95', 'Gasolina 95 E5'], ['g98', 'Gasolina 98 E5'], ['goa', 'Gasóleo A'], ['gop', 'Gasóleo Premium'], ['glp', 'GLP (autogás)']];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (v != null && v !== false) e.setAttribute(k, v); e.append(...c.flat().filter((x) => x != null && x !== false)); return e; };
const fmt = (n) => (n == null ? '—' : n.toLocaleString('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
const elig = (s, i) => s[7][i] != null && !(s[8] & 1) && !(s[8] & (2 << i));
const gm = (s) => `https://www.google.com/maps/dir/?api=1&destination=${s[1]},${s[2]}`;
const km = (a, b, c, d) => { const r = (x) => (x * Math.PI) / 180, q = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(q)); };
const wide = () => matchMedia('(min-width:900px)').matches;

let mlP;
const loadML = () => mlP ||= new Promise((ok, ko) => {
  const l = h('link', { rel: 'stylesheet', href: ML + 'maplibre-gl.css' });
  l.onload = () => import(ML + 'maplibre-gl.mjs').then(ok, ko); l.onerror = ko;
  document.head.append(l);
});

function popup(s, fi) {
  const [, , , n, d, hr, u, p, f] = s;
  return h('div', { class: 'pp' }, f & 1 && h('span', { class: 'w' }, 'Venta restringida a socios'), h('h4', {}, n), h('p', { class: 'a' }, d),
    h('ul', {}, FUELS.map(([, nm], i) => p[i] != null && h('li', { class: i === fi ? 's' : '' }, h('span', {}, nm + (f & (2 << i) ? ' (atípico)' : '')), h('b', {}, fmt(p[i]) + ' €/l')))),
    hr && h('p', { class: 'h' }, 'Horario: ' + hr),
    h('div', { class: 'b' }, h('a', { class: 'btn pri', href: gm(s), target: '_blank', rel: 'noopener nofollow' }, 'Cómo llegar'), u && h('a', { class: 'btn', href: u }, u.startsWith('/gasolinera/') ? 'Ver ficha' : 'Ver municipio')));
}

// Mapa en `box`. set(stations, fuel, {sets, me, user}) pinta un marcador por estación con su precio y color por cuantil.
async function crearMapa(box, onSel) {
  const ml = await loadML();
  box.replaceChildren(); box.classList.add('on');
  const map = new ml.Map({
    container: box, style: STYLE, center: [-3.7, 40.4], zoom: 5, cooperativeGestures: true, attributionControl: { compact: false },
    locale: { 'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para hacer zoom', 'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para hacer zoom', 'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa' },
  });
  map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
  let marks = [], you;
  const api = {
    set(sts, fi, { sets, me, user } = {}) {
      marks.forEach((m) => m.marker.remove()); marks = [];
      const vis = sts.filter((s) => s[7][fi] != null && (!sets || sets[FUELS[fi][0]].includes(s[0])));
      const ok = vis.filter((s) => elig(s, fi)).map((s) => s[7][fi]).sort((a, b) => a - b);
      const best = vis.filter((s) => elig(s, fi)).sort((a, b) => a[7][fi] - b[7][fi] || (a[0] < b[0] ? -1 : 1))[0];
      const b = new ml.LngLatBounds();
      for (const s of vis) {
        const v = s[7][fi], q = elig(s, fi) ? Math.floor((ok.filter((x) => x < v).length * 3) / ok.length) : -1; // ponytail: terciles del propio conjunto; con <3 estaciones todas salen en verde
        const cls = s === best ? 'best' : q < 0 ? 'x' : ['', 'mid', 'hi'][q];
        const el = h('button', { type: 'button', class: `pin ${cls}${s[0] === me ? ' me' : ''}`, 'aria-label': `${s[3]}, ${fmt(v)} euros por litro` }, fmt(v));
        const pop = new ml.Popup({ offset: 22, maxWidth: '300px' }).setDOMContent(popup(s, fi));
        const marker = new ml.Marker({ element: el, anchor: 'bottom' }).setLngLat([s[2], s[1]]).setPopup(pop).addTo(map);
        pop.on('open', () => { el.classList.add('sel'); onSel?.(s[0], true); }); pop.on('close', () => { el.classList.remove('sel'); onSel?.(s[0], false); });
        marks.push({ id: s[0], el, marker }); b.extend([s[2], s[1]]);
      }
      you?.remove();
      if (user) { you = new ml.Marker({ element: h('div', { class: 'you', title: 'Tu posición' }) }).setLngLat([user[1], user[0]]).addTo(map); b.extend([user[1], user[0]]); }
      if (!b.isEmpty()) vis.length + (user ? 1 : 0) < 2 ? map.jumpTo({ center: b.getCenter(), zoom: 15 }) : map.fitBounds(b, { padding: 56, maxZoom: 15, duration: 0 });
    },
    focus(id) { const m = marks.find((x) => x.id === id); if (!m) return; map.flyTo({ center: m.marker.getLngLat(), zoom: Math.max(map.getZoom(), 14) }); if (!m.marker.getPopup().isOpen()) m.marker.togglePopup(); },
    hover(id, on) { marks.find((x) => x.id === id)?.el.classList.toggle('hov', on); },
  };
  return api;
}

// Cada .mapa arranca una sola vez: al acercarse a la pantalla (IntersectionObserver) o al pulsar «Ver mapa».
const starters = new WeakMap();
function arrancar(box, start) {
  const go = () => starters.get(box) || starters.set(box, start()).get(box);
  starters.set(box, null); box._go = go;
  $('.mapbtn', box)?.addEventListener('click', go);
  new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); (window.requestIdleCallback || setTimeout)(go); } }, { rootMargin: '200px' }).observe(box);
}

function paginaMapa(col) {
  const box = $('.mapa', col), data = JSON.parse($('.mapdata', col).textContent), sel = $('select', col);
  let fi = FUELS.findIndex(([k]) => k === col.dataset.fuel);
  const listas = () => $$('[data-lista]').forEach((e) => { e.hidden = e.dataset.lista !== FUELS[fi][0]; });
  const mark = (id, on) => $$(`.row[data-id="${CSS.escape(id)}"]`).forEach((r) => { r.classList.toggle('act', on); if (on && wide() && !r.hidden && r.offsetParent) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  const pintar = (m) => m.set(data.s, fi, { sets: data.sets, me: data.me });
  arrancar(box, async () => { const m = await crearMapa(box, mark); pintar(m); return m; });
  sel?.addEventListener('change', () => { fi = FUELS.findIndex(([k]) => k === sel.value); listas(); box._go().then(pintar); });
  listas();
}

function filaJS(x, i, fi, best) {
  const [s, d] = [x.s, x.d], p = s[7][fi];
  return h('li', { class: 'row' + (best ? ' best' : ''), 'data-id': s[0] },
    h('div', { class: 'who' }, h('span', { class: 'rk' }, i + 1), h('div', {}, s[6] ? h('a', { class: 'nm', href: s[6] }, s[3]) : h('span', { class: 'nm' }, s[3]), best && ' ', best && h('span', { class: 'badge hot' }, 'Más barata'), h('span', { class: 'sub' }, s[4]))),
    h('div', { class: 'pr' }, h('strong', {}, fmt(p)), h('small', {}, '€/l'), h('span', { class: 'sub' }, d.toFixed(1).replace('.', ',') + ' km')),
    h('div', { class: 'act' }, h('a', { class: 'btn sm', href: gm(s), target: '_blank', rel: 'noopener nofollow' }, 'Cómo llegar'), h('button', { class: 'btn sm ghost vmap', type: 'button' }, 'Ver en el mapa')));
}

function cerca() {
  const loc = $('#locate'); if (!loc) return;
  const msg = (t) => { $('#cmsg').textContent = t; }, q = $('#q'), box = $('#cmapa');
  let all = [], user = null, mapa;
  box._go = () => mapa;
  const mostrar = async () => {
    const fi = FUELS.findIndex(([k]) => k === $('#cf').value);
    let l = all.filter((x) => elig(x.s, fi)).sort((a, b) => a.s[7][fi] - b.s[7][fi] || a.d - b.d).slice(0, 20); // las 20 más baratas a < 10 km
    const min = l[0]?.s[7][fi];
    if ($('#co').value === 'd') l.sort((a, b) => a.d - b.d);
    $('#csplit').hidden = !l.length;
    msg(l.length ? `${l.length} gasolineras a menos de 10 km de ti.` : 'No hay gasolineras con ese combustible a menos de 10 km. Prueba otro combustible o busca tu municipio.');
    $('#clist').replaceChildren(...l.map((x, i) => filaJS(x, i, fi, x.s[7][fi] === min && elig(x.s, fi) && i === l.findIndex((y) => y.s[7][fi] === min))));
    if (!l.length) return;
    mapa ||= crearMapa(box, (id, on) => $$(`#clist .row[data-id="${CSS.escape(id)}"]`).forEach((r) => r.classList.toggle('act', on))).then((m) => (starters.set(box, Promise.resolve(m)), m));
    (await mapa).set(l.map((x) => x.s), fi, { user });
  };
  const buscar = async (lat, lon) => {
    user = [lat, lon]; msg('Buscando gasolineras…');
    const cl = (v) => Math.floor(v / 0.5), keys = new Set();
    for (const a of [-0.1, 0, 0.1]) for (const b of [-0.13, 0, 0.13]) keys.add(`${cl(lat + a)}_${cl(lon + b)}`);
    const cells = await Promise.all([...keys].map((k) => fetch(`/data/c/${k}.json`).then((r) => (r.ok ? r.json() : [])).catch(() => [])));
    all = cells.flat().map((s) => ({ s, d: km(lat, lon, s[1], s[2]) })).filter((x) => x.d <= 10);
    mostrar();
  };
  const ir = () => {
    if (!navigator.geolocation) { msg('Tu navegador no permite la geolocalización. Busca tu municipio aquí debajo.'); q.focus(); return; }
    msg('Pidiendo tu ubicación…');
    navigator.geolocation.getCurrentPosition((p) => buscar(p.coords.latitude, p.coords.longitude), () => { msg('No tenemos acceso a tu ubicación. Busca tu municipio aquí debajo.'); q.focus(); }, { timeout: 15000, maximumAge: 300000 });
  };
  loc.addEventListener('click', ir);
  $('#cta-cerca')?.addEventListener('click', () => setTimeout(ir, 300));
  $('#cf').addEventListener('change', () => all.length && mostrar()); $('#co').addEventListener('change', () => all.length && mostrar());

  // Buscador de municipio (JSON pequeño, solo al empezar a escribir).
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), res = $('#qres');
  let munis;
  q.addEventListener('input', async () => {
    munis ||= await fetch('/data/municipios.json').then((r) => r.json()).catch(() => []);
    const t = norm(q.value.trim());
    const r = t.length < 2 ? [] : munis.filter((m) => norm(m[0]).includes(t)).sort((a, b) => (norm(b[0]).startsWith(t) - norm(a[0]).startsWith(t)) || 0).slice(0, 8);
    res.replaceChildren(...r.map((m) => h('li', { role: 'option' }, h('a', { href: m[2] }, h('span', {}, m[0]), h('small', {}, m[1])))));
    res.hidden = !r.length; q.setAttribute('aria-expanded', String(!!r.length));
  });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = $('a', res); if (a) location.href = a.href; } });
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('.vmap'); if (!b) return;
  const row = b.closest('.row'), box = row.closest('.split')?.querySelector('.mapa') || $('.mapcol .mapa');
  if (!box) return;
  if (!wide()) box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  (await box._go()).focus(row.dataset.id);
});
document.addEventListener('mouseover', (e) => { const r = e.target.closest('.row'); if (r && r.closest('.split')) { const box = r.closest('.split').querySelector('.mapa') || $('.mapcol .mapa'); starters.get(box)?.then?.((m) => m.hover(r.dataset.id, true)); r.addEventListener('mouseleave', () => starters.get(box)?.then?.((m) => m.hover(r.dataset.id, false)), { once: true }); } });

$$('.mapcol[data-fuel]').forEach(paginaMapa);
cerca();
