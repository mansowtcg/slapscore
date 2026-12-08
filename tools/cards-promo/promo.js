// Vídeo promo de las cartas (assets/promo/cards-promo.mp4). Cómo se hizo: las cartas se exportan desde la web (mansow
// con y sin skin, y una de cada rareza) a _promo/assets/ junto con la captura, su recorte y el logo; esta página se
// abre servida desde la web (por las fuentes) y cada fotograma sale de window.batch(a, b) en JPEG, que ffmpeg junta
// en un .mp4 por escena (libx264, 30 fps) y luego en uno. Versión web: 720×900, crf 27; la música y los efectos salen de audio.py (con window.SFX), +faststart.
// SlapScore — vídeo promo de las cartas de jugador (1080×1350, 30 fps, 33 s, a 120 BPM: un tiempo = 0,5 s).
// Cada fotograma se dibuja con draw(t); window.SFX es la lista de efectos de sonido, con los mismos tiempos.
const W = 1080, H = 1350, FPS = 30, DUR = 33;
const cv = document.getElementById('c'), c = cv.getContext('2d');
const INK = '#17171C', PAPER = '#F3EEE2', RED = '#CF2E25', BLUE = '#1F4FCF', SITE = '#374DF5', SITE2 = '#2A3CC9';
const GOLD = ['#7C5A10', '#E9C766', '#A57A17', '#FFF1BE', '#B58A26', '#6E4F0C'];
const HOLO = ['#F7A8D8', '#A9C1FF', '#9FF2F0', '#C9FFB6', '#FFF0A0', '#FFB9A0', '#E3A8FF'];
const F = (w, s, cond = true) => `${w} ${s}px ${cond ? '"Sofia Sans Condensed", ' : ''}"Sofia Sans", sans-serif`;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const E = {
  o3: (x) => 1 - Math.pow(1 - x, 3),
  o5: (x) => 1 - Math.pow(1 - x, 5),
  i3: (x) => x * x * x,
  io3: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  back: (x) => { const k = 1.70158, k3 = k + 1; return 1 + k3 * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2); },
};
const load = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
const A = {};
const gradient = (stops, x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
function rrect(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- tiempos (s) ----------
const T = { s1: 0, s2: 4, s3: 10, s4: 19, s5: 27, end: DUR };
const TIERS = [
  { img: 'common', name: 'COMMON', bg: () => PAPER, word: 'rgba(23,23,28,.07)', sub: 'OVR UNDER 62', t0: 10 },
  { img: 'rare', name: 'RARE', bg: () => BLUE, word: 'rgba(255,255,255,.09)', sub: 'OVR 62+', t0: 11.5 },
  { img: 'mansow', name: 'EPIC', bg: () => RED, word: 'rgba(255,255,255,.1)', sub: 'OVR 75+', t0: 13 },
  { img: 'legendary', name: 'LEGENDARY', bg: () => gradient(GOLD, 0, 0, W, H), word: 'rgba(23,23,28,.1)', sub: 'OVR 85+', t0: 14.5 },
  { img: 'mythic', name: 'MYTHIC', bg: () => gradient(HOLO, 0, 0, W, H), word: 'rgba(23,23,28,.09)', sub: 'OVR 92+ · TOP 3% OF PLAYERS', t0: 16 },
];
// efectos de sonido: [tiempo, tipo, volumen, panorama (-1 izquierda, 1 derecha)]
const SFX = [
  [0.5, 'pop', 0.7, 0], [0.75, 'tick', 0.5, 0], [0.86, 'whoosh', 0.7, -0.3], [1.0, 'impact', 1, 0], [1.36, 'whoosh', 0.6, 0.3], [1.5, 'impact', 1, 0], [2.02, 'stamp', 0.9, 0],
  [3.45, 'whoosh', 0.8, 0],
  [3.95, 'flutter', 0.8, 0], [4.72, 'thud', 0.9, 0], [4.4, 'tick', 0.5, 0], [4.6, 'impact', 0.6, 0], [5.3, 'ting', 0.6, 0.2],
  [5.5, 'pop', 0.6, -0.5], [6.0, 'pop', 0.6, 0.5], [6.5, 'pop', 0.6, 0.5], [7.0, 'pop', 0.6, -0.5], [7.5, 'pop', 0.6, 0.5], [8.0, 'tick', 0.5, 0],
  [9.5, 'whoosh', 0.8, -0.4],
  [10.05, 'pop', 0.5, 0],
  ...TIERS.flatMap((x, i) => [[x.t0 - 0.12, 'whoosh', 0.75, 0.4], [x.t0 + 0.08, i === 4 ? 'impact' : 'hit', i === 4 ? 1 : 0.8, 0], [x.t0 + 0.22, 'stamp', 0.6, 0], ...(i >= 3 ? [[x.t0 + 0.6, 'ting', 0.7, 0]] : []), ...(i < 4 ? [[x.t0 + 1.25, 'whoosh', 0.5, -0.4]] : [])]),
  [16.4, 'sparkle', 0.7, 0],
  [18.6, 'whoosh', 0.8, 0],
  [19.05, 'impact', 0.8, 0], [19.3, 'whoosh', 0.6, -0.5], [19.5, 'whoosh', 0.6, 0.5], [20.3, 'pop', 0.6, -0.4], [20.5, 'scan', 0.8, -0.3],
  [22.7, 'lift', 0.7, -0.3], [23.2, 'whoosh', 0.8, 0], [24.0, 'impact', 1, 0.2], [24.02, 'sparkle', 0.6, 0.2], [24.8, 'whoosh', 0.45, 0], [25.3, 'pop', 0.6, 0],
  [26.6, 'whoosh', 0.7, 0],
  [27.0, 'impact', 1, 0], [27.3, 'flutter', 0.6, 0], [27.65, 'stamp', 0.8, 0], [28.2, 'impact', 0.8, 0], [28.5, 'pop', 0.7, -0.3], [29.0, 'tick', 0.5, 0], [29.6, 'ting', 0.6, 0],
];

// ---------- piezas ----------
let GR;
function makeGrain() {
  GR = document.createElement('canvas'); GR.width = W; GR.height = H; const g = GR.getContext('2d');
  for (let i = 0; i < 26000; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * W, rnd() * H, 1.8, 1.8); }
}
function rays(cx, cy, fill, alpha, rot, n = 32) {
  c.save(); c.globalAlpha = alpha; c.fillStyle = fill;
  for (let i = 0; i < n; i += 2) {
    const a0 = rot + (i / n) * Math.PI * 2, a1 = rot + ((i + 1) / n) * Math.PI * 2;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a0) * 2400, cy + Math.sin(a0) * 2400); c.lineTo(cx + Math.cos(a1) * 2400, cy + Math.sin(a1) * 2400); c.closePath(); c.fill();
  }
  c.restore();
}
function halftone(cx, cy, R, fill, alpha, sp = 22, dmax = 9) {
  c.save(); c.globalAlpha = alpha; c.fillStyle = fill;
  for (let y = cy - R, row = 0; y < cy + R; y += sp, row++) for (let x = cx - R + (row % 2 ? sp / 2 : 0); x < cx + R; x += sp) {
    const d = Math.hypot(x - cx, y - cy) / R; if (d >= 1) continue;
    c.beginPath(); c.arc(x, y, dmax * Math.pow(1 - d, 0.8), 0, Math.PI * 2); c.fill();
  }
  c.restore();
}
function trackedW(s, size, track) { c.font = F(800, size); let w = 0; for (const ch of s) w += c.measureText(ch).width + track * size; return w - track * size; }
function tracked(s, x, y, size, fill, track = 0.08, align = 'center', weight = 800) {
  c.font = F(weight, size); const w = trackedW(s, size, track); c.font = F(weight, size);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x; c.fillStyle = fill; c.textAlign = 'left';
  for (const ch of s) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + track * size; }
  return w;
}
function band(text, cx, cy, size, bg, fg, p, ang = -0.05, opt = {}) {
  if (p <= 0) return 0;
  c.font = F(800, size); const tw = c.measureText(text).width + size * 0.12, pad = opt.pad ?? size * 0.42, bw = tw + pad * 2, bh = size * 1.02;
  c.save(); c.translate(cx, cy); c.rotate(ang);
  const k = E.o5(p), x0 = -bw / 2;
  if (opt.shadow !== false) { c.fillStyle = opt.shadowCol || 'rgba(0,0,0,.55)'; c.fillRect(x0 + 12, -bh / 2 + 14, bw * k, bh); }
  c.beginPath(); c.rect(x0, -bh / 2, bw * k, bh); c.clip();
  c.fillStyle = typeof bg === 'function' ? bg(bw, bh) : bg; c.fillRect(x0, -bh / 2, bw, bh);
  c.translate(lerp(-size * 0.6, 0, k), 0); c.transform(1, 0, -0.18, 1, 0, 0);
  c.font = F(800, size); c.textAlign = 'center'; c.fillStyle = typeof fg === 'function' ? fg(bw, bh) : fg; c.fillText(text, 0, size * 0.355);
  c.restore();
  return bw;
}
function tag(text, cx, cy, size, bg, fg, scale = 1, ang = 0, track = 0.1) {
  if (scale <= 0) return;
  const tw = trackedW(text, size, track), bw = tw + size * 1.0, bh = size * 1.5;
  c.save(); c.translate(cx, cy); c.rotate(ang); c.scale(scale, scale);
  c.fillStyle = bg; c.fillRect(-bw / 2, -bh / 2, bw, bh);
  tracked(text, 0, size * 0.36, size, fg, track);
  c.restore();
}
function card(img, x, y, s, rot = 0, flip = 0, glare = null, shadow = 1, glareCol = 'rgba(255,255,255,.75)') {
  const fx = Math.max(0.02, Math.cos(flip));
  c.save(); c.translate(x, y); c.rotate(rot);
  c.save();
  if (shadow > 0) { c.shadowColor = `rgba(0,0,0,${0.55 * shadow})`; c.shadowBlur = 90 * s; c.shadowOffsetX = 0; c.shadowOffsetY = 46 * s; }
  c.scale(s * fx, s); c.drawImage(img, -500, -700, 1000, 1400);
  c.restore();
  if (glare != null && glare > -1 && glare < 1) {
    c.save(); c.scale(s * fx, s); rrect(-500, -700, 1000, 1400, 34); c.clip();
    const gx = glare * 1500, g = c.createLinearGradient(gx - 260, -700, gx + 260, 700);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, glareCol); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.globalCompositeOperation = 'overlay'; c.fillStyle = g; c.fillRect(-500, -700, 1000, 1400);
    c.globalCompositeOperation = 'soft-light'; c.fillRect(-500, -700, 1000, 1400);
    c.restore();
  }
  c.restore();
}
const cpt = (u, v, x, y, s, rot) => { const dx = (u - 500) * s, dy = (v - 700) * s; return [x + dx * Math.cos(rot) - dy * Math.sin(rot), y + dx * Math.sin(rot) + dy * Math.cos(rot)]; };
function callout(px, py, lx, ly, label, p) {
  if (p <= 0) return;
  const kd = E.back(seg(p, 0, 0.35)), kl = E.o3(seg(p, 0.1, 0.6)), kt = E.back(seg(p, 0.45, 1));
  c.save();
  c.strokeStyle = PAPER; c.lineWidth = 4; c.beginPath(); c.moveTo(px, py); c.lineTo(lerp(px, lx, kl), lerp(py, ly, kl)); c.stroke();
  c.fillStyle = RED; c.strokeStyle = PAPER; c.lineWidth = 5; c.beginPath(); c.arc(px, py, 13 * kd, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore();
  tag(label, lx, ly, 30, PAPER, INK, kt, 0, 0.12);
}
function vignette(a = 0.5) {
  const g = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.8);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function inkBg(t, rayCol = '#22222B') { c.fillStyle = INK; c.fillRect(0, 0, W, H); rays(W / 2, 720, rayCol, 1, t * 0.05); }
// sacudida de cámara tras un golpe
function shake(t, hits, amp = 7) { let dx = 0, dy = 0; for (const h of hits) { const k = t - h; if (k >= 0 && k < 0.25) { const a = amp * (1 - k / 0.25); dx += Math.sin(k * 90) * a; dy += Math.cos(k * 77) * a; } } c.translate(dx, dy); }
function star(x, y, r, a) {
  if (a <= 0.01) return; c.save(); c.globalAlpha = a; c.fillStyle = '#fff'; c.translate(x, y); c.beginPath();
  for (let k = 0; k < 8; k++) { const rr_ = k % 2 ? r * 0.22 : r, an = (k / 8) * Math.PI * 2; c.lineTo(Math.cos(an) * rr_, Math.sin(an) * rr_); }
  c.closePath(); c.fill(); c.restore();
}

// ---------- escenas ----------
function s1(t) {
  inkBg(t);
  halftone(0, H, 560, RED, 0.55); halftone(W, 0, 460, RED, 0.4);
  const out = seg(t, 3.45, 4), zoom = 1 + 0.04 * seg(t, 1.5, 3.45) + 0.5 * E.i3(out);
  c.save(); shake(t, [1.0, 1.5]);
  c.globalAlpha = 1 - E.i3(out); c.translate(W / 2, H / 2); c.scale(zoom, zoom); c.translate(-W / 2, -H / 2);
  const kl = E.back(seg(t, 0.45, 0.85));
  if (kl > 0) { c.save(); c.translate(W / 2, 230); c.scale(kl, kl); c.drawImage(A.logo, -64, -64, 128, 128); c.restore(); }
  c.globalAlpha *= seg(t, 0.7, 1.0); tracked('SLAPSCORE', W / 2, 370 + lerp(-24, 0, E.o3(seg(t, 0.7, 1.05))), 44, PAPER, 0.32); c.globalAlpha = 1 - E.i3(out);
  band('PLAYER', W / 2 - 20, 600, 250, RED, PAPER, seg(t, 0.95, 1.4), -0.06);
  band('CARDS', W / 2 + 30, 850, 250, PAPER, INK, seg(t, 1.45, 1.9), -0.06);
  const ks = seg(t, 1.98, 2.4);
  if (ks > 0) { c.save(); c.globalAlpha *= clamp(ks * 4); tag('★  SERIES 1  ★', W / 2, 1060, 40, gradient(GOLD, W / 2 - 200, 0, W / 2 + 200, 0), INK, lerp(1.9, 1, E.back(ks)), -0.05, 0.16); c.restore(); }
  c.restore();
  c.fillStyle = `rgba(0,0,0,${1 - seg(t, 0, 0.5)})`; c.fillRect(0, 0, W, H);
}

const S2 = { x: 540, y: 800, s: 0.56 };
function s2(t) {
  const lt = t - T.s2;
  inkBg(t);
  halftone(0, H, 560, RED, 0.45); halftone(W, 0, 460, RED, 0.3);
  c.save(); shake(t, [4.72], 5);
  const out = seg(lt, 5.4, 5.8);
  c.save(); c.globalAlpha = 1 - out;
  c.globalAlpha *= seg(lt, 0.4, 0.7); tracked('EVERY PLAYER', W / 2, 165 + lerp(20, 0, E.o3(seg(lt, 0.4, 0.8))), 92, PAPER, 0.03); c.globalAlpha = 1 - out;
  band('GETS A CARD', W / 2, 262, 104, RED, PAPER, seg(lt, 0.58, 1.0), -0.04);
  c.restore();
  const pin = seg(lt, -0.05, 0.85), kx = E.i3(seg(lt, 5.5, 6));
  const x = S2.x - kx * 1100, y = lerp(1950, S2.y, E.back(pin)) + Math.sin(lt * 2.2) * 6 * pin;
  const rot = lerp(0.55, -0.035, E.o3(pin)) - kx * 0.5, flip = lerp(1.25, 0, E.o3(pin));
  card(A.mansow, x, y, S2.s, rot, flip, lerp(-1, 1, seg(lt, 1.2, 2.0)));
  const fade = 1 - seg(lt, 5.1, 5.4);
  if (fade > 0) {
    c.save(); c.globalAlpha = fade;
    const pts = [[92, 150, 135, 470, 'OVERALL', 1.5], [838, 150, 948, 330, 'RANK', 2.0], [690, 451, 948, 600, 'ATTRIBUTES', 2.5], [18, 900, 135, 980, 'RARITY', 3.0], [700, 1150, 948, 1110, 'AVERAGES', 3.5]];
    for (const [u, v, lx, ly, l, t0] of pts) { const [px, py] = cpt(u, v, x, y, S2.s, rot); callout(px, py, lx, ly, l, seg(lt, t0, t0 + 0.6)); }
    c.globalAlpha = fade * seg(lt, 4.0, 4.4); tracked('BUILT FROM PUBLIC MATCHES', W / 2, 1290, 32, 'rgba(243,238,226,.85)', 0.2);
    c.restore();
  }
  c.restore();
}

const tierText = (i) => (i >= 3 ? (bw) => gradient(i === 3 ? GOLD : HOLO, -bw / 2, 0, bw / 2, 0) : [PAPER, '#7FA2FF', '#FF6B5E'][i]);
function s3(t) {
  let i = 0; while (i + 1 < TIERS.length && t >= TIERS[i + 1].t0) i++;
  const Ti = TIERS[i], lt = t - Ti.t0, end = i + 1 < TIERS.length ? TIERS[i + 1].t0 : T.s4, len = end - Ti.t0;
  c.save(); shake(t, TIERS.map((x) => x.t0 + 0.08), i === 4 ? 9 : 5);
  const prev = i ? TIERS[i - 1].bg() : INK, wipe = E.o5(seg(lt, 0, 0.35));
  c.fillStyle = prev; c.fillRect(-20, -20, W + 40, H + 40);
  c.save(); c.beginPath(); const wx = lerp(W + 500, -500, wipe); c.moveTo(wx, -20); c.lineTo(W + 600, -20); c.lineTo(W + 600, H + 20); c.lineTo(wx - 380, H + 20); c.closePath(); c.clip();
  c.fillStyle = Ti.bg(); c.fillRect(-20, -20, W + 40, H + 40);
  rays(W / 2, 700, i === 0 ? 'rgba(23,23,28,.05)' : 'rgba(255,255,255,.08)', 1, t * 0.05);
  c.font = F(900, 300); c.fillStyle = Ti.word; c.textAlign = 'left';
  for (let r = 0; r < 4; r++) { const sp = (r % 2 ? -1 : 1) * 120, ww = c.measureText(Ti.name + '  ').width; const x0 = ((lt * sp + r * 170) % ww) - ww; for (let x = x0; x < W; x += ww) c.fillText(Ti.name + '  ', x, 300 + r * 330); }
  c.restore();
  const kin = E.o5(seg(lt, 0.02, 0.5)), kout = i < TIERS.length - 1 ? E.i3(seg(lt, len - 0.25, len)) : 0;
  const x = lerp(W + 420, 540, kin) - kout * 1100, rot = lerp(0.3, -0.03, kin) - kout * 0.35;
  const glare = i === 4 ? lerp(-1, 1, seg(lt, 0.5, 1.5)) : lerp(-1, 1, seg(lt, 0.5, 1.1));
  const sc = i === 4 ? lerp(0.58, 0.61, E.o3(seg(lt, 0.4, 3))) : 0.58;
  card(A[Ti.img], x, 690 + Math.sin(t * 2) * 5, sc, rot, 0, glare, 1, i === 4 ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.7)');
  band(Ti.name, W / 2, 1195, 118, INK, tierText(i), seg(lt, 0.1, 0.45), -0.04, { shadowCol: 'rgba(0,0,0,.25)' });
  c.save(); c.globalAlpha = seg(lt, 0.3, 0.5); tracked(Ti.sub, W / 2, 1296, 30, i === 0 || i >= 3 ? INK : PAPER, 0.16); c.restore();
  tag('5 RARITIES', W / 2, 105, 34, INK, PAPER, E.back(seg(t, T.s3, T.s3 + 0.4)), -0.03, 0.14);
  if (i === 4) { seed = 99; for (let k = 0; k < 22; k++) { const sx = 140 + rnd() * 800, sy = 180 + rnd() * 920, ph = rnd() * 6, a = Math.max(0, Math.sin(lt * 4.5 + ph)); star(sx, sy, 10 + rnd() * 18, a * seg(lt, 0.4, 0.7)); } }
  c.restore();
}

const SHOT = { cx: 285, cy: 770, k: 1.3, rot: -0.05 }, CUT = { x: 0, y: 37 };
const C4 = { x: 800, y: 770, s: 0.43, rot: 0.04 };
const STK = { x: 243.3, y: 50, w: 513.5, h: 798 };
function s4(t) {
  const lt = t - T.s4;
  c.fillStyle = INK; c.fillRect(0, 0, W, H);
  rays(W / 2, 760, '#22222B', 1, t * 0.05);
  halftone(0, H, 520, SITE, 0.45); halftone(W, 0, 420, SITE, 0.3);
  c.save(); shake(t, [24.0], 9);
  const outAll = seg(lt, 7.6, 8);
  c.save(); c.globalAlpha = 1 - outAll;
  band('ADD YOUR SKIN', W / 2, 150, 116, RED, PAPER, seg(lt, 0, 0.45), -0.04);
  c.globalAlpha *= seg(lt, 0.4, 0.8); tracked('UPLOAD A SCREENSHOT · IT CUTS ITSELF OUT', W / 2, 262, 30, 'rgba(243,238,226,.85)', 0.12);
  c.restore();
  const ss = A.shot, sw = ss.width * SHOT.k, sh = ss.height * SHOT.k;
  const kin = E.o5(seg(lt, 0.3, 0.9)), kaway = E.io3(seg(lt, 5.6, 6.3));
  const px = lerp(-380, SHOT.cx, kin) - kaway * 700, py = SHOT.cy, prot = SHOT.rot;
  const scan = seg(lt, 1.5, 3.5), lift = E.o3(seg(lt, 3.7, 4.2)), fly = E.io3(seg(lt, 4.2, 5.0)), arrived = lt >= 5.0;
  if (kaway < 1) {
    c.save(); c.translate(px, py); c.rotate(prot);
    c.globalAlpha = 1 - 0.6 * seg(lt, 4.3, 4.9);
    c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 50; c.shadowOffsetY = 24; c.fillStyle = PAPER; rrect(-sw / 2 - 12, -sh / 2 - 12, sw + 24, sh + 24, 26); c.fill(); c.restore();
    c.save(); rrect(-sw / 2, -sh / 2, sw, sh, 16); c.clip();
    c.drawImage(ss, -sw / 2, -sh / 2, sw, sh);
    const ly = -sh / 2 + sh * E.io3(scan);
    if (scan > 0) {
      c.save(); c.beginPath(); c.rect(-sw / 2, -sh / 2, sw, ly + sh / 2); c.clip();
      for (let yy = -sh / 2, r = 0; yy < sh / 2; yy += 18, r++) for (let xx = -sw / 2, q = 0; xx < sw / 2; xx += 18, q++) { c.fillStyle = (r + q) % 2 ? '#2B2C36' : '#212229'; c.fillRect(xx, yy, 18, 18); }
      if (fly <= 0) c.drawImage(A.cut, -sw / 2 + CUT.x * SHOT.k, -sh / 2 + CUT.y * SHOT.k, A.cut.width * SHOT.k, A.cut.height * SHOT.k);
      c.restore();
    }
    if (scan > 0 && scan < 1) { c.fillStyle = 'rgba(55,77,245,.2)'; c.fillRect(-sw / 2, ly - 80, sw, 80); }
    c.restore();
    if (scan > 0 && scan < 1) { c.save(); c.shadowColor = '#8FA0FF'; c.shadowBlur = 28; c.fillStyle = '#C9D1FF'; c.fillRect(-sw / 2 - 10, ly - 3, sw + 20, 6); c.restore(); }
    c.restore();
  }
  if (lt > 1.3 && lt < 4.4) tag('AUTO CUT-OUT', px + 10, py - sh / 2 - 62, 28, SITE, '#fff', E.back(seg(lt, 1.3, 1.65)) * (1 - seg(lt, 4.1, 4.4)), -0.05, 0.14);
  const cin = E.o5(seg(lt, 0.5, 1.1)), center = E.io3(seg(lt, 5.8, 6.6));
  const pop = arrived ? 1 + 0.16 * (1 - E.back(seg(lt, 5.0, 5.5))) : 1;
  const cx = lerp(lerp(W + 400, C4.x, cin), 540, center), cy = lerp(C4.y, 790, center), cs = lerp(C4.s, 0.55, center) * pop, crot = lerp(lerp(0.3, C4.rot, cin), -0.02, center);
  if (arrived) { const kb = seg(lt, 5.0, 5.6); if (kb < 1) { c.save(); c.globalAlpha = 1 - kb; c.fillStyle = RED; const R = lerp(200, 640, E.o3(kb)); for (let k = 0; k < 40; k++) { const an = (k / 40) * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(an) * R, cy + Math.sin(an) * R, 12 * (1 - kb), 0, Math.PI * 2); c.fill(); } c.restore(); } }
  c.save(); c.globalAlpha = 1 - outAll;
  card(arrived ? A.mansowSkin : A.mansow, cx, cy, cs, crot, 0, arrived ? lerp(-1, 1, seg(lt, 5.3, 6.1)) : null);
  c.restore();
  if (lift > 0 && !arrived) {
    const k = SHOT.k * (1 + 0.08 * lift);
    const sx0 = px + (-sw / 2 + (CUT.x + A.cut.width / 2) * SHOT.k), sy0 = py + (-sh / 2 + (CUT.y + A.cut.height / 2) * SHOT.k) - 20 * lift;
    const [tx, ty] = cpt(STK.x + STK.w / 2, STK.y + STK.h / 2, cx, cy, cs, crot);
    const tw = STK.w * cs, th = STK.h * cs;
    const fx = lerp(sx0, tx, fly), fy = lerp(sy0, ty, fly) - Math.sin(Math.PI * fly) * 180;
    const fw = lerp(A.cut.width * k, tw, fly), fh = lerp(A.cut.height * k, th, fly), fr = lerp(prot, crot, fly) + Math.sin(Math.PI * fly) * 0.14;
    c.save(); c.translate(fx, fy); c.rotate(fr); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 30 + 30 * lift; c.shadowOffsetY = 18 + 20 * lift;
    c.drawImage(A.cut, -fw / 2, -fh / 2, fw, fh); c.restore();
  }
  if (arrived) {
    const kf = seg(lt, 5.0, 5.35); if (kf < 1) { c.save(); c.globalAlpha = 0.85 * (1 - kf); c.fillStyle = '#fff'; c.fillRect(-20, -20, W + 40, H + 40); c.restore(); }
    seed = 41; for (let k = 0; k < 14; k++) { const an = rnd() * Math.PI * 2, r = 260 + rnd() * 260; star(cx + Math.cos(an) * r * 0.8, cy + Math.sin(an) * r, 12 + rnd() * 16, Math.max(0, Math.sin((lt - 5.0) * 4 + rnd() * 3)) * (1 - seg(lt, 6.2, 7))); }
  }
  if (lt > 6.3) { c.save(); c.globalAlpha = 1 - outAll; tag('YOUR SKIN · ON YOUR CARD', W / 2, 1290, 30, PAPER, INK, E.back(seg(lt, 6.3, 6.7)), -0.03, 0.12); c.restore(); }
  c.restore();
}

