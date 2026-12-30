// SlapScore en Cloudflare Workers.
// La web son archivos estáticos (los sirve Cloudflare sin pasar por aquí). Este Worker solo:
//  1) responde a las rutas que no son un archivo (404),
//  2) recibe el buzón de sugerencias (/api/feedback) y se lo enseña al administrador,
//  3) cuenta las visitas (/api/v) y le enseña las estadísticas al administrador (/api/stats), y
//  4) cada 30 minutos comprueba que el robot sigue en marcha: las pasadas van encadenadas
//     (cada una deja en cola la siguiente) y, si la cadena se ha cortado, la vuelve a lanzar, y
//  5) si la web deja de actualizarse, avisa al administrador por email (alerts.js), y
//  6) sirve la web en todas sus direcciones (/players, /jugador/123...), con la vista previa de cada página (preview.js), y
//  7) recibe los avisos de Ko-fi para poner la insignia ♥ Supporter (kofi.js), y
//  8) manda los avisos en el móvil de los jugadores favoritos y de la lista de deseos de la tienda (push.js, cada 3 minutos).
//
// Buzón: los mensajes se guardan en el KV "FEEDBACK" (lo crea el flujo de GitHub al publicar).
// No se guarda la IP: solo un resumen cifrado de un minuto para frenar envíos en bucle.
// Para leerlos o borrarlos hace falta el token de GitHub del administrador, que se comprueba con GitHub
// (tiene que poder escribir en el repositorio).
//
// Visitas: se guardan en el Durable Object "Stats" (stats.js), sin cookies ni IP. Ver la explicación allí.

import { Stats, cleanBatch, BOT } from './stats.js';
import { checkHealth, getAlerts, putAlerts, okEmail, sendMail } from './alerts.js';
import { preview, playerExists } from './preview.js';
import { webhook as kofiHook, admin as kofiAdmin } from './kofi.js';
import { Push } from './push.js';
import { interactions as discordBot } from './bot.js';
import { embed } from './embed.js';
import { findPlayers, profile, summary, ratingText, SITE } from './lookup.js';
import { pathFor } from '../assets/routes.js';
import { gzJSON } from './preview.js';
export { Stats, Push };

const TYPES = new Set(['idea', 'bug', 'other']);
const MAX_TEXT = 2000, MAX_CONTACT = 120, MAX_PAGE = 300, LIST_LIMIT = 300;
const DEFAULT_ORIGINS = ['https://slapscore.app', 'https://www.slapscore.app'];
const adminCache = new Map();   // resumen del token -> caduca (ms), para no preguntar a GitHub en cada petición

function allowedOrigin(request, env) {
  const o = request.headers.get('origin');
  if (!o) return null;
  const self = new URL(request.url).origin;
  const list = String(env.ORIGINS || '').split(',').map((x) => x.trim()).filter(Boolean);
  return o === self || DEFAULT_ORIGINS.includes(o) || list.includes(o) ? o : null;
}
function json(data, status, request, env, extra = {}) {
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra };
  const o = allowedOrigin(request, env);
  if (o) { h['access-control-allow-origin'] = o; h.vary = 'Origin'; }
  return new Response(JSON.stringify(data), { status, headers: h });
}
async function sha(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
// sin caracteres de control ni de dirección del texto (con ellos un mensaje podría mostrarse cambiado en el panel)
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, max);
// IP para los límites: en IPv6, la red /64 (cada conexión de casa tiene millones de direcciones)
const ipKey = (ip) => (String(ip).includes(':') ? String(ip).toLowerCase().split(':').slice(0, 4).join(':') : String(ip));
const MAX_BODY = 8192;
const tooBig = (request) => Number(request.headers.get('content-length') || 0) > MAX_BODY;
const failCache = new Map();   // tokens rechazados hace poco: no se vuelve a preguntar a GitHub en 1 minuto

