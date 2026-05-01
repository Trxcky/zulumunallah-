const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');

module.exports = {
    name: 'yardım',
    async execute(message, args) {
        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('🛡️ ZULUM GUARD - Yardım Menüsü')
            .setThumbnail(message.client.user.displayAvatarURL())
            .setDescription('Aşağıdaki butonları kullanarak komut kategorilerine göz atabilirsin.\n\n**Kategoriler:**\n🛡️ **Koruma:** Güvenlik sistemleri\n🔨 **Moderasyon:** Yetkili komutları\n🎉 **Eğlence:** Eğlenceli içerikler\n🔊 **Ses:** Ses kanalı komutları')
            .setFooter({ text: 'Zulum Guard Koruma Sistemi', iconURL: message.author.displayAvatarURL() });

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder().setCustomId('koruma').setLabel('🛡️ Koruma').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('moderasyon').setLabel('🔨 Moderasyon').setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId('eglence').setLabel('🎉 Eğlence').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('ses').setLabel('🔊 Ses').setStyle(ButtonStyle.Secondary),
            );

        const response = await message.reply({ embeds: [embed], components: [row] });

        // Buton etkileşimlerini dinleyici
        const collector = response.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60000 });

        collector.on('collect', async i => {
            if (i.user.id !== message.author.id) return i.reply({ content: 'Bu menüyü sadece komutu yazan kullanabilir.', ephemeral: true });

            let kategoriEmbed = new EmbedBuilder().setColor('#5865F2').setTimestamp();

            if (i.customId === 'koruma') {
                kategoriEmbed.setTitle('🛡️ Koruma Sistemleri')
                    .setDescription('`linkengel`, `spamkoruma`, `zulumrol`, `otorol`, `hgbb-ayar`');
            } else if (i.customId === 'moderasyon') {
                kategoriEmbed.setTitle('🔨 Moderasyon Komutları')
                    .setDescription('`ban`, `unban`, `kick`, `timeout`, `untimeout`, `sil`, `nuke`, `lock`, `unlock`, `yavasmod`, `uyar`');
            } else if (i.customId === 'eglence') {
                kategoriEmbed.setTitle('🎉 Eğlence Komutları')
                    .setDescription('`ship`, `kaçcm`, `sa-as` (oto)');
            } else if (i.customId === 'ses') {
                kategoriEmbed.setTitle('🔊 Ses Komutları')
                    .setDescription('`seseçek`, `sesegir`');
            }

            await i.update({ embeds: [kategoriEmbed] });
        });

        collector.on('end', () => {
            row.components.forEach(btn => btn.setDisabled(true));
            response.edit({ components: [row] }).catch(() => {});
        });
    },
};