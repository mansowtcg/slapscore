// Minijuegos (página /games): «Adivina la nota», «Más o menos» y la «Porra del equipo de la semana».
// Los dos primeros salen de data/games.json (crawler/games.js): iguales para todos y fijos todo el día (hora de Madrid).
// La porra usa awards.json y la tabla de los últimos 7 días. Lo jugado se guarda solo en este navegador (localStorage):
// no hay cuentas ni clasificación común. Se carga solo al entrar en la página; app.js le pasa sus utilidades (X).
// Los textos van en español y se traducen con X.t().

const KEY = { nota: 'slapscore-g-nota', hl: 'slapscore-g-hl', porra: 'slapscore-g-porra', tab: 'slapscore-g-tab' };
const TABS = [['nota', 'Adivina la nota'], ['hl', 'Más o menos'], ['porra', 'Porra semanal']];
const LINK = 'slapscore.app/games';
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

let X, root, alive, G = null, tab = 'nota';
const t = (s, o) => X.t(s, o), esc = (s) => X.esc(s);
const $ = (s) => root.querySelector(s);

// Qué está jugado (las marcas de las pestañas)
function status(day, porraW) {
  const n = read(KEY.nota, {}), h = read(KEY.hl, {}), p = read(KEY.porra, {});
  return { nota: !!G && n.day === day && (n.g || []).length >= G.nota.length, hl: h.day === day && !!h.done, porra: !!(p.w && p.w[porraW] && p.w[porraW].length === 3) };
}

