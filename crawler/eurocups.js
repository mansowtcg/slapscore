// EURO Cups (eurocups.live): torneos de un día de Slapshot: Rebound y los IDs oficiales de sus partidos en slapshot.gg.
// Con esos IDs, los partidos custom de cada torneo salen en SlapScore aunque ninguno de sus jugadores esté en seguimiento
// (el robot los pide uno a uno a slapshot.gg) y la web sabe a qué torneo pertenece cada partido.
//
//   node crawler/eurocups.js api    (antes de la pasada) baja de la API los torneos y los IDs de sus partidos, como mucho
//                                   una vez por hora. Necesita la clave en el secreto EUROCUPS_API_KEY (nunca en el
//                                   repositorio: es público). Sin clave, no hace nada.
//   node crawler/eurocups.js map    (después de la pasada) busca cada ID en los resúmenes de los días (data/days) y apunta
//                                   en qué partido de SlapScore está (las partidas con periodos se guardan con el ID de su
//                                   primer periodo) y lo que no se ha encontrado aún, para que la siguiente pasada lo pida.
// Escribe data/eurocups.json:
//   { updated, source, t: [{ id, slug, n, st, d, f, u, c, m: [[uid, ms]], x }], map: { uid: [id] }, pend: [[uid, ms]] }
// x = lo calculado con los partidos del torneo que hay en SlapScore (ver build):
//   { mode: 'team'|'solo', size, sd: [[nombre, [ids], [nombres], pj, v, d, gf, gc]],
//     gm: [[id, key, t, ot, gl, gv, nombreL, nombreV, iL, iV]], pl: [[id, nombre, rango, pj, v, nota, g, a, par, mvp, iEquipo]] }
// Variables: DATA_DIR, EUROCUPS_API_KEY, EUROCUPS_BASE, FORCE_EC=1 (aunque se haya bajado hace poco).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJSON, Writer } from './io.js';
import { loadDay } from './daily.js';
import { madrid, okMatchId } from '../assets/core.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const OUT = path.join(DATA, 'eurocups.json');
const BASE = (process.env.EUROCUPS_BASE || 'https://eurocups.live/api/v1').replace(/\/+$/, '');
const SITE = 'https://eurocups.live';
const UA = 'SlapScoreBot/3.0 (+https://github.com/mansowtcg/slapscore)';
const EVERY = 60 * 60_000;
const D = 86_400_000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const txt = (s, max = 120) => String(s ?? '').replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, max);
const slugOk = (s) => /^[a-z0-9][a-z0-9-]{0,99}$/i.test(String(s || ''));
const msOf = (x) => { if (x == null || x === '') return 0; const n = typeof x === 'number' ? (x < 1e12 ? x * 1000 : x) : Date.parse(x); return Number.isFinite(n) ? n : 0; };
// la respuesta puede venir como lista o dentro de un objeto ({ data: [...] }, { tournaments: [...] }...)
const listOf = (j, ...keys) => (Array.isArray(j) ? j : j && typeof j === 'object' ? (keys.map((k) => j[k]).find(Array.isArray) || []) : []);

