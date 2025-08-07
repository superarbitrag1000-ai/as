// Асинхронная очередь загрузки файлов для предотвращения блокировки сервера
// Обрабатывает загрузки в фоне, освобождая основной поток

import { EventEmitter } from 'events';
import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { FileStorageService } from './fileStorage';

export interface UploadJob {
  id: string;
  userId: string;
  clinicId?: string;
  fileType: 'license' | 'doctor-photo' | 'clinic-logo' | 'clinic-photo';
  originalName: string;
  tempPath: string;
  targetPath?: string;
  mimeType: string;
  fileSize: number;
  metadata?: Record<string, any>;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  error?: string;
  createdAt: Date;
  completedAt?: Date;
}

export interface UploadProgress {
  jobId: string;
  status: UploadJob['status'];
  progress: number;
  error?: string;
  result?: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  };
}

class UploadQueue extends EventEmitter {
  private jobs = new Map<string, UploadJob>();
  private processing = new Set<string>();
  private maxConcurrent = 3; // Максимум 3 загрузки одновременно
  private readonly tempDir = path.join(process.cwd(), 'temp_uploads');
  private fileStorage = new FileStorageService();

  constructor() {
    super();
    this.ensureTempDir();
    
    // Очищаем старые временные файлы при запуске
    this.cleanupOldFiles();
    
    // Периодическая очистка (каждые 30 минут)
    setInterval(() => this.cleanupOldFiles(), 30 * 60 * 1000);
  }

  private async ensureTempDir() {
    try {
      await fs.access(this.tempDir);
    } catch {
      await fs.mkdir(this.tempDir, { recursive: true });
    }
  }

  /**
   * Добавляет файл в очередь загрузки
   */
  async addUpload(options: {
    userId: string;
    clinicId?: string;
    fileType: UploadJob['fileType'];
    file: Express.Multer.File;
    metadata?: Record<string, any>;
  }): Promise<string> {
    const jobId = randomUUID();
    
    // Создаем временный файл
    const tempFileName = `${jobId}_${options.file.originalname}`;
    const tempPath = path.join(this.tempDir, tempFileName);
    
    // Перемещаем файл во временную директорию
    await fs.rename(options.file.path, tempPath);
    
    const job: UploadJob = {
      id: jobId,
      userId: options.userId,
      clinicId: options.clinicId,
      fileType: options.fileType,
      originalName: options.file.originalname,
      tempPath: tempPath,
      mimeType: options.file.mimetype,
      fileSize: options.file.size,
      metadata: options.metadata,
      status: 'pending',
      progress: 0,
      createdAt: new Date()
    };

    this.jobs.set(jobId, job);
    
    console.log(`📁 Файл добавлен в очередь: ${jobId} (${options.file.originalname})`);
    
    // Пытаемся сразу обработать, если есть свободные слоты
    this.processNext();
    
    return jobId;
  }

  /**
   * Получает статус загрузки
   */
  getJobStatus(jobId: string): UploadJob | null {
    return this.jobs.get(jobId) || null;
  }

  /**
   * Получает все задания пользователя
   */
  getUserJobs(userId: string): UploadJob[] {
    return Array.from(this.jobs.values()).filter(job => job.userId === userId);
  }

