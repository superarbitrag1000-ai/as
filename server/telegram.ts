import TelegramBot from 'node-telegram-bot-api';

export class TelegramService {
  private bot: TelegramBot | null = null;
  
  constructor() {
    this.initializeBot();
  }

  private initializeBot() {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      console.warn('TELEGRAM_BOT_TOKEN не найден, Telegram уведомления отключены');
      return;
    }

    try {
      this.bot = new TelegramBot(token, { polling: false });
      console.log('✅ Telegram Bot инициализирован');
    } catch (error) {
      console.error('❌ Ошибка инициализации Telegram Bot:', error);
    }
  }

  // Отправка кода авторизации супер админу
  async sendSuperAdminCode(code: string): Promise<boolean> {
    if (!this.bot) {
      console.error('Telegram Bot не инициализирован');
      return false;
    }

    const chatId = process.env.SUPER_ADMIN_TELEGRAM_CHAT_ID;
    if (!chatId) {
      console.error('SUPER_ADMIN_TELEGRAM_CHAT_ID не настроен');
      return false;
    }

    try {
      console.log(`🔧 Отправка в Telegram. Chat ID: ${chatId}`);
      
      const message = `🔐 **PRICEDOC Супер Админ**

Код доступа: \`${code}\`

⏱ Код действителен 15 минут
🔒 Не передавайте код третьим лицам`;

      const result = await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_notification: false
      });

      console.log('✅ Telegram код отправлен супер админу', result);
      return true;
    } catch (error) {
      console.error('❌ Ошибка отправки Telegram сообщения:');
      console.error('Chat ID:', chatId);
      console.error('Ошибка:', error);
      
      // Проверяем конкретные ошибки
      if (error.response && error.response.body) {
        console.error('Детали ошибки:', error.response.body);
        
        if (error.response.body.description?.includes('chat not found')) {
          console.error('❌ ПРОБЛЕМА: Неверный Chat ID или бот не может отправить сообщение');
          console.error('РЕШЕНИЕ: 1) Проверьте Chat ID 2) Напишите боту /start первым');
        }
      }
      
      return false;
    }
  }

  // Отправка уведомления о новой заявке
  async sendNewApplicationNotification(clinicName: string, contactEmail: string): Promise<boolean> {
    if (!this.bot) {
      return false;
    }

    const chatId = process.env.SUPER_ADMIN_TELEGRAM_CHAT_ID;
    if (!chatId) {
      return false;
    }

    try {
      const message = `📋 **Новая заявка на регистрацию**

🏥 Клиника: ${clinicName}
📧 Email: ${contactEmail}

👆 Перейдите в супер админку для рассмотрения`;

      await this.bot.sendMessage(chatId, message, {
        parse_mode: 'Markdown',
        disable_notification: false
      });

      console.log('✅ Уведомление о новой заявке отправлено в Telegram');
      return true;
    } catch (error) {
      console.error('❌ Ошибка отправки уведомления о заявке:', error);
      return false;
    }
  }

  // Проверка работоспособности бота
  async checkBotStatus(): Promise<{ working: boolean; botInfo?: any }> {
    if (!this.bot) {
      return { working: false };
    }

    try {
      const botInfo = await this.bot.getMe();
      return { working: true, botInfo };
    } catch (error) {
      console.error('❌ Ошибка проверки статуса Telegram Bot:', error);
      return { working: false };
    }
  }
}

// Экспортируем singleton instance
export const telegramService = new TelegramService();