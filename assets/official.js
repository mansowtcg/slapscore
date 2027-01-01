// Lo que viene del API público oficial de Slapshot: Rebound (Oddshot):
//   · la página «Tienda» (/shop): la tienda del juego de hoy, la lista de deseos (con aviso en el móvil cuando vuelve
//     algo de ella), el historial de todo lo que ha salido y «Lo que llevan los pros»;
//   · en el perfil, el traje que lleva en el juego y su título;
//   · en la portada, la cola de partidas en directo y a qué hora suele haber más gente.
// Datos: data/shop.json, data/cosmetics.json.gz, data/looks.json.gz y data/queue.json (todos de crawler/official.js).
// Se carga solo cuando hace falta; app.js le pasa sus utilidades (X). Los textos van en español y se traducen con X.t().

let X;
const t = (s, o) => X.t(s, o), esc = (s) => X.esc(s);

// ---------- objetos ----------
const TYPE = {
  hat: 'Gorro', back: 'Espalda', jersey: 'Camiseta', gloves: 'Guantes', stick: 'Palo', puck: 'Disco', pants: 'Pantalones',
  goal_horn: 'Bocina de gol', hairstyle: 'Peinado', facial_hair: 'Barba', eyes_decal: 'Ojos', mouth_decal: 'Boca', face_decal: 'Cara',
  eyes_item: 'Gafas', mouth_item: 'En la boca', skin_color: 'Color de piel', hair_color: 'Color de pelo', hairstyle_color: 'Color de pelo',
  facial_hair_color: 'Color de barba', stick_tape: 'Cinta del palo', stick_base_color: 'Color del palo', stick_tape_color: 'Color de la cinta', stick_style: 'Estilo del palo',
};
const GLYPH = { hat: '🎩', back: '🎸', jersey: '👕', gloves: '🧤', stick: '🏒', puck: '🥏', pants: '🩳', goal_horn: '📯', hairstyle: '💇', facial_hair: '🧔', eyes_decal: '👀', mouth_decal: '👄', face_decal: '🙂', eyes_item: '🕶️', mouth_item: '🍒', stick_tape: '🎗️', stick_style: '🏒' };
const RARITY = { Exclusive: '#800080', Legendary: '#FECD4A', Epic: '#D976E8', Rare: '#3BCAFF', Uncommon: '#88C763', Common: '#7C93A6' };
const typeName = (ty) => (TYPE[ty] ? t(TYPE[ty]) : String(ty || '').replace(/_/g, ' '));
// color de los objetos que son un color (skin_color_F1B29B, stick_base_color_1d0f0b...)
const hexOf = (k) => { const m = /_([0-9a-f]{6})$/i.exec(String(k || '')); return m ? '#' + m[1] : null; };
// nombre de un objeto: el de la tienda si ha salido en ella; si no, su clave con mayúsculas (cowboy -> Cowboy)
function itemName(k, cat) {
  const c = cat && cat.items && cat.items[k];
  if (c && c.n) return c.n;
  const hx = hexOf(k); if (hx) return hx.toUpperCase();
  return String(k).replace(/_/g, ' ').replace(/\b\w/g, (c0) => c0.toUpperCase());
}
const rcolor = (r, rc) => RARITY[r] || rc || 'var(--line-2)';
function glyph(k, ty, size = '') {
  const hx = hexOf(k) || (ty && /color/.test(ty) && /^#[0-9a-f]{6}$/i.test(String(k)) ? k : null);
  if (hx && (!ty || /color/.test(ty))) return `<span class="sh-g sw${size}" style="--sw:${esc(hx)}" aria-hidden="true"></span>`;
  return `<span class="sh-g${size}" aria-hidden="true">${GLYPH[ty] || '✨'}</span>`;
}
const coins = (n) => `<span class="coin" aria-hidden="true"></span>${X.int(n)}`;
function price(x) {
  if (!x.d) return `<span class="sh-p">${coins(x.p)}</span>`;
  return `<span class="sh-p">${coins(Math.round((x.p * (100 - x.d)) / 100))} <s>${X.int(x.p)}</s> <i>-${x.d}%</i></span>`;
}

// ---------- lista de deseos (la guarda app.js en este navegador) ----------
const heart = (k, n) => `<button type="button" class="sh-w" data-wish="${esc(k)}" aria-pressed="${X.isWish(k)}" aria-label="${esc(t(X.isWish(k) ? 'Quitar de la lista de deseos: {n}' : 'Añadir a la lista de deseos: {n}', { n }))}" title="${esc(t('Lista de deseos'))}">${X.ICON.heart}</button>`;
function wireWish(el, after) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wish]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const k = b.getAttribute('data-wish'), on = X.toggleWish(k);
    if (on == null) return;
    $$('[data-wish]', document).filter((x) => x.getAttribute('data-wish') === k).forEach((x) => x.setAttribute('aria-pressed', String(on)));
    if (on && !X.pushOn()) X.toast(t('Añadido a tu lista de deseos. Activa los avisos para saber cuándo vuelve a la tienda.'));
    else X.toast(on ? t('Añadido a tu lista de deseos: te avisaremos cuando vuelva a la tienda') : t('Quitado de tu lista de deseos'));
    if (after) after();
  });
}
const $$ = (s, el) => [...el.querySelectorAll(s)];

