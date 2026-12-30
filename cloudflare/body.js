// Lee el cuerpo de una petición sin pasar nunca de «max» bytes: sin esto, alguien podría mandar 100 MB sin decir el tamaño
// (sin content-length) y dejar al Worker sin memoria. Si se pasa, error.
export async function readText(request, max) {
  if (Number(request.headers.get('content-length') || 0) > max) throw new Error('too big');
  if (!request.body) return '';
  const rd = request.body.getReader(), parts = []; let n = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    n += value.byteLength; if (n > max) { rd.cancel().catch(() => {}); throw new Error('too big'); }
    parts.push(value);
  }
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.byteLength; }
  return new TextDecoder().decode(all);
}
