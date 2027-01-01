// Muñeco en 3D con lo que lleva puesto un jugador (API oficial: /players/<id>/outfit).
// El muñeco y los objetos son dibujos PROPIOS de SlapScore hechos con formas sencillas: no hay ningún archivo del juego.
// Los colores de piel, pelo, palo y cinta son los exactos (vienen en la clave: skin_color_5c3e41); la forma de cada objeto es
// una recreación a partir de su nombre. Lo que no sabemos dibujar no se inventa: drawn() dice qué ranuras salen en el muñeco.
// Cada ranura es una función de una tabla (HAT, BACK...): si Oddshot nos deja usar sus modelos, se cambia la función y ya está.
import * as T from './vendor/three.js';

const keyOf = (v) => (Array.isArray(v) ? v[0] : v) || '';
const hexOf = (v, d) => { const m = /_([0-9a-f]{6})$/i.exec(keyOf(v)); return m ? '#' + m[1] : d; };
const M = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .72, metalness: 0, ...o });
const METAL = { roughness: .35, metalness: .75 }, GLOW = (c) => ({ emissive: c, emissiveIntensity: .9 });
const PI = Math.PI;

// ---------- piezas ----------
const at = (m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
const mesh = (g, c, o) => { const m = new T.Mesh(g, c && c.isMaterial ? c : M(c, o)); m.castShadow = true; m.receiveShadow = true; return m; };
const box = (w, h, d, c, r = .05, o) => mesh(new T.RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), c, o);
// las piezas grandes (las que cubren la cabeza, que es cuadrada) se redondean menos, para que no asomen las esquinas
function squarish(g, r) { if (r < .5) return g; const p = g.attributes.position, f = (v) => Math.sign(v) * r * Math.pow(Math.abs(v) / r, .66); for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), f(p.getY(i)), f(p.getZ(i))); g.computeVertexNormals(); return g; }
const ball = (r, c, o, sq = false) => mesh(sq ? squarish(new T.SphereGeometry(r, 40, 28), r) : new T.SphereGeometry(r, 28, 20), c, o);
const dome = (r, c, o, cut = PI / 2) => mesh(squarish(new T.SphereGeometry(r, 48, 20, 0, PI * 2, 0, cut), r), c, { side: T.DoubleSide, ...o });
const cyl = (a, b, h, c, o) => mesh(new T.CylinderGeometry(a, b, h, 32), c, o);
const cone = (r, h, c, o) => mesh(new T.ConeGeometry(r, h, 28), c, o);
const ring = (r, t, c, o, arc = PI * 2) => mesh(new T.TorusGeometry(r, t, 12, 36, arc), c, o);
const lathe = (pts, c, o) => mesh(new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), 36), c, { side: T.DoubleSide, ...o });
const tube = (pts, r, c, o) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 24, r, 10), c, o);
const plate = (pts, d, c, o) => { const s = new T.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); return mesh(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }), c, { side: T.DoubleSide, ...o }); };
const G = (...a) => { const g = new T.Group(); a.flat().forEach((m) => m && g.add(m)); return g; };
const two = (f) => [f(1), f(-1)];
const scale = (m, x, y = x, z = x) => { m.scale.set(x, y, z); return m; };
const starPts = (n, R, r) => Array.from({ length: n * 2 }, (_, i) => { const a = PI / 2 + (i * PI) / n, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });

// ---------- texturas pintadas ----------
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
// números seudoaleatorios fijos: el mismo objeto sale siempre igual
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

const JERSEY = {
  camo: (g, s, c) => { g.fillStyle = '#5D6B3C'; g.fillRect(0, 0, s, s); const r = rnd(7); for (const k of ['#39452A', '#8A8455', '#232B1C']) for (let i = 0; i < 16; i++) { g.fillStyle = k; g.beginPath(); g.ellipse(r() * s, r() * s, 14 + r() * 30, 9 + r() * 16, r() * 3, 0, 7); g.fill(); } },
  polka_dots: (g, s) => { g.fillStyle = '#fff'; for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { g.beginPath(); g.arc((x + (y % 2) / 2) * 42, y * 42 + 10, 11, 0, 7); g.fill(); } },
  checkers: (g, s) => { g.fillStyle = '#F4F4F4'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32); },
  lumberjack: (g, s) => { g.fillStyle = '#B3261E'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(15,10,10,.5)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 16, 0, 30, s); g.fillRect(0, i * 64 + 16, s, 30); } },
  drop_fade: (g, s, c) => { const a = g.createLinearGradient(0, 0, 0, s); a.addColorStop(0, '#14161E'); a.addColorStop(.75, c); g.fillStyle = a; g.fillRect(0, 0, s, s); },
  bottom_fade: (g, s, c) => { const a = g.createLinearGradient(0, 0, 0, s); a.addColorStop(.3, c); a.addColorStop(1, '#14161E'); g.fillStyle = a; g.fillRect(0, 0, s, s); },
  spangled: (g, s) => { g.fillStyle = '#1F3A7A'; g.fillRect(0, 0, s, s); g.fillStyle = '#fff'; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { g.beginPath(); starPts(5, 11, 5).forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((x + (y % 2) / 2) * 46 + 16 + p[0], y * 44 + 20 - p[1])); g.fill(); } },
  scale: (g, s, c) => { g.strokeStyle = shade(c, .55); g.lineWidth = 4; for (let y = 0; y < 11; y++) for (let x = -1; x < 9; x++) { g.beginPath(); g.arc((x + (y % 2) / 2) * 32 + 16, y * 24, 16, 0, PI); g.stroke(); } },
  gecko: (g, s) => { g.fillStyle = '#57B947'; g.fillRect(0, 0, s, s); g.fillStyle = '#E8742C'; const r = rnd(5); for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(r() * s, r() * s, 5 + r() * 10, 0, 7); g.fill(); } },
  thief: (g, s) => { g.fillStyle = '#F1F1EE'; g.fillRect(0, 0, s, s); g.fillStyle = '#17181C'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 43 + 8, s, 21); },
  classic: (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, s * .66, s, 34); g.fillRect(0, 0, s, 14); },
  collegiate: (g, s) => { g.fillStyle = '#F2C230'; g.fillRect(0, s * .62, s, 14); g.fillRect(0, s * .74, s, 14); },
  vneck: (g, s) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(s * .28, 0); g.lineTo(s * .5, s * .3); g.lineTo(s * .72, 0); g.fill(); },
  tribe: (g, s) => { g.fillStyle = '#14161E'; for (let y = 0; y < 3; y++) for (let x = -1; x < 6; x++) { g.beginPath(); g.moveTo(x * 50, y * 90 + 70); g.lineTo(x * 50 + 25, y * 90 + 22); g.lineTo(x * 50 + 50, y * 90 + 70); g.lineTo(x * 50 + 25, y * 90 + 50); g.fill(); } },
  bats: (g, s) => { g.fillStyle = '#3B2A55'; g.fillRect(0, 0, s, s); g.fillStyle = '#0E0B16'; for (let i = 0; i < 9; i++) { const x = (i % 3) * 88 + 40, y = Math.floor(i / 3) * 84 + 42; g.beginPath(); [[-34, -8], [-16, -14], [-6, -6], [0, -14], [6, -6], [16, -14], [34, -8], [20, 12], [8, 6], [0, 16], [-8, 6], [-20, 12]].forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](x + p[0], y + p[1])); g.fill(); } },
  space: (g, s) => { g.fillStyle = '#151A3C'; g.fillRect(0, 0, s, s); const r = rnd(11); for (let i = 0; i < 90; i++) { g.fillStyle = r() > .8 ? '#9FD8FF' : '#fff'; g.fillRect(r() * s, r() * s, 2 + r() * 3, 2 + r() * 3); } g.fillStyle = '#C66BD6'; g.beginPath(); g.arc(s * .72, s * .62, 28, 0, 7); g.fill(); },
  eggcellent: (g, s) => { g.fillStyle = '#BFE5F5'; g.fillRect(0, 0, s, s); for (const [x, y] of [[60, 60], [180, 110], [80, 190]]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 44, 34, .4, 0, 7); g.fill(); g.fillStyle = '#F7B51C'; g.beginPath(); g.arc(x, y, 16, 0, 7); g.fill(); } },
  grimreaper: (g, s) => { g.fillStyle = '#17161B'; g.fillRect(0, 0, s, s); g.strokeStyle = '#2C2A33'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 50, 0); g.lineTo(i * 50 - 18, s); g.stroke(); } },
  roman: (g, s) => { g.fillStyle = '#B88A3A'; g.fillRect(0, 0, s, s); g.strokeStyle = '#7A5820'; g.lineWidth = 6; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 44); g.lineTo(s, i * 44); g.stroke(); } },
  solid: () => {}, hoodie: () => {},
};
const PANTS = { ghost: ['#E9EEF5', .55], frozen: ['#9ADCF5', .8], energy: ['#D7F53C', 1], galaxy: ['#5A3BA8', 1] };
function jerseyMat(v, color) {
  const f = JERSEY[keyOf(v)];
  const map = canvas(256, 256, (g, s) => { g.fillStyle = color; g.fillRect(0, 0, s, s); if (f) f(g, s, color); });
  return M('#fff', { map, roughness: .85 });
}