// ---------- tiempos ----------
function left(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m >= 48 * 60) return t('{n} días', { n: Math.round(m / 1440) });
  return m >= 60 ? t('{h} h {m} min', { h: Math.floor(m / 60), m: m % 60 }) : t('{m} min', { m });
}
const dayMs = (d) => Date.parse(d + 'T12:00:00Z');
function lastSeen(x, cat) {
  // la vez anterior en la tienda (sin contar la de ahora)
  const c = cat && cat.items[x.k], cur = x.st ? x.st.slice(0, 10) : '';
  const prev = c ? c.seen.find((e) => e[0] < cur) : null;
  const d = prev ? prev[0] : x.ls ? x.ls.slice(0, 10) : null;
  return d ? dayMs(d) : null;
}

// ---------- quién lleva cada cosa (jugadores destacados, de la EUSL y de los rankings) ----------
function wearers(L) {
  const by = new Map();
  if (!L || !L.p) return by;
  for (const [pid, x] of Object.entries(L.p)) for (const v of Object.values(x.o || {})) {
    const k = Array.isArray(v) ? v[0] : v;
    if (!by.has(k)) by.set(k, []); by.get(k).push([pid, x.n || pid, x.rk || '']);
  }
  return by;
}

// =====================================================================
// PÁGINA DE LA TIENDA
// =====================================================================
let root, alive, D = null, tab = 'hoy', HQ = { q: '', ty: '' }, clock = 0;
export async function mount(el, ctx, isAlive) {
  X = ctx; root = el; alive = isAlive;
  root.innerHTML = `<h1 class="h1 in">${esc(t('Tienda'))}</h1><p class="lead" id="sh-lead">&nbsp;</p><div id="sh-tabs"></div><div id="sh-body">${X.skeletonList(6)}</div>`;
  let shop, cat, L;
  try { [shop, cat, L] = await Promise.all([X.loadShop(), X.loadCosmetics().catch(() => null), X.loadLooks().catch(() => null)]); }
  catch (e) { if (alive()) X.errorBox(e); return; }
  if (!alive()) return;
  D = { shop, cat: cat || { items: {} }, L, wear: wearers(L) };
  if (tab === 'pros' && !L) tab = 'hoy';
  drawTabs(); draw();
  wireWish(root, () => { if (tab === 'deseos') draw(); drawTabs(); });
  root.addEventListener('click', (e) => {
    const it = e.target.closest('[data-item]'); if (it) { e.preventDefault(); itemSheet(it.getAttribute('data-item')); }
  });
  clearInterval(clock);
  clock = setInterval(() => { if (!alive() || !document.body.contains(root)) { clearInterval(clock); return; } drawLead(); }, 30_000);
}
function drawLead() {
  const el = document.getElementById('sh-lead'); if (!el || !D) return;
  const next = Date.parse(D.shop.next);
  el.textContent = next > Date.now()
    ? t('La tienda de Slapshot: Rebound de hoy. Cambia en {x} (a las {h}).', { x: left(next - Date.now()), h: X.DF_TIME.format(new Date(next)) })
    : t('La tienda está cambiando: los objetos nuevos salen en unos minutos.');
}
function drawTabs() {
  const el = document.getElementById('sh-tabs'); if (!el) return;
  const n = X.wishList().length;
  const tabs = [['hoy', t('Hoy')], ['deseos', t('Lista de deseos') + (n ? ` (${n})` : '')], ['historial', t('Historial')], ...(D.L ? [['pros', t('Lo que llevan los pros')]] : [])];
  el.innerHTML = `<div class="toolbar" style="margin-bottom:16px"><div class="seg sh-tabs" role="group" aria-label="${esc(t('Secciones de la tienda'))}">${tabs.map(([k, l]) => `<button type="button" data-shtab="${k}" aria-pressed="${tab === k}">${esc(l)}</button>`).join('')}</div></div>`;
  el.querySelectorAll('[data-shtab]').forEach((b) => b.addEventListener('click', () => { tab = b.getAttribute('data-shtab'); drawTabs(); draw(); }));
}
function draw() {
  drawLead();
  const el = document.getElementById('sh-body'); if (!el) return;
  if (tab === 'deseos') el.innerHTML = wishView();
  else if (tab === 'historial') { el.innerHTML = histView(); wireHist(); }
  else if (tab === 'pros') el.innerHTML = prosView();
  else el.innerHTML = todayView();
}

