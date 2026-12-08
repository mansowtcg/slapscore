// Vídeo promo de las cartas (assets/promo/cards-promo.mp4). Cómo se hizo: las cartas se exportan desde la web (mansow
// con y sin skin, y una de cada rareza) a _promo/assets/ junto con la captura, su recorte y el logo; esta página se
// abre servida desde la web (por las fuentes) y cada fotograma sale de window.batch(a, b) en JPEG, que ffmpeg junta
// en un .mp4 por escena (libx264, 30 fps) y luego en uno. Versión web: 720×900, crf 26, +faststart.
// SlapScore — vídeo promo de las cartas de jugador (1080×1350, 30 fps, 16 s). Cada fotograma se dibuja con draw(t).
const W = 1080, H = 1350, FPS = 30, DUR = 16;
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
// números al azar pero siempre los mismos
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// ---------- piezas ----------
let GR;   // grano de cartulina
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
// círculo de puntos de imprenta que se hacen pequeños hacia fuera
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
// banda inclinada con texto en cursiva (como la del nombre en la carta), que entra como una cortina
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
// carta: centro (x, y), escala s (la carta mide 1000×1400), giro rot, volteo flip (rad), brillo que la cruza (g de -1 a 1)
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
// un punto de la carta (en sus píxeles) en el fotograma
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
function inkBg(t, rayCol = '#22222B') {
  c.fillStyle = INK; c.fillRect(0, 0, W, H);
  rays(W / 2, 720, rayCol, 1, t * 0.06);
}

// ---------- escenas ----------
const T = { s1: 0, s2: 2.6, s3: 5.8, s4: 9.4, s5: 12.8, end: 16 };

function s1(t) {
  inkBg(t);
  halftone(0, H, 560, RED, 0.55); halftone(W, 0, 460, RED, 0.4);
  const out = seg(t, 2.3, 2.6), zoom = 1 + 0.035 * seg(t, 0.8, 2.3) + 0.5 * E.i3(out);
  c.save(); c.globalAlpha = 1 - E.i3(out); c.translate(W / 2, H / 2); c.scale(zoom, zoom); c.translate(-W / 2, -H / 2);
  // logo y marca
  const kl = E.back(seg(t, 0.1, 0.5));
  if (kl > 0) { c.save(); c.translate(W / 2, 230); c.scale(kl, kl); c.drawImage(A.logo, -64, -64, 128, 128); c.restore(); }
  c.globalAlpha *= seg(t, 0.2, 0.5); tracked('SLAPSCORE', W / 2, 370 + lerp(-24, 0, E.o3(seg(t, 0.2, 0.55))), 44, PAPER, 0.32); c.globalAlpha = 1 - E.i3(out);
  band('PLAYER', W / 2 - 20, 600, 250, RED, PAPER, seg(t, 0.35, 0.8), -0.06);
  band('CARDS', W / 2 + 30, 850, 250, PAPER, INK, seg(t, 0.5, 0.95), -0.06);
  const ks = seg(t, 0.95, 1.35);
  if (ks > 0) { c.save(); c.globalAlpha *= clamp(ks * 4); tag('★  SERIES 1  ★', W / 2, 1060, 40, gradient(GOLD, W / 2 - 200, 0, W / 2 + 200, 0), INK, lerp(1.9, 1, E.back(ks)), -0.05, 0.16); c.restore(); }
  c.restore();
  c.fillStyle = `rgba(0,0,0,${1 - seg(t, 0, 0.35)})`; c.fillRect(0, 0, W, H);
}

