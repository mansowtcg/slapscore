// Imágenes para compartir (partido o perfil), dibujadas en un canvas de 1080×1350.
// Se carga solo cuando alguien pulsa «Compartir imagen».
const W = 1080, H = 1350;
const COL = { bg: '#0F1320', bg2: '#171C2E', line: 'rgba(255,255,255,.08)', fg: '#FFFFFF', muted: '#9AA3B8', primary: '#374DF5', home: '#1E88E5', away: '#F2761B', win: '#189335', loss: '#D7261B' };
const RT = [[9, '#374DF5', '#fff'], [8, '#008EA3', '#fff'], [7, '#189335', '#fff'], [6.5, '#D3A600', '#251D00'], [6, '#D86A00', '#fff'], [-1, '#D7261B', '#fff']];
const rtCol = (r) => RT.find(([m]) => r >= m) || RT[RT.length - 1];
const F = (w, s, cond) => `${w} ${s}px ${cond ? '"Sofia Sans Condensed", ' : ''}"Sofia Sans", system-ui, sans-serif`;
// también las letras de otros alfabetos latinos (ğ ş İ ı ő ł…), que van en otro archivo de la fuente
const SAMPLE = 'AaĞğŞşİıŁłŐő';
const loadFonts = () => Promise.all([document.fonts.load(F(800, 40), SAMPLE), document.fonts.load(F(800, 40, true), SAMPLE), document.fonts.load(F(600, 30), SAMPLE)]).catch(() => {});

function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
// texto que se encoge hasta caber en el ancho
function fit(c, txt, x, y, maxW, weight, size, align = 'left', color = COL.fg, cond) {
  let s = size; c.font = F(weight, s, cond);
  while (s > 12 && c.measureText(txt).width > maxW) { s -= 2; c.font = F(weight, s, cond); }
  c.fillStyle = color; c.textAlign = align; c.fillText(txt, x, y); return s;
}
function hue(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 360; }
function avatar(c, name, id, x, y, d) {
  c.fillStyle = `hsl(${hue(id || name)} 55% 46%)`; c.beginPath(); c.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2); c.fill();
  const s = String(name || '?').replace(/[^\p{L}\p{N}]/gu, ''); const ini = ((s[0] || '?') + (s[1] || '')).toUpperCase();
  c.fillStyle = '#fff'; c.font = F(800, Math.round(d * 0.4)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ini, x + d / 2, y + d / 2 + 1); c.textBaseline = 'alphabetic';
}
function badge(c, r, x, y, w, h, fmt) {
  const [, bg, ink] = rtCol(r); c.fillStyle = bg; rr(c, x, y, w, h, Math.round(h * 0.22)); c.fill();
  c.fillStyle = ink; c.font = F(800, Math.round(h * 0.62), true); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(fmt(r), x + w / 2, y + h / 2 + 2); c.textBaseline = 'alphabetic';
}
const imgCache = new Map();
function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  return imgCache.get(src);
}
function crest(c, x, y, s, col, letter) {
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24);
  c.fillStyle = col; c.fill(new Path2D('M12 1.8 21 5v6.4c0 5.3-3.7 9.4-9 11-5.3-1.6-9-5.7-9-11V5Z'));
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fill(new Path2D('M12 3.6 19.3 6.2v5.2c0 4.3-2.9 7.7-7.3 9.1Z'));
  c.fillStyle = '#fff'; c.font = F(800, 10); c.textAlign = 'center'; c.fillText(letter, 12, 15.6); c.restore();
}
// Logo de EURO Cups en horizontal (el mapa y, a su derecha, las letras; assets/eurocups), centrado en cx, de alto h
async function ecLockup(c, cx, y, h) {
  const [mk, wd] = await Promise.all([loadImg('/assets/eurocups/mark.webp'), loadImg('/assets/eurocups/wordmark.webp')]);
  if (!mk || !wd) { c.font = F(800, Math.round(h * 0.5)); c.fillStyle = '#D5D9E2'; c.textAlign = 'center'; c.fillText('EURO CUPS', cx, y + h * 0.68); return; }
  const mw = (mk.width / mk.height) * h, wh = h * 0.4, ww = (wd.width / wd.height) * wh, gap = h * 0.3, x = cx - (mw + gap + ww) / 2;
  c.drawImage(mk, x, y, mw, h); c.drawImage(wd, x + mw + gap, y + (h - wh) / 2 + h * 0.04, ww, wh);
}
function frame(c, X, sub) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1B2A7A'); g.addColorStop(0.32, COL.bg); g.addColorStop(1, COL.bg);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // marca
  c.fillStyle = 'rgba(255,255,255,.18)'; rr(c, 60, 56, 64, 64, 18); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(92, 88, 18, 10, 0, 0, Math.PI * 2); c.fill();
  c.font = F(800, 46); c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText('SlapScore', 142, 104);
  if (sub) fit(c, sub, W - 60, 102, 520, 600, 30, 'right', 'rgba(255,255,255,.75)');
  // pie
  c.fillStyle = COL.line; c.fillRect(60, H - 110, W - 120, 2);
  c.font = F(600, 28); c.fillStyle = COL.muted; c.textAlign = 'left'; c.fillText(X.t('Notas y estadísticas de Slapshot: Rebound'), 60, H - 56);
  c.textAlign = 'right'; c.fillStyle = '#fff'; c.font = F(700, 28); c.fillText(X.host, W - 60, H - 56);
}