// ---------- 1) API: torneos e IDs de sus partidos ----------
let calls = 0;
async function api(p) {
  const key = String(process.env.EUROCUPS_API_KEY || '').trim();
  await sleep(calls++ ? 400 : 0);
  const r = await fetch(BASE + p, { headers: { 'x-api-key': key, accept: 'application/json', 'user-agent': UA }, signal: AbortSignal.timeout(25_000) });
  if (!r.ok) throw new Error(`${p.split('?')[0]}: ${r.status}`);   // sin la clave en el mensaje
  return r.json();
}
export function tournamentOf(x) {
  if (!x || typeof x !== 'object') return null;
  const id = x.id ?? x.tournament_id ?? x.slug; if (id == null) return null;
  const slug = slugOk(x.slug) ? String(x.slug) : '';
  const st = String(x.status || '').toLowerCase();
  const u = typeof x.url === 'string' && x.url.startsWith(SITE + '/') ? x.url : slug ? `${SITE}/${slug}` : SITE;
  return { id: String(id).slice(0, 64), slug, n: txt(x.name || x.title || slug || id), st: ['active', 'completed', 'upcoming', 'cancelled'].includes(st) ? st : st ? 'other' : '',
    d: msOf(x.starts_at ?? x.start_date ?? x.date ?? x.scheduled_at ?? x.start_time ?? x.played_at), f: txt(x.format || x.type || '', 60),
    u, c: Number(x.match_id_count ?? x.match_count ?? 0) || 0, m: [] };
}
export function matchIdsOf(j) {
  const out = [], seen = new Set();
  for (const x of listOf(j, 'match_ids', 'matches', 'data', 'items')) {
    const uid = String((x && typeof x === 'object' ? x.match_uid ?? x.match_id ?? x.uid ?? x.id : x) ?? '').trim();
    if (!okMatchId(uid) || seen.has(uid)) continue; seen.add(uid);
    out.push([uid, msOf(x && x.played_at)]);
  }
  return out.sort((a, b) => a[1] - b[1]);
}
async function fromApi(prev) {
  if (!String(process.env.EUROCUPS_API_KEY || '').trim()) { console.log('EURO Cups: sin clave (secreto EUROCUPS_API_KEY); no se baja nada'); return null; }
  if (prev && prev.updated && !process.env.FORCE_EC && Date.now() - Date.parse(prev.updated) < EVERY) { console.log('EURO Cups: actualizado hace poco'); return null; }
  const before = new Map(((prev && prev.t) || []).map((t) => [t.id, t]));
  const list = listOf(await api('/tournaments'), 'tournaments', 'data', 'items').map(tournamentOf).filter(Boolean);
  if (!list.length) throw new Error('la lista de torneos ha llegado vacía');
  let asked = 0;
  for (const t of list) {
    const old = before.get(t.id);
    // los IDs se vuelven a pedir si el torneo está en juego, si ha cambiado su número de partidos o si no se tenían
    if (old && old.m && old.m.length && t.st === old.st && t.c === old.c && t.st !== 'active') { t.m = old.m; continue; }
    if (t.c === 0 && t.st !== 'active' && t.st !== 'completed') { t.m = []; continue; }
    try { t.m = matchIdsOf(await api(`/tournaments/${encodeURIComponent(t.slug || t.id)}/match-ids`)); asked++; }
    catch (e) { console.log(`EURO Cups: ${t.n}: ${e.message}`); t.m = (old && old.m) || []; }
  }
  list.sort((a, b) => (b.d || 0) - (a.d || 0));
  console.log(`EURO Cups: ${list.length} torneos · ${list.reduce((a, t) => a + t.m.length, 0)} IDs de partidos · ${asked} listas pedidas · ${calls} peticiones`);
  return list;
}

