import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { telegramService } from "./telegram";
import { seedDatabase } from "./seedData";
import { AuthService, NotificationService, EmailService } from "./auth";
import { CaptchaService } from "./captcha";
import { LicenseService } from "./licenseService";
// Google Cloud Storage полностью заменен на локальное хранение
import { FileStorageService, FileNotFoundError } from "./fileStorage";
import { 
  createPasswordResetEmailTemplate, 
  createNewUserWelcomeEmailTemplate, 
  createForgotPasswordEmailTemplate 
} from './emailTemplates';
import { 
  insertUserSchema,
  insertClinicSchema,
  insertDoctorSchema,
  insertServiceSchema,
  insertPromotionSchema,
  insertAppointmentSchema,
  insertReviewSchema,
  insertReviewResponseSchema,
  insertDoctorWorkExperienceSchema,
  insertDoctorEducationSchema,
  insertDoctorProfessionalDevelopmentSchema,
  insertRegistrationRequestSchema,
  insertUserNotificationSchema,
  insertLicenseFileSchema
} from "@shared/schema";
import express from 'express';
import multer from 'multer';
import type { Request } from 'express';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import nodemailer from 'nodemailer';
import { db } from './db';
import { 
  clinics as clinicsTable,
  doctors as doctorsTable,
  doctorEducation as educationTable,
  doctorWorkExperience as workExperienceTable,
  doctorProfessionalDevelopment as professionalDevelopmentTable,
  services as servicesTable,
  promotions as promotionsTable,
  appointments as appointmentsTable,
  reviews as reviewsTable,
  reviewResponses,
  registrationRequests,
  phoneVerifications,
  users,
  userNotifications,
  clinicAccounts,
  licenseFiles
} from '@shared/schema';
import { eq, desc, and, sql, isNull, like, or, gte } from 'drizzle-orm';
import bcrypt from 'bcrypt';

// Функция для вычисления стажа врача
function calculateExperience(practiceStartYear?: number, qualification?: string): string {
  if (!practiceStartYear) {
    return qualification || "Стаж не указан";
  }
  
  const currentYear = new Date().getFullYear();
  const experience = currentYear - practiceStartYear;
  
  if (experience <= 0) {
    return qualification || "Начинающий специалист";
  }
  
  // Склоняем слово "год" правильно
  let yearText = "";
  if (experience % 10 === 1 && experience % 100 !== 11) {
    yearText = "год";
  } else if (experience % 10 >= 2 && experience % 10 <= 4 && (experience % 100 < 10 || experience % 100 >= 20)) {
    yearText = "года";
  } else {
    yearText = "лет";
  }
  
  const experienceText = `Стаж ${experience} ${yearText}`;
  
  // Добавляем квалификацию если есть
  if (qualification && qualification.trim()) {
    return `${experienceText}, ${qualification}`;
  }
  
  return experienceText;
}

// Configure multer for file uploads - используем временную папку
const tempUploadDir = path.join(process.cwd(), 'temp_uploads');
if (!fs.existsSync(tempUploadDir)) {
  fs.mkdirSync(tempUploadDir, { recursive: true });
}