// ---------- hoy ----------
function tile(x) {
  const ls = lastSeen(x, D.cat), w = (D.wear.get(x.k) || []).length;
  const seen = (D.cat.items[x.k] || { seen: [] }).seen.length;
  const sub = ls ? t('Última vez: {x}', { x: X.ago(ls) }) : seen <= 1 ? t('Primera vez que la vemos') : '';
  return `<div class="sh-it in" style="--rc:${esc(rcolor(x.r, x.rc))}" role="listitem">
    <a class="sh-a" href="#" data-item="${esc(x.k)}" aria-label="${esc(x.n)} · ${esc(typeName(x.t))} · ${esc(x.r)}">${glyph(x.k, x.t)}</a>
    <div class="sh-m"><span class="sh-r">${esc(x.r)}</span><a class="sh-n" href="#" data-item="${esc(x.k)}">${esc(x.n)}</a><span class="sh-t">${esc(typeName(x.t))}</span>
      ${price(x)}${sub ? `<span class="sh-ls">${esc(sub)}</span>` : ''}${w ? `<span class="sh-pro">${esc(t(w === 1 ? 'Lo lleva {n} pro' : 'Lo llevan {n} pros', { n: w }))}</span>` : ''}</div>
    ${heart(x.k, x.n)}</div>`;
}
function todayView() {
  const it = D.shop.items || [];
  const sec = (s, title, note) => {
    const l = it.filter((x) => x.s === s); if (!l.length) return '';
    const end = Math.min(...l.map((x) => Date.parse(x.et)));
    return `<section class="sh-sec"><div class="sh-h"><h2>${esc(t(title))}</h2><small>${esc(note ? t(note) + ' · ' : '')}${esc(t('hasta {d}', { d: X.DF_WDTIME.format(new Date(end)) }))}</small></div><div class="sh-grid" role="list">${l.map(tile).join('')}</div></section>`;
  };
  const mine = it.filter((x) => X.isWish(x.k));
  const hi = mine.length ? `<div class="news-banner sh-hit in" role="status"><span class="nb-ic">${X.ICON.heart}</span><p><b>${esc(t('De tu lista de deseos'))}</b> ${esc(mine.map((x) => x.n).join(', '))}</p></div>` : '';
  return hi + sec('f', 'Lo destacado', 'cada 3 días') + sec('p', 'Popular', '') + sec('d', 'Diario', '')
    + `<p class="muted sh-src">${esc(t('Datos del API oficial de Slapshot: Rebound. Los precios son en monedas del juego.'))}</p>`;
}

