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
const long = (v) => { const s = typeof v === 'string' ? v : JSON.stringify(v, null, 1); return s && s.length > 6000 ? s.slice(0, 6000) + ' …' : s; };
// tienda: todos los objetos (nombre, tipo, rareza, precio, sección y cuándo acaba) y dos enteros
{
  const r = await api.shop();
  console.log(`\nshop: ${r.status}  campos: ${keys(r.data)}`);
  const items = Array.isArray(r.data) ? r.data : (r.data && (r.data.items || r.data.shop || r.data.data)) || [];
  if (Array.isArray(items)) {
    for (const it of items) console.log(`  · [${it.shop_type}] ${it.name} (${it.type}, ${it.rarity_name}) ${it.price}${it.discount_pct ? ` -${it.discount_pct}%` : ''} · ${it.start_time} → ${it.end_time} · visto ${it.last_seen} · variantes ${it.has_variants}`);
    console.log('  ejemplo completo: ' + long(items.slice(0, 2)));
  } else console.log('  ' + long(r.data));
}
// cola: sin filtro y por región
{
  const r = await api.matchmaking();
  console.log(`\nmatchmaking: ${r.status}  campos: ${keys(r.data)}`);
  console.log('  ' + long(r.data));
  for (const reg of ['eu-west', 'na-east']) {
    const q = await api.matchmaking([reg]);
    console.log(`\nmatchmaking?regions=${reg}: ${q.status}  ` + short(q.data));
  }
}
// salas: solo lectura (no se crea ninguna); un ID inventado para ver la respuesta
await show('lobbies/0', api.lobby('00000000-0000-0000-0000-000000000000'));
for (const pid of ids) {
  console.log(`\n=== Jugador ${pid} ===`);
  await show('rank', api.rank(pid));
  await show('title', api.title(pid));
  { const r = await api.outfit(pid); console.log(`\noutfit: ${r.status}  campos: ${keys(r.data)}`); console.log('  ' + long(r.data)); }
  const lm = await show('last_match', api.lastMatch(pid));
  const gid = lm.ok && lm.data && (lm.data.id || lm.data.game_id || lm.data.match_id);
  if (gid) await show(`games/${gid}`, api.game(gid));
}
console.log(`\nPeticiones: ${api.used}`);
