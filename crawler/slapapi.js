// Cliente del API público oficial de Slapshot: Rebound (Oddshot): https://oddshot.notion.site/Slapshot-Public-API-7df0c5c0e67246aa941d9c7143e458db
// - La clave va en el secreto SLAPSHOT_API_KEY (nunca en el código ni en los registros). Primero, la de staging; la de
//   producción se pide por ticket cuando la integración esté probada.
// - SLAPSHOT_API_ENV: 'staging' (staging.slapshot.gg, por defecto) o 'api' (api.slapshot.gg, producción).
// - Límite: 10 peticiones cada 30 s. Aquí se va más despacio (una cada 3,2 s como mínimo) y, si el API pide esperar
//   (429 o RateLimit-Remaining a 0), se espera. Erveon (17 dic 2026): no hay límites más altos para producción.
// - La web pública de slapshot.gg NO se puede leer de forma automática (lo prohíben y cargaba su base de datos).

const ENVS = { staging: 'https://staging.slapshot.gg/api/public', api: 'https://api.slapshot.gg/api/public' };
const GAP_MS = Math.max(Number(process.env.SLAPSHOT_GAP_MS) || 3200, process.env.CI ? 3200 : 0);   // SLAPSHOT_GAP_MS: solo para pruebas en local
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function client({ key = process.env.SLAPSHOT_API_KEY, env = process.env.SLAPSHOT_API_ENV || 'staging', log = () => {} } = {}) {
  if (!key) throw new Error('Falta SLAPSHOT_API_KEY (secreto del repositorio).');
  const base = ENVS[env]; if (!base) throw new Error(`SLAPSHOT_API_ENV no válido: ${env} (staging o api)`);
  let next = 0, used = 0;
  async function req(method, p, body) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const wait = next - Date.now(); if (wait > 0) await sleep(wait);
      next = Date.now() + GAP_MS; used++;
      let r;
      try {
        r = await fetch(base + p, { method, headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), 'User-Agent': 'SlapScore (https://slapscore.app)' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
      } catch (e) { log(`${method} ${p}: sin respuesta (${e.name})`); await sleep(5000 * (attempt + 1)); continue; }
      const rem = Number(r.headers.get('ratelimit-remaining')), win = Number(r.headers.get('ratelimit-window') || r.headers.get('ratelimit-reset'));
      if (r.status === 429) {
        const ra = Number(r.headers.get('retry-after')); const ms = (Number.isFinite(ra) && ra > 0 ? ra : 30) * 1000;
        log(`${method} ${p}: 429, espero ${Math.round(ms / 1000)} s`); next = Date.now() + ms; continue;
      }
      if (Number.isFinite(rem) && rem <= 0) next = Math.max(next, Date.now() + (Number.isFinite(win) && win > 0 ? win * 1000 : 30000));
      const text = await r.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      if (r.status >= 500) { log(`${method} ${p}: ${r.status}`); await sleep(5000 * (attempt + 1)); continue; }
      return { status: r.status, ok: r.ok, data, limit: { limit: r.headers.get('ratelimit-limit'), window: r.headers.get('ratelimit-window'), remaining: r.headers.get('ratelimit-remaining') } };
    }
    return { status: 0, ok: false, data: null };
  }
  const id = (x) => encodeURIComponent(String(x));
  return {
    env, get used() { return used; },
    steam: (steamId) => req('GET', `/players/steam/${id(steamId)}`),
    outfit: (pid) => req('GET', `/players/${id(pid)}/outfit`),
    title: (pid) => req('GET', `/players/${id(pid)}/title`),
    lastMatch: (pid) => req('GET', `/players/${id(pid)}/last_match`),
    rank: (pid) => req('GET', `/players/${id(pid)}/rank`),
    matchmaking: (regions) => req('GET', '/matchmaking' + (regions && regions.length ? `?regions=${regions.map(id).join(',')}` : '')),
    game: (gid) => req('GET', `/games/${id(gid)}`),
    shop: () => req('GET', '/shop'),
    get: (p) => req('GET', p),
    lobby: (lid) => req('GET', `/lobbies/${id(lid)}`),
    lobbyMatches: (lid) => req('GET', `/lobbies/${id(lid)}/matches`),
  };
}
