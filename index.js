require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
} = require("discord.js");

const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  NoSubscriberBehavior,
  getVoiceConnection,
} = require("@discordjs/voice");

const fs = require("fs");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

let currentChannelId = null;

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag}`);
});

/* =========================
   JOIN FUNCTION
========================= */
function joinChannel(channel) {
  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: channel.guild.id,
    adapterCreator: channel.guild.voiceAdapterCreator,
    selfDeaf: false,
    selfMute: false,
  });

  currentChannelId = channel.id;

  // 🔊 Silent loop (keeps bot alive in voice)
  const player = createAudioPlayer({
    behaviors: {
      noSubscriber: NoSubscriberBehavior.Play,
    },
  });

  const resource = createAudioResource(fs.createReadStream("./silent.mp3"));

  player.play(resource);
  connection.subscribe(player);

  player.on(AudioPlayerStatus.Idle, () => {
    player.play(createAudioResource(fs.createReadStream("./silent.mp3")));
  });

  console.log("Joined voice + silent loop started");
}

/* =========================
   COMMANDS
========================= */
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  // 🟢 !join
  if (message.content === "!join") {
    const channel = message.member.voice.channel;

    if (!channel)
      return message.reply("Join a voice channel first!");

    const existing = getVoiceConnection(message.guild.id);
    if (existing) existing.destroy();

    joinChannel(channel);

  }

  // 🔴 !leave
  if (message.content === "!leave") {
    const connection = getVoiceConnection(message.guild.id);

    if (!connection)
      return message.reply("I'm not in a voice channel.");

    connection.destroy();
    currentChannelId = null;

    message.reply("👋 Left voice channel!");
  }

  // 🟡 !ping (test bot)
  if (message.content === "!ping") {
    message.reply("🏓 Bot is alive!");
  }

  // 🧠 !help
  if (message.content === "!help") {
    message.reply(
      "!join - join voice\n!leave - leave voice\n!ping - check bot"
    );
  }
});

/* =========================
   AUTO REJOIN (if kicked)
========================= */
client.on("voiceStateUpdate", (oldState, newState) => {
  if (!currentChannelId) return;

  const connection = getVoiceConnection(oldState.guild.id);

  if (!connection) return;

  if (!newState.channelId && oldState.channelId === currentChannelId) {
    setTimeout(() => {
      const channel = oldState.guild.channels.cache.get(currentChannelId);
      if (channel) joinChannel(channel);
    }, 3000);
  }
});

client.login(process.env.TOKEN);