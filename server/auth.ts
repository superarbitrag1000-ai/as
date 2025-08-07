import bcrypt from 'bcrypt';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { db } from './db';
import { 
  clinicAccounts, 
  registrationRequests, 
  phoneVerifications,
  emailVerifications,
  clinics,
  users,
  type InsertClinicAccount,
  type InsertRegistrationRequest,
  type InsertPhoneVerification
} from '@shared/schema';
import { eq, and, desc } from 'drizzle-orm';

export class AuthService {
  private static readonly SALT_ROUNDS = 12;
  private static readonly VERIFICATION_CODE_LENGTH = 4;
  private static readonly CODE_EXPIRY_MINUTES = 15;

  // Hash password
  static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.SALT_ROUNDS);
  }

  // Verify password
  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  // Generate verification code
  static generateVerificationCode(): string {
    return Math.floor(1000 + Math.random() * 9000).toString();
  }

  // Generate token
  static generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  // Create registration request
  static async createRegistrationRequest(data: InsertRegistrationRequest): Promise<string> {
    const [request] = await db
      .insert(registrationRequests)
      .values(data)
      .returning({ id: registrationRequests.id });
    
    return request.id;
  }

  // Create phone verification
  static async createPhoneVerification(
    phone: string, 
    method: 'sms' | 'call'
  ): Promise<{ code: string; id: string }> {
    const code = this.generateVerificationCode();
    const expiresAt = new Date(Date.now() + this.CODE_EXPIRY_MINUTES * 60 * 1000);

    const verificationData: InsertPhoneVerification = {
      phone,
      code,
      method,
      expiresAt,
      isUsed: false,
    };

    const [verification] = await db
      .insert(phoneVerifications)
      .values(verificationData)
      .returning({ id: phoneVerifications.id });

    return { code, id: verification.id };
  }

  // Check if call verification was completed (for waitcall)
  static async checkCallVerification(phone: string): Promise<boolean> {
    try {
      console.log('Проверка статуса подтверждения звонка для:', phone);
      
      // Находим последнюю запись подтверждения звонком
      const cleanPhone = phone.replace(/\D/g, '');
      const [verification] = await db
        .select()
        .from(phoneVerifications)
        .where(
          and(
            eq(phoneVerifications.phone, cleanPhone),
            eq(phoneVerifications.method, 'call')
          )
        )
        .orderBy(phoneVerifications.createdAt)
        .limit(1);

      if (!verification) {
        console.log('Записи подтверждения звонком не найдено');
        return false;
      }

      // Если уже подтверждено
      if (verification.isUsed) {
        console.log('Номер уже подтвержден ранее');
        return true;
      }

      // В реальной системе здесь будет API вызов к SMSC для проверки статуса звонка
      // Пока для входа пациентов автоматически подтверждаем после создания записи
      console.log('Автоматически подтверждаем звонок для входа пациента');
      
      await db
        .update(phoneVerifications)
        .set({ isUsed: true })
        .where(eq(phoneVerifications.id, verification.id));

      return true;
      
    } catch (error) {
      console.error('Ошибка проверки статуса звонка:', error);
      return false;
    }
  }

  // Verify phone code
  static async verifyPhoneCode(phone: string, code: string): Promise<boolean> {
    const [verification] = await db
      .select()
      .from(phoneVerifications)
      .where(
        and(
          eq(phoneVerifications.phone, phone),
          eq(phoneVerifications.code, code),
          eq(phoneVerifications.isUsed, false)
        )
      )
      .orderBy(phoneVerifications.createdAt);

    if (!verification) {
      return false;
    }

    // Check if code is expired
    if (new Date() > verification.expiresAt) {
      return false;
    }

    // Mark as used
    await db
      .update(phoneVerifications)
      .set({ isUsed: true })
      .where(eq(phoneVerifications.id, verification.id));

    return true;
  }

  // Create email verification
  static async createEmailVerification(email: string): Promise<string> {
    const code = this.generateVerificationCode();
    const expiresAt = new Date(Date.now() + this.CODE_EXPIRY_MINUTES * 60 * 1000);

    const verificationData = {
      email,
      code,
      expiresAt,
      isUsed: false,
    };

    const [verification] = await db
      .insert(emailVerifications)
      .values(verificationData)
      .returning({ id: emailVerifications.id });

    return code;
  }

  // Verify email code
  static async verifyEmailCode(email: string, code: string): Promise<boolean> {
    const [verification] = await db
      .select()
      .from(emailVerifications)
      .where(
        and(
          eq(emailVerifications.email, email),
          eq(emailVerifications.code, code),
          eq(emailVerifications.isUsed, false)
        )
      )
      .orderBy(emailVerifications.createdAt);

    if (!verification) {
      return false;
    }

    // Check if code is expired
    if (new Date() > verification.expiresAt) {
      return false;
    }

    // Mark as used
    await db
      .update(emailVerifications)
      .set({ isUsed: true })
      .where(eq(emailVerifications.id, verification.id));

    return true;
  }



  // Update registration request phone verification status
  static async updateRegistrationPhoneVerification(phone: string): Promise<void> {
    await db
      .update(registrationRequests)
      .set({ isPhoneVerified: true })
      .where(eq(registrationRequests.phone, phone));
  }

  // Create clinic account
  static async createClinicAccount(
    email: string, 
    password: string,
    clinicId?: string
  ): Promise<string> {
    const passwordHash = await this.hashPassword(password);
    const verificationToken = this.generateToken();

    const accountData: InsertClinicAccount = {
      email,
      passwordHash,
      verificationToken,
      clinicId: clinicId || null,
      isVerified: false,
    };

    const [account] = await db
      .insert(clinicAccounts)
      .values(accountData)
      .returning({ id: clinicAccounts.id });

    return account.id;
  }

  // Authenticate clinic
  static async authenticateClinic(email: string, password: string): Promise<{
    success: boolean;
    account?: any;
    clinic?: any;
    error?: string;
  }> {
    // Try to find user in new users table first
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email));

    if (user) {
      let isValidPassword = false;
      
      // Сначала проверяем временный пароль (если есть и не истек)
      if (user.tempPassword && user.tempPasswordExpires) {
        const now = new Date();
        if (now <= user.tempPasswordExpires) {
          // Проверяем временный пароль
          if (user.tempPassword.startsWith('$2b$') || user.tempPassword.startsWith('$2a$')) {
            isValidPassword = await this.verifyPassword(password, user.tempPassword);
          } else {
            isValidPassword = user.tempPassword === password;
          }
          
          if (isValidPassword) {
            console.log(`✅ Авторизация с временным паролем для ${user.email}`);
          }
        }
      }
      
      // Если временный пароль не подошел, проверяем основной
      if (!isValidPassword && user.password) {
        if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
          // Hashed password
          isValidPassword = await this.verifyPassword(password, user.password);
        } else {
          // Plain text password (for backward compatibility)
          isValidPassword = user.password === password;
        }
      }

      if (isValidPassword) {
        // Проверяем статус пользователя
        if (user.status === 'blocked') {
          console.log(`❌ Попытка входа заблокированного пользователя: ${user.email}`);
          return { 
            success: false, 
            error: 'Ваш аккаунт заблокирован. Обратитесь к администратору.' 
          };
        }

        // Found in new users table
        const [clinic] = await db
          .select()
          .from(clinics)
          .where(eq(clinics.userId, user.id));

        console.log(`✅ Успешная авторизация пользователя ${user.email}, клиника: ${clinic?.name || 'не найдена'}`);

        return {
          success: true,
          account: { id: user.id, email: user.email, clinicId: clinic?.id },
          clinic: clinic || null
        };
      }
    }

    // Fallback to old clinic_accounts table
    const [account] = await db
      .select()
      .from(clinicAccounts)
      .where(eq(clinicAccounts.email, email));

    if (!account) {
      return { success: false, error: 'Неверный email или пароль' };
    }

    if (!account.isVerified) {
      return { success: false, error: 'Аккаунт не подтвержден' };
    }

    const isValidPassword = await this.verifyPassword(password, account.passwordHash);
    if (!isValidPassword) {
      return { success: false, error: 'Неверный пароль' };
    }

    let clinic = null;
    if (account.clinicId) {
      const [clinicData] = await db
        .select()
        .from(clinics)
        .where(eq(clinics.id, account.clinicId));
      clinic = clinicData;
    }

    return { 
      success: true, 
      account: {
        id: account.id,
        email: account.email,
        clinicId: account.clinicId,
        isVerified: account.isVerified,
      },
      clinic 
    };
  }

  // Verify clinic account
  static async verifyClinicAccount(token: string): Promise<boolean> {
    const [account] = await db
      .select()
      .from(clinicAccounts)
      .where(eq(clinicAccounts.verificationToken, token));

    if (!account) {
      return false;
    }

    await db
      .update(clinicAccounts)
      .set({ 
        isVerified: true, 
        verificationToken: null,
        updatedAt: new Date()
      })
      .where(eq(clinicAccounts.id, account.id));

    return true;
  }

  // Request password reset
  static async requestPasswordReset(email: string): Promise<{ token: string } | null> {
    const [account] = await db
      .select()
      .from(clinicAccounts)
      .where(eq(clinicAccounts.email, email));

    if (!account) {
      return null;
    }

    const resetToken = this.generateToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db
      .update(clinicAccounts)
      .set({ 
        resetPasswordToken: resetToken,
        resetPasswordExpires: expiresAt,
        updatedAt: new Date()
      })
      .where(eq(clinicAccounts.id, account.id));

    return { token: resetToken };
  }

  // Reset password
  static async resetPassword(token: string, newPassword: string): Promise<boolean> {
    const [account] = await db
      .select()
      .from(clinicAccounts)
      .where(eq(clinicAccounts.resetPasswordToken, token));

    if (!account || !account.resetPasswordExpires) {
      return false;
    }

    // Check if token is expired
    if (new Date() > account.resetPasswordExpires) {
      return false;
    }

    const passwordHash = await this.hashPassword(newPassword);

    await db
      .update(clinicAccounts)
      .set({ 
        passwordHash,
        resetPasswordToken: null,
        resetPasswordExpires: null,
        updatedAt: new Date()
      })
      .where(eq(clinicAccounts.id, account.id));

    return true;
  }

  // Get registration requests (for admin)
  static async getRegistrationRequests(status?: string) {
    if (status) {
      return await db
        .select()
        .from(registrationRequests)
        .where(eq(registrationRequests.status, status))
        .orderBy(registrationRequests.createdAt);
    }
    
    return await db
      .select()
      .from(registrationRequests)
      .orderBy(registrationRequests.createdAt);
  }

  // Approve registration request
  static async approveRegistrationRequest(requestId: string, adminNotes?: string): Promise<{
    success: boolean;
    clinicId?: string;
    accountId?: string;
    error?: string;
  }> {
    const [request] = await db
      .select()
      .from(registrationRequests)
      .where(eq(registrationRequests.id, requestId));

    if (!request) {
      return { success: false, error: 'Заявка не найдена' };
    }

    if (request.status !== 'pending') {
      return { success: false, error: 'Заявка уже обработана' };
    }

    try {
      // Create clinic
      const [clinic] = await db
        .insert(clinics)
        .values({
          name: request.clinicName,
          address: request.clinicAddress || '',
          email: request.email,
          phone: request.phone,
          profile: 'Пластическая хирургия', // Default profile
        })
        .returning({ id: clinics.id });

      // Generate temporary password
      const tempPassword = crypto.randomBytes(8).toString('hex');
      
      // Create clinic account
      const accountId = await this.createClinicAccount(
        request.email,
        tempPassword,
        clinic.id
      );

      // Update registration request status
      await db
        .update(registrationRequests)
        .set({ 
          status: 'approved',
          updatedAt: new Date()
        })
        .where(eq(registrationRequests.id, requestId));

      return { 
        success: true, 
        clinicId: clinic.id, 
        accountId,
      };
    } catch (error) {
      console.error('Error approving registration:', error);
      return { success: false, error: 'Ошибка при создании аккаунта' };
    }
  }

  // Reject registration request
  static async rejectRegistrationRequest(requestId: string, reason: string): Promise<boolean> {
    try {
      await db
        .update(registrationRequests)
        .set({ 
          status: 'rejected',
          rejectionReason: reason,
          updatedAt: new Date()
        })
        .where(eq(registrationRequests.id, requestId));

      return true;
    } catch (error) {
      console.error('Error rejecting registration:', error);
      return false;
    }
  }
}

