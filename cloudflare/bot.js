// Bot de Discord de SlapScore: responde a los comandos (/player, /match, /totw, /daily) que Discord manda a /api/discord.
// No hace falta tener nada encendido: Discord llama a esta dirección y el Worker contesta con los datos de la web.
// Cada petición viene firmada por Discord: se comprueba con la clave pública de la aplicación (config/settings.json ->
// discordBot.publicKey, que no es secreta). La lista de comandos está en bot-commands.js.
import { findPlayers, profile, summary, matchEntry, SITE, tidy } from './lookup.js';
import { rankImage, rankName } from './preview.js';
import { readText } from './body.js';

const BLUE = 0x374df5;
const md = (s) => String(s ?? '').replace(/([\\*_~`|>\[\]()#-])/g, '\\$1').replace(/@/g, '@\u200b');   // nombres: sin formato ni menciones
const TYPE = { casual: 'Public match', ranked: 'Ranked match', custom: 'Custom match', private: 'Private match', tournament: 'Tournament match', league: 'League match' };
const region = (r) => String(r || '').split('-').map((x) => (x.length <= 3 ? x.toUpperCase() : x[0].toUpperCase() + x.slice(1))).join(' ');
const int = (n) => Math.round(n).toLocaleString('en-US');
const FORM = { W: '🟩', L: '🟥', D: '⬜' };
const button = (url, label = 'Open on SlapScore') => [{ type: 1, components: [{ type: 2, style: 5, label, url }] }];
const reply = (data) => Response.json({ type: 4, data: { allowed_mentions: { parse: [] }, ...data } });
const oops = (content) => Response.json({ type: 4, data: { content, flags: 64 } });   // solo lo ve quien escribió el comando

const hex = (s) => new Uint8Array(String(s).match(/../g).map((h) => parseInt(h, 16)));
export async function verify(request, body, pub) {
  const sig = request.headers.get('x-signature-ed25519'), ts = request.headers.get('x-signature-timestamp');
  if (!sig || !ts || !/^[0-9a-f]{128}$/i.test(sig) || !/^[0-9a-f]{64}$/i.test(String(pub || ''))) return false;
  // se rechazan las firmas de hace más de 5 minutos (para que no se puedan repetir peticiones viejas)
  if (!/^\d{1,12}$/.test(ts) || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  try {
    const key = await crypto.subtle.importKey('raw', hex(pub), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, hex(sig), new TextEncoder().encode(ts + body));
  } catch { return false; }
}

async function settings(env) {
  try { const r = await env.ASSETS.fetch(new Request(SITE + '/config/settings.json')); return r.ok ? await r.json() : {}; } catch { return {}; }
}
async function json(env, path) {
  try { const r = await env.ASSETS.fetch(new Request(SITE + path)); return r.ok ? await r.json() : null; } catch { return null; }
}
const opt = (it, name) => { const o = ((it.data && it.data.options) || []).find((x) => x.name === name); return o ? String(o.value ?? '') : ''; };

// Lo que escribió (o eligió en la lista) -> id del jugador
async function resolve(env, q) {
  q = tidy(q, 60); if (!q) return null;
  if (/^\d{1,12}$/.test(q) && (await profile(env, q))) return q;
  const [x] = await findPlayers(env, q, 1);
  return x ? x.id : null;
}

async function playerEmbed(env, S) {
  const fields = [];
  if (S.rec) fields.push({ name: `Last ${S.rec.n} games`, value: `**${S.rec.avg.toFixed(2)}** avg rating · ${S.rec.w}W-${S.rec.l}L · ${S.rec.g} G ${S.rec.as} A${S.rec.mvp ? ` · ${S.rec.mvp} MVP` : ''}\n${[...S.rec.form].map((r) => FORM[r] || '▫️').join('')}` });
  if (S.all) fields.push({ name: 'All matches on SlapScore', value: `${S.all.avg.toFixed(2)} avg rating · ${int(S.all.gp)} games · ${Math.round(S.all.wr * 100)}% wins · ${int(S.all.g)} G ${int(S.all.as)} A · ${int(S.all.mvp)} MVP` });
  const rank = S.rank ? `**${S.rank}**${S.mmr ? ` · ${int(S.mmr)} MMR` : ''}${S.peak && S.peak > S.mmr ? ` (peak ${int(S.peak)}${S.prank ? `, ${S.prank}` : ''})` : ''}` : 'Unranked';
  const img = await rankImage(env, S.rk).catch(() => null);
  return { title: md(S.name), url: S.url, color: BLUE, description: rank, fields, ...(img ? { thumbnail: { url: img } } : {}),
    footer: { text: 'SlapScore · a rating from 3 to 10 for every player in every match' } };
}

function matchEmbed(M, pid) {
  const team = (k) => M.players.map((p, i) => ({ ...p, i })).filter((p) => p.team === k).sort((a, b) => b.rt - a.rt)
    .map((p) => `${p.i === M.mvp ? '⭐ ' : ''}${p.id === pid ? `**${md(p.name)}**` : md(p.name)} · **${p.rt.toFixed(1)}** · ${p.g} G ${p.as} A`).join('\n') || '—';
  const s = M.score;
  return { title: `Home ${s[0]}–${s[1]} Away${M.ot ? ' (OT)' : ''}`, url: M.url, color: s[0] === s[1] ? 0x8a94a6 : BLUE,
    description: [TYPE[M.type] || 'Match', M.format, region(M.region), M.arena].filter(Boolean).join(' · ') + (M.t ? ` · <t:${Math.floor(M.t / 1000)}:R>` : ''),
    fields: [{ name: 'Home', value: team(0), inline: true }, { name: 'Away', value: team(1), inline: true }],
    footer: { text: 'SlapScore · ⭐ MVP of the match' } };
}

const line = (x, i) => `**${i + 1}. [${md(x.n)}](${SITE}/player/${x.id})** · ${Number(x.rt).toFixed(2)} avg · ${x.gp} games · ${x.w} W${x.mvp ? ` · ${x.mvp} MVP` : ''}`;
const DAY = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

async function command(env, it) {
  const name = it.data && it.data.name;
  if (name === 'player' || name === 'match') {
    const q = opt(it, 'player'), pid = await resolve(env, q);
    if (!pid) return oops(`No player found for “${tidy(q, 40)}”. Try the name as it shows on slapshot.gg.`);
    const P = await profile(env, pid); if (!P) return oops('That player has no matches on SlapScore yet.');
    const S = summary(P);
    if (name === 'player') return reply({ embeds: [await playerEmbed(env, S)], components: button(S.url) });
    const g = S.last; if (!g) return oops(`${S.name} has no recent matches on SlapScore.`);
    const M = await matchEntry(env, g.k, g.i);
    if (!M) return oops('That match is no longer stored (SlapScore keeps the last 60 days).');
    return reply({ embeds: [matchEmbed(M, pid)], components: button(M.url, 'Open the match') });
  }
  if (name === 'totw') {
    const A = await json(env, '/data/awards.json'), W = A && A.week && A.week.last;
    if (!W || !Array.isArray(W.list) || !W.list.length) return oops('No team of the week yet.');
    const img = `${SITE}/data/social/totw-${W.f}.jpg`, has = (await env.ASSETS.fetch(new Request(img, { method: 'HEAD' })).catch(() => null))?.ok;
    return reply({ embeds: [{ title: `🏆 Team of the week · ${DAY(W.f)} – ${DAY(W.t)}`, url: `${SITE}/awards`, color: BLUE, description: W.list.slice(0, 6).map(line).join('\n'),
      ...(has ? { image: { url: img } } : {}), footer: { text: `Best average rating in public matches (min. ${A.minW || 20} games) · slapscore.app` } }], components: button(`${SITE}/awards`) });
  }
  if (name === 'daily') {
    const D = await json(env, '/data/daily.json');
    if (!D || !D.day || (!(D.potd || []).length && !D.motd)) return oops('No daily recap yet.');
    const embeds = [];
    if ((D.potd || []).length) embeds.push({ title: `⭐ Player of the Day · ${DAY(D.day)}`, url: `${SITE}/daily`, color: BLUE, description: D.potd.slice(0, 3).map(line).join('\n'),
      footer: { text: `Best average rating in public matches (min. ${D.min || 8}) · ${int(D.games || 0)} matches played` } });
    if (D.motd) {
      const m = D.motd, names = (l) => (l || []).map((p) => `${md(p.n)} ${Number(p.rt).toFixed(1)}`).join(' · ');
      embeds.push({ title: `🔥 Match of the Day · ${m.score[0]}–${m.score[1]}${m.ot ? ' (OT)' : ''}`, url: `${SITE}/m/${String(m.key).replace(/[-/]/g, '')}-${m.id}`, color: 0xd86a00,
        description: `**Home** · ${names(m.home)}\n**Away** · ${names(m.away)}${m.mvp ? `\n\nMVP: **${md(m.mvp.n)}** · ${Number(m.mvp.rt).toFixed(1)}` : ''}` });
    }
    return reply({ embeds, components: button(`${SITE}/daily`, 'Full daily recap') });
  }
  return oops('Unknown command.');
}

// POST /api/discord (Discord manda aquí cada comando y cada letra que se escribe en el nombre del jugador)
export async function interactions(request, env) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (Number(request.headers.get('content-length') || 0) > 64 * 1024) return new Response(null, { status: 413 });
  // sin firma no se lee nada más
  if (!/^[0-9a-f]{128}$/i.test(request.headers.get('x-signature-ed25519') || '')) return new Response('Bad signature', { status: 401 });
  let body; try { body = await readText(request, 64 * 1024); } catch { return new Response(null, { status: 413 }); }
  const S = await settings(env), pub = env.DISCORD_PUBLIC_KEY || (S.discordBot && S.discordBot.publicKey);
  if (!(await verify(request, body, pub))) return new Response('Bad signature', { status: 401 });
  let it; try { it = JSON.parse(body); } catch { return new Response(null, { status: 400 }); }
  if (it.type === 1) return Response.json({ type: 1 });   // PING: Discord comprueba que la dirección responde
  try {
    if (it.type === 4) {   // autocompletar: jugadores que encajan con lo escrito (como mucho 25)
      const o = ((it.data && it.data.options) || []).find((x) => x.focused);
      const list = o && String(o.value || '').trim() ? await findPlayers(env, o.value, 25) : [];
      return Response.json({ type: 8, data: { choices: list.map((p) => ({ name: `${p.n}${rankName(p.rk) ? ` · ${rankName(p.rk)}` : ''} · ${p.gp} ${p.gp === 1 ? 'game' : 'games'}`.slice(0, 100), value: p.id })) } });
    }
    if (it.type === 2) return await command(env, it);
  } catch (e) { console.log('bot: ' + (e && e.message)); return oops('Something went wrong. Try again in a minute.'); }
  return new Response(null, { status: 400 });
}
