// Recorte automático de la skin (quitar el fondo de una captura del juego), todo en el navegador.
// Modelo: U²-Net pequeño (u2netp, 4,6 MB, Apache-2.0, de rembg) con ONNX Runtime Web (MIT). Los dos se sirven desde
// la propia web (assets/models, assets/vendor/ort) y solo se descargan la primera vez que alguien recorta (~16 MB, unos 6 comprimidos).
// La imagen no sale del dispositivo.
const SIDE = 320;
let ready = null;
function session() {
  if (!ready) ready = (async () => {
    const ort = await import('./vendor/ort/ort.wasm.min.mjs');
    ort.env.wasm.wasmPaths = new URL('./vendor/ort/', import.meta.url).href;
    ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
    const s = await ort.InferenceSession.create(new URL('./models/u2netp.onnx', import.meta.url).href, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    return { ort, s };
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// ¿La imagen ya viene recortada (con fondo transparente)?
export function hasAlpha(img) {
  const k = Math.min(1, 256 / Math.max(img.width, img.height)), c = canvas(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k)));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let t = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 200) t++;
  return t / (d.length / 4) > 0.02;
}
// Máscara (0-1, SIDE×SIDE) del jugador
async function mask(img) {
  const { ort, s } = await session();
  const c = canvas(SIDE, SIDE), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, SIDE, SIDE);
  const px = x.getImageData(0, 0, SIDE, SIDE).data, N = SIDE * SIDE, inp = new Float32Array(3 * N);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  for (let i = 0; i < N; i++) for (let ch = 0; ch < 3; ch++) inp[ch * N + i] = (px[i * 4 + ch] / 255 - mean[ch]) / std[ch];
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', inp, [1, 3, SIDE, SIDE]) });
  const o = out[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < N; i++) { if (o[i] < lo) lo = o[i]; if (o[i] > hi) hi = o[i]; }
  // bordes nítidos: lo dudoso (por debajo de 0,25) fuera, lo de más de 0,55 dentro, y en medio, suave
  const a = new Float32Array(N); for (let i = 0; i < N; i++) { const v = (o[i] - lo) / (hi - lo + 1e-8); a[i] = Math.max(0, Math.min(1, (v - 0.25) / 0.3)); }
  // solo la pieza más grande (el jugador)...
  const lab = new Int32Array(N), q = new Int32Array(N); let best = 0, bestN = 0, id = 0;
  for (let i = 0; i < N; i++) {
    if (a[i] < 0.5 || lab[i]) continue;
    id++; let h = 0, t = 0; q[t++] = i; lab[i] = id; let n = 0;
    while (h < t) { const p = q[h++]; n++; const px_ = p % SIDE, py_ = (p / SIDE) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = px_ + dx, ny = py_ + dy; if (nx < 0 || ny < 0 || nx >= SIDE || ny >= SIDE) continue; const j = ny * SIDE + nx; if (!lab[j] && a[j] >= 0.5) { lab[j] = id; q[t++] = j; } } }
    if (n > bestN) { bestN = n; best = id; }
  }
  if (!best) return null;
  let keep = new Uint8Array(N); for (let i = 0; i < N; i++) keep[i] = lab[i] === best ? 1 : 0;
  for (let it = 0; it < 3; it++) { const k2 = keep.slice(); for (let i = 0; i < N; i++) if (!keep[i]) { const x_ = i % SIDE, y_ = (i / SIDE) | 0; if ((x_ > 0 && keep[i - 1]) || (x_ < SIDE - 1 && keep[i + 1]) || (y_ > 0 && keep[i - SIDE]) || (y_ < SIDE - 1 && keep[i + SIDE])) k2[i] = 1; } keep = k2; }
  for (let i = 0; i < N; i++) if (!keep[i]) a[i] = 0;
  // ...y sin agujeros: lo que no se alcanza desde el borde por el fondo, dentro
  const bg = new Uint8Array(N); let h = 0, t = 0;
  for (let i = 0; i < SIDE; i++) for (const p of [i, (SIDE - 1) * SIDE + i, i * SIDE, i * SIDE + SIDE - 1]) if (!bg[p] && a[p] < 0.5) { bg[p] = 1; q[t++] = p; }
  while (h < t) { const p = q[h++], x_ = p % SIDE, y_ = (p / SIDE) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x_ + dx, ny = y_ + dy; if (nx < 0 || ny < 0 || nx >= SIDE || ny >= SIDE) continue; const j = ny * SIDE + nx; if (!bg[j] && a[j] < 0.5) { bg[j] = 1; q[t++] = j; } } }
  for (let i = 0; i < N; i++) if (!bg[i] && a[i] < 0.5) a[i] = 1;
  return { a, area: bestN / N };
}
// Recorta una imagen: { url, w, h } con el jugador solo, recortado a su tamaño (como mucho maxSide px), o null si no
// se encuentra a nadie. Si la imagen ya trae fondo transparente, se usa tal cual.
export async function cutout(img, maxSide = 900) {
  const w = img.width, h = img.height, out = canvas(w, h), ox = out.getContext('2d', { willReadFrequently: true });
  ox.drawImage(img, 0, 0);
  if (!hasAlpha(img)) {
    const m = await mask(img);
    if (!m || m.area < 0.03 || m.area > 0.95) return null;
    const mc = canvas(SIDE, SIDE), mx = mc.getContext('2d'), md = mx.createImageData(SIDE, SIDE);
    for (let i = 0; i < SIDE * SIDE; i++) { md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = 255; md.data[i * 4 + 3] = Math.round(m.a[i] * 255); }
    mx.putImageData(md, 0, 0);
    ox.globalCompositeOperation = 'destination-in'; ox.imageSmoothingQuality = 'high'; ox.drawImage(mc, 0, 0, w, h); ox.globalCompositeOperation = 'source-over';
  }
  // recortar a lo que se ve
  const d = ox.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02); x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, k = Math.min(1, maxSide / Math.max(cw, ch)), fc = canvas(Math.round(cw * k), Math.round(ch * k));
  const fx = fc.getContext('2d'); fx.imageSmoothingQuality = 'high'; fx.drawImage(out, x0, y0, cw, ch, 0, 0, fc.width, fc.height);
  let url = fc.toDataURL('image/webp', 0.9);
  if (!url.startsWith('data:image/webp')) url = fc.toDataURL('image/png');
  return { url, w: fc.width, h: fc.height };
}
// Descarga el modelo por adelantado (al abrir el editor), sin esperar
export function warm() { session().catch(() => {}); }