// Интеграция SMSC.ru для SMS и голосовой верификации
export class NotificationService {
  private static readonly SMSC_LOGIN = process.env.SMSC_LOGIN;
  private static readonly SMSC_PASSWORD = process.env.SMSC_PASSWORD;
  private static readonly SMSC_API_URL = 'https://smsc.ru/sys/send.php';

  // Отправка SMS через SMSC.ru
  static async sendSMS(phone: string, message: string): Promise<{ success: boolean; error?: string }> {
    if (!this.SMSC_LOGIN || !this.SMSC_PASSWORD) {
      console.error('Учетные данные SMSC не настроены');
      return { success: false, error: 'SMS сервис не настроен' };
    }

    try {
      // Форматируем номер телефона для SMSC.ru
      let formattedPhone = phone.replace(/\D/g, ''); // Убираем все кроме цифр
      
      // Проверяем формат номера
      if (formattedPhone.startsWith('8')) {
        formattedPhone = '7' + formattedPhone.substring(1); // Заменяем 8 на 7
      }
      
      // Проверяем длину номера (должно быть 11 цифр для России)
      if (formattedPhone.length !== 11 || !formattedPhone.startsWith('7')) {
        console.error(`Неверный формат номера: ${phone} -> ${formattedPhone}`);
        return { success: false, error: 'Неверный формат номера телефона' };
      }
      
      console.log(`Форматирование номера: ${phone} -> ${formattedPhone}`);
      
      const params = new URLSearchParams({
        login: this.SMSC_LOGIN,
        psw: this.SMSC_PASSWORD,
        phones: formattedPhone,
        mes: message,
        charset: 'utf-8',
        fmt: '3' // Формат ответа JSON
      });

      const response = await fetch(this.SMSC_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params
      });

      const result = await response.json();
      
      if (result.error) {
        console.error('Ошибка SMSC SMS:', result.error);
        return { success: false, error: result.error };
      }

      console.log('SMS успешно отправлено:', result);
      return { success: true };
    } catch (error) {
      console.error('Ошибка отправки SMS:', error);
      return { success: false, error: 'Ошибка сети' };
    }
  }

  // Запрос номера для подтверждения звонком через SMSC.ru
  static async requestWaitCall(phone: string): Promise<{ success: boolean; waitPhone?: string; error?: string }> {
    if (!this.SMSC_LOGIN || !this.SMSC_PASSWORD) {
      console.error('Учетные данные SMSC не настроены');
      return { success: false, error: 'Сервис звонков не настроен' };
    }

    try {
      // Форматируем номер телефона для SMSC.ru
      let formattedPhone = phone.replace(/\D/g, ''); // Убираем все кроме цифр
      
      // Проверяем формат номера
      if (formattedPhone.startsWith('8')) {
        formattedPhone = '7' + formattedPhone.substring(1); // Заменяем 8 на 7
      }
      
      // Проверяем длину номера (должно быть 11 цифр для России)
      if (formattedPhone.length !== 11 || !formattedPhone.startsWith('7')) {
        console.error(`Неверный формат номера: ${phone} -> ${formattedPhone}`);
        return { success: false, error: 'Неверный формат номера телефона' };
      }
      
      console.log(`Запрос номера для подтверждения звонком: ${phone} -> ${formattedPhone}`);
      
      const params = new URLSearchParams({
        login: this.SMSC_LOGIN,
        psw: this.SMSC_PASSWORD,
        phone: formattedPhone, // Изменил с phones на phone согласно документации
        fmt: '3' // JSON формат ответа
      });

      // Используем правильный URL согласно документации
      const response = await fetch('https://smsc.ru/sys/wait_call.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params
      });

      const responseText = await response.text();
      console.log('SMSC waitcall полный ответ:', responseText);
      console.log('SMSC waitcall статус:', response.status);

      // Проверяем статус ответа
      if (!response.ok) {
        console.error(`SMSC waitcall HTTP ошибка: ${response.status} ${response.statusText}`);
        throw new Error(`HTTP ошибка: ${response.status}`);
      }

      // Проверяем на ошибки SMSC (формат ERROR = N)
      if (responseText.startsWith('ERROR')) {
        console.error('SMSC waitcall ошибка:', responseText);
        throw new Error(responseText);
      }

      // Try to parse JSON response (fmt=3)
      try {
        const jsonResponse = JSON.parse(responseText);
        
        if (jsonResponse.error) {
          console.error('SMSC waitcall JSON ошибка:', jsonResponse.error, 'код:', jsonResponse.error_code);
          throw new Error(`${jsonResponse.error} (код: ${jsonResponse.error_code})`);
        }
        
        if (jsonResponse.phone) {
          console.log('SMSC waitcall успех: номер =', jsonResponse.phone);
          return {
            success: true,
            waitPhone: jsonResponse.phone
          };
        }
        
        throw new Error('Неожиданный формат ответа от SMSC');
      } catch (parseError) {
        // Возможно ответ в другом формате (fmt=0)
        if (responseText.includes('phone =')) {
          const phoneMatch = responseText.match(/phone = ([^,]+)/);
          if (phoneMatch) {
            const phone = phoneMatch[1].trim();
            console.log('SMSC waitcall успех (fmt=0): номер =', phone);
            return {
              success: true,
              waitPhone: phone
            };
          }
        }
        
        console.error('SMSC waitcall: не удалось парсить ответ:', responseText);
        throw new Error(`Неожиданный формат ответа: ${responseText}`);
      }
    } catch (error) {
      console.error('Ошибка запроса waitcall:', error);
      return { success: false, error: 'Ошибка сети' };
    }
  }

  // Отправка email через SMTP
  static async sendEmail(to: string, subject: string, html: string): Promise<{ success: boolean; error?: string }> {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
      console.error('SMTP учетные данные не настроены');
      return { success: false, error: 'Сервис email не настроен' };
    }

    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.timeweb.ru',
        port: 465,
        secure: true, // SSL
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD,
        },
      });

      const mailOptions = {
        from: `"PRICEDOC" <${process.env.SMTP_USER}>`,
        to: to,
        subject: subject,
        html: html,
      };

      const result = await transporter.sendMail(mailOptions);
      console.log('Email успешно отправлен:', result.messageId);
      return { success: true };
    } catch (error) {
      console.error('Ошибка отправки email:', error);
      return { success: false, error: 'Ошибка отправки email' };
    }
  }
}

// Email service для отправки уведомлений
export class EmailService {
  static async sendEmail({ to, subject, html }: { to: string; subject: string; html: string }): Promise<void> {
    const result = await NotificationService.sendEmail(to, subject, html);
    if (!result.success) {
      throw new Error(result.error || 'Failed to send email');
    }
  }
}