function s5(t) {
  const lt = t - T.s5;
  c.fillStyle = INK; c.fillRect(0, 0, W, H);
  c.save(); shake(t, [27.0, 28.2], 7);
  const kr = E.o3(seg(lt, 0, 0.6));
  c.save(); c.beginPath(); c.arc(W / 2, 790, lerp(0, 1150, kr), 0, Math.PI * 2); c.clip();
  c.fillStyle = SITE; c.fillRect(-20, -20, W + 40, H + 40);
  rays(W / 2, 720, SITE2, 0.9, t * 0.05);
  halftone(0, H, 560, INK, 0.25); halftone(W, 0, 460, INK, 0.2);
  c.restore();
  const kf = E.back(seg(lt, 0.3, 1.1)), fl = Math.sin(lt * 1.8);
  card(A.legendary, lerp(540, 285, kf), lerp(790, 740, kf) + fl * 5, lerp(0.5, 0.43, kf), lerp(0, -0.2, kf), 0, lerp(-1, 1, seg(lt, 2.6, 3.4)), kf);
  card(A.mythic, lerp(540, 795, kf), lerp(790, 740, kf) - fl * 5, lerp(0.5, 0.43, kf), lerp(0, 0.2, kf), 0, lerp(-1, 1, seg(lt, 2.8, 3.6)), kf);
  card(A.mansowSkin, 540, lerp(790, 700, E.o3(seg(lt, 0.3, 1.1))) + Math.sin(lt * 1.5) * 4, lerp(0.55, 0.49, E.o3(seg(lt, 0.3, 1.1))), -0.02, 0, lerp(-1, 1, seg(lt, 2.4, 3.2)));
  band('GET YOUR CARD', W / 2, 140, 112, INK, PAPER, seg(lt, 0.6, 1.05), -0.04);
  const bw = band('SLAPSCORE.APP', W / 2 + 40, 1190, 100, PAPER, INK, seg(lt, 1.15, 1.6), -0.04, { shadowCol: 'rgba(23,23,28,.6)' });
  const kl = E.back(seg(lt, 1.45, 1.9));
  if (kl > 0) { c.save(); c.translate(W / 2 + 40 - bw / 2 - 66, 1194); c.rotate(-0.04); c.scale(kl, kl); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 20; c.shadowOffsetY = 8; c.drawImage(A.logo, -56, -56, 112, 112); c.restore(); }
  c.save(); c.globalAlpha = seg(lt, 2.0, 2.4); tracked('EXPORT  ·  SHARE  ·  FLEX', W / 2, 1300, 32, PAPER, 0.24); c.restore();
  c.restore();
  c.fillStyle = `rgba(0,0,0,${E.i3(seg(t, DUR - 0.8, DUR))})`; c.fillRect(0, 0, W, H);
}

