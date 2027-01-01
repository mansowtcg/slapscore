// API público oficial de Slapshot: Rebound (Oddshot) en cada pasada del robot (crawler/slapapi.js):
//   · Tienda del juego: data/shop.json (la de ahora) y data/cosmetics.json.gz (todo lo que ha salido en la tienda, con las
//     fechas en que salió). Se pide una vez por rotación (a las 00:00 UTC) y, por si cambia algo, cada 3 horas.
//     Cuando rota: suceso «s» en data/events.json (avisos de la lista de deseos, cloudflare/push.js) y mensaje en el canal
//     #shop de Discord si existe el secreto DISCORD_WEBHOOK_SHOP.
//   · Aspecto de los jugadores destacados, de la liga EUSL y de los rankings: traje (lo que llevan puesto) y título, en
//     data/looks.json.gz. Unos pocos por pasada (OFFICIAL_LOOKS, 4 por defecto: 8 peticiones) y cada uno, como mucho,
//     cada 3 días. Con esto sale «Lo que llevan los pros» (lo más usado por ranura).
// El API de staging (SLAPSHOT_API_ENV = staging) solo tiene datos de prueba (18 dic 2026: ni su tienda coincide con la
// del juego): con él se prueba que todo funciona, pero no se publica nada. Se publica con la clave de producción (api).
//   · Cola en directo: cuántos hay en partido y buscando partida (y en qué región), una vez por pasada (/matchmaking).
//     data/queue.json: lo de ahora, la media hora a hora de las últimas 24 h y la de cada hora de la semana (28 días),
//     a partir de las medias por hora que se guardan en data/_int/queue-hours.json (35 días). Solo recuentos: ni nombres
//     ni IDs. Va en un archivo y no en el Worker para que mirar la portada no gaste peticiones del plan de Cloudflare.
// Límite de la clave: 10 peticiones cada 30 s (el robot va a una cada 3,2 s).
import fs from 'node:fs/promises';
import path from 'node:path';
import { client } from './slapapi.js';
import { readJSON, Writer } from './io.js';
import { hookOk, send } from './discord.js';

const DATA = process.env.DATA_DIR || 'data';
const NOW = Number(process.env.NOW) || Date.now();
const ENV = process.env.SLAPSHOT_API_ENV === 'api' ? 'api' : 'staging';
const REAL = ENV === 'api';
const PUBLISH_SHOP = REAL;
const MAX_LOOKS = Math.max(0, Math.min(10, Number(process.env.OFFICIAL_LOOKS ?? 4) || 0));
const LOOK_TTL = 3 * 86400_000, LOOK_KEEP = 30 * 86400_000;
const SHOP_EVERY = 3 * 3600_000;
const SITE = 'https://slapscore.app';
const STATE_FILE = path.join(DATA, '_int', 'official.json');
// con staging, la tienda se guarda aparte (data/_int no se publica en la web)
const OUT = REAL ? DATA : path.join(DATA, '_int', 'staging');
const out = new Writer();
const log = (s) => console.log(s);

if (!process.env.SLAPSHOT_API_KEY) { log('API oficial: sin clave (secreto SLAPSHOT_API_KEY): no se hace nada.'); process.exit(0); }
const api = client({ env: ENV, log: (s) => log('  · ' + s) });
const state = await readJSON(STATE_FILE, {});
const idxFile = path.join(DATA, 'index.json');
const idx = await readJSON(idxFile, null);
const files = {};   // versiones nuevas para index.json

