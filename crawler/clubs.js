// Clubes de Slapshot: Rebound, del API público oficial (v4.0.0). En cada pasada, unas 30 peticiones como mucho:
//   · data/clubs.json.gz: todos los clubes (nombre, siglas, región, colores, nivel, miembros, racha...) y los rankings de
//     experiencia y de victorias (siempre, 30 días y 7 días). La lista se recorre por páginas, unas pocas por pasada.
//   · data/club/<grupo>.json.gz: la ficha de cada club (estadísticas, miembros, rivales y sus últimos partidos, que se van
//     acumulando). Solo se vuelve a pedir la de los que han jugado (su experiencia ha cambiado) y, si no, cada 3 días.
//   · data/_int/want.json: partidos de clubes que aún no están en SlapScore; los pide crawl.js en la pasada siguiente.
// El escudo no se guarda: la web usa la imagen del API (/clubs/<id>/logo.svg), que no necesita clave.
// Con la clave de staging (datos de prueba) todo va a data/_int/staging y la web no lo ve.
import fs from 'node:fs/promises';
import path from 'node:path';
import * as C from '../assets/core.js';
import { client } from './slapapi.js';
import { readJSON, Writer } from './io.js';

const DATA = process.env.DATA_DIR || 'data';
const SETTINGS = process.env.SETTINGS_FILE || 'config/settings.json';
const NOW = Number(process.env.NOW) || Date.now(), H = 3600_000, D = 24 * H;
const ENV = process.env.SLAPSHOT_API_ENV === 'api' ? 'api' : 'staging', REAL = ENV === 'api';
const OUT = REAL ? DATA : path.join(DATA, '_int', 'staging');
const MAX_REQ = Number(process.env.CLUBS_REQUESTS ?? 30), PAGES = 4, KEEP_M = 200;
const log = (s) => console.log(s);
if (!process.env.SLAPSHOT_API_KEY) { log('Clubes: sin clave (secreto SLAPSHOT_API_KEY): no se hace nada.'); process.exit(0); }

const api = client({ env: ENV, log: (s) => log('  · ' + s) }), out = new Writer();
const stFile = path.join(DATA, '_int', 'clubs.json');
let S = await readJSON(stFile, {}); if (S.env !== ENV) S = { env: ENV };
S.page = S.page || 1; S.seen = S.seen || {}; S.at = S.at || {}; S.xp = S.xp || {}; S.lb = S.lb || {};
const settings = await readJSON(SETTINGS, {});
const hidden = new Set((settings.hiddenPlayers || []).map(String));
const left = () => MAX_REQ - api.used;
const str = (s, n) => String(s ?? '').replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, n);
const hex = (s) => (/^[0-9a-f]{6}$/i.test(String(s || '')) ? String(s).toUpperCase() : '');
const int = (x) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n > 0 ? n : 0; };
const REG = new Set(['eu-west', 'na-east', 'na-central', 'na-west', 'oce-east']);

// ---------- lista de clubes ----------
export const COLS = ['id', 'n', 'tag', 'r', 'c1', 'c2', 'lv', 'mb', 'mx', 'v', 'acc', 'ws', 'bs', 'xp'];
const file = path.join(OUT, 'clubs.json.gz');
const doc = await readJSON(file, { list: [], lb: {} });
const clubs = new Map((doc.list || []).map((r) => [r[0], r]));
function add(c) {
  const id = int(c && c.id); if (!id) return 0;
  clubs.set(id, [id, str(c.name, 40), str(c.tag, 8), REG.has(c.region) ? c.region : '', hex(c.primary_color), hex(c.secondary_color), int(c.level), int(c.member_count), int(c.max_members), int(c.logo_version), c.accepting_requests ? 1 : 0, int(c.win_streak), int(c.best_win_streak), int(c.experience)]);
  S.seen[id] = NOW;
  return id;
}
let off = false, total = doc.n || 0;
for (let i = 0; i < PAGES && left() > 0; i++) {
  const r = await api.clubs(S.page);
  if (!r.ok || !r.data || !Array.isArray(r.data.clubs)) { if (!i) { off = true; log(`Clubes: respuesta ${r.status}: todavía no están en este API.`); } break; }
  r.data.clubs.forEach(add); total = int(r.data.total) || total;
  const size = int(r.data.page_size) || 20;
  if (!r.data.clubs.length || S.page * size >= total) { S.page = 1; S.sweep = NOW; break; }
  S.page++;
}
if (off) process.exit(0);

