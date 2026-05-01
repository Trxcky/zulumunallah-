const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
const fs = require('fs');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildVoiceStates
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User]
});

// Veri Saklama Alanları
client.commands = new Collection();
client.db = new Map(); 
client.afkData = new Map(); // AFK verileri burada saklanır
const spamMap = new Map();

// 1. KOMUT YÜKLEYİCİ
if (fs.existsSync('./komutlar')) {
    const commandFiles = fs.readdirSync('./komutlar').filter(file => file.endsWith('.js'));
    for (const file of commandFiles) {
        try {
            const command = require(`./komutlar/${file}`);
            client.commands.set(command.name, command);
        } catch (err) {
            console.error(`Komut yüklenemedi: ${file} - Hata: ${err.message}`);
        }
    }
}

// 2. ANA MESAJ OLAYI (AFK, Koruma, Komutlar)
client.on('messageCreate', async message => {
    if (message.author.bot || !message.guild) return;

    // --- AFK'DAN ÇIKARMA ---
    if (client.afkData.has(message.author.id)) {
        client.afkData.delete(message.author.id);
        message.reply("Tekrar hoş geldin! Mesaj yazdığın için AFK modundan çıkarıldın.")
            .then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
    }

    // --- AFK ETİKET KONTROLÜ ---
    if (message.mentions.users.size > 0) {
        message.mentions.users.forEach(user => {
            const data = client.afkData.get(user.id);
            if (data) {
                const gecenSureMs = Date.now() - data.timestamp;
                const dakika = Math.floor(gecenSureMs / 60000);
                message.reply(`Etiketlediğin kişi **${user.username}** AFK! \n**Sebep:** ${data.sebep} \n**Süre:** ${dakika} dakikadır.`);
            }
        });
    }

    const msg = message.content.toLowerCase();

    // Selamlaşma
    if (msg === 'sa' || msg === 'selamun aleyküm') {
        message.reply('Aleyküm Selam, hoş geldin!');
    }

    // Link Engel
    if (client.db.get(`linkengel_${message.guild.id}`)) {
        if (msg.includes('discord.gg/') || msg.includes('http')) {
            if (!message.member.permissions.has('ManageMessages')) {
                await message.delete().catch(() => {});
                return message.channel.send(`🚫 <@${message.author.id}>, bu sunucuda reklam yapmak yasaktır!`);
            }
        }
    }

    // Spam Koruma
    if (client.db.get(`spamkoruma_${message.guild.id}`)) {
        if (!message.member.permissions.has('ManageMessages')) {
            const now = Date.now();
            const userData = spamMap.get(message.author.id) || { count: 0, lastMessage: now };
            if (now - userData.lastMessage < 3000) userData.count++;
            else userData.count = 1;
            userData.lastMessage = now;
            spamMap.set(message.author.id, userData);

            if (userData.count >= 5) {
                await message.channel.bulkDelete(5).catch(() => {});
                message.channel.send(`⚠️ <@${message.author.id}>, çok hızlı mesaj atıyorsun!`);
                userData.count = 0;
            }
        }
    }

    // KOMUT ÇALIŞTIRICI
    const prefix = "!"; 
    if (!message.content.startsWith(prefix)) return;
    const args = message.content.slice(prefix.length).trim().split(/ +/);
    const commandName = args.shift().toLowerCase();
    const command = client.commands.get(commandName);

    if (command) {
        try {
            await command.execute(message, args, client);
        } catch (error) {
            console.error(error);
            message.reply('Komut çalıştırılırken bir hata oluştu!');
        }
    }
});

// 3. ÜYE GİRİŞ VE DURUM KONTROLÜ (Otorol, HG-BB)
client.on('guildMemberAdd', async member => {
    // Otorol
    const rolID = client.db.get(`otorol_${member.guild.id}`);
    if (rolID) {
        const rol = member.guild.roles.cache.get(rolID);
        if (rol) await member.roles.add(rol).catch(() => {});
    }

    // HG Mesajı
    const hgKanalID = client.db.get(`hgkanali_${member.guild.id}`);
    if (hgKanalID) {
        const hgKanali = member.guild.channels.cache.get(hgKanalID);
        if (hgKanali) hgKanali.send(`Hoş geldin ${member}! Sunucumuza katıldığın için mutluyuz. ✨`);
    }
});

// Zulum Rol (Durum Kontrolü)
client.on('presenceUpdate', async (oldP, newP) => {
    if (!newP || !newP.guild) return;
    const config = client.db.get(`zulumrol_${newP.guild.id}`);
    if (!config) return;

    const member = newP.member;
    const hasStatus = newP.activities.some(act => act.state && act.state.includes(config.yazi));
    const rol = newP.guild.roles.cache.get(config.rolID);
    if (!rol) return;

    if (hasStatus) {
        if (!member.roles.cache.has(rol.id)) await member.roles.add(rol).catch(() => {});
    } else {
        if (member.roles.cache.has(rol.id)) await member.roles.remove(rol).catch(() => {});
    }
});

// 4. LOG SİSTEMİ OLAYLARI
client.on('messageDelete', async message => {
    if (message.author?.bot || !message.guild) return;
    const logKanalID = client.db.get(`logkanali_${message.guild.id}`);
    if (!logKanalID) return;

    const logKanali = message.guild.channels.cache.get(logKanalID);
    if (logKanali) {
        logKanali.send(`🗑️ **Mesaj Silindi!**\n**Kanal:** ${message.channel}\n**Yazar:** ${message.author.tag}\n**Mesaj:** ${message.content || "İçerik yok."}`);
    }
});

client.on('guildMemberRemove', async member => {
    const logKanalID = client.db.get(`logkanali_${member.guild.id}`);
    if (!logKanalID) return;

    const logKanali = member.guild.channels.cache.get(logKanalID);
    if (logKanali) {
        logKanali.send(`📤 **Üye Ayrıldı!**\n**Kullanıcı:** ${member.user.tag}`);
    }
});

// 5. GLOBAL HATA YÖNETİMİ
process.on('unhandledRejection', error => console.error('Hata:', error));
process.on('uncaughtException', error => console.error('Kritik Hata:', error));

client.once('ready', () => {
    console.log(`ZULUM GUARD Aktif: ${client.user.tag}`); //
});

client.login(process.env.TOKEN);