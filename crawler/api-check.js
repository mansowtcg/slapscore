// Prueba del API público oficial (lo lanza a mano el flujo «Probar el API oficial»): unas pocas peticiones para ver
// qué devuelve cada endpoint con nuestra clave. Uso: SLAPSHOT_API_KEY=… SLAPSHOT_API_ENV=staging node crawler/api-check.js [ids]
// Escribe en el registro el código de cada respuesta, sus campos y un trozo del contenido (nunca la clave).
import { client } from './slapapi.js';

const ids = (process.argv[2] || process.env.PLAYER_IDS || '1545491,10').split(/[,\s]+/).filter((x) => /^\d{1,12}$/.test(x)).slice(0, 3);
const api = client({ log: (s) => console.log('  · ' + s) });
const short = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s && s.length > 700 ? s.slice(0, 700) + ' …' : s; };
const keys = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).join(', ') : Array.isArray(v) ? `lista de ${v.length}` : typeof v);
async function show(name, p) {
  const r = await p;
  console.log(`\n${name}: ${r.status}${r.limit && r.limit.limit ? `  (límite ${r.limit.limit}/${r.limit.window}, quedan ${r.limit.remaining})` : ''}`);
  console.log('  campos: ' + keys(r.data));
  console.log('  ' + short(r.data));
  return r;
}

console.log(`API oficial de Slapshot · entorno: ${api.env} · jugadores: ${ids.join(', ')}`);
await show('matchmaking', api.matchmaking());
for (const pid of ids) {
  console.log(`\n=== Jugador ${pid} ===`);
  await show('rank', api.rank(pid));
  await show('title', api.title(pid));
  await show('outfit', api.outfit(pid));
  const lm = await show('last_match', api.lastMatch(pid));
  const gid = lm.ok && lm.data && (lm.data.id || lm.data.game_id || lm.data.match_id);
  if (gid) await show(`games/${gid}`, api.game(gid));
}
console.log(`\nPeticiones: ${api.used}`);