// ---------- rankings: uno por pasada, el más antiguo (y todos la primera vez) ----------
const BOARDS = [['experience', 'all_time'], ['experience', 'monthly'], ['experience', 'weekly'], ['wins', 'all_time'], ['wins', 'monthly'], ['wins', 'weekly']];
const lb = doc.lb || {};
const kOf = ([s, p]) => (s === 'wins' ? 'w' : 'x') + { all_time: 'a', monthly: 'm', weekly: 'k' }[p];
for (const b of BOARDS.map((x) => [x, S.lb[kOf(x)] || 0]).filter(([, t]) => NOW - t > 25 * 60_000).sort((a, c) => a[1] - c[1]).slice(0, doc.list.length ? 2 : 6)) {
  if (left() <= 0) break;
  const k = kOf(b[0]), r = await api.clubBoard(...b[0]);
  if (!r.ok || !r.data || !Array.isArray(r.data.entries)) continue;
  lb[k] = r.data.entries.slice(0, 100).map((e) => [add(e.club), int(e.value)]).filter((e) => e[0]);
  S.lb[k] = NOW;
}

// ---------- fichas ----------
const bucket = (id) => path.join(OUT, 'club', `${id % 128}.json.gz`);
const cache = new Map();
const load = async (id) => { const f = bucket(id); if (!cache.has(f)) cache.set(f, await readJSON(f, {})); return cache.get(f); };
const drop = async (id) => { clubs.delete(id); for (const k of ['seen', 'at', 'xp']) delete S[k][id]; const b = await load(id); delete b[id]; };
for (const [id] of clubs) if (NOW - (S.seen[id] || 0) > 10 * D) await drop(id);   // ya no existe
// en qué hora de SlapScore está cada partido (para enlazarlo); los que faltan se piden en la pasada siguiente
const shards = new Map(), want = new Map((await readJSON(path.join(DATA, '_int', 'want.json'), [])).filter((x) => Array.isArray(x) && NOW - x[1] < 3 * D).map((x) => [x[0], x]));   // id -> [id, momento, clubes que lo jugaron]
// 1: en la hora de t; 2: en la de 15 minutos antes (la hora que dan los clubes es la del final, algo después de la del partido)
async function has(id, t) {
  for (const [n, x] of [[1, t], [2, t - 15 * 60_000]]) {
    const m = C.madrid(x), f = path.join(DATA, 'full', m.day, m.hour + '.json.gz');
    if (!shards.has(f)) shards.set(f, new Set((await readJSON(f, [])).map((r) => r.id)));
    if (shards.get(f).has(id)) return n;
  }
  return 0;
}
const mini = (c) => (c && int(c.id) ? [int(c.id), str(c.tag, 8), str(c.name, 40), int(c.logo_version)] : 0);
const stats = (s) => { const o = {}; for (const [k, f] of [['gp', 'games_played'], ['w', 'wins'], ['l', 'losses'], ['t', 'ties'], ['g', 'goals'], ['a', 'assists'], ['sv', 'saves'], ['sh', 'shots'], ['so', 'shutouts']]) o[k] = int(s && s[f]); return o; };
const RES = { win: 'W', loss: 'L', tie: 'D' };
const due = [...clubs.values()].map((r) => ({ id: r[0], lv: r[6], xp: r[13], at: S.at[r[0]] || 0 }))
  .filter((x) => !x.at || (S.xp[x.id] !== x.xp && NOW - x.at > 20 * 60_000) || NOW - x.at > 3 * D)
  .sort((a, b) => (a.at ? 1 : 0) - (b.at ? 1 : 0) || (a.at ? a.at - b.at : b.lv - a.lv || a.id - b.id));