export async function mount(el, ctx, isLive) {
  X = ctx; root = el; alive = isLive;
  tab = (read(KEY.tab, {}).k) || 'nota'; if (!TABS.some(([k]) => k === tab)) tab = 'nota';
  root.innerHTML = `<h1 class="h1 in">${esc(t('Minijuegos'))}</h1>
    <p class="lead">${esc(t('Tres juegos con datos reales de Slapshot: Rebound. «Adivina la nota» y «Más o menos» cambian cada día a las 00:00 (hora de Madrid); la porra, cada semana.'))}</p>
    <div class="toolbar gm-tabs in"><div class="seg" role="tablist" aria-label="${esc(t('Minijuegos'))}">${TABS.map(([k, l]) => `<button type="button" role="tab" data-gt="${k}" aria-selected="${tab === k}">${esc(t(l))}<span class="gm-ok" data-ok="${k}" hidden>${X.ICON.check}</span></button>`).join('')}</div></div>
    <div id="gm">${X.skeletonList(4)}</div>`;
  root.querySelectorAll('[data-gt]').forEach((b) => b.addEventListener('click', () => {
    tab = b.getAttribute('data-gt'); write(KEY.tab, { k: tab });
    root.querySelectorAll('[data-gt]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    draw();
  }));
  try { G = await X.getJSON('data/games.json'); } catch (e) { G = null; if (e.status !== 404) console.warn(e); }
  if (!alive()) return;
  draw();
}
function marks() {
  const s = status(G && G.day, porraWeek(X.today()).f);
  root.querySelectorAll('[data-ok]').forEach((x) => { x.hidden = !s[x.getAttribute('data-ok')]; });
}
function draw() {
  if (!alive()) return;
  const box = $('#gm'); if (!box) return;
  if (tab === 'porra') drawPorra(box);
  else if (!G || (tab === 'nota' ? !(G.nota || []).length : !(G.hl && G.hl.seq && G.hl.seq.length > 1))) box.innerHTML = `<div class="card empty in">${esc(t('El juego de hoy aparecerá en unos minutos.'))}</div>`;
  else if (tab === 'nota') drawNota(box);
  else drawHL(box);
  marks();
}
const dayLabel = (d) => X.DF_LONGDAY.format(X.dayDate(d));
async function share(text) {
  X.trackEvent('share');
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  X.copyText(text, $('.gm-share-txt') || root);
}
const shareBtn = (text) => `<button type="button" class="btn" data-gshare="${esc(text)}">${X.ICON.share}${esc(t('Compartir resultado'))}</button><pre class="gm-share-txt" hidden>${esc(text)}</pre>`;
function bindShare(box) { box.querySelectorAll('[data-gshare]').forEach((b) => b.addEventListener('click', () => share(b.getAttribute('data-gshare')))); }

// =====================================================================
// ADIVINA LA NOTA: 5 actuaciones reales de ayer; cuanto más cerca, más puntos (100 por ronda)
// =====================================================================
const notaPts = (g, rt) => Math.max(0, Math.round(100 - Math.abs(g - rt) * 40));
const notaEmoji = (p) => (p >= 80 ? '🟩' : p >= 50 ? '🟨' : '🟥');
let reveal = false;
function notaState() {
  let s = read(KEY.nota, {});
  if (s.day !== G.day) { s = { day: G.day, g: [] }; write(KEY.nota, s); reveal = false; }
  if (!Array.isArray(s.g)) s.g = [];
  return s;
}
function drawNota(box) {
  const R = G.nota, s = notaState(), n = R.length;
  if (s.g.length >= n && !reveal) return notaSummary(box, s);
  const i = reveal ? s.g.length - 1 : s.g.length, r = R[i];
  const res = { W: 'Victoria', L: 'Derrota', D: 'Empate' }[r.r] || '';
  const tiles = [['Goles', r.st.g], ['Asistencias', r.st.a], ['Tiros', r.st.sh], ['Paradas', r.st.sv], ['Pases', r.st.ps], ['Robos', r.st.tk], ['Bloqueos', r.st.bl], ['Pérdidas', r.st.to], ['Posesión', `${X.int(r.st.po)} s`], ['Faceoffs', `${X.int(r.st.fw)}-${X.int(r.st.fl)}`]];
  const head = `<div class="card-h"><h2>${esc(t('Adivina la nota'))}</h2><small>${esc(t('Ronda {i} de {n}', { i: i + 1, n }))}</small></div>
    <div class="gm-ctx"><span class="gm-res ${r.r}">${esc(t(res))} ${X.int(r.gf)}-${X.int(r.ga)}${r.ot ? ` · ${esc(t('prórroga'))}` : ''}</span>${r.a ? `<span>${esc(r.a)}</span>` : ''}<span class="gm-rk">${X.rank(r.rk, 22)}</span></div>
    <div class="gm-stats">${tiles.map(([l, v]) => `<div><b>${typeof v === 'number' ? X.int(v) : esc(v)}</b><span>${esc(t(l))}</span></div>`).join('')}</div>`;
  if (!reveal) {
    const v0 = 7;
    box.innerHTML = `<section class="card in gm-card">${head}
      <div class="gm-guess"><label for="gm-r">${esc(t('Tu nota'))}</label><output id="gm-o" class="rt md ${X.rcls(v0)}">${X.fmtR(v0)}</output>
        <input type="range" id="gm-r" min="3" max="10" step="0.1" value="${v0}"><div class="gm-scale"><span>3</span><span>10</span></div></div>
      <div class="card-b"><button type="button" class="btn primary" id="gm-go">${esc(t('Comprobar'))}</button></div>
      <p class="gm-foot muted">${esc(t('Partidas públicas 3 contra 3 del {d}. Cuanto más te acerques, más puntos.', { d: dayLabel(G.from) }))}</p></section>`;
    const inp = $('#gm-r'), out = $('#gm-o');
    inp.addEventListener('input', () => { const v = Number(inp.value); out.textContent = X.fmtR(v); out.className = `rt md ${X.rcls(v)}`; });
    $('#gm-go').addEventListener('click', () => {
      const st = notaState(); if (st.g.length !== i) { draw(); return; }
      st.g.push(Math.round(Number(inp.value) * 10) / 10); write(KEY.nota, st); reveal = true;
      if (st.g.length === 1) X.trackEvent('g-nota');
      draw();
    });
    return;
  }
  const g = s.g[i], p = notaPts(g, r.rt), last = i + 1 >= n;
  box.innerHTML = `<section class="card in gm-card">${head}
    <div class="gm-rev"><div><span class="muted">${esc(t('Tu nota'))}</span>${X.badge(g, 'md')}</div><div><span class="muted">${esc(t('Nota real'))}</span>${X.badge(r.rt, 'md')}</div><div class="gm-pts ${p >= 80 ? 'hi' : p >= 50 ? 'mid' : 'lo'}"><b>+${p}</b><span>${esc(t('puntos'))}</span></div></div>
    <div class="gm-who"><a class="lrow" href="#j-${esc(r.id)}">${X.avatar(r.n, r.id, 'sm')}<span class="nm"><span class="t">${esc(r.n)}</span>${X.rank(r.rk, 20)}</span></a><a class="tbtn" href="${X.matchHref(r.k, r.i)}">${esc(t('Ver el partido'))}${X.ICON.right}</a></div>
    <div class="card-b"><button type="button" class="btn primary" id="gm-next">${esc(t(last ? 'Ver resultado' : 'Siguiente ronda'))}${X.ICON.right}</button></div></section>`;
  $('#gm-next').addEventListener('click', () => { reveal = false; draw(); });
}
function notaSummary(box, s) {
  const R = G.nota, pts = R.map((r, i) => notaPts(s.g[i], r.rt)), total = pts.reduce((a, b) => a + b, 0), max = R.length * 100;
  const d = X.DF_DM.format(X.dayDate(G.day));
  const text = `SlapScore · ${t('Adivina la nota')} ${d}\n${pts.map(notaEmoji).join('')} ${total}/${max}\n${LINK}`;
  box.innerHTML = `<section class="card in gm-card"><div class="card-h"><h2>${esc(t('Adivina la nota'))}</h2><small>${esc(dayLabel(G.day))}</small></div>
    <div class="gm-score"><b>${X.int(total)}</b><span>/ ${X.int(max)} ${esc(t('puntos'))}</span><div class="gm-emo" aria-hidden="true">${pts.map(notaEmoji).join('')}</div></div>
    <div style="padding-bottom:6px">${R.map((r, i) => `<a class="lrow" href="${X.matchHref(r.k, r.i)}"><span class="i">${i + 1}</span>${X.avatar(r.n, r.id, 'sm')}<span class="nm" style="flex-direction:column;align-items:flex-start;gap:0"><span class="nr"><span class="t">${esc(r.n)}</span>${X.rank(r.rk, 20)}</span><span class="sub">${esc(t('Tu nota'))} ${X.fmtR(s.g[i])} · ${esc(t('Nota real'))} ${X.fmtR(r.rt)}</span></span><span class="gm-rp">+${pts[i]}</span></a>`).join('')}</div>
    <div class="card-b gm-acts">${shareBtn(text)}<p class="muted">${esc(t('Mañana, otras 5 actuaciones.'))}</p></div></section>`;
  bindShare(box);
}

// =====================================================================
// MÁS O MENOS: ¿el siguiente jugador tiene más o menos que el anterior? (últimos 30 días). Una partida al día; luego,
// partidas de práctica que no cuentan.
// =====================================================================
const HL = { g: ['Goles', 'int'], as: ['Asistencias', 'int'], mvp: ['Veces MVP', 'int'], rt: ['Nota media', 'rt'], gp: ['Partidos', 'int'], sv: ['Paradas', 'int'], wp: ['% de victorias', 'pct'], mmr: ['MMR', 'int'] };
let run = null;   // partida en juego: { seq, stats, i, score, practice, lock }
function hlState() {
  let s = read(KEY.hl, {});
  if (s.day !== G.day) { s = { day: G.day, i: 0, score: 0, done: false, best: s.best || 0 }; write(KEY.hl, s); run = null; }
  return s;
}
function hlRow(a) { const o = {}; G.hl.cols.forEach((k, i) => { o[k] = a[i]; }); return o; }
const hlVal = (p, k) => p[k] ?? 0;
function hlFmt(v, k) { const f = (HL[k] || [])[1]; return f === 'rt' ? X.dec(v, 2) : f === 'pct' ? X.pct(v / 100) : X.int(v); }
function hlStart(practice) {
  const s = hlState();
  if (practice) {
    const seq = [...G.hl.seq].sort(() => Math.random() - 0.5), keys = Object.keys(HL), stats = [];
    for (let i = 1; i < seq.length; i++) { let k; do { k = keys[Math.floor(Math.random() * keys.length)]; } while (k === stats[stats.length - 1]); stats.push(k); }
    run = { seq, stats, i: 0, score: 0, practice: true };
  } else run = { seq: G.hl.seq, stats: G.hl.stats, i: s.i || 0, score: s.score || 0, practice: false };
}
function drawHL(box) {
  const s = hlState();
  if (!run) { if (s.done) return hlEnd(box, s); hlStart(false); }
  const { seq, stats, i } = run;
  if (i >= seq.length - 1) return hlFinish(box, true);
  const A = hlRow(seq[i]), B = hlRow(seq[i + 1]), k = stats[i], [label] = HL[k] || ['?'];
  const card = (P, val, side) => `<div class="gm-p ${side}"><a href="#j-${esc(P.id)}" class="gm-pn">${X.avatar(P.n, P.id, 'lg')}<span class="nr"><b>${esc(P.n)}</b>${X.rank(P.rk, 22)}</span></a><div class="gm-v" ${side === 'b' ? 'id="gm-bv"' : ''}>${val}</div></div>`;
  box.innerHTML = `<section class="card in gm-card"><div class="card-h"><h2>${esc(t('Más o menos'))}</h2><small>${run.practice ? esc(t('Práctica')) + ' · ' : ''}${esc(t('Racha: {n}', { n: run.score }))}</small></div>
    <p class="gm-q"><b>${esc(t(label))}</b> · ${esc(k === 'mmr' ? t('ahora') : t('últimos 30 días'))}</p>
    <div class="gm-vs">${card(A, hlFmt(hlVal(A, k), k), 'a')}<div class="gm-x">VS</div>${card(B, '?', 'b')}</div>
    <p class="gm-q2">${esc(t('¿{b} tiene más o menos que {a}?', { a: A.n, b: B.n }))}</p>
    <div class="card-b gm-hlb"><button type="button" class="btn primary" data-hl="1">▲ ${esc(t('Más'))}</button><button type="button" class="btn primary" data-hl="-1">▼ ${esc(t('Menos'))}</button></div></section>`;
  box.querySelectorAll('[data-hl]').forEach((b) => b.addEventListener('click', () => {
    if (run.lock) return; run.lock = true;
    const va = hlVal(A, k), vb = hlVal(B, k), up = b.getAttribute('data-hl') === '1', ok = va === vb || (up ? vb > va : vb < va);
    const bv = $('#gm-bv'); if (bv) { bv.textContent = hlFmt(vb, k); bv.classList.add(ok ? 'ok' : 'ko'); }
    box.querySelectorAll('[data-hl]').forEach((x) => { x.disabled = true; });
    if (!run.practice && run.i === 0 && run.score === 0) X.trackEvent('g-hl');
    if (!ok && !run.practice) { const st = hlState(); st.done = true; st.score = run.score; st.all = false; st.best = Math.max(st.best || 0, run.score); write(KEY.hl, st); }
    setTimeout(() => {
      run.lock = false;
      if (ok) { run.score++; run.i++; if (!run.practice) { const st = hlState(); st.i = run.i; st.score = run.score; write(KEY.hl, st); } draw(); }
      else hlFinish(box, false);
    }, ok ? 900 : 1300);
  }));
}
function hlFinish(box, all) {
  if (!run.practice) { const st = hlState(); st.done = true; st.score = run.score; st.all = all; st.best = Math.max(st.best || 0, run.score); write(KEY.hl, st); }
  const r = run; run = null; marks();
  if (!r.practice) return hlEnd(box, hlState());
  box.innerHTML = `<section class="card in gm-card"><div class="card-h"><h2>${esc(t('Más o menos'))}</h2><small>${esc(t('Práctica'))}</small></div>
    <div class="gm-score"><b>${X.int(r.score)}</b><span>${esc(t('aciertos seguidos'))}</span></div>
    <div class="card-b gm-acts"><button type="button" class="btn primary" id="gm-again">${esc(t('Otra partida de práctica'))}</button></div></section>`;
  $('#gm-again').addEventListener('click', () => { hlStart(true); draw(); });
}
function hlEnd(box, s) {
  const d = X.DF_DM.format(X.dayDate(G.day));
  const text = `SlapScore · ${t('Más o menos')} ${d}\n🔥 ${t('Racha: {n}', { n: s.score })}\n${LINK}`;
  box.innerHTML = `<section class="card in gm-card"><div class="card-h"><h2>${esc(t('Más o menos'))}</h2><small>${esc(dayLabel(G.day))}</small></div>
    <div class="gm-score"><b>${X.int(s.score)}</b><span>${esc(t(s.all ? '¡Has completado la cadena entera!' : 'aciertos seguidos'))}</span>${s.best ? `<small class="muted">${esc(t('Tu mejor racha: {n}', { n: s.best }))}</small>` : ''}</div>
    <div class="card-b gm-acts">${shareBtn(text)}<button type="button" class="btn" id="gm-again">${esc(t('Jugar de práctica (no cuenta)'))}</button><p class="muted">${esc(t('Mañana, otra cadena de jugadores.'))}</p></div></section>`;
  bindShare(box);
  $('#gm-again').addEventListener('click', () => { hlStart(true); draw(); });
}

// =====================================================================
// PORRA SEMANAL: 3 jugadores para el equipo de la semana (lunes a domingo, hora de Madrid). Se elige hasta el lunes a
// las 23:59 de la semana en juego; del martes al domingo se elige la de la semana siguiente. 1 punto por acierto.
// =====================================================================
const noon = (d) => new Date(d + 'T12:00:00Z');
const addDays = (d, n) => { const x = noon(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const mondayOf = (d) => addDays(d, -((noon(d).getUTCDay() + 6) % 7));
// la semana que se puede elegir ahora: la de hoy si es lunes; si no, la siguiente
export function porraWeek(today) {
  const m = mondayOf(today), f = today === m ? m : addDays(m, 7);
  return { f, t: addDays(f, 6), cur: m };
}
const P_MIN = 10, P_LIST = 60;
let pq = '', PD = null;
async function drawPorra(box) {
  if (!PD) {
    box.innerHTML = X.skeletonList(5);
    try { const [A, rows] = await Promise.all([X.loadAwards().catch(() => null), X.loadTable('k')]); PD = { A, rows }; } catch (e) { if (alive()) X.errorBox(e); return; }
    if (!alive() || tab !== 'porra') return;
  }
  const { A, rows } = PD;
  const W = porraWeek(X.today()), S = read(KEY.porra, {}); if (!S.w || typeof S.w !== 'object') S.w = {};
  const mine = (S.w[W.f] || []).filter((x) => Array.isArray(x) && x[0]);
  const hidden = new Set(((X.S.settings && X.S.settings.hiddenPlayers) || []).map(String));
  const cands = rows.filter((r) => r.a.gp >= P_MIN && !hidden.has(String(r.id))).map((r) => ({ id: String(r.id), n: r.n, rk: r.rk, gp: r.a.gp, rt: r.a.rs / r.a.gp }))
    .sort((a, b) => b.rt - a.rt).slice(0, P_LIST);
  const minW = (A && A.minW) || 20, rng = (f, to) => X.awRange(f, to);
  const has = (id) => mine.some((x) => x[0] === id);
  // tu porra de la semana que se puede elegir
  const slots = [0, 1, 2].map((i) => { const x = mine[i]; return x ? `<div class="gm-slot on">${X.avatar(x[1], x[0], 'sm')}<span class="t">${esc(x[1])}</span>${X.rank(x[2], 18)}<button type="button" class="nb-x" data-pdel="${esc(x[0])}" aria-label="${esc(t('Quitar'))}">✕</button></div>` : `<div class="gm-slot">${esc(t('Elige un jugador'))}</div>`; }).join('');
  const pick = `<section class="card in gm-card"><div class="card-h"><h2>${esc(t('Tu porra'))}</h2><small>${esc(rng(W.f, W.t))}</small></div>
    <p class="gm-foot muted" style="margin-top:0">${esc(t('Elige 3 jugadores para el equipo de la semana: los 3 con mejor nota media en partidas públicas, con un mínimo de {n} partidos. 1 punto por acierto.', { n: minW }))} ${esc(t('Se cierra el {d} a las 23:59 (hora de Madrid).', { d: X.DF_LONGDAY.format(X.dayDate(W.f)) }))}</p>
    <div class="gm-slots">${slots}</div>
    <div class="card-b"><input type="search" class="input" id="gm-pq" aria-label="${esc(t('Filtrar por jugador'))}" placeholder="${esc(t('Filtrar por jugador'))}" value="${esc(pq)}" autocomplete="off"></div>
    <div class="gm-cands" id="gm-cands"></div>
    <p class="gm-foot muted">${esc(t('Candidatos: los mejores de los últimos 7 días (mínimo {n} partidos).', { n: P_MIN }))}</p></section>`;
  // la de esta semana, ya cerrada: cómo va
  let live = '';
  const curMine = W.cur !== W.f ? (S.w[W.cur] || []) : [];
  if (curMine.length && A && A.week && A.week.cur && A.week.cur.f === W.cur) {
    const L = A.week.cur.list || [];
    live = `<section class="card in"><div class="card-h"><h3>${esc(t('Tu porra de esta semana, de momento'))}</h3><small>${esc(rng(A.week.cur.f, A.week.cur.t))}</small></div><div style="padding-bottom:8px">${curMine.map((x) => {
      const pos = L.findIndex((y) => String(y.id) === x[0]), y = L[pos];
      return `<a class="lrow" href="#j-${esc(x[0])}"><span class="i">${pos >= 0 && pos < 3 ? X.ICON.check : ''}</span>${X.avatar(x[1], x[0], 'sm')}<span class="nm" style="flex-direction:column;align-items:flex-start;gap:0"><span class="nr"><span class="t">${esc(x[1])}</span>${X.rank(x[2], 20)}</span><span class="sub">${esc(pos >= 0 ? t('{p}.º de momento', { p: pos + 1 }) : t('Fuera del top 10 o sin {n} partidos aún', { n: minW }))}</span></span>${y ? X.badge(y.rt) : ''}</a>`;
    }).join('')}</div></section>`;
  }
  // resultados de las semanas ya cerradas
  const hist = ((A && A.hist && A.hist.w) || []).filter((h) => S.w[h.f] && S.w[h.f].length);
  let total = 0;
  const res = hist.length ? `<section class="card in"><div class="card-h"><h3>${esc(t('Tus resultados'))}</h3><small id="gm-ptot"></small></div><div style="padding-bottom:8px">${hist.map((h) => {
    const top = new Set((h.top || []).map((x) => String(x[0]))), picks = S.w[h.f], hits = picks.filter((x) => top.has(x[0])).length; total += hits;
    return `<div class="aw-hist"><span class="aw-d">${esc(rng(h.f, h.t))} · <b class="gm-rp">${hits}/3</b></span><span class="aw-ns">${picks.map((x) => `<a href="#j-${esc(x[0])}" class="${top.has(x[0]) ? 'gm-hit' : 'gm-miss'}">${top.has(x[0]) ? '✔' : '✘'} ${esc(x[1])}</a>`).join('')}</span></div>`;
  }).join('')}</div></section>` : '';
  box.innerHTML = `<div class="aw-grid gm-porra">${pick}<div>${live}${res}${!live && !res ? `<section class="card in"><div class="card-h"><h3>${esc(t('Cómo funciona'))}</h3></div><p class="card-b muted" style="margin:0">${esc(t('El lunes por la tarde sale el equipo de la semana: aquí verás cuántos acertaste. Tu porra se guarda en este navegador.'))}</p></section>` : ''}</div></div>`;
  if (hist.length) { const el = $('#gm-ptot'); if (el) el.textContent = t('{n} puntos en total', { n: total }); }
  const list = $('#gm-cands');
  const drawList = () => {
    const q = X.fold(pq), l = q ? cands.filter((c) => X.fold(c.n).includes(q)) : cands;
    list.innerHTML = l.length ? l.map((c, i) => `<button type="button" class="lrow gm-cand${has(c.id) ? ' on' : ''}" data-padd="${esc(c.id)}" aria-pressed="${has(c.id)}"><span class="i">${has(c.id) ? X.ICON.check : i + 1}</span>${X.avatar(c.n, c.id, 'sm')}<span class="nm" style="flex-direction:column;align-items:flex-start;gap:0"><span class="nr"><span class="t">${esc(c.n)}</span>${X.rank(c.rk, 20)}</span><span class="sub">${esc(X.pl(c.gp, 'partido', 'partidos'))}</span></span>${X.badge(c.rt)}</button>`).join('')
      : `<div class="card-b muted">${esc(t('No hay jugadores con ese nombre.'))}</div>`;
  };
  drawList();
  const inp = $('#gm-pq'); inp.addEventListener('input', () => { pq = inp.value; drawList(); });
  const redraw = () => { const y = scrollY; drawPorra(box); marks(); scrollTo(0, y); };
  const store = (l) => { const st = read(KEY.porra, {}); if (!st.w || typeof st.w !== 'object') st.w = {}; st.w[W.f] = l; write(KEY.porra, st); };
  box.querySelector('.gm-porra').addEventListener('click', (e) => {
    const del = e.target.closest('[data-pdel]'), add = e.target.closest('[data-padd]');
    if (del) { store(mine.filter((x) => x[0] !== del.getAttribute('data-pdel'))); redraw(); }
    else if (add) {
      const id = add.getAttribute('data-padd'), c = cands.find((x) => x.id === id); if (!c) return;
      if (has(id)) { store(mine.filter((x) => x[0] !== id)); redraw(); return; }
      if (mine.length >= 3) { X.toast(t('Ya tienes 3: quita uno para cambiarlo.')); return; }
      const l = [...mine, [c.id, c.n, c.rk || '']]; store(l);
      if (l.length === 3) { X.toast(t('Porra guardada')); X.trackEvent('g-porra'); }
      redraw();
    }
  });
}
