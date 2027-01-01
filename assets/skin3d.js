// El personaje de Slapshot: Rebound con lo que lleva puesto un jugador (API oficial: /players/<id>/outfit).
// Los modelos son los del juego, usados con permiso de Oddshot. NO están en este repositorio (es público): se sirven desde /m3d/
// (ver «Modelos 3D» en el README). Si no están, webgl()/ready() lo dicen y la web enseña solo la lista, como siempre.
//   m3d/index.json   { i: { ranura: { clave: archivo } }, b: archivo del cuerpo }
//   m3d/i/<h>.bin    [u32 largo][json][mallas]: v = variantes, M = materiales, G = mallas (posiciones u16, normales i8, uv f32, índices)
//   m3d/t/<h>.webp   texturas
import * as T from './vendor/three.js';

const BASE = '/m3d/', MASK_SRGB = true;
const keyOf = (v) => String((Array.isArray(v) ? v[0] : v) || '').toLowerCase(), varOf = (v) => (Array.isArray(v) ? v[1] : 'default');
const hexOf = (v) => { const m = /_([0-9a-f]{6})$/i.exec(keyOf(v)); return m ? '#' + m[1] : null; };
// colores de equipo de serie del juego
const TEAM = { home: ['#EE4A4A', '#3D3D3D'], away: ['#4A8FEE', '#F2F2F2'] };
const DEF = { skin: '#F2B39C', hair: '#382929', base: '#C69C6D', tape: '#1D1D1D' };

// ---------- archivos ----------
let IDX = null;
const items = new Map(), texs = new Map(), masks = new Map();
export const ready = () => (IDX || (IDX = fetch(BASE + 'index.json').then((r) => { if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw new Error('sin modelos'); return r.json(); }).catch((e) => { IDX = null; throw e; })));
const has = (o, k) => !!o && Object.hasOwn(o, k);
function load(h) {
  if (!/^[0-9a-f]{10}$/.test(h)) return Promise.reject(new Error('archivo'));
  if (!items.has(h)) items.set(h, fetch(`${BASE}i/${h}.bin`).then((r) => { if (!r.ok) throw new Error('modelo ' + r.status); return r.arrayBuffer(); }).then((b) => {
    const n = new DataView(b).getUint32(0, true), d = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
    d.buf = b; d.off = 4 + n; d.geo = []; return d;
  }).catch((e) => { items.delete(h); throw e; }));
  return items.get(h);
}
function geom(d, i) {
  if (d.geo[i]) return d.geo[i];
  const a = d.G[i], g = new T.BufferGeometry(), o = d.off, pos = new Float32Array(a.n * 3), nor = new Float32Array(a.n * 3);
  const p = new Uint16Array(d.buf, o + a.p, a.n * 4), q = new Int8Array(d.buf, o + a.q, a.n * 4);
  for (let k = 0; k < a.n; k++) for (let j = 0; j < 3; j++) { pos[k * 3 + j] = a.o[j] + (p[k * 4 + j] / 65535) * a.s[j]; nor[k * 3 + j] = q[k * 4 + j] / 127; }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(d.buf, o + a.u, a.n * 2), 2));
  g.setIndex(new T.BufferAttribute(a.n < 65536 ? new Uint16Array(d.buf, o + a.i, a.c) : new Uint32Array(d.buf, o + a.i, a.c), 1));
  return (d.geo[i] = g);
}
function img(h) {
  if (!/^[0-9a-f]{10}$/.test(h)) return Promise.resolve(null);
  if (!texs.has(h)) texs.set(h, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { texs.delete(h); ok(null); }; i.src = `${BASE}t/${h}.webp`; }));
  return texs.get(h);
}
async function tex(h, color, st) {
  const i = h && await img(h); if (!i) return null;
  const t = new T.Texture(i); t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
  if (st) { t.repeat.set(st[0], st[1]); t.offset.set(st[2], st[3]); }
  t.needsUpdate = true; return t;
}

// ---------- colores ----------
const C3 = (a) => new T.Color().setRGB(a[0], a[1], a[2], T.SRGBColorSpace);
// 0 pelo · 1 barba · 2 palo · 3 cinta · 4 piel · 5 color del equipo · 6 segundo color
const pal = (o, side) => { const hair = hexOf(o.hairstyle_color || o.hair_color) || DEF.hair; return [hair, hexOf(o.facial_hair_color) || hair, hexOf(o.stick_base_color) || DEF.base, hexOf(o.stick_tape_color) || DEF.tape, hexOf(o.skin_color) || DEF.skin, ...(TEAM[side] || TEAM.home)].map((h) => new T.Color(h)); };
const css = (c, P) => { const x = c.t ? P[4 + c.t].clone() : C3(c.c); if (c.t && c.s !== undefined) { const h = x.getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace); x.setRGB(Math.min(1, h.r * c.s), Math.min(1, h.g * c.s), Math.min(1, h.b * c.s), T.SRGBColorSpace); } return '#' + x.getHexString(T.SRGBColorSpace); };
const dim = (c, k) => { const h = c.getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace); return new T.Color().setRGB(Math.min(1, h.r * k), Math.min(1, h.g * k), Math.min(1, h.b * k), T.SRGBColorSpace); };