export async function matchImage(m, X) {
  await loadFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  frame(c, X, X.date(m.t));
  // partido de un torneo de EURO Cups (m.ec): su logo y el nombre del torneo
  if (m.ec) { await ecLockup(c, W / 2, 132, 66); fit(c, [m.ec.n, m.arena].filter(Boolean).join(' · '), W / 2, 240, 900, 700, 30, 'center', 'rgba(255,255,255,.85)'); }
  else fit(c, `${X.typeLabel(m.type)} · ${X.region(m.region)} · ${m.arena}`, W / 2, 196, 900, 700, 34, 'center', 'rgba(255,255,255,.8)');
  // marcador
  const win = m.winner;
  crest(c, 140, 250, 150, COL.home, X.teamL[0]); crest(c, W - 290, 250, 150, COL.away, X.teamL[1]);
  c.textAlign = 'center'; c.font = F(win === 'home' ? 800 : 600, 36); c.fillStyle = win === 'away' ? COL.muted : '#fff'; c.fillText(X.t('Local'), 215, 450);
  c.font = F(win === 'away' ? 800 : 600, 36); c.fillStyle = win === 'home' ? COL.muted : '#fff'; c.fillText(X.t('Visitante'), W - 215, 450);
  c.font = F(800, 200, true);
  c.fillStyle = win === 'away' ? 'rgba(255,255,255,.45)' : '#fff'; c.textAlign = 'right'; c.fillText(String(m.score.home), W / 2 - 50, 400);
  c.fillStyle = win === 'home' ? 'rgba(255,255,255,.45)' : '#fff'; c.textAlign = 'left'; c.fillText(String(m.score.away), W / 2 + 50, 400);
  c.fillStyle = 'rgba(255,255,255,.35)'; c.textAlign = 'center'; c.fillText('-', W / 2, 390);
  const pill = X.endLabel; c.font = F(700, 28); const pw = c.measureText(pill).width + 44;
  c.fillStyle = 'rgba(255,255,255,.12)'; rr(c, W / 2 - pw / 2, 432, pw, 48, 24); c.fill(); c.fillStyle = '#fff'; c.fillText(pill, W / 2, 466);
  // jugadores
  const teams = ['home', 'away'].map((tm) => m.players.map((p, i) => [p, i]).filter(([p]) => p.team === tm).sort((a, b) => b[0].rating - a[0].rating));
  const n = teams[0].length + teams[1].length, top = 520, avail = H - 140 - top - 2 * 64;
  const rowH = Math.max(64, Math.min(104, Math.floor(avail / Math.max(1, n))));
  const logos = await Promise.all(m.players.map((p) => loadImg(X.rankSrc(p.rk))));
  let y = top;
  for (const [k, tm] of ['home', 'away'].entries()) {
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, 60, y, W - 120, 56, 14); c.fill();
    crest(c, 78, y + 12, 32, tm === 'home' ? COL.home : COL.away, tm === 'home' ? X.teamL[0] : X.teamL[1]);
    c.font = F(800, 30); c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(`${tm === 'home' ? X.t('Local') : X.t('Visitante')} · ${m.score[tm]}`, 124, y + 39);
    if (win === tm) { c.font = F(800, 24); c.fillStyle = COL.win; c.textAlign = 'right'; c.fillText(X.t('Ganador').toLocaleUpperCase(X.loc), W - 84, y + 37); }
    y += 64;
    for (const [p, i] of teams[k]) {
      const d = Math.round(rowH * 0.62), cy = y + rowH / 2;
      avatar(c, p.name, p.pid, 72, cy - d / 2, d);
      let x = 72 + d + 22;
      const nameMax = 470;
      const sz = fit(c, p.name, x, cy + (rowH > 80 ? -4 : 10), nameMax, 800, Math.round(rowH * 0.36));
      c.font = F(800, sz); const nw = Math.min(nameMax, c.measureText(p.name).width);
      const lg = logos[i]; if (lg) { const ls = Math.round(rowH * 0.5); c.globalAlpha = p.rkApprox ? 0.6 : 1; c.drawImage(lg, x + nw + 12, cy - ls / 2 + (rowH > 80 ? -12 : 0), ls, ls); c.globalAlpha = 1; }
      if (i === m.mvp) { const tx = x + nw + (lg ? Math.round(rowH * 0.5) + 22 : 14); c.font = F(800, 22); const tw = c.measureText('MVP').width + 20; c.fillStyle = 'rgba(55,77,245,.35)'; rr(c, tx, cy - 32 + (rowH > 80 ? -2 : 12), tw, 34, 8); c.fill(); c.fillStyle = '#C7CEFF'; c.textAlign = 'left'; c.fillText('MVP', tx + 10, cy - 7 + (rowH > 80 ? -2 : 12)); }
      if (rowH > 80) { c.font = F(600, 26); c.fillStyle = COL.muted; c.textAlign = 'left'; c.fillText(X.statLine(p.st), x, cy + 30); }
      badge(c, p.rating, W - 60 - 112, cy - 30, 112, 60, X.fmtR);
      y += rowH;
    }
    y += 10;
  }
  return cv;
}