function draw(t) {
  c.save();
  if (t < T.s2) s1(t); else if (t < T.s3) s2(t); else if (t < T.s4) s3(t); else if (t < T.s5) s4(t); else s5(t);
  c.restore();
  c.save(); c.globalAlpha = 0.5; c.globalCompositeOperation = 'overlay'; c.drawImage(GR, 0, 0); c.restore();
  vignette(0.35);
}

window.SFX = SFX;
window.ready = (async () => {
  const P = '/_promo/assets/';
  [A.mansow, A.mansowSkin, A.mythic, A.legendary, A.rare, A.common, A.shot, A.cut, A.logo] = await Promise.all(['mansow.png', 'mansow-skin.png', 'mythic.png', 'legendary.png', 'rare.png', 'common.png', 'screenshot.png', 'cut.webp', 'logo.png'].map((f) => load(P + f)));
  await Promise.all([document.fonts.load(F(800, 40)), document.fonts.load(F(900, 40)), document.fonts.load(F(800, 40, false))]);
  makeGrain();
  return { W, H, FPS, DUR, T, SFX };
})();
window.frameAt = (t) => { draw(t); };
window.batch = (a, b, q = 0.92) => { const out = []; for (let i = a; i < b; i++) { draw(i / FPS); out.push(cv.toDataURL('image/jpeg', q)); } return out; };
