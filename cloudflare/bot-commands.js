// Comandos del bot de Discord de SlapScore. Los registra crawler/discord-bot.js (flujo «Bot de Discord» de GitHub)
// y los responde el Worker (bot.js). Se pueden usar en servidores que añadan el bot y, si alguien se lo instala en su
// cuenta, en cualquier servidor o mensaje privado (integration_types 0 y 1).
const who = { type: 3, name: 'player', description: 'Player name or slapshot.gg ID', required: true, autocomplete: true, max_length: 60,
  description_localizations: { 'es-ES': 'Nombre del jugador o ID de slapshot.gg', fr: 'Nom du joueur ou ID slapshot.gg', de: 'Spielername oder slapshot.gg-ID', 'pt-BR': 'Nome do jogador ou ID do slapshot.gg', tr: 'Oyuncu adı veya slapshot.gg kimliği', pl: 'Nazwa gracza lub ID slapshot.gg' } };
const ANY = { integration_types: [0, 1], contexts: [0, 1, 2] };
export const COMMANDS = [
  { name: 'player', description: 'SlapScore profile of a Slapshot: Rebound player: rank, MMR, ratings and form', options: [who], ...ANY,
    description_localizations: { 'es-ES': 'Perfil de un jugador de Slapshot: Rebound en SlapScore: rango, MMR, notas y forma', fr: 'Profil SlapScore d’un joueur de Slapshot: Rebound : rang, MMR, notes et forme', de: 'SlapScore-Profil eines Slapshot: Rebound-Spielers: Rang, MMR, Noten und Form', 'pt-BR': 'Perfil de um jogador de Slapshot: Rebound no SlapScore: rank, MMR, notas e forma', tr: 'Bir Slapshot: Rebound oyuncusunun SlapScore profili: rütbe, MMR, notlar ve form', pl: 'Profil gracza Slapshot: Rebound w SlapScore: ranga, MMR, oceny i forma' } },
  { name: 'match', description: 'Latest match of a player, with every rating', options: [who], ...ANY,
    description_localizations: { 'es-ES': 'Último partido de un jugador, con la nota de todos', fr: 'Dernier match d’un joueur, avec toutes les notes', de: 'Letztes Spiel eines Spielers, mit allen Noten', 'pt-BR': 'Última partida de um jogador, com a nota de todos', tr: 'Bir oyuncunun son maçı, herkesin notuyla', pl: 'Ostatni mecz gracza z ocenami wszystkich' } },
  { name: 'totw', description: 'Team of the week: best average ratings in public matches', ...ANY,
    description_localizations: { 'es-ES': 'Equipo de la semana: mejores medias en partidos públicos', fr: 'Équipe de la semaine : meilleures moyennes en matchs publics', de: 'Team der Woche: beste Durchschnittsnoten in öffentlichen Spielen', 'pt-BR': 'Time da semana: melhores médias em partidas públicas', tr: 'Haftanın takımı: herkese açık maçlarda en iyi ortalamalar', pl: 'Drużyna tygodnia: najlepsze średnie w meczach publicznych' } },
  { name: 'daily', description: 'Yesterday’s player of the day and match of the day', ...ANY,
    description_localizations: { 'es-ES': 'Jugador y partido del día de ayer', fr: 'Joueur et match du jour d’hier', de: 'Spieler und Spiel des Tages von gestern', 'pt-BR': 'Jogador e partida do dia de ontem', tr: 'Dünün günün oyuncusu ve günün maçı', pl: 'Wczorajszy gracz dnia i mecz dnia' } },
];
