const { Telegraf, Markup } = require('telegraf');
const config = require('./config');
const {
  findUserByTelegramId,
  findUserById,
  findUserByTradeCode,
  touchProfile,
  createPendingUser,
  approveUser,
} = require('./services/registration');
const { sendSafe } = require('./services/notify');

let bot = null;

function getBot() {
  return bot;
}

// In-memory conversation state for the registration wizard, keyed by
// telegram_id. This is a single-process bot, so this is enough for the
// MVP - no need for a DB-backed session store.
const sessions = new Map();

function webAppKeyboard() {
  if (!config.webappUrl) return undefined;
  return Markup.inlineKeyboard([Markup.button.webApp('ورود به بازار', config.webappUrl)]);
}

const WELCOME_TEXT =
  'به بورس خصوصی طلا خوش آمدید!\n\n' +
  'نکته‌ی مهم: وقتی معامله‌ای بین شما و کاربر دیگری قطعی شود، هویت واقعی تلگرام شما ' +
  '(یوزرنیم یا نام) به طرف مقابل نمایش داده می‌شود تا بتوانید هماهنگی تحویل طلا/وجه را انجام دهید. ' +
  'تا پیش از آن، فقط یک کد معاملاتی از شما دیده می‌شود.\n\n' +
  'برای شروع ثبت‌نام، لطفاً نام یا نام معاملاتی خود را وارد کنید:';

function guarantorPromptKeyboard() {
  return Markup.inlineKeyboard([[Markup.button.callback('ضامن ندارم', 'no_guarantor')]]);
}

async function syncProfile(ctx) {
  await touchProfile(ctx.from.id, { username: ctx.from.username, firstName: ctx.from.first_name });
}

async function finalizeRegistration(ctx, session, guarantorCode) {
  let guarantor = null;

  if (guarantorCode) {
    guarantor = await findUserByTradeCode(guarantorCode.trim());
    if (!guarantor || guarantor.status !== 'active') {
      await ctx.reply(
        'کد معاملاتی نامعتبر است یا آن کاربر هنوز فعال نیست. دوباره وارد کنید، یا دکمه‌ی زیر را بزنید.',
        guarantorPromptKeyboard()
      );
      return; // stay in awaiting_guarantor
    }
    if (String(guarantor.telegram_id) === String(ctx.from.id)) {
      await ctx.reply('نمی‌توانید خودتان را ضامن خود کنید. کد دیگری وارد کنید یا «ضامن ندارم» را بزنید.', guarantorPromptKeyboard());
      return;
    }
  }

  const user = await createPendingUser({
    telegramId: ctx.from.id,
    username: ctx.from.username,
    firstName: ctx.from.first_name,
    displayName: session.displayName,
    referredById: guarantor ? guarantor.id : null,
  });
  sessions.delete(ctx.from.id);

  await ctx.reply(
    `ثبت‌نام شما انجام شد. کد معاملاتی شما: ${user.trade_code}\n\n` +
      `حساب شما هنوز فعال نیست و باید ${guarantor ? 'توسط ضامن یا ادمین' : 'توسط ادمین'} تایید شود. به‌محض تایید، پیام دریافت خواهید کرد.`
  );

  if (guarantor) {
    const text =
      `کاربر «${session.displayName}» (کد ${user.trade_code}) شما را به‌عنوان ضامن معاملاتی خود انتخاب کرده است.\n\n` +
      `⚠️ با تایید، مسئولیت پاسخگویی در صورت نکول این کاربر (عدم تحویل طلا یا وجه در یک معامله) بر عهده‌ی شماست.\n\n` +
      `آیا تایید می‌کنید؟`;
    await sendSafe(
      bot,
      guarantor.telegram_id,
      text,
      guarantor.id,
      Markup.inlineKeyboard([
        [
          Markup.button.callback('تایید و پذیرش ضمانت', `guarantor_approve:${user.id}`),
          Markup.button.callback('نمی‌پذیرم', `guarantor_reject:${user.id}`),
        ],
      ])
    );
  }
}