export async function profileImage(P, X) {
  await loadFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const meta = P.meta || {}, a = P._a, games = P._g || [];
  frame(c, X, X.t('Perfil de jugador') + (P._mode === 'cus' ? ' · Custom' : ''));
  avatar(c, P.n, P.id, 60, 190, 200);
  fit(c, P.n, 290, 278, 560, 800, 84);
  const [cur, peak] = await Promise.all([loadImg(X.rankSrc(meta.rk)), loadImg(X.rankSrc(meta.prk))]);
  c.font = F(600, 32); c.fillStyle = COL.muted; c.textAlign = 'left';
  c.fillText(meta.rk ? `${meta.rank || X.rankName(meta.rk)} · ${X.int(meta.mmr)} MMR` : X.t('Sin rango'), 290, 336);
  c.fillText(`ID ${P.id}`, 290, 382);
  if (cur) c.drawImage(cur, W - 60 - 170, 180, 170, 170);
  // nota media
  const avgR = a.gp ? a.rs / a.gp : 0;
  c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, 60, 440, W - 120, 210, 28); c.fill();
  badge(c, avgR, 96, 478, 230, 134, X.fmtR);
  c.font = F(800, 44); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(X.t('Nota media'), 364, 532);
  c.font = F(600, 30); c.fillStyle = COL.muted; c.fillText(X.t('{n} partidos analizados', { n: X.int(a.gp) }), 364, 580);
  if (peak && meta.prk) { c.drawImage(peak, W - 60 - 150, 470, 150, 150); c.font = F(700, 22); c.textAlign = 'center'; c.fillStyle = COL.muted; c.fillText(X.t('Mejor rango').toLocaleUpperCase(X.loc), W - 60 - 75, 636, 138); }   // 138: que no se salga del recuadro (en polaco es largo)
  // estadísticas
  const pct = (x) => X.pct(x);
  const cells = [[X.int(a.gp), X.t('Partidos')], [pct(a.gp ? a.w / a.gp : 0), X.t('Victorias')], [X.int(a.mvp), 'MVP'], [X.int(a.g), X.t('Goles')], [X.int(a.as), X.t('Asistencias')], [X.int(a.sv), X.t('Paradas')]];
  const cw = (W - 120 - 2 * 24) / 3;
  cells.forEach(([v, l], i) => {
    const x = 60 + (i % 3) * (cw + 24), y = 690 + Math.floor(i / 3) * 170;
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, x, y, cw, 150, 22); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = F(800, 72, true); c.fillText(v, x + 28, y + 86);
    c.fillStyle = COL.muted; c.font = F(600, 28); c.fillText(l, x + 28, y + 126);
  });
  // forma: últimos 10
  const last = games.slice(0, 10).reverse();
  c.font = F(800, 32); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(X.t('Últimos partidos'), 60, 1070);
  const bw = (W - 120 - 9 * 12) / 10;
  last.forEach((g, i) => {
    const x = 60 + i * (bw + 12);
    badge(c, g.rt, x, 1094, bw, 62, X.fmtR);
    c.fillStyle = g.r === 'W' ? COL.win : g.r === 'L' ? COL.loss : '#6E7385'; rr(c, x + bw / 2 - 20, 1168, 40, 40, 9); c.fill();
    c.fillStyle = '#fff'; c.font = F(800, 24); c.textAlign = 'center'; c.fillText(X.resLetter(g.r), x + bw / 2, 1197);
  });
  return cv;
}

// Premios: equipo de la semana (los 3 mejores) o jugador del mes (con el 2.º y el 3.º)
const MEDAL = ['#E0A800', '#B0B7C3', '#C27C4A'];
export async function awardImage(kind, A, X) {
  await loadFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const L = A.list || [];
  frame(c, X, A.label);
  const pct = (x) => X.pct(x.w / (x.gp || 1));
  const medal = (i, x, y, d) => { c.fillStyle = MEDAL[i]; c.beginPath(); c.arc(x, y, d / 2, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.font = F(800, Math.round(d * 0.55)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), x, y + 2); c.textBaseline = 'alphabetic'; };
  const ranks = await Promise.all(L.map((x) => loadImg(X.rankSrc(x.rk))));
  fit(c, (kind === 'week' ? X.t('Equipo de la semana') : X.t('Jugador del mes')).toLocaleUpperCase(X.loc), W / 2, 236, W - 120, 800, 76, 'center');
  if (kind === 'week') {
    // en la pista, como una alineación: dos delante y atrás el que más defiende
    const W3 = L.slice(0, 3);
    const def = (x) => ((x.sv || 0) + (x.bl || 0) * 0.5) / (x.gp || 1);
    const back = W3.length === 3 ? W3.reduce((b, x) => (def(x) > def(b) ? x : b), W3[0]) : null;
    const order = back ? [...W3.filter((x) => x !== back), back] : W3;
    const RX = 90, RY = 290, RW = W - 180, RH = 960;
    c.save();
    c.beginPath(); c.moveTo(RX, RY); c.lineTo(RX + RW, RY); c.lineTo(RX + RW, RY + RH - 200); c.arcTo(RX + RW, RY + RH, RX + RW - 200, RY + RH, 200); c.lineTo(RX + 200, RY + RH); c.arcTo(RX, RY + RH, RX, RY + RH - 200, 200); c.closePath();
    c.fillStyle = '#EEF3FB'; c.fill(); c.lineWidth = 6; c.strokeStyle = '#C9D6EA'; c.stroke(); c.clip();
    const ln = (y, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(RX, y); c.lineTo(RX + RW, y); c.stroke(); };
    ln(RY + 10, 'rgba(229,57,53,.75)', 10); ln(RY + 220, 'rgba(55,77,245,.6)', 12); ln(RY + RH - 90, 'rgba(229,57,53,.55)', 5);
    c.strokeStyle = 'rgba(229,57,53,.4)'; c.lineWidth = 4;
    for (const fx of [0.27, 0.73]) { c.beginPath(); c.arc(RX + RW * fx, RY + 650, 85, 0, Math.PI * 2); c.stroke(); }
    c.fillStyle = 'rgba(55,77,245,.16)'; c.beginPath(); c.ellipse(W / 2, RY + RH - 90, 80, 40, 0, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(229,57,53,.55)'; c.stroke();
    c.restore();
    const slots = order.length === 3 ? [[0.27, 0.28], [0.73, 0.28], [0.5, 0.62]] : [[0.3, 0.4], [0.7, 0.4]];
    order.forEach((x, k) => {
      const cx = RX + RW * slots[k][0], cy = RY + RH * slots[k][1], i = W3.indexOf(x);
      const d = 190;
      c.save(); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
      c.fillStyle = i === 0 ? '#F5B400' : '#fff'; c.beginPath(); c.arc(cx, cy, d / 2 + 9, 0, Math.PI * 2); c.fill(); c.restore();
      avatar(c, x.n, x.id, cx - d / 2, cy - d / 2, d);
      badge(c, x.rt, cx + 34, cy - d / 2 - 14, 130, 74, X.fmtR);
      if (i === 0) medal(0, cx - d / 2 + 10, cy - d / 2 + 10, 52);
      const name = x.n; c.font = F(800, 40); const tw = Math.min(330, c.measureText(name).width) + (ranks[i] ? 58 : 0) + 44;
      c.fillStyle = '#fff'; rr(c, cx - tw / 2, cy + d / 2 + 18, tw, 62, 31); c.fill();
      if (ranks[i]) c.drawImage(ranks[i], cx - tw / 2 + 16, cy + d / 2 + 26, 46, 46);
      fit(c, name, cx + (ranks[i] ? 29 : 0), cy + d / 2 + 63, 330, 800, 40, 'center', '#121A33');
      c.font = F(700, 26); c.fillStyle = '#5B6785'; c.textAlign = 'center';
      c.fillText(X.t('{n} partidos', { n: X.int(x.gp) }) + ` · ${pct(x)} ` + X.t('victorias'), cx, cy + d / 2 + 118);
    });
  } else {
    const x = L[0];
    if (x) {
      c.fillStyle = 'rgba(224,168,0,.14)'; rr(c, 60, 296, W - 120, 560, 34); c.fill();
      avatar(c, x.n, x.id, W / 2 - 110, 330, 220);
      medal(0, W / 2 + 84, 350, 60);
      fit(c, x.n, W / 2, 630, W - 220, 800, 84, 'center');
      const sub = (ranks[0] ? '     ' : '') + (X.rankName(x.rk) || '');
      c.font = F(600, 32); c.fillStyle = COL.muted; c.textAlign = 'center';
      const tw = c.measureText(sub).width;
      if (ranks[0]) c.drawImage(ranks[0], W / 2 - tw / 2 - 10, 650, 56, 56);
      c.fillText(sub, W / 2 + (ranks[0] ? 24 : 0), 690);
      const cells = [[X.fmtR(x.rt), X.t('Nota media'), true], [X.int(x.gp), X.t('Partidos')], [pct(x), X.t('Victorias')], [X.int(x.g), X.t('Goles')], [X.int(x.as), X.t('Asistencias')]];
      const cw = (W - 120 - 72 - 4 * 14) / 5;
      cells.forEach(([v, l, big], i) => {
        const cx = 96 + i * (cw + 14);
        if (big) badge(c, x.rt, cx, 724, cw, 76, X.fmtR);
        else { c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = F(800, 52, true); c.fillText(v, cx + cw / 2, 780); }
        c.fillStyle = COL.muted; c.font = F(600, 22); c.textAlign = 'center'; c.fillText(l, cx + cw / 2, 834);
      });
    }
    L.slice(1, 3).forEach((p, j) => {
      const i = j + 1, y = 890 + j * 150;
      c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, 60, y, W - 120, 130, 24); c.fill();
      medal(i, 112, y + 65, 46);
      avatar(c, p.n, p.id, 150, y + 25, 80);
      fit(c, p.n, 252, y + 62, 520, 800, 40);
      c.font = F(600, 24); c.fillStyle = COL.muted; c.textAlign = 'left'; c.fillText(X.t('{n} partidos', { n: X.int(p.gp) }) + ` · ${pct(p)} ` + X.t('victorias'), 252, y + 100);
      badge(c, p.rt, W - 60 - 30 - 140, y + 28, 140, 74, X.fmtR);
    });
  }
  return cv;
}