// ---------- materiales ----------
async function mat(m, e, P) {
  if (!m) return new T.MeshStandardMaterial({ color: '#888' });
  const [map, mk, ms, nm, em] = await Promise.all([tex(m.t, true, m.st), tex(m.k, MASK_SRGB, m.st), tex(m.ms, false, m.st), tex(m.nm, false, m.st), tex(m.et, true, m.st)]);
  const o = { color: C3(m.c || [1, 1, 1]), map, side: m.d ? T.DoubleSide : T.FrontSide };
  if (m.tr) Object.assign(o, { transparent: true, opacity: m.a ?? 1, depthWrite: (m.a ?? 1) > .9 });
  if (m.cl) o.alphaTest = m.cl;
  // e.b: el color lo pone el jugador o su equipo; e.bc: color fijo
  let c = e.bc ? C3(e.bc) : e.b !== undefined ? P[e.b] : null;
  if (c) { c = dim(c, (e.bs ?? 1) * (1 + (e.bo || 0))); o.color = c; }
  if (m.u) return new T.MeshBasicMaterial(o);
  Object.assign(o, { roughness: ms ? 1 : m.r ?? .5, metalness: ms ? 1 : m.mt ?? 0, roughnessMap: ms, metalnessMap: ms, normalMap: nm });
  if (e.em && c) Object.assign(o, { emissive: c, emissiveIntensity: Math.min(1, e.em) });
  else if (m.e || em) Object.assign(o, { emissive: C3((m.e || [1, 1, 1]).map((v) => Math.min(1, v))), emissiveMap: em });
  const M = m.ir ? new T.MeshPhysicalMaterial({ ...o, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [180, 620] }) : new T.MeshStandardMaterial(o);
  if (mk) {
    // cada canal de la máscara trae el sombreado de una zona (negra en la textura): se suma ya teñido
    const cs = [0, 1, 2].map((i) => (m.kc && m.kc[i] ? C3(m.kc[i]) : new T.Color('#fff'))); for (const [ch, ty] of e.k || []) if (cs[ch] && P[ty]) cs[ch] = P[ty];
    M.userData.extra = [mk];
    M.onBeforeCompile = (s) => {
      s.uniforms.mkT = { value: mk }; cs.forEach((v, i) => { s.uniforms['mk' + i] = { value: v }; });
      s.fragmentShader = 'uniform sampler2D mkT;uniform vec3 mk0,mk1,mk2;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
vec3 mkv=texture2D(mkT,vMapUv).rgb;vec3 mkc=mk0*mkv.r+mk1*mkv.g+mk2*mkv.b;diffuseColor.rgb=min(vec3(1.),diffuseColor.rgb+mkc);
#endif`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
#if defined(USE_MAP)&&defined(USE_EMISSIVEMAP)
totalEmissiveRadiance*=dot(mkc,vec3(1.))<.02?vec3(1.):mkc;
#endif`);
    };
    M.customProgramCacheKey = () => 'mk';
  }
  return M;
}
async function build(d, list, P) {
  const g = new T.Group();
  const ms = await Promise.all((list || []).map(async (e) => { const k = new T.Mesh(geom(d, e.g), await mat(d.M[e.m], e, P)); k.castShadow = !k.material.transparent; k.receiveShadow = true; return k; }));
  ms.forEach((m) => g.add(m)); return g;
}
// pinta varias capas (con su color) en una sola textura
async function paint(size, bg, layers) {
  const c = document.createElement('canvas'), tmp = document.createElement('canvas'); c.width = c.height = tmp.width = tmp.height = size;
  const g = c.getContext('2d'), h = tmp.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, size, size);
  for (const l of layers) {
    const i = l && l.t && await img(l.t); if (!i) continue;
    h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, size, size); h.drawImage(i, 0, 0, size, size);
    if (l.c) { h.globalCompositeOperation = l.solid ? 'source-in' : 'multiply'; h.fillStyle = l.c; h.fillRect(0, 0, size, size); if (!l.solid) { h.globalCompositeOperation = 'destination-in'; h.drawImage(i, 0, 0, size, size); } }
    g.drawImage(tmp, 0, 0);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- montaje ----------