function initBot() {
  if (!config.botToken) {
    console.warn('BOT_TOKEN is not set — Telegram bot will not start.');
    return null;
  }

  bot = new Telegraf(config.botToken);

  bot.start(async (ctx) => {
    try {
      const existing = await findUserByTelegramId(ctx.from.id);

      if (!existing) {
        sessions.set(ctx.from.id, { step: 'awaiting_name' });
        await ctx.reply(WELCOME_TEXT);
        return;
      }

      await syncProfile(ctx);

      if (existing.is_banned) {
        await ctx.reply('حساب شما توسط مدیریت مسدود شده است.');
        return;
      }

      if (existing.status === 'active') {
        await ctx.reply(
          `خوش آمدید! کد معاملاتی شما: ${existing.trade_code}`,
          webAppKeyboard()
        );
        return;
      }

      if (existing.status === 'rejected') {
        await ctx.reply('متاسفانه درخواست عضویت شما رد شده است. برای اطلاعات بیشتر با ادمین تماس بگیرید.');
        return;
      }

      // pending: let them (re-)submit a guarantor while waiting for admin
      sessions.set(ctx.from.id, { step: 'awaiting_guarantor', displayName: existing.display_name });
      await ctx.reply(
        `حساب شما (کد ${existing.trade_code}) هنوز در انتظار تایید ضامن یا ادمین است.\n` +
          'در صورت تمایل می‌توانید کد معاملاتی یک ضامن جدید ارسال کنید، یا منتظر تایید ادمین بمانید.',
        guarantorPromptKeyboard()
      );
    } catch (err) {
      console.error('Error handling /start:', err);
      await ctx.reply('خطایی رخ داد، لطفاً دوباره تلاش کنید.');
    }
  });

  bot.on('text', async (ctx) => {
    try {
      const session = sessions.get(ctx.from.id);
      if (!session) {
        await ctx.reply('برای شروع، دستور /start را بزنید.');
        return;
      }

      await syncProfile(ctx);

      if (session.step === 'awaiting_name') {
        const name = ctx.message.text.trim();
        if (!name) {
          await ctx.reply('لطفاً یک نام معتبر وارد کنید:');
          return;
        }
        session.displayName = name.slice(0, 64);
        session.step = 'awaiting_guarantor';
        sessions.set(ctx.from.id, session);
        await ctx.reply(
          'آیا کسی حاضر است ضامن شما شود؟ اگر بله، کد معاملاتی او را ارسال کنید. در غیر این صورت دکمه‌ی زیر را بزنید.',
          guarantorPromptKeyboard()
        );
        return;
      }

      if (session.step === 'awaiting_guarantor') {
        await finalizeRegistration(ctx, session, ctx.message.text.trim());
        return;
      }
    } catch (err) {
      console.error('Error handling text message:', err);
      await ctx.reply('خطایی رخ داد، لطفاً دوباره تلاش کنید.');
    }
  });

  bot.action('no_guarantor', async (ctx) => {
    try {
      const session = sessions.get(ctx.from.id);
      if (!session || session.step !== 'awaiting_guarantor') {
        await ctx.answerCbQuery();
        return;
      }
      await ctx.answerCbQuery();
      await finalizeRegistration(ctx, session, null);
    } catch (err) {
      console.error('Error handling no_guarantor:', err);
    }
  });

  bot.action(/^guarantor_(approve|reject):(\d+)$/, async (ctx) => {
    try {
      const action = ctx.match[1];
      const newUserId = Number(ctx.match[2]);

      const newUser = await findUserById(newUserId);
      if (!newUser || newUser.status !== 'pending') {
        await ctx.answerCbQuery('این درخواست دیگر معتبر نیست.', { show_alert: true });
        return;
      }

      const guarantor = await findUserByTelegramId(ctx.from.id);
      if (!guarantor || newUser.referred_by !== guarantor.id) {
        await ctx.answerCbQuery('شما مجاز به این عملیات نیستید.', { show_alert: true });
        return;
      }

      if (action === 'approve') {
        await approveUser(newUser.id, 'referral');
        await ctx.editMessageText('شما ضمانت این کاربر را پذیرفتید. ✅').catch(() => {});
        await sendSafe(
          bot,
          newUser.telegram_id,
          `حساب شما تایید شد! اکنون می‌توانید سفارش ثبت کنید یا سفارش دیگران را بگیرید.\nکد معاملاتی شما: ${newUser.trade_code}`,
          newUser.id,
          webAppKeyboard()
        );
      } else {
        await ctx.editMessageText('شما ضمانت این کاربر را نپذیرفتید.').catch(() => {});
        await sendSafe(
          bot,
          newUser.telegram_id,
          'متاسفانه ضامن پیشنهادی شما درخواست را نپذیرفت. می‌توانید با ارسال /start ضامن دیگری معرفی کنید، یا منتظر تایید ادمین بمانید.',
          newUser.id
        );
      }
      await ctx.answerCbQuery();
    } catch (err) {
      console.error('Error handling guarantor decision:', err);
      await ctx.answerCbQuery('خطایی رخ داد.', { show_alert: true }).catch(() => {});
    }
  });

  bot.catch((err) => console.error('Telegraf error:', err));

  bot.launch().then(() => console.log('Telegram bot launched.'));

  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));

  return bot;
}

/**
 * Sends the admin's approve/reject outcome to a user. Used by the admin API
 * routes (mostafajafari84-del/bazar-che backend/src/routes/admin.js).
 */
async function notifyAdminDecision(user, approved) {
  if (!bot) return;
  const text = approved
    ? `حساب شما توسط ادمین تایید شد! کد معاملاتی شما: ${user.trade_code}`
    : 'متاسفانه درخواست عضویت شما توسط ادمین رد شد.';
  await sendSafe(bot, user.telegram_id, text, user.id, approved ? webAppKeyboard() : undefined);
}

module.exports = { initBot, getBot, notifyAdminDecision };