let done = 0;
for (const x of due) {
  if (left() < 3) break;
  const r = await api.club(x.id);
  if (r.status === 404) { await drop(x.id); continue; }
  if (!r.ok || !r.data || !r.data.club) break;
  const d = r.data, c = d.club; add(c);
  const b = await load(x.id), old = b[x.id] || {};
  const mem = await api.clubMembers(x.id), mat = await api.clubMatches(x.id);
  const ml = (mem.ok && mem.data && mem.data.members) || d.members || [];
  const games = new Map((old.m || []).map((g) => [g[0], g]));
  for (const g of (mat.ok && mat.data && mat.data.matches) || []) {
    const t = Date.parse(g.created_at || ''); if (!C.okMatchId(g.game_id) || !t || !RES[g.result]) continue;
    games.set(g.game_id, [g.game_id, t, g.side === 'away' ? 1 : 0, RES[g.result], int(g.goals_for), int(g.goals_against), mini(g.opponent), int(g.member_count)]);
  }
  const m = [...games.values()].sort((a, c2) => c2[1] - a[1]).slice(0, KEEP_M);
  for (const g of m.slice(0, 20)) {   // [8]: está en SlapScore (1 o 2, ver has)
    const h = await has(g[0], g[1]);
    if (h) { g[8] = h; want.delete(g[0]); } else { g.length = 8; if (NOW - g[1] < 2 * D && NOW - g[1] > 5 * 60_000) { const w = want.get(g[0]) || [g[0], g[1], []]; if (!w[2].includes(x.id)) w[2].push(x.id); want.set(g[0], w); } }
  }
  b[x.id] = {
    at: NOW, mo: str(c.motto, 120), cr: Date.parse(c.created_at || '') || 0, x0: int(c.exp_for_current_level), x1: int(c.exp_for_next_level),
    st: { a: stats(d.stats && d.stats.all_time), s: stats(d.stats && d.stats.season), k: str(d.stats && d.stats.season_key, 20) },
    ri: (d.rivals || []).map((v) => [mini(v.club), int(v.played), int(v.wins), int(v.losses), Date.parse(v.last_played || '') || 0]).filter((v) => v[0]),
    mb: ml.map((p) => { const id = C.pidOf(p), h = hidden.has(id); return [h ? '' : id, h ? '—' : str(p.username, 40), { owner: 2, captain: 1 }[p.role] || 0, Date.parse(p.joined_at || '') || 0, int(p.matches_played), int(p.experience_contributed), str(p.jersey_number, 3)]; }),
    m, nm: int(mat.ok && mat.data && mat.data.total) || old.nm || m.length,
  };
  S.at[x.id] = NOW; S.xp[x.id] = int(c.experience); done++;
}
// los que faltaban y ya han llegado: se enlazan en las fichas de sus clubes
let linked = 0;
for (const [id, w] of [...want]) {
  const h = await has(id, w[1]); if (!h) continue;
  for (const cid of w[2] || []) { const c = (await load(cid))[cid], g = c && c.m.find((m) => m[0] === id); if (g) { g[8] = h; linked++; } }
  want.delete(id);
}
for (const [f, b] of cache) await out.json(f, b);

// ---------- escribir ----------
const list = [...clubs.values()].sort((a, b) => b[13] - a[13] || a[0] - b[0]);
const next = { env: ENV, n: Math.max(total, list.length), cols: COLS, list, lb };
const { updated, ...prev } = doc;
const same = JSON.stringify(prev) === JSON.stringify(next);
const { v } = await out.json(file, same ? doc : { updated: new Date(NOW).toISOString(), ...next });
await fs.mkdir(path.join(DATA, '_int'), { recursive: true });
await fs.writeFile(stFile, JSON.stringify(S));
await fs.writeFile(path.join(DATA, '_int', 'want.json'), JSON.stringify([...want.values()].slice(-300)));
const idxFile = path.join(DATA, 'index.json'), idx = await readJSON(idxFile, null);
if (idx) {
  const f = { ...(idx.files || {}) };
  // cv: versión de las fichas (cambia cuando se escribe alguna)
  if (REAL && list.length) { f.clubs = v; if (done || linked || !f.cv) f.cv = String(NOW); } else { delete f.clubs; delete f.cv; }
  if (JSON.stringify(f) !== JSON.stringify(idx.files || {})) { idx.files = f; await fs.writeFile(idxFile, JSON.stringify(idx)); }
}
log(`Clubes (${ENV}${REAL ? '' : ', sin publicar'}): ${list.length} de ${next.n} · ${done} fichas al día, ${Math.max(0, due.length - done)} pendientes · ${want.size} partidos por pedir · ${api.used} peticiones`);