// ---------- lista de deseos ----------
function wishView() {
  const keys = X.wishList();
  const push = X.pushOn() ? '' : `<div class="card in sh-push"><p><b>${esc(t('Te avisamos cuando vuelva'))}</b> ${esc(t('Activa los avisos y te mandaremos uno al móvil o al ordenador el día que algo de tu lista entre en la tienda.'))}</p>${X.pushBtn('btn sm primary')}</div>`;
  if (!keys.length) return push + `<div class="card empty in"><strong>${esc(t('Tu lista de deseos está vacía'))}</strong>${esc(t('Pulsa el corazón de cualquier objeto de la tienda o del historial para añadirlo.'))}</div>`;
  const now = new Map((D.shop.items || []).map((x) => [x.k, x]));
  const rows = keys.map((k) => {
    const x = now.get(k), c = D.cat.items[k] || { seen: [] };
    const last = c.seen[0] ? dayMs(c.seen[0][0]) : null;
    const st = x ? `<span class="pill live">${esc(t('En la tienda ahora'))}</span>` : last ? `<span class="sub">${esc(t('Última vez: {x}', { x: X.ago(last) }))}</span>` : '';
    return { x, k, h: `<div class="lrow sh-row"><span class="i">${glyph(k, c.t, ' sm')}</span><span class="nm" style="flex-direction:column;align-items:flex-start;gap:2px"><a href="#" data-item="${esc(k)}" class="sh-rn" style="--rc:${esc(rcolor(c.r, c.rc))}">${esc(itemName(k, D.cat))}</a><span class="sub">${esc([typeName(c.t), c.r].filter(Boolean).join(' · '))}</span></span>${st}${heart(k, itemName(k, D.cat))}</div>` };
  }).sort((a, b) => (b.x ? 1 : 0) - (a.x ? 1 : 0));
  return push + `<div class="card in"><div class="card-h"><h3>${esc(t('Lista de deseos'))}</h3><small>${esc(t('solo en este navegador'))}</small></div><div style="padding-bottom:8px">${rows.map((r) => r.h).join('')}</div></div>`;
}

// ---------- historial ----------
const HTYPES = ['hat', 'jersey', 'stick', 'gloves', 'back', 'puck', 'goal_horn', 'hairstyle', 'skin_color'];
function histView() {
  const types = HTYPES.filter((ty) => Object.values(D.cat.items).some((c) => c.t === ty));
  return `<div class="toolbar sh-hf"><input type="search" id="sh-q" class="input grow" placeholder="${esc(t('Buscar objeto'))}" value="${esc(HQ.q)}" aria-label="${esc(t('Buscar objeto'))}">
    <select id="sh-ty" class="select" aria-label="${esc(t('Tipo'))}"><option value="">${esc(t('Todos los tipos'))}</option>${types.map((ty) => `<option value="${ty}"${HQ.ty === ty ? ' selected' : ''}>${esc(typeName(ty))}</option>`).join('')}<option value="_"${HQ.ty === '_' ? ' selected' : ''}>${esc(t('Otros'))}</option></select></div>
    <div class="card in"><div class="card-h"><h3>${esc(t('Todo lo que ha salido en la tienda'))}</h3><small id="sh-hn"></small></div><div id="sh-hl" style="padding-bottom:8px"></div></div>`;
}
function wireHist() {
  const q = document.getElementById('sh-q'), ty = document.getElementById('sh-ty');
  const go = () => { HQ.q = q.value; HQ.ty = ty.value; drawHist(); };
  q.addEventListener('input', go); ty.addEventListener('change', go);
  drawHist();
}
function drawHist() {
  const el = document.getElementById('sh-hl'); if (!el) return;
  const f = X.fold(HQ.q.trim());
  const now = new Set((D.shop.items || []).map((x) => x.k));
  const list = Object.entries(D.cat.items).filter(([k, c]) => (!f || X.fold(c.n || k).includes(f))
    && (!HQ.ty || (HQ.ty === '_' ? !HTYPES.includes(c.t) : c.t === HQ.ty)))
    .sort((a, b) => ((b[1].seen[0] || [''])[0] > (a[1].seen[0] || [''])[0] ? 1 : -1) || (a[1].rr || 9) - (b[1].rr || 9));
  document.getElementById('sh-hn').textContent = X.pl(list.length, 'objeto', 'objetos');
  el.innerHTML = list.slice(0, 300).map(([k, c]) => {
    const last = c.seen[0] ? dayMs(c.seen[0][0]) : null;
    const sub = [typeName(c.t), c.r, c.p ? X.int(c.p) : ''].filter(Boolean).join(' · ');
    const when = now.has(k) ? `<span class="pill live">${esc(t('Hoy'))}</span>` : `<span class="sub" style="text-align:right">${esc(last ? X.ago(last) : '')}<br>${esc(t(c.seen.length === 1 ? '{n} vez' : '{n} veces', { n: c.seen.length }))}</span>`;
    return `<div class="lrow sh-row"><span class="i">${glyph(k, c.t, ' sm')}</span><span class="nm" style="flex-direction:column;align-items:flex-start;gap:2px"><a href="#" data-item="${esc(k)}" class="sh-rn" style="--rc:${esc(rcolor(c.r, c.rc))}">${esc(c.n || itemName(k))}</a><span class="sub">${esc(sub)}</span></span>${when}${heart(k, c.n || k)}</div>`;
  }).join('') || `<div class="empty" style="padding:18px">${esc(t('No hay objetos con ese nombre.'))}</div>`;
}

