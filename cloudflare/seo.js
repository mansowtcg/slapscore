// robots.txt y sitemap.xml: los hace el robot al publicar (cloudflare/build.js) y salen como archivos, sin gastar cupo del
// Worker. El Worker los sabe responder también, por si faltaran.
import { pathFor } from '../assets/routes.js';

const SITE = 'https://slapscore.app';
// Los robots que copian webs para entrenar IA o para herramientas de SEO no aportan visitas y cada página que piden gasta
// cupo de Cloudflare: fuera. Google, Bing y los buscadores siguen entrando. (Los que no hacen caso los para la regla
// «Bloquear robots de IA y SEO» de Cloudflare.)
const NO_BOTS = ['Reflectionbot', 'ExaSearchBot', 'ExaBot', 'GPTBot', 'ClaudeBot', 'CCBot', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'Google-Extended', 'meta-externalagent', 'Diffbot', 'ImagesiftBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'DataForSeoBot', 'BLEXBot', 'PetalBot'];
// Comparar jugadores: combinaciones casi infinitas en 7 idiomas (el 28 dic 2026 un robot de IA se comía el cupo con ellas)
const NO_CMP = ['compare', 'comparar', 'comparer', 'vergleich', 'karsilastir', 'porownaj'].map((x) => `Disallow: /${x}/\n`).join('');
export const ROBOTS = `${NO_BOTS.map((x) => `User-agent: ${x}\n`).join('')}Disallow: /\n\nUser-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /overlay/\nDisallow: /admin\n${NO_CMP}\nSitemap: ${SITE}/sitemap.xml\n`;
// Secciones de la web y los jugadores con al menos 50 partidos en SlapScore (cada página que visita un buscador gasta cupo;
// cada página enlaza sus otros idiomas)
const SITEMAP_PAGES = ['', 'jugadores', 'rankings', 'records', 'racha', 'premios', 'juegos', 'resumen', 'tienda', 'clubes', 'eurocups', 'eusl', 'notas', 'novedades'];
export function sitemapXml(list) {
  const loc = (p) => `<url><loc>${SITE}${p}</loc></url>`;
  const urls = SITEMAP_PAGES.map((k) => loc(k ? pathFor(k, 'en') : '/'));
  if (Array.isArray(list)) for (const x of list.filter((x) => Array.isArray(x) && /^\d{1,12}$/.test(String(x[0])) && (x[4] || 0) >= 50).sort((a, b) => (b[4] || 0) - (a[4] || 0)).slice(0, 40000)) urls.push(loc(`/player/${x[0]}`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`;
}