const DEFAULTS = { hat: null, hairstyle: 'default_hairstyle', jersey: 'default_jersey', gloves: 'default_gloves', stick: 'default_stick', pants: 'default_pants', puck: 'default_puck', eyes_decal: 'default_eyes', mouth_decal: 'default_mouth' };
const SLOTS = ['hat', 'hairstyle', 'facial_hair', 'eyes_item', 'mouth_item', 'eyes_decal', 'mouth_decal', 'face_decal', 'jersey', 'back', 'gloves', 'pants', 'stick', 'puck'];
const COLORS = { skin_color: 1, hairstyle_color: 1, hair_color: 1, facial_hair_color: 1, stick_base_color: 1, stick_tape_color: 1 };
// Devuelve { group, drawn }: drawn son las ranuras del traje que sí salen
export async function buildSkin(o, side = 'home') {
  o = o || {};
  const I = (await ready()).i, P = pal(o, side), drawn = new Set(Object.keys(o).filter((k) => COLORS[k] && hexOf(o[k]))), S = {};
  const body = load((await ready()).b);
  await Promise.all(SLOTS.map(async (s) => {
    let k = keyOf(o[s]), v = varOf(o[s]); if (k === 'none') { drawn.add(s); return; }
    if (!k || !has(I[s], k)) { k = DEFAULTS[s]; v = 'default'; if (!k || !has(I[s], k)) return; } else if (o[s]) drawn.add(s);
    try { const d = await load(I[s][k]); S[s] = { d, v: d.v[v] || d.v.default || Object.values(d.v)[0] }; } catch { drawn.delete(s); }
  }));
  // lo que cada objeto obliga a quitar
  let noHead = false, noEars = false;
  for (const s of SLOTS) if (S[s]) { const { d, v } = S[s]; for (const x of [...(d.x || []), ...(v.x || [])]) if (S[x] && x !== s) delete S[x]; noHead = noHead || d.dh || v.dh; noEars = noEars || d.de || v.de; }
  const g = new T.Group(), B = await body, part = (n, m) => B.B.filter((x) => x[0] === n).map(([, sub, i]) => { const k = new T.Mesh(geom(B, i), Array.isArray(m) ? m[sub] || m[0] : m); k.castShadow = k.receiveShadow = true; return k; });
  const std = (c, x) => new T.MeshStandardMaterial({ color: c, roughness: .72, ...x });
  const pref = (s) => (S[s] ? (side === 'away' && S[s].v.w ? S[s].v.w : S[s].v.p) : null);
  const addSlot = async (s, to = g) => { const l = pref(s); if (l) to.add(await build(S[s].d, l, P)); return !!l; };
  const jobs = [];
  // cabeza y cara
  if (!noHead) jobs.push((async () => {
    const lay = (s) => { const v = S[s] && S[s].v; return v && v.t ? { t: v.t, c: v.c ? css(v.c, P) : null, solid: 1 } : null; };
    const map = await paint(1024, '#' + P[4].getHexString(T.SRGBColorSpace), [lay('face_decal'), lay('eyes_decal'), lay('mouth_decal')]);
    g.add(...part('head', std('#fff', { map }))); if (!noEars) g.add(...part('ears', std(P[4])));
  })());
  // camiseta: color de base y dos dibujos teñidos, más las piezas que tenga (capuchas, hombreras...)
  jobs.push((async () => {
    const v = S.jersey && S.jersey.v; if (v && v.p) await addSlot('jersey');
    if (v && v.hb) return;
    const map = v ? await paint(1024, css(v.c0, P), [v.t1 && { t: v.t1, c: css(v.c1, P) }, v.t2 && { t: v.t2, c: css(v.c2, P) }]) : await paint(8, '#' + P[5].getHexString(T.SRGBColorSpace), []);
    g.add(...part('body', std('#fff', { map })));
  })());
  jobs.push((async () => { if (!await addSlot('pants')) g.add(...part('pants', std('#141414'))); })());
  for (const s of ['hat', 'hairstyle', 'facial_hair', 'eyes_item', 'mouth_item', 'back']) jobs.push(addSlot(s));
  // manos y palo, colocados como en el juego
  const hands = new T.Group(), hold = new T.Group(); hands.scale.setScalar(.75); hands.rotation.y = Math.PI / 2 - .55; hold.position.set(.346, 0, .242); hands.add(hold); g.add(hands);
  jobs.push((async () => { if (!await addSlot('gloves', hold)) hold.add(...part('gloves', std('#222626'))); })());
  jobs.push((async () => { if (!await addSlot('stick', hold)) hold.add(...part('stick', [std(P[3]), std(P[2])])); })());
  jobs.push((async () => {
    const p = new T.Group(); g.userData.puck = p; p.position.set(-1.75, .17, 2.15); p.rotation.y = .4; g.add(p); if (await addSlot('puck', p)) return;
    const v = S.puck && S.puck.v; p.add(...part('puck', std('#fff', { map: await paint(512, v && v.cu ? '#' + C3(v.cu).getHexString(T.SRGBColorSpace) : '#1B1B20', [v && v.t && { t: v.t, c: v.c ? '#' + C3(v.c).getHexString(T.SRGBColorSpace) : null }]) })));
  })());
  await Promise.all(jobs);
  return { group: g, drawn };
}
const free = (obj) => obj.traverse((m) => { if (!m.isMesh) return; for (const x of [].concat(m.material)) { for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (x[k]) x[k].dispose(); (x.userData.extra || []).forEach((t) => t.dispose()); x.dispose(); } m.geometry.dispose(); });