// ---------- lo que llevan los pros ----------
const PRO_SLOTS = [['hat', 'Gorros'], ['jersey', 'Camisetas'], ['stick', 'Palos'], ['gloves', 'Guantes'], ['back', 'Espalda'], ['goal_horn', 'Bocinas de gol'], ['puck', 'Discos'], ['pants', 'Pantalones'], ['hairstyle', 'Peinados'], ['eyes_item', 'Gafas']];
function prosView() {
  const L = D.L, inShop = new Set((D.shop.items || []).map((x) => x.k));
  const card = ([slot, title]) => {
    const list = (L.pros || {})[slot]; if (!list || !list.length) return '';
    const max = list[0][1];
    return `<div class="card in"><div class="card-h"><h3>${esc(t(title))}</h3><small>${esc(t('de {n} jugadores', { n: L.n }))}</small></div><div style="padding-bottom:8px">${list.slice(0, 6).map(([k, n], i) => {
      const c = D.cat.items[k] || {};
      return `<a class="lrow sh-row" href="#" data-item="${esc(k)}"><span class="i">${i + 1}</span><span class="nm" style="flex-direction:column;align-items:flex-start;gap:4px"><span class="sh-rn" style="--rc:${esc(rcolor(c.r, c.rc))}">${esc(itemName(k, D.cat))}${inShop.has(k) ? ` <span class="pill live">${esc(t('En la tienda'))}</span>` : ''}</span><span class="sh-bar"><i style="width:${Math.round((n / max) * 100)}%"></i></span></span><span class="v">${X.int(n)}</span></a>`;
    }).join('')}</div></div>`;
  };
  const titles = (L.titles || []).length ? `<div class="card in"><div class="card-h"><h3>${esc(t('Títulos'))}</h3><small>${esc(t('los más usados'))}</small></div><div style="padding-bottom:8px">${L.titles.slice(0, 8).map(([ti, n], i) => `<div class="lrow"><span class="i">${i + 1}</span><span class="nm">${esc(ti)}</span><span class="v">${X.int(n)}</span></div>`).join('')}</div></div>` : '';
  return `<p class="lead" style="margin-top:-4px">${esc(t('Lo que llevan puesto en el juego los jugadores destacados, los de la EUSL y los de los rankings: {n} jugadores.', { n: L.n }))}</p><div class="rk-grid">${PRO_SLOTS.map(card).join('')}${titles}</div>`;
}