// ---------- tienda ----------
const SHOP_TYPES = { daily: 'd', featured: 'f', popular: 'p' };
const iso = (s) => { const t = Date.parse(s); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
const str = (s, n) => String(s ?? '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, n);
const keyOk = (k) => /^[a-z0-9_#-]{1,80}$/i.test(String(k || ''));
function shopItem(x) {
  if (!x || !keyOk(x.key)) return null;
  const st = iso(x.start_time), et = iso(x.end_time);
  if (!st || !et) return null;
  const desc = str(x.description, 240);
  return {
    k: String(x.key), n: str(x.name, 60) || String(x.key), t: str(x.type, 30), r: str(x.rarity_name, 20),
    rc: /^#[0-9a-f]{6}$/i.test(x.rarity_color || '') ? x.rarity_color : '', rr: Number(x.rarity_rank) || 0,
    p: Number(x.price) || 0, d: Number(x.discount_pct) || 0, s: SHOP_TYPES[x.shop_type] || 'd', st, et,
    ls: iso(x.last_seen), v: Number(x.variants ?? (x.has_variants ? 1 : 0)) || 0,
    ...(desc.length > 3 ? { x: desc } : {}),
  };
}
async function doShop() {
  const shopFile = path.join(OUT, 'shop.json');
  const prev = await readJSON(shopFile, null);
  const due = !prev || prev.env !== ENV || NOW - (state.shopAt || 0) > SHOP_EVERY || NOW >= Date.parse(prev.next || 0) + 30_000;
  if (!due) { log(`Tienda: al día (rota ${prev.next})`); files.shop = (await out.json(shopFile, prev)).v; return prev; }
  const r = await api.shop();
  if (!r.ok || !Array.isArray(r.data)) { log(`Tienda: respuesta ${r.status}; se mantiene la anterior`); if (prev && prev.env === ENV) files.shop = (await out.json(shopFile, prev)).v; return prev && prev.env === ENV ? prev : null; }
  const items = r.data.map(shopItem).filter(Boolean).filter((x) => Date.parse(x.et) > NOW);
  if (!items.length) { log('Tienda: vacía; se mantiene la anterior'); return prev && prev.env === ENV ? prev : null; }
  items.sort((a, b) => 'fpd'.indexOf(a.s) - 'fpd'.indexOf(b.s) || a.rr - b.rr || b.p - a.p || a.n.localeCompare(b.n));
  const next = new Date(Math.min(...items.map((x) => Date.parse(x.et)))).toISOString();
  const rot = new Date(Math.max(...items.map((x) => Date.parse(x.st)))).toISOString();
  state.shopAt = NOW;
  const doc = { updated: new Date(NOW).toISOString(), env: ENV, rot, next, items };
  files.shop = (await out.json(shopFile, doc)).v;
  const same = prev && prev.env === ENV && JSON.stringify(prev.items) === JSON.stringify(items);
  log(same ? 'Tienda: sin cambios' : `Tienda: ${items.length} objetos (${['f', 'p', 'd'].map((s) => `${items.filter((x) => x.s === s).length}${s}`).join(' · ')}) · rota ${next}`);
  return doc;
}

// Catálogo: cada objeto que ha salido en la tienda, con las fechas en que salió (día de inicio y sección, lo último primero)
async function doCatalog(shop) {
  const file = path.join(OUT, 'cosmetics.json.gz');
  const cat = await readJSON(file, { items: {} });
  if (cat.env && cat.env !== ENV) cat.items = {};
  let changed = false;
  for (const x of shop.items) {
    const c = cat.items[x.k] || (cat.items[x.k] = { seen: [] });
    for (const [f, v] of [['n', x.n], ['t', x.t], ['r', x.r], ['rc', x.rc], ['rr', x.rr], ['p', x.p], ['x', x.x]]) if (v !== undefined && c[f] !== v) { c[f] = v; changed = true; }
    const add = (day, s) => { if (day && !c.seen.some((e) => e[0] === day)) { c.seen.push([day, s]); changed = true; } };
    add(x.st.slice(0, 10), x.s);
    if (x.ls) add(x.ls.slice(0, 10), '');   // la vez anterior (el API solo da la última)
    c.seen.sort((a, b) => (a[0] < b[0] ? 1 : -1)); if (c.seen.length > 40) c.seen.length = 40;
  }
  const doc = { updated: changed || !cat.updated ? new Date(NOW).toISOString() : cat.updated, env: ENV, items: cat.items };
  files.cosmetics = (await out.json(file, doc)).v;
  if (changed) log(`Catálogo: ${Object.keys(cat.items).length} objetos vistos en la tienda`);
  return doc;
}

// Avisos de la lista de deseos: los objetos de la tienda de ahora van en data/events.json (los lee el Worker cada 3 min;
// push.js avisa una sola vez por objeto y rotación)
async function shopEvents(shop) {
  const file = path.join(DATA, 'events.json');
  const ev = await readJSON(file, { v: 1, m: [], r: [] });
  const s = PUBLISH_SHOP && shop ? { rot: shop.rot, next: shop.next, items: shop.items.map((x) => [x.k, x.n, x.r, x.st]) } : undefined;
  if (JSON.stringify(ev.s) === JSON.stringify(s)) return;
  if (s) ev.s = s; else delete ev.s;
  await fs.writeFile(file, JSON.stringify(ev));
}

// Mensaje en el canal #shop de Discord cuando rota la tienda (en inglés, como los demás avisos)
const RARITY_EMOJI = { Exclusive: '🟪', Legendary: '🟨', Epic: '🟣', Rare: '🔵', Uncommon: '🟩', Common: '⬜' };
const TYPE_NAME = { hat: 'Headwear', back: 'Back', jersey: 'Jersey', gloves: 'Gloves', stick: 'Stick', puck: 'Puck', goal_horn: 'Goal horn', hairstyle: 'Hairstyle', facial_hair: 'Facial hair', eyes_decal: 'Eyes', mouth_decal: 'Mouth', face_decal: 'Face', eyes_item: 'Eyewear', mouth_item: 'Mouth item', skin_color: 'Skin color', hair_color: 'Hair color', stick_tape: 'Stick tape', stick_base_color: 'Stick color', stick_tape_color: 'Tape color', pants: 'Pants' };
const fmt = (n) => Number(n).toLocaleString('en-US');
export function shopMessage(shop) {
  const line = (x) => `${RARITY_EMOJI[x.r] || '▫️'} **${x.n}** · ${TYPE_NAME[x.t] || x.t} · ${x.d ? `~~${fmt(x.p)}~~ ${fmt(Math.round(x.p * (100 - x.d) / 100))} (-${x.d}%)` : fmt(x.p)}`;
  const sec = (s, title) => { const l = shop.items.filter((x) => x.s === s); return l.length ? { name: title, value: l.map(line).join('\n').slice(0, 1024) } : null; };
  const end = Math.floor(Date.parse(shop.next) / 1000);
  return { username: 'SlapScore', avatar_url: `${SITE}/assets/icons/icon-512.png`, embeds: [{
    title: '🛒 Slapshot: Rebound item shop', url: `${SITE}/shop`, color: 0xF5B700,
    description: `Today’s rotation. Next one <t:${end}:R>.\nAdd items to your wishlist on SlapScore and get a notification when they’re back.`,
    fields: [sec('f', 'Featured'), sec('p', 'Popular'), sec('d', 'Daily')].filter(Boolean),
    footer: { text: 'slapscore.app · data from the official Slapshot API' }, timestamp: shop.rot,
  }] };
}
async function shopDiscord(shop) {
  const url = (process.env.DISCORD_WEBHOOK_SHOP || '').trim();
  if (!url || !PUBLISH_SHOP || !shop) return;
  if (!hookOk(url)) { console.error('::warning::DISCORD_WEBHOOK_SHOP no parece la dirección de un webhook de Discord: se ignora.'); return; }
  if (state.discordRot === shop.rot || NOW - Date.parse(shop.rot) > 8 * 3600_000) return;
  if (process.env.DRY_RUN === '1') { log('Discord #shop (prueba): ' + JSON.stringify(shopMessage(shop)).slice(0, 400)); return; }
  if (await send(url, shopMessage(shop))) { state.discordRot = shop.rot; log('Discord #shop: publicada la tienda de hoy'); }
}

// ---------- aspecto de los jugadores (traje y título) ----------
// Ranuras de color y las que no se ven en la tienda se guardan igual (los colores salen como muestra)
// lo de serie no se guarda (la web ya lo pone), salvo cascos («default_helmet_visor» es un objeto más) y variantes (default_stick:candy)
const isDefault = (k, v) => !k || (/^default_(hairstyle|jersey|gloves|stick|stick_tape|stick_style|pants|puck|eyes|mouth|goal_horn)$/.test(k) && (!v || v === 'default'));
function compactOutfit(l) {
  if (!l || typeof l !== 'object') return null;
  const res = {};
  for (const [slot, v] of Object.entries(l)) {
    if (!/^[a-z_]{2,30}$/.test(slot) || !v || !keyOk(v.cosmetic) || isDefault(v.cosmetic, v.variant)) continue;
    res[slot] = v.variant && v.variant !== 'default' && keyOk(v.variant) ? [v.cosmetic, v.variant] : v.cosmetic;
  }
  return res;
}
async function candidates() {
  const ids = [];
  const add = (x) => { const s = String(x); if (/^\d{1,12}$/.test(s) && !ids.includes(s)) ids.push(s); };
  const eusl = await readJSON(path.join(DATA, 'eusl.json'), {});
  Object.keys(eusl.roster || {}).forEach(add);
  const top = await readJSON(path.join(DATA, 'top.json'), {});
  for (const k of ['mmr', 'active']) (top[k] || []).forEach((p) => add(p.id));
  (idx && idx.featured || []).forEach(add);
  return ids;
}
const PRO_SLOTS = ['hat', 'jersey', 'stick', 'gloves', 'pants', 'puck', 'back', 'goal_horn', 'hairstyle', 'facial_hair', 'eyes_item', 'mouth_item', 'face_decal', 'eyes_decal', 'mouth_decal', 'stick_tape'];
async function doLooks() {
  const file = path.join(DATA, 'looks.json.gz');
  const L = await readJSON(file, { p: {} });
  if (L.env !== ENV) L.p = {};
  const cand = await candidates();
  const inCand = new Set(cand);
  for (const [pid, x] of Object.entries(L.p)) if (!inCand.has(pid) && NOW - x.at > LOOK_KEEP) delete L.p[pid];
  const due = cand.filter((pid) => !L.p[pid] || NOW - L.p[pid].at > LOOK_TTL).sort((a, b) => ((L.p[a] || {}).at || 0) - ((L.p[b] || {}).at || 0));
  let n = 0, denied = false;
  for (const pid of due.slice(0, MAX_LOOKS)) {
    const o = await api.outfit(pid);
    if (o.status === 401 || o.status === 403) { denied = true; break; }
    const ti = o.status === 404 ? null : await api.title(pid);
    if (ti && (ti.status === 401 || ti.status === 403)) { denied = true; break; }
    const d = (o.ok && o.data) || {}, outfit = compactOutfit(d.loadout_home || d.loadout_away), away = d.loadout_home && compactOutfit(d.loadout_away);
    const title = ti && ti.ok && ti.data && ti.data.title ? [str(ti.data.title, 40), /^#[0-9a-f]{6}$/i.test(ti.data.color || '') ? ti.data.color : ''] : 0;
    L.p[pid] = { at: NOW, ...(outfit ? { o: outfit } : {}), ...(away && JSON.stringify(away) !== JSON.stringify(outfit) ? { a: away } : {}), ...(title ? { t: title } : {}) };
    n++;
  }
  // nombre y rango de cada uno (del buscador de la web), para enseñarlos sin cargar sus perfiles
  const search = await readJSON(path.join(DATA, 'search.json.gz'), []);
  const byId = new Map(); for (const r of Array.isArray(search) ? search : []) if (L.p[r[0]]) byId.set(String(r[0]), r);
  for (const [pid, x] of Object.entries(L.p)) { const r = byId.get(pid); if (r) { x.n = String(r[1]).slice(0, 40); if (r[2]) x.rk = r[2]; else delete x.rk; } }
  // lo más usado por ranura entre los jugadores con traje (sin lo de serie)
  const withO = Object.values(L.p).filter((x) => x.o);
  const pros = {};
  for (const slot of PRO_SLOTS) {
    const c = new Map();
    for (const x of withO) { const v = x.o[slot]; if (v) { const k = Array.isArray(v) ? v[0] : v; c.set(k, (c.get(k) || 0) + 1); } }
    const list = [...c.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 10);
    if (list.length) pros[slot] = list;
  }
  const titles = new Map(); for (const x of Object.values(L.p)) if (x.t) titles.set(x.t[0], (titles.get(x.t[0]) || 0) + 1);
  const doc = { updated: new Date(NOW).toISOString(), env: ENV, n: withO.length, pros, titles: [...titles.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10), p: L.p };
  const { v } = await out.json(file, doc);
  if (withO.length) files.looks = v;
  log(`Aspecto: ${n} jugadores consultados${denied ? ' (sin permiso con esta clave)' : ''} · ${withO.length} con traje · ${due.length - n} pendientes`);
}

// ---------- cola en directo ----------
const REGIONS = ['eu-west', 'na-east', 'na-central', 'na-west', 'oce-east'];
const cnt = (x) => { const n = Math.round(Number(x)); return Number.isFinite(n) && n >= 0 && n < 1e6 ? n : 0; };
async function doQueue() {
  const r = await api.matchmaking();
  if (!r.ok || !r.data || typeof r.data !== 'object' || !r.data.playlists) { log(`Cola: respuesta ${r.status}`); return; }
  const reg = {};
  for (const e of Array.isArray(r.data.entities) ? r.data.entities.slice(0, 2000) : []) {
    const n = Array.isArray(e && e.players) ? e.players.length : 1;
    for (const x of Array.isArray(e && e.regions) ? e.regions : []) { const k = String((x && x.key) || x); if (REGIONS.includes(k)) reg[k] = (reg[k] || 0) + n; }
  }
  const q = cnt(r.data.playlists.in_queue), m = cnt(r.data.playlists.in_match);
  // medias por hora (UTC): { "hora en ms": [suma de jugadores, muestras] }, 35 días
  const hfile = path.join(DATA, '_int', 'queue-hours.json');
  const H = await readJSON(hfile, { env: ENV, h: {} });
  if (H.env !== ENV) { H.env = ENV; H.h = {}; }
  const hour = Math.floor(NOW / 3600_000) * 3600_000;
  const b = H.h[hour] || (H.h[hour] = [0, 0]); b[0] += q + m; b[1]++;
  for (const k of Object.keys(H.h)) if (Number(k) < NOW - 35 * 86400_000) delete H.h[k];
  await fs.mkdir(path.dirname(hfile), { recursive: true });
  await fs.writeFile(hfile, JSON.stringify(H));
  const heatS = Array.from({ length: 7 }, () => new Array(24).fill(0)), heatN = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const days = new Set(), day = [];
  for (const [k, [sum, n]] of Object.entries(H.h)) {
    const t = Number(k); if (!n) continue;
    if (t >= NOW - 28 * 86400_000) { const d = new Date(t); heatS[d.getUTCDay()][d.getUTCHours()] += sum / n; heatN[d.getUTCDay()][d.getUTCHours()]++; days.add(Math.floor(t / 86400_000)); }
    if (t >= NOW - 24 * 3600_000) day.push([t, Math.round((sum / n) * 10) / 10]);
  }
  day.sort((a, c) => a[0] - c[0]);
  const heat = heatS.map((row, wd) => row.map((v, h) => (heatN[wd][h] ? Math.round((v / heatN[wd][h]) * 10) / 10 : null)));
  const doc = { updated: new Date(NOW).toISOString(), env: ENV, now: { t: NOW, q, m, reg }, days: days.size, heat, day };
  files.queue = (await out.json(path.join(OUT, 'queue.json'), doc)).v;
  log(`Cola: ${m} en partido · ${q} buscando partida${Object.keys(reg).length ? ' (' + Object.entries(reg).map(([k, v]) => `${k} ${v}`).join(', ') + ')' : ''}`);
}

// ---------- pasada ----------
log(`API oficial de Slapshot · entorno: ${ENV}${PUBLISH_SHOP ? '' : ' (sin publicar: datos de prueba)'}`);
let shop = null;
try { shop = await doShop(); if (shop) await doCatalog(shop); } catch (e) { log('Tienda: error ' + e.message); }
try { await shopEvents(shop); } catch (e) { log('Avisos de la tienda: error ' + e.message); }
try { await shopDiscord(shop); } catch (e) { log('Discord #shop: error ' + e.message); }
try { await doQueue(); } catch (e) { log('Cola: error ' + e.message); }
if (REAL && MAX_LOOKS) { try { await doLooks(); } catch (e) { log('Aspecto: error ' + e.message); } }
// versiones para la web: solo lo que se publica (con staging, nada)
if (idx) {
  const f = { ...(idx.files || {}) };
  for (const [k, on] of [['shop', PUBLISH_SHOP], ['cosmetics', PUBLISH_SHOP], ['looks', REAL], ['queue', REAL]]) {
    if (on && files[k]) f[k] = files[k]; else if (!on) delete f[k];
  }
  if (JSON.stringify(f) !== JSON.stringify(idx.files || {})) { idx.files = f; await fs.writeFile(idxFile, JSON.stringify(idx)); }
}
await fs.mkdir(path.dirname(STATE_FILE), { recursive: true });
await fs.writeFile(STATE_FILE, JSON.stringify(state));
log(`Peticiones al API oficial: ${api.used}`);