// Resumen de una sesión de juego o de los últimos 7 días: nota media, V-D, MMR, goles, mejor partido y últimas notas.
// o: { kind: 'session' | 'week', P, list (partidos, del más nuevo al más viejo), sum, dm (cambio de MMR o null), pos (puesto o null), label, cus }
export async function summaryImage(o, X) {
  await loadFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const { P, sum: s, list } = o, meta = P.meta || {};
  frame(c, X, (o.kind === 'session' ? X.t('Resumen de sesión') : X.t('Mi semana')) + (o.cus ? ' · Custom' : ''));
  avatar(c, P.n, P.id, 60, 184, 170);
  fit(c, P.n, 262, 262, 560, 800, 76);
  const cur = await loadImg(X.rankSrc(meta.rk));
  c.font = F(600, 30); c.fillStyle = COL.muted; c.textAlign = 'left';
  c.fillText(meta.rk ? `${meta.rank || X.rankName(meta.rk)} · ${X.int(meta.mmr)} MMR` : X.t('Sin rango'), 262, 312);
  fit(c, o.label, 262, 354, 560, 600, 30, 'left', COL.muted);
  if (cur) c.drawImage(cur, W - 60 - 160, 184, 160, 160);
  // nota media (y, a la derecha, el puesto de la semana o el cambio de MMR)
  c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, 60, 410, W - 120, 210, 28); c.fill();
  badge(c, s.avg, 96, 448, 230, 134, X.fmtR);
  c.font = F(800, 44); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(X.t('Nota media'), 364, 502);
  c.font = F(600, 30); c.fillStyle = COL.muted; c.fillText(X.t('{n} partidos', { n: X.int(s.k) }), 364, 550);
  const sign = (d) => `${d > 0 ? '+' : '−'}${X.int(Math.abs(d))}`;
  if (o.pos) {
    c.textAlign = 'right'; c.fillStyle = '#fff'; c.font = F(800, 84, true); c.fillText('#' + X.int(o.pos.pos), W - 96, 528);
    fit(c, X.t('de {n} por nota media', { n: X.int(o.pos.total) }), W - 96, 576, 380, 600, 26, 'right', COL.muted);
  } else if (o.dm) {
    c.textAlign = 'right'; c.fillStyle = o.dm > 0 ? '#3DDC6E' : '#FF5A50'; c.font = F(800, 84, true); c.fillText(sign(o.dm), W - 96, 528);
    c.fillStyle = COL.muted; c.font = F(600, 26); c.fillText('MMR', W - 96, 576);
  }
  // cifras
  const third = o.pos && o.dm ? [sign(o.dm), 'MMR', o.dm > 0 ? '#3DDC6E' : '#FF5A50'] : [X.int(s.mvp), 'MVP'];
  const cells = [[`${s.w}-${s.l}`, X.t('V-D')], [X.pct(s.k ? s.w / s.k : 0), X.t('Victorias')], third, [X.int(s.g), X.t('Goles')], [X.int(s.as), X.t('Asistencias')], [X.int(s.sv), X.t('Paradas')]];
  const cw = (W - 120 - 2 * 24) / 3;
  cells.forEach(([v, l, col], i) => {
    const x = 60 + (i % 3) * (cw + 24), y = 650 + Math.floor(i / 3) * 166;
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, x, y, cw, 146, 22); c.fill();
    c.fillStyle = col || '#fff'; c.textAlign = 'left'; c.font = F(800, 70, true); c.fillText(v, x + 28, y + 84);
    c.fillStyle = COL.muted; c.font = F(600, 28); c.fillText(l, x + 28, y + 124);
  });
  // mejor partido
  const b = s.best;
  if (b) {
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, 60, 990, W - 120, 104, 22); c.fill();
    c.font = F(800, 32); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(X.t('Mejor partido'), 92, 1038);
    fit(c, `${b.gf}-${b.ga} · ${b.st.goals || 0} ${X.t('G')} · ${b.st.assists || 0} ${X.t('A')}${b.mv ? ' · MVP' : ''} · ${X.date(b.t)}`, 92, 1074, W - 400, 600, 26, 'left', COL.muted);
    badge(c, b.rt, W - 96 - 130, 1008, 130, 68, X.fmtR);
  }
  // últimas notas (las 10 más recientes, de la más antigua a la más nueva)
  const last = list.slice(0, 10).reverse(), bw = (W - 120 - 9 * 12) / 10;
  last.forEach((g, i) => {
    const x = 60 + i * (bw + 12);
    badge(c, g.rt, x, 1124, bw, 60, X.fmtR);
    c.fillStyle = g.r === 'W' ? COL.win : g.r === 'L' ? COL.loss : '#6E7385'; rr(c, x, 1194, bw, 8, 4); c.fill();
  });
  return cv;
}

