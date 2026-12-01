// Minijuegos diarios de la web (data/games.json): iguales para todos y fijos todo el día (hora de Madrid).
//   · «Adivina la nota»: 5 actuaciones reales de ayer (partidas públicas 3 contra 3 terminadas en juego), una de cada
//     franja de nota (menos de 6, 6-7, 7-8, 8-9 y 9 o más), con sus estadísticas y su nota.
//   · «Más o menos»: una cadena de jugadores con sus números de los últimos 30 días (data/players-m.json.gz), y la
//     estadística de cada comparación. Los números se congelan al hacer el juego del día.
// La «Porra del equipo de la semana» no necesita nada de aquí: la web usa awards.json y la tabla de 7 días.
// Se rehace solo cuando cambia el día (hora de Madrid); el sorteo usa una semilla con la fecha.
//
//   node crawler/games.js      Variables: DATA_DIR, NOW (para pruebas), FORCE=1 (rehacer aunque ya esté el de hoy)
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { loadDay } from './daily.js';
import { madrid, hash32 } from '../assets/core.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'data'));
export const VERSION = 1;
export const ROUNDS = 5;            // rondas de «Adivina la nota»
export const HL_LEN = 80;           // jugadores en la cadena de «Más o menos»
export const HL_MIN_GP = 15;        // partidos en 30 días para entrar en «Más o menos»
export const HL_STATS = ['g', 'as', 'mvp', 'rt', 'gp', 'sv', 'wp', 'mmr'];
const BANDS = [[0, 6], [6, 7], [7, 8], [8, 9], [9, 99]];

// Números al azar con semilla (los mismos para todos el mismo día)
export function rng(seed) {
  let a = hash32(seed) || 1;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (R, l) => l[Math.floor(R() * l.length)];
function shuffle(R, l) { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const dayAdd = (day, n) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// «Adivina la nota»: entries = fichas de los partidos de ayer
export function notaRounds(entries, { day, hidden = new Set(), hiddenM = new Set() }) {
  const R = rng(`slapscore-nota-${day}`), cands = [];
  for (const e of entries || []) {
    if (!e || e.y === 'custom' || hiddenM.has(e.i) || e.f !== '3v3' || !Array.isArray(e.p) || e.p.length !== 6 || !Array.isArray(e.s)) continue;
    if (!['EndOfRegulation', 'Overtime'].includes(e.e) || !/^\d{4}-\d\d-\d\d\/\d\d$/.test(String(e.k))) continue;
    e.p.forEach((p, i) => {
      const id = String(p[0]), rt = Number(p[3]);
      if (!/^\d{1,12}$/.test(id) || hidden.has(id) || !Number.isFinite(rt)) return;
      // solo quien jugó de verdad (quien entra al final o se queda quieto no da para adivinar nada)
      if ([4, 5, 8, 9, 10, 12, 13].reduce((x, k) => x + (Number(p[k]) || 0), 0) < 6) return;
      cands.push({ e, p, i, rt });
    });
  }
  const used = new Set(), out = [];
  for (const [lo, hi] of shuffle(R, BANDS)) {
    let l = cands.filter((c) => c.rt >= lo && c.rt < hi && !used.has(c.e.i));
    if (!l.length) l = cands.filter((c) => !used.has(c.e.i));
    if (!l.length) break;
    const c = pick(R, l); used.add(c.e.i);
    const { e, p } = c, tm = p[2], n = (k) => Number(p[k]) || 0;
    out.push({ k: e.k, i: e.i, a: e.a || '', ot: !!e.o, gf: e.s[tm], ga: e.s[1 - tm], r: e.w === -1 ? 'D' : e.w === tm ? 'W' : 'L',
      id: String(p[0]), n: p[1], rk: p[6] || '', rt: Math.round(c.rt * 10) / 10,
      st: { g: n(4), a: n(5), sh: n(8), sv: n(9), ps: n(10), tk: n(12), bl: n(13), to: n(14), po: n(15), fw: n(16), fl: n(17) } });
    if (out.length >= ROUNDS) break;
  }
  return out;
}

// «Más o menos»: rows = filas de players-m ([id, n, rk, mmr, gp, w, l, d, mvp, rs, g, as, sh, sv, ...])
export function hlChain(rows, { day, hidden = new Set() }) {
  const R = rng(`slapscore-hl-${day}`);
  const pool = (rows || []).filter((r) => r && /^\d{1,12}$/.test(String(r[0])) && !hidden.has(String(r[0])) && r[4] >= HL_MIN_GP)
    .sort((a, b) => b[4] - a[4] || (String(a[0]) < String(b[0]) ? -1 : 1)).slice(0, 400);   // los más activos: más conocidos
  const seq = shuffle(R, pool).slice(0, HL_LEN).map((r) => {
    const gp = r[4];
    return [String(r[0]), r[1], r[2] || '', gp, r[10] || 0, r[11] || 0, r[8] || 0, Math.round(((r[9] || 0) / gp) * 100) / 100, r[13] || 0, Math.round(((r[5] || 0) / gp) * 100), r[3] || 0];
  });
  // la estadística de cada comparación (sin repetir la misma dos veces seguidas)
  const stats = []; for (let i = 1; i < seq.length; i++) { let s; do { s = pick(R, HL_STATS); } while (s === stats[stats.length - 1]); stats.push(s); }
  return { cols: ['id', 'n', 'rk', 'gp', 'g', 'as', 'mvp', 'rt', 'sv', 'wp', 'mmr'], seq, stats };
}

async function readJSON(f, d) { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch { return d; } }
async function main() {
  const now = process.env.NOW ? Date.parse(process.env.NOW) : Date.now(), day = madrid(now).day, file = path.join(DATA, 'games.json');
  const cur = await readJSON(file, null);
  if (cur && cur.day === day && cur.v === VERSION && process.env.FORCE !== '1') { console.log(`Minijuegos: ya están los de ${day}`); return; }
  const settings = await readJSON(path.join(ROOT, 'config', 'settings.json'), {});
  const hidden = new Set((Array.isArray(settings.hiddenPlayers) ? settings.hiddenPlayers : []).map((x) => String(x).trim()));
  const yday = dayAdd(day, -1);
  const hiddenM = new Set((Array.isArray(settings.hidden) ? settings.hidden : []).map(String));
  const nota = notaRounds(await loadDay(DATA, yday), { day, hidden, hiddenM });
  let hl = null;
  try { const j = JSON.parse(zlib.gunzipSync(await fs.readFile(path.join(DATA, 'players-m.json.gz'))).toString('utf8')); hl = hlChain(j.rows, { day, hidden }); } catch (e) { console.log(`Minijuegos: sin tabla de 30 días (${e.message})`); }
  await fs.writeFile(file, JSON.stringify({ v: VERSION, day, from: yday, nota, hl }));
  console.log(`Minijuegos de ${day}: ${nota.length} rondas de nota (partidos del ${yday}) · cadena de ${hl ? hl.seq.length : 0} jugadores`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
