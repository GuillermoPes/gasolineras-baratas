import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePrecio, slugify, parseFecha, titulo, nombreMuni, media, agregar, delta, ranking, baratas, haversine, rejilla, cercanas, actualizarHistorico, diaAnterior, normalizar } from '../src/lib.mjs';

test('parsePrecio: coma decimal, vacío y basura', () => {
  assert.equal(parsePrecio('1,399'), 1.399);
  assert.equal(parsePrecio(' 0,899 '), 0.899);
  assert.equal(parsePrecio('1.5'), 1.5);
  for (const v of ['', '  ', null, undefined, 'abc', '0', '0,01', '99,9']) assert.equal(parsePrecio(v), null);
});
test('parseFecha', () => assert.deepEqual(parseFecha('04/12/2026 21:50:02'), { dia: '2026-12-04', hora: '21:50' }));
test('slugs y nombres', () => {
  assert.equal(slugify('Alcalá de Henares'), 'alcala-de-henares');
  assert.equal(slugify('  Coruña (A) '), 'coruna-a');
  assert.equal(titulo('CORUÑA (A)'), 'A Coruña');
  assert.equal(titulo('SANTA CRUZ DE TENERIFE'), 'Santa Cruz de Tenerife');
  assert.equal(titulo('CASTELLÓN / CASTELLÓ'), 'Castellón / Castelló');
  assert.equal(titulo('PALMAS (LAS)'), 'Las Palmas');
  assert.equal(nombreMuni('Getafe'), 'Getafe');
  assert.equal(nombreMuni('Palmas de Gran Canaria (Las)'), 'Las Palmas de Gran Canaria');
});
const st = (id, pid, g95, goa, lat = 40, lon = -3) => ({ id, pid, lat, lon, isla: pid === '35', p: { g95, g98: null, goa, gop: null, glp: null } });
test('medias y agregados por provincia y región', () => {
  assert.equal(media([1, 2, null]), 1.5);
  assert.equal(media([null]), null);
  const a = agregar([st('1', '28', 1.4, 1.5), st('2', '28', 1.6, null), st('3', '35', 1.2, 1.3)]);
  assert.equal(a.pen[0], 1.5);
  assert.equal(a.pen[2], 1.5);
  assert.equal(a.isl[0], 1.2);
  assert.deepEqual(Object.keys(a.prov), ['28', '35']);
  assert.equal(a.prov['28'][0], 1.5);
  assert.equal(delta(1.5, 1.4), 0.1);
  assert.equal(delta(1.5, null), null);
});
test('rankings: orden, empates estables y nulos fuera', () => {
  const l = [st('b', '28', 1.5, 1), st('a', '28', 1.5, 2), st('c', '28', 1.2, null), st('d', '28', null, 1.1)];
  assert.deepEqual(baratas(l, 'g95', 3).map((s) => s.id), ['c', 'a', 'b']);
  assert.deepEqual(baratas(l, 'goa', 5).map((s) => s.id), ['b', 'd', 'a']);
  assert.deepEqual(ranking(l, (s) => s.p.g95, false).map((s) => s.id), ['a', 'b', 'c']);
});
test('haversine y cercanas (10 km, 5 más baratas)', () => {
  const mad = { lat: 40.4168, lon: -3.7038 }, bcn = { lat: 41.3874, lon: 2.1686 };
  assert.ok(Math.abs(haversine(mad, bcn) - 505) < 5);
  const l = [st('0', '28', 1.5, 1.5)];
  for (let i = 1; i <= 7; i++) l.push(st(String(i), '28', 1.4 + i / 100, 1.5, 40 + i * 0.01, -3)); // ~1,1 km cada una
  l.push(st('far', '28', 1.0, 1.0, 40.5, -3)); // ~55 km
  const c = cercanas(l[0], rejilla(l), 'g95');
  assert.deepEqual(c.map((s) => s.id), ['1', '2', '3', '4', '5']);
  assert.ok(c.every((s) => s.d <= 10));
});
test('histórico: sobrescribe el día, recorta y encuentra ayer', () => {
  let h = actualizarHistorico({}, '2026-12-03', { a: 1 });
  h = actualizarHistorico(h, '2026-12-04', { a: 2 });
  h = actualizarHistorico(h, '2026-12-04', { a: 3 });
  assert.equal(h['2026-12-04'].a, 3);
  assert.equal(diaAnterior(h, '2026-12-04'), '2026-12-03');
  assert.equal(diaAnterior(h, '2026-12-03'), null);
  assert.deepEqual(Object.keys(actualizarHistorico(h, '2026-12-05', {}, 2)), ['2026-12-04', '2026-12-05']);
});
test('normalizar: descarta estaciones sin coordenadas o sin precios', () => {
  const e = (o) => ({ IDEESS: '1', 'Rótulo': 'X', 'Dirección': 'CALLE A, 1', Municipio: 'Getafe', IDMunicipio: '1', Provincia: 'MADRID', IDProvincia: '28', Latitud: '40,3', 'Longitud (WGS84)': '-3,7', 'Precio Gasolina 95 E5': '1,5', 'Precio Gasoleo A': '', 'Precio Hidrogeno': '9,9', ...o });
  const r = normalizar({ Fecha: '04/12/2026 10:00:00', ListaEESSPrecio: [e(), e({ Latitud: '' }), e({ 'Precio Gasolina 95 E5': '' })] });
  assert.equal(r.stations.length, 1);
  assert.equal(r.stations[0].p.g95, 1.5);
  assert.equal(r.stations[0].dir, 'Calle A, 1');
});

import { mensaje } from '../src/telegram.mjs';
test('telegram: mensaje con flechas, HTML válido y < 4096', () => {
  const l = [];
  for (let i = 0; i < 6; i++) l.push({ ...st(String(i), i < 3 ? '28' : '08', 1.4 + i / 100, 1.5 + i / 100), rotulo: 'R&B', muni: 'Getafe', prov: i < 3 ? 'Madrid' : 'Barcelona' });
  const hist = { '2026-12-03': { pen: [1.5, null, 1.6, null, null] } };
  const m = mensaje({ dia: '2026-12-04', hora: '10:00', stations: l }, hist, 'https://x.es');
  assert.ok(m.length < 4096);
  assert.match(m, /▼ −/);
  assert.match(m, /R&amp;B, Getafe/);
  assert.match(m, /Busca tu municipio: https:\/\/x\.es/);
});