// ¿Es este token de GitHub de alguien que puede escribir en el repositorio?
async function isAdmin(request, env) {
  const m = /^Bearer\s+(\S{20,300})$/.exec(request.headers.get('authorization') || '');
  if (!m || !env.GH_REPO) return false;
  const key = await sha(m[1]);
  const until = adminCache.get(key);
  if (until && until > Date.now()) return true;
  const failed = failCache.get(key);
  if (failed && failed > Date.now()) return false;
  const r = await fetch(`https://api.github.com/repos/${env.GH_REPO}`, {
    headers: { authorization: `Bearer ${m[1]}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'slapscore-feedback' },
  }).catch(() => null);
  if (!r || !r.ok) return false;
  const j = await r.json().catch(() => null);
  const ok = !!(j && j.permissions && (j.permissions.push || j.permissions.admin));
  if (ok) adminCache.set(key, Date.now() + 5 * 60_000);
  else failCache.set(key, Date.now() + 60_000);
  if (adminCache.size > 50) adminCache.delete(adminCache.keys().next().value);
  if (failCache.size > 500) failCache.clear();
  return ok;
}

async function feedback(request, env, path) {
  const cors = {
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
  };
  if (request.method === 'OPTIONS') {
    const o = allowedOrigin(request, env);
    return new Response(null, { status: 204, headers: o ? { 'access-control-allow-origin': o, vary: 'Origin', ...cors } : {} });
  }
  const KV = env.FEEDBACK;
  if (!KV) return json({ error: 'unavailable' }, 503, request, env);

  // enviar una sugerencia (cualquiera)
  if (request.method === 'POST' && path === '/api/feedback') {
    if (!allowedOrigin(request, env)) return json({ error: 'origin' }, 403, request, env);
    if (tooBig(request)) return json({ error: 'bad' }, 413, request, env);
    let b;
    try { b = JSON.parse((await request.text()).slice(0, MAX_BODY)); } catch { return json({ error: 'bad' }, 400, request, env); }
    if (!b || typeof b !== 'object') return json({ error: 'bad' }, 400, request, env);
    if (b.website) return json({ ok: true }, 200, request, env);   // campo trampa: solo lo rellenan los robots
    const type = TYPES.has(b.type) ? b.type : 'other';
    const text = clean(b.text, MAX_TEXT);
    if (text.length < 5) return json({ error: 'short' }, 400, request, env);
    // límites (1 por minuto y 5 al día por conexión, 200 al día en total): los lleva el Durable Object, de uno en uno,
    // para que no se puedan saltar mandando muchos a la vez
    if (env.STATS) {
      const r = await statsStub(env).fetch('https://stats/fb', { method: 'POST', body: JSON.stringify({ ip: ipKey(request.headers.get('cf-connecting-ip') || '') }) }).catch(() => null);
      const v = r ? await r.json().catch(() => null) : null;
      if (!v || !v.ok) return json({ error: v && v.error === 'full' ? 'full' : 'wait' }, 429, request, env);
    }
    const t = Date.now();
    const id = `fb:${String(9999999999999 - t).padStart(13, '0')}-${crypto.randomUUID().slice(0, 8)}`;
    const item = {
      t, type, text,
      contact: clean(b.contact, MAX_CONTACT),
      page: clean(b.page, MAX_PAGE),
      lang: ['en', 'es', 'fr', 'de', 'pt', 'tr', 'pl'].includes(b.lang) ? b.lang : 'es',
    };
    // los mensajes se borran solos al año
    try { await KV.put(id, JSON.stringify(item), { expirationTtl: 365 * 86400 }); } catch { return json({ error: 'unavailable' }, 503, request, env); }
    return json({ ok: true }, 200, request, env);
  }

  // leer y borrar: solo el administrador
  if (request.method === 'GET' && path === '/api/feedback') {
    if (!(await isAdmin(request, env))) return json({ error: 'auth' }, 401, request, env);
    const keys = []; let cursor;
    do {
      const page = await KV.list({ prefix: 'fb:', cursor, limit: 1000 });
      keys.push(...page.keys.map((k) => k.name)); cursor = page.list_complete ? null : page.cursor;
    } while (cursor && keys.length < LIST_LIMIT);
    const items = (await Promise.all(keys.slice(0, LIST_LIMIT).map(async (k) => {
      const v = await KV.get(k); if (!v) return null;
      try { return { id: k, ...JSON.parse(v) }; } catch { return null; }
    }))).filter(Boolean);
    return json({ items, total: keys.length }, 200, request, env);
  }
  // marcar una petición como cumplida (o volver a dejarla pendiente)
  const mark = /^\/api\/feedback\/(fb:[0-9]{13}-[0-9a-f]{8})\/(done|open)$/.exec(path);
  if (request.method === 'POST' && mark) {
    if (!(await isAdmin(request, env))) return json({ error: 'auth' }, 401, request, env);
    try {
      const v = await KV.get(mark[1]); let item = null; try { item = v ? JSON.parse(v) : null; } catch {}
      if (!item || typeof item !== 'object') return json({ error: 'not found' }, 404, request, env);
      if (mark[2] === 'done') item.done = Date.now(); else delete item.done;
      // se conserva la caducidad: un año desde que llegó (y, como poco, un día más)
      const now = Math.floor(Date.now() / 1000), exp = Math.max(now + 86400, Math.floor((Number(item.t) || Date.now()) / 1000) + 365 * 86400);
      await KV.put(mark[1], JSON.stringify(item), { expiration: exp });
      return json({ ok: true, done: item.done || 0 }, 200, request, env);
    } catch { return json({ error: 'unavailable' }, 503, request, env); }
  }
  const del = /^\/api\/feedback\/(fb:[0-9]{13}-[0-9a-f]{8})$/.exec(path);
  if (request.method === 'DELETE' && del) {
    if (!(await isAdmin(request, env))) return json({ error: 'auth' }, 401, request, env);
    try { await KV.delete(del[1]); } catch { return json({ error: 'unavailable' }, 503, request, env); }
    return json({ ok: true }, 200, request, env);
  }
  return json({ error: 'not found' }, 404, request, env);
}

// ---------- visitas ----------
const statsStub = (env) => env.STATS.get(env.STATS.idFromName('main'));
function preflight(request, env, methods, headers) {
  const o = allowedOrigin(request, env);
  return new Response(null, { status: 204, headers: o ? { 'access-control-allow-origin': o, vary: 'Origin', 'access-control-allow-methods': methods, 'access-control-allow-headers': headers, 'access-control-max-age': '86400' } : {} });
}
// La web manda cada página vista con fetch keepalive (texto JSON, sin cookies). Se responde enseguida y se guarda por detrás.
async function visit(request, env, ctx) {
  if (request.method === 'OPTIONS') return preflight(request, env, 'POST, OPTIONS', 'content-type');
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const o = allowedOrigin(request, env);
  if (!o) return new Response(null, { status: 403 });
  const h = { 'access-control-allow-origin': o, vary: 'Origin', 'cache-control': 'no-store' };
  const ua = request.headers.get('user-agent') || '';
  if (!env.STATS || !ua || BOT.test(ua) || tooBig(request)) return new Response(null, { status: 204, headers: h });
  let b = null;
  try { b = JSON.parse((await request.text()).slice(0, 4000)); } catch {}
  const ip = request.headers.get('cf-connecting-ip') || '';
  const list = cleanBatch(b, { ip, ua, cc: request.cf && request.cf.country });
  for (const d of list) d.rk = ipKey(ip);   // solo para el límite por conexión (no se guarda)
  if (list.length) {
    const p = statsStub(env).fetch('https://stats/hit', { method: 'POST', body: JSON.stringify(list) }).catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p;
  }
  return new Response(null, { status: 204, headers: h });
}
async function stats(request, env) {
  if (request.method === 'OPTIONS') return preflight(request, env, 'GET, DELETE, OPTIONS', 'authorization');
  if (request.method !== 'GET' && request.method !== 'DELETE') return json({ error: 'method' }, 405, request, env);
  if (!env.STATS) return json({ error: 'unavailable' }, 503, request, env);
  if (!(await isAdmin(request, env))) return json({ error: 'auth' }, 401, request, env);
  // DELETE: quita las visitas de hoy del navegador del administrador (mismo resumen de IP + navegador)
  const r = request.method === 'DELETE'
    ? await statsStub(env).fetch('https://stats/forget', { method: 'POST', body: JSON.stringify({ id: (request.headers.get('cf-connecting-ip') || '') + '|' + (request.headers.get('user-agent') || '') }) })
    : await statsStub(env).fetch('https://stats/stats?range=' + encodeURIComponent(new URL(request.url).searchParams.get('range') || '7d'));
  const h = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
  const o = allowedOrigin(request, env); if (o) { h['access-control-allow-origin'] = o; h.vary = 'Origin'; }
  return new Response(await r.text(), { status: r.status, headers: h });
}

// Avisos por email (solo el administrador): dirección, estado y email de prueba
async function alerts(request, env, path) {
  if (request.method === 'OPTIONS') return preflight(request, env, 'GET, POST, OPTIONS', 'authorization, content-type');
  if (!env.FEEDBACK) return json({ error: 'unavailable' }, 503, request, env);
  if (!(await isAdmin(request, env))) return json({ error: 'auth' }, 401, request, env);
  const s = await getAlerts(env);
  const view = (x) => ({ email: x.email || '', checked: x.checked || 0, problem: x.problem || '', down: x.down || 0, sent: x.sent || 0, err: x.err || '', mail: !!env.MAIL });
  if (request.method === 'GET' && path === '/api/alerts') return json(view(s), 200, request, env);
  if (request.method !== 'POST' || tooBig(request)) return json({ error: 'method' }, 405, request, env);
  if (path === '/api/alerts') {
    let b = null; try { b = JSON.parse(await request.text()); } catch {}
    const email = clean(b && b.email, 254).toLowerCase();
    if (email && !okEmail(email)) return json({ error: 'email' }, 400, request, env);
    s.email = email; s.err = '';
    await putAlerts(env, s);
    return json(view(s), 200, request, env);
  }
  if (path === '/api/alerts/test') {
    if (!s.email) return json({ error: 'Primero guarda una dirección.' }, 400, request, env);
    try {
      await sendMail(env, s.email, 'Prueba de avisos de SlapScore', 'Si lees esto, los avisos funcionan: si la web deja de actualizarse, te llegará un email como este.');
      return json({ ok: true }, 200, request, env);
    } catch (e) { return json({ error: String(e && e.message || e).slice(0, 200) }, 502, request, env); }
  }
  return json({ error: 'not found' }, 404, request, env);
}

// Avisos en el móvil: clave pública, alta, baja y aviso de prueba (lo demás lo hace el reloj)
const pushStub = (env) => env.PUSH.get(env.PUSH.idFromName('main'));
async function push(request, env, path) {
  if (request.method === 'OPTIONS') return preflight(request, env, 'GET, POST, OPTIONS', 'content-type');
  if (!env.PUSH) return json({ error: 'unavailable' }, 503, request, env);
  if (path === '/api/push/key' && request.method === 'GET') {
    const r = await pushStub(env).fetch('https://push/key');
    return json(await r.json(), r.status, request, env, { 'cache-control': 'public, max-age=3600' });
  }
  const op = { '/api/push/sub': '/sub', '/api/push/unsub': '/unsub', '/api/push/test': '/test' }[path];
  if (!op || request.method !== 'POST') return json({ error: 'not found' }, 404, request, env);
  if (!allowedOrigin(request, env)) return json({ error: 'origin' }, 403, request, env);
  if (Number(request.headers.get('content-length') || 0) > 8192) return json({ error: 'bad' }, 413, request, env);
  let b = null; try { b = JSON.parse((await request.text()).slice(0, 8192)); } catch {}
  if (!b || typeof b !== 'object') return json({ error: 'bad' }, 400, request, env);
  const body = op === '/sub' ? { sub: b.sub, ids: b.ids, wish: b.wish, lang: b.lang, ip: ipKey(request.headers.get('cf-connecting-ip') || '') } : { endpoint: b.endpoint };
  const r = await pushStub(env).fetch('https://push' + op, { method: 'POST', body: JSON.stringify(body) });
  return json(await r.json().catch(() => ({})), r.status, request, env);
}
async function pushTick(env) {
  if (!env.PUSH) return;
  const r = await env.ASSETS.fetch(new Request('https://slapscore.app/data/events.json'));
  if (!r.ok) return;
  const ev = await r.json().catch(() => null); if (!ev) return;
  const res = await pushStub(env).fetch('https://push/tick', { method: 'POST', body: JSON.stringify({ m: ev.m || [], r: ev.r || [], s: ev.s || null }) });
  const st = await res.json().catch(() => ({}));
  if (st.jobs) console.log(`avisos: ${st.jobs} pendientes, ${st.ok} enviados, ${st.gone} caducados, ${st.fail} fallidos`);
}

// Ko-fi: el webhook (POST /api/kofi, lo manda Ko-fi) y el panel del administrador (lo demás)
async function kofi(request, env, path) {
  const exists = (pid) => playerExists(env, pid);
  if (path === '/api/kofi' && request.method === 'POST') return kofiHook(request, env, exists);
  if (request.method === 'OPTIONS') return preflight(request, env, 'GET, POST, OPTIONS', 'authorization, content-type');
  if (!env.FEEDBACK) return json({ error: 'unavailable' }, 503, request, env);
  if (!(await isAdmin(request, env))) return json({ error: 'auth' }, 401, request, env);
  return kofiAdmin(request, env, path, exists);
}

// ---------- enlaces fijos del overlay (/api/ov) ----------
// Quien configura un overlay puede guardarlo con un enlace fijo (/overlay/s/<clave>): pega ese enlace una vez en OBS y,
// cuando cambia algo en el configurador y guarda, el overlay se actualiza solo. Se guarda en el KV, con la dirección
// del overlay (ruta y opciones) y un resumen de la clave de edición, que solo tiene el navegador de quien lo creó.
// Caducan a los 400 días de la última vez que se guardaron.
const OV_PAGE = /^\/overlay\/(?:\d{1,12}(?:,\d{1,12}){0,7}|match\/(?:\d{1,12}|\d{10}-[0-9a-f-]{8,40})|vs|s\/[a-z0-9]{8})$/;
const OV_TARGET = /^\/overlay\/(?:\d{1,12}(?:,\d{1,12}){0,7}|match\/(?:\d{1,12}|\d{10}-[0-9a-f-]{8,40})|vs)$/;
const OV_TTL = 400 * 86400;
function ovTarget(u) {
  if (typeof u !== 'string' || u.length > 1200) return null;
  const i = u.indexOf('?'), p = i < 0 ? u : u.slice(0, i), q = i < 0 ? '' : u.slice(i + 1);
  return OV_TARGET.test(p) && /^[\w\-.,~%+=&]*$/.test(q) ? p + (q ? '?' + q : '') : null;
}
const rnd = (n, abc) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => abc[b % abc.length]).join('');
async function ovLinks(request, env, path) {
  if (request.method === 'OPTIONS') return preflight(request, env, 'GET, POST, PUT, DELETE, OPTIONS', 'content-type');
  const KV = env.FEEDBACK;
  if (!KV) return json({ error: 'unavailable' }, 503, request, env);
  const m = /^\/api\/ov\/([a-z0-9]{8})$/.exec(path), key = m ? 'ov:' + m[1] : null;
  try {
    if (request.method === 'GET' && key) {
      const v = await KV.get(key); let it = null; try { it = v ? JSON.parse(v) : null; } catch {}
      return it && it.u ? json({ u: it.u }, 200, request, env) : json({ error: 'not found' }, 404, request, env);
    }
    if (!['POST', 'PUT', 'DELETE'].includes(request.method) || (request.method === 'POST') !== (path === '/api/ov') || (request.method !== 'POST' && !key)) return json({ error: 'not found' }, 404, request, env);
    if (!allowedOrigin(request, env)) return json({ error: 'origin' }, 403, request, env);
    if (tooBig(request)) return json({ error: 'bad' }, 413, request, env);
    let b; try { b = JSON.parse((await request.text()).slice(0, MAX_BODY)); } catch { return json({ error: 'bad' }, 400, request, env); }
    if (!b || typeof b !== 'object') return json({ error: 'bad' }, 400, request, env);
    if (request.method === 'DELETE') {
      const v = await KV.get(key); let it = null; try { it = v ? JSON.parse(v) : null; } catch {}
      if (!it) return json({ ok: true }, 200, request, env);
      if (typeof b.key !== 'string' || (await sha('ov:' + b.key)) !== it.h) return json({ error: 'key' }, 403, request, env);
      await KV.delete(key); return json({ ok: true }, 200, request, env);
    }
    const u = ovTarget(b.u); if (!u) return json({ error: 'bad' }, 400, request, env);
    // límites (los lleva el Durable Object): crear o guardar, uno cada 2 segundos y 60 al día por conexión; 600 al día en total
    if (env.STATS) {
      const r = await statsStub(env).fetch('https://stats/ov', { method: 'POST', body: JSON.stringify({ ip: ipKey(request.headers.get('cf-connecting-ip') || '') }) }).catch(() => null);
      const v = r ? await r.json().catch(() => null) : null;
      if (!v || !v.ok) return json({ error: v && v.error === 'full' ? 'full' : 'wait' }, 429, request, env);
    }
    if (request.method === 'PUT') {
      const v = await KV.get(key); let it = null; try { it = v ? JSON.parse(v) : null; } catch {}
      if (!it) return json({ error: 'not found' }, 404, request, env);
      if (typeof b.key !== 'string' || (await sha('ov:' + b.key)) !== it.h) return json({ error: 'key' }, 403, request, env);
      await KV.put(key, JSON.stringify({ ...it, u, m: Date.now() }), { expirationTtl: OV_TTL });
      return json({ ok: true }, 200, request, env);
    }
    // nuevo: clave corta para la dirección y clave larga para poder cambiarlo
    let id = ''; for (let i = 0; i < 4 && !id; i++) { const c = rnd(8, 'abcdefghjkmnpqrstuvwxyz23456789'); if (!(await KV.get('ov:' + c))) id = c; }
    if (!id) return json({ error: 'unavailable' }, 503, request, env);
    const edit = rnd(32, 'abcdefghijklmnopqrstuvwxyz0123456789');
    await KV.put('ov:' + id, JSON.stringify({ u, h: await sha('ov:' + edit), t: Date.now() }), { expirationTtl: OV_TTL });
    return json({ id, key: edit }, 200, request, env);
  } catch { return json({ error: 'unavailable' }, 503, request, env); }
}

// La página del overlay (overlay.html) en /overlay/<id>: sin caché larga (OBS la recarga al cambiar de escena) y fuera de los buscadores
async function overlayPage(request, env) {
  let r = await env.ASSETS.fetch(new Request(new URL('/overlay', request.url)));
  if (!r.ok) r = await env.ASSETS.fetch(new Request(new URL('/overlay.html', request.url)));
  if (!r.ok) return new Response('Not found', { status: 404 });
  const h = new Headers(r.headers);
  h.set('content-type', 'text/html; charset=utf-8'); h.set('cache-control', 'no-cache'); h.set('x-robots-tag', 'noindex');
  return new Response(request.method === 'HEAD' ? null : r.body, { status: 200, headers: h });
}

// ---------- comando de Twitch (/api/rating) ----------
// Una línea de texto para los bots del chat (Nightbot, StreamElements, Fossabot...). El streamer pone su nombre en
// «player» y, si alguien escribe otro nombre detrás del comando, va en «q». Ejemplo para Nightbot:
//   !addcom !rating $(urlfetch https://slapscore.app/api/rating?player=mansow&q=$(querystring))
const RATING_HELP = 'SlapScore: add ?player=<your name> to the link · slapscore.app';
async function rating(request, env, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
  const u = new URL(request.url);
  const q = String(u.searchParams.get('q') || '').trim() || String(u.searchParams.get('player') || u.searchParams.get('p') || '').trim();
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(`${SITE}/api/rating?q=${encodeURIComponent(q.toLowerCase().slice(0, 60))}`);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  let text = RATING_HELP;
  if (q) {
    try {
      const pid = /^\d{1,12}$/.test(q) && (await profile(env, q)) ? q : ((await findPlayers(env, q, 1))[0] || {}).id;
      const P = pid ? await profile(env, pid) : null;
      text = P ? ratingText(summary(P)) : `No SlapScore player found for "${q.slice(0, 40).replace(/[\u0000-\u001F]/g, '')}" · slapscore.app`;
    } catch (e) { console.log('rating: ' + (e && e.message)); text = 'SlapScore is busy, try again in a minute · slapscore.app'; }
  }
  const res = new Response(request.method === 'HEAD' ? null : text, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*', 'x-robots-tag': 'noindex' } });
  if (cache && q) { const put = cache.put(key, res.clone()).catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(put); }
  return res;
}

// ---------- buscadores: robots.txt y sitemap.xml ----------
// Los robots que copian webs para entrenar IA o para herramientas de SEO no aportan visitas y cada página que piden gasta
// cupo de Cloudflare: fuera. Google, Bing y los buscadores (también los de IA) siguen entrando.
const NO_BOTS = ['Reflectionbot', 'ExaSearchBot', 'ExaBot', 'GPTBot', 'ClaudeBot', 'CCBot', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'Google-Extended', 'meta-externalagent', 'Diffbot', 'ImagesiftBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'DataForSeoBot', 'BLEXBot', 'PetalBot'];
// Comparar jugadores: combinaciones casi infinitas en 7 idiomas (el 28 dic 2026 un robot de IA se comía el cupo con ellas)
const NO_CMP = ['compare', 'comparar', 'comparer', 'vergleich', 'karsilastir', 'porownaj'].map((x) => `Disallow: /${x}/\n`).join('');
const ROBOTS = `${NO_BOTS.map((x) => `User-agent: ${x}\n`).join('')}Disallow: /\n\nUser-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /overlay/\nDisallow: /admin\n${NO_CMP}\nSitemap: ${SITE}/sitemap.xml\n`;
// Secciones de la web y los jugadores con al menos 50 partidos en SlapScore (cada página que visita un buscador gasta cupo) (cada página enlaza sus otros idiomas)
const SITEMAP_PAGES = ['', 'jugadores', 'rankings', 'records', 'racha', 'premios', 'juegos', 'resumen', 'tienda', 'eurocups', 'eusl', 'notas', 'novedades'];
async function sitemap(request, env, ctx) {
  const cache = typeof caches !== 'undefined' ? caches.default : null, key = new Request(`${SITE}/sitemap.xml`);
  if (cache) { const hit = await cache.match(key); if (hit) return hit; }
  const loc = (p) => `<url><loc>${SITE}${p}</loc></url>`;
  const urls = SITEMAP_PAGES.map((k) => loc(k ? pathFor(k, 'en') : '/'));
  try {
    const list = await gzJSON(env, '/data/search.json.gz');
    if (Array.isArray(list)) for (const x of list.filter((x) => Array.isArray(x) && /^\d{1,12}$/.test(String(x[0])) && (x[4] || 0) >= 50).sort((a, b) => (b[4] || 0) - (a[4] || 0)).slice(0, 40000)) urls.push(loc(`/player/${x[0]}`));
  } catch (e) { console.log('sitemap: ' + (e && e.message)); }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`;
  const res = new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
  if (cache) { const put = cache.put(key, res.clone()).catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(put); }
  return res;
}

export default {
  async fetch(request, env, ctx) {
    let path = '';
    try { path = decodeURIComponent(new URL(request.url).pathname).replace(/\/+$/, ''); } catch { return new Response('Bad request', { status: 400 }); }
    if (path === '/api/v') return visit(request, env, ctx);
    if (path === '/api/stats') return stats(request, env);
    if (path === '/api/feedback' || path.startsWith('/api/feedback/')) return feedback(request, env, path);
    if (path === '/api/alerts' || path === '/api/alerts/test') return alerts(request, env, path);
    if (path === '/api/kofi' || path.startsWith('/api/kofi/')) return kofi(request, env, path);
    if (path.startsWith('/api/push/')) return push(request, env, path);
    if (path === '/api/rating') return rating(request, env, ctx);
    if (path === '/api/discord') return discordBot(request, env);
    if (path === '/embed/eurocups' || path.startsWith('/embed/eurocups/')) return embed(request, env, path);
    if (path === '/robots.txt') return new Response(ROBOTS, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
    if (path === '/sitemap.xml') return sitemap(request, env, ctx);
    // Overlay para OBS (/overlay/<id>): una página aparte, ligera, sin la web alrededor (overlay.html)
    if ((request.method === 'GET' || request.method === 'HEAD') && OV_PAGE.test(path)) return overlayPage(request, env);
    if (path === '/api/ov' || path.startsWith('/api/ov/')) return ovLinks(request, env, path);
    // Páginas de la web (/players, /jugador/123, /match/..., en cualquier idioma): index.html con el título, la descripción
    // y la imagen de esa página (vista previa de los enlaces). Lo que parece un archivo y no existe: 404 normal.
    if ((request.method === 'GET' || request.method === 'HEAD') && !path.startsWith('/api/') && !/\.[a-z0-9]{1,8}$/i.test(path)) return preview(request, env, ctx, path);
    return env.ASSETS.fetch(request);
  },
  async scheduled(event, env, ctx) {
    // cada 3 minutos: avisos en el móvil; a las y 7 y a las y 37: estado de la web y del robot
    if (event && event.cron === '*/3 * * * *') { await pushTick(env).catch((e) => console.log('avisos móvil: ' + (e && e.message))); return; }
    const health = checkHealth(env).catch((e) => console.log('avisos: ' + (e && e.message)));
    if (ctx && ctx.waitUntil) ctx.waitUntil(health); else await health;
    if (!env.GH_DISPATCH_TOKEN || !env.GH_REPO) return;
    const api = `https://api.github.com/repos/${env.GH_REPO}/actions/workflows/crawl.yml`;
    const headers = {
      authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`, accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28', 'content-type': 'application/json', 'user-agent': 'slapscore-cron',
    };
    // ¿Hay alguna pasada en marcha, en cola o de hace menos de 15 minutos? Entonces la cadena funciona.
    const r = await fetch(`${api}/runs?per_page=5`, { headers });
    if (r.ok) {
      const runs = (await r.json()).workflow_runs || [];
      const alive = runs.some((x) => x.status !== 'completed' || Date.now() - Date.parse(x.updated_at) < 15 * 60_000);
      if (alive) return;
    }
    const d = await fetch(`${api}/dispatches`, { method: 'POST', headers, body: JSON.stringify({ ref: 'main', inputs: { minutes: '3', chain: '1' } }) });
    if (!d.ok) console.log(`GitHub respondió ${d.status}: ${(await d.text()).slice(0, 300)}`);
  },
};