// ---------- ficha de un objeto ----------
function itemSheet(k) {
  const x = (D.shop.items || []).find((y) => y.k === k), c = D.cat.items[k] || { seen: [] };
  const name = x ? x.n : itemName(k, D.cat), ty = x ? x.t : c.t, r = x ? x.r : c.r;
  const who = D.wear.get(k) || [];
  const status = x ? `<span class="pill live">${esc(t('En la tienda hasta {d}', { d: X.DF_WDTIME.format(new Date(x.et)) }))}</span>`
    : c.seen[0] ? `<span class="pill">${esc(t('Última vez: {x}', { x: X.ago(dayMs(c.seen[0][0])) }))}</span>` : `<span class="pill">${esc(t('No la hemos visto en la tienda'))}</span>`;
  const SEC = { f: t('Lo destacado'), p: t('Popular'), d: t('Diario'), '': '' };
  const hist = c.seen.length ? `<h4 class="sh-sh">${esc(t('Veces en la tienda'))}</h4><div class="sh-days">${c.seen.slice(0, 20).map(([d, s]) => `<span class="pill">${esc(X.DF_DM.format(new Date(dayMs(d))))}${SEC[s] ? ' · ' + esc(SEC[s]) : ''}</span>`).join('')}</div>` : '';
  const wear = who.length ? `<h4 class="sh-sh">${esc(t('Lo llevan'))}</h4><div class="sh-who">${who.slice(0, 40).map(([pid, n, rk]) => `<a class="sup-chip" href="#j-${esc(pid)}" data-close>${X.avatar(n, pid, 'sm')}<span class="t">${esc(n)}</span>${X.rank(rk, 18)}</a>`).join('')}</div>` : '';
  const desc = (x && x.x) || c.x;
  X.openSheet(`<div class="sheet-h" style="grid-template-columns:minmax(0,1fr) auto"><div class="nm" id="sheet-title"><span>${esc(name)}</span></div><button class="ibtn" type="button" data-close aria-label="${esc(t('Cerrar'))}" style="color:var(--muted);font-size:22px">×</button></div>
    <div class="sheet-b sh-sheet" style="--rc:${esc(rcolor(r, (x || c).rc))}"><div class="sh-big">${glyph(k, ty, ' lg')}<div><span class="sh-r">${esc(r || '')}</span><div class="sh-t">${esc(typeName(ty))}</div>${x ? price(x) : c.p ? `<span class="sh-p">${coins(c.p)}</span>` : ''}</div>${heart(k, name)}</div>
    ${desc ? `<p class="sh-desc">${esc(desc)}</p>` : ''}<div class="sh-3d" hidden></div><div class="sh-st">${status}</div>${hist}${wear}</div>`, 'sh-item');
  load3d().then(async (S) => {
    const el = document.querySelector('#ovl .sh-3d'); if (!el || !S.webgl() || !await S.canDraw(ty, k) || !el.isConnected) return;
    el.hidden = false;
    const focus = ty === 'back' ? 'back' : ty === 'puck' || ty === 'stick' ? ty : /^(hat|hair|facial|eyes|mouth|face|skin)/.test(ty) ? 'head' : '';
    await S.mountSkin(el, { hat: 'none', ...(ty === 'hat' || ty === 'facial_hair' ? { hairstyle: 'none' } : {}), [ty === 'hair_color' ? 'hairstyle_color' : ty]: k }, { label: name, focus });
  }).catch(() => {});
  const ovl = document.getElementById('ovl'); if (ovl) wireWish(ovl, () => { if (tab === 'deseos') draw(); drawTabs(); });
}