const S2 = { x: 540, y: 800, s: 0.56 };
function s2(t) {
  const lt = t - T.s2;
  inkBg(t);
  halftone(0, H, 560, RED, 0.45); halftone(W, 0, 460, RED, 0.3);
  // título
  const out = seg(lt, 2.85, 3.2);
  c.save(); c.globalAlpha = 1 - out;
  c.globalAlpha *= seg(lt, 0.15, 0.4); tracked('EVERY PLAYER', W / 2, 165 + lerp(20, 0, E.o3(seg(lt, 0.15, 0.5))), 92, PAPER, 0.03); c.globalAlpha = 1 - out;
  band('GETS A CARD', W / 2, 262, 104, RED, PAPER, seg(lt, 0.3, 0.7), -0.04);
  c.restore();
  // la carta entra desde abajo dando la vuelta
  const pin = seg(lt, 0, 0.8), kx = E.i3(seg(lt, 2.85, 3.2));
  const x = S2.x - kx * 1100, y = lerp(1950, S2.y, E.back(pin)) + Math.sin(lt * 2.2) * 6 * pin;
  const rot = lerp(0.55, -0.035, E.o3(pin)) - kx * 0.5, flip = lerp(1.25, 0, E.o3(pin));
  card(A.mansow, x, y, S2.s, rot, flip, lerp(-1, 1, seg(lt, 0.85, 1.45)));
  // qué lleva la carta
  const fade = 1 - seg(lt, 2.7, 2.9);
  if (fade > 0) {
    c.save(); c.globalAlpha = fade;
    const pts = [[92, 150, 135, 470, 'OVERALL', 1.15], [838, 150, 948, 330, 'RANK', 1.35], [690, 451, 948, 600, 'ATTRIBUTES', 1.55], [18, 900, 135, 980, 'RARITY', 1.75], [700, 1150, 948, 1110, 'AVERAGES', 1.95]];
    for (const [u, v, lx, ly, l, t0] of pts) { const [px, py] = cpt(u, v, x, y, S2.s, rot); callout(px, py, lx, ly, l, seg(lt, t0, t0 + 0.45)); }
    c.globalAlpha = fade * seg(lt, 2.1, 2.4); tracked('BUILT FROM PUBLIC MATCHES', W / 2, 1290, 32, 'rgba(243,238,226,.8)', 0.2);
    c.restore();
  }
}

const TIERS = [
  { img: 'common', name: 'COMMON', bg: () => PAPER, word: 'rgba(23,23,28,.07)', sub: 'OVR UNDER 62', t0: 5.8 },
  { img: 'rare', name: 'RARE', bg: () => BLUE, word: 'rgba(255,255,255,.09)', sub: 'OVR 62+', t0: 6.45 },
  { img: 'mansow', name: 'EPIC', bg: () => RED, word: 'rgba(255,255,255,.1)', sub: 'OVR 75+', t0: 7.1 },
  { img: 'legendary', name: 'LEGENDARY', bg: () => gradient(GOLD, 0, 0, W, H), word: 'rgba(23,23,28,.1)', sub: 'OVR 85+', t0: 7.75 },
  { img: 'mythic', name: 'MYTHIC', bg: () => gradient(HOLO, 0, 0, W, H), word: 'rgba(23,23,28,.09)', sub: 'OVR 92+ · TOP 3% OF PLAYERS', t0: 8.4 },
];
const tierText = (i) => (i >= 3 ? (bw, bh) => gradient(i === 3 ? GOLD : HOLO, -bw / 2, 0, bw / 2, 0) : [PAPER, '#7FA2FF', '#FF6B5E'][i]);
function s3(t) {
  let i = 0; while (i + 1 < TIERS.length && t >= TIERS[i + 1].t0) i++;
  const Ti = TIERS[i], lt = t - Ti.t0, end = i + 1 < TIERS.length ? TIERS[i + 1].t0 : T.s4, len = end - Ti.t0;
  // fondo: el de la rareza anterior y el nuevo entra en diagonal
  const prev = i ? TIERS[i - 1].bg() : INK, wipe = E.o5(seg(lt, 0, 0.24));
  c.fillStyle = prev; c.fillRect(0, 0, W, H);
  c.save(); c.beginPath(); const wx = lerp(W + 500, -500, wipe); c.moveTo(wx, 0); c.lineTo(W + 600, 0); c.lineTo(W + 600, H); c.lineTo(wx - 380, H); c.closePath(); c.clip();
  c.fillStyle = Ti.bg(); c.fillRect(0, 0, W, H);
  rays(W / 2, 700, i === 0 ? 'rgba(23,23,28,.05)' : 'rgba(255,255,255,.08)', 1, t * 0.05);
  // la palabra de la rareza en grande, pasando por detrás
  c.font = F(900, 300); c.fillStyle = Ti.word; c.textAlign = 'left';
  for (let r = 0; r < 4; r++) { const sp = (r % 2 ? -1 : 1) * 260, ww = c.measureText(Ti.name + '  ').width; let x0 = ((lt * sp + r * 170) % ww) - ww; for (let x = x0; x < W; x += ww) c.fillText(Ti.name + '  ', x, 300 + r * 330); }
  c.restore();
  // la carta: entra por la derecha y sale por la izquierda
  const kin = E.o5(seg(lt, 0.02, 0.34)), kout = i < TIERS.length - 1 ? E.i3(seg(lt, len - 0.14, len)) : 0;
  const x = lerp(W + 420, 540, kin) - kout * 1100, rot = lerp(0.3, -0.03, kin) - kout * 0.35;
  const glare = i === 4 ? lerp(-1, 1, seg(lt, 0.35, 0.95)) : lerp(-1, 1, seg(lt, 0.18, 0.55));
  card(A[Ti.img], x, 690 + Math.sin(t * 2) * 5, 0.58, rot, 0, glare, 1, i === 4 ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.7)');
  // nombre de la rareza
  band(Ti.name, W / 2, 1195, 118, INK, tierText(i), seg(lt, 0.06, 0.32), -0.04, { shadowCol: 'rgba(0,0,0,.25)' });
  c.save(); c.globalAlpha = seg(lt, 0.2, 0.36); tracked(Ti.sub, W / 2, 1296, 30, i === 0 || i >= 3 ? INK : PAPER, 0.16); c.restore();
  // arriba, fijo
  tag('5 RARITIES', W / 2, 105, 34, INK, PAPER, E.back(seg(t, T.s3, T.s3 + 0.3)), -0.03, 0.14);
  // destellos en la mítica
  if (i === 4) { seed = 99; for (let k = 0; k < 18; k++) { const sx = 160 + rnd() * 760, sy = 200 + rnd() * 900, ph = rnd() * 6, a = Math.max(0, Math.sin(lt * 7 + ph)); star(sx, sy, 10 + rnd() * 16, a * seg(lt, 0.3, 0.5)); } }
}
function star(x, y, r, a) {
  if (a <= 0.01) return; c.save(); c.globalAlpha = a; c.fillStyle = '#fff'; c.translate(x, y); c.beginPath();
  for (let k = 0; k < 8; k++) { const rr_ = k % 2 ? r * 0.22 : r, an = (k / 8) * Math.PI * 2; c.lineTo(Math.cos(an) * rr_, Math.sin(an) * rr_); }
  c.closePath(); c.fill(); c.restore();
}

