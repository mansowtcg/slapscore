// Registra en Discord los comandos del bot de SlapScore (cloudflare/bot-commands.js). Lo lanza el flujo «Bot de Discord».
//   node crawler/discord-bot.js register
// Variables: DISCORD_BOT_TOKEN (secreto del repositorio) y el ID de la aplicación (config/settings.json -> discordBot.appId,
// o DISCORD_APP_ID). Los comandos se responden en el Worker (cloudflare/bot.js): aquí solo se dan de alta o se cambian.
import fs from 'node:fs/promises';
import { COMMANDS } from '../cloudflare/bot-commands.js';

const settings = JSON.parse(await fs.readFile(new URL('../config/settings.json', import.meta.url), 'utf8'));
const app = String(process.env.DISCORD_APP_ID || (settings.discordBot && settings.discordBot.appId) || '').trim();
const token = String(process.env.DISCORD_BOT_TOKEN || '').trim();
if (process.argv[2] !== 'register') { console.log('Uso: node crawler/discord-bot.js register'); process.exit(0); }
if (!/^\d{17,20}$/.test(app)) { console.log('Falta el ID de la aplicación de Discord (config/settings.json -> discordBot.appId): no se registra nada.'); process.exit(0); }
if (!token) { console.log('::warning::Falta el secreto DISCORD_BOT_TOKEN: no se pueden registrar los comandos del bot.'); process.exit(0); }
const r = await fetch(`https://discord.com/api/v10/applications/${app}/commands`, {
  method: 'PUT', headers: { authorization: `Bot ${token}`, 'content-type': 'application/json', 'user-agent': 'SlapScoreBot (https://slapscore.app, 1.0)' }, body: JSON.stringify(COMMANDS),
});
const j = await r.json().catch(() => null);
if (!r.ok) { console.log(`::error::Discord respondió ${r.status}: ${JSON.stringify(j).slice(0, 500)}`); process.exit(1); }
console.log(`Comandos registrados: ${j.map((c) => '/' + c.name).join(', ')}`);
console.log(`Enlace para añadir el bot: https://discord.com/oauth2/authorize?client_id=${app}`);
