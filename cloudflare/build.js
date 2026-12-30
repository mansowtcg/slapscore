// Al publicar: deja hechos como archivos robots.txt, sitemap.xml y las páginas para incrustar de EURO Cups. Los archivos
// los sirve Cloudflare gratis y sin límite; lo que pasa por el Worker gasta cupo.  Uso: node cloudflare/build.js _site
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { ROBOTS, sitemapXml } from './seo.js';
import { embed } from './embed.js';

const OUT = process.argv[2] || '_site';
const write = (f, s) => { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
write('robots.txt', ROBOTS);
try { write('sitemap.xml', sitemapXml(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OUT, 'data/search.json.gz')))))); } catch (e) { console.log('::warning::sitemap.xml: ' + e.message); }
try {
  const raw = fs.readFileSync(path.join(OUT, 'data/eurocups.json'), 'utf8');
  const env = { ASSETS: { fetch: async () => new Response(raw) } };
  const page = async (p) => (await embed(new Request('https://slapscore.app' + p), env, p)).text();
  write('embed/eurocups.html', await page('/embed/eurocups'));
  const ids = (JSON.parse(raw).t || []).map((x) => String(x.id)).filter((x) => /^[\w-]{1,60}$/.test(x)).slice(0, 500);
  for (const id of ids) write(`embed/eurocups/${id}.html`, await page('/embed/eurocups/' + id));
  console.log(`Páginas para incrustar: ${ids.length + 1}`);
} catch (e) { console.log('::warning::embed: ' + e.message); }
