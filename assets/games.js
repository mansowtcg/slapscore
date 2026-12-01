// Minijuegos (página /games): «Adivina la nota», «Más o menos» y la «Porra semanal» del equipo de la semana.
// Los dos primeros salen de data/games.json (crawler/games.js): iguales para todos y fijos todo el día (hora de Madrid).
// La porra usa awards.json y la tabla de los últimos 7 días. Lo jugado se guarda solo en este navegador (localStorage):
// no hay cuentas ni clasificación común. Se carga solo al entrar en la página; app.js le pasa sus utilidades (X).
// Los textos van en español y se traducen con X.t().
//
// Diseño: el lenguaje de la pista de hielo de SlapScore. La nota se elige en una franja de hielo pintada con los colores
// de nota de la web (de 3 a 10) moviendo un puck; «Más o menos» es un cara a cara con la línea roja en medio; la porra
// se monta sobre la misma pista que el equipo de la semana.

const KEY = { nota: 'slapscore-g-nota', hl: 'slapscore-g-hl', porra: 'slapscore-g-porra', tab: 'slapscore-g-tab' };
const TABS = [['nota', 'Adivina la nota', 'star'], ['hl', 'Más o menos', 'vs'], ['porra', 'Porra semanal', 'trophy']];
const LINK = 'slapscore.app/games';
const MIN = 3, MAX = 10;
const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let X, root, alive, G = null, tab = 'nota', clock = 0;
const t = (s, o) => X.t(s, o), esc = (s) => X.esc(s);
const $ = (s) => root.querySelector(s);