// ---------- cara ----------
const line = (g, w, c, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.stroke(); };
const disc = (g, x, y, r, c, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill(); };
const arc = (g, x, y, r, a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
const K = '#1B1B20', EX = [82, 174], EY = 104;
const both = (f) => (g) => EX.forEach((x, i) => f(g, x, i ? -1 : 1));
const sign = (ch, c) => both((g, x) => { g.fillStyle = c; g.font = '900 54px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x, EY); });
const EYES = {
  _: both((g, x) => { disc(g, x, EY, 13, K, 18); disc(g, x - 4, EY - 7, 4, '#fff'); }),
  closed: both((g, x) => arc(g, x, EY - 6, 17, .2, PI - .2, 8, K)), happy: both((g, x) => arc(g, x, EY + 8, 17, PI + .2, -.2, 8, K)),
  retired: both((g, x) => line(g, 8, K, [x - 16, EY], [x + 16, EY])), x: both((g, x) => { line(g, 9, K, [x - 14, EY - 14], [x + 14, EY + 14]); line(g, 9, K, [x + 14, EY - 14], [x - 14, EY + 14]); }),
  wince: both((g, x, d) => line(g, 9, K, [x - 14 * d, EY - 14], [x + 12 * d, EY], [x - 14 * d, EY + 14])), squint: both((g, x) => { disc(g, x, EY, 16, K, 7); }),
  wide_eyed: both((g, x) => { disc(g, x, EY, 28, '#fff'); disc(g, x, EY, 11, K); }), sad: both((g, x, d) => { disc(g, x, EY + 4, 13, K, 17); line(g, 8, K, [x - 18 * d, EY - 18], [x + 16 * d, EY - 30]); }),
  angry: both((g, x, d) => { disc(g, x, EY + 4, 13, K, 15); line(g, 10, K, [x - 20 * d, EY - 30], [x + 18 * d, EY - 14]); }),
  teary: both((g, x) => { disc(g, x, EY, 13, K, 18); disc(g, x + 2, EY + 36, 9, '#5CC3F2', 13); }), monoeye: (g) => { disc(g, 128, EY, 34, '#fff'); disc(g, 128, EY, 15, K); },
  whiteout: both((g, x) => disc(g, x, EY, 17, '#fff', 21)), iced: both((g, x) => { disc(g, x, EY, 19, '#D9F4FF'); disc(g, x, EY, 10, '#2C9BD6'); }),
  lizard: both((g, x) => { disc(g, x, EY, 20, '#E8C92B'); disc(g, x, EY, 5, K, 18); }), heart: sign('♥', '#E0284F'), lucky: sign('♣', '#1E9B3E'), dollar: sign('$', '#1E8E3E'), euro: sign('€', '#1F56C4'), snowflakes: sign('❄', '#4FB6E8'),
  fire: both((g, x) => { disc(g, x, EY + 4, 17, '#F0531C', 24); disc(g, x, EY + 10, 9, '#FFD23C', 14); }),
  lashes: both((g, x, d) => { disc(g, x, EY, 13, K, 18); for (const a of [-16, -24, -30]) line(g, 5, K, [x - 8 * d, EY - 12], [x - 30 * d, EY + a + 6]); }),
  shiner: both((g, x, d) => { if (d > 0) disc(g, x, EY, 32, 'rgba(95,45,125,.6)'); disc(g, x, EY, 13, K, 18); }),
  spin_cycle: both((g, x) => { for (let r = 5; r < 24; r += 7) arc(g, x, EY, r, r, r + 5.2, 5, K); }),
  sag: both((g, x) => { disc(g, x, EY, 13, K, 16); arc(g, x, EY + 14, 18, .3, PI - .3, 5, 'rgba(60,40,70,.6)'); }),
  rattled: both((g, x, d) => { disc(g, x, EY, 24, '#fff'); disc(g, x + 7 * d, EY + 6, 7, K); }),
  tic_tac_toe: (g) => { arc(g, EX[0], EY, 17, 0, 7, 8, '#D7261B'); line(g, 9, '#1F56C4', [EX[1] - 14, EY - 14], [EX[1] + 14, EY + 14]); line(g, 9, '#1F56C4', [EX[1] + 14, EY - 14], [EX[1] - 14, EY + 14]); },
};
const MY = 182;
const grin = (g, teeth = '#fff') => { g.fillStyle = '#5A1420'; g.beginPath(); g.moveTo(88, MY - 12); g.lineTo(168, MY - 12); g.quadraticCurveTo(160, MY + 32, 128, MY + 32); g.quadraticCurveTo(96, MY + 32, 88, MY - 12); g.fill(); g.fillStyle = teeth; g.fillRect(96, MY - 12, 64, 13); };
const tongue = (g) => { arc(g, 128, MY - 18, 30, .35, PI - .35, 8, K); g.fillStyle = '#E8607A'; g.beginPath(); g.roundRect(120, MY + 8, 26, 30, 12); g.fill(); };
const MOUTH = {
  _: (g) => arc(g, 128, MY - 22, 32, .5, PI - .5, 8, K), happy: (g) => grin(g), smile: (g) => arc(g, 128, MY - 28, 40, .35, PI - .35, 9, K),
  gasp: (g) => disc(g, 128, MY + 6, 17, '#5A1420', 22), baba: (g) => disc(g, 128, MY + 4, 14, '#5A1420'), stunned: (g) => disc(g, 128, MY + 4, 10, K, 13),
  vampire: (g) => { arc(g, 128, MY - 22, 34, .45, PI - .45, 8, K); g.fillStyle = '#fff'; for (const x of [106, 150]) { g.beginPath(); g.moveTo(x - 7, MY + 2); g.lineTo(x + 7, MY + 2); g.lineTo(x, MY + 22); g.fill(); } },
  goldgrills: (g) => grin(g, '#F2C230'), tongue, tongue_out: tongue, forked: (g) => { tongue(g); disc(g, 133, MY + 40, 5, '#1B1B20', 8); },
  lipstick: (g) => { disc(g, 118, MY - 2, 14, '#D21F47', 9); disc(g, 138, MY - 2, 14, '#D21F47', 9); disc(g, 128, MY + 6, 24, '#D21F47', 10); line(g, 4, '#7C1029', [104, MY + 2], [152, MY + 2]); },
  pensive: (g) => line(g, 8, K, [108, MY], [148, MY]), twisted: (g) => line(g, 8, K, [98, MY + 6], [114, MY - 6], [128, MY + 6], [142, MY - 6], [158, MY + 6]),
  yikes: (g) => { g.fillStyle = '#fff'; g.strokeStyle = K; g.lineWidth = 6; g.beginPath(); g.roundRect(90, MY - 12, 76, 28, 10); g.fill(); g.stroke(); for (let x = 109; x < 160; x += 19) line(g, 4, K, [x, MY - 10], [x, MY + 14]); },
  cringe: (g) => MOUTH.yikes(g), bucky: (g) => { MOUTH._(g); g.fillStyle = '#fff'; g.fillRect(114, MY + 8, 13, 18); g.fillRect(129, MY + 8, 13, 18); }, overbite: (g) => { line(g, 8, K, [102, MY], [154, MY]); g.fillStyle = '#fff'; g.fillRect(112, MY + 3, 32, 11); },
  chiclets: (g) => { grin(g); g.fillStyle = '#5A1420'; g.fillRect(119, MY - 12, 15, 14); }, hustle: (g) => arc(g, 138, MY - 16, 24, .3, PI - 1, 8, K), try_hard: (g) => { line(g, 8, K, [106, MY], [150, MY]); disc(g, 148, MY + 9, 10, '#E8607A'); },
};
const FACE = {
  flushed: (g) => { disc(g, 56, 146, 22, 'rgba(235,70,90,.45)', 14); disc(g, 200, 146, 22, 'rgba(235,70,90,.45)', 14); }, sun_kissed: (g) => { const r = rnd(3); for (let i = 0; i < 16; i++) disc(g, (i % 2 ? 180 : 40) + r() * 40, 130 + r() * 28, 3, 'rgba(120,60,30,.7)'); },
  nose: (g) => disc(g, 128, 142, 14, '#D7261B'), tear: (g) => disc(g, 74, 146, 7, '#2E86D1', 11), sport: (g) => { for (const x of [56, 168]) { g.fillStyle = K; g.fillRect(x, 134, 34, 11); } }, eye_scar: (g) => { line(g, 7, '#A33A3A', [62, 60], [98, 150]); line(g, 5, '#A33A3A', [68, 92], [92, 84]); },
  third_eye: (g) => { disc(g, 128, 54, 21, '#fff', 14); disc(g, 128, 54, 8, '#6A3BC4'); }, whiskers: (g) => { for (const y of [140, 152, 164]) { line(g, 4, K, [26, y - 6], [72, y]); line(g, 4, K, [230, y - 6], [184, y]); } disc(g, 128, 142, 8, '#E8607A'); },
  rat: (g) => FACE.whiskers(g), claw: (g) => { for (const x of [150, 172, 194]) line(g, 6, '#A3202A', [x, 60], [x - 24, 160]); }, band: (g) => { g.save(); g.translate(128, 142); g.rotate(-.1); g.fillStyle = '#E3B48A'; g.beginPath(); g.roundRect(-34, -10, 68, 20, 9); g.fill(); g.restore(); },
  filthy: (g) => { const r = rnd(9); for (let i = 0; i < 12; i++) disc(g, 30 + r() * 196, 40 + r() * 180, 6 + r() * 12, 'rgba(70,48,28,.35)'); }, frank: (g) => { line(g, 5, K, [150, 46], [214, 46]); for (let x = 160; x < 214; x += 16) line(g, 4, K, [x, 36], [x, 56]); }, rockstar: (g) => { g.fillStyle = 'rgba(120,40,200,.75)'; g.beginPath(); g.moveTo(190, 40); g.lineTo(150, 108); g.lineTo(176, 106); g.lineTo(158, 168); g.lineTo(206, 90); g.lineTo(182, 92); g.fill(); },
  beauty: (g) => disc(g, 172, 168, 4, K), chin: (g) => line(g, 6, 'rgba(0,0,0,.35)', [128, 218], [128, 236]), fan_favorite: (g) => { line(g, 10, '#D7261B', [36, 138], [78, 138]); line(g, 10, '#fff', [36, 150], [78, 150]); line(g, 10, '#D7261B', [178, 138], [220, 138]); line(g, 10, '#fff', [178, 150], [220, 150]); },
};

// ---------- cabeza (origen: el centro; mide 1 de ancho, arriba está en y=.46 y la cara en z=.45) ----------
const HEL = (c, vis) => G(at(scale(dome(.6, c), 1, .82, .98), 0, .1, -.02), at(box(1.1, .1, 1.08, shade(c, .8)), 0, .13, -.02), two((s) => at(box(.1, .3, .34, c), .53 * s, -.04, -.02)), vis);
const brim = (r, c, y = .34) => at(cyl(r, r, .05, c), 0, y, 0);
const ears = (c, f) => two((s) => f(s, c));
const cageOf = () => G([-.2, 0, .2].map((x) => tube([[x, .16, .56], [x, -.14, .66], [x * .8, -.42, .52]], .018, '#D6DAE0', METAL)), [-.05, -.26].map((y) => tube([[-.5, y, .3], [0, y, .67], [.5, y, .3]], .018, '#D6DAE0', METAL)));
const HAT = {
  _: (c) => HEL(c),
  cap: (c) => G(at(scale(dome(.56, c), 1, .78, 1), 0, .2, 0), at(scale(cyl(.36, .36, .04, shade(c, .8)), 1.15, 1, 1), 0, .21, .66, .1)), default_helmet_visor: (c) => HEL(c, at(scale(mesh(new T.CylinderGeometry(.6, .6, .3, 32, 1, true, -1, 2), '#BFE3FF', { transparent: true, opacity: .45, side: T.DoubleSide, roughness: .1 }), 1, 1, 1), 0, -.02, .02)),
  default_helmet_fishbowl: (c) => HEL(c, at(scale(mesh(new T.CylinderGeometry(.62, .56, .62, 32, 1, true, -1.2, 2.4), '#CFEAFF', { transparent: true, opacity: .32, side: T.DoubleSide, roughness: .1 }), 1, 1, 1), 0, -.18, .04)),
  cage: (c) => HEL(c, cageOf()), goalie: (c) => G(HEL(c, cageOf()), at(box(1.06, .3, .5, c, .14), 0, -.36, .1)), goalie_winter: (c) => G(HAT.goalie(c), at(ball(.13, '#fff'), 0, .68, 0)),
  hockey_mask: () => G(at(scale(ball(.5, '#F1EDE2'), 1, 1.04, .42), 0, -.02, .38), [[-.18, .1], [.18, .1]].map(([x, y]) => at(scale(ball(.085, K), 1, .8, .4), x, y, .575)), [[0, .3], [-.12, -.16], [.12, -.16], [0, -.26], [-.24, -.12], [.24, -.12]].map(([x, y]) => at(ball(.022, K), x, y, .575))),
  miner_hat: () => G(at(scale(dome(.58, '#F2B705'), 1, .8, 1.05), 0, .18, 0), at(scale(cyl(.68, .68, .05, '#D69E00'), 1, 1, 1.1), 0, .2, .03), at(cyl(.12, .14, .12, '#555', METAL), 0, .44, .5, PI / 2), at(cyl(.1, .1, .03, '#FFF3B0', GLOW('#FFF3B0')), 0, .44, .57, PI / 2)),
  viking_helmet: () => G(at(scale(dome(.58, '#9AA3AD', METAL), 1, .9, 1), 0, .15, 0), at(ring(.57, .05, '#8A6A33', METAL), 0, .17, 0, PI / 2), ears('#EFE3C8', (s, c) => tube([[.5 * s, .32, 0], [.82 * s, .42, 0], [.9 * s, .82, 0]], .07, c))),
  roman_helmet: () => G(at(scale(dome(.58, '#C79A3B', METAL), 1, .9, 1), 0, .13, 0), at(box(.14, .5, 1.1, '#C22A22', .07), 0, .66, -.08), two((s) => at(box(.08, .5, .3, '#C79A3B', .04, METAL), .5 * s, -.1, .22))),
  centurion: () => HAT.roman_helmet(), knight: () => G(at(cyl(.58, .6, 1, '#AEB6C0', METAL), 0, 0, 0), at(scale(dome(.58, '#AEB6C0', METAL), 1, .5, 1), 0, .5, 0), at(box(.78, .07, .08, K), 0, .1, .58), [-.16, 0, .16].map((x) => at(box(.04, .22, .06, K), x, -.24, .6))),
  soldier_helmet: () => G(at(scale(dome(.64, '#55613B'), 1, .82, 1.02), 0, .12, 0), at(scale(cyl(.68, .7, .05, '#4A5533'), 1, 1, 1.04), 0, .12, 0)), night_vision: () => G(HAT.soldier_helmet(), two((s) => at(cyl(.09, .11, .24, '#22272B', METAL), .17 * s, .08, .66, PI / 2)), two((s) => at(cyl(.08, .08, .02, '#6CFF7A', GLOW('#3BD94A')), .17 * s, .08, .79, PI / 2))),
  cowboy: () => G(at(scale(cyl(.95, .95, .05, '#8A5A2B'), 1, 1, .8), 0, .36, 0), ears('#8A5A2B', (s, c) => at(scale(ball(.2, c), .5, .5, 2.4), .88 * s, .42, 0)), at(scale(cyl(.4, .52, .5, '#8A5A2B'), 1, 1, .9), 0, .62, 0), at(ring(.5, .045, '#3A2413'), 0, .44, 0, PI / 2)),
  fedora: () => G(brim(.78, '#3B3D46'), at(cyl(.42, .52, .44, '#3B3D46'), 0, .58, 0), at(cyl(.515, .53, .12, '#111'), 0, .42, 0)), capone: () => HAT.fedora(), hattrick: () => G(HAT.top(), at(HAT.cap('#D7261B'), 0, .62, 0)), hunting_hat: () => HAT.ushanka('#C8411B'),
  top: () => G(brim(.74, '#17181D'), at(cyl(.5, .46, .78, '#17181D'), 0, .74, 0), at(cyl(.475, .47, .12, '#B3261E'), 0, .44, 0)), stpats_hat: () => G(brim(.74, '#1E8E3E'), at(cyl(.46, .5, .66, '#1E8E3E'), 0, .68, 0), at(cyl(.505, .51, .13, '#14161E'), 0, .44, 0), at(box(.2, .17, .05, '#F2C230', .02, METAL), 0, .44, .5)),
  boater_hat: () => G(brim(.78, '#E8CF94'), at(cyl(.5, .5, .28, '#E8CF94'), 0, .5, 0), at(cyl(.505, .505, .12, '#1F3A7A'), 0, .44, 0)), rice: () => at(cone(.92, .5, '#DDBf7A'), 0, .58, 0), beret: () => G(at(scale(ball(.6, '#8E1F2C'), 1.08, .32, 1.02), .08, .5, 0), at(cyl(.02, .02, .12, '#8E1F2C'), .08, .72, 0)), gallic: () => G(at(scale(dome(.58, '#C9A24A', METAL), 1, .9, 1), 0, .14, 0), ears('#fff', (s, c) => [0, 1, 2].map((i) => at(scale(ball(.2, c), .3, 1.5 - i * .25, .6), .62 * s, .5 - i * .1, -.08 - i * .15, 0, 0, -.35 * s))).flat()),
  beanie: (c) => G(at(scale(dome(.58, c), 1, .95, 1.02), 0, .16, 0), at(cyl(.6, .6, .2, shade(c, .75)), 0, .2, 0), at(ball(.14, '#fff'), 0, .76, 0)), dyno_toque: () => HAT.beanie('#3F9B4F'), propeller: () => G(at(scale(dome(.56, '#2E6FD1'), 1, .8, 1), 0, .2, 0), at(cyl(.02, .02, .16, '#888'), 0, .7, 0), at(box(.7, .03, .12, '#E5412D'), 0, .78, 0)),
  cow_beanie: () => G(at(scale(dome(.58, '#F5F5F2'), 1, .95, 1.02), 0, .16, 0), [[.3, .62, .3], [-.5, .42, .2], [.15, .42, .54], [-.3, .5, -.45]].map(([x, y, z]) => at(scale(ball(.15, K), 1, .8, 1), x, y, z)), ears('#E8D9B5', (s, c) => at(cone(.07, .22, c), .36 * s, .66, 0, 0, 0, -.5 * s)), ears('#F5F5F2', (s, c) => at(scale(ball(.14, c), 1.4, .6, .5), .66 * s, .36, 0))), pumpkin_beanie: () => HAT.beanie('#E8742C'),
  pumpkin_head: () => G([0, 1, 2, 3, 4, 5].map((i) => at(scale(ball(.58, '#E8742C'), .62, 1, 1.1), 0, .02, 0, 0, (i * PI) / 6)), at(cyl(.06, .09, .24, '#4A6B2A'), 0, .62, 0), two((s) => at(plate([[-.1, -.08], [.1, -.08], [0, .1]], .03, '#FFC933', GLOW('#FF9A1A')), .2 * s, .12, .58)), at(plate([[-.28, 0], [-.14, -.06], [-.06, .02], [.06, -.06], [.14, .02], [.28, 0], [.14, -.16], [-.14, -.16]], .03, '#FFC933', GLOW('#FF9A1A')), 0, -.16, .58)),
  nurse: () => G(at(box(.72, .3, .2, '#fff', .05), 0, .56, .18, -.15), at(box(.18, .05, .03, '#D7261B', .01), 0, .58, .29, -.15), at(box(.05, .18, .03, '#D7261B', .01), 0, .58, .29, -.15)), pope: () => G(at(scale(cone(.5, .9, '#FBF6E6'), 1, 1, .6), 0, .8, 0), at(cyl(.52, .54, .14, '#E0B23C', METAL), 0, .4, 0), at(box(.08, .6, .04, '#E0B23C', .01), 0, .72, .24, -.32)),
  beer: (c) => G(at(scale(dome(.58, c), 1, .8, 1), 0, .18, 0), two((s) => at(cyl(.13, .13, .36, '#E0A92C', METAL), .68 * s, .4, 0)), two((s) => tube([[.68 * s, .55, .05], [.6 * s, .3, .5], [.12 * s, -.2, .56]], .018, '#eee'))), octopus: () => G(at(scale(ball(.46, '#9B4BC4'), 1, 1.05, 1), 0, .68, 0), two((s) => at(ball(.09, '#fff'), .16 * s, .72, .42)), two((s) => at(ball(.045, K), .16 * s, .72, .5)), [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i * PI) / 4 + .4; return tube([[Math.cos(a) * .3, .4, Math.sin(a) * .3], [Math.cos(a) * .62, .34, Math.sin(a) * .62], [Math.cos(a) * .7, .02, Math.sin(a) * .7]], .07, '#9B4BC4'); })),
  arrow_head: () => G(at(cyl(.025, .025, 1.7, '#9A6B3A'), 0, .2, 0, 0, 0, PI / 2), at(cone(.07, .18, '#9AA3AD', METAL), .9, .2, 0, 0, 0, -PI / 2), at(box(.2, .2, .02, '#D7261B', .01), -.8, .2, 0)), cat_ears: () => G(ears('#22222A', (s, c) => G(at(scale(cone(.18, .34, c), 1, 1, .5), .32 * s, .6, 0, 0, 0, -.2 * s), at(scale(cone(.1, .22, '#F29BB2'), 1, 1, .4), .32 * s, .57, .06, 0, 0, -.2 * s)))),
  bunny_ears: () => G(ears('#F6F3F0', (s, c) => G(at(scale(ball(.16, c), .8, 2.4, .45), .22 * s, .8, 0, 0, 0, -.15 * s), at(scale(ball(.1, '#F29BB2'), .7, 2.6, .3), .22 * s, .8, .06, 0, 0, -.15 * s)))), astronaut: () => G(at(ball(.74, '#F4F5F7'), 0, 0, -.08), at(scale(ball(.6, '#E8A93A', { ...METAL, transparent: true, opacity: .55 }), 1, .84, .7), 0, .02, .3)),
  jester: () => G([['#C22A22', 1], ['#2E6FD1', -1]].map(([c, s]) => G(tube([[.1 * s, .5, 0], [.5 * s, .86, 0], [.86 * s, .5, 0]], .17, c), at(ball(.1, '#F2C230', METAL), .88 * s, .38, 0))), at(cyl(.56, .58, .18, '#F2C230'), 0, .36, 0)), unicorn: () => G(at(cone(.1, .6, '#F4D3F5', GLOW('#C98BD9')), 0, .72, .26, .35), ears('#fff', (s, c) => at(cone(.1, .26, c), .32 * s, .56, 0, 0, 0, -.2 * s))),
  chef: () => G(at(cyl(.52, .52, .3, '#fff'), 0, .5, 0), [0, 1, 2, 3, 4, 5].map((i) => at(ball(.3, '#fff'), Math.cos(i * 1.05) * .3, .82, Math.sin(i * 1.05) * .3)), at(ball(.34, '#fff'), 0, .92, 0)), cubana: () => HAT.cap('#4E6B3A'), lamp: () => at(cyl(.36, .74, .72, '#F3DFA8', { emissive: '#F3C85A', emissiveIntensity: .35, side: T.DoubleSide }), 0, .5, 0),
  plunger: () => G(at(dome(.34, '#C0392B'), 0, .44, 0), at(cyl(.05, .05, .9, '#C9975A'), 0, 1.15, 0)), deer_antlers: () => G(ears('#8A5A2B', (s, c) => G(tube([[.2 * s, .44, 0], [.46 * s, .76, 0], [.5 * s, 1.15, 0]], .05, c), tube([[.42 * s, .7, 0], [.68 * s, .84, 0], [.76 * s, 1.02, 0]], .04, c)))), angel_halo: () => at(ring(.42, .05, '#FFE27A', GLOW('#FFD23C')), 0, .82, 0, PI / 2 + .12),
  bucket: () => at(cyl(.6, .46, .66, '#9AA3AD', METAL), 0, .5, 0, PI), water_bucket: () => at(cyl(.6, .46, .66, '#2E86D1'), 0, .5, 0, PI), ram_horns: () => G(ears('#CDB68A', (s, c) => tube([[.42 * s, .36, 0], [.78 * s, .5, -.14], [.88 * s, .12, -.1], [.68 * s, -.08, .16], [.58 * s, .1, .26]], .1, c))), devil_horns: () => G(ears('#C22A22', (s, c) => tube([[.28 * s, .4, .1], [.44 * s, .62, .1], [.38 * s, .86, .1]], .065, c))),
  fez: () => G(at(cyl(.34, .44, .5, '#A8201F'), 0, .66, 0), tube([[0, .92, 0], [.36, .92, 0], [.4, .6, 0]], .02, '#F2C230')), '200IQ': () => G(at(scale(ball(.56, '#F2A0AE'), 1, .72, 1.05), 0, .5, 0), [-.3, -.1, .1, .3].map((x) => tube([[x, .6, .46], [x * 1.2, .92, 0], [x, .6, -.46]], .045, '#D9788A'))), UFO: () => G(at(scale(ball(.8, '#AEB6C0', METAL), 1, .22, 1), 0, .86, 0), at(dome(.36, '#8BF0B0', { transparent: true, opacity: .6 }), 0, .92, 0), [0, 1, 2, 3, 4, 5].map((i) => at(ball(.05, '#FFE27A', GLOW('#FFD23C')), Math.cos(i * 1.05) * .72, .84, Math.sin(i * 1.05) * .72))),
  umbrella_hat: () => G(at(scale(dome(.95, '#E5412D'), 1, .42, 1), 0, .74, 0), at(cyl(.02, .02, .5, '#999'), 0, .7, 0), at(ring(.55, .03, '#333'), 0, .36, 0, PI / 2)), kettle: () => G(at(scale(ball(.5, '#AEB6C0', METAL), 1, .8, 1), 0, .78, 0), at(ring(.32, .045, K, {}, PI), 0, 1.06, 0), tube([[.42, .74, 0], [.72, .84, 0], [.8, 1.06, 0]], .07, '#AEB6C0', METAL)), cauldron: () => G(at(scale(ball(.56, '#26262C'), 1, .8, 1), 0, .74, 0), at(cyl(.46, .46, .05, '#6CDB4A', GLOW('#47B52C')), 0, 1.1, 0), at(ring(.48, .05, '#26262C'), 0, 1.12, 0, PI / 2)),
  ushanka: (c) => { const f = /^#C8/.test(c || '') ? c : '#6B4A2E'; return G(at(scale(dome(.58, f), 1, .9, 1), 0, .18, 0), at(box(1, .28, .16, '#A98660', .07), 0, .36, .48), two((s) => at(box(.16, .62, .44, '#A98660', .07), .56 * s, -.06, 0))); }, executioner: () => G(at(box(1.1, 1.06, 1, '#1A191E', .26), 0, .02, 0), at(cone(.42, .5, '#1A191E'), 0, .72, 0), two((s) => at(scale(ball(.1, '#fff'), 1, .7, .3), .2 * s, .08, .5)), two((s) => at(scale(ball(.045, K), 1, 1, .4), .2 * s, .08, .53))), egg: () => G(at(scale(ball(.56, '#FBF8F0'), 1.1, .14, 1.02), 0, .5, 0), at(scale(ball(.24, '#F7B51C'), 1, .7, 1), 0, .58, 0)),
  futuristic_helmet: () => G(HEL('#2A2E3A', at(mesh(new T.CylinderGeometry(.62, .6, .2, 32, 1, true, -1.1, 2.2), '#3BE8F5', { ...GLOW('#1FC9DB'), side: T.DoubleSide }), 0, .05, .02))), lettuce_hat: () => G([0, 1, 2, 3, 4, 5, 6].map((i) => at(scale(ball(.34, i % 2 ? '#7CC24A' : '#A6DB6B'), 1, .6, 1), Math.cos(i * .9) * .34, .44 + (i % 2) * .08, Math.sin(i * .9) * .34)), at(ball(.3, '#C4EB94'), 0, .6, 0)),
  celebration: () => G(at(cone(.38, .82, '#E5418F'), 0, .82, 0), at(ball(.1, '#F2C230'), 0, 1.24, 0), [0, 1, 2].map((i) => at(ring(.3 - i * .09, .025, '#FFE27A'), 0, .58 + i * .2, 0, PI / 2))), robinhood_hat: () => G(at(scale(cone(.56, .5, '#2F7A3A'), 1, 1, 1.3), 0, .56, 0), at(scale(ball(.12, '#D7261B'), .3, 2.6, .6), .44, .72, -.1, .5)), samurai: () => G(at(scale(dome(.58, '#2A2A33', METAL), 1, .86, 1), 0, .15, 0), at(scale(cyl(.66, .76, .18, '#A8201F'), 1, 1, 1), 0, .1, -.06), two((s) => tube([[.06 * s, .44, .52], [.28 * s, .7, .56], [.34 * s, 1.02, .5]], .045, '#E0B23C', METAL))),
  tiara: () => G(at(ring(.5, .03, '#F2C230', METAL, PI), 0, .42, .04, -1.15), [-.26, 0, .26].map((x) => at(cone(.07, x ? .2 : .32, '#F2C230', METAL), x, .6, .4 - Math.abs(x) * .3)), at(ball(.06, '#E5418F', GLOW('#B0205F')), 0, .54, .46)), watermelon: () => G(at(scale(dome(.62, '#2F8F3E'), 1, .9, 1), 0, .1, 0), [0, 1, 2, 3].map((i) => at(ring(.6, .035, '#1C5E28', {}, PI), 0, .1, 0, 0, (i * PI) / 4)), at(ring(.59, .05, '#F5F0E0'), 0, .1, 0, PI / 2)), lobster_hat: () => G(at(scale(ball(.42, '#D4351C'), .9, .6, 1.3), 0, .6, 0), ears('#D4351C', (s, c) => G(tube([[.2 * s, .6, .4], [.6 * s, .66, .5], [.66 * s, .84, .6]], .055, c), at(scale(ball(.17, c), .8, 1.3, .6), .68 * s, 1, .62))), two((s) => at(ball(.05, K), .12 * s, .82, .46))),
  marching_band: () => G(at(cyl(.5, .48, .72, '#B3261E'), 0, .72, 0), at(cyl(.3, .3, .04, K), 0, .4, .46), at(scale(ball(.14, '#fff'), .8, 2.2, .8), 0, 1.3, .2), at(cyl(.505, .5, .1, '#F2C230', METAL), 0, .44, 0)), police: () => G(at(cyl(.7, .54, .24, '#1F2C52'), 0, .56, 0), at(cyl(.545, .545, .14, '#111'), 0, .4, 0), at(scale(cyl(.34, .34, .03, '#111'), 1.2, 1, 1), 0, .34, .46), at(plate(starPts(5, .11, .05), .03, '#F2C230', METAL), 0, .56, .6)),
  norman: () => G(at(cone(.6, .82, '#9AA3AD', METAL), 0, .56, 0), at(box(.1, .46, .05, '#9AA3AD', .02, METAL), 0, .04, .54)), biker: () => G(at(ball(.66, '#1D1E24', { roughness: .25 }, true), 0, .05, -.04), at(box(.98, .42, .3, '#5B6B80', .14, { roughness: .12, metalness: .5 }), 0, .1, .5)), boxer: () => G(at(scale(dome(.6, '#C22A22'), 1, .84, 1), 0, .12, 0), two((s) => at(box(.14, .56, .5, '#C22A22', .07), .53 * s, -.1, .06)), at(box(.98, .16, .12, '#C22A22', .06), 0, .3, .5)), camera_helmet: (c) => G(HEL(c), at(box(.24, .2, .26, '#22242B', .03), 0, .72, .06), at(cyl(.07, .07, .06, '#4C8FE0', METAL), 0, .72, .21, PI / 2)),
  pigeon: () => G(at(scale(ball(.3, '#8C95A3'), .9, .9, 1.35), 0, .7, -.05), at(ball(.18, '#5E7F86'), 0, 1, .26), at(cone(.05, .13, '#E8A93A'), 0, .98, .47, PI / 2), two((s) => at(ball(.03, '#E5412D'), .12 * s, 1.03, .38)), two((s) => at(scale(ball(.22, '#6B7482'), .3, .7, 1.4), .26 * s, .72, -.1))), fishhead: () => G(at(scale(ball(.62, '#5BA7C9', {}, true), .94, .94, 1.12), 0, .1, -.04), two((s) => at(ball(.14, '#fff'), .52 * s, .34, .2)), two((s) => at(ball(.07, K), .63 * s, .34, .25)), at(plate([[-.3, 0], [0, .44], [.16, 0]], .05, '#3C7F9E'), .02, .7, 0, 0, PI / 2), two((s) => at(scale(ball(.2, '#3C7F9E'), .3, .8, 1), .66 * s, 0, -.12))),
};
// los que tapan la cabeza entera
const FULL = new Set(['pumpkin_head', 'executioner', 'biker', 'fishhead', 'knight']);
// los que dejan ver el pelo debajo
const OPEN = new Set(['arrow_head', 'cat_ears', 'bunny_ears', 'unicorn', 'deer_antlers', 'angel_halo', 'ram_horns', 'devil_horns', 'tiara', 'nurse', 'hockey_mask', 'plunger', 'egg', 'pigeon', 'UFO']);

const cap0 = (c, sy = .62) => at(scale(dome(.565, c), 1, sy, 1), 0, .2, -.03);
const back0 = (c, h = .5) => at(box(1.06, h, .5, c, .16), 0, .46 - h / 2, -.28);
const HAIR = {
  buzzcut: (c) => cap0(c, .5), spiky: (c) => G(cap0(c, .55), [[0, .1], [.28, 0], [-.28, 0], [.15, -.3], [-.15, -.3], [.14, .3], [-.14, .3]].map(([x, z]) => at(cone(.13, .36, c), x, .62, z, z * .9, 0, -x * 1.3))), afro: (c) => G(at(ball(.74, c), 0, .4, -.18), at(ball(.4, c), .44, .2, -.12), at(ball(.4, c), -.44, .2, -.12)),
  ponytail: (c) => G(cap0(c), back0(c, .4), tube([[0, .36, -.5], [0, .34, -.82], [0, -.26, -.86]], .13, c)), karen: (c) => G(cap0(c, .74), back0(c, .78), two((s) => at(box(.16, .76, .6, c, .07), .54 * s, .06, .04)), at(box(.66, .18, .2, c, .08), -.16, .38, .42, 0, 0, .25)), viking: (c) => G(cap0(c), back0(c, .96), two((s) => tube([[.5 * s, .2, .12], [.58 * s, -.2, .18], [.5 * s, -.62, .3]], .08, c))),
  dreadlocks: (c) => G(cap0(c), Array.from({ length: 11 }, (_, i) => { const a = PI * .9 + (i * PI * 1.2) / 10; return tube([[Math.cos(a) * .46, .36, Math.sin(a) * .46], [Math.cos(a) * .62, 0, Math.sin(a) * .6], [Math.cos(a) * .6, -.52, Math.sin(a) * .58]], .065, c); })), malding: (c) => G(back0(c, .42), two((s) => at(box(.12, .34, .6, c, .05), .52 * s, .16, -.1))), jags: (c) => G(cap0(c), back0(c, .9)), bowl: (c) => G(at(scale(dome(.6, c), 1, .72, 1), 0, .14, 0), at(cyl(.6, .6, .16, c), 0, .14, 0)),
  lawyer: (c) => G(cap0(c, .66), back0(c, .5), at(scale(ball(.2, c), 2, .7, .8), .1, .5, .34)), baby: (c) => tube([[0, .44, .1], [.1, .66, .16], [-.02, .74, .2], [-.06, .62, .24]], .04, c), long_hairs: (c) => G(cap0(c), back0(c, 1.1), two((s) => at(box(.14, 1, .42, c, .06), .54 * s, -.04, -.08))), slick: (c) => G(cap0(c, .6), back0(c, .6)), mohawk: (c) => [-.34, -.17, 0, .17, .34].map((z) => at(scale(ball(.2, c), .42, 1.5, .8), 0, .6 - Math.abs(z) * .25, z)), top_knot: (c) => G(cap0(c, .56), at(ball(.18, c), 0, .68, -.08)),
};
const beardBase = (c, h = .3) => at(box(1.02, h, .3, c, .12), 0, -.3 - h / 3, .34);
const tash = (c, w = .2) => two((s) => tube([[.02 * s, -.14, .5], [w * s, -.16, .5], [(w + .12) * s, -.24, .46]], .045, c));
const BEARD = {
  full_beard: (c) => G(beardBase(c, .36), tash(c)), ol_joe: (c) => BEARD.full_beard(c), goon_beard: (c) => G(beardBase(c, .5), tash(c)), cowboy_beard: (c) => G(tash(c, .3)), horseshoe_chin_beard: (c) => G(tash(c), two((s) => at(box(.09, .36, .1, c, .04), .28 * s, -.32, .48))), shaolin_beard: (c) => G(tash(c), tube([[0, -.42, .46], [0, -.8, .52], [0, -1.1, .48]], .07, c)), chin_beard: (c) => at(box(.34, .24, .14, c, .06), 0, -.44, .44), ducktail_beard: (c) => G(beardBase(c, .24), tash(c), at(cone(.24, .5, c), 0, -.62, .42, PI)),
  napoleon_imperial_beard: (c) => G(tash(c, .28), at(cone(.07, .3, c), 0, -.42, .48, PI)), ultimate_mutton_chops_beard: (c) => two((s) => at(box(.24, .56, .5, c, .1), .46 * s, -.16, .26)), shenandoah: (c) => beardBase(c, .34), centurion: (c) => beardBase(c, .22), tusks: () => two((s) => tube([[.18 * s, -.22, .48], [.28 * s, -.34, .66], [.22 * s, -.06, .74]], .05, '#F3EBD3')),
};
// gafas: dos lentes y puente
const specs = (lens, frame, f = (s) => cyl(.17, .17, .03, lens, { roughness: .15, metalness: .3 }), o) => G(two((s) => at(f(s), .19 * s, .06, .5, PI / 2)), at(box(.12, .03, .03, frame, .01), 0, .08, .5), two((s) => at(box(.03, .04, .5, frame, .01), .5 * s, .08, .24)), two((s) => at(box(.16, .03, .03, frame, .01), .42 * s, .08, .49)));
const rims = (c, r = .16) => () => G(mesh(new T.TorusGeometry(r, .022, 10, 32), c).rotateX(PI / 2));
const sq = (c, o) => () => mesh(new T.RoundedBoxGeometry(.33, .04, .24, 3, .02), c, { roughness: .2, ...o });
const maskOf = (c, extra) => G(at(scale(ball(.5, c), 1.02, 1.02, .4), 0, 0, .38), two((s) => at(scale(ball(.08, K), 1.1, .9, .4), .19 * s, .08, .565)), extra);
const EYEW = {
  aviator_glasses: () => specs('#3E4A3C', '#D8B24A'), thug_glasses: () => specs('#111', '#111', sq('#111')), heart_glasses: () => specs('', '#E0284F', () => { const h = plate([[0, -.16], [.17, .03], [.13, .13], [.06, .14], [0, .07], [-.06, .14], [-.13, .13], [-.17, .03]], .03, '#E0284F'); return G(h.rotateX(-PI / 2)); }), star_glasses: () => specs('', '#F2C230', () => G(plate(starPts(5, .2, .1), .03, '#F2C230').rotateX(-PI / 2))), round_glasses: () => specs('', K, rims(K)), square_glasses: () => specs('', K, sq('#CFE6F5', { transparent: true, opacity: .6 })), browline_glasses: () => specs('', '#4A2E1C', sq('#CFE6F5', { transparent: true, opacity: .6 })),
  safety_glasses: () => at(box(.86, .26, .08, '#CDEBFA', .05, { transparent: true, opacity: .55 }), 0, .06, .5), science: () => at(box(.86, .3, .1, '#BFEBD0', .06, { transparent: true, opacity: .6 }), 0, .06, .5), led_glasses: () => at(box(.9, .2, .06, '#3BE8F5', .03, GLOW('#1FC9DB')), 0, .06, .5), cyborg: () => G(at(box(.44, .34, .08, '#8C95A3', .04, METAL), .22, .06, .47), at(ball(.07, '#FF2A2A', GLOW('#FF2A2A')), .19, .06, .52)), monocle: () => G(at(ring(.17, .025, '#E0B23C', METAL), .19, .06, .5), tube([[.34, 0, .5], [.44, -.24, .46], [.42, -.5, .36]], .01, '#E0B23C')), eye_patch: () => G(at(cyl(.15, .15, .03, K), .19, .06, .48, PI / 2), at(box(1.06, .04, .94, K, .02), 0, .22, 0, 0, 0, -.16)),
  '3d_glasses': () => G(at(box(.88, .28, .03, '#fff', .03), 0, .06, .48), at(box(.3, .17, .03, '#E5412D', .02), -.2, .06, .5), at(box(.3, .17, .03, '#2E86D1', .02), .2, .06, .5)), shutter_glasses: () => [-.08, -.02, .04, .1, .16].map((y) => at(box(.86, .03, .05, '#E5418F', .01), 0, y, .5)), vr_goggles: () => G(at(box(.92, .44, .3, '#22242B', .09), 0, .06, .56), at(box(1.08, .12, 1, '#3A3D47', .05), 0, .08, 0)), steampunk_glasses: () => two((s) => G(at(cyl(.18, .2, .14, '#A8702C', METAL), .2 * s, .06, .5, PI / 2), at(cyl(.13, .13, .02, '#7FC7A8'), .2 * s, .06, .58, PI / 2))), spiral: () => two((s) => G(at(cyl(.18, .18, .03, '#fff'), .2 * s, .06, .48, PI / 2), [.05, .1, .15].map((r) => at(ring(r, .012, K), .2 * s, .06, .5)))), magnifying: () => G(at(ring(.25, .04, '#3A2413'), .19, .06, .58), at(cyl(.24, .24, .02, '#D9F0FF', { transparent: true, opacity: .4 }), .19, .06, .58, PI / 2), at(cyl(.035, .045, .4, '#3A2413'), .46, -.28, .58, 0, 0, .7)),
  skull_mask: () => maskOf('#F1EDE2', G(at(cone(.05, .1, K), 0, -.1, .57), [-.12, -.04, .04, .12].map((x) => at(box(.02, .14, .03, K, .005), x, -.28, .555)))), panda_mask: () => G(maskOf('#FAFAF8', two((s) => at(scale(ball(.14, K), 1, 1.2, .35), .2 * s, .07, .55))), two((s) => at(ball(.17, K), .38 * s, .5, .2))), fox_mask: () => G(maskOf('#E8742C', at(cone(.16, .32, '#FBF3E8'), 0, -.14, .64, PI / 2)), two((s) => at(scale(cone(.16, .34, '#E8742C'), 1, 1, .5), .34 * s, .5, .26))), gas_mask: () => G(maskOf('#3A4038', at(cyl(.15, .17, .22, '#23272B', METAL), 0, -.22, .64, PI / 2)), two((s) => at(cyl(.14, .14, .04, '#A8C7B5', { roughness: .1 }), .2 * s, .1, .58, PI / 2))), rein: () => G(at(ring(.53, .035, '#6B4226'), 0, -.14, .03, PI / 2), at(ring(.53, .035, '#6B4226'), 0, .2, .03, PI / 2)),
};
const mth = (...a) => at(G(...a), .06, -.24, .5);
const MOUTHI = {
  rose: () => mth(at(cyl(.014, .014, .6, '#2F7A3A'), 0, 0, .05, 0, 0, PI / 2), at(ball(.09, '#D21F47'), .32, 0, .05)), carrot: () => mth(at(cone(.08, .44, '#E8742C'), 0, 0, .2, PI / 2)), pacifier: () => mth(at(cyl(.15, .15, .04, '#5CC3F2'), 0, 0, .04, PI / 2), at(ring(.08, .02, '#fff'), 0, -.04, .12)), whistle: () => mth(at(cyl(.09, .09, .1, '#C9CED6', METAL), 0, -.02, .16, 0, 0, PI / 2), at(box(.08, .05, .2, '#C9CED6', .02, METAL), 0, .04, .06)), puck: () => mth(at(cyl(.2, .2, .08, '#1B1B20'), 0, 0, .1)), water_bottle: () => mth(at(cyl(.1, .1, .36, '#5CC3F2', { transparent: true, opacity: .7 }), 0, .06, .3, PI / 2 - .3), at(cyl(.05, .06, .1, '#fff'), 0, 0, .08, PI / 2 - .3)),
  cherries: () => mth(two((s) => at(ball(.08, '#C4122F'), .08 * s, -.18, .1)), two((s) => tube([[0, .02, .04], [.06 * s, -.06, .1], [.08 * s, -.12, .1]], .01, '#2F7A3A'))), fish: () => mth(at(scale(ball(.14, '#7FA8BF'), 2.1, .9, .5), 0, 0, .1), at(plate([[0, 0], [.16, .12], [.16, -.12]], .03, '#7FA8BF'), .26, 0, .08)), star: () => mth(at(plate(starPts(5, .18, .08), .05, '#F2C230'), 0, 0, .04)), toast: () => mth(at(box(.36, .34, .06, '#D9A25A', .05), 0, -.04, .16, .5), at(box(.28, .26, .06, '#F3DDA8', .04), 0, -.03, .175, .5)), cellphone: () => mth(at(box(.2, .38, .04, '#1B1B20', .02), 0, 0, .1, .3)), cheddar: () => mth(at(plate([[-.16, -.08], [.18, -.08], [-.16, .1]], .16, '#F4B62B'), 0, 0, 0)), ring: () => mth(at(ring(.08, .018, '#E0B23C', METAL), -.06, .1, .04)), mouthpiece: () => mth(at(box(.34, .1, .08, '#2E6FD1', .04), -.06, .04, .01)),
  drumstick: () => mth(at(scale(ball(.15, '#B5692B'), 1, 1, 1.3), 0, 0, .22), at(cyl(.03, .03, .2, '#F3EBD3'), 0, 0, .46, PI / 2)), icecream: () => mth(at(cone(.1, .3, '#D9A25A'), 0, -.16, .14, PI), at(ball(.13, '#F7C7D6'), 0, .04, .14)), chocolate_sandwich: () => mth(at(box(.34, .08, .24, '#3A2116', .03), 0, .04, .14), at(box(.32, .07, .22, '#FBF3E0', .02), 0, -.02, .14), at(box(.34, .08, .24, '#3A2116', .03), 0, -.08, .14)), popsicle: () => mth(at(box(.16, .34, .1, '#E5412D', .06), 0, 0, .14), at(box(.04, .14, .03, '#DDBF7A', .01), 0, -.22, .14)),
};

// ---------- cuerpo ----------
// espalda: origen en el centro de la espalda, mirando hacia atrás (-z)
const wing = (c, o, sy = 1) => two((s) => { const m = plate([[0, 0], [.34, .5 * sy], [.9, .62 * sy], [1.05, .22 * sy], [.8, -.02], [.84, -.24], [.5, -.2], [.42, -.44], [.12, -.22]], .03, c, o); m.scale.x = s; return at(m, .1 * s, .1, -.06, 0, .35 * s, 0); });
const pack = (c, face) => G(at(box(.72, .8, .34, c, .14), 0, .02, -.18), at(box(.5, .3, .1, shade(c, .8), .05), 0, -.16, -.36), face);
const guitar = (c) => at(G(at(scale(cyl(.3, .3, .12, c), 1, 1, 1), 0, -.3, 0, PI / 2), at(cyl(.22, .22, .12, c), 0, .06, 0, PI / 2), at(box(.1, .86, .07, '#3A2413', .02), 0, .56, 0), at(box(.16, .2, .07, '#1B1B20', .03), 0, 1.04, 0), at(cyl(.09, .09, .13, K), 0, -.06, 0, PI / 2)), 0, 0, -.16, 0, 0, -.6);
const BACK = {
  acoustic_guitar: () => guitar('#C98A3E'), electric_guitar: () => guitar('#C22A22'), angel_wings: () => wing('#FAFAFA'), bat_wings: () => wing('#2A2233'), dragon_wings: () => wing('#8E1F1F'), bone_wings: () => wing('#EFE7D2'), salty: () => at(cyl(.24, .28, .8, '#EDEFF2'), 0, 0, -.3),
  fairy_wings: () => wing('#BFF0E4', { transparent: true, opacity: .7, emissive: '#5FCFB5', emissiveIntensity: .3 }), butterfly_wings: () => wing('#F08A24'), sword_back: () => at(G(at(box(.14, 1.3, .04, '#C9CED6', .01, METAL), 0, -.1, 0), at(box(.44, .08, .09, '#E0B23C', .03, METAL), 0, .58, 0), at(cyl(.045, .045, .3, '#3A2413'), 0, .76, 0)), 0, 0, -.1, 0, 0, .55), quiver: () => at(G(at(cyl(.16, .13, .86, '#7A4B25'), 0, 0, 0), [-.07, 0, .07].map((x, i) => G(at(cyl(.012, .012, .4, '#C9975A'), x, .58, 0), at(box(.08, .14, .01, i % 2 ? '#D7261B' : '#fff', .003), x, .74, 0)))), 0, .1, -.22, 0, 0, -.35), candy: () => at(G(at(cyl(.06, .06, 1.1, '#F6F3F0'), 0, -.2, 0), at(ring(.2, .06, '#D7261B', {}, PI), .2, .35, 0)), 0, 0, -.14, 0, 0, .3),
  templar_shield: () => G(at(plate([[-.44, .5], [.44, .5], [.44, -.1], [0, -.62], [-.44, -.1]], .07, '#F4F4F1'), 0, 0, -.18), at(box(.14, .86, .03, '#C22A22', .01), 0, .02, -.2), at(box(.72, .14, .03, '#C22A22', .01), 0, .18, -.2)), viking_shield: () => G(at(cyl(.56, .56, .07, '#8A5A2B'), 0, 0, -.14, PI / 2), at(ring(.55, .045, '#9AA3AD', METAL), 0, 0, -.16), at(ball(.15, '#9AA3AD', METAL), 0, 0, -.18)), jetpack: () => G(two((s) => G(at(cyl(.19, .19, .74, '#C9CED6', METAL), .22 * s, 0, -.24), at(dome(.19, '#D7261B'), .22 * s, .37, -.24), at(cone(.15, .36, '#FF9A1A', GLOW('#FF7A00')), .22 * s, -.56, -.24, PI)))), windup_key: () => G(at(cyl(.05, .05, .4, '#E0B23C', METAL), 0, 0, -.2, PI / 2), two((s) => at(ring(.16, .05, '#E0B23C', METAL), .17 * s, 0, -.42))), mjolnir_back: () => at(G(at(box(.6, .32, .32, '#8C95A3', .04, METAL), 0, .5, 0), at(cyl(.05, .05, .9, '#4A2E1C'), 0, -.04, 0)), 0, 0, -.2, 0, 0, .4), baguette: () => at(scale(ball(.16, '#D39A4A'), 1, 4.4, 1), 0, .1, -.18, 0, 0, .55), goalie_leg_pads: () => two((s) => at(box(.36, 1, .16, '#F4F4F1', .06), .21 * s, 0, -.14)),
  uni_backpack: () => pack('#F6EAF7', G(at(cone(.06, .28, '#F2C230'), 0, .5, -.2), two((s) => at(ball(.035, K), .14 * s, .18, -.34)))), cow_backpack: () => pack('#F5F5F2', G(at(ball(.12, K), .2, .2, -.3), at(box(.34, .16, .08, '#F29BB2', .05), 0, .02, -.36))), frog_backpack: () => pack('#5DB84A', two((s) => at(ball(.13, '#5DB84A'), .2 * s, .44, -.2))), monkey_backpack: () => pack('#8A5A2B', two((s) => at(ball(.14, '#D9A877'), .4 * s, .24, -.2))), lion_backpack: () => pack('#E0A32C', at(ring(.34, .1, '#9A5B1C'), 0, .1, -.26)),
};
// palo: origen en la mano de arriba; el palo baja hasta el suelo
const LIE = .94;
function stickOf(v, base, tapeC, tape) {
  const k = keyOf(v), L = 1.78, g = new T.Group(), b = M(base);
  const shaft = (c = b, r = .038, l = L) => at(cyl(r, r, l, c), 0, -l / 2 + .2, 0);
  // la pala, apoyada en el hielo: el palo va inclinado LIE
  const foot = (...a) => at(G(...a), 0, -L + .22, 0, 0, 0, -LIE);
  const blade = (c, w = .62, h = .17) => foot(at(box(w, h, .05, c, .02), w / 2 - .05, 0, 0));
  const S = {
    _: () => G(shaft(), blade(b), tape && foot(at(box(.45, .185, .065, tapeC, .02), .35, 0, 0)), at(cyl(.046, .046, .26, tapeC), 0, .08, 0)),
    goalie: () => G(shaft(), at(box(.14, .6, .05, b, .02), 0, -L + .55, 0), blade(b, .7, .24)), butcher: () => G(shaft('#4A2E1C'), at(box(.5, .86, .04, '#C9CED6', .02, METAL), .22, -L + .6, 0)), reinforced_cleaver: () => S.butcher(), skull_cleaver: () => S.butcher(), makeshift: () => G(shaft('#9A6B3A'), foot(at(box(.66, .18, .07, '#B98A54', .01), .24, .02, 0, 0, 0, .06)), at(box(.14, .24, .1, '#C9CED6', .03), 0, -L + .34, 0)), salmon: () => G(at(scale(ball(.17, '#E8826B'), .8, 5, .55), 0, -.68, 0), at(plate([[0, 0], [.34, -.2], [.1, -.06], [-.24, -.2]], .04, '#C9624C'), 0, -L + .28, 0)), scythe: () => G(shaft('#4A2E1C'), at(plate([[0, 0], [.4, .1], [.82, -.06], [.4, .2], [0, .18]], .03, '#C9CED6', METAL), 0, -L + .2, 0)),
    selfie_stick: () => G(shaft('#2A2B33', .025), at(box(.24, .44, .04, '#1B1B20', .02), .02, -L + .3, 0)), futuristick: () => G(shaft('#2A2E3A'), foot(at(box(.64, .15, .05, '#3BE8F5', .02, GLOW('#1FC9DB')), .26, 0, 0)), at(cyl(.045, .045, .5, '#3BE8F5', GLOW('#1FC9DB')), 0, -.9, 0)), neon: () => G(shaft(M('#FF4FD8', GLOW('#FF2BC8'))), blade(M('#FF4FD8', GLOW('#FF2BC8')))), lightning: () => at(plate([[0, .2], [.12, .2], [.04, -.5], [.2, -.5], [.06, -1.3], [.46, -1.56], [0, -1.5], [.02, -.66], [-.1, -.66]], .05, '#FFD23C', GLOW('#FFB800')), 0, 0, 0), golf_club: () => G(shaft('#C9CED6', .025), foot(at(scale(ball(.17, '#3A3D47', METAL), 1.5, .8, .8), .14, 0, 0))), bone_stick: () => G(shaft('#EFE7D2', .055), foot(at(scale(ball(.13, '#EFE7D2'), 2.2, .8, .7), .2, 0, 0)), two((s) => at(ball(.08, '#EFE7D2'), .06 * s, .22, 0))), usa: () => G(shaft('#1F3A7A'), blade('#C22A22')), doodle: () => G(shaft('#FBFBF8'), blade('#FBFBF8'), [0, 1, 2, 3].map((i) => at(cyl(.042, .042, .06, ['#E5412D', '#2E86D1', '#57B947', '#F2C230'][i]), 0, -.3 - i * .28, 0))),
  };
  const f = S[k]; g.add(G((f || S._)())); return [g, !k || /^default/.test(k) || !!f];
}
const gloveOf = (k, c) => ({
  boxing_gloves: () => G(ball(.23, '#C22A22'), at(cyl(.15, .17, .12, '#fff'), 0, .2, 0)), skeleton_gloves: () => G(box(.27, .3, .3, '#1B1B20', .08), [-.07, 0, .07].map((x) => at(box(.035, .22, .02, '#F1EDE2', .01), x, 0, .155))), goalie_gloves: () => at(box(.4, .5, .22, '#F4F4F1', .07), 0, .02, .04), scratch: () => G(box(.27, .3, .3, '#3A2A22', .08), [-.08, 0, .08].map((x) => at(cone(.03, .18, '#E8E3D5'), x, -.18, .12, PI))), frog_gloves: () => G(box(.28, .28, .3, '#5DB84A', .1), [-.1, 0, .1].map((x) => at(ball(.06, '#8EDB6E'), x, -.16, .1))), hook_gloves: () => G(at(cyl(.13, .16, .2, '#3A2413'), 0, .06, 0), at(ring(.13, .03, '#C9CED6', METAL, PI * 1.4), 0, -.16, 0)), fire_gloves: () => G(box(.27, .3, .3, '#E5531C', .08, GLOW('#C23A00')), [0, 1, 2].map((i) => at(cone(.06, .22, '#FFB52B', GLOW('#FF8A00')), (i - 1) * .09, .2, -.04))),
}[k] || (() => G(box(.28, .28, .3, c, .08), at(box(.3, .14, .32, shade(c, .75), .05), 0, .17, 0))))();
const GLOVES = ['boxing_gloves', 'skeleton_gloves', 'goalie_gloves', 'scratch', 'frog_gloves', 'hook_gloves', 'fire_gloves'];
const PUCK = { poker_chip: () => G(cyl(.2, .2, .07, '#C22A22'), at(cyl(.12, .12, .075, '#fff'))), donut: () => G(at(ring(.15, .075, '#D9A25A'), 0, .03, 0, PI / 2), at(ring(.15, .062, '#F58FB8'), 0, .06, 0, PI / 2)), grapefruit: () => G(cyl(.2, .2, .07, '#F4A340'), at(cyl(.17, .17, .075, '#F2665A'))), green: () => cyl(.2, .2, .07, '#2FAE4A') };

const TEAM = { home: '#1E6FC4', away: '#D8571B' };

// ---------- montaje ----------
// o: { ranura: clave | [clave, variante] }. Devuelve el grupo y las ranuras que sí se ven en el muñeco
export function buildSkin(o, side = 'home') {
  o = o || {};
  const team = TEAM[side] || TEAM.home, done = new Set(), g = new T.Group();
  const pick = (slot, table, ...a) => { const k = keyOf(o[slot]), f = k && Object.hasOwn(table, k) && k !== '_' ? table[k] : null; if (!f) return null; done.add(slot); const r = f(...a); return Array.isArray(r) ? G(r) : r; };
  const has = (s) => { if (o[s]) done.add(s); };
  ['skin_color'].forEach(has);
  const skin = hexOf(o.skin_color, '#F1B29B'), hairC = hexOf(o.hairstyle_color || o.hair_color, '#3B2618'), beardC = hexOf(o.facial_hair_color, hairC);

  // piernas
  const pk = PANTS[keyOf(o.pants)]; if (pk) done.add('pants');
  const pm = M(pk ? pk[0] : '#1E2130', pk ? { transparent: pk[1] < 1, opacity: pk[1], emissive: pk[0], emissiveIntensity: .18 } : {});
  two((s) => { g.add(at(box(.38, .62, .44, pm, .13), .23 * s, .56, 0), at(box(.4, .12, .46, team, .05), .23 * s, .34, 0), at(box(.34, .2, .56, '#1B1B20', .07), .23 * s, .17, .05), at(box(.05, .09, .62, '#D6DAE0', .02, METAL), .23 * s, .045, .05)); });
  // torso y brazos
  const jk = keyOf(o.jersey); if (jk && Object.hasOwn(JERSEY, jk)) done.add('jersey');
  const jm = jerseyMat(o.jersey, team);
  g.add(at(box(1.02, .88, .66, jm, .2), 0, 1.16, 0));
  if (jk === 'hoodie') g.add(at(ring(.34, .11, team), 0, 1.6, -.08, PI / 2 - .2)); if (jk === 'grimreaper') g.add(at(ring(.38, .12, '#17161B'), 0, 1.6, -.04, PI / 2 - .2));
  const gk = keyOf(o.gloves); if (GLOVES.includes(gk)) done.add('gloves');
  const arm = (pts) => tube(pts, .15, jm);
  g.add(arm([[.46, 1.46, 0], [.7, 1.22, .12], [.62, 1.04, .42]]), arm([[-.46, 1.46, 0], [-.72, 1.14, .1], [-.5, .84, .46]]));
  g.add(at(gloveOf(gk, shade(team, .6)), .58, .98, .52, .5), at(gloveOf(gk, shade(team, .6)), -.42, .76, .54, .5));
  // palo
  has('stick_base_color'); has('stick_tape_color');
  const [st, okS] = stickOf(o.stick, hexOf(o.stick_base_color, '#C9975A'), hexOf(o.stick_tape_color, '#F4F4F1'), true); if (o.stick && okS) done.add('stick');
  // de la mano derecha (arriba) a la izquierda y al hielo
  st.position.set(.7, 1.06, .56); st.rotation.z = -LIE; st.scale.x = -1; g.add(st);
  // disco
  const pu = pick('puck', PUCK) || cyl(.2, .2, .07, '#1B1B20'); g.add(at(pu, -.95, .05, .86));
  const bk = pick('back', BACK); if (bk) { bk.position.set(0, 1.2, -.33); g.add(bk); }

  // cabeza
  const head = new T.Group(); head.position.set(0, 2.06, .02);
  const full = FULL.has(keyOf(o.hat));
  if (!full) head.add(box(1, .92, .9, skin, .24)); if (!full) two((s) => head.add(at(scale(ball(.11, skin), .6, 1, 1), .5 * s, -.02, 0)));
  const layer = (slot, table, d) => { const k = keyOf(o[slot]); if (k && Object.hasOwn(table, k) && k !== '_') { done.add(slot); return table[k]; } return d ? table._ : null; };
  const hatK = keyOf(o.hat);
  const face = canvas(256, 256, (c) => { if (!full) for (const f of [layer('face_decal', FACE), layer('eyes_decal', EYES, 1), layer('mouth_decal', MOUTH, 1)]) if (f) { c.save(); f(c); c.restore(); } });
  const fm = new T.Mesh(new T.PlaneGeometry(.84, .84), new T.MeshStandardMaterial({ map: face, transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 })); fm.position.set(0, -.02, .4535); if (!full) head.add(fm);
  const hat = o.hat ? pick('hat', HAT, team) : HAT._(team);   // sin ranura: lleva el casco de serie ('none' = sin nada)
  if (hat) head.add(hat);
  const hairF = HAIR[keyOf(o.hairstyle)];
  if (hairF && (!hat || OPEN.has(hatK))) { const h = hairF(hairC); head.add(Array.isArray(h) ? G(h) : h); done.add('hairstyle'); ['hairstyle_color', 'hair_color'].forEach(has); }
  const bd = !full && pick('facial_hair', BEARD, beardC); if (bd) { head.add(bd); has('facial_hair_color'); }
  if (!full) for (const m of [pick('eyes_item', EYEW), pick('mouth_item', MOUTHI)]) if (m) head.add(m);
  g.add(head);
  for (const k of [...done]) if (!o[k]) done.delete(k);
  return { group: g, drawn: done };
}
const free = (obj) => obj.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); });