export function webgl() { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } }
// ¿hay modelo de este objeto?
export async function canDraw(ty, k) { try { const I = (await ready()).i; return has(I[ty], keyOf(k)) || (!!COLORS[ty] && !!hexOf(k)); } catch { return false; } }

// Visor: gira solo despacio, se arrastra (o con las flechas) y deja de pintar cuando no se ve. Devuelve los mandos.
export async function mountSkin(el, outfit, { side = 'home', label = '', focus = '' } = {}) {
  let cur = await buildSkin(outfit, side); if (!el.isConnected) return null;
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  const cv = r.domElement; cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label); el.appendChild(cv);
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 80);
  const pm = new T.PMREMGenerator(r), env = pm.fromScene(new T.RoomEnvironment(), .04).texture; pm.dispose(); sc.environment = env; sc.environmentIntensity = .55;
  sc.add(new T.HemisphereLight('#FFFFFF', '#8FA0BC', .75));
  const sun = new T.DirectionalLight('#FFFFFF', 1.75); sun.position.set(3, 8, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 7, bottom: -3, far: 24 }); sun.shadow.radius = 5; sun.shadow.normalBias = .04; sc.add(sun);
  const ice = new T.Mesh(new T.CircleGeometry(2.9, 64), new T.MeshStandardMaterial({ color: '#E4EFF8', roughness: .4 })); ice.rotation.x = -Math.PI / 2; ice.receiveShadow = true;
  const turn = new T.Group(); turn.add(ice, cur.group); sc.add(turn);
  if (focus === 'puck') { const p = cur.group.userData.puck; cur.group.children.forEach((c) => { c.visible = c === p; }); p.position.set(0, .17, 0); }
  const far = focus === 'head' ? [3.2, 11] : focus === 'puck' ? [.15, 5] : focus === 'stick' ? [1.5, 13] : [2.25, 18.4];
  let yaw = focus === 'back' ? 2.7 : -.5, vel = 0, drag = null, raf = 0, last = 0, seen = true, dead = false, idle = performance.now() + 1500, job = 0;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const draw = () => { turn.rotation.y = yaw; r.render(sc, cam); };
  const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h || dead) return; r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(w, h, false); cam.aspect = w / h; const k = Math.max(1, .86 / cam.aspect); cam.position.set(0, far[0] + far[1] * (focus === 'puck' ? .5 : .1), far[1] * k); cam.lookAt(0, far[0], 0); cam.updateProjectionMatrix(); draw(); };
  async function set(s, o = outfit) { const n = ++job, next = await buildSkin(o, s); if (n !== job || dead) { free(next.group); return null; } outfit = o; turn.remove(cur.group); free(cur.group); cur = next; turn.add(cur.group); draw(); return cur.drawn; }
  function tick(ts) {
    raf = 0; if (dead || !seen || document.hidden) return;
    if (!cv.isConnected) { destroy(); return; }
    const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
    if (!drag) { yaw += vel * dt; vel *= Math.pow(.04, dt); if (!calm && ts > idle) yaw += .35 * dt; }
    draw();
    if (drag || Math.abs(vel) > .02 || !calm) go();
  }
  const go = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
  const rest = () => { idle = performance.now() + 3500; };
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, t: performance.now() }; vel = 0; cv.setPointerCapture(e.pointerId); go(); });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .011, n = performance.now(); yaw += d; vel = d / Math.max(.008, (n - drag.t) / 1000); drag = { x: e.clientX, t: n }; go(); });
  const up = () => { if (!drag) return; if (performance.now() - drag.t > 80) vel = 0; drag = null; rest(); go(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' ? -.25 : e.key === 'ArrowRight' ? .25 : 0; if (d) { e.preventDefault(); yaw += d; rest(); draw(); go(); } });
  const io = new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) go(); }); io.observe(cv);
  const ro = new ResizeObserver(size); ro.observe(el);
  const vis = () => { if (!document.hidden) go(); }; document.addEventListener('visibilitychange', vis);
  function destroy() { if (dead) return; dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', vis); free(sc); env.dispose(); r.dispose(); r.forceContextLoss(); cv.remove(); }
  size(); go();
  return { drawn: cur.drawn, set, destroy, face: (a) => { yaw = a; rest(); draw(); }, png: () => { draw(); return new Promise((ok) => cv.toBlob(ok, 'image/png')); } };
}