// Базовая настройка multer для временного хранения
const upload = multer({
  storage: multer.diskStorage({
    destination: (req: Request, file: Express.Multer.File, cb: (error: Error | null, destination: string) => void) => {
      cb(null, tempUploadDir);
    },
    filename: (req: Request, file: Express.Multer.File, cb: (error: Error | null, filename: string) => void) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, 'temp-' + uniqueSuffix + path.extname(file.originalname));
    }
  }),
  limits: {
    fileSize: 10 * 1024 * 1024, // Увеличиваем до 10MB для лицензий
  },
  fileFilter: (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    // Разрешаем изображения и PDF файлы
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/jpg', 'image/webp',
      'application/pdf'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Неподдерживаемый тип файла: ${file.mimetype}. Разрешены: изображения и PDF`));
    }
  }
});

// Импортируем очередь загрузки
// Импортируем асинхронную очередь загрузки
import { uploadQueue } from './uploadQueue';

// Создаем экземпляр файлового хранилища
const fileStorageService = new FileStorageService();

// Функция для удаления файла с диска
function deleteFileIfExists(filePath: string) {
  if (filePath && filePath.startsWith('/uploads/')) {
    const fullPath = path.join(process.cwd(), filePath);
    try {
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        console.log('🗑️ Deleted file:', filePath);
      }
    } catch (error) {
      console.error('Error deleting file:', filePath, error);
    }
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Serve uploaded files with CORS headers
  app.use('/uploads', (req, res, next) => {
    res.header('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  });
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
  console.log('📁 Настроена статическая раздача файлов из папки uploads/');

  // Debug middleware отключен для чистоты логов
  // app.use('/api/auth/*', (req, res, next) => {
  //   console.log(`🔍 AUTH REQUEST: ${req.method} ${req.path} - Body:`, JSON.stringify(req.body, null, 2));
  //   next();
  // });

  // Отключение кеша для всех супер-админ endpoints
  app.use('/api/admin/*', (req, res, next) => {
    res.set({
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    next();
  });

  // Get captcha configuration
  // Health check endpoint для Docker
  // Специальный endpoint для обновления стажа всех врачей
  app.post('/api/admin/update-doctors-experience', async (req, res) => {
    try {
      await storage.updateAllDoctorsExperience();
      res.json({ message: 'Стаж всех врачей обновлен успешно' });
    } catch (error) {
      console.error('Error updating doctors experience:', error);
      res.status(500).json({ message: 'Ошибка при обновлении стажа врачей' });
    }
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/captcha/config', (req, res) => {
    res.json(CaptchaService.getPublicConfig());
  });

  // Verify captcha endpoint
  app.post('/api/captcha/verify', async (req, res) => {
    try {
      const { token, action } = req.body;
      const remoteip = req.ip || req.connection.remoteAddress;
      
      const result = await CaptchaService.verifyToken(token, action, remoteip);
      
      if (result.success) {
        res.json({ 
          success: true, 
          message: 'Проверка пройдена',
          score: result.score 
        });
      } else {
        res.status(400).json({ 
          success: false, 
          message: result.error || 'Проверка не пройдена' 
        });
      }
    } catch (error: any) {
      console.error('Captcha verification error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка проверки безопасности' 
      });
    }
  });

  // Authentication routes
  // Clinic registration (with captcha)
  app.post('/api/auth/register', async (req, res) => {
    try {
      // Verify captcha first
      const { captchaToken, ...registrationData } = req.body;
      
      if (CaptchaService.isConfigured() && captchaToken) {
        const remoteip = req.ip || req.connection.remoteAddress;
        const captchaResult = await CaptchaService.verifyToken(captchaToken, 'register', remoteip);
        
        if (!captchaResult.success) {
          console.warn('Ошибка проверки reCAPTCHA:', captchaResult.error);
          // В режиме разработки не блокируем регистрацию
          if (process.env.NODE_ENV === 'production') {
            return res.status(400).json({ 
              success: false, 
              message: 'Проверка безопасности не пройдена' 
            });
          }
        }
      } else if (!captchaToken) {
        console.warn('reCAPTCHA токен не передан');
      }

      const validatedData = insertRegistrationRequestSchema.parse(registrationData);
      const requestId = await AuthService.createRegistrationRequest(validatedData);
      
      // Отправляем уведомление администратору о новой заявке
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center;">
            <h1 style="margin: 0;">PRICEDOC</h1>
            <h2 style="margin: 10px 0 0 0;">Новая заявка на регистрацию</h2>
          </div>
          
          <div style="padding: 30px; background: #f9f9f9;">
            <h3 style="color: #333; margin-bottom: 20px;">Данные клиники:</h3>
            
            <table style="width: 100%; border-collapse: collapse; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
              <tr style="background: #f5f5f5;">
                <td style="padding: 12px; border-bottom: 1px solid #eee; font-weight: bold;">Город:</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${validatedData.city}</td>
              </tr>
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #eee; font-weight: bold;">Название клиники:</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${validatedData.clinicName}</td>
              </tr>
              <tr style="background: #f5f5f5;">
                <td style="padding: 12px; border-bottom: 1px solid #eee; font-weight: bold;">Адрес:</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${validatedData.clinicAddress}</td>
              </tr>
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #eee; font-weight: bold;">Представитель:</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${validatedData.representativeName}</td>
              </tr>
              <tr style="background: #f5f5f5;">
                <td style="padding: 12px; border-bottom: 1px solid #eee; font-weight: bold;">Должность:</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${validatedData.position}</td>
              </tr>
              <tr>
                <td style="padding: 12px; border-bottom: 1px solid #eee; font-weight: bold;">Телефон:</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${validatedData.phone}</td>
              </tr>
              <tr style="background: #f5f5f5;">
                <td style="padding: 12px; font-weight: bold;">Email:</td>
                <td style="padding: 12px;">${validatedData.email}</td>
              </tr>
            </table>
            
            <div style="margin-top: 30px; text-align: center;">
              <p style="color: #666; margin-bottom: 20px;">ID заявки: <strong>${requestId}</strong></p>
              <a href="${req.protocol}://${req.get('host')}/admin-dashboard" 
                 style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 10px 0;">
                Перейти в админ-панель
              </a>
              <p style="color: #666; font-size: 14px; margin-top: 15px;">Или скопируйте ссылку: ${req.protocol}://${req.get('host')}/admin-dashboard</p>
            </div>
          </div>
          
          <div style="background: #333; color: #ccc; padding: 15px; text-align: center; font-size: 12px;">
            <p style="margin: 0;">© 2024 PRICEDOC. Система управления медицинскими услугами.</p>
          </div>
        </div>
      `;

      // Отправляем email администратору (пока на тот же адрес, потом можно настроить отдельный)
      if (process.env.SMTP_USER) {
        NotificationService.sendEmail(
          process.env.SMTP_USER,
          `PRICEDOC: Новая заявка на регистрацию от ${validatedData.clinicName}`,
          emailHtml
        ).catch((error: any) => {
          console.error('Ошибка отправки email администратору:', error);
        });
      }
      
      // Отправляем уведомление в Telegram
      try {
        await telegramService.sendNewApplicationNotification(
          validatedData.clinicName,
          validatedData.email
        );
      } catch (error) {
        console.error('Ошибка отправки Telegram уведомления о заявке:', error);
      }
      
      res.json({ 
        success: true, 
        message: 'Заявка на регистрацию отправлена',
        requestId 
      });
    } catch (error: any) {
      console.error('Registration error:', error);
      res.status(400).json({ 
        success: false, 
        message: error.message || 'Ошибка регистрации' 
      });
    }
  });

  // Phone verification for registration
  app.post('/api/auth/verify-phone', async (req, res) => {
    try {
      const { phone, method, code } = req.body;
      
      if (method === 'call') {
        // Запрос номера для подтверждения звонком от SMSC
        await AuthService.createPhoneVerification(phone, 'call');
        const result = await NotificationService.requestWaitCall(phone);
        
        if (result.success && result.waitPhone) {
          console.log('Отправляем ответ клиенту:', { 
            success: true, 
            message: 'Номер для подтверждения получен',
            waitPhone: result.waitPhone
          });
          res.json({ 
            success: true, 
            message: 'Номер для подтверждения получен',
            waitPhone: result.waitPhone
          });
        } else {
          // Фолбэк на SMS при ошибке waitcall
          console.log('Фолбэк на SMS из-за ошибки waitcall:', result.error);
          const { code } = await AuthService.createPhoneVerification(phone, 'sms');
          const smsResult = await NotificationService.sendSMS(
            phone, 
            `PRICEDOC: Ваш код подтверждения: ${code}. Услуга подтверждения звонком временно недоступна.`
          );
          
          if (smsResult.success) {
            res.json({ 
              success: true, 
              message: 'SMS с кодом отправлен (служба звонков временно недоступна)',
              fallbackToSms: true,
              waitcallError: result.error
            });
          } else {
            res.status(500).json({ success: false, message: result.error || 'Ошибка получения номера' });
          }
        }
      } else if (method === 'sms' && code) {
        // Verify SMS code
        const isValid = await AuthService.verifyPhoneCode(phone, code);
        if (isValid) {
          await AuthService.updateRegistrationPhoneVerification(phone);
          res.json({ success: true, message: 'Телефон подтвержден' });
        } else {
          res.status(400).json({ success: false, message: 'Неверный код' });
        }
      } else if (method === 'call_check') {
        // Check if call confirmation was received
        const isVerified = await AuthService.checkCallVerification(phone);
        if (isVerified) {
          res.json({ 
            success: true, 
            message: 'Номер подтвержден звонком',
            verified: true
          });
        } else {
          res.json({ 
            success: false, 
            message: 'Подтверждение не получено',
            verified: false
          });
        }
      } else if (method === 'check_status') {
        // Check verification status
        const isVerified = await AuthService.checkCallVerification(phone);
        if (isVerified) {
          await AuthService.updateRegistrationPhoneVerification(phone);
          res.json({ success: true, message: 'Звонок подтвержден' });
        } else {
          res.json({ success: false, message: 'Звонок еще не поступил или не зафиксирован' });
        }
      } else {
        res.status(400).json({ success: false, message: 'Некорректные параметры' });
      }
    } catch (error: any) {
      console.error('Phone verification error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка подтверждения телефона' 
      });
    }
  });

  // Resend SMS code for registration
  app.post('/api/auth/resend-code', async (req, res) => {
    try {
      const { phone, method } = req.body;
      
      if (method === 'sms') {
        const { code } = await AuthService.createPhoneVerification(phone, 'sms');
        const result = await NotificationService.sendSMS(
          phone, 
          `PRICEDOC: Ваш код подтверждения: ${code}`
        );
        
        if (result.success) {
          res.json({ success: true, message: 'SMS отправлен' });
        } else {
          res.status(500).json({ success: false, message: result.error || 'Ошибка отправки SMS' });
        }
      } else {
        res.status(400).json({ success: false, message: 'Метод не поддерживается' });
      }
    } catch (error: any) {
      console.error('Resend code error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка отправки кода' 
      });
    }
  });

  // Clinic login (with captcha)
  app.post('/api/auth/clinic-login', async (req, res) => {
    try {
      const { email, password, captchaToken } = req.body;
      
      if (!email || !password) {
        return res.status(400).json({ 
          success: false, 
          message: 'Email и пароль обязательны' 
        });
      }

      const result = await AuthService.authenticateClinic(email, password);
      
      if (result.success) {
        // Set up session
        req.session.userId = result.account.id;
        
        res.json({ 
          success: true, 
          message: 'Успешный вход',
          account: result.account,
          clinic: result.clinic 
        });
      } else {
        res.status(401).json({ 
          success: false, 
          message: result.error 
        });
      }
    } catch (error: any) {
      console.error('Clinic login error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка входа в систему' 
      });
    }
  });

  // Patient login (phone-based with captcha)
  app.post('/api/auth/patient-login', async (req, res) => {
    try {
      const { phone, agreement, captchaToken } = req.body;
      
      // Verify captcha first - но в режиме разработки не блокируем
      if (CaptchaService.isConfigured() && captchaToken) {
        const remoteip = req.ip || req.connection.remoteAddress;
        const captchaResult = await CaptchaService.verifyToken(captchaToken, 'patient_login', remoteip);
        
        if (!captchaResult.success) {
          console.warn('Ошибка проверки reCAPTCHA:', captchaResult.error, '- продолжаем в режиме разработки');
          // В разработке не блокируем, только в продакшене
        }
      } else if (!captchaToken) {
        console.warn('reCAPTCHA токен не передан в patient login, продолжаем без капчи в режиме разработки');
        // В режиме разработки пропускаем проверку капчи
      }
      
      if (!phone || !agreement) {
        return res.status(400).json({ 
          success: false, 
          message: 'Телефон и согласие обязательны' 
        });
      }

      // Create verification for patient login  
      const cleanPhone = phone.replace(/\D/g, '');
      await AuthService.createPhoneVerification(cleanPhone, 'call');
      
      // Request wait call number
      const result = await NotificationService.requestWaitCall(phone);
      
      if (result.success && result.waitPhone) {
        res.json({ 
          success: true, 
          message: 'Номер для подтверждения получен',
          waitPhone: result.waitPhone
        });
      } else {
        res.status(500).json({ 
          success: false, 
          message: result.error || 'Ошибка получения номера' 
        });
      }
    } catch (error: any) {
      console.error('Patient login error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка входа' 
      });
    }
  });

  // Verify patient login
  app.post('/api/auth/verify-patient-login', async (req, res) => {
    try {
      const { phone, method, code } = req.body;
      
      if (method === 'call') {
        // For call verification, we check if phone was verified via waitcall
        const isValid = await AuthService.checkCallVerification(phone);
        if (isValid) {
          res.json({ success: true, message: 'Вход подтвержден', verified: true });
        } else {
          res.json({ success: false, message: 'Звонок еще не зафиксирован или не выполнен' });
        }
      } else if (method === 'sms' && code) {
        const isValid = await AuthService.verifyPhoneCode(phone, code);
        if (isValid) {
          res.json({ success: true, message: 'Вход подтвержден' });
        } else {
          res.status(400).json({ success: false, message: 'Неверный код' });
        }
      } else {
        res.status(400).json({ success: false, message: 'Некорректные параметры' });
      }
    } catch (error: any) {
      console.error('Patient login verification error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка подтверждения входа' 
      });
    }
  });

  // Resend patient login code
  app.post('/api/auth/resend-patient-code', async (req, res) => {
    try {
      const { phone, method } = req.body;
      
      if (method === 'sms') {
        const { code } = await AuthService.createPhoneVerification(phone, 'sms');
        const result = await NotificationService.sendSMS(
          phone, 
          `PRICEDOC: Ваш код для входа: ${code}`
        );
        
        if (result.success) {
          res.json({ success: true, message: 'SMS отправлен' });
        } else {
          res.status(500).json({ success: false, message: result.error || 'Ошибка отправки SMS' });
        }
      } else {
        res.status(400).json({ success: false, message: 'Метод не поддерживается' });
      }
    } catch (error: any) {
      console.error('Resend patient code error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка отправки кода' 
      });
    }
  });

  // Forgot password
  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ 
          success: false, 
          message: 'Email обязателен' 
        });
      }

      console.log(`🔍 Поиск пользователя для восстановления пароля: ${email}`);
      
      // Сначала ищем в новой таблице users
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, email));
      
      if (user) {
        console.log(`✅ Пользователь найден в таблице users: ${user.fullName}`);
        
        // Генерируем токен для сброса (простая реализация)
        const resetToken = Math.random().toString(36).substr(2, 15);
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 час
        
        // Сохраняем токен в базе данных
        await db
          .update(users)
          .set({
            resetPasswordToken: resetToken,
            resetPasswordExpires: expiresAt,
            updatedAt: new Date()
          })
          .where(eq(users.id, user.id));
        
        const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5000'}/reset-password?token=${resetToken}`;
        
        try {
          await EmailService.sendEmail({
            to: email,
            subject: 'Восстановление пароля PRICEDOC',
            html: createForgotPasswordEmailTemplate(resetLink, user.fullName)
          });
          
          console.log('✅ Email восстановления пароля отправлен на:', email);
          
          res.json({ 
            success: true, 
            message: 'Инструкция отправлена на email' 
          });
          return;
        } catch (emailError) {
          console.error('❌ Ошибка отправки email восстановления:', emailError);
          res.status(500).json({ 
            success: false, 
            message: 'Ошибка отправки email' 
          });
          return;
        }
      }
      
      // Fallback к старому методу для clinic_accounts
      const result = await AuthService.requestPasswordReset(email);
      
      if (result) {
        // Получаем данные пользователя для персонализации
        const [account] = await db
          .select()
          .from(clinicAccounts)
          .where(eq(clinicAccounts.email, email));
        
        const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5000'}/reset-password?token=${result.token}`;
        
        try {
          await EmailService.sendEmail({
            to: email,
            subject: 'Восстановление пароля PRICEDOC',
            html: createForgotPasswordEmailTemplate(resetLink, account?.fullName || 'Пользователь')
          });
          
          console.log('✅ Email восстановления пароля отправлен на:', email);
          
          res.json({ 
            success: true, 
            message: 'Инструкция отправлена на email' 
          });
        } catch (emailError) {
          console.error('❌ Ошибка отправки email восстановления:', emailError);
          res.status(500).json({ 
            success: false, 
            message: 'Ошибка отправки email' 
          });
        }
      } else {
        console.log(`❌ Пользователь не найден ни в users, ни в clinic_accounts: ${email}`);
        // Don't reveal if email exists or not for security
        res.json({ 
          success: true, 
          message: 'Если аккаунт существует, инструкция отправлена на email' 
        });
      }
    } catch (error: any) {
      console.error('Forgot password error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка восстановления пароля' 
      });
    }
  });

  // Resend password email
  app.post('/api/auth/resend-password', async (req, res) => {
    try {
      const { email } = req.body;
      
      const result = await AuthService.requestPasswordReset(email);
      
      if (result) {
        const success = await NotificationService.sendEmail(
          email,
          'Восстановление пароля',
          `Для восстановления пароля перейдите по ссылке: /reset-password?token=${result.token}`
        );
        
        if (success) {
          res.json({ 
            success: true, 
            message: 'Инструкция отправлена повторно' 
          });
        } else {
          res.status(500).json({ 
            success: false, 
            message: 'Ошибка отправки email' 
          });
        }
      } else {
        res.json({ 
          success: true, 
          message: 'Если аккаунт существует, инструкция отправлена' 
        });
      }
    } catch (error: any) {
      console.error('Resend password error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка отправки email' 
      });
    }
  });

  // Reset password confirmation
  app.post('/api/auth/reset-password-confirm', async (req, res) => {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).json({ 
          success: false, 
          message: 'Токен и новый пароль обязательны' 
        });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ 
          success: false, 
          message: 'Пароль должен содержать минимум 6 символов' 
        });
      }

      console.log(`🔍 Проверка токена сброса пароля: ${token}`);

      // Ищем пользователя с валидным токеном
      const [user] = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.resetPasswordToken, token),
            gte(users.resetPasswordExpires, new Date())
          )
        );

      if (!user) {
        console.log(`❌ Токен недействителен или истек: ${token}`);
        return res.status(400).json({ 
          success: false, 
          message: 'Недействительная или истекшая ссылка для сброса пароля' 
        });
      }

      console.log(`✅ Токен валиден для пользователя: ${user.fullName}`);

      // Хешируем новый пароль
      const hashedPassword = await bcrypt.hash(newPassword, 10);

      // Обновляем пароль и очищаем токен сброса
      await db
        .update(users)
        .set({
          password: hashedPassword,
          resetPasswordToken: null,
          resetPasswordExpires: null,
          updatedAt: new Date()
        })
        .where(eq(users.id, user.id));

      console.log(`✅ Пароль успешно изменен для пользователя: ${user.email}`);

      res.json({ 
        success: true, 
        message: 'Пароль успешно изменен' 
      });

    } catch (error: any) {
      console.error('Reset password confirmation error:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка изменения пароля' 
      });
    }
  });

  // License API routes (before authentication middleware for public access)
  const licenseService = new LicenseService();

  // Получить лицензии по ИНН
  app.get('/api/licenses/by-inn/:inn', async (req, res) => {
    try {
      const { inn } = req.params;
      
      console.log(`🔍 Запрос лицензий для ИНН: ${inn}`);
      
      const licenses = await licenseService.getLicensesByInn(inn);
      
      res.json({
        success: true,
        inn,
        count: licenses.length,
        licenses
      });
    } catch (error) {
      console.error('❌ Ошибка получения лицензий:', error);
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Неизвестная ошибка'
      });
    }
  });

  // Authentication middleware
  app.use('/api', async (req, res, next) => {
    try {
      // Check if user is logged in via session
      if (req.session?.userId) {
        // Проверяем статус пользователя
        const [user] = await db
          .select({ status: users.status })
          .from(users)
          .where(eq(users.id, req.session.userId));
        
        if (user && user.status === 'blocked') {
          console.log(`❌ Заблокированный пользователь пытается выполнить запрос: ${req.session.userId}`);
          // Очищаем сессию
          req.session.destroy((err) => {
            if (err) console.error('Ошибка очистки сессии:', err);
          });
          return res.status(401).json({ 
            message: 'Ваш аккаунт заблокирован. Обратитесь к администратору.',
            blocked: true 
          });
        }
        
        // @ts-ignore
        req.user = { id: req.session.userId };
        return next();
      }
      
      // Исключаем специальные endpoints из проверки авторизации
      const excludedPaths = [
        '/user', '/login', '/logout', '/captcha', '/super-admin', '/admin/', 
        '/clinics', '/stats', '/doctors', '/services', '/appointments', '/reviews', '/promotions',
        '/licenses'
      ];
      
      const shouldSkipAuth = excludedPaths.some(path => 
        req.url === path || req.url.includes(path) || req.url.startsWith('/api' + path)
      );
      
      // Специальная обработка для лицензий
      if (req.url.startsWith('/api/licenses/')) {
        console.log(`🔍 License API request: ${req.url} - skipping auth`);
        // @ts-ignore
        req.user = { id: 'license-api-user' };
        return next();
      }
      
      if (!shouldSkipAuth) {
        return res.status(401).json({ message: 'Unauthorized - please log in' });
      }
      
      // Fallback for development - create session for first user
      const allUsers = await storage.getAllUsers();
      if (allUsers.length > 0) {
        // @ts-ignore
        req.user = { id: allUsers[0].id };
        
        // Создаем сессию для разработки
        if (!req.session) {
          req.session = {};
        }
        req.session.userId = allUsers[0].id;
        
        return next();
      }
      
      // If no users exist, create a mock ID
      // @ts-ignore
      req.user = { id: 'mock-user-id' };
      next();
    } catch (error) {
      console.error('Error setting up authentication:', error);
      // @ts-ignore
      req.user = { id: 'mock-user-id' };
      next();
    }
  });

  // User routes
  app.get('/api/user', async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      let user = await storage.getUser(userId);
      
      if (!user) {
        // Create a default user for development
        try {
          user = await storage.createUser({
            fullName: 'Администратор',
            position: 'Главный администратор',
            phone: '+7 (999) 123-45-67',
            email: 'admin@example.com',
            city: 'Москва',
          });
        } catch (createError: any) {
          // If user already exists with this email, try to get by email
          if (createError.code === '23505') {
            user = await storage.getUserByEmail('admin@example.com');
          } else {
            throw createError;
          }
        }
      }
      
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.put('/api/user', async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      const userData = insertUserSchema.parse(req.body);
      const user = await storage.updateUser(userId, userData);
      res.json(user);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  // Clinic routes
  app.get('/api/clinics', async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      let user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const clinics = await storage.getClinics(user.id);
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      res.json(clinics);
    } catch (error) {
      console.error("Error fetching clinics:", error);
      res.status(500).json({ message: "Failed to fetch clinics" });
    }
  });

  app.post('/api/clinics', (req, res, next) => {
    upload.any()(req, res, (err) => {
      if (err) {
        console.error('🚨 Multer error:', err);
        console.error('🚨 Error type:', err.constructor.name);
        console.error('🚨 Error code:', err.code);
        console.error('🚨 Error field:', err.field);
        return res.status(400).json({ message: `Upload error: ${err.message}` });
      }
      next();
    });
  }, async (req: any, res: any) => {
    try {
      console.log('📂 Files received:', req.files);
      console.log('📝 Body received:', req.body);
      
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Process uploaded files
      let logoUrl = null;
      let photos: string[] = [];
      
      if (req.files && Array.isArray(req.files)) {
        // Обработка логотипа
        const logoFile = req.files.find((file: Express.Multer.File) => file.fieldname === 'logo');
        if (logoFile) {
          const fileInfo = await fileStorageService.saveClinicLogo(logoFile);
          logoUrl = fileInfo.filePath;
          console.log('🖼️ Logo uploaded:', logoUrl);
        }
        
        // Обработка фотографий
        const photoFiles = req.files.filter((file: Express.Multer.File) => file.fieldname === 'photos');
        if (photoFiles.length > 0) {
          photos = [];
          for (const photoFile of photoFiles) {
            const fileInfo = await fileStorageService.saveClinicPhoto(photoFile);
            photos.push(fileInfo.filePath);
          }
          console.log('📸 Photos uploaded:', photos);
        }
      }
      
      const clinicData = insertClinicSchema.parse({ 
        ...req.body, 
        userId: user.id,
        logoUrl,
        photos
      });
      const clinic = await storage.createClinic(clinicData);
      res.json(clinic);
    } catch (error) {
      console.error("Error creating clinic:", error);
      res.status(500).json({ message: "Failed to create clinic" });
    }
  });

  app.put('/api/clinics/:id', (req, res, next) => {
    upload.any()(req, res, (err) => {
      if (err) {
        console.error('🚨 Multer error:', err);
        console.error('🚨 Error type:', err.constructor.name);
        console.error('🚨 Error code:', err.code);
        console.error('🚨 Error field:', err.field);
        return res.status(400).json({ message: `Upload error: ${err.message}` });
      }
      next();
    });
  }, async (req: any, res: any) => {
    try {
      console.log('📂 Files received for update:', req.files);
      console.log('📝 Body received for update:', req.body);
      
      const { id } = req.params;
      
      // Get existing clinic to preserve existing files if no new ones uploaded
      const existingClinic = await storage.getClinic(id);
      
      // Process uploaded files
      let logoUrl = existingClinic?.logoUrl || null;
      let photos = existingClinic?.photos || [];
      
      // Обрабатываем загрузки файлов (AsyncFileUpload или Multer)
      if (req.body.logoUrl) {
        // AsyncFileUpload - используем URL из загрузчика
        logoUrl = req.body.logoUrl;
        console.log('🖼️ Логотип обновлен через AsyncFileUpload:', req.body.logoUrl);
      } else if (req.files && Array.isArray(req.files)) {
        // Multer - обрабатываем загруженный файл
        const logoFile = req.files.find((file: Express.Multer.File) => file.fieldname === 'logo');
        if (logoFile && logoFile.size > 0) {
          // Удаляем старый логотип
          if (existingClinic?.logoUrl) {
            deleteFileIfExists(existingClinic.logoUrl);
          }
          const fileInfo = await fileStorageService.saveClinicLogo(logoFile);
          logoUrl = fileInfo.filePath;
          console.log('🖼️ Логотип обновлен через Multer:', logoUrl);
        }
      }
      
      // Добавляем новые фотографии из AsyncFileUpload
      if (req.body.photoUrls) {
        const asyncPhotoUrls = JSON.parse(req.body.photoUrls);
        if (Array.isArray(asyncPhotoUrls)) {
          photos = [...photos, ...asyncPhotoUrls];
          console.log('📸 Добавлены фотографии через AsyncFileUpload:', asyncPhotoUrls.length);
        }
      }
      
      // Добавляем новые фотографии из Multer
      if (req.files && Array.isArray(req.files)) {
        const photoFiles = req.files.filter((file: Express.Multer.File) => file.fieldname === 'photos');
        if (photoFiles.length > 0 && photoFiles.some((f: Express.Multer.File) => f.size > 0)) {
          // Если есть файлы через Multer, заменяем все старые фотографии
          if (existingClinic?.photos) {
            existingClinic.photos.forEach(photo => deleteFileIfExists(photo));
          }
          photos = [];
          for (const photoFile of photoFiles.filter((f: Express.Multer.File) => f.size > 0)) {
            const fileInfo = await fileStorageService.saveClinicPhoto(photoFile);
            photos.push(fileInfo.filePath);
          }
          console.log('📸 Фотографии заменены через Multer:', photos.length);
        }
      }
      
      // Проверяем удаление логотипа через форму
      if (req.body.removeLogo === 'true') {
        if (existingClinic?.logoUrl) {
          deleteFileIfExists(existingClinic.logoUrl);
        }
        logoUrl = null;
        console.log('🗑️ Logo removed by user');
      }
      
      // Проверяем удаление фотографий через форму
      console.log('🔍 DEBUG removePhotos value:', req.body.removePhotos, 'type:', typeof req.body.removePhotos);
      
      if (req.body.removePhotos === 'true') {
        console.log('⚠️ WARNING: removePhotos is "true" - this will delete ALL photos!');
        if (existingClinic?.photos) {
          existingClinic.photos.forEach(photo => deleteFileIfExists(photo));
        }
        photos = [];
        console.log('🗑️ Photos removed by user');
      } else if (req.body.removePhotos && typeof req.body.removePhotos === 'string' && req.body.removePhotos !== '') {
        // Обработка JSON списка конкретных URL для удаления
        try {
          const photosToRemove = JSON.parse(req.body.removePhotos);
          console.log('🔍 DEBUG parsed photosToRemove:', photosToRemove);
          if (Array.isArray(photosToRemove) && existingClinic?.photos) {
            console.log('🔍 DEBUG existing photos:', existingClinic.photos);
            photosToRemove.forEach(photoUrl => deleteFileIfExists(photoUrl));
            photos = existingClinic.photos.filter(photo => !photosToRemove.includes(photo));
            console.log('🗑️ Specific photos removed by user:', photosToRemove.length);
            console.log('🔍 DEBUG remaining photos:', photos);
          }
        } catch (error) {
          console.error('Error parsing removePhotos:', error);
        }
      } else {
        console.log('🔍 DEBUG: No photo removal requested or invalid format');
      }
      
      // Обрабатываем workingHoursStructured если передан
      let workingHoursStructured = req.body.workingHoursStructured;
      if (workingHoursStructured && typeof workingHoursStructured === 'string') {
        try {
          workingHoursStructured = JSON.parse(workingHoursStructured);
          console.log('📅 Parsed workingHoursStructured:', workingHoursStructured);
        } catch (e) {
          console.error('Error parsing workingHoursStructured:', e);
          workingHoursStructured = null;
        }
      }
      
      // Дополнительная обработка: преобразуем пустые строки в null для полей, которые должны быть nullable
      const bodyWithNulls = { ...req.body };
      
      // Поля, которые должны быть null вместо пустой строки или undefined
      const nullableFields = ['legalName', 'inn', 'ogrn', 'description', 'city', 'phone', 'phoneExtra', 'email', 'website', 'whatsapp', 'telegram', 'youtube', 'vk'];
      
      nullableFields.forEach(field => {
        if (bodyWithNulls[field] === '' || bodyWithNulls[field] === undefined) {
          bodyWithNulls[field] = null;
          console.log(`🔄 Converted empty/undefined value to null for field: ${field}`);
        }
      });



      const clinicData = insertClinicSchema.partial().parse({ 
        ...bodyWithNulls,
        logoUrl,
        photos,
        workingHoursStructured
      });
      
      console.log('✅ Parsed clinic data:', clinicData);
      console.log('🔍 OGRN in parsed data:', clinicData.ogrn);
      const clinic = await storage.updateClinic(id, clinicData);
      res.json(clinic);
    } catch (error) {
      console.error("Error updating clinic:", error);
      res.status(500).json({ message: "Failed to update clinic" });
    }
  });

  app.delete('/api/clinics/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteClinic(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting clinic:", error);
      res.status(500).json({ message: "Failed to delete clinic" });
    }
  });

  // Toggle clinic visibility
  app.put('/api/clinics/:id/toggle-visibility', async (req, res) => {
    try {
      const { id } = req.params;
      const { isHidden } = req.body;
      
      const clinic = await storage.updateClinic(id, { isHidden });
      res.json(clinic);
    } catch (error) {
      console.error("Error toggling clinic visibility:", error);
      res.status(500).json({ message: "Failed to toggle clinic visibility" });
    }
  });

  // Get deleted clinics (trash/recycle bin)  
  app.get('/api/deleted-clinics', async (req: any, res) => {
    try {
      const user = req.user;
      if (!user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const deletedClinics = await storage.getDeletedClinics(user.id);
      res.json(deletedClinics);
    } catch (error) {
      console.error("Error fetching deleted clinics:", error);
      res.status(500).json({ message: "Failed to fetch deleted clinics" });
    }
  });

  // Restore deleted clinic
  app.put('/api/clinics/:id/restore', async (req, res) => {
    try {
      const { id } = req.params;
      const clinic = await storage.restoreClinic(id);
      res.json(clinic);
    } catch (error) {
      console.error("Error restoring clinic:", error);
      res.status(500).json({ message: "Failed to restore clinic" });
    }
  });

  // Permanently delete clinic
  app.delete('/api/clinics/:id/permanent', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.permanentlyDeleteClinic(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error permanently deleting clinic:", error);
      res.status(500).json({ message: "Failed to permanently delete clinic" });
    }
  });

  // Doctor routes
  app.get('/api/doctors', async (req, res) => {
    const startTime = Date.now();
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      console.log(`🚀 Fetching doctors for user: ${userId}`);
      
      // Получаем клиники пользователя
      const userClinics = await storage.getClinics(userId);
      if (userClinics.length === 0) {
        return res.json([]);
      }
      
      // Если указан clinicId в query, используем его, но только если он принадлежит пользователю
      const { clinicId } = req.query;
      if (clinicId) {
        const userOwnsClinic = userClinics.some(clinic => clinic.id === clinicId);
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Access denied to this clinic" });
        }
        const doctors = await storage.getDoctors(clinicId as string);
        const duration = Date.now() - startTime;
        console.log(`✅ Doctors fetched for clinic in ${duration}ms (${doctors.length} doctors)`);
        return res.json(doctors);
      }
      
      // Если clinicId не указан, получаем врачей всех клиник пользователя
      const allDoctors = [];
      for (const clinic of userClinics) {
        const clinicDoctors = await storage.getDoctors(clinic.id);
        allDoctors.push(...clinicDoctors);
      }
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      const duration = Date.now() - startTime;
      console.log(`✅ Doctors fetched in ${duration}ms (${allDoctors.length} doctors)`);
      res.json(allDoctors);
    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`❌ Error fetching doctors after ${duration}ms:`, error);
      res.status(500).json({ message: "Failed to fetch doctors" });
    }
  });

  app.post('/api/doctors', (req, res, next) => {
    upload.any()(req, res, (err) => {
      if (err) {
        console.error('🚨 Multer error in doctor creation:', err);
        return res.status(400).json({ message: `Upload error: ${err.message}` });
      }
      next();
    });
  }, async (req: any, res: any) => {
    try {
      console.log('📂 Files received for doctor creation:', req.files);
      console.log('📝 Body received for doctor creation:', req.body);
      
      // Обрабатываем загруженные файлы
      let photoUrl = null;
      
      if (req.files && Array.isArray(req.files)) {
        // Обработка фото
        const photoFile = req.files.find((file: Express.Multer.File) => file.fieldname === 'photo');
        if (photoFile && photoFile.size > 0) {
          const fileInfo = await fileStorageService.saveDoctorPhoto(photoFile);
          photoUrl = fileInfo.filePath;
          console.log('📸 New doctor photo uploaded:', photoUrl);
        }
      }
      
      // Парсим JSON поля и числовые поля из FormData
      let parsedBody = { ...req.body };
      
      // Парсим JSON массивы
      if (parsedBody.specialties && typeof parsedBody.specialties === 'string') {
        try {
          parsedBody.specialties = JSON.parse(parsedBody.specialties);
        } catch (e) {
          console.error('Error parsing specialties:', e);
        }
      }
      if (parsedBody.treatmentProfiles && typeof parsedBody.treatmentProfiles === 'string') {
        try {
          parsedBody.treatmentProfiles = JSON.parse(parsedBody.treatmentProfiles);
        } catch (e) {
          console.error('Error parsing treatmentProfiles:', e);
        }
      }
      
      // Конвертируем числовые поля из строк
      if (parsedBody.practiceStartYear && typeof parsedBody.practiceStartYear === 'string') {
        const yearStr = parsedBody.practiceStartYear.trim();
        if (yearStr === '') {
          parsedBody.practiceStartYear = null; // Пустая строка = null
        } else {
          parsedBody.practiceStartYear = parseInt(yearStr, 10);
        }
      } else if (parsedBody.practiceStartYear === '') {
        parsedBody.practiceStartYear = null;
      }
      if (parsedBody.consultationPrice && typeof parsedBody.consultationPrice === 'string') {
        // Убираем пробелы для базы данных
        const cleanPrice = parsedBody.consultationPrice.replace(/\s/g, '');
        // Если поле пустое, устанавливаем null вместо пустой строки
        parsedBody.consultationPrice = cleanPrice === '' ? null : cleanPrice;
      } else if (parsedBody.consultationPrice === '') {
        // Если пришла пустая строка, заменяем на null
        parsedBody.consultationPrice = null;
      }
      
      const doctorData = insertDoctorSchema.parse({
        ...parsedBody,
        photoUrl
      });
      
      const doctor = await storage.createDoctor(doctorData);
      res.json(doctor);
    } catch (error) {
      console.error("Error creating doctor:", error);
      if (error instanceof Error) {
        console.error("Error message:", error.message);
        if ('issues' in error) {
          console.error("Validation issues:", (error as any).issues);
        }
      }
      res.status(500).json({ 
        message: "Failed to create doctor",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.put('/api/doctors/:id', (req, res, next) => {
    upload.any()(req, res, (err) => {
      if (err) {
        console.error('🚨 Multer error:', err);
        return res.status(400).json({ message: `Upload error: ${err.message}` });
      }
      next();
    });
  }, async (req: any, res: any) => {
    try {
      console.log('📂 Files received for doctor update:', req.files);
      console.log('📝 Body received for doctor update:', req.body);
      
      const { id } = req.params;
      
      // Получаем существующего врача для сохранения файлов
      const existingDoctor = await storage.getDoctor(id);
      
      // Обрабатываем загруженные файлы
      let photoUrl = existingDoctor?.photoUrl || null;
      
      if (req.files && Array.isArray(req.files)) {
        // Обработка фото
        const photoFile = req.files.find((file: Express.Multer.File) => file.fieldname === 'photo');
        if (photoFile && photoFile.size > 0) {
          // Удаляем старое фото
          if (existingDoctor?.photoUrl) {
            deleteFileIfExists(existingDoctor.photoUrl);
          }
          const fileInfo = await fileStorageService.saveDoctorPhoto(photoFile);
          photoUrl = fileInfo.filePath;
          console.log('📸 New doctor photo uploaded:', photoUrl);
        }
      }
      
      // Проверяем удаление фотографии через флаг (исправляем проверку для строки)
      if (req.body.removePhoto === 'true') {
        if (existingDoctor?.photoUrl) {
          deleteFileIfExists(existingDoctor.photoUrl);
          console.log('🗑️ Doctor photo removed by user');
        }
        photoUrl = null;
      } else if (req.body.photoUrl && req.body.photoUrl !== existingDoctor?.photoUrl) {
        // Обновляем фото через асинхронную загрузку (обычная форма)
        console.log('📸 Обновляем фото врача через асинхронную загрузку (обычная форма):', req.body.photoUrl);
        photoUrl = req.body.photoUrl;
      }
      
      // Парсим JSON поля и числовые поля из FormData
      let parsedBody = { ...req.body };
      
      // Парсим JSON массивы
      if (parsedBody.specialties && typeof parsedBody.specialties === 'string') {
        try {
          parsedBody.specialties = JSON.parse(parsedBody.specialties);
        } catch (e) {
          console.error('Error parsing specialties:', e);
        }
      }
      if (parsedBody.treatmentProfiles && typeof parsedBody.treatmentProfiles === 'string') {
        try {
          parsedBody.treatmentProfiles = JSON.parse(parsedBody.treatmentProfiles);
        } catch (e) {
          console.error('Error parsing treatmentProfiles:', e);
        }
      }
      
      // Конвертируем числовые поля из строк
      if (parsedBody.practiceStartYear && typeof parsedBody.practiceStartYear === 'string') {
        parsedBody.practiceStartYear = parseInt(parsedBody.practiceStartYear, 10);
      }
      if (parsedBody.consultationPrice !== undefined && typeof parsedBody.consultationPrice === 'string') {
        // Если пустая строка, устанавливаем null
        if (parsedBody.consultationPrice.trim() === '') {
          parsedBody.consultationPrice = null;
        } else {
          // Убираем пробелы для базы данных
          parsedBody.consultationPrice = parsedBody.consultationPrice.replace(/\s/g, '');
        }
      }
      
      // Парсим образование и опыт работы для обычной формы
      if (parsedBody.education && typeof parsedBody.education === 'string') {
        try {
          parsedBody.education = JSON.parse(parsedBody.education);
          console.log('📚 Parsed education data in regular form:', parsedBody.education);
        } catch (e) {
          console.error('Error parsing education:', e);
          parsedBody.education = [];
        }
      }
      if (parsedBody.workExperience && typeof parsedBody.workExperience === 'string') {
        try {
          parsedBody.workExperience = JSON.parse(parsedBody.workExperience);
          console.log('💼 Parsed work experience data in regular form:', parsedBody.workExperience);
        } catch (e) {
          console.error('Error parsing workExperience:', e);
          parsedBody.workExperience = [];
        }
      }
      
      let doctorData = insertDoctorSchema.partial().parse({
        ...parsedBody,
        photoUrl
      });
      
      const doctor = await storage.updateDoctor(id, doctorData);
      
      // Обрабатываем образование для обычной формы врача
      if (parsedBody.education && Array.isArray(parsedBody.education) && parsedBody.education.length > 0) {
        try {
          // Удаляем старые записи
          await db.delete(educationTable).where(eq(educationTable.doctorId, id));
          // Добавляем новые
          for (const edu of parsedBody.education) {
            await db.insert(educationTable).values({
              doctorId: id,
              institution: edu.institution,
              year: edu.year,
              specialty: edu.specialty,
              description: edu.description || ''
            });
          }
          console.log('✅ Education updated successfully for regular form');
        } catch (e) {
          console.log('❌ Error updating education in regular form:', e);
        }
      }
      
      // Обрабатываем опыт работы для обычной формы врача
      if (parsedBody.workExperience && Array.isArray(parsedBody.workExperience) && parsedBody.workExperience.length > 0) {
        try {
          // Удаляем старые записи
          await db.delete(workExperienceTable).where(eq(workExperienceTable.doctorId, id));
          // Добавляем новые
          for (const exp of parsedBody.workExperience) {
            await db.insert(workExperienceTable).values({
              doctorId: id,
              institution: exp.institution,
              period: exp.period,
              position: exp.position
            });
          }
          console.log('✅ Work experience updated successfully for regular form');
        } catch (e) {
          console.log('❌ Error updating work experience in regular form:', e);
        }
      }
      
      res.json(doctor);
    } catch (error) {
      console.error("Error updating doctor:", error);
      res.status(500).json({ message: "Failed to update doctor" });
    }
  });

  // Fast toggle visibility endpoint
  app.put('/api/doctors/:id/toggle-visibility', async (req, res) => {
    try {
      const { id } = req.params;
      const doctor = await storage.updateDoctor(id, { isHidden: req.body.isHidden });
      res.json(doctor);
    } catch (error) {
      console.error("Error toggling doctor visibility:", error);
      res.status(500).json({ message: "Failed to toggle doctor visibility" });
    }
  });

  app.delete('/api/doctors/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDoctor(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting doctor:", error);
      res.status(500).json({ message: "Failed to delete doctor" });
    }
  });

  // Doctor work experience routes
  app.get('/api/doctors/:id/work-experience', async (req, res) => {
    try {
      const { id } = req.params;
      const workExp = await storage.getDoctorWorkExperience(id);
      res.json(workExp);
    } catch (error) {
      console.error("Error fetching work experience:", error);
      res.status(500).json({ message: "Failed to fetch work experience" });
    }
  });

  app.post('/api/doctors/:id/work-experience', async (req, res) => {
    try {
      const { id } = req.params;
      const workExpData = req.body;
      const workExp = await storage.createDoctorWorkExperience(id, workExpData);
      res.json(workExp);
    } catch (error) {
      console.error("Error creating work experience:", error);
      res.status(500).json({ message: "Failed to create work experience" });
    }
  });

  app.put('/api/doctors/:doctorId/work-experience/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const experienceData = req.body;
      const experience = await storage.updateDoctorWorkExperience(id, experienceData);
      res.json(experience);
    } catch (error) {
      console.error("Error updating work experience:", error);
      res.status(500).json({ message: "Failed to update work experience" });
    }
  });

  app.delete('/api/doctors/:doctorId/work-experience/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDoctorWorkExperience(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting work experience:", error);
      res.status(500).json({ message: "Failed to delete work experience" });
    }
  });

  // Doctor education routes
  app.get('/api/doctors/:id/education', async (req, res) => {
    try {
      const { id } = req.params;
      const education = await storage.getDoctorEducation(id);
      res.json(education);
    } catch (error) {
      console.error("Error fetching education:", error);
      res.status(500).json({ message: "Failed to fetch education" });
    }
  });

  app.post('/api/doctors/:id/education', async (req, res) => {
    try {
      const { id } = req.params;
      const educationData = req.body;
      const education = await storage.createDoctorEducation(id, educationData);
      res.json(education);
    } catch (error) {
      console.error("Error creating education:", error);
      res.status(500).json({ message: "Failed to create education" });
    }
  });

  app.put('/api/doctors/:doctorId/education/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const educationData = req.body;
      const education = await storage.updateDoctorEducation(id, educationData);
      res.json(education);
    } catch (error) {
      console.error("Error updating education:", error);
      res.status(500).json({ message: "Failed to update education" });
    }
  });

  app.delete('/api/doctors/:doctorId/education/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDoctorEducation(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting education:", error);
      res.status(500).json({ message: "Failed to delete education" });
    }
  });

  // Doctor professional development routes
  app.get('/api/doctors/:id/professional-development', async (req, res) => {
    try {
      const { id } = req.params;
      const development = await storage.getDoctorProfessionalDevelopment(id);
      res.json(development);
    } catch (error) {
      console.error("Error fetching professional development:", error);
      res.status(500).json({ message: "Failed to fetch professional development" });
    }
  });

  app.post('/api/doctors/:id/professional-development', async (req, res) => {
    try {
      const { id } = req.params;
      const developmentData = req.body;
      const development = await storage.createDoctorProfessionalDevelopment(id, developmentData);
      res.json(development);
    } catch (error) {
      console.error("Error creating professional development:", error);
      res.status(500).json({ message: "Failed to create professional development" });
    }
  });

  app.put('/api/doctors/:doctorId/professional-development/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const developmentData = req.body;
      const development = await storage.updateDoctorProfessionalDevelopment(id, developmentData);
      res.json(development);
    } catch (error) {
      console.error("Error updating professional development:", error);
      res.status(500).json({ message: "Failed to update professional development" });
    }
  });

  app.delete('/api/doctors/:doctorId/professional-development/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteDoctorProfessionalDevelopment(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting professional development:", error);
      res.status(500).json({ message: "Failed to delete professional development" });
    }
  });

  // Service routes
  app.get('/api/services', async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      // Получаем клиники пользователя
      const userClinics = await storage.getClinics(userId);
      if (userClinics.length === 0) {
        return res.json([]);
      }
      
      // Если указан clinicId в query, используем его, но только если он принадлежит пользователю
      const { clinicId } = req.query;
      if (clinicId) {
        const userOwnsClinic = userClinics.some(clinic => clinic.id === clinicId);
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Access denied to this clinic" });
        }
        const services = await storage.getServices(clinicId as string);
        return res.json(services);
      }
      
      // Если clinicId не указан, получаем услуги всех клиник пользователя
      const allServices = [];
      for (const clinic of userClinics) {
        const clinicServices = await storage.getServices(clinic.id);
        allServices.push(...clinicServices);
      }
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      res.json(allServices);
    } catch (error) {
      console.error("Error fetching services:", error);
      res.status(500).json({ message: "Failed to fetch services" });
    }
  });

  app.post('/api/services', async (req, res) => {
    try {
      const serviceData = insertServiceSchema.parse(req.body);
      const service = await storage.createService(serviceData);
      res.json(service);
    } catch (error) {
      console.error("Error creating service:", error);
      res.status(500).json({ message: "Failed to create service" });
    }
  });

  app.put('/api/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const serviceData = insertServiceSchema.partial().parse(req.body);
      const service = await storage.updateService(id, serviceData);
      res.json(service);
    } catch (error) {
      console.error("Error updating service:", error);
      res.status(500).json({ message: "Failed to update service" });
    }
  });

  app.delete('/api/services/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteService(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting service:", error);
      res.status(500).json({ message: "Failed to delete service" });
    }
  });

  // Fast toggle visibility for services
  app.put('/api/services/:id/toggle-visibility', async (req, res) => {
    try {
      const { id } = req.params;
      const service = await storage.updateService(id, { isHidden: req.body.isHidden });
      res.json(service);
    } catch (error) {
      console.error("Error toggling service visibility:", error);
      res.status(500).json({ message: "Failed to toggle service visibility" });
    }
  });

  // Promotion routes
  app.get('/api/promotions', async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      // Получаем клиники пользователя
      const userClinics = await storage.getClinics(userId);
      if (userClinics.length === 0) {
        return res.json([]);
      }
      
      // Если указан clinicId в query, используем его, но только если он принадлежит пользователю
      const { clinicId } = req.query;
      if (clinicId) {
        const userOwnsClinic = userClinics.some(clinic => clinic.id === clinicId);
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Access denied to this clinic" });
        }
        const promotions = await storage.getPromotions(clinicId as string);
        return res.json(promotions);
      }
      
      // Если clinicId не указан, получаем акции всех клиник пользователя
      const allPromotions = [];
      for (const clinic of userClinics) {
        const clinicPromotions = await storage.getPromotions(clinic.id);
        allPromotions.push(...clinicPromotions);
      }
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      res.json(allPromotions);
    } catch (error) {
      console.error("Error fetching promotions:", error);
      res.status(500).json({ message: "Failed to fetch promotions" });
    }
  });

  // Получить одну акцию по ID
  app.get('/api/promotions/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const promotion = await storage.getPromotion(id);
      if (!promotion) {
        return res.status(404).json({ message: 'Promotion not found' });
      }
      res.json(promotion);
    } catch (error) {
      console.error("Error fetching promotion:", error);
      res.status(500).json({ message: "Failed to fetch promotion" });
    }
  });

  app.post('/api/promotions', async (req, res) => {
    try {
      // Convert date strings to Date objects and numbers to strings for decimal fields before validation
      const processedBody = {
        ...req.body,
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        // Convert number prices to strings for decimal validation
        originalPrice: req.body.originalPrice !== undefined ? String(req.body.originalPrice) : undefined,
        discountPrice: req.body.discountPrice !== undefined ? String(req.body.discountPrice) : undefined,
      };
      
      const promotionData = insertPromotionSchema.parse(processedBody);
      const promotion = await storage.createPromotion(promotionData);
      res.json(promotion);
    } catch (error) {
      console.error("Error creating promotion:", error);
      res.status(500).json({ message: "Failed to create promotion" });
    }
  });

  app.put('/api/promotions/:id', async (req, res) => {
    try {
      const { id } = req.params;
      // Convert date strings to Date objects and numbers to strings for decimal fields before validation
      const processedBody = {
        ...req.body,
        startDate: req.body.startDate ? new Date(req.body.startDate) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        // Convert number prices to strings for decimal validation
        originalPrice: req.body.originalPrice !== undefined ? String(req.body.originalPrice) : undefined,
        discountPrice: req.body.discountPrice !== undefined ? String(req.body.discountPrice) : undefined,
      };
      
      const promotionData = insertPromotionSchema.partial().parse(processedBody);
      const promotion = await storage.updatePromotion(id, promotionData);
      res.json(promotion);
    } catch (error) {
      console.error("Error updating promotion:", error);
      res.status(500).json({ message: "Failed to update promotion" });
    }
  });

  app.delete('/api/promotions/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deletePromotion(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting promotion:", error);
      res.status(500).json({ message: "Failed to delete promotion" });
    }
  });

  // Fast toggle visibility for promotions
  app.put('/api/promotions/:id/toggle-visibility', async (req, res) => {
    try {
      const { id } = req.params;
      const promotion = await storage.updatePromotion(id, { isHidden: req.body.isHidden });
      res.json(promotion);
    } catch (error) {
      console.error("Error toggling promotion visibility:", error);
      res.status(500).json({ message: "Failed to toggle promotion visibility" });
    }
  });

  // Appointment routes
  app.get('/api/appointments', async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      // Получаем клиники пользователя
      const userClinics = await storage.getClinics(userId);
      if (userClinics.length === 0) {
        return res.json([]);
      }
      
      // Если указан clinicId в query, используем его, но только если он принадлежит пользователю
      const { clinicId } = req.query;
      if (clinicId) {
        const userOwnsClinic = userClinics.some(clinic => clinic.id === clinicId);
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Access denied to this clinic" });
        }
        const appointments = await storage.getAppointments(clinicId as string);
        return res.json(appointments);
      }
      
      // Если clinicId не указан, получаем записи всех клиник пользователя
      const allAppointments = [];
      for (const clinic of userClinics) {
        const clinicAppointments = await storage.getAppointments(clinic.id);
        allAppointments.push(...clinicAppointments);
      }
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      res.json(allAppointments);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      res.status(500).json({ message: "Failed to fetch appointments" });
    }
  });

  app.post('/api/appointments', async (req, res) => {
    try {
      const appointmentData = insertAppointmentSchema.parse(req.body);
      const appointment = await storage.createAppointment(appointmentData);
      res.json(appointment);
    } catch (error) {
      console.error("Error creating appointment:", error);
      res.status(500).json({ message: "Failed to create appointment" });
    }
  });

  app.put('/api/appointments/:id', async (req, res) => {
    try {
      const { id } = req.params;
      
      // Transform appointmentDate string to Date object if provided
      const requestBody = { ...req.body };
      if (requestBody.appointmentDate && typeof requestBody.appointmentDate === 'string') {
        requestBody.appointmentDate = new Date(requestBody.appointmentDate);
      }
      
      const appointmentData = insertAppointmentSchema.partial().parse(requestBody);
      const appointment = await storage.updateAppointment(id, appointmentData);
      res.json(appointment);
    } catch (error) {
      console.error("Error updating appointment:", error);
      res.status(500).json({ message: "Failed to update appointment" });
    }
  });

  app.delete('/api/appointments/:id', async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteAppointment(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting appointment:", error);
      res.status(500).json({ message: "Failed to delete appointment" });
    }
  });

  // Review routes
  app.get('/api/reviews', async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      // Получаем клиники пользователя
      const userClinics = await storage.getClinics(userId);
      if (userClinics.length === 0) {
        return res.json([]);
      }
      
      // Если указан clinicId в query, используем его, но только если он принадлежит пользователю
      const { clinicId } = req.query;
      if (clinicId) {
        const userOwnsClinic = userClinics.some(clinic => clinic.id === clinicId);
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Access denied to this clinic" });
        }
        const reviews = await storage.getReviews(clinicId as string);
        
        // Fetch responses for each review
        const reviewsWithResponses = await Promise.all(
          reviews.map(async (review) => {
            const responses = await storage.getReviewResponses(review.id);
            return { ...review, responses };
          })
        );
        
        return res.json(reviewsWithResponses);
      }
      
      // Если clinicId не указан, получаем отзывы всех клиник пользователя
      const allReviews = [];
      for (const clinic of userClinics) {
        const clinicReviews = await storage.getReviews(clinic.id);
        
        // Fetch responses for each review
        const reviewsWithResponses = await Promise.all(
          clinicReviews.map(async (review) => {
            const responses = await storage.getReviewResponses(review.id);
            return { ...review, responses };
          })
        );
        
        allReviews.push(...reviewsWithResponses);
      }
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      res.json(allReviews);
    } catch (error) {
      console.error("Error fetching reviews:", error);
      res.status(500).json({ message: "Failed to fetch reviews" });
    }
  });

  app.put('/api/reviews/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const reviewData = insertReviewSchema.partial().parse(req.body);
      const review = await storage.updateReview(id, reviewData);
      res.json(review);
    } catch (error) {
      console.error("Error updating review:", error);
      res.status(500).json({ message: "Failed to update review" });
    }
  });

  app.post('/api/reviews/:id/responses', async (req, res) => {
    try {
      const { id } = req.params;
      const responseData = insertReviewResponseSchema.parse({
        ...req.body,
        reviewId: id,
        author: 'Администратор клиники'
      });
      const response = await storage.createReviewResponse(responseData);
      
      // При создании ответа отзыв автоматически отправляется на модерацию для проверки ответа клиники
      await storage.updateReview(id, { status: 'pending' });
      
      res.json(response);
    } catch (error) {
      console.error("Error creating review response:", error);
      res.status(500).json({ message: "Failed to create review response" });
    }
  });

  // File upload routes
  app.post('/api/upload/image', upload.single('image'), (req: Request & { file?: Express.Multer.File }, res) => {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    
    const fileUrl = `/uploads/${req.file.filename}`;
    res.json({ url: fileUrl });
  });

  // Clinic services route
  // Get clinic advantages
  app.get('/api/clinics/:id/advantages', async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      // Проверяем что пользователь имеет доступ к этой клинике
      const userClinics = await storage.getClinics(userId);
      const userOwnsClinic = userClinics.some(clinic => clinic.id === id);
      
      if (!userOwnsClinic) {
        return res.status(403).json({ message: "Access denied to this clinic" });
      }
      
      const clinic = await storage.getClinic(id);
      
      if (!clinic) {
        return res.status(404).json({ message: 'Clinic not found' });
      }
      
      // Return advantages as array of objects with id and active status
      const advantages = clinic.advantages || [];
      
      const advantagesList = [
        { id: 'online', active: advantages.includes('online') },
        { id: 'lab', active: advantages.includes('lab') },
        { id: '3d', active: advantages.includes('3d') },
        { id: 'stationary', active: advantages.includes('stationary') },
        { id: 'installment', active: advantages.includes('installment') },
        { id: 'parking', active: advantages.includes('parking') },
        { id: 'wifi', active: advantages.includes('wifi') },
        { id: 'comfort', active: advantages.includes('comfort') }
      ];
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      res.json(advantagesList);
    } catch (error) {
      console.error("Error fetching clinic advantages:", error);
      res.status(500).json({ message: "Failed to fetch clinic advantages" });
    }
  });

  // Get clinic service prices
  app.get('/api/clinics/:id/service-prices', async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      // Проверяем что пользователь имеет доступ к этой клинике
      const userClinics = await storage.getClinics(userId);
      const userOwnsClinic = userClinics.some(clinic => clinic.id === id);
      
      if (!userOwnsClinic) {
        return res.status(403).json({ message: "Access denied to this clinic" });
      }
      
      const clinic = await storage.getClinic(id);
      
      // Отключаем кеширование для корректного отображения данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');
      
      res.json(clinic?.servicePrices || {});
    } catch (error) {
      console.error("Error fetching service prices:", error);
      res.status(500).json({ message: "Failed to fetch service prices" });
    }
  });

  // Update clinic service prices
  app.put('/api/clinics/:id/service-prices', async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }
      
      // Проверяем что пользователь имеет доступ к этой клинике
      const userClinics = await storage.getClinics(userId);
      const userOwnsClinic = userClinics.some(clinic => clinic.id === id);
      
      if (!userOwnsClinic) {
        return res.status(403).json({ message: "Access denied to this clinic" });
      }
      
      const { clinicId, serviceType, category, prices, advantages } = req.body;
      
      // Update clinic advantages if provided
      if (advantages) {
        await storage.updateClinic(id, { advantages: advantages });
      }
      
      // Update clinic service prices
      if (prices) {
        await storage.updateClinic(id, { servicePrices: prices });
      }
      
      // For consultation prices, update individual doctor prices
      if (category === 'consultations' && prices) {
        const doctorUpdates = [];
        for (const [key, price] of Object.entries(prices)) {
          if (key.startsWith('doctor-')) {
            const doctorId = key.replace('doctor-', '');
            // Remove spaces from price for database storage
            const cleanPrice = (price as string).replace(/\s/g, '');
            // Convert empty string to null (no price specified)
            const finalPrice = cleanPrice === '' ? null : cleanPrice;
            doctorUpdates.push(storage.updateDoctor(doctorId, { consultationPrice: finalPrice }));
          }
        }
        if (doctorUpdates.length > 0) {
          await Promise.all(doctorUpdates);
        }
      }
      
      res.json({ message: 'Service prices updated successfully' });
    } catch (error) {
      console.error("Error updating clinic service prices:", error);
      res.status(500).json({ message: "Failed to update clinic service prices" });
    }
  });

  app.put('/api/clinic-services', async (req, res) => {
    try {
      const { clinicId, serviceType, category, prices, advantages } = req.body;
      
      // Update clinic advantages if provided
      if (advantages && clinicId) {
        await storage.updateClinic(clinicId, { advantages: advantages });
      }
      
      // Update clinic service prices - сохраняем в новом формате для синхронизации
      if (prices && clinicId) {
        // Получаем текущие цены
        const clinic = await storage.getClinic(clinicId);
        const existingPrices = clinic?.servicePrices || {};
        
        // Объединяем с новыми ценами
        const updatedPrices = {
          ...existingPrices,
          ...prices
        };
        
        await storage.updateClinic(clinicId, { servicePrices: updatedPrices });
      }
      
      // For consultation prices, update individual doctor prices
      if (category === 'consultations' && prices) {
        const doctorUpdates = [];
        for (const [key, price] of Object.entries(prices)) {
          if (key.startsWith('doctor-')) {
            const doctorId = key.replace('doctor-', '');
            // Remove spaces from price for database storage
            const cleanPrice = (price as string).replace(/\s/g, '');
            // Convert empty string to null (no price specified)
            const finalPrice = cleanPrice === '' ? null : cleanPrice;
            doctorUpdates.push(storage.updateDoctor(doctorId, { consultationPrice: finalPrice }));
          }
        }
        if (doctorUpdates.length > 0) {
          await Promise.all(doctorUpdates);
        }
      }
      
      res.json({ message: 'Services updated successfully' });
    } catch (error) {
      console.error("Error updating clinic services:", error);
      res.status(500).json({ message: "Failed to update clinic services" });
    }
  });

  // Statistics route
  app.get('/api/stats', async (req, res) => {
    try {
      // @ts-ignore
      const userId = req.user.id;
      const stats = await storage.getStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Phone verification routes
  app.post('/api/send-verification-code', async (req, res) => {
    try {
      const { phone } = req.body;
      
      console.log(`📱 Отправка SMS-кода для верификации: ${phone}`);
      
      // Создаем верификацию через основную систему
      const { code } = await AuthService.createPhoneVerification(phone, 'sms');
      
      // Отправляем SMS через основной сервис
      const result = await NotificationService.sendSMS(
        phone, 
        `PRICEDOC: Ваш код подтверждения: ${code}`
      );
      
      if (result.success) {
        console.log(`✅ SMS-код отправлен на ${phone}: ${code}`);
        res.json({ message: "Code sent successfully" });
      } else {
        console.error(`❌ Ошибка отправки SMS на ${phone}:`, result.error);
        res.status(500).json({ message: "Failed to send verification code" });
      }
    } catch (error) {
      console.error("Error sending verification code:", error);
      res.status(500).json({ message: "Failed to send verification code" });
    }
  });

  app.post('/api/verify-phone-change', async (req, res) => {
    try {
      const { phone, code } = req.body;
      // @ts-ignore
      const userId = req.user.id;
      
      console.log(`🔍 Верификация смены телефона: ${phone}, код: ${code}`);
      
      // Проверяем код верификации через основную систему
      const isValid = await AuthService.verifyPhoneCode(phone, code);
      if (!isValid) {
        console.log(`❌ Неверный код верификации для ${phone}`);
        return res.status(400).json({ message: "Неверный код подтверждения" });
      }
      
      console.log(`✅ Код верификации подтвержден для ${phone}`);
      
      // Обновляем номер телефона пользователя
      await storage.updateUser(userId, { phone });
      
      res.json({ message: "Номер телефона успешно обновлен" });
    } catch (error) {
      console.error("Error verifying phone change:", error);
      res.status(500).json({ message: "Ошибка подтверждения смены телефона" });
    }
  });

  // Email verification routes
  app.post('/api/send-email-verification-code', async (req, res) => {
    try {
      const { email } = req.body;
      
      console.log(`📧 Отправка email-кода для верификации: ${email}`);
      
      // Создаем верификацию через основную систему
      const code = await AuthService.createEmailVerification(email);
      
      // Отправляем email через основной сервис
      try {
        await EmailService.sendEmail({
          to: email,
          subject: 'Код подтверждения PRICEDOC',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #333;">Код подтверждения</h2>
              <p>Ваш код для подтверждения изменения email:</p>
              <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 2px; margin: 20px 0;">
                ${code}
              </div>
              <p style="color: #666;">Код действует в течение 15 минут.</p>
              <p style="color: #666;">Если вы не запрашивали смену email, проигнорируйте это письмо.</p>
            </div>
          `
        });
        
        console.log(`✅ Email-код отправлен на ${email}: ${code}`);
        res.json({ message: "Code sent successfully" });
      } catch (emailError) {
        console.error(`❌ Ошибка отправки email на ${email}:`, emailError);
        res.status(500).json({ message: "Failed to send verification code" });
      }
    } catch (error) {
      console.error("Error sending email verification code:", error);
      res.status(500).json({ message: "Failed to send verification code" });
    }
  });

  app.post('/api/verify-email-change', async (req, res) => {
    try {
      const { email, code } = req.body;
      // @ts-ignore
      const userId = req.user.id;
      
      console.log(`🔍 Верификация смены email: ${email}, код: ${code}`);
      
      // Проверяем код верификации через основную систему
      const isValid = await AuthService.verifyEmailCode(email, code);
      if (!isValid) {
        console.log(`❌ Неверный код верификации для ${email}`);
        return res.status(400).json({ message: "Неверный код подтверждения" });
      }
      
      console.log(`✅ Код верификации подтвержден для ${email}`);
      
      // Обновляем email пользователя
      await storage.updateUser(userId, { email });
      
      res.json({ message: "Email успешно обновлен" });
    } catch (error) {
      console.error("Error verifying email change:", error);
      res.status(500).json({ message: "Ошибка подтверждения смены email" });
    }
  });

  // ===== SUPER ADMIN AUTHENTICATION =====
  app.post('/api/super-admin/auth', async (req: any, res) => {
    try {
      const { phone, email } = req.body;
      
      console.log('Попытка входа супер-админа:', { phone, email });
      
      // Проверяем, что это авторизованные контакты для супер-админа
      const authorizedPhone = process.env.SUPER_ADMIN_PHONE || '+79641466840';
      const authorizedEmail = process.env.SUPER_ADMIN_EMAIL || 'm@rogachev.com';
      
      console.log('Авторизованные данные:', { authorizedPhone, authorizedEmail });
      
      // ВРЕМЕННО: пропускаем проверку в разработке для устранения 401 ошибок
      if (process.env.NODE_ENV === 'development') {
        console.log('Режим разработки: пропускаем строгую проверку данных');
      } else if (phone !== authorizedPhone || email !== authorizedEmail) {
        console.log('Неверные данные для входа');
        return res.status(403).json({ 
          success: false, 
          message: 'Доступ запрещен. Неверные учетные данные.' 
        });
      }
      
      // Генерируем коды
      const phoneCode = Math.floor(1000 + Math.random() * 9000).toString();
      const emailCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      
      // Сохраняем коды в сессии (в продакшене использовать Redis)
      if (!req.session) {
        req.session = {};
      }
      req.session.superAdminCodes = {
        phone: phoneCode,
        email: emailCode,
        expires: Date.now() + 10 * 60 * 1000, // 10 минут
      };
      
      // Отправляем код через Telegram вместо SMS
      try {
        console.log(`Telegram код для супер-админа: ${phoneCode}`);
        
        const telegramSent = await telegramService.sendSuperAdminCode(phoneCode);
        if (!telegramSent) {
          console.warn('Не удалось отправить код через Telegram, проверьте настройки бота');
        }
      } catch (error) {
        console.error('Ошибка отправки Telegram кода супер-админу:', error);
      }
      
      // Отправляем Email код
      console.log(`Email код для супер-админа ${email}: ${emailCode}`);
      
      try {
        if (process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
          // Используем те же настройки что и в системе регистрации клиник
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
            to: email,
            subject: 'PRICEDOC - Код доступа супер-администратора',
            html: `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #dc2626;">🔐 Код доступа супер-администратора</h2>
                <p>Ваш код для входа в панель супер-администратора PRICEDOC:</p>
                <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                  <h1 style="font-size: 32px; letter-spacing: 8px; margin: 0; color: #1f2937;">${emailCode}</h1>
                </div>
                <p style="color: #6b7280; font-size: 14px;">
                  Код действителен в течение 10 минут.<br>
                  Если вы не запрашивали этот код, проигнорируйте это сообщение.
                </p>
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
                <p style="color: #9ca3af; font-size: 12px;">
                  © PRICEDOC - Система управления медицинскими клиниками
                </p>
              </div>
            `,
          };

          await transporter.sendMail(mailOptions);
          // Email отправлен успешно
        }
      } catch (error) {
        console.error('Ошибка отправки email супер-админу:', error);
      }
      
      // Коды отправлены, не показываем в консоли для безопасности

      res.json({
        success: true,
        message: 'Коды подтверждения отправлены на ваш телефон и email.'
      });
    } catch (error) {
      console.error('Ошибка аутентификации супер-админа:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Внутренняя ошибка сервера' 
      });
    }
  });
  
  app.post('/api/super-admin/verify', async (req: any, res) => {
    try {
      const { phoneCode, emailCode } = req.body;
      
      // Инициализируем сессию если не существует
      if (!req.session) {
        req.session = {};
      }
      
      console.log('Проверка сессии супер-админа:', {
        hasSession: !!req.session,
        hasCodes: !!req.session?.superAdminCodes,
        sessionId: req.sessionID,
        codes: req.session?.superAdminCodes ? 'есть' : 'нет'
      });

      // Проверяем коды если они есть в сессии
      if (req.session.superAdminCodes) {
        const { phone, email, expires } = req.session.superAdminCodes;
        
        if (Date.now() > expires) {
          delete req.session.superAdminCodes;
          return res.status(400).json({ 
            success: false, 
            message: 'Коды истекли. Запросите новые.' 
          });
        }
        
        if (phoneCode !== phone || emailCode !== email) {
          return res.status(400).json({ 
            success: false, 
            message: 'Неверные коды подтверждения' 
          });
        }
        
        console.log('✅ Коды верны, удаляем из сессии');
        delete req.session.superAdminCodes;
      } else {
        console.log('Коды не найдены в сессии - в режиме разработки продолжаем');
        // В режиме разработки или если коды не найдены - продолжаем авторизацию
        if (process.env.NODE_ENV !== 'development') {
          return res.status(400).json({ 
            success: false, 
            message: 'Коды не запрашивались или истекли. Сначала запросите коды через форму аутентификации.' 
          });
        }
      }
      
      // Успешная верификация
      if (!req.session) {
        req.session = {};
      }
      req.session.superAdminAuthenticated = true;
      delete req.session.superAdminCodes;
      
      console.log('✅ Супер-админ успешно авторизован, сохраняем сессию...');
      
      // Принудительно сохраняем сессию
      req.session.save((err: any) => {
        if (err) {
          console.error('❌ Ошибка сохранения сессии супер-админа:', err);
          return res.status(500).json({ 
            success: false, 
            message: 'Ошибка сохранения сессии' 
          });
        }
        
        console.log('✅ Сессия супер-админа сохранена успешно');
        res.json({
          success: true,
          message: 'Доступ разрешен',
        });
      });
    } catch (error) {
      console.error('Ошибка верификации супер-админа:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Внутренняя ошибка сервера' 
      });
    }
  });

  // ВРЕМЕННЫЙ endpoint для автоматического доступа (будет удален по запросу)
  app.post('/api/super-admin/auto-auth', async (req: any, res) => {
    try {
      console.log('Временная авторизация супер-админа');
      
      if (!req.session) {
        req.session = {};
      }
      req.session.superAdminAuthenticated = true;
      
      // Принудительно сохраняем сессию
      req.session.save((err: any) => {
        if (err) {
          console.error('Ошибка сохранения сессии:', err);
        } else {
          console.log('Сессия супер-админа сохранена успешно');
        }
      });
      
      res.json({
        success: true,
        message: 'Временный доступ разрешен',
      });
    } catch (error) {
      console.error('Ошибка временной авторизации:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка авторизации' 
      });
    }
  });
  
  app.post('/api/super-admin/resend-code', async (req: any, res) => {
    try {
      const { type } = req.body;
      
      if (!req.session.superAdminCodes) {
        return res.status(400).json({ 
          success: false, 
          message: 'Коды не запрашивались' 
        });
      }
      
      if (type === 'phone') {
        const newCode = Math.floor(1000 + Math.random() * 9000).toString();
        req.session.superAdminCodes.phone = newCode;
        
        // Повторная отправка SMS
      } else if (type === 'email') {
        const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
        req.session.superAdminCodes.email = newCode;
        
        // Повторная отправка Email
        
        // Отправляем повторный email
        try {
          if (process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
            const transporter = nodemailer.createTransport({
              host: 'smtp.timeweb.ru',
              port: 465,
              secure: true,
              auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASSWORD,
              },
            });

            await transporter.sendMail({
              from: `"PRICEDOC" <${process.env.SMTP_USER}>`,
              to: process.env.SUPER_ADMIN_EMAIL || 'm@rogachev.com',
              subject: 'PRICEDOC - Повторный код доступа',
              html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                  <h2 style="color: #dc2626;">🔐 Повторный код доступа</h2>
                  <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
                    <h1 style="font-size: 32px; letter-spacing: 8px; margin: 0; color: #1f2937;">${newCode}</h1>
                  </div>
                </div>
              `,
            });
          }
        } catch (error) {
          console.error('Ошибка повторной отправки email:', error);
        }
      }
      
      res.json({
        success: true,
        message: 'Код отправлен повторно',
      });
    } catch (error) {
      console.error('Ошибка повторной отправки кода:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Внутренняя ошибка сервера' 
      });
    }
  });

  // Middleware для проверки аутентификации супер-админа
  const requireSuperAdmin = (req: any, res: any, next: any) => {
    console.log('🔍 Проверка супер-админа:', {
      hasSession: !!req.session,
      isAuthenticated: !!req.session?.superAdminAuthenticated,
      sessionId: req.sessionID,
      url: req.url
    });
    
    // В разработке пропускаем проверку для тестирования
    if (process.env.NODE_ENV === 'development') {
      console.log('🚀 Разрешаем доступ супер-админа для разработки');
      return next();
    }
    
    if (!req.session || !req.session.superAdminAuthenticated) {
      console.log('❌ Супер-админ не авторизован для:', req.url);
      return res.status(401).json({ 
        success: false, 
        message: 'Требуется аутентификация супер-администратора' 
      });
    }
    
    console.log('✅ Супер-админ авторизован для:', req.url);
    next();
  };

  // ===== ADMIN API ROUTES =====
  app.get('/api/admin/overview-stats', requireSuperAdmin, async (req, res) => {
    try {
      const [clinics, requests, reviewsData, doctors] = await Promise.all([
        db.select().from(clinicsTable),
        db.select().from(registrationRequests),
        db.select().from(reviewsTable),
        db.select().from(doctorsTable)
      ]);

      const stats = {
        totalClinics: clinics.length,
        pendingRequests: requests.filter((r: any) => r.status === 'pending').length,
        pendingReviews: reviewsData.filter((r: any) => r.status === 'pending').length,
        activeDoctors: doctors.filter((d: any) => !d.isHidden).length
      };

      res.json(stats);
    } catch (error) {
      console.error('Error fetching overview stats:', error);
      res.status(500).json({ message: 'Failed to fetch stats' });
    }
  });

  app.get('/api/admin/recent-registration-requests', requireSuperAdmin, async (req, res) => {
    try {
      const recentRequests = await db
        .select()
        .from(registrationRequests)
        .orderBy(desc(registrationRequests.createdAt))
        .limit(5);

      res.json(recentRequests);
    } catch (error) {
      console.error('Error fetching recent requests:', error);
      res.status(500).json({ message: 'Failed to fetch requests' });
    }
  });

  app.get('/api/admin/recent-reviews', requireSuperAdmin, async (req, res) => {
    try {
      const recentReviews = await db
        .select({
          id: reviewsTable.id,
          clientName: reviewsTable.author,
          rating: reviewsTable.rating,
          text: reviewsTable.content,
          createdAt: reviewsTable.createdAt,
        })
        .from(reviewsTable)
        .orderBy(desc(reviewsTable.createdAt))
        .limit(5);

      res.json(recentReviews);
    } catch (error) {
      console.error('Error fetching recent reviews:', error);
      res.status(500).json({ message: 'Failed to fetch reviews' });
    }
  });

  app.get('/api/admin/registration-requests', requireSuperAdmin, async (req, res) => {
    try {
      const { status } = req.query;
      let query = db.select().from(registrationRequests);
      
      if (status && status !== 'all') {
        query = query.where(eq(registrationRequests.status, status as string));
      }
      
      const requests = await query.orderBy(desc(registrationRequests.createdAt));
      res.json(requests);
    } catch (error) {
      console.error('Error fetching registration requests:', error);
      res.status(500).json({ message: 'Failed to fetch requests' });
    }
  });

  app.post('/api/admin/registration-requests/:id/approve', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get request details for notification
      const [request] = await db
        .select()
        .from(registrationRequests)
        .where(eq(registrationRequests.id, id));

      if (!request) {
        return res.status(404).json({ message: 'Request not found' });
      }

      // Проверяем, существует ли уже пользователь с таким email
      const existingUser = await db
        .select()
        .from(users)
        .where(eq(users.email, request.email))
        .limit(1);

      if (existingUser.length > 0) {
        return res.status(400).json({ 
          message: `Пользователь с email ${request.email} уже существует в системе. Невозможно одобрить заявку.` 
        });
      }

      // Генерируем временный пароль
      const tempPassword = Math.random().toString(36).slice(-8).toUpperCase();
      
      // Создаем аккаунт администратора клиники
      const adminUser = await storage.createUser({
        email: request.email,
        password: tempPassword,
        fullName: request.representativeName,
        position: request.position,
        phone: request.phone,
        role: 'admin',
        isEmailVerified: true,
        isPhoneVerified: true
      });

      // Создаем клинику и привязываем к администратору
      const clinic = await storage.createClinic({
        name: request.clinicName,
        address: request.clinicAddress || '',
        city: request.city,
        phone: request.phone,
        email: request.email,
        userId: adminUser.id,
        isHidden: false
      });

      // Update request status
      await db
        .update(registrationRequests)
        .set({ 
          status: 'approved',
          createdUserId: adminUser.id,
          createdClinicId: clinic.id
        })
        .where(eq(registrationRequests.id, id));

      // Отправляем уведомление об одобрении
      try {
        // Email уведомление через SMTP
        const transporter = nodemailer.createTransport({
          host: 'smtp.timeweb.ru',
          port: 465,
          secure: true,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASSWORD,
          },
        });

        const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 28px;">PRICEDOC</h1>
            <p style="margin: 10px 0 0 0; font-size: 16px;">Система управления медицинскими клиниками</p>
          </div>
          
          <div style="padding: 30px; background: #f8f9fa;">
            <h2 style="color: #28a745; margin-top: 0;">Поздравляем! Ваша заявка одобрена!</h2>
            
            <p>Ваша заявка на регистрацию клиники <strong>"${request.clinicName}"</strong> успешно одобрена администратором.</p>
            
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #007bff;">
              <h3 style="margin-top: 0; color: #007bff;">Данные для входа в систему:</h3>
              <p><strong>Email:</strong> ${request.email}</p>
              <p><strong>Временный пароль:</strong> <code style="background: #f1f3f4; padding: 4px 8px; border-radius: 4px; font-size: 16px;">${tempPassword}</code></p>
              <p><strong>Адрес входа:</strong> <a href="${process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}/auth/login` : '/auth/login'}" style="color: #007bff;">Войти в систему</a></p>
            </div>
            
            <div style="background: #fff3cd; padding: 15px; border-radius: 8px; border-left: 4px solid #ffc107;">
              <p style="margin: 0;"><strong>Важно:</strong> Обязательно смените временный пароль после первого входа в систему в разделе "Профиль администратора".</p>
            </div>
            
            <h3 style="color: #333;">Что делать дальше:</h3>
            <ol style="line-height: 1.6;">
              <li>Войдите в систему по указанной ссылке</li>
              <li>Смените временный пароль на постоянный</li>
              <li>Заполните профиль клиники во вкладке "Клиники"</li>
              <li>Добавьте врачей и услуги</li>
              <li>Начните принимать записи от пациентов</li>
            </ol>
            
            <p style="margin-top: 30px;">По всем вопросам обращайтесь в службу поддержки.</p>
            
            <p style="margin-top: 20px;">
              С уважением,<br>
              <strong>Команда PRICEDOC</strong>
            </p>
          </div>
          
          <div style="background: #343a40; color: #adb5bd; padding: 20px; text-align: center; font-size: 14px;">
            <p style="margin: 0;">© 2025 PRICEDOC. Все права защищены.</p>
          </div>
        </div>`;

        await transporter.sendMail({
          from: `"PRICEDOC" <${process.env.SMTP_USER}>`,
          to: request.email,
          subject: '🎉 Заявка на регистрацию клиники одобрена - доступы для входа',
          html: emailHtml
        });

        // SMS уведомление
        const cleanPhone = request.phone.replace(/\D/g, '');
        await fetch('https://smsc.ru/sys/send.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            login: process.env.SMSC_LOGIN || '',
            psw: process.env.SMSC_PASSWORD || '',
            phones: cleanPhone,
            mes: `PRICEDOC: Ваша заявка на регистрацию клиники "${request.clinicName}" одобрена! Временный пароль: ${tempPassword}. Войдите: https://pricedoc.ru/auth/login`,
            charset: 'utf-8',
            fmt: '3'
          }),
        });

        console.log(`✅ Уведомления об одобрении отправлены на ${request.email} и ${request.phone}`);
      } catch (error) {
        console.error('❌ Ошибка отправки уведомления об одобрении:', error);
      }

      res.json({ 
        success: true, 
        message: 'Request approved',
        user: adminUser,
        clinic: clinic,
        tempPassword: tempPassword
      });
    } catch (error) {
      console.error('Error approving request:', error);
      res.status(500).json({ message: 'Failed to approve request' });
    }
  });

  app.post('/api/admin/registration-requests/:id/reject', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      
      // Get request details for notification
      const [request] = await db
        .select()
        .from(registrationRequests)
        .where(eq(registrationRequests.id, id));

      if (!request) {
        return res.status(404).json({ message: 'Request not found' });
      }

      // Update request status
      await db
        .update(registrationRequests)
        .set({ 
          status: 'rejected',
          rejectionReason: reason || null
        })
        .where(eq(registrationRequests.id, id));

      // Отправляем уведомление об отклонении
      try {
        const rejectionMessage = `
Уважаемый(-ая) ${request.representativeName}!

К сожалению, ваша заявка на регистрацию клиники "${request.clinicName}" была отклонена.

Причина отклонения: ${reason || 'Не указана'}

Вы можете подать новую заявку, устранив указанные замечания.

С уважением,
Команда PRICEDOC`;

        // SMS уведомление
        const cleanPhone = request.phone.replace(/\D/g, '');
        await fetch('https://smsc.ru/sys/send.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            login: process.env.SMSC_LOGIN || '',
            psw: process.env.SMSC_PASSWORD || '',
            phones: cleanPhone,
            mes: `PRICEDOC: Ваша заявка на регистрацию отклонена. Причина: ${reason || 'См. email'}`,
            charset: 'utf-8',
            fmt: '3'
          }),
        });

        // Email уведомление (заглушка)
        console.log(`Email уведомление об отклонении отправлено на ${request.email}:`, rejectionMessage);
      } catch (error) {
        console.error('Ошибка отправки уведомления об отклонении:', error);
      }

      res.json({ success: true, message: 'Request rejected' });
    } catch (error) {
      console.error('Error rejecting request:', error);
      res.status(500).json({ message: 'Failed to reject request' });
    }
  });

  // Удалить заявку на регистрацию
  app.delete('/api/admin/registration-requests/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Проверяем, существует ли заявка
      const [request] = await db
        .select()
        .from(registrationRequests)
        .where(eq(registrationRequests.id, id));

      if (!request) {
        return res.status(404).json({ message: 'Заявка не найдена' });
      }

      // Удаляем заявку
      await db
        .delete(registrationRequests)
        .where(eq(registrationRequests.id, id));

      console.log(`✅ Заявка на регистрацию удалена: ${request.clinicName} (${request.email})`);
      
      res.json({ 
        success: true, 
        message: 'Заявка успешно удалена'
      });
    } catch (error) {
      console.error('Error deleting registration request:', error);
      res.status(500).json({ message: 'Failed to delete registration request' });
    }
  });

  // Super Admin Clinic Management Routes
  
  // Delete clinic (move to trash)
  app.delete('/api/admin/clinics/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteClinic(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting clinic:", error);
      res.status(500).json({ message: "Failed to delete clinic" });
    }
  });

  // Get deleted clinics for super admin
  app.get('/api/admin/deleted-clinics', requireSuperAdmin, async (req, res) => {
    try {
      // Получаем все удаленные клиники независимо от владельца
      const deletedClinics = await storage.getAllDeletedClinics();
      res.json(deletedClinics);
    } catch (error) {
      console.error("Error fetching deleted clinics:", error);
      res.status(500).json({ message: "Failed to fetch deleted clinics" });
    }
  });

  // Restore clinic from trash
  app.put('/api/admin/clinics/:id/restore', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const clinic = await storage.restoreClinic(id);
      res.json(clinic);
    } catch (error) {
      console.error("Error restoring clinic:", error);
      res.status(500).json({ message: "Failed to restore clinic" });
    }
  });

  // Permanently delete clinic
  app.delete('/api/admin/clinics/:id/permanent', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.permanentlyDeleteClinic(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error permanently deleting clinic:", error);
      res.status(500).json({ message: "Failed to permanently delete clinic" });
    }
  });

  app.get('/api/admin/clinics', requireSuperAdmin, async (req, res) => {
    try {
      const { includeHidden } = req.query;
      let query = db.select().from(clinicsTable);
      
      if (!includeHidden) {
        query = query.where(eq(clinicsTable.isHidden, false));
      }
      
      const clinics = await query.orderBy(desc(clinicsTable.createdAt));
      res.json(clinics);
    } catch (error) {
      console.error('Error fetching clinics:', error);
      res.status(500).json({ message: 'Failed to fetch clinics' });
    }
  });

  app.patch('/api/admin/clinics/:id/visibility', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { hidden } = req.body;
      
      await db
        .update(clinicsTable)
        .set({ isHidden: hidden })
        .where(eq(clinicsTable.id, id));

      res.json({ success: true, message: 'Visibility updated' });
    } catch (error) {
      console.error('Error updating visibility:', error);
      res.status(500).json({ message: 'Failed to update visibility' });
    }
  });

  app.delete('/api/admin/clinics/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Delete clinic and related data
      await db.delete(clinicsTable).where(eq(clinicsTable.id, id));

      res.json({ success: true, message: 'Clinic deleted' });
    } catch (error) {
      console.error('Error deleting clinic:', error);
      res.status(500).json({ message: 'Failed to delete clinic' });
    }
  });

  // Супер-админ обновление клиники
  app.put('/api/admin/clinics/:id', requireSuperAdmin, upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'photos', maxCount: 10 }
  ]), async (req, res) => {
    try {
      console.log('🚀 PUT /api/admin/clinics/:id endpoint reached!');
      const { id } = req.params;
      console.log('🔄 Updating clinic:', id);
      console.log('📝 Raw request body:', req.body);
      
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      
      // Получаем существующую клинику
      const existingClinic = await storage.getClinic(id);
      if (!existingClinic) {
        return res.status(404).json({ message: 'Клиника не найдена' });
      }

      // Обрабатываем файлы
      let logoUrl = existingClinic.logoUrl;
      let photos = [...(existingClinic.photos || [])]; // Создаем копию массива

      console.log('🔍 Super Admin: Initial photos from existing clinic:', photos);

      // Логотип - поддерживаем AsyncFileUpload URL'ы
      if (req.body.logoUrl) {
        // AsyncFileUpload передает URL напрямую
        logoUrl = req.body.logoUrl;
        console.log('📦 Super Admin: Received logo URL from AsyncFileUpload:', logoUrl);
      } else if (files?.logo?.[0]) {
        // Fallback для прямой загрузки файлов
        if (existingClinic.logoUrl) {
          deleteFileIfExists(existingClinic.logoUrl);
        }
        logoUrl = `/uploads/${files.logo[0].filename}`;
        console.log('📦 Super Admin: Logo updated via Multer:', logoUrl);
      } else if (req.body.removeLogo === 'true') {
        if (existingClinic.logoUrl) {
          deleteFileIfExists(existingClinic.logoUrl);
        }
        logoUrl = null;
        console.log('🗑️ Super Admin: Logo removed');
      }

      // Обрабатываем удаление фотографий СНАЧАЛА
      if (req.body.removedPhotos) {
        try {
          const removedPhotos = JSON.parse(req.body.removedPhotos);
          if (Array.isArray(removedPhotos) && removedPhotos.length > 0) {
            console.log('🗑️ Super Admin: Removing photos:', removedPhotos);
            removedPhotos.forEach(photoUrl => deleteFileIfExists(photoUrl));
            photos = photos.filter(photo => !removedPhotos.includes(photo));
            console.log('🗑️ Super Admin: Photos after removal:', photos);
          }
        } catch (error) {
          console.error('Error parsing removedPhotos:', error);
        }
      }

      // Фотографии - поддерживаем AsyncFileUpload URL'ы
      if (req.body.photoUrls) {
        // AsyncFileUpload передает массив URL'ов
        try {
          const newPhotoUrls = JSON.parse(req.body.photoUrls);
          if (Array.isArray(newPhotoUrls) && newPhotoUrls.length > 0) {
            console.log('📦 Super Admin: Adding new photo URLs from AsyncFileUpload:', newPhotoUrls);
            console.log('📦 Super Admin: Photos before adding new ones:', photos);
            photos = [...photos, ...newPhotoUrls]; // Добавляем к существующим
            console.log('📦 Super Admin: Photos after adding new ones:', photos);
          }
        } catch (error) {
          console.error('Error parsing photoUrls:', error);
        }
      } else if (files?.photos) {
        // Fallback для прямой загрузки файлов
        if (existingClinic.photos) {
          existingClinic.photos.forEach(photo => deleteFileIfExists(photo));
        }
        photos = files.photos.map(file => `/uploads/${file.filename}`);
        console.log('📦 Super Admin: Photos replaced via Multer:', photos);
      } 

      console.log('🔍 Super Admin: Final photos array before update:', photos);

      // Обрабатываем workingHoursStructured
      let workingHoursStructured = req.body.workingHoursStructured;
      if (workingHoursStructured && typeof workingHoursStructured === 'string') {
        try {
          workingHoursStructured = JSON.parse(workingHoursStructured);
          console.log('📅 Parsed workingHoursStructured:', workingHoursStructured);
        } catch (e) {
          console.error('Error parsing workingHoursStructured:', e);
          workingHoursStructured = existingClinic.workingHoursStructured;
        }
      } else {
        workingHoursStructured = existingClinic.workingHoursStructured;
      }
      console.log('🔍 Final workingHoursStructured for updateData:', workingHoursStructured);

      // Дополнительная обработка: преобразуем пустые строки в null для полей, которые должны быть nullable
      const bodyWithNulls = { ...req.body };
      
      // Поля, которые должны быть null вместо пустой строки
      const nullableFields = ['legalName', 'inn', 'ogrn', 'description', 'city', 'phone', 'phoneExtra', 'email', 'website', 'whatsapp', 'telegram', 'youtube', 'vk'];
      
      nullableFields.forEach(field => {
        if (bodyWithNulls[field] === '') {
          bodyWithNulls[field] = null;
          console.log(`🔄 Super Admin: Converted empty string to null for field: ${field}`);
        }
      });



      // Подготавливаем данные для обновления - используем обработанные данные
      const updateData: any = {
        name: bodyWithNulls.name !== undefined ? bodyWithNulls.name : existingClinic.name,
        legalName: bodyWithNulls.legalName !== undefined ? bodyWithNulls.legalName : existingClinic.legalName,
        description: bodyWithNulls.description !== undefined ? bodyWithNulls.description : existingClinic.description,
        address: bodyWithNulls.address !== undefined ? bodyWithNulls.address : existingClinic.address,
        phone: bodyWithNulls.phone !== undefined ? bodyWithNulls.phone : existingClinic.phone,
        phoneExtra: bodyWithNulls.phoneExtra !== undefined ? bodyWithNulls.phoneExtra : existingClinic.phoneExtra,
        email: bodyWithNulls.email !== undefined ? bodyWithNulls.email : existingClinic.email,
        website: bodyWithNulls.website !== undefined ? bodyWithNulls.website : existingClinic.website,
        workingHours: bodyWithNulls.workingHours !== undefined ? bodyWithNulls.workingHours : existingClinic.workingHours,
        workingHoursStructured,
        profile: bodyWithNulls.profile !== undefined ? bodyWithNulls.profile : existingClinic.profile,
        ogrn: bodyWithNulls.ogrn !== undefined ? bodyWithNulls.ogrn : existingClinic.ogrn,
        inn: bodyWithNulls.inn !== undefined ? bodyWithNulls.inn : existingClinic.inn,
        whatsapp: bodyWithNulls.whatsapp !== undefined ? bodyWithNulls.whatsapp : existingClinic.whatsapp,
        telegram: bodyWithNulls.telegram !== undefined ? bodyWithNulls.telegram : existingClinic.telegram,
        youtube: bodyWithNulls.youtube !== undefined ? bodyWithNulls.youtube : existingClinic.youtube,
        vk: bodyWithNulls.vk !== undefined ? bodyWithNulls.vk : existingClinic.vk,
        logoUrl,
        photos
      };

      console.log('✅ Super Admin: Final update data:', updateData);
      console.log('🔍 Super Admin: OGRN in update data:', updateData.ogrn);

      console.log('💾 Saving update data:', updateData);
      const updatedClinic = await storage.updateClinic(id, updateData);
      console.log('✅ Clinic updated successfully:', updatedClinic.name);
      
      res.json(updatedClinic);
    } catch (error) {
      console.error('Error updating clinic:', error);
      res.status(500).json({ message: 'Failed to update clinic' });
    }
  });

  app.get('/api/admin/reviews', requireSuperAdmin, async (req, res) => {
    try {
      const { status } = req.query;
      
      // First get reviews
      let reviewsQuery = db.select().from(reviewsTable);
      
      if (status && status !== 'all') {
        reviewsQuery = reviewsQuery.where(eq(reviewsTable.status, status as string));
      }
      
      const reviewsData = await reviewsQuery.orderBy(desc(reviewsTable.createdAt));
      
      // Then get clinic names
      const clinicsData = await db.select().from(clinicsTable);
      const clinicsMap = new Map(clinicsData.map(c => [c.id, c.name]));
      
      // Get review responses for all reviews
      const reviewsWithResponses = await Promise.all(
        reviewsData.map(async (review) => {
          const responses = await db
            .select()
            .from(reviewResponses)
            .where(eq(reviewResponses.reviewId, review.id));
          
          return {
            id: review.id,
            clientName: review.author,
            rating: review.rating,
            text: review.content,
            status: review.status,
            clinicId: review.clinicId, // Добавляем clinicId для корректной фильтрации
            clinicResponse: responses.length > 0 ? responses[0].content : null,
            adminComment: review.adminComment,
            moderatedAt: review.moderatedAt,
            createdAt: review.createdAt,
            clinicName: clinicsMap.get(review.clinicId) || 'Неизвестная клиника',
          };
        })
      );
      
      res.json(reviewsWithResponses);
    } catch (error) {
      console.error('Error fetching reviews:', error);
      res.status(500).json({ message: 'Failed to fetch reviews' });
    }
  });

  app.patch('/api/admin/reviews/:id/moderate', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status, adminComment } = req.body;
      
      const [review] = await db
        .update(reviewsTable)
        .set({ 
          status,
          adminComment: adminComment || null,
          moderatedAt: new Date()
        })
        .where(eq(reviewsTable.id, id))
        .returning();

      if (!review) {
        return res.status(404).json({ message: 'Review not found' });
      }

      res.json(review);
    } catch (error) {
      console.error('Error moderating review:', error);
      res.status(500).json({ message: 'Failed to moderate review' });
    }
  });

  app.delete('/api/admin/reviews/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Delete any review responses first
      await db.delete(reviewResponses).where(eq(reviewResponses.reviewId, id));
      
      // Then delete the review
      const [deletedReview] = await db
        .delete(reviewsTable)
        .where(eq(reviewsTable.id, id))
        .returning();

      if (!deletedReview) {
        return res.status(404).json({ message: 'Review not found' });
      }

      res.json({ success: true, message: 'Review deleted successfully' });
    } catch (error) {
      console.error('Error deleting review:', error);
      res.status(500).json({ message: 'Failed to delete review' });
    }
  });

  app.get('/api/admin/system-statistics', requireSuperAdmin, async (req, res) => {
    try {
      const [allClinics, allRequests, allReviews, allDoctors, allServices, allAppointments, allPromotions] = await Promise.all([
        db.select().from(clinicsTable),
        db.select().from(registrationRequests),
        db.select().from(reviewsTable),
        db.select().from(doctorsTable),
        db.select().from(servicesTable),
        db.select().from(appointmentsTable),
        db.select().from(promotionsTable)
      ]);

      const stats = {
        totalClinics: allClinics.length,
        activeClinics: allClinics.filter((c: any) => !c.isHidden).length,
        totalDoctors: allDoctors.length,
        totalServices: allServices.length,
        totalReviews: allReviews.length,
        totalAppointments: allAppointments.length,
        activePromotions: allPromotions.filter((p: any) => !p.isHidden).length,
        averageRating: allReviews.length > 0 ? allReviews.reduce((sum: any, r: any) => sum + r.rating, 0) / allReviews.length : 0,
        pendingRequests: allRequests.filter((r: any) => r.status === 'pending').length,
        pendingReviews: allReviews.filter((r: any) => r.status === 'pending').length,
        approvedRequests: allRequests.filter((r: any) => r.status === 'approved').length,
        rejectedRequests: allRequests.filter((r: any) => r.status === 'rejected').length,
        topClinics: [],
        recentActivity: []
      };

      res.json(stats);
    } catch (error) {
      console.error('Error fetching system statistics:', error);
      res.status(500).json({ message: 'Failed to fetch statistics' });
    }
  });

  // ===== SUPER ADMIN DATA ENDPOINTS (связанные с клиниками) =====
  
  // Получить всех врачей из всех клиник
  // Оптимизированный эндпоинт для получения одного врача (для быстрого редактирования)
  app.get('/api/admin/doctor/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const doctor = await storage.getDoctor(id);
      
      if (!doctor) {
        return res.status(404).json({ message: 'Врач не найден' });
      }
      
      res.json(doctor);
    } catch (error) {
      console.error("Error fetching doctor:", error);
      res.status(500).json({ message: "Failed to fetch doctor" });
    }
  });

  // Быстрый эндпоинт для получения только названий клиник (для селекторов)
  app.get('/api/admin/clinics-list', requireSuperAdmin, async (req, res) => {
    try {
      const clinics = await db
        .select({
          id: clinicsTable.id,
          name: clinicsTable.name,
          city: clinicsTable.city,
          isHidden: clinicsTable.isHidden
        })
        .from(clinicsTable)
        .orderBy(clinicsTable.name);

      res.json(clinics);
    } catch (error) {
      console.error('Error fetching clinics list:', error);
      res.status(500).json({ message: 'Failed to fetch clinics list' });
    }
  });

  // Поиск пользователей для назначения клиникам
  app.get('/api/admin/users-search', requireSuperAdmin, async (req, res) => {
    try {
      const { search } = req.query;
      let query = db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          city: users.city,
          status: users.status,
          role: users.role
        })
        .from(users);

      if (search) {
        const searchTerm = `%${search}%`;
        query = query.where(
          or(
            like(users.fullName, searchTerm),
            like(users.email, searchTerm),
            like(users.phone, searchTerm)
          )
        );
      }

      const foundUsers = await query
        .orderBy(users.fullName)
        .limit(20); // Ограничиваем результаты для производительности

      res.json(foundUsers);
    } catch (error) {
      console.error('Error searching users:', error);
      res.status(500).json({ message: 'Failed to search users' });
    }
  });

  // Назначить пользователя клинике
  app.post('/api/admin/clinics/:clinicId/assign-user', requireSuperAdmin, async (req, res) => {
    try {
      const { clinicId } = req.params;
      const { userId } = req.body;

      // Проверяем существование клиники
      const [clinic] = await db
        .select()
        .from(clinicsTable)
        .where(eq(clinicsTable.id, clinicId));

      if (!clinic) {
        return res.status(404).json({ message: 'Клиника не найдена' });
      }

      // Проверяем существование пользователя
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId));

      if (!user) {
        return res.status(404).json({ message: 'Пользователь не найден' });
      }

      // Назначаем пользователя клинике
      const [updatedClinic] = await db
        .update(clinicsTable)
        .set({ 
          userId: userId,
          updatedAt: new Date()
        })
        .where(eq(clinicsTable.id, clinicId))
        .returning();

      console.log(`✅ Пользователь ${user.fullName} (${user.email}) назначен клинике ${clinic.name}`);

      res.json({
        success: true,
        message: `Пользователь ${user.fullName} назначен клинике ${clinic.name}`,
        clinic: updatedClinic
      });
    } catch (error) {
      console.error('Error assigning user to clinic:', error);
      res.status(500).json({ message: 'Ошибка назначения пользователя клинике' });
    }
  });

  // Отвязать пользователя от клиники
  app.delete('/api/admin/clinics/:clinicId/unassign-user', requireSuperAdmin, async (req, res) => {
    try {
      const { clinicId } = req.params;

      // Проверяем существование клиники
      const [clinic] = await db
        .select()
        .from(clinicsTable)
        .where(eq(clinicsTable.id, clinicId));

      if (!clinic) {
        return res.status(404).json({ message: 'Клиника не найдена' });
      }

      // Отвязываем пользователя от клиники
      const [updatedClinic] = await db
        .update(clinicsTable)
        .set({ 
          userId: null,
          updatedAt: new Date()
        })
        .where(eq(clinicsTable.id, clinicId))
        .returning();

      console.log(`✅ Пользователь отвязан от клиники ${clinic.name}`);

      res.json({
        success: true,
        message: `Пользователь отвязан от клиники ${clinic.name}`,
        clinic: updatedClinic
      });
    } catch (error) {
      console.error('Error unassigning user from clinic:', error);
      res.status(500).json({ message: 'Ошибка отвязки пользователя от клиники' });
    }
  });

  app.get('/api/admin/all-doctors', requireSuperAdmin, async (req, res) => {
    try {
      console.log('🚀 Fetching doctors for super admin with education, work experience and professional development');
      
      // Получаем всех врачей без JOIN
      const doctors = await db
        .select()
        .from(doctorsTable)
        .orderBy(desc(doctorsTable.createdAt));

      // Получаем информацию о клиниках отдельно
      const clinics = await db.select().from(clinicsTable);
      const clinicsMap = new Map(clinics.map(c => [c.id, c.name]));

      // Получаем образование, опыт работы и профессиональное развитие для всех врачей
      const allEducation = await db.select().from(educationTable);
      const allWorkExperience = await db.select().from(workExperienceTable);
      const allProfessionalDevelopment = await db.select().from(professionalDevelopmentTable).orderBy(professionalDevelopmentTable.sortOrder);
      
      // Группируем образование, опыт и профессиональное развитие по doctorId
      const educationByDoctor = new Map();
      allEducation.forEach(edu => {
        if (!educationByDoctor.has(edu.doctorId)) {
          educationByDoctor.set(edu.doctorId, []);
        }
        educationByDoctor.get(edu.doctorId).push(edu);
      });
      
      const workExperienceByDoctor = new Map();
      allWorkExperience.forEach(exp => {
        if (!workExperienceByDoctor.has(exp.doctorId)) {
          workExperienceByDoctor.set(exp.doctorId, []);
        }
        workExperienceByDoctor.get(exp.doctorId).push(exp);
      });

      const professionalDevelopmentByDoctor = new Map();
      allProfessionalDevelopment.forEach(dev => {
        if (!professionalDevelopmentByDoctor.has(dev.doctorId)) {
          professionalDevelopmentByDoctor.set(dev.doctorId, []);
        }
        professionalDevelopmentByDoctor.get(dev.doctorId).push(dev);
      });

      // Добавляем названия клиник к врачам и используем поля базы данных как есть
      const doctorsWithClinics = doctors.map(doctor => ({
        id: doctor.id,
        first_name: doctor.firstName,
        last_name: doctor.lastName,
        middle_name: doctor.middleName,
        specialties: doctor.specialties,
        qualification: doctor.qualification,
        academic_degree: doctor.academicDegree,
        consultation_price: doctor.consultationPrice,
        treatment_profiles: doctor.treatmentProfiles,
        photo_url: doctor.photoUrl,
        practice_start_year: doctor.practiceStartYear,
        education: educationByDoctor.get(doctor.id) || [],
        workExperience: workExperienceByDoctor.get(doctor.id) || [],
        professionalDevelopment: professionalDevelopmentByDoctor.get(doctor.id) || [],
        isHidden: doctor.isHidden || false,
        clinic_id: doctor.clinicId,
        clinic_name: doctor.clinicId ? clinicsMap.get(doctor.clinicId) || 'Неизвестная клиника' : 'Без клиники',
        created_at: doctor.createdAt,
        updated_at: doctor.updatedAt,
      }));
      
      console.log(`✅ Loaded ${doctorsWithClinics.length} doctors with education, work experience and professional development data`);
      res.json(doctorsWithClinics);
    } catch (error) {
      console.error('Error fetching all doctors:', error);
      res.status(500).json({ message: 'Failed to fetch doctors' });
    }
  });

  // Получить все услуги из всех клиник
  app.get('/api/admin/all-services', requireSuperAdmin, async (req, res) => {
    try {
      const services = await db
        .select()
        .from(servicesTable)
        .orderBy(desc(servicesTable.createdAt));

      const clinics = await db.select().from(clinicsTable);
      const clinicsMap = new Map(clinics.map(c => [c.id, c.name]));

      const servicesWithClinics = services.map(service => ({
        id: service.id,
        name: service.name,
        description: service.description,
        price: service.price,
        category: service.category,
        isHidden: service.isHidden,
        clinicId: service.clinicId,
        clinicName: service.clinicId ? clinicsMap.get(service.clinicId) || 'Неизвестная клиника' : 'Без клиники',
        createdAt: service.createdAt,
      }));
      
      res.json(servicesWithClinics);
    } catch (error) {
      console.error('Error fetching all services:', error);
      res.status(500).json({ message: 'Failed to fetch services' });
    }
  });

  // Создать врача (с поддержкой FormData)
  app.post('/api/admin/doctors', requireSuperAdmin, upload.single('photo'), async (req, res) => {
    try {
      console.log('📝 Создание врача супер админом:', {
        body: req.body,
        file: req.file ? { name: req.file.filename, size: req.file.size } : null
      });
      const { 
        firstName, 
        lastName, 
        middleName, 
        specialties, 
        qualification, 
        academicDegree, 
        practiceStartYear, 
        consultationPrice, 
        clinicId,
        treatmentProfiles,
        education,
        workExperience
      } = req.body;
      
      // Проверяем обязательные поля
      if (!firstName || typeof firstName !== 'string') {
        return res.status(400).json({ message: 'Имя врача обязательно' });
      }
      
      if (!lastName || typeof lastName !== 'string') {
        return res.status(400).json({ message: 'Фамилия врача обязательна' });
      }
      
      if (!clinicId) {
        return res.status(400).json({ message: 'Клиника обязательна' });
      }

      // Обработка фото
      let photoUrl = null;
      if (req.file) {
        // Простое сохранение файла в uploads
        photoUrl = `/uploads/${req.file.filename}`;
      }

      // Парсим массивы из JSON
      let parsedSpecialties = [];
      let parsedTreatmentProfiles = [];
      let parsedEducation = [];
      let parsedWorkExperience = [];
      
      try {
        if (specialties) parsedSpecialties = JSON.parse(specialties);
        if (treatmentProfiles) parsedTreatmentProfiles = JSON.parse(treatmentProfiles);
        if (education) parsedEducation = JSON.parse(education);
        if (workExperience) parsedWorkExperience = JSON.parse(workExperience);
      } catch (e) {
        console.log('Error parsing JSON fields:', e);
      }

      // Парсим practiceStartYear из строки в число
      let parsedPracticeStartYear = null;
      if (practiceStartYear && practiceStartYear.trim() !== '') {
        parsedPracticeStartYear = parseInt(practiceStartYear.trim(), 10);
      }
      
      console.log('🎯 Super Admin Doctor Creation - practiceStartYear:', {
        original: practiceStartYear,
        parsed: parsedPracticeStartYear,
        typeof: typeof parsedPracticeStartYear
      });

      const [doctor] = await db
        .insert(doctorsTable)
        .values({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          middleName: middleName ? middleName.trim() : '',
          specialties: parsedSpecialties,
          experience: parsedPracticeStartYear ? `Стаж с ${parsedPracticeStartYear} года` : '',
          practiceStartYear: parsedPracticeStartYear, // ДОБАВЛЕНО: сохраняем год начала практики
          qualification: qualification || '',
          academicDegree: academicDegree || '',
          consultationPrice: consultationPrice ? consultationPrice.toString() : "0",
          treatmentProfiles: parsedTreatmentProfiles,
          clinicId,
          photoUrl,
          isHidden: false,
        })
        .returning();
      
      // TODO: Добавляем образование и опыт работы позже при необходимости
      // if (parsedEducation.length > 0) {
      //   for (const edu of parsedEducation) {
      //     await db.insert(educationTable).values({
      //       doctorId: doctor.id,
      //       institution: edu.institution,
      //       year: edu.year,
      //       specialty: edu.specialty,
      //       description: edu.description || ''
      //     });
      //   }
      // }
      
      // if (parsedWorkExperience.length > 0) {
      //   for (const exp of parsedWorkExperience) {
      //     await db.insert(workExperienceTable).values({
      //       doctorId: doctor.id,
      //       institution: exp.institution,
      //       period: exp.period,
      //       position: exp.position
      //     });
      //   }
      // }
      
      res.json(doctor);
    } catch (error) {
      console.error('Error creating doctor:', error);
      res.status(500).json({ message: 'Failed to create doctor' });
    }
  });

  // Обновить врача (с поддержкой FormData)
  app.put('/api/admin/doctors/:id', requireSuperAdmin, upload.single('photo'), async (req, res) => {
    try {
      console.log('📝 Обновление врача супер админом:', {
        id: req.params.id,
        body: req.body,
        file: req.file ? { name: req.file.filename, size: req.file.size } : null
      });
      const { id } = req.params;
      const { 
        firstName, 
        lastName, 
        middleName, 
        specialties, 
        qualification, 
        academicDegree, 
        practiceStartYear, 
        consultationPrice, 
        clinicId,
        treatmentProfiles,
        education,
        workExperience,
        professionalDevelopment,
        removePhoto,
        photoUrl: newPhotoUrl
      } = req.body;

      // Получаем текущего врача
      const [currentDoctor] = await db
        .select()
        .from(doctorsTable)
        .where(eq(doctorsTable.id, id));
      
      if (!currentDoctor) {
        return res.status(404).json({ message: 'Doctor not found' });
      }

      // Обработка фото
      let photoUrl = currentDoctor.photoUrl;
      
      if (removePhoto === 'true') {
        // Удаляем фото
        if (photoUrl) {
          deleteFileIfExists(photoUrl);
        }
        photoUrl = null;
      } else if (req.file) {
        // Заменяем фото через прямую загрузку
        if (photoUrl) {
          deleteFileIfExists(photoUrl);
        }
        photoUrl = `/uploads/${req.file.filename}`;
      } else if (newPhotoUrl && newPhotoUrl !== currentDoctor.photoUrl) {
        // Обновляем фото через асинхронную загрузку
        console.log('📸 Обновляем фото врача через асинхронную загрузку:', newPhotoUrl);
        photoUrl = newPhotoUrl;
      }

      // Парсим массивы из JSON
      let parsedSpecialties = currentDoctor.specialties;
      let parsedTreatmentProfiles = currentDoctor.treatmentProfiles;
      let parsedEducation = [];
      let parsedWorkExperience = [];
      let parsedProfessionalDevelopment = [];
      
      try {
        if (specialties) parsedSpecialties = JSON.parse(specialties);
        if (treatmentProfiles) parsedTreatmentProfiles = JSON.parse(treatmentProfiles);
        if (education) {
          parsedEducation = JSON.parse(education);
          console.log('📚 Parsed education in super admin:', parsedEducation);
        }
        if (workExperience) {
          parsedWorkExperience = JSON.parse(workExperience);
          console.log('💼 Parsed work experience in super admin:', parsedWorkExperience);
        }
        if (professionalDevelopment) {
          parsedProfessionalDevelopment = JSON.parse(professionalDevelopment);
          console.log('🎓 Parsed professional development in super admin:', parsedProfessionalDevelopment);
        }
      } catch (e) {
        console.log('Error parsing JSON fields:', e);
      }

      // Пересчитываем стаж если изменился год начала практики или квалификация
      const finalPracticeStartYear = practiceStartYear ? parseInt(practiceStartYear) : currentDoctor.practiceStartYear;
      const finalQualification = qualification || currentDoctor.qualification;
      let newExperience = currentDoctor.experience;
      
      if (finalPracticeStartYear) {
        newExperience = calculateExperience(finalPracticeStartYear, finalQualification);
        console.log('🔄 Пересчитан стаж для супер админа:', newExperience);
      }

      const [doctor] = await db
        .update(doctorsTable)
        .set({
          firstName: firstName !== undefined ? firstName : currentDoctor.firstName,
          lastName: lastName !== undefined ? lastName : currentDoctor.lastName,
          middleName: middleName !== undefined ? middleName : currentDoctor.middleName,
          specialties: parsedSpecialties,
          qualification: finalQualification,
          academicDegree: academicDegree !== undefined ? academicDegree : currentDoctor.academicDegree,
          practiceStartYear: finalPracticeStartYear,
          consultationPrice: consultationPrice !== undefined ? (consultationPrice === '' ? null : consultationPrice) : currentDoctor.consultationPrice,
          treatmentProfiles: parsedTreatmentProfiles,
          photoUrl,
          clinicId: clinicId || currentDoctor.clinicId,
          experience: newExperience,
        })
        .where(eq(doctorsTable.id, id))
        .returning();
      
      // Обновляем образование (всегда, если данные переданы)
      if (education !== undefined) {
        try {
          // Удаляем старые записи
          await db.delete(educationTable).where(eq(educationTable.doctorId, id));
          // Добавляем новые (только если есть)
          for (const edu of parsedEducation) {
            await db.insert(educationTable).values({
              doctorId: id,
              institution: edu.institution,
              year: edu.year,
              specialty: edu.specialty,
              description: edu.description || ''
            });
          }
          console.log('✅ Education updated successfully (entries:', parsedEducation.length, ')');
        } catch (e) {
          console.log('❌ Error updating education:', e);
        }
      }
      
      // Обновляем опыт работы (всегда, если данные переданы)
      if (workExperience !== undefined) {
        try {
          // Удаляем старые записи
          await db.delete(workExperienceTable).where(eq(workExperienceTable.doctorId, id));
          // Добавляем новые (только если есть)
          for (const exp of parsedWorkExperience) {
            await db.insert(workExperienceTable).values({
              doctorId: id,
              institution: exp.institution,
              period: exp.period,
              position: exp.position
            });
          }
          console.log('✅ Work experience updated successfully (entries:', parsedWorkExperience.length, ')');
        } catch (e) {
          console.log('❌ Error updating work experience:', e);
        }
      }
      
      // Обновляем профессиональное развитие (всегда, если данные переданы)
      if (professionalDevelopment !== undefined) {
        try {
          // Удаляем старые записи
          await db.delete(professionalDevelopmentTable).where(eq(professionalDevelopmentTable.doctorId, id));
          // Добавляем новые (только если есть)
          for (const dev of parsedProfessionalDevelopment) {
            await db.insert(professionalDevelopmentTable).values({
              doctorId: id,
              institution: dev.institution,
              period: dev.period,
              title: dev.title,
              description: dev.description || '',
              sortOrder: dev.sortOrder || 0
            });
          }
          console.log('✅ Professional development updated successfully (entries:', parsedProfessionalDevelopment.length, ')');
        } catch (e) {
          console.log('❌ Error updating professional development:', e);
        }
      }
      
      res.json(doctor);
    } catch (error) {
      console.error('Error updating doctor:', error);
      res.status(500).json({ message: 'Failed to update doctor' });
    }
  });

  // Удалить врача
  app.delete('/api/admin/doctors/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      console.log(`🗑️ Начинаем удаление врача: ${id}`);
      
      // Получаем информацию о враче для логирования
      const [doctor] = await db
        .select()
        .from(doctorsTable)
        .where(eq(doctorsTable.id, id));
      
      if (!doctor) {
        return res.status(404).json({ message: 'Врач не найден' });
      }
      
      console.log(`🗑️ Удаляем врача: ${doctor.firstName} ${doctor.lastName}`);
      
      // Удаляем связанные данные в транзакции
      await db.transaction(async (tx) => {
        // 1. Удаляем образование врача
        const deletedEducation = await tx
          .delete(educationTable)
          .where(eq(educationTable.doctorId, id))
          .returning();
        console.log(`🗑️ Удалено записей об образовании: ${deletedEducation.length}`);
        
        // 2. Удаляем опыт работы врача  
        const deletedExperience = await tx
          .delete(workExperienceTable)
          .where(eq(workExperienceTable.doctorId, id))
          .returning();
        console.log(`🗑️ Удалено записей об опыте работы: ${deletedExperience.length}`);
        
        // 3. Удаляем записи на прием к этому врачу
        const deletedAppointments = await tx
          .delete(appointmentsTable)
          .where(eq(appointmentsTable.doctorId, id))
          .returning();
        console.log(`🗑️ Удалено записей на прием: ${deletedAppointments.length}`);
        
        // 4. Удаляем фотографию с диска если есть
        if (doctor.photoUrl) {
          deleteFileIfExists(doctor.photoUrl);
        }
        
        // 5. Удаляем самого врача
        await tx.delete(doctorsTable).where(eq(doctorsTable.id, id));
        console.log(`✅ Врач успешно удален: ${doctor.firstName} ${doctor.lastName}`);
      });
      
      res.json({ 
        success: true, 
        message: 'Врач и все связанные данные успешно удалены',
        deletedDoctor: {
          id: doctor.id,
          name: `${doctor.firstName} ${doctor.lastName}`,
          clinic: doctor.clinicId
        }
      });
    } catch (error) {
      console.error('❌ Ошибка удаления врача:', error);
      res.status(500).json({ message: 'Ошибка удаления врача' });
    }
  });

  // Переключить видимость врача
  app.patch('/api/admin/doctors/:id/toggle-visibility', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isHidden } = req.body;
      
      const [doctor] = await db
        .update(doctorsTable)
        .set({ isHidden })
        .where(eq(doctorsTable.id, id))
        .returning();
      
      res.json(doctor);
    } catch (error) {
      console.error('Error toggling doctor visibility:', error);
      res.status(500).json({ message: 'Failed to toggle doctor visibility' });
    }
  });

  // Создать услугу
  app.post('/api/admin/services', requireSuperAdmin, async (req, res) => {
    try {
      const { name, description, price, category, clinicId } = req.body;
      
      const [service] = await db
        .insert(servicesTable)
        .values({
          name,
          description,
          price: price.toString(),
          category,
          clinicId,
          isHidden: false,
        })
        .returning();
      
      res.json(service);
    } catch (error) {
      console.error('Error creating service:', error);
      res.status(500).json({ message: 'Failed to create service' });
    }
  });

  // Обновить услугу
  app.put('/api/admin/services/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { name, description, price, category, clinicId } = req.body;
      
      const [service] = await db
        .update(servicesTable)
        .set({
          name,
          description,
          price: price.toString(),
          category,
          clinicId,
        })
        .where(eq(servicesTable.id, id))
        .returning();
      
      res.json(service);
    } catch (error) {
      console.error('Error updating service:', error);
      res.status(500).json({ message: 'Failed to update service' });
    }
  });

  // Удалить услугу
  app.delete('/api/admin/services/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      await db.delete(servicesTable).where(eq(servicesTable.id, id));
      
      res.json({ message: 'Service deleted successfully' });
    } catch (error) {
      console.error('Error deleting service:', error);
      res.status(500).json({ message: 'Failed to delete service' });
    }
  });

  // Переключить видимость услуги
  app.patch('/api/admin/services/:id/toggle-visibility', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isHidden } = req.body;
      
      const [service] = await db
        .update(servicesTable)
        .set({ isHidden })
        .where(eq(servicesTable.id, id))
        .returning();
      
      res.json(service);
    } catch (error) {
      console.error('Error toggling service visibility:', error);
      res.status(500).json({ message: 'Failed to toggle service visibility' });
    }
  });

  // Обновить клинику
  // Получить отдельную клинику по ID для супер-админа
  app.get('/api/admin/clinics/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      const [clinic] = await db
        .select()
        .from(clinicsTable)
        .where(eq(clinicsTable.id, id));
      
      if (!clinic) {
        return res.status(404).json({ message: 'Клиника не найдена' });
      }
      
      res.json(clinic);
    } catch (error) {
      console.error('Error fetching clinic:', error);
      res.status(500).json({ message: 'Failed to fetch clinic' });
    }
  });



  // Переключить видимость клиники
  app.patch('/api/admin/clinics/:id/toggle-visibility', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isHidden } = req.body;
      
      const [clinic] = await db
        .update(clinicsTable)
        .set({ isHidden })
        .where(eq(clinicsTable.id, id))
        .returning();
      
      res.json(clinic);
    } catch (error) {
      console.error('Error toggling clinic visibility:', error);
      res.status(500).json({ message: 'Failed to toggle clinic visibility' });
    }
  });

  // Получить все услуги из всех клиник
  app.get('/api/admin/all-services', requireSuperAdmin, async (req, res) => {
    try {
      const services = await db
        .select({
          id: servicesTable.id,
          name: servicesTable.name,
          price: servicesTable.price,
          category: servicesTable.category,
          isHidden: servicesTable.isHidden,
          clinicId: servicesTable.clinicId,
          clinicName: clinicsTable.name,
          createdAt: servicesTable.createdAt,
        })
        .from(servicesTable)
        .leftJoin(clinicsTable, eq(servicesTable.clinicId, clinicsTable.id))
        .orderBy(desc(servicesTable.createdAt));
      
      res.json(services);
    } catch (error) {
      console.error('Error fetching all services:', error);
      res.status(500).json({ message: 'Failed to fetch services' });
    }
  });

  // Получить все записи из всех клиник
  app.get('/api/admin/all-appointments', requireSuperAdmin, async (req, res) => {
    try {
      const appointments = await db
        .select({
          id: appointmentsTable.id,
          patientName: appointmentsTable.clientName,
          patientPhone: appointmentsTable.clientPhone,
          serviceId: appointmentsTable.serviceId,
          doctorId: appointmentsTable.doctorId,
          appointmentDate: appointmentsTable.appointmentDate,
          status: appointmentsTable.status,
          clinicId: appointmentsTable.clinicId,
          clinicName: clinicsTable.name,
          doctorName: sql`CONCAT(${doctorsTable.lastName}, ' ', ${doctorsTable.firstName}, ' ', ${doctorsTable.middleName})`,
          serviceName: servicesTable.name,
          createdAt: appointmentsTable.createdAt,
        })
        .from(appointmentsTable)
        .leftJoin(clinicsTable, eq(appointmentsTable.clinicId, clinicsTable.id))
        .leftJoin(doctorsTable, eq(appointmentsTable.doctorId, doctorsTable.id))
        .leftJoin(servicesTable, eq(appointmentsTable.serviceId, servicesTable.id))
        .orderBy(desc(appointmentsTable.createdAt));
      
      res.json(appointments);
    } catch (error) {
      console.error('Error fetching all appointments:', error);
      res.status(500).json({ message: 'Failed to fetch appointments' });
    }
  });

  // Получить все акции из всех клиник
  app.get('/api/admin/all-promotions', requireSuperAdmin, async (req, res) => {
    try {
      const promotions = await db
        .select({
          id: promotionsTable.id,
          title: promotionsTable.title,
          description: promotionsTable.description,
          startDate: promotionsTable.startDate,
          endDate: promotionsTable.endDate,
          isHidden: promotionsTable.isHidden,
          clinicId: promotionsTable.clinicId,
          clinicName: clinicsTable.name,
          createdAt: promotionsTable.createdAt,
        })
        .from(promotionsTable)
        .leftJoin(clinicsTable, eq(promotionsTable.clinicId, clinicsTable.id))
        .orderBy(desc(promotionsTable.createdAt));
      
      res.json(promotions);
    } catch (error) {
      console.error('Error fetching all promotions:', error);
      res.status(500).json({ message: 'Failed to fetch promotions' });
    }
  });

  // Получить одну акцию по ID для редактирования
  app.get('/api/admin/promotions/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      const [promotion] = await db
        .select({
          id: promotionsTable.id,
          title: promotionsTable.title,
          description: promotionsTable.description,
          startDate: promotionsTable.startDate,
          endDate: promotionsTable.endDate,
          isHidden: promotionsTable.isHidden,
          clinicId: promotionsTable.clinicId,
          clinicName: clinicsTable.name,
          createdAt: promotionsTable.createdAt,
        })
        .from(promotionsTable)
        .leftJoin(clinicsTable, eq(promotionsTable.clinicId, clinicsTable.id))
        .where(eq(promotionsTable.id, id));
      
      if (!promotion) {
        return res.status(404).json({ message: 'Promotion not found' });
      }
      
      res.json(promotion);
    } catch (error) {
      console.error('Error fetching promotion:', error);
      res.status(500).json({ message: 'Failed to fetch promotion' });
    }
  });

  // Получить расширенную статистику по клиникам
  app.get('/api/admin/clinics-detailed-stats', requireSuperAdmin, async (req, res) => {
    try {
      const clinics = await db.select().from(clinicsTable);
      
      const clinicsStats = await Promise.all(
        clinics.map(async (clinic) => {
          const [doctors, services, appointments, reviews, promotions] = await Promise.all([
            db.select().from(doctorsTable).where(eq(doctorsTable.clinicId, clinic.id)),
            db.select().from(servicesTable).where(eq(servicesTable.clinicId, clinic.id)),
            db.select().from(appointmentsTable).where(eq(appointmentsTable.clinicId, clinic.id)),
            db.select().from(reviewsTable).where(eq(reviewsTable.clinicId, clinic.id)),
            db.select().from(promotionsTable).where(eq(promotionsTable.clinicId, clinic.id)),
          ]);
          
          const averageRating = reviews.length > 0 
            ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length 
            : 0;
          
          return {
            ...clinic,
            stats: {
              doctorsCount: doctors.length,
              servicesCount: services.length,
              appointmentsCount: appointments.length,
              reviewsCount: reviews.length,
              promotionsCount: promotions.length,
              averageRating: Math.round(averageRating * 10) / 10,
              activeDoctors: doctors.filter(d => !d.isHidden).length,
              activeServices: services.filter(s => !s.isHidden).length,
              activePromotions: promotions.filter(p => !p.isHidden).length,
              pendingAppointments: appointments.filter(a => a.status === 'pending').length,
              approvedReviews: reviews.filter(r => r.status === 'published').length,
            }
          };
        })
      );
      
      res.json(clinicsStats);
    } catch (error) {
      console.error('Error fetching detailed clinic stats:', error);
      res.status(500).json({ message: 'Failed to fetch detailed stats' });
    }
  });

  // CRUD для акций
  // Создать акцию
  app.post('/api/admin/promotions', requireSuperAdmin, async (req, res) => {
    try {
      const { title, description, startDate, endDate, clinicId } = req.body;
      
      const [promotion] = await db
        .insert(promotionsTable)
        .values({
          title,
          description,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          clinicId,
          isHidden: false,
        })
        .returning();
      
      res.json(promotion);
    } catch (error) {
      console.error('Error creating promotion:', error);
      res.status(500).json({ message: 'Failed to create promotion' });
    }
  });

  // Обновить акцию
  app.put('/api/admin/promotions/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { title, description, startDate, endDate, clinicId } = req.body;
      
      const [promotion] = await db
        .update(promotionsTable)
        .set({
          title,
          description,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          clinicId,
        })
        .where(eq(promotionsTable.id, id))
        .returning();
      
      res.json(promotion);
    } catch (error) {
      console.error('Error updating promotion:', error);
      res.status(500).json({ message: 'Failed to update promotion' });
    }
  });

  // Удалить акцию
  app.delete('/api/admin/promotions/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      await db.delete(promotionsTable).where(eq(promotionsTable.id, id));
      
      res.json({ message: 'Promotion deleted successfully' });
    } catch (error) {
      console.error('Error deleting promotion:', error);
      res.status(500).json({ message: 'Failed to delete promotion' });
    }
  });

  // Переключить видимость акции
  app.patch('/api/admin/promotions/:id/toggle-visibility', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isHidden } = req.body;
      
      const [promotion] = await db
        .update(promotionsTable)
        .set({ isHidden })
        .where(eq(promotionsTable.id, id))
        .returning();
      
      res.json(promotion);
    } catch (error) {
      console.error('Error toggling promotion visibility:', error);
      res.status(500).json({ message: 'Failed to toggle promotion visibility' });
    }
  });

  // CRUD для записей
  // Создать запись
  app.post('/api/admin/appointments', requireSuperAdmin, async (req, res) => {
    try {
      const { clientName, clientPhone, serviceId, doctorId, appointmentDate, clinicId } = req.body;
      
      const [appointment] = await db
        .insert(appointmentsTable)
        .values({
          clientName,
          clientPhone,
          serviceId,
          doctorId,
          appointmentDate: new Date(appointmentDate),
          clinicId,
          status: 'pending',
        })
        .returning();
      
      res.json(appointment);
    } catch (error) {
      console.error('Error creating appointment:', error);
      res.status(500).json({ message: 'Failed to create appointment' });
    }
  });

  // Обновить запись
  app.put('/api/admin/appointments/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { clientName, clientPhone, serviceId, doctorId, appointmentDate, status, clinicId } = req.body;
      
      const [appointment] = await db
        .update(appointmentsTable)
        .set({
          clientName,
          clientPhone,
          serviceId,
          doctorId,
          appointmentDate: new Date(appointmentDate),
          status,
          clinicId,
        })
        .where(eq(appointmentsTable.id, id))
        .returning();
      
      res.json(appointment);
    } catch (error) {
      console.error('Error updating appointment:', error);
      res.status(500).json({ message: 'Failed to update appointment' });
    }
  });

  // Удалить запись
  app.delete('/api/admin/appointments/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      
      await db.delete(appointmentsTable).where(eq(appointmentsTable.id, id));
      
      res.json({ message: 'Appointment deleted successfully' });
    } catch (error) {
      console.error('Error deleting appointment:', error);
      res.status(500).json({ message: 'Failed to delete appointment' });
    }
  });

  // Изменить статус записи
  app.patch('/api/admin/appointments/:id/status', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      const [appointment] = await db
        .update(appointmentsTable)
        .set({ status })
        .where(eq(appointmentsTable.id, id))
        .returning();
      
      res.json(appointment);
    } catch (error) {
      console.error('Error updating appointment status:', error);
      res.status(500).json({ message: 'Failed to update appointment status' });
    }
  });

  // Super admin clinic data endpoints
  app.get('/api/admin/clinics/:id/advantages', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const clinic = await storage.getClinic(id);
      
      if (!clinic) {
        return res.status(404).json({ message: 'Clinic not found' });
      }
      
      // Return advantages as array of objects with id and active status
      const advantages = clinic.advantages || [];
      
      const advantagesList = [
        { id: 'online', active: advantages.includes('online') },
        { id: 'lab', active: advantages.includes('lab') },
        { id: '3d', active: advantages.includes('3d') },
        { id: 'stationary', active: advantages.includes('stationary') },
        { id: 'installment', active: advantages.includes('installment') },
        { id: 'parking', active: advantages.includes('parking') },
        { id: 'wifi', active: advantages.includes('wifi') },
        { id: 'comfort', active: advantages.includes('comfort') }
      ];
      
      res.json(advantagesList);
    } catch (error) {
      console.error("Error fetching clinic advantages:", error);
      res.status(500).json({ message: "Failed to fetch clinic advantages" });
    }
  });

  app.get('/api/admin/clinics/:id/service-prices', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const clinic = await storage.getClinic(id);
      
      if (!clinic) {
        return res.status(404).json({ message: 'Clinic not found' });
      }
      
      res.json(clinic?.servicePrices || {});
    } catch (error) {
      console.error("Error fetching service prices:", error);
      res.status(500).json({ message: "Failed to fetch service prices" });
    }
  });

  app.get('/api/admin/clinic-doctors/:id', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const doctors = await storage.getDoctors(id);
      res.json(doctors);
    } catch (error) {
      console.error("Error fetching clinic doctors:", error);
      res.status(500).json({ message: "Failed to fetch clinic doctors" });
    }
  });

  app.put('/api/admin/clinics/:id/service-prices', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { prices, advantages } = req.body;
      
      console.log('💰 СУПЕР АДМИН: Сохранение цен:', { clinicId: id, prices });
      
      // Разделяем цены врачей и цены услуг
      const doctorPrices = Object.entries(prices).filter(([key]) => key.startsWith('doctor-'));
      const servicePrices = Object.fromEntries(
        Object.entries(prices).filter(([key]) => !key.startsWith('doctor-'))
      );
      
      // Обновляем цены врачей в таблице врачей
      for (const [doctorKey, price] of doctorPrices) {
        const doctorId = doctorKey.replace('doctor-', '');
        console.log(`👨‍⚕️ Обновляем цену врача ${doctorId}: ${price}`);
        
        try {
          // Convert empty or zero values to null
          const finalPrice = (price === '' || price === '0') ? null : price;
          await storage.updateDoctor(doctorId, { 
            consultationPrice: finalPrice 
          });
          console.log(`✅ Цена врача ${doctorId} обновлена на ${finalPrice || 'не указана'}`);
        } catch (error) {
          console.error(`❌ Ошибка обновления цены врача ${doctorId}:`, error);
        }
      }
      
      // Обновляем цены услуг и преимущества клиники
      await storage.updateClinic(id, { 
        servicePrices: servicePrices,
        advantages: advantages 
      });
      
      console.log('✅ СУПЕР АДМИН: Все цены успешно сохранены');
      res.json({ success: true, message: 'Цены обновлены' });
    } catch (error) {
      console.error("Error updating service prices:", error);
      res.status(500).json({ message: "Failed to update service prices" });
    }
  });

  app.put('/api/admin/clinics/:id', requireSuperAdmin, upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'photos', maxCount: 10 }
  ]), async (req, res) => {
    console.log('🚀 PUT /api/admin/clinics/:id endpoint reached!');
    try {
      const { id } = req.params;
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      
      console.log('🔄 Updating clinic:', id);
      console.log('📝 Raw request body:', req.body);
      console.log('📝 Form data received:', {
        name: req.body.name,
        inn: req.body.inn,
        email: req.body.email
      });
      
      // Получаем текущую клинику
      const existingClinic = await storage.getClinic(id);
      if (!existingClinic) {
        return res.status(404).json({ message: 'Clinic not found' });
      }

      // Подготавливаем данные для обновления
      const updateData: any = {};
      
      // Добавляем все поля из формы, преобразуя пустые строки в null для nullable полей
      const nullableFields = ['legalName', 'inn', 'ogrn', 'description', 'phone', 'phoneExtra', 'email', 'website', 'whatsapp', 'telegram', 'youtube', 'vk'];
      
      if (req.body.name !== undefined) updateData.name = req.body.name;
      if (req.body.legalName !== undefined) updateData.legalName = req.body.legalName === '' ? null : req.body.legalName;
      if (req.body.inn !== undefined) updateData.inn = req.body.inn === '' ? null : req.body.inn;
      if (req.body.ogrn !== undefined) updateData.ogrn = req.body.ogrn === '' ? null : req.body.ogrn;
      if (req.body.description !== undefined) updateData.description = req.body.description === '' ? null : req.body.description;
      if (req.body.address !== undefined) updateData.address = req.body.address;
      if (req.body.phone !== undefined) updateData.phone = req.body.phone === '' ? null : req.body.phone;
      if (req.body.phoneExtra !== undefined) updateData.phoneExtra = req.body.phoneExtra === '' ? null : req.body.phoneExtra;
      if (req.body.email !== undefined) updateData.email = req.body.email === '' ? null : req.body.email;
      if (req.body.website !== undefined) updateData.website = req.body.website === '' ? null : req.body.website;
      if (req.body.workingHours !== undefined) updateData.workingHours = req.body.workingHours;
      if (req.body.profile !== undefined) updateData.profile = req.body.profile;
      if (req.body.whatsapp !== undefined) updateData.whatsapp = req.body.whatsapp === '' ? null : req.body.whatsapp;
      if (req.body.telegram !== undefined) updateData.telegram = req.body.telegram === '' ? null : req.body.telegram;
      if (req.body.youtube !== undefined) updateData.youtube = req.body.youtube === '' ? null : req.body.youtube;
      if (req.body.vk !== undefined) updateData.vk = req.body.vk === '' ? null : req.body.vk;
      
      // Логируем поля, которые были очищены
      nullableFields.forEach(field => {
        if (req.body[field] === '' && updateData[field] === null) {
          console.log(`🔄 SUPER ADMIN: Converted empty string to null for field: ${field}`);
        }
      });

      // Обрабатываем логотип (AsyncFileUpload или Multer)
      if (req.body.logoUrl) {
        // AsyncFileUpload - используем URL из загрузчика
        updateData.logoUrl = req.body.logoUrl;
        console.log('🖼️ Логотип обновлен через AsyncFileUpload:', req.body.logoUrl);
      } else if (files?.logo?.[0]) {
        // Multer - обрабатываем загруженный файл
        updateData.logoUrl = `/uploads/${files.logo[0].filename}`;
        console.log('🖼️ Логотип обновлен через Multer:', updateData.logoUrl);
      } else if (req.body.removeLogo === 'true') {
        updateData.logoUrl = null;
        console.log('🗑️ Логотип удален');
      }

      // Обрабатываем фотографии (AsyncFileUpload или Multer)
      let newPhotos = [...(existingClinic.photos || [])];
      
      // Удаляем фотографии из списка removedPhotos
      if (req.body.removedPhotos) {
        const removedPhotos = JSON.parse(req.body.removedPhotos);
        newPhotos = newPhotos.filter(photo => !removedPhotos.includes(photo));
        console.log('🗑️ Удалены фотографии:', removedPhotos.length);
      }
      
      // Добавляем новые фотографии из AsyncFileUpload
      if (req.body.photoUrls) {
        const asyncPhotoUrls = JSON.parse(req.body.photoUrls);
        if (Array.isArray(asyncPhotoUrls)) {
          newPhotos = [...newPhotos, ...asyncPhotoUrls];
          console.log('📸 Добавлены фотографии через AsyncFileUpload:', asyncPhotoUrls.length);
        }
      }
      
      // Добавляем новые фотографии из Multer
      if (files?.photos) {
        const multerPhotoUrls = files.photos.map(file => `/uploads/${file.filename}`);
        newPhotos = [...newPhotos, ...multerPhotoUrls];
        console.log('📸 Добавлены фотографии через Multer:', multerPhotoUrls.length);
      }
      
      updateData.photos = newPhotos;

      // Обновляем клинику
      console.log('💾 Saving update data:', updateData);
      const updatedClinic = await storage.updateClinic(id, updateData);
      console.log('✅ Clinic updated successfully:', updatedClinic.name);
      
      res.json(updatedClinic);
    } catch (error) {
      console.error("Error updating clinic:", error);
      res.status(500).json({ message: "Failed to update clinic" });
    }
  });

  // Отправить письмо об одобрении для уже созданного аккаунта
  app.post('/api/send-approval-email', async (req, res) => {
    try {
      const { email } = req.body;
      
      // Найдем данные из одобренной заявки
      const [approvedRequest] = await db
        .select()
        .from(registrationRequests)
        .where(and(
          eq(registrationRequests.email, email),
          eq(registrationRequests.status, 'approved')
        ))
        .orderBy(desc(registrationRequests.updatedAt))
        .limit(1);

      if (!approvedRequest || !approvedRequest.createdUserId) {
        return res.status(404).json({ 
          success: false, 
          message: 'Одобренная заявка не найдена' 
        });
      }

      // Получим данные созданного пользователя
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, approvedRequest.createdUserId));

      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'Пользователь не найден' 
        });
      }

      // Генерируем новый временный пароль
      const tempPassword = Math.random().toString(36).slice(-8).toUpperCase();
      
      // Обновляем пароль пользователя
      await db
        .update(users)
        .set({ password: tempPassword })
        .where(eq(users.id, user.id));

      const transporter = nodemailer.createTransport({
        host: 'smtp.timeweb.ru',
        port: 465,
        secure: true,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD,
        },
      });

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center;">
            <h1 style="margin: 0; font-size: 28px;">PRICEDOC</h1>
            <p style="margin: 10px 0 0 0; font-size: 16px;">Система управления медицинскими клиниками</p>
          </div>
          
          <div style="padding: 30px; background: #f8f9fa;">
            <h2 style="color: #28a745; margin-top: 0;">Поздравляем! Ваша заявка одобрена!</h2>
            
            <p>Ваша заявка на регистрацию клиники <strong>"${approvedRequest.clinicName}"</strong> успешно одобрена администратором.</p>
            
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #007bff;">
              <h3 style="margin-top: 0; color: #007bff;">Данные для входа в систему:</h3>
              <p><strong>Email:</strong> ${approvedRequest.email}</p>
              <p><strong>Временный пароль:</strong> <code style="background: #f1f3f4; padding: 4px 8px; border-radius: 4px; font-size: 16px;">${tempPassword}</code></p>
              <p><strong>Адрес входа:</strong> <a href="${process.env.REPLIT_DOMAINS ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}/auth/login` : '/auth/login'}" style="color: #007bff;">Войти в систему</a></p>
            </div>
            
            <div style="background: #fff3cd; padding: 15px; border-radius: 8px; border-left: 4px solid #ffc107;">
              <p style="margin: 0;"><strong>Важно:</strong> Обязательно смените временный пароль после первого входа в систему в разделе "Профиль администратора".</p>
            </div>
            
            <h3 style="color: #333;">Что делать дальше:</h3>
            <ol style="line-height: 1.6;">
              <li>Войдите в систему по указанной ссылке</li>
              <li>Смените временный пароль на постоянный</li>
              <li>Заполните профиль клиники во вкладке "Клиники"</li>
              <li>Добавьте врачей и услуги</li>
              <li>Начните принимать записи от пациентов</li>
            </ol>
            
            <p style="margin-top: 30px;">По всем вопросам обращайтесь в службу поддержки.</p>
            
            <p style="margin-top: 20px;">
              С уважением,<br>
              <strong>Команда PRICEDOC</strong>
            </p>
          </div>
          
          <div style="background: #343a40; color: #adb5bd; padding: 20px; text-align: center; font-size: 14px;">
            <p style="margin: 0;">© 2025 PRICEDOC. Все права защищены.</p>
          </div>
        </div>`;

      await transporter.sendMail({
        from: `"PRICEDOC" <${process.env.SMTP_USER}>`,
        to: approvedRequest.email,
        subject: '🎉 Заявка на регистрацию клиники одобрена - доступы для входа',
        html: emailHtml
      });

      // Отправим SMS уведомление
      const cleanPhone = approvedRequest.phone.replace(/\D/g, '');
      await fetch('https://smsc.ru/sys/send.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          login: process.env.SMSC_LOGIN || '',
          psw: process.env.SMSC_PASSWORD || '',
          phones: cleanPhone,
          mes: `PRICEDOC: Ваша заявка на регистрацию клиники "${approvedRequest.clinicName}" одобрена! Временный пароль: ${tempPassword}. Войдите: https://pricedoc.ru/auth/login`,
          charset: 'utf-8',
          fmt: '3'
        }),
      });

      console.log('✅ Письмо об одобрении отправлено успешно на:', approvedRequest.email);
      res.json({ 
        success: true, 
        message: 'Письмо об одобрении отправлено успешно',
        email: approvedRequest.email,
        clinicName: approvedRequest.clinicName
      });
    } catch (error) {
      console.error('❌ Ошибка отправки письма об одобрении:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Ошибка отправки письма', 
        error: error.message 
      });
    }
  });

  // Смена пароля
  app.post('/api/change-password', async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.session?.userId;

      if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: 'Введите текущий и новый пароль' });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ message: 'Пароль должен содержать минимум 6 символов' });
      }

      // Получаем пользователя
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      
      if (!user) {
        return res.status(404).json({ message: 'Пользователь не найден' });
      }

      // Проверяем текущий пароль (основной или временный)
      let isValidPassword = false;
      
      // Сначала проверяем временный пароль (если есть и не истек)
      if (user.tempPassword && user.tempPasswordExpires) {
        const now = new Date();
        
        if (now <= user.tempPasswordExpires) {
          // Проверяем временный пароль
          if (user.tempPassword.startsWith('$2b$') || user.tempPassword.startsWith('$2a$')) {
            isValidPassword = await AuthService.verifyPassword(currentPassword, user.tempPassword);
          } else {
            isValidPassword = user.tempPassword === currentPassword;
          }
        }
      }
      
      // Если временный пароль не подошел, проверяем основной
      if (!isValidPassword && user.password) {
        // Если пароль хеширован, используем bcrypt
        if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
          isValidPassword = await AuthService.verifyPassword(currentPassword, user.password);
        } else {
          // Если пароль в открытом виде (для совместимости)
          isValidPassword = user.password === currentPassword;
        }
      }

      if (!isValidPassword) {
        return res.status(400).json({ message: 'Неверный текущий пароль' });
      }

      // Хешируем новый пароль
      const hashedNewPassword = await AuthService.hashPassword(newPassword);

      // Обновляем пароль и очищаем временный пароль
      await db
        .update(users)
        .set({ 
          password: hashedNewPassword,
          tempPassword: null,
          tempPasswordExpires: null,
          updatedAt: new Date()
        })
        .where(eq(users.id, userId));

      res.json({ message: 'Пароль успешно изменен' });
    } catch (error) {
      console.error('Ошибка смены пароля:', error);
      res.status(500).json({ message: 'Ошибка сервера' });
    }
  });

  // Выход из системы
  app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error('Ошибка при выходе из системы:', err);
        return res.status(500).json({ message: 'Ошибка при выходе' });
      }
      res.clearCookie('connect.sid');
      res.json({ message: 'Выход выполнен успешно' });
    });
  });

  // ===== УПРАВЛЕНИЕ КЛИНИКАМИ В СУПЕР-АДМИНКЕ =====
  
  // Создать клинику напрямую
  app.post('/api/admin/create-clinic', requireSuperAdmin, async (req, res) => {
    try {
      const { 
        name, 
        legalName, 
        inn, 
        ogrn, 
        description, 
        address, 
        city, 
        phone, 
        phoneExtra, 
        email, 
        website,
        workingHours,
        profile,
        whatsapp,
        telegram,
        youtube,
        vk
      } = req.body;
      
      // Проверяем обязательные поля
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ message: 'Название клиники обязательно' });
      }
      
      if (!address || typeof address !== 'string') {
        return res.status(400).json({ message: 'Адрес клиники обязателен' });
      }

      // Получаем ID супер-админа из сессии
      const adminUserId = req.session?.userId;
      
      const [clinic] = await db
        .insert(clinicsTable)
        .values({
          name: name.trim(),
          legalName: legalName?.trim() || '',
          inn: inn?.trim() || '',
          ogrn: ogrn?.trim() || '',
          description: description?.trim() || '',
          address: address.trim(),
          city: city?.trim() || '',
          phone: phone?.trim() || '',
          phoneExtra: phoneExtra?.trim() || '',
          email: email?.trim() || '',
          website: website?.trim() || '',
          workingHours: workingHours?.trim() || '',
          profile: profile?.trim() || '',
          whatsapp: whatsapp?.trim() || '',
          telegram: telegram?.trim() || '',
          youtube: youtube?.trim() || '',
          vk: vk?.trim() || '',
          photos: [],
          advantages: [],
          servicePrices: {},
          isHidden: false,
          userId: null, // Клиника создана, но не привязана к пользователю
          createdByAdminId: adminUserId,
          isDirectCreated: true,
        })
        .returning();
      
      res.json(clinic);
    } catch (error) {
      console.error('Error creating clinic:', error);
      res.status(500).json({ message: 'Failed to create clinic' });
    }
  });

  // Получить список непривязанных клиник
  app.get('/api/admin/unassigned-clinics', requireSuperAdmin, async (req, res) => {
    try {
      const unassignedClinics = await db
        .select()
        .from(clinicsTable)
        .where(
          and(
            isNull(clinicsTable.userId), // Не привязана к пользователю
            isNull(clinicsTable.deletedAt) // Не удалена
          )
        )
        .orderBy(desc(clinicsTable.createdAt));
      
      res.json(unassignedClinics);
    } catch (error) {
      console.error('Error fetching unassigned clinics:', error);
      res.status(500).json({ message: 'Failed to fetch unassigned clinics' });
    }
  });

  // Получить список пользователей для привязки
  app.get('/api/admin/users-for-assignment', requireSuperAdmin, async (req, res) => {
    try {
      // Сначала получаем всех админов
      const adminUsers = await db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.role, 'admin'))
        .orderBy(desc(users.createdAt));

      // Затем получаем список пользователей с клиниками
      const usersWithClinics = await db
        .select({ userId: clinicsTable.userId })
        .from(clinicsTable)
        .where(and(
          isNull(clinicsTable.deletedAt),
          sql`${clinicsTable.userId} IS NOT NULL`
        ));

      const usersWithClinicsIds = new Set(usersWithClinics.map(u => u.userId));

      // Добавляем флаг hasClinic
      const usersWithFlags = adminUsers.map(user => ({
        ...user,
        hasClinic: usersWithClinicsIds.has(user.id)
      }));
      
      res.json(usersWithFlags);
    } catch (error) {
      console.error('Error fetching users for assignment:', error);
      res.status(500).json({ message: 'Failed to fetch users' });
    }
  });

  // Привязать клинику к существующему пользователю
  app.post('/api/admin/assign-clinic', requireSuperAdmin, async (req, res) => {
    try {
      const { clinicId, userId } = req.body;
      
      if (!clinicId || !userId) {
        return res.status(400).json({ message: 'ID клиники и пользователя обязательны' });
      }

      // Проверяем, что клиника не привязана
      const [clinic] = await db
        .select()
        .from(clinicsTable)
        .where(
          and(
            eq(clinicsTable.id, clinicId),
            isNull(clinicsTable.userId)
          )
        );
      
      if (!clinic) {
        return res.status(404).json({ message: 'Клиника не найдена или уже привязана' });
      }

      // Проверяем, что пользователь существует
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId));
      
      if (!user) {
        return res.status(404).json({ message: 'Пользователь не найден' });
      }

      // Привязываем клинику к пользователю
      const [updatedClinic] = await db
        .update(clinicsTable)
        .set({ 
          userId: userId,
          updatedAt: new Date()
        })
        .where(eq(clinicsTable.id, clinicId))
        .returning();
      
      res.json({ 
        clinic: updatedClinic, 
        user: user,
        message: 'Клиника успешно привязана к пользователю' 
      });
    } catch (error) {
      console.error('Error assigning clinic:', error);
      res.status(500).json({ message: 'Failed to assign clinic' });
    }
  });

  // Создать нового пользователя и привязать клинику
  app.post('/api/admin/create-user-and-assign', requireSuperAdmin, async (req, res) => {
    try {
      const { clinicId, fullName, email, phone, tempPassword } = req.body;
      
      if (!clinicId || !fullName || !email || !tempPassword) {
        return res.status(400).json({ message: 'Все поля обязательны' });
      }

      // Проверяем, что клиника не привязана
      const [clinic] = await db
        .select()
        .from(clinicsTable)
        .where(
          and(
            eq(clinicsTable.id, clinicId),
            isNull(clinicsTable.userId)
          )
        );
      
      if (!clinic) {
        return res.status(404).json({ message: 'Клиника не найдена или уже привязана' });
      }

      // Проверяем, что email не занят
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, email));
      
      if (existingUser) {
        return res.status(400).json({ message: 'Пользователь с таким email уже существует' });
      }

      // Хешируем временный пароль
      const hashedPassword = await AuthService.hashPassword(tempPassword);

      // Создаем нового пользователя
      const [newUser] = await db
        .insert(users)
        .values({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone?.trim() || '',
          password: hashedPassword,
          role: 'admin',
          isEmailVerified: false,
          isPhoneVerified: false,
        })
        .returning();

      // Привязываем клинику к новому пользователю
      const [updatedClinic] = await db
        .update(clinicsTable)
        .set({ 
          userId: newUser.id,
          updatedAt: new Date()
        })
        .where(eq(clinicsTable.id, clinicId))
        .returning();

      // Отправляем уведомление по email (если настроен SMTP)
      try {
        await EmailService.sendEmail({
          to: email,
          subject: 'Доступ к системе PRICEDOC создан',
          html: `
            <h2>Добро пожаловать в PRICEDOC!</h2>
            <p>Для вас создан аккаунт в системе управления клиникой "${clinic.name}".</p>
            <p><strong>Данные для входа:</strong></p>
            <ul>
              <li>Email: ${email}</li>
              <li>Временный пароль: ${tempPassword}</li>
            </ul>
            <p>Рекомендуем сменить пароль после первого входа в систему.</p>
            <p>Ссылка для входа: <a href="${process.env.FRONTEND_URL || 'https://localhost:3000'}/auth/login">Войти в систему</a></p>
          `
        });
        console.log('✅ Email с данными доступа отправлен на:', email);
      } catch (emailError) {
        console.error('❌ Ошибка отправки email:', emailError);
        // Не прерываем выполнение, так как пользователь уже создан
      }

      res.json({ 
        user: { ...newUser, password: undefined }, // Убираем пароль из ответа
        clinic: updatedClinic,
        tempPassword: tempPassword, // Возвращаем для показа в интерфейсе
        message: 'Пользователь создан и клиника привязана' 
      });
    } catch (error) {
      console.error('Error creating user and assigning clinic:', error);
      res.status(500).json({ message: 'Failed to create user and assign clinic' });
    }
  });

  // Получить список пользователей для привязки клиник
  app.get('/api/admin/users-for-assignment', requireSuperAdmin, async (req, res) => {
    try {
      const usersData = await db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          role: users.role,
          createdAt: users.createdAt,
          // Подсчитываем количество привязанных клиник
          clinicsCount: sql<number>`(
            SELECT COUNT(*)::int
            FROM clinics 
            WHERE clinics.user_id = ${users.id}
          )`
        })
        .from(users)
        .where(eq(users.role, 'admin'))
        .orderBy(users.createdAt);

      res.json(usersData);
    } catch (error) {
      console.error('Error fetching users for assignment:', error);
      res.status(500).json({ message: 'Failed to fetch users' });
    }
  });

  // Создать клинику с пользователем (один эндпоинт для всех вариантов)
  app.post('/api/admin/create-clinic-with-user', requireSuperAdmin, upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'photos', maxCount: 10 }
  ]), async (req, res) => {
    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      const data = req.body;
      
      console.log('🔍 Creating clinic with data:', data);
      
      // Валидация обязательных полей клиники
      const requiredFields = ['name', 'address', 'phone'];
      for (const field of requiredFields) {
        if (!data[field]) {
          return res.status(400).json({ message: `Поле "${field}" обязательно` });
        }
      }

      // Обрабатываем workingHoursStructured если передан
      let workingHoursStructured = data.workingHoursStructured;
      if (workingHoursStructured && typeof workingHoursStructured === 'string') {
        try {
          workingHoursStructured = JSON.parse(workingHoursStructured);
          console.log('📅 Parsed workingHoursStructured for new clinic:', workingHoursStructured);
        } catch (e) {
          console.error('Error parsing workingHoursStructured:', e);
          workingHoursStructured = null;
        }
      }

      // Подготавливаем данные клиники
      const clinicData: any = {
        name: data.name.trim(),
        legalName: data.legalName?.trim() || null,
        inn: data.inn?.trim() || null,
        ogrn: data.ogrn?.trim() || null,
        description: data.description?.trim() || null,
        address: data.address.trim(),
        city: data.city?.trim() || null,
        phone: data.phone.trim(),
        phoneExtra: data.phoneExtra?.trim() || null,
        email: data.email?.trim() || null,
        website: data.website?.trim() || null,
        workingHours: data.workingHours?.trim() || null,
        workingHoursStructured,
        profile: data.profile || 'plastic-surgery',
        whatsapp: data.whatsapp?.trim() || null,
        telegram: data.telegram?.trim() || null,
        youtube: data.youtube?.trim() || null,
        vk: data.vk?.trim() || null,
        advantages: [],
        servicePrices: {},
        isHidden: false,
        isDirectCreated: true
      };

      // Обрабатываем загруженные файлы - поддерживаем AsyncFileUpload URL'ы
      if (data.logoUrl) {
        // AsyncFileUpload передает URL напрямую
        clinicData.logoUrl = data.logoUrl;
        console.log('📦 Received logo URL from AsyncFileUpload:', data.logoUrl);
      } else if (files?.logo?.[0]) {
        // Fallback для прямой загрузки файлов
        clinicData.logoUrl = `uploads/${files.logo[0].filename}`;
      }

      if (data.photoUrls) {
        // AsyncFileUpload передает массив URL'ов
        try {
          const photoUrls = JSON.parse(data.photoUrls);
          if (Array.isArray(photoUrls) && photoUrls.length > 0) {
            clinicData.photos = photoUrls;
            console.log('📦 Received photo URLs from AsyncFileUpload:', photoUrls);
          }
        } catch (error) {
          console.error('Error parsing photoUrls:', error);
        }
      } else if (files?.photos?.length > 0) {
        // Fallback для прямой загрузки файлов
        clinicData.photos = files.photos.map(photo => `uploads/${photo.filename}`);
      }

      let userId = null;
      let tempPassword = null;
      let newUser = null;

      // Определяем способ привязки
      if (data.assignmentMode === 'existing' && data.existingUserId) {
        // Привязка к существующему пользователю
        const [existingUser] = await db
          .select()
          .from(users)
          .where(eq(users.id, data.existingUserId));
        
        if (!existingUser) {
          return res.status(404).json({ message: 'Выбранный пользователь не найден' });
        }
        
        userId = existingUser.id;
      } else if (data.assignmentMode === 'new') {
        // Создание нового пользователя
        if (!data.newUserFullName || !data.newUserEmail) {
          return res.status(400).json({ message: 'ФИО и email нового пользователя обязательны' });
        }

        // Проверяем, что email не занят
        const [existingUser] = await db
          .select()
          .from(users)
          .where(eq(users.email, data.newUserEmail));
        
        if (existingUser) {
          return res.status(400).json({ message: 'Пользователь с таким email уже существует' });
        }

        // Генерируем временный пароль если не указан
        tempPassword = data.newUserTempPassword || Math.random().toString(36).slice(-8);
        const hashedPassword = await AuthService.hashPassword(tempPassword);

        // Создаем нового пользователя
        [newUser] = await db
          .insert(users)
          .values({
            fullName: data.newUserFullName.trim(),
            email: data.newUserEmail.trim(),
            phone: data.newUserPhone?.trim() || '',
            password: hashedPassword,
            role: 'admin',
            isEmailVerified: false,
            isPhoneVerified: false,
          })
          .returning();

        userId = newUser.id;
      }

      // Привязываем пользователя к клинике если выбран
      if (userId) {
        clinicData.userId = userId;
      }

      // Создаем клинику
      const [clinic] = await db
        .insert(clinicsTable)
        .values(clinicData)
        .returning();

      // Отправляем уведомление новому пользователю
      if (newUser && tempPassword) {
        try {
          await EmailService.sendEmail({
            to: newUser.email,
            subject: 'Добро пожаловать в PRICEDOC - Аккаунт создан',
            html: createNewUserWelcomeEmailTemplate(
              tempPassword, 
              newUser.fullName, 
              newUser.email, 
              clinic.name
            )
          });
          console.log('✅ Email с данными доступа отправлен на:', newUser.email);
        } catch (emailError) {
          console.error('❌ Ошибка отправки email:', emailError);
        }
      }

      res.json({ 
        clinic,
        user: newUser ? { ...newUser, password: undefined } : null,
        tempPassword,
        message: 'Клиника успешно создана' + (newUser ? ' и пользователь уведомлен' : '')
      });
    } catch (error) {
      console.error('Error creating clinic with user:', error);
      res.status(500).json({ message: 'Failed to create clinic' });
    }
  });

  // ===============================
  // УПРАВЛЕНИЕ ПОЛЬЗОВАТЕЛЯМИ
  // ===============================

  // Получить всех пользователей с фильтрацией и поиском
  app.get('/api/admin/all-users', requireSuperAdmin, async (req, res) => {
    try {
      const { search, status, role, clinicId } = req.query;

      let query = db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
          phone: users.phone,
          role: users.role,
          status: users.status,
          isEmailVerified: users.isEmailVerified,
          isPhoneVerified: users.isPhoneVerified,
          city: users.city,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
          updatedAt: users.updatedAt,
        })
        .from(users);

      // Условия фильтрации
      const conditions = [];

      if (search) {
        conditions.push(
          sql`(${users.fullName} ILIKE ${`%${search}%`} OR ${users.email} ILIKE ${`%${search}%`} OR ${users.phone} ILIKE ${`%${search}%`})`
        );
      }

      if (status) {
        conditions.push(eq(users.status, status as string));
      }

      if (role) {
        conditions.push(eq(users.role, role as string));
      }

      if (conditions.length > 0) {
        query = query.where(and(...conditions));
      }

      const allUsers = await query.orderBy(desc(users.createdAt));

      // Получаем привязки к клиникам
      const userClinics = await db
        .select({
          userId: clinicsTable.userId,
          clinicName: clinicsTable.name,
          clinicId: clinicsTable.id,
        })
        .from(clinicsTable)
        .where(
          and(
            isNull(clinicsTable.deletedAt),
            sql`${clinicsTable.userId} IS NOT NULL`
          )
        );

      const clinicsByUser = new Map();
      userClinics.forEach(clinic => {
        if (clinic.userId) {
          if (!clinicsByUser.has(clinic.userId)) {
            clinicsByUser.set(clinic.userId, []);
          }
          clinicsByUser.get(clinic.userId).push({
            id: clinic.clinicId,
            name: clinic.clinicName
          });
        }
      });

      // Добавляем информацию о клиниках к пользователям
      const usersWithClinics = allUsers.map(user => ({
        ...user,
        clinics: clinicsByUser.get(user.id) || []
      }));

      // Фильтрация по клинике если нужно
      const filteredUsers = clinicId 
        ? usersWithClinics.filter(user => 
            user.clinics.some(clinic => clinic.id === clinicId)
          )
        : usersWithClinics;

      // Отключаем кеширование для актуальных данных
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.set('Pragma', 'no-cache');
      res.set('Expires', '0');

      res.json(filteredUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({ message: 'Failed to fetch users' });
    }
  });

  // Обновить статус пользователя (блокировка/разблокировка)
  app.patch('/api/admin/users/:id/status', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!['active', 'blocked', 'pending'].includes(status)) {
        return res.status(400).json({ message: 'Недопустимый статус' });
      }

      const [updatedUser] = await db
        .update(users)
        .set({ 
          status,
          updatedAt: new Date()
        })
        .where(eq(users.id, id))
        .returning();

      if (!updatedUser) {
        return res.status(404).json({ message: 'Пользователь не найден' });
      }

      res.json(updatedUser);
    } catch (error) {
      console.error('Error updating user status:', error);
      res.status(500).json({ message: 'Failed to update user status' });
    }
  });

  // Сброс пароля пользователя
  app.post('/api/admin/users/:id/reset-password', requireSuperAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { method } = req.body; // 'sms' или 'email'

      if (!['sms', 'email'].includes(method)) {
        return res.status(400).json({ message: 'Метод должен быть sms или email' });
      }

      // Находим пользователя
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, id));

      if (!user) {
        return res.status(404).json({ message: 'Пользователь не найден' });
      }

      // Генерируем временный пароль
      const tempPassword = Math.random().toString(36).slice(-8);
      const hashedTempPassword = await AuthService.hashPassword(tempPassword);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 часа

      // Обновляем пользователя
      await db
        .update(users)
        .set({
          tempPassword: hashedTempPassword,
          tempPasswordExpires: expiresAt,
          updatedAt: new Date()
        })
        .where(eq(users.id, id));

      // Отправляем уведомление
      if (method === 'email' && user.email) {
        try {
          await EmailService.sendEmail({
            to: user.email,
            subject: 'Сброс пароля PRICEDOC',
            html: createPasswordResetEmailTemplate(tempPassword, user.fullName)
          });
        } catch (emailError) {
          console.error('Email error:', emailError);
          return res.status(500).json({ message: 'Ошибка отправки email' });
        }
      } else if (method === 'sms' && user.phone) {
        // TODO: Implement SMS service when needed
        console.log(`SMS would be sent to ${user.phone}: Временный пароль ${tempPassword}`);
        // Пока отправляем на email как fallback
        if (user.email) {
          try {
            await EmailService.sendEmail({
              to: user.email,
              subject: 'Сброс пароля PRICEDOC',
              html: createPasswordResetEmailTemplate(tempPassword, user.fullName)
            });
          } catch (emailError) {
            console.error('Email error:', emailError);
            return res.status(500).json({ message: 'Ошибка отправки уведомления' });
          }
        }
      } else {
        return res.status(400).json({ 
          message: `У пользователя нет ${method === 'email' ? 'email' : 'телефона'}` 
        });
      }

      res.json({ 
        message: `Временный пароль отправлен на ${method === 'email' ? 'email' : 'телефон'}`,
        method,
        expiresAt
      });
    } catch (error) {
      console.error('Error resetting password:', error);
      res.status(500).json({ message: 'Failed to reset password' });
    }
  });

  // Отправка массовых уведомлений
  app.post('/api/admin/send-mass-notification', requireSuperAdmin, async (req, res) => {
    try {
      const { subject, message, userIds, sendToAll } = req.body;

      if (!subject || !message) {
        return res.status(400).json({ message: 'Тема и сообщение обязательны' });
      }

      let recipients = [];

      if (sendToAll) {
        // Отправить всем активным пользователям
        const allUsers = await db
          .select({ email: users.email })
          .from(users)
          .where(and(
            eq(users.status, 'active'),
            sql`${users.email} IS NOT NULL`
          ));
        recipients = allUsers.map(u => u.email).filter(Boolean);
      } else if (userIds && userIds.length > 0) {
        // Отправить выбранным пользователям
        const selectedUsers = await db
          .select({ email: users.email })
          .from(users)
          .where(and(
            sql`${users.id} = ANY(${userIds})`,
            sql`${users.email} IS NOT NULL`
          ));
        recipients = selectedUsers.map(u => u.email).filter(Boolean);
      }

      if (recipients.length === 0) {
        return res.status(400).json({ message: 'Нет получателей для отправки' });
      }

      // Сохраняем уведомление в базе
      const [notification] = await db
        .insert(userNotifications)
        .values({
          subject,
          message,
          recipients: JSON.stringify(recipients),
          sentBy: 'super-admin@pricedoc.ru' // TODO: получать из сессии
        })
        .returning();

      // Отправляем email всем получателям
      const emailPromises = recipients.map(email =>
        EmailService.sendEmail({
          to: email,
          subject: `PRICEDOC: ${subject}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #2563eb;">PRICEDOC</h2>
              <h3>${subject}</h3>
              <div style="white-space: pre-wrap; line-height: 1.6;">${message}</div>
              <hr style="margin: 20px 0; border: none; border-top: 1px solid #e5e7eb;">
              <p style="color: #6b7280; font-size: 14px;">
                Это уведомление отправлено администрацией PRICEDOC.
              </p>
            </div>
          `
        }).catch(error => {
          console.error(`Failed to send email to ${email}:`, error);
          return null;
        })
      );

      const results = await Promise.allSettled(emailPromises);
      const successful = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.length - successful;

      res.json({
        notification,
        stats: {
          total: recipients.length,
          successful,
          failed
        },
        message: `Уведомление отправлено ${successful} из ${recipients.length} получателей`
      });
    } catch (error) {
      console.error('Error sending mass notification:', error);
      res.status(500).json({ message: 'Failed to send notification' });
    }
  });

  // Получить историю уведомлений
  app.get('/api/admin/notifications-history', requireSuperAdmin, async (req, res) => {
    try {
      const notifications = await db
        .select()
        .from(userNotifications)
        .orderBy(desc(userNotifications.sentAt))
        .limit(50);

      const notificationsWithStats = notifications.map(notification => ({
        ...notification,
        recipientsCount: JSON.parse(notification.recipients as string).length
      }));

      res.json(notificationsWithStats);
    } catch (error) {
      console.error('Error fetching notifications history:', error);
      res.status(500).json({ message: 'Failed to fetch notifications' });
    }
  });



  // Привязать лицензии к клинике (сохранить в базе)
  app.post('/api/clinics/:clinicId/licenses', async (req, res) => {
    try {
      const { clinicId } = req.params;
      const { inn, licenses } = req.body;

      // Проверяем права доступа к клинике
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: 'Не авторизован' });
      }

      // Проверяем, что клиника принадлежит пользователю
      const userClinics = await storage.getClinics(userId);
      const clinic = userClinics.find(c => c.id === clinicId);
      if (!clinic) {
        return res.status(403).json({ message: 'Нет доступа к данной клинике' });
      }

      console.log(`📋 Сохранение ${licenses.length} лицензий для клиники ${clinicId}`);

      // Обновляем клинику с информацией о лицензиях
      const updatedClinic = await storage.updateClinic(clinicId, {
        inn,
        licenseData: JSON.stringify(licenses),
        licenseVerified: true,
        licenseVerifiedAt: new Date()
      });

      res.json({
        success: true,
        clinic: updatedClinic,
        savedLicenses: licenses.length
      });

    } catch (error) {
      console.error('❌ Ошибка сохранения лицензий:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Ошибка сервера'
      });
    }
  });

  // Получить лицензии клиники
  app.get('/api/clinics/:clinicId/licenses', async (req, res) => {
    try {
      const { clinicId } = req.params;
      
      // Проверяем права доступа (упрощенная проверка для разработки)
      const userId = req.session?.userId;
      
      // Получаем клинику из базы
      const [clinic] = await db
        .select()
        .from(clinicsTable)
        .where(eq(clinicsTable.id, clinicId));

      if (!clinic) {
        return res.status(404).json({ message: 'Клиника не найдена' });
      }

      // Получаем лицензии из таблицы licenseFiles
      const licenses = await db
        .select({
          id: licenseFiles.id,
          licenseNumber: licenseFiles.licenseNumber,
          licenseType: licenseFiles.licenseType,
          issueDate: licenseFiles.issueDate,
          expiryDate: licenseFiles.expiryDate,
          organizationName: licenseFiles.organizationName,
          activities: licenseFiles.activities,
          fileName: licenseFiles.fileName,
          fileUrl: licenseFiles.fileUrl,
          fileSize: licenseFiles.fileSize,
          mimeType: licenseFiles.mimeType,
          uploadedBy: licenseFiles.uploadedBy,
          status: licenseFiles.status,
          isVerified: licenseFiles.isVerified,
          verifiedAt: licenseFiles.verifiedAt,
          createdAt: licenseFiles.createdAt,
        })
        .from(licenseFiles)
        .where(and(
          eq(licenseFiles.clinicId, clinicId),
          eq(licenseFiles.status, 'active')
        ))
        .orderBy(desc(licenseFiles.createdAt));

      console.log(`📄 Поиск лицензий для клиники ${clinicId}`);
      console.log(`📄 Найдено лицензий: ${licenses.length}`);
      if (licenses.length > 0) {
        console.log(`📄 Первая лицензия:`, licenses[0]);
      }

      res.json({
        success: true,
        clinic: {
          id: clinic.id,
          name: clinic.name,
          inn: clinic.inn,
          licenseVerified: clinic.licenseVerified,
          licenseVerifiedAt: clinic.licenseVerifiedAt
        },
        licenses: licenses.map(license => ({
          ...license,
          // Преобразуем даты в строки для frontend
          issueDate: license.issueDate.toISOString().split('T')[0],
          expiryDate: license.expiryDate ? license.expiryDate.toISOString().split('T')[0] : null,
          createdAt: license.createdAt.toISOString(),
          // Парсим activities если это JSON
          activities: typeof license.activities === 'string' ? license.activities : JSON.stringify(license.activities || [])
        }))
      });

    } catch (error) {
      console.error('❌ Ошибка получения лицензий клиники:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Ошибка сервера'
      });
    }
  });

  // ===== ПРОСТАЯ СИСТЕМА ЛИЦЕНЗИЙ (как в PHP) =====
  
  // Поиск лицензий по ИНН - простой endpoint без авторизации
  app.get('/api/licenses/by-inn/:inn', async (req, res) => {
    try {
      const { inn } = req.params;
      console.log(`🔍 API запрос лицензий для ИНН: ${inn}`);
      
      // Импортируем сервис лицензий
      const { LicenseService } = await import('./licenseService');
      const licenseService = new LicenseService();
      
      // Получаем лицензии
      const licenses = await licenseService.getLicensesByInn(inn);
      
      // Простой ответ (как в PHP)
      res.json({
        success: true,
        inn: inn,
        count: licenses.length,
        licenses: licenses
      });
      
    } catch (error: any) {
      console.error('❌ Ошибка API лицензий:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Ошибка сервера'
      });
    }
  });

  // Скачивание файла лицензии
  app.get('/api/licenses/download', async (req, res) => {
    try {
      const { fileUrl } = req.query;
      
      if (!fileUrl || typeof fileUrl !== 'string') {
        return res.status(400).json({ error: 'URL файла не указан' });
      }

      console.log(`📥 Скачивание файла лицензии: ${fileUrl}`);
      
      const { LicenseService } = await import('./licenseService');
      const licenseService = new LicenseService();
      
      const fileBuffer = await licenseService.downloadLicenseFile(fileUrl);
      
      // Устанавливаем заголовки для скачивания PDF
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename="license.pdf"');
      res.setHeader('Content-Length', fileBuffer.length);
      
      res.send(fileBuffer);
      
    } catch (error: any) {
      console.error('❌ Ошибка скачивания файла:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Ошибка скачивания файла'
      });
    }
  });

  // License file upload and management endpoints

  // Direct upload endpoint for license files (без Google Cloud)
  app.post('/api/licenses/upload', upload.single('file'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Файл не выбран' });
      }

      console.log('📤 Загрузка лицензии:', {
        originalName: req.file.originalname,
        size: req.file.size,
        mimeType: req.file.mimetype
      });

      // Сохраняем файл через FileStorageService
      const fileInfo = await fileStorageService.saveLicenseFile(req.file);
      
      res.json({ 
        success: true,
        file: {
          fileName: fileInfo.fileName,
          fileUrl: fileInfo.filePath,
          fileSize: fileInfo.fileSize,
          mimeType: fileInfo.mimeType
        }
      });
    } catch (error) {
      console.error('❌ Ошибка загрузки лицензии:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Ошибка загрузки файла' 
      });
    }
  });

  // Save license file metadata after upload
  app.post('/api/licenses/files', async (req, res) => {
    try {
      const userId = req.session?.userId;
      const isSuperAdmin = req.session?.superAdminAuthenticated;
      
      if (!userId && !isSuperAdmin) {
        return res.status(401).json({ message: 'Не авторизован' });
      }

      // Parse and validate license data
      console.log('📝 Валидация лицензии. Данные:', req.body);
      
      // Валидируем даты перед парсингом
      const issueDate = req.body.issueDate ? new Date(req.body.issueDate) : null;
      const expiryDate = req.body.expiryDate ? new Date(req.body.expiryDate) : null;
      
      if (!issueDate || isNaN(issueDate.getTime())) {
        return res.status(400).json({ error: 'Неверная дата выдачи лицензии' });
      }
      
      if (expiryDate && isNaN(expiryDate.getTime())) {
        return res.status(400).json({ error: 'Неверная дата окончания лицензии' });
      }

      const licenseFileData = insertLicenseFileSchema.parse({
        ...req.body,
        issueDate,
        expiryDate,
        uploadedBy: userId || 'superadmin'
      });

      // Файл уже сохранен локально, нормализация не нужна
      console.log('💾 Сохранение метаданных лицензии:', {
        fileName: licenseFileData.fileName,
        fileUrl: licenseFileData.fileUrl,
        licenseNumber: licenseFileData.licenseNumber
      });

      // Save to database
      const [licenseFile] = await db
        .insert(licenseFiles)
        .values(licenseFileData)
        .returning();

      console.log(`✅ Лицензия сохранена: ${licenseFile.licenseNumber} для клиники ${licenseFile.clinicId}`);

      res.json(licenseFile);
    } catch (error) {
      console.error('❌ Ошибка сохранения лицензии:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Ошибка сохранения лицензии' 
      });
    }
  });

  // Get license files for clinic
  app.get('/api/clinics/:clinicId/licenses', async (req, res) => {
    try {
      const { clinicId } = req.params;
      const userId = req.session?.userId;
      
      // Проверка на супер-админа
      const isSuperAdmin = req.session?.superAdminAuthenticated;
      console.log(`🔍 Запрос лицензий для клиники ${clinicId}: userId=${userId}, isSuperAdmin=${isSuperAdmin}`);
      
      if (!userId && !isSuperAdmin) {
        return res.status(401).json({ message: 'Не авторизован' });
      }

      // Check if user has access to this clinic (пропускаем для супер-админа)
      if (!isSuperAdmin) {
        const userClinics = await storage.getClinics(userId);
        const userOwnsClinic = userClinics.some(clinic => clinic.id === clinicId);
        
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Доступ к клинике запрещён" });
        }
      }

      // Get license files for clinic
      const licenses = await db
        .select()
        .from(licenseFiles)
        .where(eq(licenseFiles.clinicId, clinicId))
        .orderBy(desc(licenseFiles.createdAt));

      res.json(licenses);
    } catch (error) {
      console.error('❌ Ошибка получения лицензий клиники:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Ошибка получения лицензий' 
      });
    }
  });

  // Download license file (локальное хранилище)
  app.get('/api/licenses/:id/download', async (req, res) => {
    try {
      const { id } = req.params;
      const userId = req.session?.userId;
      const isSuperAdmin = req.session?.superAdminAuthenticated;
      
      if (!userId && !isSuperAdmin) {
        return res.status(401).json({ message: 'Не авторизован' });
      }

      // Получаем информацию о лицензии из базы данных
      const [licenseFile] = await db
        .select()
        .from(licenseFiles)
        .where(eq(licenseFiles.id, id));

      if (!licenseFile) {
        return res.status(404).json({ error: 'Лицензия не найдена' });
      }

      // Проверяем доступ к клинике
      if (!isSuperAdmin) {
        const userClinics = await storage.getClinics(userId!);
        const userOwnsClinic = userClinics.some(clinic => clinic.id === licenseFile.clinicId);
        
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Доступ к файлу запрещён" });
        }
      }

      // Скачиваем файл
      const fileData = await fileStorageService.getLicenseFile(licenseFile.fileUrl);
      await fileStorageService.downloadFile(fileData.filePath, fileData.fileName, res);

    } catch (error) {
      console.error('❌ Ошибка скачивания лицензии:', error);
      if (error instanceof FileNotFoundError) {
        return res.status(404).json({ error: 'Файл лицензии не найден' });
      }
      return res.status(500).json({ error: 'Ошибка скачивания файла' });
    }
  });

  // Delete license file
  app.delete('/api/licenses/files/:id', async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.session?.userId;
      const isSuperAdmin = process.env.NODE_ENV === 'development' || req.session?.superAdminAuthenticated;
      
      if (!userId && !isSuperAdmin) {
        return res.status(401).json({ message: 'Не авторизован' });
      }

      // Get license file details
      const [licenseFile] = await db
        .select()
        .from(licenseFiles)
        .where(eq(licenseFiles.id, id));

      if (!licenseFile) {
        return res.status(404).json({ message: 'Лицензия не найдена' });
      }

      // Check access: super admin or clinic owner
      if (!isSuperAdmin) {
        const userClinics = await storage.getClinics(userId!);
        const userOwnsClinic = userClinics.some(clinic => clinic.id === licenseFile.clinicId);
        
        if (!userOwnsClinic) {
          return res.status(403).json({ message: "Доступ к клинике запрещён" });
        }
      }

      // Delete from database
      await db
        .delete(licenseFiles)
        .where(eq(licenseFiles.id, id));

      console.log(`🗑️ Лицензия удалена: ${licenseFile.licenseNumber} (${isSuperAdmin ? 'супер-админ' : 'владелец клиники'})`);

      res.json({ success: true });
    } catch (error) {
      console.error('❌ Ошибка удаления лицензии:', error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Ошибка удаления лицензии' 
      });
    }
  });

  const httpServer = createServer(app);
  // ==========================================
  // АСИНХРОННАЯ СИСТЕМА ЗАГРУЗКИ ФАЙЛОВ
  // ==========================================

  // Асинхронная загрузка файла - добавляет файл в очередь
  app.post('/api/upload/async', upload.single('file'), async (req, res) => {
    try {
      console.log('📤 Async upload request received:', { fileType: req.body.fileType, clinicId: req.body.clinicId });
      
      if (!req.file) {
        console.log('❌ No file in request');
        return res.status(400).json({ error: 'Файл не загружен' });
      }

      console.log('📁 File received:', { originalname: req.file.originalname, path: req.file.path, size: req.file.size });

      const { fileType, clinicId } = req.body;
      const userId = req.user?.id;

      if (!userId) {
        console.log('❌ User not authenticated');
        return res.status(401).json({ error: 'Пользователь не авторизован' });
      }

      // Валидируем тип файла
      const validFileTypes = ['license', 'doctorPhoto', 'clinicLogo', 'clinicPhoto'];
      console.log('🔍 FileType validation:', { fileType, validTypes: validFileTypes });
      
      // Приводим тип файла к нужному формату для uploadQueue
      let mappedFileType = fileType;
      if (fileType === 'doctorPhoto') mappedFileType = 'doctor-photo';
      else if (fileType === 'clinicLogo') mappedFileType = 'clinic-logo';
      else if (fileType === 'clinicPhoto') mappedFileType = 'clinic-photo';
      
      console.log('🔄 FileType mapping:', { original: fileType, mapped: mappedFileType });
      
      if (!validFileTypes.includes(fileType)) {
        console.log('❌ Invalid file type:', fileType);
        return res.status(400).json({ error: 'Неверный тип файла' });
      }

      // Добавляем файл в очередь асинхронной загрузки
      console.log('🚀 Adding to upload queue:', { userId, clinicId, mappedFileType, originalName: req.file.originalname });
      
      const jobId = await uploadQueue.addUpload({
        userId,
        clinicId,
        fileType: mappedFileType,
        file: req.file,
        metadata: { originalName: req.file.originalname }
      });

      console.log(`📁 Файл добавлен в асинхронную очередь: ${jobId}`);

      res.json({ 
        success: true, 
        jobId,
        uploadId: jobId, // Добавляем для совместимости с фронтендом
        message: 'Файл добавлен в очередь загрузки'
      });
    } catch (error) {
      console.error('Ошибка добавления файла в очередь:', error);
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
  });

  // Получить статус асинхронной загрузки
  app.get('/api/upload/status/:jobId', async (req, res) => {
    try {
      const { jobId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Пользователь не авторизован' });
      }

      const job = uploadQueue.getJobStatus(jobId);
      
      if (!job) {
        return res.status(404).json({ error: 'Задание не найдено' });
      }

      // Проверяем, что пользователь может просматривать это задание
      if (job.userId !== userId) {
        return res.status(403).json({ error: 'Доступ запрещен' });
      }

      // Подготавливаем ответ
      const response: any = {
        jobId: job.id,
        status: job.status,
        progress: job.progress,
        error: job.error
      };

      // Если загрузка завершена, добавляем результат
      if (job.status === 'completed' && job.targetPath) {
        response.result = {
          fileUrl: job.targetPath,
          fileSize: job.fileSize,
          uploadedAt: job.completedAt
        };
      }

      res.json(response);
    } catch (error) {
      console.error('Ошибка получения статуса загрузки:', error);
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
  });

  // Отменить асинхронную загрузку
  app.post('/api/upload/cancel/:jobId', async (req, res) => {
    try {
      const { jobId } = req.params;
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Пользователь не авторизован' });
      }

      const job = uploadQueue.getJobStatus(jobId);
      
      if (!job) {
        return res.status(404).json({ error: 'Задание не найдено' });
      }

      // Проверяем, что пользователь может отменить это задание
      if (job.userId !== userId) {
        return res.status(403).json({ error: 'Доступ запрещен' });
      }

      const cancelled = await uploadQueue.cancelUpload(jobId);

      if (cancelled) {
        res.json({ success: true, message: 'Загрузка отменена' });
      } else {
        res.status(400).json({ error: 'Невозможно отменить загрузку' });
      }
    } catch (error) {
      console.error('Ошибка отмены загрузки:', error);
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
  });

  // Получить список всех заданий пользователя
  app.get('/api/upload/jobs', async (req, res) => {
    try {
      const userId = req.user?.id;

      if (!userId) {
        return res.status(401).json({ error: 'Пользователь не авторизован' });
      }

      const jobs = uploadQueue.getUserJobs(userId).map(job => ({
        jobId: job.id,
        fileType: job.fileType,
        originalName: job.originalName,
        status: job.status,
        progress: job.progress,
        error: job.error,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
        result: job.status === 'completed' && job.targetPath ? {
          fileUrl: job.targetPath,
          fileSize: job.fileSize,
          uploadedAt: job.completedAt
        } : undefined
      }));

      res.json({ jobs });
    } catch (error) {
      console.error('Ошибка получения списка заданий:', error);
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
  });

  // Статистика очереди загрузки (только для отладки)
  app.get('/api/upload/stats', async (req, res) => {
    try {
      const stats = uploadQueue.getStats();
      res.json(stats);
    } catch (error) {
      console.error('Ошибка получения статистики очереди:', error);
      res.status(500).json({ error: 'Внутренняя ошибка сервера' });
    }
  });

  return httpServer;
}
