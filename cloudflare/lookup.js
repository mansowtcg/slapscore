// Buscar jugadores por nombre y resumir su perfil. Lo usan el comando de Twitch (/api/rating) y el bot de Discord (bot.js).
// Los datos son los mismos archivos que lee la web (data/search.json.gz y data/p/<cubo>.json.gz), leídos desde ASSETS.
import { bucketOf, aggObj, gameObj, SP } from '../assets/core.js';
import { gzJSON, rankName } from './preview.js';

export const SITE = 'https://slapscore.app';
// sin caracteres de control ni de dirección del texto (los nombres de jugador los escribe cualquiera)
export const tidy = (s, max = 60) => String(s ?? '').replace(/[\u0000-\u001F\u007F‎‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Índice de búsqueda: [id, nombre, rango, mmr, partidos]. Se guarda 10 minutos en la memoria del Worker.
let IDX = null, IDX_T = 0;
async function index(env) {
  if (IDX && Date.now() - IDX_T < 10 * 60_000) return IDX;
  const list = await gzJSON(env, '/data/search.json.gz');
  if (!Array.isArray(list)) return IDX || [];
  IDX = list.filter((x) => Array.isArray(x) && x[0] && x[1]).map((x) => ({ id: String(x[0]), n: tidy(x[1]), f: fold(x[1]), rk: x[2] || '', mmr: x[3] || 0, gp: x[4] || 0 }));
  IDX_T = Date.now();
  return IDX;
}

// Jugadores que encajan con lo escrito: por número de jugador, nombre exacto, que empieza por o que lo contiene.
// Dentro de cada grupo, primero los que más partidos tienen en SlapScore.
export async function findPlayers(env, q, limit = 10) {
  const s = fold(tidy(q, 60)).replace(/^@/, ''); if (!s) return [];
  const L = await index(env);
  if (/^\d{1,12}$/.test(s)) { const x = L.find((p) => p.id === s); if (x) return [x]; }
  const by = (a, b) => b.gp - a.gp;
  const exact = L.filter((p) => p.f === s).sort(by);
  const pre = L.filter((p) => p.f !== s && p.f.startsWith(s)).sort(by);
  const mid = s.length >= 2 ? L.filter((p) => !p.f.startsWith(s) && p.f.includes(s)).sort(by) : [];
  return [...exact, ...pre, ...mid].slice(0, limit);
}

export async function profile(env, pid) {
  if (!/^\d{1,12}$/.test(String(pid))) return null;
  const b = await gzJSON(env, `/data/p/${bucketOf(String(pid))}.json.gz`);
  const P = b && b[pid];
  return P && P.n ? P : null;
}

// Resumen de un jugador: rango, MMR, media de siempre y de sus últimos partidos (los más recientes van primero)
export function summary(P, last = 20) {
  const m = P.meta || {}, a = aggObj(P.a), games = (P.games || []).map(gameObj);
  const L = games.slice(0, last), n = L.length;
  const rec = n ? {
    n, avg: L.reduce((s, g) => s + (g.rt || 0), 0) / n,
    w: L.filter((g) => g.r === 'W').length, l: L.filter((g) => g.r === 'L').length,
    g: L.reduce((s, g) => s + (g.st.goals || 0), 0), as: L.reduce((s, g) => s + (g.st.assists || 0), 0),
    mvp: L.filter((g) => g.mv).length, form: L.slice(0, 10).map((g) => g.r || '·').join(''),
  } : null;
  return {
    id: String(P.id), name: tidy(P.n), rk: m.rk || '', rank: m.rank || rankName(m.rk) || '', mmr: m.mmr || 0, peak: m.peak || 0, prank: m.prank || rankName(m.prk) || '',
    all: a.gp ? { gp: a.gp, avg: a.rs / a.gp, w: a.w, l: a.l, wr: a.w / a.gp, g: a.g, as: a.as, mvp: a.mvp } : null,
    rec, last: games[0] || null, url: `${SITE}/player/${P.id}`,
  };
}

// Un partido de un día (la misma búsqueda que la vista previa de los enlaces)
const inChunk = (c, hh) => c === 'all' || c === hh || (c.includes('-') && hh <= c.slice(0, 2) && hh >= c.slice(3, 5));
export async function matchEntry(env, key, id) {
  const m = /^(\d{4}-\d{2}-\d{2})\/(\d{2})$/.exec(String(key || '')); if (!m || !/^[0-9a-f-]{8,64}$/i.test(String(id))) return null;
  const r = await env.ASSETS.fetch(new Request(`${SITE}/data/days/${m[1]}.json`)); if (!r.ok) return null;
  const meta = await r.json().catch(() => null);
  const c = meta && (meta.chunks || []).find((x) => inChunk(x.c, m[2])); if (!c || !/^[\w-]+$/.test(c.c)) return null;
  const list = await gzJSON(env, `/data/days/${m[1]}/${c.c}.json.gz`);
  const e = Array.isArray(list) && list.find((x) => x.i === id); if (!e) return null;
  return {
    id: e.i, key: m[1] + '/' + m[2], t: e.t, type: e.y, format: e.f, region: e.r, arena: e.a, ot: !!e.o, score: e.s || [0, 0], mvp: Number.isInteger(e.v) ? e.v : -1,
    players: (e.p || []).map((p) => ({ id: String(p[SP.id] || ''), name: tidy(p[SP.name], 40) || '—', team: p[SP.team], rt: p[SP.rating] || 0, g: p[SP.g] || 0, as: p[SP.a] || 0 })),
    url: `${SITE}/m/${m[1].replace(/-/g, '')}${m[2]}-${e.i}`,
  };
}

// Texto de una línea para el chat de Twitch (Nightbot, StreamElements...): como mucho 400 caracteres
export function ratingText(S) {
  const bits = [S.name];
  if (S.rank) bits.push(S.mmr ? `${S.rank} (${Math.round(S.mmr).toLocaleString('en-US')} MMR)` : S.rank);
  if (S.rec) bits.push(`last ${S.rec.n} games: ${S.rec.avg.toFixed(1)} avg rating, ${S.rec.w}W-${S.rec.l}L, ${S.rec.g} G ${S.rec.as} A${S.rec.mvp ? `, ${S.rec.mvp} MVP` : ''}`);
  else if (S.all) bits.push(`${S.all.avg.toFixed(1)} avg rating in ${S.all.gp} games`);
  bits.push(`slapscore.app/player/${S.id}`);
  return bits.join(' · ').slice(0, 400);
}