export function webgl() { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } }

// Visor: gira solo despacio, se arrastra (o con las flechas) y deja de pintar cuando no se ve. Devuelve los mandos.
export function mountSkin(el, outfit, { side = 'home', label = '' } = {}) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.18; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  const cv = r.domElement; cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label); el.appendChild(cv);
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .1, 40); cam.position.set(0, 2.05, 8.1); cam.lookAt(0, 1.45, 0);
  sc.add(new T.HemisphereLight('#FFFFFF', '#8FA6C4', 1.9));
  const sun = new T.DirectionalLight('#FFFFFF', 2.6); sun.position.set(2.6, 5, 4.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 3.6, bottom: -1.6, far: 14 }); sun.shadow.radius = 5; sun.shadow.normalBias = .03; sc.add(sun);
  const rim = new T.DirectionalLight('#9CC4FF', 1.5); rim.position.set(-3, 3, -4); sc.add(rim);
  const ice = new T.Mesh(new T.CircleGeometry(1.5, 56), new T.MeshStandardMaterial({ color: '#DCEBF7', roughness: .35 })); ice.rotation.x = -PI / 2; ice.receiveShadow = true;
  const turn = new T.Group(); turn.add(ice); sc.add(turn);
  let cur = null, yaw = -.35, vel = 0, drag = null, raf = 0, last = 0, seen = true, dead = false, idle = 0;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const paint = () => { turn.rotation.y = yaw; r.render(sc, cam); };
  function set(s, o = outfit) { outfit = o; if (cur) { turn.remove(cur.group); free(cur.group); } cur = buildSkin(outfit, s); turn.add(cur.group); paint(); return cur.drawn; }
  const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .8 ? 27 * (.8 / (w / h)) : 27; cam.updateProjectionMatrix(); paint(); };
  function tick(ts) {
    raf = 0; if (dead || !seen || document.hidden) return;
    if (!cv.isConnected) { destroy(); return; }
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (!drag) { yaw += vel * dt; vel *= Math.pow(.04, dt); if (!calm && ts > idle) yaw += .35 * dt; }
    paint();
    if (drag || Math.abs(vel) > .02 || !calm) go();
  }
  const go = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
  const rest = () => { idle = performance.now() + 3500; };
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: performance.now() }; vel = 0; cv.setPointerCapture(e.pointerId); go(); });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .011, n = performance.now(); yaw += d; vel = d / Math.max(.008, (n - drag.t) / 1000); drag = { x: e.clientX, t: n }; go(); });
  const up = () => { if (!drag) return; if (performance.now() - drag.t > 80) vel = 0; drag = null; rest(); go(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' ? -.25 : e.key === 'ArrowRight' ? .25 : 0; if (d) { e.preventDefault(); yaw += d; rest(); paint(); go(); } });
  const io = new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) go(); }); io.observe(cv);
  const ro = new ResizeObserver(size); ro.observe(el);
  const vis = () => { if (!document.hidden) go(); }; document.addEventListener('visibilitychange', vis);
  function destroy() { if (dead) return; dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', vis); free(sc); r.dispose(); r.forceContextLoss(); cv.remove(); }
  const drawn = set(side); size(); go();
  return { drawn, set, destroy, face: (a) => { yaw = a; rest(); paint(); }, png: () => { paint(); return new Promise((ok) => cv.toBlob(ok, 'image/png')); } };
}
export const KNOWN = { stick: ['goalie', 'butcher', 'reinforced_cleaver', 'skull_cleaver', 'makeshift', 'salmon', 'scythe', 'selfie_stick', 'futuristick', 'neon', 'lightning', 'golf_club', 'bone_stick', 'usa', 'doodle'], hat: Object.keys(HAT), hairstyle: Object.keys(HAIR), facial_hair: Object.keys(BEARD), eyes_item: Object.keys(EYEW), mouth_item: Object.keys(MOUTHI), back: Object.keys(BACK), jersey: Object.keys(JERSEY), eyes_decal: Object.keys(EYES), mouth_decal: Object.keys(MOUTH), face_decal: Object.keys(FACE), gloves: GLOVES, puck: Object.keys(PUCK), pants: Object.keys(PANTS) };
// ¿sabemos dibujar este objeto? (los colores, siempre)
export const canDraw = (ty, k) => k !== '_' && ((KNOWN[ty] || []).includes(k) || (/_color$/.test(ty || '') && ty !== 'hair_color' && /_[0-9a-f]{6}$/i.test(k)));