// =====================================================================
// PERFIL: traje y título
// =====================================================================
const LOOK_SLOTS = ['hat', 'jersey', 'stick', 'gloves', 'pants', 'back', 'puck', 'goal_horn', 'hairstyle', 'facial_hair', 'eyes_item', 'mouth_item', 'face_decal', 'eyes_decal', 'mouth_decal', 'stick_tape', 'skin_color', 'stick_base_color', 'stick_tape_color', 'hairstyle_color'];
const bare = (v) => { const k = Array.isArray(v) ? v[0] : v; return !k || k === 'none'; };
const load3d = () => import('./skin3d.js');
function lookRows(o, cat, drawn) {
  const slots = LOOK_SLOTS.filter((s) => o[s]).concat(Object.keys(o).filter((s) => !LOOK_SLOTS.includes(s))).filter((s) => !bare(o[s]));
  return slots.map((slot) => {
    const v = o[slot], k = Array.isArray(v) ? v[0] : v, c = (cat && cat.items[k]) || {};
    const no = drawn && !drawn.has(slot) && slot !== 'goal_horn' ? ` <i title="${esc(t('Este objeto todavía no sale en el muñeco'))}">${esc(t('sin dibujar'))}</i>` : '';
    return `<div class="lk-it" style="--rc:${esc(rcolor(c.r, c.rc))}">${glyph(k, slot, ' sm')}<span><b>${esc(itemName(k, cat))}</b><small>${esc(typeName(slot))}${c.r ? ' · ' + esc(c.r) : ''}${no}</small></span></div>`;
  }).join('');
}
export function lookCard(e, cat, ctx) {
  X = ctx;
  if (!e || !e.o) return '';
  const rows = lookRows(e.o, cat);
  if (!rows && !e.a) return '';
  return `<div class="card in" id="p-look"><div class="card-h"><h3>${esc(t('Equipación'))}</h3><small>${esc(t('en el juego · {x}', { x: X.ago(e.at) }))}</small></div>
    <div class="lk-b"><div class="lk-3d" hidden><div class="lk-cv"></div><div class="lk-c"><div class="seg" role="group" aria-label="${esc(t('Equipación'))}"><button type="button" data-side="home" aria-pressed="true">${esc(t('Local'))}</button><button type="button" data-side="away" aria-pressed="false">${esc(t('Visitante'))}</button></div><button type="button" class="btn sm" data-png>${esc(t('Guardar imagen'))}</button></div></div><div class="lk-grid">${rows}</div></div>
    <p class="lk-n" hidden>${esc(t('Modelos 3D de Slapshot: Rebound, con permiso de Oddshot.'))}</p>${X.hasShop() ? `<div class="lk-f"><a href="#tienda">${esc(t('Ver la tienda de hoy'))}${X.ICON.right}</a></div>` : ''}</div>`;
}
// El muñeco en 3D: se carga cuando la tarjeta está a punto de verse. Sin WebGL se queda la lista, como antes
export function wireLook(card, e, cat, name) {
  const box = card.querySelector('.lk-3d'); if (!box) return;
  const io = new IntersectionObserver((l) => { if (!l.some((x) => x.isIntersecting)) return; io.disconnect(); start().catch(() => { box.hidden = true; card.querySelector('.lk-n').hidden = true; card.querySelector('.lk-b').classList.remove('on'); }); }, { rootMargin: '300px' });
  io.observe(card);
  async function start() {
    const S = await load3d(); if (!card.isConnected || !S.webgl()) return;
    const cv = box.querySelector('.lk-cv'), grid = card.querySelector('.lk-grid'), outfit = { home: e.o, away: e.a || e.o };
    await S.ready();   // sin modelos en el servidor, se queda la lista
    box.hidden = false; card.querySelector('.lk-n').hidden = false; card.querySelector('.lk-b').classList.add('on'); cv.classList.add('load');
    let side = 'home';
    const V = await S.mountSkin(cv, e.o, { side, label: t('Muñeco en 3D con la equipación de {n}', { n: name }) });
    cv.classList.remove('load'); if (!V) return;
    grid.innerHTML = lookRows(e.o, cat, V.drawn);
    box.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', async () => {
      side = b.getAttribute('data-side'); box.querySelectorAll('[data-side]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const s = side, d = await V.set(s, outfit[s]); if (d && s === side) grid.innerHTML = lookRows(outfit[s], cat, d);
    }));
    box.querySelector('[data-png]').addEventListener('click', async () => {
      const blob = await V.png(); if (!blob) return;
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${String(name).replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'slapshot'} - SlapScore.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  }
}