// escena 4: la captura se recorta sola y la skin salta a la carta
const SHOT = { cx: 285, cy: 770, k: 1.3, rot: -0.05 }, CUT = { x: 0, y: 37 };
const C4 = { x: 800, y: 770, s: 0.43, rot: 0.04 };
const STK = { x: 243.3, y: 50, w: 513.5, h: 798 };   // dónde queda la skin en la carta (cutBox por defecto)
function s4(t) {
  const lt = t - T.s4;
  c.fillStyle = INK; c.fillRect(0, 0, W, H);
  rays(W / 2, 760, '#22222B', 1, t * 0.06);
  halftone(0, H, 520, SITE, 0.45); halftone(W, 0, 420, SITE, 0.3);
  // título
  band('ADD YOUR SKIN', W / 2, 150, 116, RED, PAPER, seg(lt, 0, 0.35), -0.04);
  c.save(); c.globalAlpha = seg(lt, 0.3, 0.55); tracked('UPLOAD A SCREENSHOT · IT CUTS ITSELF OUT', W / 2, 262, 30, 'rgba(243,238,226,.85)', 0.12); c.restore();
  // la captura
  const ss = A.shot, sw = ss.width * SHOT.k, sh = ss.height * SHOT.k;
  const kin = E.o5(seg(lt, 0.1, 0.55)), kaway = E.io3(seg(lt, 2.55, 3.1));
  const px = lerp(-380, SHOT.cx, kin) - kaway * 700, py = SHOT.cy, prot = SHOT.rot;
  const scan = seg(lt, 0.7, 1.55), lift = E.o3(seg(lt, 1.55, 1.85)), fly = E.io3(seg(lt, 1.85, 2.4)), arrived = lt >= 2.4;
  c.save(); c.translate(px, py); c.rotate(prot);
  c.globalAlpha = 1 - 0.6 * seg(lt, 1.9, 2.3);
  c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 50; c.shadowOffsetY = 24; c.fillStyle = PAPER; rrect(-sw / 2 - 12, -sh / 2 - 12, sw + 24, sh + 24, 26); c.fill(); c.restore();
  c.save(); rrect(-sw / 2, -sh / 2, sw, sh, 16); c.clip();
  c.drawImage(ss, -sw / 2, -sh / 2, sw, sh);
  // por encima de la línea, ya sin fondo
  const ly = -sh / 2 + sh * E.io3(scan);
  if (scan > 0) {
    c.save(); c.beginPath(); c.rect(-sw / 2, -sh / 2, sw, ly + sh / 2); c.clip();
    for (let yy = -sh / 2, r = 0; yy < sh / 2; yy += 18, r++) for (let xx = -sw / 2, q = 0; xx < sw / 2; xx += 18, q++) { c.fillStyle = (r + q) % 2 ? '#2B2C36' : '#212229'; c.fillRect(xx, yy, 18, 18); }
    if (fly <= 0) c.drawImage(A.cut, -sw / 2 + CUT.x * SHOT.k, -sh / 2 + CUT.y * SHOT.k, A.cut.width * SHOT.k, A.cut.height * SHOT.k);
    c.restore();
  }
  if (scan > 0 && scan < 1) { c.fillStyle = 'rgba(55,77,245,.2)'; c.fillRect(-sw / 2, ly - 80, sw, 80); }
  c.restore();
  // la línea que escanea
  if (scan > 0 && scan < 1) { c.save(); c.shadowColor = '#8FA0FF'; c.shadowBlur = 28; c.fillStyle = '#C9D1FF'; c.fillRect(-sw / 2 - 10, ly - 3, sw + 20, 6); c.restore(); }
  c.restore();
  if (lt > 0.7 && lt < 2.0) tag('AUTO CUT-OUT', px + 10, py - sh / 2 - 62, 28, SITE, '#fff', E.back(seg(lt, 0.7, 1.0)) * (1 - seg(lt, 1.8, 2.0)), -0.05, 0.14);
  // la carta
  const cin = E.o5(seg(lt, 0.15, 0.6)), center = E.io3(seg(lt, 2.6, 3.2));
  const pop = arrived ? 1 + 0.16 * (1 - E.back(seg(lt, 2.4, 2.85))) : 1;
  const cx = lerp(lerp(W + 400, C4.x, cin), 540, center), cy = lerp(C4.y, 790, center), cs = lerp(C4.s, 0.55, center) * pop, crot = lerp(lerp(0.3, C4.rot, cin), -0.02, center);
  if (arrived) {
    // estallido de puntos al llegar
    const kb = seg(lt, 2.4, 2.9); if (kb < 1) { c.save(); c.globalAlpha = 1 - kb; c.fillStyle = RED; const R = lerp(200, 620, E.o3(kb)); for (let k = 0; k < 40; k++) { const an = (k / 40) * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(an) * R, cy + Math.sin(an) * R, 12 * (1 - kb), 0, Math.PI * 2); c.fill(); } c.restore(); }
  }
  card(arrived ? A.mansowSkin : A.mansow, cx, cy, cs, crot, 0, arrived ? lerp(-1, 1, seg(lt, 2.5, 3.1)) : null);
  // la skin vuela de la captura a la carta
  if (lift > 0 && !arrived) {
    const k = SHOT.k * (1 + 0.08 * lift);
    const sx0 = px + (-sw / 2 + (CUT.x + A.cut.width / 2) * SHOT.k), sy0 = py + (-sh / 2 + (CUT.y + A.cut.height / 2) * SHOT.k) - 20 * lift;
    const [tx, ty] = cpt(STK.x + STK.w / 2, STK.y + STK.h / 2, cx, cy, cs, crot);
    const tw = STK.w * cs, th = STK.h * cs;
    const fx = lerp(sx0, tx, fly), fy = lerp(sy0, ty, fly) - Math.sin(Math.PI * fly) * 160;
    const fw = lerp(A.cut.width * k, tw, fly), fh = lerp(A.cut.height * k, th, fly), fr = lerp(prot, crot, fly) + Math.sin(Math.PI * fly) * 0.12;
    c.save(); c.translate(fx, fy); c.rotate(fr); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 30 + 30 * lift; c.shadowOffsetY = 18 + 20 * lift;
    c.drawImage(A.cut, -fw / 2, -fh / 2, fw, fh); c.restore();
  }
  // destello al llegar
  if (arrived) { const kf = seg(lt, 2.4, 2.7); if (kf < 1) { c.save(); c.globalAlpha = 0.85 * (1 - kf); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.restore(); } }
  if (lt > 2.75) tag('YOUR SKIN · ON YOUR CARD', W / 2, 1290, 30, PAPER, INK, E.back(seg(lt, 2.75, 3.05)), -0.03, 0.12);
}