// Resumen del mes de un jugador (o: { P, rec (monthRecap de insights.js), label, cus, live })
export async function recapImage(o, X) {
  await loadFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const { P, rec } = o, s = rec.sum, meta = P.meta || {};
  frame(c, X, X.t('Mi mes') + (o.cus ? ' · Custom' : ''));
  avatar(c, P.n, P.id, 60, 178, 156);
  fit(c, P.n, 246, 244, 590, 800, 72);
  const cur = await loadImg(X.rankSrc(meta.rk));
  c.font = F(600, 30); c.fillStyle = COL.muted; c.textAlign = 'left';
  c.fillText(meta.rk ? `${meta.rank || X.rankName(meta.rk)} · ${X.int(meta.mmr)} MMR` : X.t('Sin rango'), 246, 292);
  fit(c, o.label, 246, 338, 590, 800, 36, 'left', '#fff');
  if (cur) c.drawImage(cur, W - 60 - 150, 180, 150, 150);
  // nota media del mes y, a la derecha, lo que ha cambiado el MMR (o los MVP)
  c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, 60, 386, W - 120, 196, 28); c.fill();
  badge(c, s.avg, 96, 420, 220, 128, X.fmtR);
  c.font = F(800, 44); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(X.t('Nota media'), 352, 474);
  fit(c, `${s.k === 1 ? X.t('1 partido') : X.t('{n} partidos', { n: X.int(s.k) })} · ${rec.days === 1 ? X.t('1 día') : X.t('{n} días', { n: X.int(rec.days) })}`, 352, 522, 380, 600, 30, 'left', COL.muted);
  const sign = (d) => `${d > 0 ? '+' : '−'}${X.int(Math.abs(d))}`;
  if (rec.dm) {
    c.textAlign = 'right'; c.fillStyle = rec.dm > 0 ? '#3DDC6E' : '#FF5A50'; c.font = F(800, 84, true); c.fillText(sign(rec.dm), W - 96, 502);
    c.fillStyle = COL.muted; c.font = F(600, 26); c.fillText('MMR', W - 96, 548);
  } else {
    c.textAlign = 'right'; c.fillStyle = '#fff'; c.font = F(800, 84, true); c.fillText(X.int(s.mvp), W - 96, 502);
    c.fillStyle = COL.muted; c.font = F(600, 26); c.fillText('MVP', W - 96, 548);
  }
  // cifras
  const cells = [[`${s.w}-${s.l}`, X.t('V-D')], [X.pct(s.k ? s.w / s.k : 0), X.t('Victorias')], rec.dm ? [X.int(s.mvp), 'MVP'] : [X.fmtR(s.best ? s.best.rt : 0), X.t('Mejor nota')],
    [X.int(s.g), X.t('Goles')], [X.int(s.as), X.t('Asistencias')], [X.int(s.sv), X.t('Paradas')]];
  const cw = (W - 120 - 2 * 24) / 3;
  cells.forEach(([v, l], i) => {
    const x = 60 + (i % 3) * (cw + 24), y = 606 + Math.floor(i / 3) * 152;
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, x, y, cw, 132, 22); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = F(800, 64, true); c.fillText(v, x + 28, y + 76);
    c.fillStyle = COL.muted; c.font = F(600, 27); c.fillText(l, x + 28, y + 112);
  });
  // lo mejor del mes: mejor partido, mejor racha y mejor día
  const rows = [], b = s.best, d = rec.bestDay, k = rec.streak;
  if (b) rows.push([X.t('Mejor partido'), `${b.gf}-${b.ga} · ${b.st.goals || 0} ${X.t('G')} · ${b.st.assists || 0} ${X.t('A')}${b.mv ? ' · MVP' : ''} · ${X.date(b.t)}`, b.rt, null]);
  if (k && k.n >= 2) rows.push([X.t('Mejor racha'), k.from && k.to && X.day(k.from) !== X.day(k.to) ? `${X.day(k.from)} – ${X.day(k.to)}` : X.day(k.to || k.from), null, X.t('{n} victorias', { n: X.int(k.n) })]);
  if (d) rows.push([X.t('Mejor día'), `${X.day(Date.parse(d.d + 'T12:00:00Z'))} · ${X.t('{n} partidos', { n: X.int(d.k) })} · ${d.w}-${d.l}`, d.avg, null]);
  const y0 = 918, rh = 92, bh = rows.length * rh + 22;
  if (rows.length) { c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, 60, y0, W - 120, bh, 22); c.fill(); }
  rows.forEach(([title, text, rt, val], i) => {
    const y = y0 + 11 + i * rh;
    if (i) { c.fillStyle = COL.line; c.fillRect(92, y, W - 184, 2); }
    c.font = F(800, 32); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(title, 92, y + 42);
    fit(c, text, 92, y + 76, W - 420, 600, 26, 'left', COL.muted);
    if (rt != null) badge(c, rt, W - 96 - 124, y + 15, 124, 62, X.fmtR);
    else if (val) fit(c, val, W - 96, y + 60, 300, 800, 44, 'right', '#3DDC6E', true);
  });
  return cv;
}


