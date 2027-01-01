// Prueba de las equipaciones (flujo «Probar el API oficial», opción skins): pide la ropa de unos cuantos jugadores y dice qué
// objetos o variantes no tienen modelo 3D. Solo lectura. MODELOS = carpeta m3d del repositorio privado.
import fs from 'node:fs';
import { client } from './slapapi.js';
const M = process.env.MODELOS || 'modelos/m3d', IDX = JSON.parse(fs.readFileSync(M + '/index.json', 'utf8')).i;
const ids = (process.env.SKIN_IDS || '1545491').split(/[,\s]+/).filter((x) => /^\d{1,12}$/.test(x)).slice(0, 30);
const api = client({ log: (s) => console.log('  · ' + s) });
const item = (h) => { const b = fs.readFileSync(`${M}/i/${h}.bin`), n = b.readUInt32LE(0); return JSON.parse(b.subarray(4, 4 + n).toString()); };
console.log(`Modelos: ${fs.readdirSync(M + '/i').length} objetos · ${fs.readdirSync(M + '/t').length} texturas · entorno ${api.env}`);
const slots = new Set(), miss = new Map(), noVar = new Map(); let ok = 0, tot = 0, got = 0;
for (const id of ids) {
  const r = await api.outfit(id); if (!r.ok || !r.data) { console.log(id, 'sin ropa', r.status); continue; }
  got++; if (got <= 3) console.log(id, JSON.stringify(r.data));
  for (const l of [r.data.loadout_home, r.data.loadout_away]) for (const [s, v] of Object.entries(l || {})) {
    slots.add(s); const k = String(v?.cosmetic || '').toLowerCase(); if (!k || k === 'none' || /_color$/.test(s) || !IDX[s]) continue;
    tot++; const h = IDX[s][k]; if (!h) { miss.set(s + ':' + k, (miss.get(s + ':' + k) || 0) + 1); continue; }
    const va = Object.keys(item(h).v); if (!va.includes(v.variant || 'default')) { const q = `${s}:${k}:${v.variant} (hay ${va.slice(0, 6)})`; noVar.set(q, (noVar.get(q) || 0) + 1); } else ok++;
  }
}
console.log(`Jugadores ${got}/${ids.length} · con modelo y variante exactos ${ok} de ${tot}`);
console.log('ranuras', [...slots].join(' ')); console.log('sin modelo', [...miss]); console.log('sin variante', [...noVar]);
