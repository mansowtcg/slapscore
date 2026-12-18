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

// ---------- Carta de jugador (serie 1): cromo de hockey de los 90, 1000×1400, siempre en inglés ----------
// Cartulina con borde por rareza (los colores de la pista: blanco, azul de la línea azul, rojo de la línea roja; foil
// dorado y holográfico en las dos más altas), la media dentro de un disco, el nombre en una banda inclinada y, si no hay
// imagen del jugador, la telaraña impresa en tramado sobre el hielo (con marcas de patines distintas para cada jugador).
// o: { n, id, ovr, tier, role, tierL, rk, rankName, mmr, attr: [[label, 0-100 | null]], rows: [[label, value]], ed,
//      photo?: Image, pos?: { x, y, z } }. Todos los textos llegan ya en inglés (app.js).
const CW = 1000, CH = 1400;
const PAPER = '#F3EEE2', BLACK = '#17171C';
const CARD_INK = { common: BLACK, rare: '#1F4FCF', epic: '#CF2E25', legendary: BLACK, mythic: BLACK };
const FOIL = {
  legendary: ['#7C5A10', '#E9C766', '#A57A17', '#FFF1BE', '#B58A26', '#6E4F0C'],
  mythic: ['#F7A8D8', '#A9C1FF', '#9FF2F0', '#C9FFB6', '#FFF0A0', '#FFB9A0', '#E3A8FF'],
};
export const CARD_PHOTO = { x: 64, y: 64, w: CW - 128, h: 760 };   // ventana de la imagen (coordenadas de la carta)
// Skin recortada (o.cut): centrada en pos.x, con la base en pos.y y su zoom (z de 0,6 a 2,5). Por defecto la cabeza
// se sale un poco por encima de la ventana, como en las full art de Pokémon o One Piece.
export function cutBox(img, pos, wx, wy, ww, wh) {
  const z = Math.max(0.6, Math.min(2.5, (pos && pos.z) || 1)), s = Math.min((wh * 1.05) / img.height, (ww * 0.9) / img.width) * z, w = img.width * s, h = img.height * s;
  const px = pos && pos.x != null ? pos.x : 0.5, py = pos && pos.y != null ? pos.y : 0.5, bottom = wy + wh + 24 + (py - 0.5) * wh * 0.8;
  return { x: wx + ww * px - w / 2, y: bottom - h, w, h };
}
// números «al azar» pero siempre los mismos para un jugador (grano del papel, marcas de patines)
function seeded(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h >>>= 0) % 10000) / 10000; }; }
function foil(c, stops, x0, y0, x1, y1) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col)); return g; }
// Imagen del jugador en la ventana: la cubre, con su zoom y su posición (pos: x, y de 0 a 1 y z ≥ 1)
export function photoBox(img, pos, wx, wy, ww, wh) {
  const z = Math.max(1, Math.min(4, (pos && pos.z) || 1)), s = Math.max(ww / img.width, wh / img.height) * z, dw = img.width * s, dh = img.height * s;
  const px = pos && pos.x != null ? pos.x : 0.5, py = pos && pos.y != null ? pos.y : 0.5;
  return { x: wx + (ww - dw) * px, y: wy + (wh - dh) * py, w: dw, h: dh };
}
// Pegatina troquelada (los recortes de los cromos Topps): la skin con un borde blanco, un filo del color de la rareza
// (foil en las dos más altas) y una línea de tinta, y su sombra impresa en tramado. Se calcula una vez por imagen y
// tamaño con la distancia de cada píxel al jugador (transformada de distancia exacta de Felzenszwalb y Huttenlocher).
// Antes se suaviza la silueta (apertura: lo más fino que unos pocos píxeles, como un trozo de fondo que se coló en el
// recorte, se quita) para que el troquel sea limpio. Por donde la captura corta al jugador (casi siempre por abajo) no
// se pone borde: ahí parece que sigue por detrás.
const STK = new WeakMap(), ST = { w: 12, t: 19, k: 22.5, dx: 13, dy: 15 };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function edt1(g, n, out, v, z) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; out[q] = (q - v[k]) * (q - v[k]) + g[v[k]]; }
}
// q < 1: a menos resolución (y luego ampliada), para que el editor vaya fluido mientras se cambia el zoom
function sticker(img, bw, bh, tier, q = 1) {
  const w = Math.max(1, Math.round(bw * q)), h = Math.max(1, Math.round(bh * q)), key = `${w}x${h}:${tier}:${q}`;
  let m = STK.get(img); if (!m) STK.set(img, (m = new Map()));
  if (m.has(key)) return m.get(key);
  if (m.size > 8) m.clear();
  const SW = ST.w * q, STt = ST.t * q, SK = ST.k * q;
  const P = Math.ceil(SK) + 3, Wp = w + 2 * P, Hp = h + 2 * P, N = Wp * Hp;
  const mk = () => { const k = document.createElement('canvas'); k.width = Wp; k.height = Hp; return k; };
  const tc = mk(), tx = tc.getContext('2d', { willReadFrequently: true }); tx.drawImage(img, P, P, w, h);
  const A = tx.getImageData(0, 0, Wp, Hp).data;
  // ¿la captura corta al jugador por algún lado? (de verdad: un palo o un trozo de fondo que toca el borde no cuenta)
  const edge = (x0, y0, dx, dy, len) => { let k = 0; for (let i = 0; i < len; i++) if (A[((y0 + dy * i) * Wp + x0 + dx * i) * 4 + 3] > 128) k++; return k > len * 0.12; };
  const cB = edge(P, P + h - 1, 1, 0, w), cT = edge(P, P, 1, 0, w), cL = edge(P, P, 0, 1, h), cR = edge(P + w - 1, P, 0, 1, h);
  // distancias al cuadrado (columnas y luego filas)
  const L = Math.max(Wp, Hp), g = new Float64Array(L), o = new Float64Array(L), v = new Int32Array(L), z = new Float64Array(L + 1);
  const edt2 = (D) => {
    for (let x = 0; x < Wp; x++) { for (let y = 0; y < Hp; y++) g[y] = D[y * Wp + x]; edt1(g, Hp, o, v, z); for (let y = 0; y < Hp; y++) D[y * Wp + x] = o[y]; }
    for (let y = 0; y < Hp; y++) { const r = y * Wp; for (let x = 0; x < Wp; x++) g[x] = D[r + x]; edt1(g, Wp, o, v, z); for (let x = 0; x < Wp; x++) D[r + x] = o[x]; }
  };
  // dentro del jugador (por los lados que corta la captura, se alarga hacia fuera para no redondearlos)
  const inside = (x, y) => {
    if (cB && y > P + h - 1) y = P + h - 1; if (cT && y < P) y = P;
    if (cR && x > P + w - 1) x = P + w - 1; if (cL && x < P) x = P;
    return A[(y * Wp + x) * 4 + 3] > 127;
  };
  // apertura de radio r0: erosionar (lo que está a más de r0 del fondo) y volver a crecer r0
  const r0 = Math.max(2, Math.min(12, Math.round(Math.max(w, h) * 0.011)));
  const D = new Float64Array(N);
  for (let y = 0, i = 0; y < Hp; y++) for (let x = 0; x < Wp; x++, i++) D[i] = inside(x, y) ? 1e20 : 0;
  edt2(D);
  for (let i = 0; i < N; i++) D[i] = D[i] > r0 * r0 ? 0 : 1e20;
  edt2(D);
  // ahora la distancia de cada píxel a la silueta suavizada es √D − r0
  // colores: blanco papel, el filo de la rareza (foil: degradado en diagonal) y tinta
  const W0 = [255, 253, 247], K0 = rgb(BLACK), foilC = FOIL[tier] ? FOIL[tier].map(rgb) : null, T0 = rgb(CARD_INK[tier] || BLACK);
  const tAt = (x, y) => { if (!foilC) return T0; const u = Math.max(0, Math.min(1, (x / Wp) * 0.6 + (y / Hp) * 0.4)) * (foilC.length - 1), i = Math.min(foilC.length - 2, u | 0), f = u - i, a = foilC[i], b = foilC[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  const S0 = foilC ? K0 : T0, cl = (n) => (n < 0 ? 0 : n > 1 ? 1 : n);
  const fr = new ImageData(Wp, Hp), sh = new ImageData(Wp, Hp), F = fr.data, H = sh.data, sp = 9 * q, dr = 3.4 * q;
  for (let y = 0; y < Hp; y++) {
    if ((cB && y > P + h - 1) || (cT && y < P)) continue;
    const row = Math.floor(y / sp), cy = row * sp + sp / 2, ox = row % 2 ? sp / 2 : 0;
    for (let x = 0; x < Wp; x++) {
      if ((cL && x < P) || (cR && x > P + w - 1)) continue;
      const i = y * Wp + x, d = Math.max(0, Math.sqrt(D[i]) - r0); if (d > SK + 1) continue;
      const aK = cl(SK + 0.5 - d), aT = cl(STt + 0.5 - d), aW = cl(SW + 0.5 - d), T = tAt(x, y), j = i * 4;
      for (let ch = 0; ch < 3; ch++) { const t = K0[ch] + (T[ch] - K0[ch]) * aT; F[j + ch] = t + (W0[ch] - t) * aW; }
      F[j + 3] = aK * 255;
      // sombra: la misma silueta, en puntos de imprenta
      const cx = Math.floor((x - ox) / sp) * sp + ox + sp / 2, cov = cl(dr + 0.5 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy));
      H[j] = S0[0]; H[j + 1] = S0[1]; H[j + 2] = S0[2]; H[j + 3] = aK * cov * 235;
    }
  }
  // el jugador, sin lo que quedó fuera de la silueta suavizada
  const pl = tx.getImageData(0, 0, Wp, Hp), Q = pl.data;
  for (let i = 0; i < N; i++) { if (!Q[i * 4 + 3]) continue; const d = Math.max(0, Math.sqrt(D[i]) - r0); if (d > 0.5) Q[i * 4 + 3] *= cl(2.5 - d); }
  tx.putImageData(pl, 0, 0);
  const cv = mk(), cx = cv.getContext('2d'); cx.putImageData(fr, 0, 0);
  // encima, con un poco más de contraste y color para que salte del papel
  cx.filter = 'saturate(1.12) contrast(1.06)'; cx.drawImage(tc, 0, 0); cx.filter = 'none';
  const sc = mk(); sc.getContext('2d').putImageData(sh, 0, 0);
  const r = { cv, sh: sc, P: P / q, W: Wp / q, H: Hp / q, cutB: cB };
  m.set(key, r); return r;
}
// texto en versalitas con espacio entre letras
function caps(c, txt, x, y, size, color, align = 'left', weight = 800, track = 0.08, maxW = 9999) {
  let s = size; c.font = F(weight, s, true);
  const w = () => c.measureText(txt).width + track * s * (txt.length - 1);
  while (s > 10 && w() > maxW) { s -= 1; c.font = F(weight, s, true); }
  c.fillStyle = color; c.textAlign = 'left';
  let cx = align === 'center' ? x - w() / 2 : align === 'right' ? x - w() : x;
  for (const ch of txt) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + track * s; }
}
export async function cardImage(o, X, cv) {
  await loadFonts();
  cv = cv || document.createElement('canvas'); cv.width = CW; cv.height = CH; const c = cv.getContext('2d');
  const tier = o.tier in CARD_INK ? o.tier : 'common', ink = CARD_INK[tier], fl = FOIL[tier] || null, rnd = seeded(o.id), photo = o.photo || null, cut = !!(photo && o.cut);
  const rank = await loadImg(X.rankSrc(o.rk));
  c.clearRect(0, 0, CW, CH);
  c.save(); rr(c, 0, 0, CW, CH, 34); c.clip();
  // borde: cartulina (común), tinta azul o roja, o foil
  c.fillStyle = fl ? foil(c, fl, 0, 0, CW, CH) : tier === 'common' ? PAPER : ink; c.fillRect(0, 0, CW, CH);
  // trama fina de impresión sobre el borde (y en el foil, vetas de brillo)
  c.strokeStyle = fl ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.06)'; c.lineWidth = fl ? 3 : 1.5;
  for (let x = -CH; x < CW; x += fl ? 17 : 9) { c.beginPath(); c.moveTo(x, CH); c.lineTo(x + CH, 0); c.stroke(); }
  // cartulina
  const PX = 34, PY = 34, PW = CW - 68, PH = CH - 68;
  c.fillStyle = PAPER; rr(c, PX, PY, PW, PH, 16); c.fill();
  c.save(); rr(c, PX, PY, PW, PH, 16); c.clip();
  for (let i = 0; i < 4200; i++) { c.fillStyle = `rgba(60,45,20,${0.03 + rnd() * 0.07})`; c.fillRect(PX + rnd() * PW, PY + rnd() * PH, 1.6, 1.6); }
  c.restore();
  c.strokeStyle = BLACK; c.lineWidth = 2; rr(c, PX + 8, PY + 8, PW - 16, PH - 16, 10); c.stroke();
  // ventana: la imagen del jugador o el hielo con la telaraña
  const Wn = CARD_PHOTO, cb = cut ? cutBox(photo, o.pos, Wn.x, Wn.y, Wn.w, Wn.h) : null;
  c.save(); c.beginPath(); c.rect(Wn.x, Wn.y, Wn.w, Wn.h); c.clip();
  if (photo && !cut) {
    const b = photoBox(photo, o.pos, Wn.x, Wn.y, Wn.w, Wn.h); c.drawImage(photo, b.x, b.y, b.w, b.h);
    const sh = c.createLinearGradient(0, Wn.y, 0, Wn.y + 240); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(Wn.x, Wn.y, Wn.w, 240);
  } else {
    c.fillStyle = '#E8F0F6'; c.fillRect(Wn.x, Wn.y, Wn.w, Wn.h);
    // marcas de patines (las de cada jugador)
    c.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const cx = Wn.x + rnd() * Wn.w, cy = Wn.y + rnd() * Wn.h, r = 120 + rnd() * 700, a = rnd() * Math.PI * 2, len = 0.08 + rnd() * 0.25;
      c.strokeStyle = `rgba(120,150,180,${0.12 + rnd() * 0.22})`; c.lineWidth = 0.8 + rnd() * 1.8; c.beginPath(); c.arc(cx, cy, r, a, a + len); c.stroke();
    }
    if (cut) {
      // detrás de la skin, rayos de acción desde el jugador (los fondos de los cromos y de las cartas de anime) y un
      // círculo de puntos de imprenta que se hacen pequeños hacia fuera
      const hx = cb.x + cb.w / 2, hy = Math.max(Wn.y + 160, Math.min(Wn.y + Wn.h - 200, cb.y + cb.h * 0.36)), RAYS = 36, far = 1500;
      c.fillStyle = fl ? foil(c, fl, Wn.x, Wn.y, Wn.x + Wn.w, Wn.y + Wn.h) : ink; c.globalAlpha = fl ? 0.3 : ink === BLACK ? 0.07 : 0.11;
      for (let i = 0; i < RAYS; i += 2) {
        const a0 = (i / RAYS) * Math.PI * 2 + 0.06, a1 = ((i + 1) / RAYS) * Math.PI * 2 + 0.06;
        c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.cos(a0) * far, hy + Math.sin(a0) * far); c.lineTo(hx + Math.cos(a1) * far, hy + Math.sin(a1) * far); c.closePath(); c.fill();
      }
      const HR = Math.max(250, Math.min(380, cb.w * 0.62));
      c.fillStyle = ink; c.globalAlpha = ink === BLACK ? 0.5 : 0.7;
      for (let y = hy - HR, row = 0; y < hy + HR; y += 16, row++) for (let x = hx - HR + (row % 2 ? 8 : 0); x < hx + HR; x += 16) {
        const d = Math.hypot(x - hx, y - hy) / HR; if (d >= 1) continue;
        c.beginPath(); c.arc(x, y, 6.5 * Math.pow(1 - d, 0.7), 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
    }
  }
  if (!photo) {
    // línea roja central y círculo de faceoff
    c.fillStyle = 'rgba(207,46,37,.38)'; c.fillRect(Wn.x, 446, Wn.w, 10);
    c.strokeStyle = 'rgba(207,46,37,.7)'; c.lineWidth = 6; c.beginPath(); c.arc(CW / 2, 451, 222, 0, Math.PI * 2); c.stroke();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.beginPath(); c.moveTo(CW / 2 + sx * 70, 451 + sy * 211); c.lineTo(CW / 2 + sx * 70, 451 + sy * 246); c.stroke(); }
    c.fillStyle = 'rgba(207,46,37,.8)'; c.beginPath(); c.arc(CW / 2, 451, 13, 0, Math.PI * 2); c.fill();
  }
  c.restore();
  c.strokeStyle = BLACK; c.lineWidth = 4; c.strokeRect(Wn.x, Wn.y, Wn.w, Wn.h);
  if (cut) {
    // la skin como pegatina troquelada, con su sombra en tramado; por arriba se sale del marco
    const b = cb, S = sticker(photo, b.w, b.h, tier, o.fast ? 0.5 : 1), x0 = Math.round(b.x - S.P), y0 = Math.round(b.y - S.P);
    if (!S.cutB) { c.save(); c.beginPath(); c.rect(Wn.x, Wn.y, Wn.w, Wn.h); c.clip(); c.fillStyle = 'rgba(20,40,70,.25)'; c.beginPath(); c.ellipse(b.x + b.w / 2, b.y + b.h - b.h * 0.02, b.w * 0.36, Math.max(10, b.h * 0.03), 0, 0, Math.PI * 2); c.fill(); c.restore(); }
    // (si la captura lo corta por abajo, la sombra también acaba ahí)
    c.save(); c.beginPath(); c.rect(Wn.x + 2, 0, Wn.w - 4, Math.min(Wn.y + Wn.h - 2, S.cutB ? b.y + b.h : Infinity)); c.clip();
    c.globalAlpha = 0.9; c.drawImage(S.sh, x0 + ST.dx, y0 + ST.dy, S.W, S.H); c.globalAlpha = 1;
    c.restore();
    c.save(); c.beginPath(); c.rect(Wn.x + 2, 0, Wn.w - 4, Wn.y + Wn.h - 2); c.clip();
    c.drawImage(S.cv, x0, y0, S.W, S.H);
    // impreso en la misma cartulina: su grano por encima
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(60,45,20,${0.04 + rnd() * 0.08})`; c.fillRect(Wn.x + rnd() * Wn.w, rnd() * (Wn.y + Wn.h), 1.6, 1.6); }
    c.restore();
  }
  // telaraña impresa: anillos finos, relleno en tramado de puntos y contorno de tinta
  const radar = (cx, cy, R, t, onIce) => {
    const n = o.attr.length, pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v]; };
    const poly = (f) => { c.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = f(i); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
    c.lineWidth = 2; c.strokeStyle = 'rgba(23,23,28,.28)';
    for (const v of [0.25, 0.5, 0.75, 1]) { poly((i) => pt(i, v)); c.stroke(); }
    for (let i = 0; i < n; i++) { const [x, y] = pt(i, 1); c.beginPath(); c.moveTo(cx, cy); c.lineTo(x, y); c.stroke(); }
    const val = (i) => Math.max(0.06, (o.attr[i][1] ?? 0) / 100);
    c.save(); poly((i) => pt(i, val(i))); c.clip();
    c.fillStyle = onIce ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.4)'; c.fillRect(cx - R, cy - R, R * 2, R * 2);
    c.fillStyle = ink; const sp = 11 * t;
    for (let y = cy - R, row = 0; y < cy + R; y += sp, row++) for (let x = cx - R + (row % 2 ? sp / 2 : 0); x < cx + R; x += sp) { c.beginPath(); c.arc(x, y, 3.3 * t, 0, Math.PI * 2); c.fill(); }
    c.restore();
    poly((i) => pt(i, val(i))); c.lineWidth = 6 * t; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke();
    for (let i = 0; i < n; i++) { const [x, y] = pt(i, val(i)); c.beginPath(); c.arc(x, y, 9 * t, 0, Math.PI * 2); c.fillStyle = PAPER; c.fill(); c.lineWidth = 4 * t; c.strokeStyle = ink; c.stroke(); }
    for (let i = 0; i < n; i++) {
      const [x, y] = pt(i, 1 + 0.3 / t), [l, v] = o.attr[i], top = i === 0;
      const vy = top ? y - 4 : y + 22 * t, ly = top ? y - 54 * t : y + 50 * t;
      c.font = F(800, Math.round(54 * t), true); c.fillStyle = BLACK; c.textAlign = 'center'; c.fillText(v == null ? '–' : String(v), x, vy);
      caps(c, l.toUpperCase(), x, ly, Math.round(21 * t), 'rgba(23,23,28,.7)', 'center', 800, 0.1, 190 * t);
    }
  };
  if (!photo) radar(CW / 2, 451, 190, 1, true);
  // la media, dentro de un disco de hockey visto desde arriba
  const puck = (cx, cy, rx) => {
    const ry = rx * 0.5, th = rx * 0.36;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(cx + 8, cy + th + 14, rx, ry, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0B0B0E'; c.beginPath(); c.ellipse(cx, cy + th, rx, ry, 0, 0, Math.PI); c.lineTo(cx - rx, cy); c.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true); c.closePath(); c.fill();
    // canto moleteado, como el de un disco de verdad
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 2;
    for (let a = 0.08; a < Math.PI - 0.05; a += 0.075) { const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry; c.beginPath(); c.moveTo(x, y + th * 0.22); c.lineTo(x, y + th * 0.8); c.stroke(); }
    c.fillStyle = '#26262D'; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, rx - 12, ry - 6, 0, 0, Math.PI * 2); c.stroke();
    c.save(); c.translate(cx, cy + 4); c.scale(1, 0.62); c.font = F(800, Math.round(rx * 1.02), true); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = fl ? foil(c, fl, -rx, -rx / 2, rx, rx / 2) : '#FFFFFF'; c.fillText(String(o.ovr), 0, 4); c.restore(); c.textBaseline = 'alphabetic';
  };
  puck(196, 150, 118);
  // rol: etiqueta negra inclinada bajo el disco
  c.save(); c.translate(84, 258); c.transform(1, 0, -0.2, 1, 0, 0); c.font = F(800, 30, true); const rl = o.role.toUpperCase(), rw = c.measureText(rl).width + 0.1 * 30 * rl.length + 36;
  c.fillStyle = BLACK; c.fillRect(0, 0, rw, 46); c.restore();
  caps(c, rl, 104, 292, 30, '#FFFFFF', 'left', 800, 0.1);
  // rango: pegatina redonda arriba a la derecha
  const sx = CW - 150, sy = 152;
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.arc(sx + 5, sy + 7, 82, 0, Math.PI * 2); c.fill();
  c.fillStyle = PAPER; c.beginPath(); c.arc(sx, sy, 82, 0, Math.PI * 2); c.fill(); c.strokeStyle = BLACK; c.lineWidth = 4; c.stroke();
  if (rank) c.drawImage(rank, sx - 60, sy - 64, 120, 120);
  else caps(c, 'UNRANKED', sx, sy + 8, 22, BLACK, 'center', 800, 0.08, 140);
  if (o.rk) { c.save(); c.translate(sx, sy + 82); c.font = F(800, 26, true); const mt = `${o.rankName.toUpperCase()}${o.mmr != null ? ' · ' + o.mmr : ''}`, mw = c.measureText(mt).width + 0.08 * 26 * mt.length + 30; c.fillStyle = BLACK; c.fillRect(-mw / 2, 0, mw, 40); c.restore(); caps(c, `${o.rankName.toUpperCase()}${o.mmr != null ? ' · ' + o.mmr : ''}`, sx, sy + 111, 26, '#FFFFFF', 'center', 800, 0.08, 300); }
  // nombre: banda inclinada que cruza el pie de la ventana
  const by0 = Wn.y + Wn.h - 40, ang = -0.045;
  c.save(); c.translate(PX, by0); c.rotate(ang);
  // con la skin: la banda le hace sombra al jugador, que queda por detrás
  if (cut) { const gs = c.createLinearGradient(0, -34, 0, 0); gs.addColorStop(0, 'rgba(0,0,0,0)'); gs.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = gs; c.fillRect(-10, -34, PW + 40, 34); }
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(6, 10, PW + 40, 112);
  c.fillStyle = fl ? foil(c, fl, 0, 0, PW, 110) : tier === 'common' ? BLACK : ink; c.fillRect(-10, 0, PW + 40, 112);
  c.fillStyle = fl ? BLACK : PAPER; c.fillRect(-10, 112, PW + 40, 6);
  c.transform(1, 0, -0.18, 1, 0, 0);
  let fs = 92; c.font = F(800, fs, true); const nm = o.n.toUpperCase();
  while (fs > 40 && c.measureText(nm).width > PW - 200) { fs -= 2; c.font = F(800, fs, true); }
  c.fillStyle = fl ? BLACK : '#FFFFFF'; c.textAlign = 'left'; c.fillText(nm, 70, 56 + fs * 0.36);
  c.restore();
  caps(c, `${o.title ? String(o.title).toUpperCase() + '  ·  ' : ''}NO. ${o.id}`, CW - 84, by0 + 96 + (CW - 84 - PX) * ang, 20, fl ? 'rgba(23,23,28,.75)' : 'rgba(255,255,255,.75)', 'right', 700, 0.12);
  // estadísticas con puntos guía, como el reverso de los cromos
  const stats = (x, y, w, rh, t) => {
    caps(c, 'AVERAGES', x, y, Math.round(22 * t), ink === BLACK ? 'rgba(23,23,28,.6)' : ink, 'left', 800, 0.18);
    c.fillStyle = BLACK; c.fillRect(x, y + 12 * t, w, 3);
    o.rows.slice(0, 6).forEach(([l, v], i) => {
      const ry = y + 12 * t + rh * (i + 1);
      c.font = F(800, Math.round(46 * t), true); c.textAlign = 'right'; c.fillStyle = BLACK; c.fillText(v, x + w, ry);
      const vw = c.measureText(v).width;
      caps(c, l.toUpperCase(), x, ry - 2, Math.round(26 * t), BLACK, 'left', 700, 0.06, w - vw - 60);
      c.font = F(700, Math.round(26 * t), true); const lw = c.measureText(l.toUpperCase()).width + 0.06 * 26 * t * l.length;
      c.fillStyle = 'rgba(23,23,28,.45)'; for (let dx = x + Math.min(lw, w - vw - 60) + 14; dx < x + w - vw - 14; dx += 11) { c.beginPath(); c.arc(dx, ry - 8, 2, 0, Math.PI * 2); c.fill(); }
      if (i < 5) { c.fillStyle = 'rgba(23,23,28,.12)'; c.fillRect(x, ry + 16 * t, w, 1.5); }
    });
  };
  if (photo) { radar(250, 1118, 100, 0.75, false); stats(486, 936, CW - 84 - 486, 55, 0.86); }
  else stats(84, 940, CW - 168, 52, 1);
  // pie
  const FY = CH - 66;
  c.fillStyle = BLACK; c.fillRect(84, FY - 42, CW - 168, 2);
  c.fillStyle = BLACK; c.beginPath(); c.ellipse(100, FY - 12, 16, 8, 0, 0, Math.PI * 2); c.fill(); c.fillRect(84, FY - 12, 32, 7); c.beginPath(); c.ellipse(100, FY - 5, 16, 8, 0, 0, Math.PI * 2); c.fill();
  caps(c, 'SLAPSCORE', 128, FY, 26, BLACK, 'left', 800, 0.12);
  const tl = `★ ${o.tierL.toUpperCase()}`;
  if (fl) { c.font = F(800, 26, true); const tw = c.measureText(tl).width + 0.14 * 26 * tl.length + 36; c.fillStyle = foil(c, fl, CW / 2 - tw / 2, 0, CW / 2 + tw / 2, 0); c.fillRect(CW / 2 - tw / 2, FY - 30, tw, 40); }
  caps(c, tl, CW / 2, FY, 26, fl ? BLACK : ink, 'center', 800, 0.14);
  caps(c, o.ed.toUpperCase(), CW - 84, FY, 22, 'rgba(23,23,28,.7)', 'right', 700, 0.1);
  // holográfica: un brillo tornasolado muy suave por encima
  if (tier === 'mythic') { c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.4; c.fillStyle = foil(c, FOIL.mythic, 0, 0, CW, CH); c.fillRect(0, 0, CW, CH); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  c.restore();
  return cv;
}
