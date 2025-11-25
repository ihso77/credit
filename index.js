// =========================
//       إعدادات عامة
// =========================
require('dotenv').config(); // تحميل متغيرات البيئة من .env
const { 
  Client, 
  IntentsBitField, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle,
  PermissionsBitField
} = require('discord.js');

// استخدام التوكن من ملف .env
const TOKEN = process.env.TOKEN;

// الكاتاغوري التيكيت
const TICKET_CATEGORY = "1442911253168132148";

// رتبة عند الدخول
const AUTO_ROLE = "1442912912091119626";

// روم منشن 1 و 2
const WELCOME_ROOM_1 = "1442908330539487364";
const WELCOME_ROOM_2 = "1442908697721438339";

// نص رسالة أمر -b
const OPEN_TICKET_TEXT = `لفتح تيكيت شراء كريديت اضغط علئ الزر الي تحت 👇`;

// نص رسالة داخل التيكيت
const TICKET_INTRO_TEXT = `اختار طريقه الدفع عن طريق ضغطك علئ الزر`;

// أسماء أزرار الدفع
const PAYMENT_BUTTONS = [
  "BTC",
  "LTC",
  "ETH",
  "USDT",
  "SOL",
  "Other"
];

// زر حذف التيكيت
const DELETE_BUTTON_ID = "ticket_delete";

// =========================
//       تشغيل البوت
// =========================
const client = new Client({
  intents: [
    IntentsBitField.Flags.Guilds,
    IntentsBitField.Flags.GuildMessages,
    IntentsBitField.Flags.MessageContent,
    IntentsBitField.Flags.GuildMembers,
  ]
});

client.login(TOKEN);

// =========================
//   عند دخول العضو للسيرفر
// =========================
client.on("guildMemberAdd", async member => {

  try {
    // إعطاء الرتبة
    await member.roles.add(AUTO_ROLE);

    // منشن في روم1
    const r1 = member.guild.channels.cache.get(WELCOME_ROOM_1);
    const msg1 = await r1.send(`<@${member.id}>`);
    setTimeout(() => msg1.delete(), 2000);

    // منشن في روم2
    const r2 = member.guild.channels.cache.get(WELCOME_ROOM_2);
    const msg2 = await r2.send(`<@${member.id}>`);
    setTimeout(() => msg2.delete(), 2000);

  } catch (e) {
    console.log(e);
  }

});

// =========================
//      أمر -b
// =========================
client.on("messageCreate", async msg => {

  if (msg.content === "-b") {

    const owner = await msg.guild.fetchOwner();

    // السماح للمالك فقط
    if (msg.author.id !== owner.id)
      return msg.reply("هذا الأمر مخصص لمالك السيرفر فقط");

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("open_ticket")
        .setLabel("فتح تيكيت")
        .setStyle(ButtonStyle.Primary)
    );

    msg.channel.send({
      content: OPEN_TICKET_TEXT,
      components: [row]
    });
  }

});

// =========================
//   الضغط على زر فتح تذكرة
// =========================
client.on("interactionCreate", async interaction => {
  if (!interaction.isButton()) return;

  const guild = interaction.guild;
  const owner = await guild.fetchOwner();

  // فتح التذكرة
  if (interaction.customId === "open_ticket") {

    const channel = await guild.channels.create({
      name: `ticket-${interaction.user.username}`,
      parent: TICKET_CATEGORY,
      permissionOverwrites: [
        {
          id: guild.id,
          deny: [PermissionsBitField.Flags.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
        },
        {
          id: owner.id,
          allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
        },
        {
          id: client.user.id,
          allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
        }
      ]
    });

    // تجهيز الأزرار (مقسمة لصفين)
    const row1 = new ActionRowBuilder();
    const row2 = new ActionRowBuilder();

    PAYMENT_BUTTONS.forEach((label, i) => {
      const btn = new ButtonBuilder()
        .setCustomId(`pay_${label}`)
        .setLabel(label)
        .setStyle(ButtonStyle.Secondary);

      if (i < 5) row1.addComponents(btn);
      else row2.addComponents(btn);
    });

    // زر حذف التيكيت
    const deleteRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(DELETE_BUTTON_ID)
        .setLabel("حذف التيكيت")
        .setStyle(ButtonStyle.Danger)
    );

    await channel.send({
      content: TICKET_INTRO_TEXT,
      components: [row1, row2, deleteRow]
    });

    interaction.reply({ 
      content: `تم فتح التيكيت <#${channel.id}>`, 
      ephemeral: true 
    });
  }

  // =========================
  //   اختيار طريقة الدفع
  // =========================
  if (interaction.customId.startsWith("pay_")) {

    const method = interaction.customId.replace("pay_", "");

    // التأكد من صاحب التيكيت فقط
    const memberIds = interaction.channel.permissionOverwrites.cache.filter(po =>
      po.allow.has(PermissionsBitField.Flags.SendMessages) && po.id !== client.user.id && po.id !== owner.id
    ).map(po => po.id);

    if (!memberIds.includes(interaction.user.id))
      return interaction.deferUpdate();

    // تغيير اسم الروم
    await interaction.channel.setName(`${method}`);

    // منشن لصاحب السيرفر
    await interaction.channel.send(`<@${owner.id}>`);

    // رسالة خاصة إذا اختر Other
    if (method === "Other") {
      await interaction.user.send("ارسل طريقه الدفع الي بترسل عن طريقها لو تكرمت يا قلبي");
    }

    interaction.reply({ 
      content: `تم اختيار: ${method}`, 
      ephemeral: true 
    });
  }

  // =========================
  //       حذف التذكرة
  // =========================
  if (interaction.customId === DELETE_BUTTON_ID) {

    if (interaction.user.id !== owner.id)
      return interaction.reply({ content: "ماتقدر تقفل التيكيت يا حلو", ephemeral: true });

    await interaction.channel.delete().catch(() => { });
  }

});
