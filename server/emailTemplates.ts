// Email templates for PRICEDOC notifications

export function createPasswordResetEmailTemplate(tempPassword: string, userName: string = 'Пользователь'): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Сброс пароля PRICEDOC</title>
      <style>
        body { margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; }
        .header { background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); padding: 30px 20px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: bold; }
        .content { padding: 40px 30px; }
        .content h2 { color: #1f2937; margin: 0 0 20px 0; font-size: 20px; }
        .content p { color: #6b7280; line-height: 1.6; margin: 0 0 15px 0; }
        .password-box { background-color: #f3f4f6; border: 2px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 25px 0; text-align: center; }
        .password { font-size: 24px; font-weight: bold; color: #1f2937; font-family: monospace; letter-spacing: 2px; }
        .warning { background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; }
        .warning p { color: #92400e; margin: 0; }
        .footer { background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb; }
        .footer p { color: #9ca3af; font-size: 12px; margin: 0; }
        .button { display: inline-block; background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>PRICEDOC</h1>
        </div>
        <div class="content">
          <h2>Здравствуйте, ${userName}!</h2>
          <p>Вы запросили сброс пароля для вашего аккаунта в системе PRICEDOC.</p>
          
          <div class="password-box">
            <p style="margin: 0 0 10px 0; color: #374151; font-weight: bold;">Ваш временный пароль:</p>
            <div class="password">${tempPassword}</div>
          </div>
          
          <div class="warning">
            <p><strong>Важно:</strong> Этот пароль действителен только 24 часа. Пожалуйста, войдите в систему и смените пароль на постоянный.</p>
          </div>
          
          <p>Используйте этот временный пароль для входа в систему, а затем обязательно установите новый пароль в настройках профиля.</p>
          
          <p>Если вы не запрашивали сброс пароля, проигнорируйте это письмо.</p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} PRICEDOC - Система управления медицинскими клиниками</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

export function createNewUserWelcomeEmailTemplate(
  tempPassword: string, 
  userName: string, 
  userEmail: string, 
  clinicName: string
): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Добро пожаловать в PRICEDOC</title>
      <style>
        body { margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; }
        .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); padding: 30px 20px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: bold; }
        .content { padding: 40px 30px; }
        .content h2 { color: #1f2937; margin: 0 0 20px 0; font-size: 20px; }
        .content p { color: #6b7280; line-height: 1.6; margin: 0 0 15px 0; }
        .credentials-box { background-color: #f0f9ff; border: 2px solid #0ea5e9; border-radius: 8px; padding: 25px; margin: 25px 0; }
        .credential-item { display: flex; justify-content: space-between; margin: 10px 0; padding: 10px 0; border-bottom: 1px solid #e0f2fe; }
        .credential-label { font-weight: bold; color: #0f172a; }
        .credential-value { font-family: monospace; color: #1e40af; font-weight: bold; }
        .clinic-info { background-color: #f8fafc; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .warning { background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; }
        .warning p { color: #92400e; margin: 0; }
        .steps { background-color: #f1f5f9; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .step { margin: 10px 0; padding: 10px 0; }
        .step-number { display: inline-block; background-color: #3b82f6; color: white; width: 24px; height: 24px; text-align: center; border-radius: 50%; font-weight: bold; margin-right: 10px; line-height: 24px; font-size: 12px; }
        .footer { background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb; }
        .footer p { color: #9ca3af; font-size: 12px; margin: 0; }
        .button { display: inline-block; background-color: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎉 Добро пожаловать в PRICEDOC!</h1>
        </div>
        <div class="content">
          <h2>Здравствуйте, ${userName}!</h2>
          <p>Для вас создан аккаунт администратора в системе управления медицинскими клиниками PRICEDOC.</p>
          
          <div class="clinic-info">
            <h3 style="margin: 0 0 10px 0; color: #1f2937;">📋 Информация о клинике:</h3>
            <p style="margin: 0; font-weight: bold; color: #059669;">${clinicName}</p>
          </div>
          
          <div class="credentials-box">
            <h3 style="margin: 0 0 15px 0; color: #1f2937;">🔑 Данные для входа:</h3>
            <div class="credential-item">
              <span class="credential-label">Email:</span>
              <span class="credential-value">${userEmail}</span>
            </div>
            <div class="credential-item" style="border-bottom: none;">
              <span class="credential-label">Временный пароль:</span>
              <span class="credential-value">${tempPassword}</span>
            </div>
          </div>
          
          <div class="steps">
            <h3 style="margin: 0 0 15px 0; color: #1f2937;">📝 Следующие шаги:</h3>
            <div class="step">
              <span class="step-number">1</span>
              Войдите в систему, используя указанные данные
            </div>
            <div class="step">
              <span class="step-number">2</span>
              Смените временный пароль на постоянный
            </div>
            <div class="step">
              <span class="step-number">3</span>
              Заполните информацию о клинике и добавьте врачей
            </div>
            <div class="step">
              <span class="step-number">4</span>
              Настройте услуги и цены
            </div>
          </div>
          
          <div class="warning">
            <p><strong>Важно:</strong> Временный пароль действителен 30 дней. Обязательно смените его после первого входа!</p>
          </div>
          
          <p>Система PRICEDOC поможет вам эффективно управлять всеми аспектами работы клиники: врачами, услугами, записями, отзывами и многим другим.</p>
          
          <p>Если у вас возникнут вопросы, обратитесь к администратору системы.</p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} PRICEDOC - Система управления медицинскими клиниками</p>
          <p>Это автоматическое сообщение, не отвечайте на него.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

export function createForgotPasswordEmailTemplate(resetLink: string, userName: string = 'Пользователь'): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Восстановление пароля PRICEDOC</title>
      <style>
        body { margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; }
        .header { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 30px 20px; text-align: center; }
        .header h1 { color: white; margin: 0; font-size: 24px; font-weight: bold; }
        .content { padding: 40px 30px; }
        .content h2 { color: #1f2937; margin: 0 0 20px 0; font-size: 20px; }
        .content p { color: #6b7280; line-height: 1.6; margin: 0 0 15px 0; }
        .button-container { text-align: center; margin: 30px 0; }
        .button { display: inline-block; background-color: #ef4444; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; }
        .button:hover { background-color: #dc2626; }
        .link-box { background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; margin: 20px 0; word-break: break-all; }
        .warning { background-color: #fef2f2; border-left: 4px solid #f87171; padding: 15px; margin: 20px 0; }
        .warning p { color: #991b1b; margin: 0; }
        .footer { background-color: #f9fafb; padding: 20px; text-align: center; border-top: 1px solid #e5e7eb; }
        .footer p { color: #9ca3af; font-size: 12px; margin: 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🔒 PRICEDOC</h1>
        </div>
        <div class="content">
          <h2>Восстановление пароля</h2>
          <p>Здравствуйте, ${userName}!</p>
          <p>Вы запросили восстановление пароля для вашего аккаунта в системе PRICEDOC.</p>
          
          <div class="button-container">
            <a href="${resetLink}" class="button">Восстановить пароль</a>
          </div>
          
          <p>Или скопируйте и вставьте эту ссылку в адресную строку браузера:</p>
          <div class="link-box">
            ${resetLink}
          </div>
          
          <div class="warning">
            <p><strong>⚠️ Внимание:</strong> Эта ссылка действительна только 1 час. После перехода по ссылке вы сможете установить новый пароль.</p>
          </div>
          
          <p>Если вы не запрашивали восстановление пароля, просто проигнорируйте это письмо. Ваш пароль останется без изменений.</p>
          
          <p>По вопросам безопасности обращайтесь к администратору системы.</p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} PRICEDOC - Система управления медицинскими клиниками</p>
          <p>Это автоматическое сообщение, не отвечайте на него.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}