// ---------- 2) dónde está cada partido en SlapScore, y la clasificación del torneo ----------
export function locate(dayEntries, wanted) {
  const found = {};
  for (const e of dayEntries) {
    if (!e || !e.i || !Array.isArray(e.p)) continue;
    const ids = [String(e.i), ...((e.pd || []).map((x) => String(x.i)))];
    for (const x of ids) if (wanted.has(x)) found[x] = e;
  }
  return found;
}
const r2 = (x) => Math.round(x * 100) / 100;
const median = (l) => { const a = [...l].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : 0; };
// Con los partidos de un torneo (uno por partida: los periodos ya van juntos): equipos o jugadores, clasificación,
// partidos y mejores jugadores. Los equipos no vienen en la API: salen de quién juega junto. Si las parejas cambian de un
// partido a otro (formatos como «Last Standing» o los 1v1), la clasificación es por jugador.
export function build(entries) {
  const E = entries.filter((e) => e && Array.isArray(e.p) && e.p.length && Array.isArray(e.s)).sort((a, b) => (a.t || 0) - (b.t || 0));
  if (!E.length) return null;
  const sideOf = (e, tm) => e.p.filter((p) => p[2] === tm);
  const size = median(E.flatMap((e) => [sideOf(e, 0).length, sideOf(e, 1).length]).filter(Boolean)) || 1;
  // equipos: lados que comparten al menos la mitad de sus jugadores
  let mode = size > 1 ? 'team' : 'solo';
  const teams = [];
  const sides = E.map((e) => [0, 1].map((tm) => sideOf(e, tm).map((p) => String(p[0]))));
  if (mode === 'team') {
    const need = Math.ceil(size / 2);
    const teamOf = sides.map((pair) => pair.map((ids) => {
      let best = -1, bo = 0;
      teams.forEach((T, i) => { const o = ids.filter((x) => T.has(x)).length; if (o > bo) { bo = o; best = i; } });
      if (best >= 0 && bo >= need) { ids.forEach((x) => teams[best].add(x)); return best; }
      teams.push(new Set(ids)); return teams.length - 1;
    }));
    // si las plantillas no se mantienen (un equipo enorme o un equipo contra sí mismo), es por jugador
    if (teams.some((T) => T.size > size + 2) || teamOf.some(([a, b]) => a === b)) mode = 'solo';
    else E.forEach((e, k) => { e._tm = teamOf[k]; });
  }
  // jugadores
  const P = new Map();
  E.forEach((e, k) => e.p.forEach((p, i) => {
    const id = String(p[0]); if (!/^\d{1,12}$/.test(id)) return;
    const x = P.get(id) || { id, n: p[1], rk: '', gp: 0, w: 0, rs: 0, g: 0, a: 0, sv: 0, mvp: 0, tm: -1, last: 0 };
    x.n = p[1]; if (p[6]) x.rk = p[6]; x.gp++; if (e.w === p[2]) x.w++;
    x.rs += Number(p[3]) || 0; x.g += p[4] || 0; x.a += p[5] || 0; x.sv += p[9] || 0; if (e.v === i) x.mvp++;
    if (mode === 'team') x.tm = e._tm[p[2]];
    P.set(id, x);
  }));
  // clasificación: equipos o jugadores
  const rows = mode === 'team'
    ? teams.map((T, i) => ({ key: i, ids: [...T] }))
    : [...P.values()].map((x) => ({ key: x.id, ids: [x.id] }));
  const R = new Map(rows.map((r) => [r.key, { ...r, gp: 0, w: 0, l: 0, gf: 0, ga: 0 }]));
  E.forEach((e, k) => [0, 1].forEach((tm) => {
    const keys = mode === 'team' ? [e._tm[tm]] : sides[k][tm];
    for (const key of keys) {
      const r = R.get(key); if (!r) continue;
      r.gp++; if (e.w === tm) r.w++; else if (e.w === 1 - tm) r.l++;
      r.gf += e.s[tm] || 0; r.ga += e.s[1 - tm] || 0;
    }
  }));
  const nameOf = (ids) => {
    const l = ids.map((id) => P.get(id)).filter(Boolean).sort((a, b) => b.gp - a.gp || b.rs - a.rs);
    return l.slice(0, size).map((x) => x.n);
  };
  const sd = [...R.values()].filter((r) => r.gp).sort((a, b) => b.w - a.w || (b.w / b.gp) - (a.w / a.gp) || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
  const pos = new Map(sd.map((r, i) => [r.key, i]));
  const label = (r) => { const n = nameOf(r.ids); return mode === 'team' ? n.join(' · ') : n[0] || '?'; };
  const out = {
    mode, size,
    sd: sd.map((r) => [txt(label(r), 90), r.ids.slice(0, 8), nameOf(r.ids).map((x) => txt(x, 40)), r.gp, r.w, r.l, r.gf, r.ga]),
    gm: E.map((e, k) => {
      const lab = (tm) => (mode === 'team' ? txt(label(R.get(e._tm[tm])), 90) : sideOf(e, tm).map((p) => txt(p[1], 40)).join(', '));
      const idx = (tm) => (mode === 'team' ? pos.get(e._tm[tm]) ?? -1 : -1);
      return [String(e.i), e.k, e.t || 0, e.o ? 1 : 0, e.s[0] ?? 0, e.s[1] ?? 0, lab(0), lab(1), idx(0), idx(1)];
    }),
  };
  const minGp = Math.max(1, Math.ceil(Math.max(...[...P.values()].map((x) => x.gp)) / 2));
  out.pl = [...P.values()].filter((x) => x.gp >= minGp).sort((a, b) => b.rs / b.gp - a.rs / a.gp).slice(0, 15)
    .map((x) => [x.id, txt(x.n, 40), x.rk, x.gp, x.w, r2(x.rs / x.gp), x.g, x.a, x.sv, x.mvp, mode === 'team' ? pos.get(x.tm) ?? -1 : -1]);
  out.minGp = minGp;
  return out;
}
async function mapAll(doc) {
  const T = doc.t || [], map = {}, wanted = new Set(), days = new Set();
  const dayOf = (ms) => madrid(ms).day;
  for (const t of T) for (const [uid, ms] of t.m || []) {
    wanted.add(uid);
    const at = ms || t.d; if (!at) continue;
    for (const k of [-1, 0, 1]) days.add(dayOf(at + k * D));
  }
  for (const day of [...days].sort()) {
    let list = null; try { list = await loadDay(DATA, day); } catch {}
    if (list && list.length) Object.assign(map, locate(list, wanted));
  }
  // por torneo: sus partidas (una por partida de SlapScore) y lo calculado con ellas
  for (const t of T) {
    const seen = new Map();
    for (const [uid] of t.m || []) { const e = map[uid]; if (e && !seen.has(e.i)) seen.set(e.i, e); }
    t.x = seen.size ? build([...seen.values()].map((e) => ({ ...e }))) : null;
  }
  for (const k of Object.keys(map)) map[k] = [String(map[k].i)];
  // lo que falta: la siguiente pasada lo pide a slapshot.gg (si es de los días que aún se guardan)
  const pend = [];
  for (const t of T) for (const [uid, ms] of t.m || []) if (!map[uid] && (ms || t.d)) pend.push([uid, ms || t.d]);
  pend.sort((a, b) => b[1] - a[1]);
  return { map, pend };
}

async function main() {
  const mode = process.argv[2] || 'map';
  const prev = await readJSON(OUT, null);
  let doc = prev ? { ...prev } : { t: [] };
  if (mode === 'api') {
    let list = null;
    try { list = await fromApi(prev); } catch (e) { console.log(`EURO Cups: no se pudo actualizar (${e.message}); se mantiene lo anterior`); }
    if (!list) return;
    doc = { ...doc, updated: new Date().toISOString(), source: SITE, t: list };
  } else if (mode !== 'map') { console.error('Uso: node crawler/eurocups.js api|map'); process.exitCode = 2; return; }
  if (!doc.t || !doc.t.length) { if (mode === 'map') console.log('EURO Cups: aún no hay torneos'); else await write(doc); return; }
  const { map, pend } = await mapAll(doc);
  doc.map = map; doc.pend = pend; doc.source = SITE;
  const n = Object.keys(map).length;
  console.log(`EURO Cups: ${n} partidos encontrados en SlapScore · ${pend.length} por buscar`);
  await write(doc);
}
async function write(doc) {
  const { v, changed } = await new Writer().json(OUT, doc);
  const idxFile = path.join(DATA, 'index.json');
  const idx = await readJSON(idxFile, null);
  if (idx && (changed || !(idx.files || {}).eurocups)) { idx.files = { ...(idx.files || {}), eurocups: v }; await fs.writeFile(idxFile, JSON.stringify(idx)); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