// Torneo de EURO Cups (para la web y para que la organización lo publique en sus redes): los tres primeros de la
// clasificación, el mejor jugador y el máximo goleador. o: { T (el torneo, con su x de eurocups.json), label }
export async function tournamentImage(o, X) {
  await loadFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const T = o.T, D = T.x, solo = D.mode === 'solo';
  frame(c, X, o.label);
  await ecLockup(c, W / 2, 128, 76);
  fit(c, String(T.n || '').toLocaleUpperCase(X.loc), W / 2, 282, W - 140, 800, 78, 'center', '#fff', true);
  // podio
  const top = (D.sd || []).slice(0, 3);
  c.font = F(800, 30); c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(X.t(T.st === 'completed' ? 'Clasificación final' : 'Clasificación'), 60, 360);
  top.forEach((r, i) => {
    const y = 384 + i * 128;
    c.fillStyle = i === 0 ? 'rgba(224,168,0,.16)' : 'rgba(255,255,255,.06)'; rr(c, 60, y, W - 120, 112, 24); c.fill();
    c.fillStyle = MEDAL[i]; c.beginPath(); c.arc(116, y + 56, 30, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = F(800, 32); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 116, y + 58); c.textBaseline = 'alphabetic';
    const names = solo ? r[0] : (r[2] || []).filter(Boolean).join(' · ') || r[0];
    fit(c, names, 170, y + 54, W - 120 - 170 - 230, 800, 40);
    c.font = F(600, 24); c.fillStyle = COL.muted; c.textAlign = 'left';
    c.fillText(X.t('{w} victorias y {l} derrotas', { w: r[4], l: r[5] }) + ` · ${r[6]}-${r[7]}`, 170, y + 92);
    c.font = F(800, 52, true); c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(`${r[4]}-${r[5]}`, W - 96, y + 74);
  });
  // mejor jugador y máximo goleador
  const best = (D.pl || [])[0], scorer = [...(D.pl || [])].sort((a, b) => b[6] - a[6] || b[5] - a[5])[0];
  const box = (x, y, w, title, p, right) => {
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(c, x, y, w, 300, 28); c.fill();
    c.font = F(800, 22); c.fillStyle = '#F5B700'; c.textAlign = 'left'; c.fillText(title.toLocaleUpperCase(X.loc), x + 32, y + 52);
    avatar(c, p[1], p[0], x + 32, y + 82, 120);
    fit(c, p[1], x + 32, y + 250, w - 64, 800, 42);
    right(x + w - 32, y + 82);
  };
  const bw = (W - 120 - 24) / 2, by = 790;
  if (best) box(60, by, bw, X.t('Mejor jugador'), best, (rx, ry) => {
    badge(c, best[5], rx - 150, ry + 12, 150, 88, X.fmtR);
    c.font = F(600, 22); c.fillStyle = COL.muted; c.textAlign = 'right'; c.fillText(X.t('nota media en {n} partidos', { n: best[3] }), rx, ry + 136);
  });
  if (scorer && scorer[6]) box(60 + bw + 24, by, bw, X.t('Máximo goleador'), scorer, (rx, ry) => {
    c.font = F(800, 96, true); c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(String(scorer[6]), rx, ry + 92);
    c.font = F(600, 22); c.fillStyle = COL.muted; c.fillText(X.t('goles en {n} partidos', { n: scorer[3] }), rx, ry + 136);
  });
  c.font = F(600, 24); c.fillStyle = COL.muted; c.textAlign = 'center';
  c.fillText(X.t('{n} partidos con las notas de SlapScore · eurocups.live', { n: X.int((D.gm || []).length) }), W / 2, 1160);
  return cv;
}

