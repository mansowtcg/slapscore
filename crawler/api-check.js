// Prueba del API público oficial (flujo «Probar el API oficial»): solo lectura (GET), unas pocas peticiones para ver qué
// devuelve cada endpoint con nuestra clave. Escribe el código de cada respuesta, sus campos y un trozo (nunca la clave).
import { client } from './slapapi.js';

const ids = (process.argv[2] || process.env.PLAYER_IDS || '1545491,10').split(/[,\s]+/).filter((x) => /^\d{1,12}$/.test(x)).slice(0, 3);
const api = client({ log: (s) => console.log('  · ' + s) });
const keys = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).join(', ') : Array.isArray(v) ? `lista de ${v.length}` : typeof v);
async function show(p, n = 500) {
  const r = await api.get(p), s = typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
  console.log(`\n>> ${p}: ${r.status} (límite ${r.limit?.limit}/${r.limit?.window})  campos: ${keys(r.data)}\n   ${String(s).slice(0, n)}`);
  return r;
}
console.log(`API oficial de Slapshot · entorno: ${api.env}`);
for (const p of ['/status', '/reference', '/leaderboards?stat=season', '/leaderboards?stat=goals&period=weekly', '/lobbies', '/showdown', '/esports', '/contracts', '/clubs/leaderboards', `/players?ids=${ids.join(',')}`]) await show(p);
let club = null, game = null;
for (const id of ids) {
  await show(`/players/${id}`, 900);
  const m = await show(`/players/${id}/matches`, 1800); game = game || m.data?.matches?.[0]?.id;
  await show(`/players/${id}/seasons`);
}
{ const r = await show('/clubs?sort=level', 700); club = r.data?.clubs?.[0]?.id; }
if (club) { await show(`/clubs/${club}`, 1500); await show(`/clubs/${club}/matches`, 900); await show(`/clubs/${club}/members`); await show(`/clubs/${club}/logo.svg`, 200); }
if (game) await show(`/games/${game}`, 2500);
console.log(`\nPeticiones: ${api.used}`);
