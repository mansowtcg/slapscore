// Clubes de Slapshot: Rebound (API público oficial, v4.0.0):
//   · /clubs: ranking de clubes (experiencia o victorias; siempre, 30 días o 7 días) y todos los clubes, con buscador;
//   · /club/<id>: su ficha: nivel, estadísticas, miembros, rivales, cara a cara con cualquier otro club y partidos.
// Datos: data/clubs.json.gz y data/club/<id % 128>.json.gz (crawler/clubs.js). El escudo es la imagen del API, que no
// necesita clave; si no carga, salen sus siglas. app.js le pasa sus utilidades (X); los textos se traducen con X.t().

let X;
const t = (s, o) => X.t(s, o), esc = (s) => X.esc(s);
const LOGO = 'https://api.slapshot.gg/api/public/clubs/';
const col = (h, d) => (/^[0-9A-F]{6}$/i.test(h || '') ? '#' + h : d);
// letra clara u oscura según el color de fondo
const ink = (h) => { const n = parseInt(/^[0-9A-F]{6}$/i.test(h || '') ? h : '3A4358', 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150 ? '#14161E' : '#fff'; };

// escudo: c = { id, tag, v, c1 }
export function crestHTML(ctx, c, size = 24) {
  const e = ctx.esc;
  return `<span class="clb" style="--s:${size}px"><img src="${LOGO}${Number(c.id) || 0}/logo.svg?v=${Number(c.v) || 0}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-fb="next"><i hidden style="background:${col(c.c1, '#3A4358')};color:${ink(c.c1)}">${e(String(c.tag || '?').slice(0, 4))}</i></span>`;
}
const crest = (c, s) => crestHTML(X, c, s);
// etiqueta con el club de un jugador (perfil); cl = [id, siglas, nombre, versión del escudo, puesto]
export function clubPill(ctx, cl) {
  if (!cl || !(Number(cl[0]) > 0)) return '';
  return `<a class="pill clb-pill" href="#c-${Number(cl[0])}">${crestHTML(ctx, { id: cl[0], tag: cl[1], v: cl[3] }, 18)}${ctx.esc(cl[2])}${cl[1] ? ` <small>${ctx.esc(cl[1])}</small>` : ''}</a>`;
}
// nivel, antigüedad y rango máximo de cada temporada (perfil)
export function careerCard(ctx, m) {
  X = ctx;
  const ss = (m.ss || []).filter((s) => s[1] > 0).slice().reverse();
  if (!ss.length && !m.lv) return '';
  const nm = (s) => { const p = /^(pre)?season(\d*)$/i.exec(s); return p ? (p[1] ? t('Pretemporada') + (p[2] ? ' ' + p[2] : '') : t('Temporada') + ' ' + p[2]) : s; };
  const top = Math.max(0, ...ss.map((s) => s[2] || 0));
  const facts = [m.lv ? t('Nivel {n}', { n: X.int(m.lv) }) : '', m.ms ? t('en el juego desde {x}', { x: X.DF_MY.format(new Date(m.ms)) }) : ''].filter(Boolean).join(' · ');
  return `<div class="card in"><div class="card-h"><h3>${esc(t('Temporadas'))}</h3><small>${esc(facts)}</small></div>${ss.length ? `<div class="tscroll"><table class="tbl"><thead><tr><th>${esc(t('Temporada'))}</th><th>${esc(t('Clasificatorias'))}</th><th>${esc(t('MMR máximo'))}</th></tr></thead><tbody>${ss.map((s) => `<tr><td>${esc(nm(s[0]))}</td><td>${X.int(s[1])}</td><td class="${s[2] && s[2] === top ? 'best' : ''}">${s[2] != null ? X.int(s[2]) : `<span class="muted" title="${esc(t('No terminó los partidos de colocación'))}">–</span>`}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>`;
}

// ---------- datos ----------
const objOf = (r, cols) => { const o = {}; cols.forEach((k, i) => { o[k] = r[i]; }); return o; };
let D = null;   // { list, by, lb, n }
async function load() {
  const j = await X.loadClubs();
  if (D && D.src === j) return D;
  const list = j.list.map((r) => objOf(r, j.cols));
  D = { src: j, list, by: new Map(list.map((c) => [c.id, c])), lb: j.lb || {}, n: j.n, at: Date.parse(j.updated) || 0 };
  return D;
}
const REGS = ['eu-west', 'na-east', 'na-central', 'na-west', 'oce-east'];
const link = (c, size = 28) => `<a class="pc" href="#c-${c.id}">${crest(c, size)}<span class="nm">${esc(c.n)}</span>${c.tag ? `<small class="muted">${esc(c.tag)}</small>` : ''}</a>`;
const winPct = (s) => (s && s.gp ? s.w / s.gp : 0);

// =====================================================================
// RANKING Y LISTA
// =====================================================================
const F = { tab: 'rk', stat: 'x', per: 'k', reg: '', q: '', acc: false, sort: 'lv', limit: 50 };
export async function mountList(root, ctx, alive) {
  X = ctx;
  root.innerHTML = `<h1 class="h1 in">${esc(t('Clubes'))}</h1><p class="lead" id="cl-lead">${esc(t('Los clubes de Slapshot: Rebound: su nivel, sus miembros y cómo les va.'))}</p><div class="card in"><div class="card-h" style="flex-wrap:wrap"><div class="toolbar" style="width:100%" id="cl-bar"></div></div><div class="tscroll" id="cl-body">${X.skeletonList(8)}</div></div>`;
  try { await load(); } catch (e) { if (alive()) X.errorBox(e); return; }
  if (!alive()) return;
  root.querySelector('#cl-lead').textContent += ' ' + t('Ya hay {n}.', { n: X.pl(D.n, 'club', 'clubes') });
  bar(root); body(root);
}
const seg = (k, opts, cur, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${cur === v}">${esc(l)}</button>`).join('')}</div>`;
function bar(root) {
  const el = root.querySelector('#cl-bar');
  el.innerHTML = seg('tab', [['rk', t('Ranking')], ['all', t('Todos los clubes')]], F.tab, t('Vista'))
    + (F.tab === 'rk' ? seg('stat', [['x', t('Experiencia')], ['w', t('Victorias')]], F.stat, t('Ordenar por')) + seg('per', [['a', t('Siempre')], ['m', t('30 días')], ['k', t('7 días')]], F.per, t('Periodo'))
      : `<input class="input grow" id="cl-q" type="search" placeholder="${esc(t('Buscar club por nombre o siglas'))}" aria-label="${esc(t('Buscar club por nombre o siglas'))}" autocomplete="off" value="${esc(F.q)}">`)
    + `<select class="select" id="cl-reg" aria-label="${esc(t('Región'))}"><option value="">${esc(t('Todas las regiones'))}</option>${REGS.map((r) => `<option value="${r}" ${F.reg === r ? 'selected' : ''}>${esc(X.regionLabel(r))}</option>`).join('')}</select>`
    + (F.tab === 'all' ? `<button type="button" class="chip" id="cl-acc" aria-pressed="${F.acc}">${esc(t('Aceptan miembros'))}</button>` : '');
  el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { F[b.dataset.k] = b.dataset.v; F.limit = 50; bar(root); body(root); }));
  el.querySelector('#cl-reg').addEventListener('change', (e) => { F.reg = e.target.value; F.limit = 50; body(root); });
  const q = el.querySelector('#cl-q'); let tq; if (q) q.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { F.q = q.value; F.limit = 50; body(root); }, 120); });
  const a = el.querySelector('#cl-acc'); if (a) a.addEventListener('click', () => { F.acc = !F.acc; a.setAttribute('aria-pressed', String(F.acc)); body(root); });
}
const COLS = [['lv', 'Nivel'], ['mb', 'Miembros'], ['ws', 'Racha'], ['bs', 'Mejor racha'], ['xp', 'Experiencia']];
function body(root) {
  const el = root.querySelector('#cl-body'); if (!el) return;
  const okR = (c) => c && (!F.reg || c.r === F.reg);
  const none = `<div class="empty"><strong>${esc(t('Ningún club con estos filtros.'))}</strong></div>`;
  if (F.tab === 'rk') {
    const rows = (D.lb[F.stat + F.per] || []).map(([id, v], i) => ({ c: D.by.get(id), v, i: i + 1 })).filter((r) => okR(r.c));
    el.innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>${esc(t('Club'))}</th><th>${esc(F.stat === 'w' ? t('Victorias') : t('Experiencia'))}</th><th>${esc(t('Nivel'))}</th><th>${esc(t('Miembros'))}</th><th>${esc(t('Racha'))}</th></tr></thead><tbody>${rows.map((r) => `<tr><td><span class="clb-pos">${r.i}</span>${link(r.c)}</td><td><b>${X.int(r.v)}</b></td><td>${X.int(r.c.lv)}</td><td>${r.c.mb}/${r.c.mx}</td><td>${r.c.ws || '–'}</td></tr>`).join('')}</tbody></table>` : none;
    return;
  }
  const q = X.fold(F.q.trim());
  const rows = D.list.filter((c) => okR(c) && (!F.acc || (c.acc && c.mb < c.mx)) && (!q || X.fold(c.n).includes(q) || X.fold(c.tag).includes(q))).sort((a, b) => b[F.sort] - a[F.sort] || b.xp - a.xp);
  el.innerHTML = rows.length ? `<table class="tbl"><thead><tr><th>${esc(t('Club'))}</th>${COLS.map(([k, l]) => `<th><button type="button" data-sort="${k}" class="${F.sort === k ? 'on' : ''}">${esc(t(l))}${F.sort === k ? ' ↓' : ''}</button></th>`).join('')}<th>${esc(t('Región'))}</th></tr></thead><tbody>${rows.slice(0, F.limit).map((c) => `<tr><td>${link(c)}</td><td>${X.int(c.lv)}</td><td>${c.mb}/${c.mx}</td><td>${c.ws || '–'}</td><td>${c.bs || '–'}</td><td>${X.int(c.xp)}</td><td>${c.r ? esc(X.regionLabel(c.r)) : '–'}</td></tr>`).join('')}</tbody></table>${rows.length > F.limit ? `<div class="more"><button class="btn" type="button" data-more>${esc(t('Ver más ({n})', { n: X.int(rows.length - F.limit) }))}</button></div>` : ''}` : none;
  el.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => { F.sort = b.dataset.sort; body(root); }));
  const m = el.querySelector('[data-more]'); if (m) m.addEventListener('click', () => { F.limit += 50; body(root); });
}

// =====================================================================
// FICHA DE UN CLUB
// =====================================================================
const V = { per: 's', n: 15 };
export async function mountClub(root, id, ctx, alive) {
  X = ctx; id = Number(id); V.n = 15;
  root.innerHTML = X.skeletonList(8);
  let c, d, ranks;
  try { [, d, ranks] = await Promise.all([load(), X.loadClub(id), X.loadSearch().catch(() => [])]); c = D.by.get(id); }
  catch (e) { if (alive()) X.errorBox(e); return; }
  if (!alive()) return;
  if (!c) { X.notFound(t('No encuentro este club.'), `<p><a href="#clubes">${esc(t('Ver todos los clubes'))}</a></p>`); return; }
  document.title = `${c.n}${c.tag ? ` [${c.tag}]` : ''} · SlapScore`;
  const info = new Map((d ? d.mb : []).filter((m) => m[0]).map((m) => [m[0], null]));
  for (const r of ranks) if (info.has(String(r[0]))) info.set(String(r[0]), { rk: r[2], mmr: r[3] });
  const mm = [...info.values()].filter((x) => x && x.mmr != null).map((x) => x.mmr), avg = mm.length ? Math.round(mm.reduce((a, b) => a + b, 0) / mm.length) : null;
  const pos = (k) => { const i = (D.lb[k] || []).findIndex((e) => e[0] === id); return i < 0 ? '' : '#' + (i + 1); };
  const prog = d && d.x1 > d.x0 ? Math.max(0, Math.min(1, (c.xp - d.x0) / (d.x1 - d.x0))) : null;
  root.innerHTML = `<nav class="crumbs in"><a href="#clubes">${esc(t('Clubes'))}</a>${X.ICON.right}<span>${esc(c.n)}</span></nav>
    <section class="card in clb-hero" style="--c1:${col(c.c1, 'var(--primary)')};--c2:${col(c.c2, 'var(--line-2)')}">
      <div class="ph">${crest(c, 84)}<div style="min-width:0"><h1>${esc(c.n)} ${c.tag ? `<span class="pill">${esc(c.tag)}</span>` : ''}</h1>
        ${d && d.mo ? `<p class="clb-mo">«${esc(d.mo)}»</p>` : ''}
        <div class="meta">${c.r ? `<span>${esc(X.regionLabel(c.r))}</span>` : ''}<span>${esc(t('{n} de {m} miembros', { n: c.mb, m: c.mx }))}</span>${d && d.cr ? `<span>${esc(t('creado el {x}', { x: X.DF_DMY.format(new Date(d.cr)) }))}</span>` : ''}${c.acc && c.mb < c.mx ? `<span class="clb-acc">${esc(t('Acepta miembros'))}</span>` : ''}</div></div>
        <div class="ph-side clb-lv"><b>${X.int(c.lv)}</b><span>${esc(t('Nivel'))}</span>${prog != null ? `<i title="${esc(t('Le faltan {n} de experiencia para el nivel {l}', { n: X.int(d.x1 - c.xp), l: c.lv + 1 }))}"><u style="width:${Math.round(prog * 100)}%"></u></i>` : ''}</div></div>
      <div class="strip" id="cl-strip"></div>
    </section><div style="height:16px"></div>
    <div class="layout half"><div class="col">
      <div class="card in"><div class="card-h"><h3>${esc(t('Miembros'))}</h3><small>${avg != null ? esc(t('MMR medio {n}', { n: X.int(avg) })) : ''}</small></div><div class="tscroll">${d ? members(d.mb, info) : wait()}</div></div>
      <div class="card in"><div class="card-h"><h3>${esc(t('Estadísticas'))}</h3>${d ? seg('per', [['s', t('Esta temporada')], ['a', t('Siempre')]], V.per, t('Periodo')) : ''}</div><div id="cl-st">${d ? '' : wait()}</div></div>
    </div><div class="col">
      <div class="card in"><div class="card-h"><h3>${esc(t('Cara a cara'))}</h3><small>${esc(t('elige otro club'))}</small></div><div class="card-b"><input class="input" style="width:100%" id="cl-vsq" type="search" autocomplete="off" placeholder="${esc(t('Buscar club por nombre o siglas'))}" aria-label="${esc(t('Buscar club por nombre o siglas'))}"><div id="cl-vsl"></div><div id="cl-vs"></div></div></div>
      ${d && d.ri.length ? `<div class="card in"><div class="card-h"><h3>${esc(t('Rivales'))}</h3><small>${esc(t('contra los que más ha jugado'))}</small></div><div class="clb-ri">${d.ri.map((r) => rival(r)).join('')}</div></div>` : ''}
      <div class="card in"><div class="card-h"><h3>${esc(t('Partidos'))}</h3><small>${d && d.nm ? esc(X.pl(d.nm, 'partido', 'partidos')) : ''}</small></div><div id="cl-m">${d ? '' : wait()}</div></div>
    </div></div>`;
  const strip = [[c.ws || '–', t('Racha de victorias')], [c.bs || '–', t('Mejor racha')], [pos('xa') || '–', t('En experiencia')], [pos('wm') || '–', t('Victorias, 30 días')], ...(d ? [[X.int(d.st.a.w), t('Victorias')], [X.pct(winPct(d.st.a)), t('% de victorias')]] : [])];
  root.querySelector('#cl-strip').innerHTML = strip.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
  if (!d) return;
  const st = () => { root.querySelector('#cl-st').innerHTML = statTable(d.st[V.per]); };
  root.querySelectorAll('[data-k="per"]').forEach((b) => b.addEventListener('click', () => { V.per = b.dataset.v; root.querySelectorAll('[data-k="per"]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); st(); }));
  st(); games(root, d); versus(root, c, d, alive);
}
const wait = () => `<div class="empty">${esc(t('Todavía no hemos cargado la ficha de este club. Vuelve en un rato.'))}</div>`;
function members(mb, info) {
  const rows = mb.slice().sort((a, b) => b[2] - a[2] || b[5] - a[5]);
  return `<table class="tbl clb-mb"><thead><tr><th>${esc(t('Jugador'))}</th><th>${esc(t('Rango'))}</th><th title="${esc(t('Partidos con el club'))}">${esc(t('PJ'))}</th><th title="${esc(t('Experiencia aportada al club'))}">${esc(t('Exp.'))}</th></tr></thead><tbody>${rows.map((m) => {
    const i = info.get(m[0]), role = m[2] === 2 ? t('Dueño') : m[2] === 1 ? t('Capitán') : '';
    const who = `${X.avatar(m[1], m[0], 'sm')}<span class="nm">${esc(m[1])}</span>${role ? `<span class="pill clb-role">${esc(role)}</span>` : ''}`;
    return `<tr><td>${m[0] && i ? `<a class="pc" href="#j-${esc(m[0])}">${who}</a>` : `<span class="pc">${who}</span>`}</td><td><span class="pc" style="justify-content:flex-end">${i && i.rk ? `${i.mmr != null ? X.int(i.mmr) : ''} ${X.rank(i.rk, 20)}` : '<span class="muted">–</span>'}</span></td><td>${X.int(m[4])}</td><td>${X.int(m[5])}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function statTable(s) {
  if (!s || !s.gp) return `<div class="empty">${esc(t('Aún no ha jugado esta temporada.'))}</div>`;
  const per = (v) => X.dec(v / s.gp, 2);
  const rows = [['Partidos', X.int(s.gp), ''], [s.t ? 'V-D-E' : 'V-D', `${X.int(s.w)}-${X.int(s.l)}${s.t ? '-' + X.int(s.t) : ''}`, X.pct(winPct(s))], ['Goles', X.int(s.g), per(s.g)], ['Asistencias', X.int(s.a), per(s.a)], ['Tiros', X.int(s.sh), per(s.sh)], ['Paradas', X.int(s.sv), per(s.sv)], ['Porterías a cero', X.int(s.so), '']];
  return `<table class="tbl"><thead><tr><th></th><th>${esc(t('Total'))}</th><th>${esc(t('Por partido'))}</th></tr></thead><tbody>${rows.map(([l, a, b]) => `<tr><td>${esc(t(l))}</td><td><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join('')}</tbody></table>`;
}
const wl = (w, l, tot) => { const e = Math.max(0, tot - w - l), p = (x) => (tot ? (x / tot) * 100 : 0); return `<span class="clb-bar" aria-hidden="true"><i class="W" style="width:${p(w)}%"></i><i class="D" style="width:${p(e)}%"></i><i class="L" style="width:${p(l)}%"></i></span>`; };
function rival(r) {
  const [o, n, w, l] = r, c = D.by.get(o[0]) || { id: o[0], tag: o[1], n: o[2], v: o[3] }, e = Math.max(0, n - w - l);
  return `<a class="clb-rv" href="#c-${o[0]}">${crest(c, 28)}<span class="t"><b>${esc(c.n)}</b>${wl(w, l, n)}</span><span class="v"><b>${w}-${l}${e ? '-' + e : ''}</b><small>${esc(X.pl(n, 'partido', 'partidos'))}</small></span></a>`;
}
function games(root, d) {
  const el = root.querySelector('#cl-m'); if (!el) return;
  if (!d.m.length) { el.innerHTML = `<div class="empty">${esc(t('Todavía no hay partidos.'))}</div>`; return; }
  el.innerHTML = d.m.slice(0, V.n).map((g) => {
    const [gid, ts, , res, gf, ga, o, , here] = g, c = o ? D.by.get(o[0]) || { id: o[0], tag: o[1], n: o[2], v: o[3] } : null;
    const inner = `<span class="res ${res}">${X.resLetter(res)}</span><span class="sc">${gf}-${ga}</span><span class="t">${c ? `${crest(c, 20)}<b>${esc(c.n)}</b>` : `<span class="muted">${esc(t('Rivales sin club'))}</span>`}</span><small>${esc(X.ago(ts))}</small>`;
    return here ? `<a class="clb-g" href="${X.matchHref(X.keyAt(here === 2 ? ts - 900_000 : ts), gid)}">${inner}${X.ICON.right}</a>` : `<div class="clb-g">${inner}</div>`;
  }).join('') + (d.m.length > V.n ? `<div class="more"><button class="btn" type="button" data-more>${esc(t('Ver más ({n})', { n: d.m.length - V.n }))}</button></div>` : '');
  const b = el.querySelector('[data-more]'); if (b) b.addEventListener('click', () => { V.n += 25; games(root, d); });
}
// cara a cara: si es uno de sus cinco rivales habituales, el balance exacto del juego; si no, el de los partidos guardados
function versus(root, c, d, alive) {
  const q = root.querySelector('#cl-vsq'), l = root.querySelector('#cl-vsl'), out = root.querySelector('#cl-vs'); let tq;
  const show = async (o) => {
    l.innerHTML = ''; q.value = ''; out.innerHTML = X.skeletonList(1);
    const e = await X.loadClub(o.id).catch(() => null); if (!alive()) return;
    const r = d.ri.find((x) => x[0][0] === o.id), back = !r && e && e.ri.find((x) => x[0][0] === c.id);
    const ms = d.m.filter((g) => g[6] && g[6][0] === o.id);
    let w, k, n, exact = true;
    if (r) [, n, w, k] = r; else if (back) { n = back[1]; w = back[3]; k = back[2]; } else { exact = false; n = ms.length; w = ms.filter((g) => g[3] === 'W').length; k = ms.filter((g) => g[3] === 'L').length; }
    const tie = Math.max(0, n - w - k), A = d.st.a, B = e && e.st.a;
    const row = (lb, a, b, f) => `<tr><td class="${a > b ? 'best' : ''}">${f(a)}</td><th scope="row">${esc(t(lb))}</th><td class="${b > a ? 'best' : ''}">${f(b)}</td></tr>`;
    out.innerHTML = `<div class="clb-vs"><span>${crest(c, 48)}<b>${esc(c.n)}</b></span><span class="n">${n ? `<b>${w} - ${k}</b><small>${esc(X.pl(n, 'partido', 'partidos'))}${tie ? ' · ' + esc(X.pl(tie, 'empate', 'empates')) : ''}</small>` : `<small>${esc(t('No se han enfrentado'))}</small>`}</span><a href="#c-${o.id}">${crest(o, 48)}<b>${esc(o.n)}</b></a></div>
      ${n && !exact ? `<p class="muted clb-note">${esc(t('Contando los últimos partidos guardados de {c}.', { c: c.n }))}</p>` : ''}
      <table class="tbl clb-cmp"><tbody>${row('Nivel', c.lv, o.lv, X.int)}${B ? row('% de victorias', winPct(A), winPct(B), X.pct) + row('Goles por partido', A.gp ? A.g / A.gp : 0, B.gp ? B.g / B.gp : 0, (x) => X.dec(x, 2)) + row('Victorias', A.w, B.w, X.int) : ''}${row('Mejor racha', c.bs, o.bs, X.int)}</tbody></table>`;
  };
  q.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => {
    const s = X.fold(q.value.trim()); if (!s) { l.innerHTML = ''; return; }
    const hit = D.list.filter((x) => x.id !== c.id && (X.fold(x.n).includes(s) || X.fold(x.tag).includes(s))).slice(0, 6);
    l.innerHTML = hit.length ? hit.map((x) => `<button type="button" class="clb-opt" data-id="${x.id}">${crest(x, 22)}<span>${esc(x.n)}</span><small class="muted">${esc(x.tag)}</small></button>`).join('') : `<p class="muted clb-note">${esc(t('Ningún club con estos filtros.'))}</p>`;
    l.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => show(D.by.get(Number(b.dataset.id)))));
  }, 120); });
}