function s5(t) {
  const lt = t - T.s5;
  // de tinta al azul de SlapScore, en círculo desde el centro
  c.fillStyle = INK; c.fillRect(0, 0, W, H);
  const kr = E.o3(seg(lt, 0, 0.45));
  c.save(); c.beginPath(); c.arc(W / 2, 790, lerp(0, 1100, kr), 0, Math.PI * 2); c.clip();
  c.fillStyle = SITE; c.fillRect(0, 0, W, H);
  rays(W / 2, 720, SITE2, 0.9, t * 0.06);
  halftone(0, H, 560, INK, 0.25); halftone(W, 0, 460, INK, 0.2);
  c.restore();
  // tres cartas en abanico
  const kf = E.back(seg(lt, 0.25, 0.8)), fl = Math.sin(lt * 2.1);
  card(A.legendary, lerp(540, 285, kf), lerp(790, 740, kf) + fl * 5, lerp(0.5, 0.43, kf), lerp(0, -0.2, kf), 0, lerp(-1, 1, seg(lt, 1.3, 1.9)), kf);
  card(A.mythic, lerp(540, 795, kf), lerp(790, 740, kf) - fl * 5, lerp(0.5, 0.43, kf), lerp(0, 0.2, kf), 0, lerp(-1, 1, seg(lt, 1.45, 2.05)), kf);
  card(A.mansowSkin, 540, lerp(790, 700, E.o3(seg(lt, 0.2, 0.8))) + Math.sin(lt * 1.7) * 4, lerp(0.55, 0.49, E.o3(seg(lt, 0.2, 0.8))), -0.02, 0, lerp(-1, 1, seg(lt, 1.0, 1.6)));
  band('GET YOUR CARD', W / 2, 140, 112, INK, PAPER, seg(lt, 0.35, 0.7), -0.04);
  // web
  const bw = band('SLAPSCORE.APP', W / 2 + 40, 1190, 100, PAPER, INK, seg(lt, 0.6, 0.95), -0.04, { shadowCol: 'rgba(23,23,28,.6)' });
  const kl = E.back(seg(lt, 0.8, 1.15));
  if (kl > 0) { c.save(); c.translate(W / 2 + 40 - bw / 2 - 66, 1194); c.rotate(-0.04); c.scale(kl, kl); c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 20; c.shadowOffsetY = 8; c.drawImage(A.logo, -56, -56, 112, 112); c.restore(); }
  c.save(); c.globalAlpha = seg(lt, 1.0, 1.3); tracked('EXPORT  ·  SHARE  ·  FLEX', W / 2, 1300, 32, PAPER, 0.24); c.restore();
  // al final, a negro (para que el bucle empiece igual)
  c.fillStyle = `rgba(0,0,0,${E.i3(seg(t, DUR - 0.35, DUR))})`; c.fillRect(0, 0, W, H);
}