// ---------- Carta de jugador (serie 1), tipo Tops: 1000×1400 ----------
// o: { n, id, ovr, tier, roleL, tierL, attr: [[etiqueta, valor 0-100 | null]] (orden de C.ATTRS), rows: [[etiqueta, valor]],
//      rk, rankName, mmr, ed }. La media, la rareza y el rol salen de C.cardOf (core.js).
const CW = 1000, CH = 1400;
const CARD_PAL = {
  common: { m: ['#5E4331', '#D6A57A', '#7A5740', '#F0C9A2', '#5E4331'], acc: '#E9B98C', bg: ['#2A1E16', '#120C08'], ink: '#2A1A0E' },
  rare: { m: ['#56677C', '#E9F1FA', '#8496AD', '#FFFFFF', '#56677C'], acc: '#BFD6F0', bg: ['#1A2433', '#0A0F17'], ink: '#14202E' },
  epic: { m: ['#3B1A92', '#B892FF', '#5A2FD0', '#E3D4FF', '#3B1A92'], acc: '#C3A3FF', bg: ['#221640', '#0C0819'], ink: '#1E0E4A' },
  legendary: { m: ['#7A5000', '#FFE28A', '#B07A08', '#FFF4C8', '#7A5000'], acc: '#FFD45C', bg: ['#2D2108', '#110C02'], ink: '#3A2800' },
  mythic: { m: ['#FF6FD8', '#7AA2FF', '#6FF2FF', '#9CFFB0', '#FFE27A', '#FF8A7A', '#FF6FD8'], acc: '#8EF4FF', bg: ['#151B3D', '#06081A'], ink: '#0B1030', holo: true },
};
// números «al azar» pero siempre los mismos para un jugador (destellos de la carta mítica)
function seeded(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h >>>= 0) % 10000) / 10000; }; }
function metal(c, P, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1); P.m.forEach((col, i) => g.addColorStop(i / (P.m.length - 1), col)); return g;
}
// mezcla de dos colores #rrggbb (t de 0 a 1)
function mixHex(a, b, t) { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)).join(',')})`; }
// Imagen del jugador (o.photo) en la ventana de arriba: cubre la ventana, con su zoom y su posición (o.pos: x, y de 0 a 1 y z ≥ 1)
export function photoBox(img, pos, wx, wy, ww, wh) {
  const z = Math.max(1, Math.min(4, (pos && pos.z) || 1)), s = Math.max(ww / img.width, wh / img.height) * z, dw = img.width * s, dh = img.height * s;
  const px = pos && pos.x != null ? pos.x : 0.5, py = pos && pos.y != null ? pos.y : 0.5;
  return { x: wx + (ww - dw) * px, y: wy + (wh - dh) * py, w: dw, h: dh };
}
export const CARD_PHOTO = { x: 26, y: 26, w: CW - 52, h: 700 - 26 };   // ventana de la imagen (coordenadas de la carta)
export async function cardImage(o, X, cv) {
  await loadFonts();
  cv = cv || document.createElement('canvas'); cv.width = CW; cv.height = CH; const c = cv.getContext('2d');
  const P = CARD_PAL[o.tier] || CARD_PAL.common, rnd = seeded(o.id), photo = o.photo || null;
  const rank = await loadImg(X.rankSrc(o.rk));
  c.clearRect(0, 0, CW, CH);
  // marco metálico (en la mítica, tornasolado) y fondo
  c.save(); rr(c, 0, 0, CW, CH, 64); c.clip();
  c.fillStyle = metal(c, P, 0, 0, CW, CH); c.fillRect(0, 0, CW, CH);
  if (!P.holo) { const sh = c.createLinearGradient(0, 0, CW, CH * 0.6); sh.addColorStop(0, 'rgba(255,255,255,.35)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(0.7, 'rgba(0,0,0,.18)'); c.fillStyle = sh; c.fillRect(0, 0, CW, CH); }
  const IX = 26, IY = 26, IW = CW - 52, IH = CH - 52;
  c.save(); rr(c, IX, IY, IW, IH, 44); c.clip();
  const bg = c.createLinearGradient(0, IY, 0, IY + IH); bg.addColorStop(0, P.bg[0]); bg.addColorStop(1, P.bg[1]); c.fillStyle = bg; c.fillRect(IX, IY, IW, IH);
  if (photo) {
    // la imagen arriba, como la foto de un cromo: oscurecida arriba (media y rango) y fundida abajo con el fondo
    const W0 = CARD_PHOTO, b = photoBox(photo, o.pos, W0.x, W0.y, W0.w, W0.h);
    c.save(); c.beginPath(); c.rect(W0.x, W0.y, W0.w, W0.h); c.clip(); c.drawImage(photo, b.x, b.y, b.w, b.h); c.restore();
    const top = c.createLinearGradient(0, IY, 0, IY + 300); top.addColorStop(0, 'rgba(0,0,0,.62)'); top.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = top; c.fillRect(IX, IY, IW, 300);
    const fadeCol = mixHex(P.bg[0], P.bg[1], (W0.y + W0.h - IY) / IH), fade = c.createLinearGradient(0, W0.y + W0.h - 330, 0, W0.y + W0.h);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, fadeCol); c.fillStyle = fade; c.fillRect(IX, W0.y + W0.h - 330, IW, 331);
    const side = c.createLinearGradient(IX, 0, IX + IW, 0); side.addColorStop(0, 'rgba(0,0,0,.35)'); side.addColorStop(0.18, 'rgba(0,0,0,0)'); side.addColorStop(0.82, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = side; c.fillRect(IX, IY, IW, W0.h);
    const glow = c.createRadialGradient(262, 1010, 10, 262, 1010, 380); glow.addColorStop(0, P.acc + '40'); glow.addColorStop(1, P.acc + '00'); c.fillStyle = glow; c.fillRect(IX, 700, IW, IH);
  } else {
    // luz del color de la rareza detrás de la telaraña y el círculo de faceoff de la pista
    const glow = c.createRadialGradient(CW / 2, 680, 20, CW / 2, 680, 520); glow.addColorStop(0, P.acc + '55'); glow.addColorStop(1, P.acc + '00'); c.fillStyle = glow; c.fillRect(IX, IY, IW, IH);
    c.strokeStyle = P.acc + '1F'; c.lineWidth = 8; c.beginPath(); c.arc(CW / 2, 692, 290, 0, Math.PI * 2); c.stroke();
    c.lineWidth = 6; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.beginPath(); c.moveTo(CW / 2 + sx * 70, 692 + sy * 286); c.lineTo(CW / 2 + sx * 70, 692 + sy * 326); c.stroke(); c.beginPath(); c.moveTo(CW / 2 + sx * 286, 692 + sy * 50); c.lineTo(CW / 2 + sx * 326, 692 + sy * 50); c.stroke(); }
  }
  // rayas diagonales muy suaves
  c.strokeStyle = 'rgba(255,255,255,.025)'; c.lineWidth = 2; for (let x = -CH; x < CW; x += 26) { c.beginPath(); c.moveTo(x, IY + IH); c.lineTo(x + CH, IY); c.stroke(); }
  // mítica: destellos
  if (P.holo) for (let i = 0; i < 26; i++) { const x = IX + 30 + rnd() * (IW - 60), y = IY + 30 + rnd() * (IH - 60), s = 4 + rnd() * 10; c.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.5})`; c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill(); }
  c.restore();
  c.strokeStyle = P.acc + '66'; c.lineWidth = 3; rr(c, IX + 12, IY + 12, IW - 24, IH - 24, 34); c.stroke();
  // media y rol
  c.textAlign = 'left'; c.font = F(800, 176, true); c.fillStyle = metal(c, P, 70, 60, 300, 230);
  c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 18; c.shadowOffsetY = 6; c.fillText(String(o.ovr), 72, 214);
  fit(c, o.roleL.toLocaleUpperCase(X.loc), 78, 262, 420, 800, 34, 'left', P.acc);
  // rango
  if (rank) c.drawImage(rank, CW - 78 - 158, 58, 158, 158);
  fit(c, o.rk ? `${o.rankName}${o.mmr != null ? ' · ' + X.int(o.mmr) + ' MMR' : ''}` : X.t('Sin rango'), CW - 80, 254, 380, 700, 28, 'right', o.rk ? '#fff' : COL.muted);
  c.shadowColor = 'transparent';
  const line = (y) => { const ln = c.createLinearGradient(80, 0, CW - 80, 0); ln.addColorStop(0, P.acc + '00'); ln.addColorStop(0.5, P.acc + 'CC'); ln.addColorStop(1, P.acc + '00'); c.fillStyle = ln; c.fillRect(80, y, CW - 160, 3); };
  // telaraña de atributos (centro cx, cy y radio R; t: tamaño de los textos)
  const radar = (cx, cy, R, t) => {
    const n = o.attr.length, pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
    const poly = (f) => { c.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = f(i); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.14)';
    for (const v of [0.25, 0.5, 0.75, 1]) { poly((i) => pt(i, v)); c.stroke(); }
    for (let i = 0; i < n; i++) { const [x, y] = pt(i, 1); c.beginPath(); c.moveTo(cx, cy); c.lineTo(x, y); c.stroke(); }
    const val = (i) => Math.max(0.06, (o.attr[i][1] ?? 0) / 100);
    poly((i) => pt(i, val(i))); c.fillStyle = P.acc + '4D'; c.fill(); c.lineWidth = 6 * t; c.strokeStyle = P.acc; c.lineJoin = 'round'; c.stroke();
    for (let i = 0; i < n; i++) { const [x, y] = pt(i, val(i)); c.beginPath(); c.arc(x, y, 9 * t, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4 * t; c.strokeStyle = P.acc; c.stroke(); }
    for (let i = 0; i < n; i++) {
      const [x, y] = pt(i, 1 + 0.27 / t), [l, v] = o.attr[i], top = i === 0;
      const vy = top ? y - 2 : y + 22 * t, ly = top ? y - 50 * t : y + 52 * t;
      c.font = F(800, Math.round(50 * t), true); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(v == null ? '–' : String(v), x, vy);
      fit(c, l.toLocaleUpperCase(X.loc), x, ly, 200 * t, 800, Math.round(24 * t), 'center', 'rgba(255,255,255,.7)');
    }
  };
  // estadísticas, como en los Tops
  const table = (TX, TY, TW, RH, t) => {
    const rows = o.rows.slice(0, 6);
    c.fillStyle = 'rgba(0,0,0,.28)'; rr(c, TX, TY, TW, RH * rows.length, 22); c.fill();
    c.save(); rr(c, TX, TY, TW, RH * rows.length, 22); c.clip();
    rows.forEach(([l, v], i) => {
      const y = TY + i * RH, base = y + RH / 2 + 11 * t;
      if (i % 2 === 0) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(TX, y, TW, RH); }
      fit(c, l, TX + 24, base, TW - 24 - 130 * t, 700, Math.round(30 * t), 'left', 'rgba(255,255,255,.78)');
      c.font = F(800, Math.round(42 * t), true); c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(v, TX + TW - 24, base + 3 * t);
    });
    c.restore();
    c.strokeStyle = P.acc + '40'; c.lineWidth = 2; rr(c, TX, TY, TW, RH * rows.length, 22); c.stroke();
  };
  if (photo) {
    // nombre sobre la imagen; telaraña a la izquierda y estadísticas a la derecha
    c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 16; fit(c, o.n, CW / 2, 664, 840, 800, 78, 'center', '#fff'); c.shadowColor = 'transparent';
    line(700);
    radar(262, 1010, 128, 0.84);
    table(528, 790, CW - 64 - 528, 68, 0.9);
  } else {
    line(290);
    fit(c, o.n, CW / 2, 372, 840, 800, 78, 'center', '#fff');
    radar(CW / 2, 692, 165, 1);
    table(64, 938, CW - 128, 56, 1);
  }
  // pie: marca, rareza y serie
  const FY = 1326;
  c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, 70, FY - 34, 46, 46, 13); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(93, FY - 11, 13, 7.5, 0, 0, Math.PI * 2); c.fill();
  c.font = F(800, 32); c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText('SlapScore', 128, FY);
  const tl = o.tierL.toLocaleUpperCase(X.loc); c.font = F(800, 26); const tw = c.measureText(tl).width + 44;
  c.fillStyle = metal(c, P, CW / 2 - tw / 2, 0, CW / 2 + tw / 2, 0); rr(c, CW / 2 - tw / 2, FY - 36, tw, 48, 24); c.fill();
  c.fillStyle = P.ink; c.textAlign = 'center'; c.fillText(tl, CW / 2, FY - 3);
  fit(c, o.ed, CW - 70, FY, 250, 600, 24, 'right', 'rgba(255,255,255,.6)');
  // mítica: brillo tornasolado por encima de todo
  if (P.holo) { c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.35; c.fillStyle = metal(c, P, 0, 0, CW, CH); c.fillRect(0, 0, CW, CH); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  c.restore();
  return cv;
}