export async function mount(el, ctx, isLive) {
  X = ctx; root = el; alive = isLive;
  tab = (read(KEY.tab, {}).k) || 'nota'; if (!TABS.some(([k]) => k === tab)) tab = 'nota';
  root.innerHTML = `<div class="gm-top in"><h1 class="h1">${esc(t('Minijuegos'))}</h1><p class="gm-next muted" id="gm-next"></p></div>
    <div class="gm-pick in" role="tablist" aria-label="${esc(t('Minijuegos'))}">${TABS.map(([k, l, ic]) => `<button type="button" role="tab" class="gm-tile" data-gt="${k}" aria-selected="${tab === k}" aria-controls="gm"><span class="gm-tic">${X.ICON[ic]}</span><span class="gm-tn">${esc(t(l))}</span><span class="gm-ts" data-st="${k}"></span></button>`).join('')}</div>
    <div id="gm" role="tabpanel">${X.skeletonList(4)}</div>`;
  root.querySelectorAll('[data-gt]').forEach((b) => b.addEventListener('click', () => {
    tab = b.getAttribute('data-gt'); write(KEY.tab, { k: tab });
    root.querySelectorAll('[data-gt]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    draw();
  }));
  try { G = await X.getJSON('data/games.json'); } catch (e) { G = null; if (e.status !== 404) console.warn(e); }
  if (!alive()) return;
  tick(); clearInterval(clock); clock = setInterval(() => { if (!alive()) { clearInterval(clock); return; } tick(); }, 30000);
  draw();
}
// Cuánto falta para los juegos de mañana (a las 00:00 de Madrid)
function tick() {
  const el = $('#gm-next'); if (!el) return;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const left = 1440 - (Number(p.hour) * 60 + Number(p.minute)), h = Math.floor(left / 60), m = left % 60;
  el.textContent = t('Juegos nuevos en {t}', { t: h ? `${h} h ${m} min` : `${m} min` });
}
// El estado de cada juego, en su pestaña: lo que llevas hoy
function status() {
  const out = {};
  const n = read(KEY.nota, {}), R = (G && G.nota) || [];
  if (G && n.day === G.day && (n.g || []).length) {
    const done = n.g.length >= R.length, pts = R.reduce((a, r, i) => a + (i < n.g.length ? notaPts(n.g[i], r.rt) : 0), 0);
    out.nota = done ? [true, t('{n} de {m} puntos', { n: pts, m: R.length * 100 })] : [false, t('Ronda {i} de {n}', { i: n.g.length + 1, n: R.length })];
  } else out.nota = [false, G && R.length ? t('Por jugar') : t('Aún no está')];
  const h = read(KEY.hl, {});
  out.hl = G && h.day === G.day && h.done ? [true, t('Racha de {n}', { n: h.score || 0 })] : G && h.day === G.day && h.score ? [false, t('Racha de {n}, en juego', { n: h.score })] : [false, G && G.hl ? t('Por jugar') : t('Aún no está')];
  const W = porraWeek(X.today()), p = read(KEY.porra, {}), c = (p.w && p.w[W.f] && p.w[W.f].length) || 0;
  out.porra = [c === 3, c === 3 ? t('Porra lista') : t('{n} de 3 elegidos', { n: c })];
  return out;
}
function marks() {
  const s = status();
  root.querySelectorAll('[data-st]').forEach((x) => { const [ok, txt] = s[x.getAttribute('data-st')] || [false, '']; x.innerHTML = `${ok ? X.ICON.check : ''}${esc(txt)}`; x.classList.toggle('ok', ok); });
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
const shareBtn = (text) => `<button type="button" class="btn primary" data-gshare="${esc(text)}">${X.ICON.share}${esc(t('Compartir resultado'))}</button><pre class="gm-share-txt" hidden>${esc(text)}</pre>`;
function bindShare(box) { box.querySelectorAll('[data-gshare]').forEach((b) => b.addEventListener('click', () => share(b.getAttribute('data-gshare')))); }
// Un número que sube hasta su valor (respuesta a lo que acabas de hacer); sin animación si se pide
function countUp(el, to, fmt, ms = 650) {
  if (!el) return;
  if (calm()) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// =====================================================================
// ADIVINA LA NOTA: 5 actuaciones reales de ayer; cuanto más cerca, más puntos (100 por ronda, 40 menos por punto)
// =====================================================================
const notaPts = (g, rt) => Math.max(0, Math.round(100 - Math.abs(g - rt) * 40));
const notaLvl = (p) => (p >= 80 ? 'hi' : p >= 50 ? 'mid' : 'lo');
const notaEmoji = (p) => ({ hi: '🟩', mid: '🟨', lo: '🟥' })[notaLvl(p)];
const pos = (v) => `${((Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * 100}%`;
let reveal = false;
function notaState() {
  let s = read(KEY.nota, {});
  if (s.day !== G.day) { s = { day: G.day, g: [] }; write(KEY.nota, s); reveal = false; }
  if (!Array.isArray(s.g)) s.g = [];
  return s;
}
// La franja de hielo con los colores de nota y sus marcas (3 a 10)
const scaleTicks = () => `<div class="gm-ticks" aria-hidden="true">${[3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<span style="left:${pos(n)}">${n}</span>`).join('')}</div>`;
function drawNota(box) {
  const R = G.nota, s = notaState(), n = R.length;
  if (s.g.length >= n && !reveal) return notaSummary(box, s);
  const i = reveal ? s.g.length - 1 : s.g.length, r = R[i];
  const dots = R.map((x, k) => { const done = k < s.g.length && (k < i || reveal); return `<span class="gm-dot${k === i ? ' now' : ''}${done ? ' ' + notaLvl(notaPts(s.g[k], x.rt)) : ''}"></span>`; }).join('');
  const res = { W: 'Victoria', L: 'Derrota', D: 'Empate' }[r.r] || '';
  const cell = (l, v, z) => `<div class="gm-c${z ? ' z' : ''}"><b>${v}</b><span title="${esc(t(l))}">${esc(t(l))}</span></div>`;
  const st = r.st;
  const groups = [
    ['Ataque', [['Goles', st.g], ['Asistencias', st.a], ['Tiros', st.sh]]],
    ['Defensa', [['Paradas', st.sv], ['Bloqueos', st.bl], ['Robos', st.tk]]],
    ['Con el puck', [['Pases', st.ps], ['Pérdidas', st.to], ['Posesión', st.po, `${X.int(st.po)} s`], ['Faceoffs', st.fw + st.fl, `${X.int(st.fw)}-${X.int(st.fl)}`]]],
  ];
  const head = `<div class="gm-head"><div class="gm-dots" role="img" aria-label="${esc(t('Ronda {i} de {n}', { i: i + 1, n }))}">${dots}</div><span class="muted">${esc(t('Ronda {i} de {n}', { i: i + 1, n }))}</span></div>
    <div class="gm-board"><span class="gm-res ${r.r}">${esc(t(res))}</span><b class="gm-sc">${X.int(r.gf)}<i>-</i>${X.int(r.ga)}</b>${r.ot ? `<span class="gm-tag">${esc(t('prórroga'))}</span>` : ''}${r.a ? `<span class="gm-ar">${esc(r.a)}</span>` : ''}<span class="gm-rk" title="${esc(t('Rango del jugador'))}">${X.rank(r.rk, 26)}</span></div>
    <div class="gm-sheet">${groups.map(([g, l]) => `<div class="gm-row"><span class="gm-g">${esc(t(g))}</span><div class="gm-cells">${l.map(([lab, v, txt]) => cell(lab, txt || X.int(v), !v)).join('')}</div></div>`).join('')}</div>`;
  if (!reveal) {
    const v0 = 7;
    box.innerHTML = `<section class="card in gm-stage">${head}
      <div class="gm-ask">
        <div class="gm-val"><button type="button" class="gm-step" data-step="-1" aria-label="${esc(t('Bajar una décima'))}">−</button><output id="gm-o" class="rt xl ${X.rcls(v0)}" for="gm-r" aria-live="polite">${X.fmtR(v0)}</output><button type="button" class="gm-step" data-step="1" aria-label="${esc(t('Subir una décima'))}">+</button></div>
        <div class="gm-ice"><input type="range" id="gm-r" class="gm-range" min="${MIN}" max="${MAX}" step="0.1" value="${v0}" aria-label="${esc(t('Tu nota'))}" aria-valuetext="${X.fmtR(v0)}">${scaleTicks()}</div>
        <button type="button" class="btn primary gm-go" id="gm-go">${esc(t('Comprobar'))}</button>
      </div>
      <p class="gm-foot muted">${esc(t('Partidas públicas 3 contra 3 del {d}. Cuanto más te acerques, más puntos.', { d: dayLabel(G.from) }))}</p></section>`;
    const inp = $('#gm-r'), out = $('#gm-o');
    const set = (v) => { v = Math.round(Math.min(MAX, Math.max(MIN, v)) * 10) / 10; inp.value = v; out.textContent = X.fmtR(v); out.className = `rt xl ${X.rcls(v)}`; inp.setAttribute('aria-valuetext', X.fmtR(v)); };
    inp.addEventListener('input', () => set(Number(inp.value)));
    box.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => set(Number(inp.value) + Number(b.getAttribute('data-step')) * 0.1)));
    $('#gm-go').addEventListener('click', () => {
      const st2 = notaState(); if (st2.g.length !== i) { draw(); return; }
      st2.g.push(Math.round(Number(inp.value) * 10) / 10); write(KEY.nota, st2); reveal = true;
      if (st2.g.length === 1) X.trackEvent('g-nota');
      draw();
    });
    return;
  }
  const g = s.g[i], p = notaPts(g, r.rt), last = i + 1 >= n, lo = Math.min(g, r.rt), hi = Math.max(g, r.rt);
  box.innerHTML = `<section class="card in gm-stage">${head}
    <div class="gm-ask done">
      <div class="gm-ice show"><div class="gm-lane"><div class="gm-track"></div><span class="gm-gap" style="left:${pos(lo)};width:calc(${pos(hi)} - ${pos(lo)})"></span>
        <span class="gm-puck you" style="left:${pos(g)}"><em>${esc(t('Tú'))} ${X.fmtR(g)}</em></span><span class="gm-puck real" style="left:${pos(r.rt)}"><em>${esc(t('Real'))} ${X.fmtR(r.rt)}</em></span>${scaleTicks()}</div></div>
      <div class="gm-out"><div class="gm-pts ${notaLvl(p)}"><b id="gm-p">+0</b><span>${esc(t('puntos'))}</span></div>
        <a class="gm-who" href="#j-${esc(r.id)}">${X.avatar(r.n, r.id, 'md')}<span><b>${esc(r.n)}</b><small>${esc(t('Era su nota: {r}', { r: X.fmtR(r.rt) }))}</small></span></a></div>
      <div class="gm-btns"><button type="button" class="btn primary" id="gm-nx">${esc(t(last ? 'Ver resultado' : 'Siguiente ronda'))}</button><a class="btn" href="${X.matchHref(r.k, r.i)}">${esc(t('Ver el partido'))}</a></div>
    </div></section>`;
  countUp($('#gm-p'), p, (v) => `+${Math.round(v)}`);
  $('#gm-nx').focus({ preventScroll: true });
  $('#gm-nx').addEventListener('click', () => { reveal = false; draw(); });
}
function notaSummary(box, s) {
  const R = G.nota, pts = R.map((r, i) => notaPts(s.g[i], r.rt)), total = pts.reduce((a, b) => a + b, 0), max = R.length * 100;
  const text = `SlapScore · ${t('Adivina la nota')} ${X.DF_DM.format(X.dayDate(G.day))}\n${pts.map(notaEmoji).join('')} ${total}/${max}\n${LINK}`;
  const lines = R.map((r, i) => { const g = s.g[i], lo = Math.min(g, r.rt), hi = Math.max(g, r.rt); return `<a class="gm-line" href="${X.matchHref(r.k, r.i)}">
    <span class="gm-ln">${X.avatar(r.n, r.id, 'sm')}<span><b>${esc(r.n)}</b><small>${esc(t('Tú {g} · real {r}', { g: X.fmtR(g), r: X.fmtR(r.rt) }))}</small></span></span>
    <span class="gm-mini"><span class="gm-track"></span><span class="gm-gap" style="left:${pos(lo)};width:calc(${pos(hi)} - ${pos(lo)})"></span><span class="gm-pk you" style="left:${pos(g)}"></span><span class="gm-pk real" style="left:${pos(r.rt)}"></span></span>
    <b class="gm-lp ${notaLvl(pts[i])}">+${pts[i]}</b></a>`; }).join('');
  box.innerHTML = `<section class="card in gm-stage"><div class="gm-head"><h2>${esc(t('Tu resultado de hoy'))}</h2><span class="muted">${esc(dayLabel(G.day))}</span></div>
    <div class="gm-total"><b id="gm-t">0</b><span>${esc(t('de {m} puntos', { m: max }))}</span></div>
    <div class="gm-key muted" aria-hidden="true"><span><i class="gm-pk you"></i>${esc(t('Tu nota'))}</span><span><i class="gm-pk real"></i>${esc(t('Nota real'))}</span></div>
    <div class="gm-lines">${lines}</div>
    <div class="gm-btns end">${shareBtn(text)}<span class="muted">${esc(t('Mañana, otras 5 actuaciones.'))}</span></div></section>`;
  countUp($('#gm-t'), total, (v) => X.int(Math.round(v)), 900);
  bindShare(box);
}

// =====================================================================
// MÁS O MENOS: ¿el siguiente jugador tiene más o menos que el anterior? (últimos 30 días). Una partida al día; luego,
// partidas de práctica que no cuentan.
// =====================================================================
const HL = { g: ['Goles', 'int'], as: ['Asistencias', 'int'], mvp: ['Veces MVP', 'int'], rt: ['Nota media', 'rt'], gp: ['Partidos', 'int'], sv: ['Paradas', 'int'], wp: ['% de victorias', 'pct'], mmr: ['MMR', 'int'] };
let run = null;   // partida en juego: { seq, stats, i, score, practice, lock, miss }
function hlState() {
  let s = read(KEY.hl, {});
  if (s.day !== G.day) { s = { day: G.day, i: 0, score: 0, done: false, best: s.best || 0 }; write(KEY.hl, s); run = null; }
  return s;
}
function hlRow(a) { const o = {}; G.hl.cols.forEach((k, i) => { o[k] = a[i]; }); return o; }
const hlVal = (p, k) => p[k] ?? 0;
function hlFmt(v, k) { const f = (HL[k] || [])[1]; return f === 'rt' ? X.dec(v, 2) : f === 'pct' ? X.pct(v / 100) : X.int(Math.round(v)); }
function hlStart(practice) {
  const s = hlState();
  if (practice) {
    const seq = [...G.hl.seq].sort(() => Math.random() - 0.5), keys = Object.keys(HL), stats = [];
    for (let i = 1; i < seq.length; i++) { let k; do { k = keys[Math.floor(Math.random() * keys.length)]; } while (k === stats[stats.length - 1]); stats.push(k); }
    run = { seq, stats, i: 0, score: 0, practice: true };
  } else run = { seq: G.hl.seq, stats: G.hl.stats, i: s.i || 0, score: s.score || 0, practice: false };
}
const hlPlayer = (P, side, inner) => `<div class="gm-half ${side}"><a class="gm-pn" href="#j-${esc(P.id)}" tabindex="-1">${X.avatar(P.n, P.id, 'lg')}<span class="gm-nm"><b>${esc(P.n)}</b>${X.rank(P.rk, 22)}</span></a>${inner}</div>`;
function drawHL(box) {
  const s = hlState();
  if (!run) { if (s.done) return hlEnd(box, s); hlStart(false); }
  const { seq, stats, i } = run;
  if (i >= seq.length - 1) return hlFinish(box, true);
  const A = hlRow(seq[i]), B = hlRow(seq[i + 1]), k = stats[i], [label] = HL[k] || ['?'];
  box.innerHTML = `<section class="card in gm-stage"><div class="gm-head"><span class="gm-streak${run.score ? ' on' : ''}">${X.ICON.flame}<b>${X.int(run.score)}</b><span>${esc(t('seguidos'))}</span></span><span class="muted">${run.practice ? esc(t('Práctica: no cuenta')) : s.best ? esc(t('Tu mejor racha: {n}', { n: s.best })) : ''}</span></div>
    <p class="gm-stat"><b>${esc(t(label))}</b> <span>${esc(k === 'mmr' ? t('ahora mismo') : t('en los últimos 30 días'))}</span></p>
    <div class="gm-face">
      ${hlPlayer(A, 'a', `<div class="gm-v">${hlFmt(hlVal(A, k), k)}</div>`)}
      <div class="gm-mid" aria-hidden="true"><span>VS</span></div>
      ${hlPlayer(B, 'b', `<div class="gm-v hide" id="gm-bv" aria-live="polite">?</div><div class="gm-hlb"><button type="button" class="btn primary" data-hl="1">${esc(t('Más'))}</button><button type="button" class="btn primary" data-hl="-1">${esc(t('Menos'))}</button></div>`)}
    </div>
    <p class="gm-q2 muted">${esc(t('¿{b} tiene más o menos que {a}?', { a: A.n, b: B.n }))}</p></section>`;
  box.querySelectorAll('[data-hl]').forEach((b) => b.addEventListener('click', () => {
    if (run.lock) return; run.lock = true;
    const va = hlVal(A, k), vb = hlVal(B, k), up = b.getAttribute('data-hl') === '1', ok = va === vb || (up ? vb > va : vb < va);
    const bv = $('#gm-bv'), half = box.querySelector('.gm-half.b');
    if (bv) { bv.classList.remove('hide'); countUp(bv, vb, (v) => hlFmt(k === 'rt' ? v : Math.round(v), k), 550); }
    if (half) half.classList.add(ok ? 'ok' : 'ko');
    box.querySelectorAll('[data-hl]').forEach((x) => { x.disabled = true; });
    if (!run.practice && run.i === 0 && run.score === 0) X.trackEvent('g-hl');
    if (!ok) run.miss = { a: A, b: B, k };
    if (!ok && !run.practice) { const st = hlState(); st.done = true; st.score = run.score; st.all = false; st.best = Math.max(st.best || 0, run.score); st.miss = { a: [A.n, va], b: [B.n, vb], k }; write(KEY.hl, st); }
    setTimeout(() => {
      run.lock = false;
      if (ok) { run.score++; run.i++; if (!run.practice) { const st = hlState(); st.i = run.i; st.score = run.score; write(KEY.hl, st); } draw(); }
      else hlFinish(box, false);
    }, ok ? 950 : 1400);
  }));
}
function hlFinish(box, all) {
  if (!run.practice) { const st = hlState(); st.done = true; st.score = run.score; st.all = all; st.best = Math.max(st.best || 0, run.score); write(KEY.hl, st); }
  const r = run; run = null; marks();
  if (!r.practice) return hlEnd(box, hlState());
  box.innerHTML = `<section class="card in gm-stage"><div class="gm-head"><h2>${esc(t('Práctica'))}</h2><span class="muted">${esc(t('No cuenta para tu racha'))}</span></div>
    <div class="gm-total"><b>${X.int(r.score)}</b><span>${esc(t('aciertos seguidos'))}</span></div>
    ${missLine(r.miss && { a: [r.miss.a.n, hlVal(r.miss.a, r.miss.k)], b: [r.miss.b.n, hlVal(r.miss.b, r.miss.k)], k: r.miss.k })}
    <div class="gm-btns end"><button type="button" class="btn primary" id="gm-again">${esc(t('Otra partida de práctica'))}</button></div></section>`;
  $('#gm-again').addEventListener('click', () => { hlStart(true); draw(); });
}
// En qué fallaste: los dos números
const missLine = (m) => (m && HL[m.k] ? `<p class="gm-miss-l">${esc(t('{b} tenía {vb} y {a}, {va}', { a: m.a[0], va: hlFmt(m.a[1], m.k), b: m.b[0], vb: hlFmt(m.b[1], m.k) }))} <span class="muted">(${esc(t(HL[m.k][0]).toLowerCase())})</span></p>` : '');
function hlEnd(box, s) {
  const text = `SlapScore · ${t('Más o menos')} ${X.DF_DM.format(X.dayDate(G.day))}\n🔥 ${t('Racha de {n}', { n: s.score })}\n${LINK}`;
  box.innerHTML = `<section class="card in gm-stage"><div class="gm-head"><h2>${esc(t('Tu racha de hoy'))}</h2><span class="muted">${esc(dayLabel(G.day))}</span></div>
    <div class="gm-total"><b id="gm-t">0</b><span>${esc(t(s.all ? '¡Has completado la cadena entera!' : 'aciertos seguidos'))}</span>${s.best ? `<small class="muted">${esc(t('Tu mejor racha: {n}', { n: s.best }))}</small>` : ''}</div>
    ${missLine(s.miss)}
    <div class="gm-btns end">${shareBtn(text)}<button type="button" class="btn" id="gm-again">${esc(t('Jugar de práctica (no cuenta)'))}</button><span class="muted">${esc(t('Mañana, otra cadena de jugadores.'))}</span></div></section>`;
  countUp($('#gm-t'), s.score || 0, (v) => X.int(Math.round(v)), 600);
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
// Lo que falta para que se cierre (lunes 23:59 de Madrid), en días y horas
function closesIn(f, today) {
  const days = Math.round((noon(f) - noon(today)) / 86400000);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const hours = days * 24 + (24 - Number(p.hour));
  return hours >= 24 ? t('Cierra en {d} d {h} h', { d: Math.floor(hours / 24), h: hours % 24 }) : t('Cierra en {h} h', { h: Math.max(1, hours) });
}
// La pista con los 3 sitios: dos delanteros y uno atrás, como el equipo de la semana de Premios
function porraRink(mine) {
  const spots = [[27, 30], [73, 30], [50, 66]];
  const slot = (x, k) => x
    ? `<div class="gm-spot on" style="left:${spots[k][0]}%;top:${spots[k][1]}%">${X.avatar(x[1], x[0], 'md')}<span class="gm-sn">${X.rank(x[2], 14)}<b>${esc(x[1])}</b></span><button type="button" class="gm-x" data-pdel="${esc(x[0])}" aria-label="${esc(t('Quitar a {n}', { n: x[1] }))}">✕</button></div>`
    : `<div class="gm-spot" style="left:${spots[k][0]}%;top:${spots[k][1]}%"><span class="gm-empty">+</span><span class="gm-sn"><b>${esc(t('Elige'))}</b></span></div>`;
  return `<div class="gm-rink"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M2 2H98V76A22 22 0 0 1 76 98H24A22 22 0 0 1 2 76Z" fill="var(--ice)" stroke="var(--ice-line)" stroke-width=".8"/>
    <line x1="2" y1="4" x2="98" y2="4" stroke="var(--ice-red)" stroke-width="1.2" opacity=".7"/>
    <line x1="2" y1="48" x2="98" y2="48" stroke="var(--ice-blue)" stroke-width="1.4" opacity=".55"/>
    <line x1="7" y1="89" x2="93" y2="89" stroke="var(--ice-red)" stroke-width=".6" opacity=".6"/>
    <path d="M42 89a8 5 0 0 1 16 0" fill="var(--ice-blue)" fill-opacity=".18" stroke="var(--ice-red)" stroke-width=".6"/>
  </svg>${[0, 1, 2].map((k) => slot(mine[k], k)).join('')}</div>`;
}
async function drawPorra(box) {
  if (!PD) {
    box.innerHTML = X.skeletonList(5);
    try { const [A, rows] = await Promise.all([X.loadAwards().catch(() => null), X.loadTable('k')]); PD = { A, rows }; } catch (e) { if (alive()) X.errorBox(e); return; }
    if (!alive() || tab !== 'porra') return;
  }
  const { A, rows } = PD, today = X.today();
  const W = porraWeek(today), S = read(KEY.porra, {}); if (!S.w || typeof S.w !== 'object') S.w = {};
  const mine = (S.w[W.f] || []).filter((x) => Array.isArray(x) && x[0]);
  const hidden = new Set(((X.S.settings && X.S.settings.hiddenPlayers) || []).map(String));
  const cands = rows.filter((r) => r.a.gp >= P_MIN && !hidden.has(String(r.id))).map((r) => ({ id: String(r.id), n: r.n, rk: r.rk, gp: r.a.gp, rt: r.a.rs / r.a.gp }))
    .sort((a, b) => b.rt - a.rt).slice(0, P_LIST);
  const minW = (A && A.minW) || 20, rng = (f, to) => X.awRange(f, to);
  const has = (id) => mine.some((x) => x[0] === id);
  const pick = `<section class="card in gm-stage gm-pk-card"><div class="gm-head"><h2>${esc(t('Tu porra'))}</h2><span class="gm-close">${esc(closesIn(W.f, today))}</span></div>
    <p class="gm-week">${esc(t('Equipo de la semana del {r}', { r: rng(W.f, W.t) }))}</p>
    ${porraRink(mine)}
    <p class="gm-foot muted">${esc(t('Los 3 con mejor nota media en partidas públicas de la semana, con un mínimo de {n} partidos. 1 punto por cada uno que aciertes.', { n: minW }))}</p></section>`;
  const list = `<section class="card in gm-cl"><div class="gm-head"><h3>${esc(t('Candidatos'))}</h3><span class="muted">${esc(t('Mejor nota en 7 días, mín. {n} partidos', { n: P_MIN }))}</span></div>
    <div class="gm-q"><input type="search" class="input" id="gm-pq" aria-label="${esc(t('Filtrar por jugador'))}" placeholder="${esc(t('Filtrar por jugador'))}" value="${esc(pq)}" autocomplete="off"></div>
    <div class="gm-cands" id="gm-cands"></div></section>`;
  // la de esta semana, ya cerrada: cómo va
  let live = '';
  const curMine = W.cur !== W.f ? (S.w[W.cur] || []) : [];
  if (curMine.length && A && A.week && A.week.cur && A.week.cur.f === W.cur) {
    const L = A.week.cur.list || [];
    live = `<section class="card in"><div class="gm-head"><h3>${esc(t('Tu porra de esta semana, de momento'))}</h3><span class="muted">${esc(rng(A.week.cur.f, A.week.cur.t))}</span></div><div class="gm-res-l">${curMine.map((x) => {
      const p = L.findIndex((y) => String(y.id) === x[0]), y = L[p], inTeam = p >= 0 && p < 3;
      return `<a class="gm-r${inTeam ? ' hit' : ''}" href="#j-${esc(x[0])}">${X.avatar(x[1], x[0], 'sm')}<span><b>${esc(x[1])}</b><small>${esc(p >= 0 ? t('{p}.º de momento', { p: p + 1 }) : t('Fuera del top 10 o sin {n} partidos aún', { n: minW }))}</small></span>${y ? X.badge(y.rt) : ''}</a>`;
    }).join('')}</div></section>`;
  }
  // resultados de las semanas ya cerradas
  const hist = ((A && A.hist && A.hist.w) || []).filter((h) => S.w[h.f] && S.w[h.f].length);
  let total = 0;
  const weeks = hist.map((h) => {
    const top = new Set((h.top || []).map((x) => String(x[0]))), picks = S.w[h.f], hits = picks.filter((x) => top.has(x[0])).length; total += hits;
    return `<div class="gm-wk"><div class="gm-wh"><span>${esc(rng(h.f, h.t))}</span><b>${hits}/3</b></div><div class="gm-wp">${picks.map((x) => `<a href="#j-${esc(x[0])}" class="${top.has(x[0]) ? 'hit' : 'miss'}" title="${esc(x[1])}">${X.avatar(x[1], x[0], 'sm')}<span>${esc(x[1])}</span></a>`).join('')}</div></div>`;
  }).join('');
  const res = hist.length ? `<section class="card in"><div class="gm-head"><h3>${esc(t('Tus resultados'))}</h3><span class="gm-close">${esc(t('{n} puntos en total', { n: total }))}</span></div><div class="gm-wks">${weeks}</div></section>`
    : `<section class="card in"><div class="gm-head"><h3>${esc(t('Cómo funciona'))}</h3></div><p class="gm-foot muted">${esc(t('El lunes por la tarde sale el equipo de la semana: aquí verás cuántos acertaste. Tu porra se guarda en este navegador.'))}</p></section>`;
  box.innerHTML = `<div class="gm-porra">${pick}${list}<div class="gm-side">${live}${res}</div></div>`;
  const el = $('#gm-cands');
  const drawList = () => {
    const q = X.fold(pq), l = q ? cands.filter((c) => X.fold(c.n).includes(q)) : cands, full = mine.length >= 3;
    el.innerHTML = l.length ? l.map((c) => { const on = has(c.id); return `<div class="gm-cand${on ? ' on' : ''}">${X.avatar(c.n, c.id, 'sm')}<span class="gm-cn"><span class="nr"><b>${esc(c.n)}</b>${X.rank(c.rk, 18)}</span><small>${esc(X.pl(c.gp, 'partido', 'partidos'))}</small></span>${X.badge(c.rt)}<button type="button" class="gm-add${on ? ' on' : ''}" data-padd="${esc(c.id)}" aria-pressed="${on}"${!on && full ? ' disabled' : ''}>${on ? `${X.ICON.check}${esc(t('Elegido'))}` : esc(t('Elegir'))}</button></div>`; }).join('')
      : `<div class="gm-foot muted">${esc(t('No hay jugadores con ese nombre.'))}</div>`;
  };
  drawList();
  const inp = $('#gm-pq'); inp.addEventListener('input', () => { pq = inp.value; drawList(); });
  const store = (l) => { const st = read(KEY.porra, {}); if (!st.w || typeof st.w !== 'object') st.w = {}; st.w[W.f] = l; write(KEY.porra, st); };
  const redraw = (focusId) => {
    const y = scrollY, sc = el.scrollTop; drawPorra(box); marks(); scrollTo(0, y);
    const nl = $('#gm-cands'); if (nl) nl.scrollTop = sc;
    if (focusId) { const b = root.querySelector(`[data-padd="${CSS.escape(focusId)}"]`); if (b) b.focus({ preventScroll: true }); }
  };
  box.querySelector('.gm-porra').addEventListener('click', (e) => {
    const del = e.target.closest('[data-pdel]'), add = e.target.closest('[data-padd]');
    if (del) { store(mine.filter((x) => x[0] !== del.getAttribute('data-pdel'))); redraw(); }
    else if (add) {
      const id = add.getAttribute('data-padd'), c = cands.find((x) => x.id === id); if (!c) return;
      if (has(id)) { store(mine.filter((x) => x[0] !== id)); redraw(id); return; }
      if (mine.length >= 3) { X.toast(t('Ya tienes 3: quita uno para cambiarlo.')); return; }
      const l = [...mine, [c.id, c.n, c.rk || '']]; store(l);
      if (l.length === 3) { X.toast(t('Porra guardada')); X.trackEvent('g-porra'); }
      redraw(id);
    }
  });
}
