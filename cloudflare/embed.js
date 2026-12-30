// Clasificación de EURO Cups para incrustar en otras webs (eurocups.live, Discord con vista web, blogs...):
//   <iframe src="https://slapscore.app/embed/eurocups" width="100%" height="520" style="border:0"></iframe>
// Una página pequeña, sin JavaScript, hecha aquí con data/eurocups.json: el próximo torneo y el último jugado, con su
// clasificación y su mejor jugador según SlapScore. ?theme=light para fondo claro; /embed/eurocups/<id> para un torneo.
import { SITE, tidy } from './lookup.js';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DATE = (t) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid', timeZoneName: 'short' });
const RT = [[9, '#374DF5', '#fff'], [8, '#008EA3', '#fff'], [7, '#189335', '#fff'], [6.5, '#D3A600', '#251D00'], [6, '#D86A00', '#fff'], [-1, '#D7261B', '#fff']];
const badge = (r) => { const [, bg, fg] = RT.find(([m]) => r >= m) || RT[RT.length - 1]; return `<b class="rt" style="background:${bg};color:${fg}">${Number(r).toFixed(1)}</b>`; };
const ecLink = (T) => (/^https:\/\/eurocups\.live\//.test(T.u || '') ? T.u : 'https://eurocups.live');

export async function embed(request, env, path) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  const u = new URL(request.url), light = u.searchParams.get('theme') === 'light';
  let E = null; try { const r = await env.ASSETS.fetch(new Request(SITE + '/data/eurocups.json')); if (r.ok) E = await r.json(); } catch {}
  const T = (E && E.t) || [], id = (/^\/embed\/eurocups\/([\w-]{1,60})$/.exec(path) || [])[1];
  const next = T.filter((x) => x.st === 'upcoming' || x.st === 'active').sort((a, b) => (a.d || 0) - (b.d || 0))[0];
  const played = T.filter((x) => x.x && x.x.gm && x.x.gm.length).sort((a, b) => (b.d || 0) - (a.d || 0));
  const sel = id ? T.find((x) => String(x.id) === id) : played[0];
  let body = '';
  if (!id && next) body += `<a class="next" href="${esc(ecLink(next))}" target="_blank" rel="noopener"><small>${next.st === 'active' ? 'Live now' : 'Next tournament'}</small><b>${esc(tidy(next.n, 80))}</b><span>${next.d ? esc(DATE(next.d)) : ''} · ${next.st === 'active' ? 'Follow it' : 'Sign up'} ›</span></a>`;
  if (sel && sel.x && sel.x.gm && sel.x.gm.length) {
    const X = sel.x, solo = X.mode === 'solo', best = (X.pl || [])[0];
    const rows = (X.sd || []).slice(0, 8).map((r, i) => `<tr><td class="p">${i + 1}</td><td class="n">${esc(solo ? r[0] : (r[2] || []).filter(Boolean).join(' · ') || r[0])}</td><td>${Number(r[4]) || 0}-${Number(r[5]) || 0}</td><td>${r[6] - r[7] > 0 ? '+' : ''}${(r[6] - r[7]) || 0}</td></tr>`).join('');
    body += `<section><h2>${esc(tidy(sel.n, 80))}</h2><p class="d">${sel.d ? esc(new Date(sel.d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' })) : ''} · ${X.gm.length} matches</p>
      <table><thead><tr><th></th><th>${solo ? 'Player' : 'Team'}</th><th>W-L</th><th>GD</th></tr></thead><tbody>${rows}</tbody></table>
      ${best ? `<a class="best" href="${SITE}/player/${esc(best[0])}" target="_blank" rel="noopener"><small>Best player</small><b class="nm">${esc(tidy(best[1], 40))}</b>${badge(best[5])}</a>` : ''}</section>`;
  } else if (!body) body = '<p class="empty">No EURO Cups tournaments yet.</p>';
  const html = `<!doctype html><html lang="en"${light ? ' class="light"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>EURO Cups · SlapScore</title><script src="/assets/embed.js"></script>
<style>
:root{--bg:#14161E;--fg:#F2F4F8;--mu:#9AA3B8;--ln:#262A36;--card:#1C1F2A}.light{--bg:#fff;--fg:#14161E;--mu:#5B6478;--ln:#E4E7EE;--card:#F4F6FA}.light .top b img{filter:brightness(.5) contrast(1.5)}
*{box-sizing:border-box}body{margin:0;padding:14px;background:var(--bg);color:var(--fg);font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:inherit;text-decoration:none}h2{margin:0;font-size:17px}.d{margin:2px 0 10px;color:var(--mu);font-size:12.5px}
.top{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.top b{display:flex;align-items:center;gap:8px;font-size:15px}.top b img{width:30px;height:24px;object-fit:contain}.top a{color:var(--mu);font-size:12px}
.next{display:flex;flex-direction:column;gap:2px;padding:12px 14px;margin-bottom:14px;border-radius:12px;background:#0A93A8;color:#fff}.next small{opacity:.85;font-weight:700;text-transform:uppercase;font-size:11px;letter-spacing:.06em}.next b{font-size:16px}.next span{font-size:13px}
table{width:100%;border-collapse:collapse}th{text-align:left;color:var(--mu);font-size:11.5px;font-weight:600;padding:4px 6px;border-bottom:1px solid var(--ln)}td{padding:7px 6px;border-bottom:1px solid var(--ln);white-space:nowrap}td.n{white-space:normal;font-weight:600}td.p{width:20px;color:var(--mu)}
.best{display:flex;align-items:center;gap:10px;margin-top:12px;padding:10px 12px;border-radius:12px;background:var(--card)}.best small{color:var(--mu)}.best .nm{flex:1}.rt{flex:none;padding:2px 8px;border-radius:7px;font-size:13px}
.empty{color:var(--mu)}.foot{margin-top:12px;font-size:12px;color:var(--mu);text-align:right}
</style></head><body><div class="top"><b><img src="/assets/eurocups/mark-64.webp" alt="" width="30" height="24">EURO Cups</b><a href="${SITE}/euro-cups" target="_blank" rel="noopener">Ratings by SlapScore ›</a></div>${body}
<p class="foot"><a href="${SITE}/euro-cups" target="_blank" rel="noopener">Every match and rating on slapscore.app ›</a></p></body></html>`;
  return new Response(request.method === 'HEAD' ? null : html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300',
    'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors *; base-uri 'none'; form-action 'none'", 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'referrer-policy': 'strict-origin-when-cross-origin' } });
}