// =====================================================================
// PORTADA: la cola en directo
// =====================================================================
const REG = { 'eu-west': 'EU West', 'na-east': 'NA East', 'na-central': 'NA Central', 'na-west': 'NA West', 'oce-east': 'OCE' };
function spark(day) {
  if (!day || day.length < 2) return '';
  const W = 280, H = 44, max = Math.max(1, ...day.map((d) => d[1]));
  const pts = day.map((d, i) => [(i / (day.length - 1)) * W, H - 4 - (d[1] / max) * (H - 10)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  return `<svg class="q-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${line}L${W} ${H}L0 ${H}Z" fill="color-mix(in srgb,var(--primary) 14%,transparent)"/><path d="${line}" fill="none" stroke="var(--primary)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
export function queueCard(Q, ctx, cls = '') {
  X = ctx;
  if (!Q || Q.env !== 'api' || !Q.now || Date.now() - Q.now.t > 20 * 60_000) return '';   // sin datos de los últimos 20 min, no sale
  const n = Q.now, regs = Object.entries(n.reg || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  return `<div class="card in q-card ${cls}"><div class="card-h"><h3><span class="dot pulse" style="color:var(--win)"></span> ${esc(t('Jugando ahora'))}</h3><small>${esc(X.ago(n.t))}</small></div>
    <div class="q-now"><div><b>${X.int(n.m)}</b><span>${esc(t('en partido'))}</span></div><div><b>${X.int(n.q)}</b><span>${esc(t('buscando partida'))}</span></div></div>
    ${regs.length ? `<div class="q-reg">${regs.map(([r, v]) => `<span class="pill">${esc(REG[r] || r)} <b>${X.int(v)}</b></span>`).join('')}</div>` : ''}
    ${Q.day && Q.day.length > 1 ? `<div class="q-24">${spark(Q.day)}<small>${esc(t('últimas 24 horas'))}</small></div>` : ''}
    ${Q.days >= 2 ? `<div class="q-f"><button type="button" class="btn sm" data-queue-best>${X.ICON.cal}${esc(t('Mejor hora para jugar'))}</button></div>` : ''}</div>`;
}
// La media de cada hora de la semana, en la hora de quien mira (el Worker la da en UTC)
export function queueSheet(Q, ctx) {
  X = ctx;
  if (!Q || !Q.heat) return;
  const off = -new Date().getTimezoneOffset() / 60;   // horas (puede tener medias horas: se redondea la casilla)
  const local = Array.from({ length: 7 }, () => new Array(24).fill(null));
  for (let wd = 0; wd < 7; wd++) for (let h = 0; h < 24; h++) {
    const v = Q.heat[wd][h]; if (v == null) continue;
    let lh = h + Math.round(off), lwd = wd;
    if (lh >= 24) { lh -= 24; lwd = (wd + 1) % 7; } else if (lh < 0) { lh += 24; lwd = (wd + 6) % 7; }
    local[lwd][lh] = v;
  }
  const all = local.flat().filter((v) => v != null), max = Math.max(1, ...all);
  const order = [1, 2, 3, 4, 5, 6, 0];   // de lunes a domingo
  const WD = new Intl.DateTimeFormat(X.LOC, { weekday: 'short', timeZone: 'UTC' });
  const wdName = (wd) => WD.format(new Date(Date.UTC(2026, 0, 4 + wd))).replace('.', '');   // 4 ene 2026 fue domingo
  // las 3 mejores horas de hoy (en la hora local)
  const todayWd = new Date().getDay();
  const best = local[todayWd].map((v, h) => [h, v]).filter((x) => x[1] != null).sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]).sort((a, b) => a - b);
  const hh = (h) => X.DF_TIME.format(new Date(2026, 0, 1, h, 0));
  const cells = order.map((wd) => `<div class="hm-row"><span class="hm-d">${esc(wdName(wd))}</span>${local[wd].map((v, h) => `<i style="--a:${v == null ? 0 : (0.08 + 0.92 * (v / max)).toFixed(2)}" title="${esc(wdName(wd))} ${esc(hh(h))} · ${v == null ? '—' : X.dec(v)}"${wd === todayWd ? ' class="td"' : ''}></i>`).join('')}</div>`).join('');
  X.openSheet(`<div class="sheet-h" style="grid-template-columns:minmax(0,1fr) auto"><div class="nm" id="sheet-title"><span>${esc(t('Mejor hora para jugar'))}</span></div><button class="ibtn" type="button" data-close aria-label="${esc(t('Cerrar'))}" style="color:var(--muted);font-size:22px">×</button></div>
    <div class="sheet-b q-sheet">${best.length ? `<p>${esc(t('Hoy suele haber más gente a las {h} (tu hora).', { h: best.map(hh).join(', ') }))}</p>` : ''}
    <div class="hm" role="img" aria-label="${esc(t('Jugadores en partido o en cola, de media, por día y hora'))}">${cells}<div class="hm-row hm-x"><span class="hm-d"></span>${Array.from({ length: 24 }, (_, h) => `<b>${h % 6 === 0 ? esc(String(h).padStart(2, '0')) : ''}</b>`).join('')}</div></div>
    <p class="muted" style="font-size:12.5px">${esc(t('Media de jugadores en partido o buscando partida en los últimos {n} días, en tu hora. Datos del API oficial de Slapshot: Rebound.', { n: Math.min(Q.days, 28) }))}</p></div>`, 'q-sheet-w');
}
