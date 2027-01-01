// Aviso suelto de Año Nuevo: el primer partido de 2027 en Europa (#announcements). Solo desde esta rama y a mano.
import fs from 'node:fs/promises';
import { send, hookOk } from '../../crawler/discord.js';
const hook = (process.env.HOOK || '').trim();
if (!hookOk(hook)) { console.log('Sin webhook válido'); process.exit(1); }
const S = 'https://slapscore.app', p = (n, id) => `[${n}](${S}/player/${id})`;
const msg = { username: 'SlapScore', avatar_url: `${S}/assets/icons/icon-512.png`, allowed_mentions: { parse: [] }, content: '🎆 **Happy New Year, Slapshot community!** 🏒',
  embeds: [{ title: '🥂 Europe\'s first match of 2027', url: `${S}/m/2027010100-3ae251bd-c7f7-42f8-aab5-e8f26a068fed`, color: 0xFFD467,
    description: [`Some people were toasting. These seven were already on the ice: puck drop came at **00:01:33 CET**, just 93 seconds into the new year.`,
      `🏠 **Home 2** · ${p('justa', 184266)}, ${p('Pabloescort1', 807958)}, ${p('Patrick Star', 1559596)}, ${p('ogi', 726135)}\n✈️ **Away 1** · ${p('uncle', 990000)}, ${p('Perchy', 2024973)}, ${p('Implantica', 1871161)}`,
      `🏆 **First MVP of the year:** ${p('justa', 184266)}, with both of his team's goals and an **8.6** rating.`.replace('his team', 'the home team'),
      'Thank you for being part of SlapScore. May your 2027 have more top corners and fewer posts! 🥅'].join('\n\n'),
    image: { url: 'attachment://first-match-2027.png' }, footer: { text: 'First EU West match of 2027 tracked by SlapScore · Cyberpuck' } }] };
if (process.env.DRY_RUN === '1') { console.log(JSON.stringify(msg, null, 1)); process.exit(0); }
const ok = await send(hook, msg, { name: 'first-match-2027.png', data: await fs.readFile(new URL('./first-match-2027.png', import.meta.url)) });
console.log(ok ? 'Publicado' : 'NO publicado'); process.exit(ok ? 0 : 1);