  /**
   * Отменяет загрузку
   */
  async cancelUpload(jobId: string): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job || job.status === 'completed') {
      return false;
    }

    // Удаляем временный файл
    try {
      await fs.unlink(job.tempPath);
    } catch (error) {
      console.warn(`Не удалось удалить временный файл ${job.tempPath}:`, error);
    }

    // Удаляем из очереди
    this.jobs.delete(jobId);
    this.processing.delete(jobId);

    console.log(`❌ Загрузка отменена: ${jobId}`);
    return true;
  }

  /**
   * Обрабатывает следующую задачу в очереди
   */
  private async processNext() {
    if (this.processing.size >= this.maxConcurrent) {
      return; // Достигнут лимит одновременных загрузок
    }

    // Находим следующую задачу в очереди
    const pendingJob = Array.from(this.jobs.values())
      .find(job => job.status === 'pending');

    if (!pendingJob) {
      return; // Нет задач в очереди
    }

    this.processing.add(pendingJob.id);
    await this.processJob(pendingJob);
    this.processing.delete(pendingJob.id);

    // Пытаемся обработать следующую задачу
    setImmediate(() => this.processNext());
  }

  /**
   * Обрабатывает конкретную задачу загрузки
   */
  private async processJob(job: UploadJob) {
    console.log(`🚀 Начинаем обработку файла: ${job.id}`);
    
    try {
      // Обновляем статус
      job.status = 'processing';
      job.progress = 10;
      this.emit('progress', { jobId: job.id, status: job.status, progress: job.progress });

      // Создаем объект файла для FileStorageService
      const fileObj = {
        originalname: job.originalName,
        path: job.tempPath,
        mimetype: job.mimeType,
        size: job.fileSize
      } as Express.Multer.File;

      // Обновляем прогресс
      job.progress = 50;
      this.emit('progress', { jobId: job.id, status: job.status, progress: job.progress });

      // Сохраняем файл в нужную папку
      let result: { fileName: string; filePath: string; fileSize: number; mimeType: string };
      
      switch (job.fileType) {
        case 'license':
          result = await this.fileStorage.saveLicenseFile(fileObj);
          break;
        case 'doctor-photo':
          result = await this.fileStorage.saveDoctorPhoto(fileObj);
          break;
        case 'clinic-logo':
          result = await this.fileStorage.saveClinicLogo(fileObj);
          break;
        case 'clinic-photo':
          result = await this.fileStorage.saveClinicPhoto(fileObj);
          break;
        default:
          throw new Error(`Неизвестный тип файла: ${job.fileType}`);
      }

      // Обновляем прогресс
      job.progress = 90;
      this.emit('progress', { jobId: job.id, status: job.status, progress: job.progress });

      // Завершаем задачу
      job.status = 'completed';
      job.progress = 100;
      job.completedAt = new Date();
      job.targetPath = result.filePath;

      console.log(`✅ Файл успешно загружен: ${job.id} -> ${result.filePath}`);

      this.emit('progress', { 
        jobId: job.id, 
        status: job.status, 
        progress: job.progress,
        result: {
          fileUrl: result.filePath,
          fileSize: result.fileSize,
          uploadedAt: job.completedAt
        }
      });

    } catch (error) {
      console.error(`❌ Ошибка загрузки файла ${job.id}:`, error);
      
      job.status = 'failed';
      job.error = error instanceof Error ? error.message : 'Неизвестная ошибка';
      
      this.emit('progress', { 
        jobId: job.id, 
        status: job.status, 
        progress: job.progress,
        error: job.error
      });
    }

    // Удаляем временный файл
    try {
      await fs.unlink(job.tempPath);
    } catch (error) {
      console.warn(`Не удалось удалить временный файл ${job.tempPath}:`, error);
    }
  }

  /**
   * Очищает старые завершенные задания и временные файлы
   */
  private async cleanupOldFiles() {
    const now = new Date();
    const maxAge = 2 * 60 * 60 * 1000; // 2 часа
    
    // Очищаем старые задания из памяти
    for (const [jobId, job] of this.jobs.entries()) {
      if (job.status === 'completed' || job.status === 'failed') {
        const age = now.getTime() - job.createdAt.getTime();
        if (age > maxAge) {
          this.jobs.delete(jobId);
        }
      }
    }

    // Очищаем старые временные файлы
    try {
      const files = await fs.readdir(this.tempDir);
      for (const file of files) {
        const filePath = path.join(this.tempDir, file);
        const stats = await fs.stat(filePath);
        const age = now.getTime() - stats.mtime.getTime();
        
        if (age > maxAge) {
          await fs.unlink(filePath);
          console.log(`🧹 Удален старый временный файл: ${file}`);
        }
      }
    } catch (error) {
      console.warn('Ошибка очистки временных файлов:', error);
    }
  }

  /**
   * Получает статистику очереди
   */
  getStats() {
    const jobs = Array.from(this.jobs.values());
    return {
      total: jobs.length,
      pending: jobs.filter(j => j.status === 'pending').length,
      processing: jobs.filter(j => j.status === 'processing').length,
      completed: jobs.filter(j => j.status === 'completed').length,
      failed: jobs.filter(j => j.status === 'failed').length,
      maxConcurrent: this.maxConcurrent,
      currentProcessing: this.processing.size
    };
  }
}

// Создаем единственный экземпляр очереди
export const uploadQueue = new UploadQueue();