function draw(t) {
  c.save();
  if (t < T.s2) s1(t); else if (t < T.s3) s2(t); else if (t < T.s4) s3(t); else if (t < T.s5) s4(t); else s5(t);
  c.restore();
  c.save(); c.globalAlpha = 0.5; c.globalCompositeOperation = 'overlay'; c.drawImage(GR, 0, 0); c.restore();
  vignette(0.35);
}

window.ready = (async () => {
  const P = '/_promo/assets/';
  [A.mansow, A.mansowSkin, A.mythic, A.legendary, A.rare, A.common, A.shot, A.cut, A.logo] = await Promise.all(['mansow.png', 'mansow-skin.png', 'mythic.png', 'legendary.png', 'rare.png', 'common.png', 'screenshot.png', 'cut.webp', 'logo.png'].map((f) => load(P + f)));
  await Promise.all([document.fonts.load(F(800, 40)), document.fonts.load(F(900, 40)), document.fonts.load(F(800, 40, false))]);
  makeGrain();
  return { W, H, FPS, DUR, T };
})();
window.frameAt = (t) => { draw(t); };
window.jpeg = (i, q = 0.92) => { draw(i / FPS); return cv.toDataURL('image/jpeg', q); };
window.batch = (a, b, q = 0.92) => { const out = []; for (let i = a; i < b; i++) { draw(i / FPS); out.push(cv.toDataURL('image/jpeg', q)); } return out; };
