// Cola de partidas en directo, con el API público oficial de Slapshot (/matchmaking).
// Cada 3 minutos el reloj del Worker pregunta cuántos jugadores hay en cola (y en qué regiones) y cuántos en partido, y
// lo guarda en el Durable Object "Queue" (SQLite, 35 días). La web (GET /api/queue) enseña lo de ahora y, con lo
// guardado, a qué hora suele haber más gente: la media de cada hora de cada día de la semana (en UTC; la web lo pasa a
// la hora de quien mira). Es 1 petición cada 3 minutos: el resto del límite de la clave (10 cada 30 s) es del robot.
// Solo se guardan recuentos: ni nombres ni IDs de quien está en cola.

const ENVS = { staging: 'https://staging.slapshot.gg/api/public', api: 'https://api.slapshot.gg/api/public' };
export const REGIONS = ['eu-west', 'na-east', 'na-central', 'na-west', 'oce-east'];
const KEEP = 35 * 86400_000, HEAT_DAYS = 28;
const num = (x) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n >= 0 && n < 1e6 ? n : 0; };
const envOf = (env) => (env.SLAPSHOT_API_ENV === 'api' ? 'api' : 'staging');
export const queueStub = (env) => env.QUEUE.get(env.QUEUE.idFromName('main'));

// Del reloj del Worker (cada 3 minutos)
export async function queueSample(env) {
  if (!env.SLAPSHOT_API_KEY || !env.QUEUE) return;
  const r = await fetch(ENVS[envOf(env)] + '/matchmaking', {
    headers: { authorization: `Bearer ${env.SLAPSHOT_API_KEY}`, accept: 'application/json', 'user-agent': 'SlapScore (https://slapscore.app)' },
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) { if (r.status !== 403) console.log(`cola: el API respondió ${r.status}`); return; }
  const d = await r.json().catch(() => null);
  if (!d || typeof d !== 'object' || !d.playlists) return;
  const reg = {};
  for (const e of Array.isArray(d.entities) ? d.entities.slice(0, 2000) : []) {
    const n = Array.isArray(e && e.players) ? e.players.length : 1;
    for (const x of Array.isArray(e && e.regions) ? e.regions : []) { const k = String((x && x.key) || x); if (REGIONS.includes(k)) reg[k] = (reg[k] || 0) + n; }
  }
  await queueStub(env).fetch('https://queue/add', { method: 'POST', body: JSON.stringify({ env: envOf(env), q: num(d.playlists.in_queue), m: num(d.playlists.in_match), reg }) });
}

export class Queue {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql; this.cache = null;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS s (t INTEGER PRIMARY KEY, env TEXT, q INTEGER, m INTEGER, reg TEXT)`);
  }
  async fetch(request) {
    const url = new URL(request.url), out = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json' } });
    if (url.pathname === '/add' && request.method === 'POST') {
      let b = null; try { b = await request.json(); } catch {}
      if (!b || typeof b !== 'object') return out({ error: 'bad' }, 400);
      const env = b.env === 'api' ? 'api' : 'staging', now = Date.now();
      // al cambiar de staging a producción, lo de prueba se borra
      this.sql.exec('DELETE FROM s WHERE env != ? OR t < ?', env, now - KEEP);
      const reg = {}; for (const k of REGIONS) if (b.reg && b.reg[k]) reg[k] = num(b.reg[k]);
      this.sql.exec('INSERT OR REPLACE INTO s (t, env, q, m, reg) VALUES (?, ?, ?, ?, ?)', now, env, num(b.q), num(b.m), JSON.stringify(reg));
      this.cache = null;
      return out({ ok: true });
    }
    if (url.pathname === '/get') return out(this.get());
    return out({ error: 'not found' }, 404);
  }
  get() {
    const now = Date.now();
    if (this.cache && now - this.cache.at < 60_000) return this.cache.data;
    const last = this.sql.exec('SELECT * FROM s ORDER BY t DESC LIMIT 1').toArray()[0];
    const env = last ? last.env : null;
    // media de jugadores (en cola + en partido) por día de la semana y hora (UTC)
    const sum = Array.from({ length: 7 }, () => new Array(24).fill(0)), cnt = Array.from({ length: 7 }, () => new Array(24).fill(0));
    const days = new Set();
    const since = now - HEAT_DAYS * 86400_000;
    for (const r of this.sql.exec('SELECT t, q, m FROM s WHERE t >= ? AND env = ?', since, env || '').toArray()) {
      const d = new Date(r.t), wd = d.getUTCDay(), h = d.getUTCHours();
      sum[wd][h] += r.q + r.m; cnt[wd][h]++; days.add(Math.floor(r.t / 86400_000));
    }
    const heat = sum.map((row, wd) => row.map((s, h) => (cnt[wd][h] ? Math.round((s / cnt[wd][h]) * 10) / 10 : null)));
    // últimas 24 horas, hora a hora
    const day = [];
    for (const r of this.sql.exec(`SELECT (t / 3600000) AS hh, AVG(q + m) AS v, MAX(q + m) AS mx FROM s WHERE t >= ? AND env = ? GROUP BY hh ORDER BY hh`, now - 24 * 3600_000, env || '').toArray()) day.push([r.hh * 3600_000, Math.round(r.v * 10) / 10, r.mx]);
    const fresh = last && now - last.t < 10 * 60_000;
    const data = { env, now: fresh ? { t: last.t, q: last.q, m: last.m, reg: JSON.parse(last.reg || '{}') } : null, days: days.size, heat, day };
    this.cache = { at: now, data };
    return data;
  }
}
