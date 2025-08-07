import fs from 'fs/promises';
import path from 'path';
import { createWriteStream } from 'fs';
import { Response } from 'express';
import { randomUUID } from 'crypto';

export class FileNotFoundError extends Error {
  constructor() {
    super("File not found");
    this.name = "FileNotFoundError";
    Object.setPrototypeOf(this, FileNotFoundError.prototype);
  }
}

// Простая файловая система для хранения лицензий
export class FileStorageService {
  private baseDir = path.join(process.cwd(), 'uploads');
  private licensesDir = path.join(this.baseDir, 'licenses');
  private doctorPhotosDir = path.join(this.baseDir, 'doctor-photos');
  private clinicLogosDir = path.join(this.baseDir, 'clinic-logos');
  private clinicPhotosDir = path.join(this.baseDir, 'clinic-photos');

  constructor() {
    this.ensureDirectories();
  }

  // Создаем необходимые папки для всех типов файлов
  private async ensureDirectories() {
    try {
      await fs.mkdir(this.baseDir, { recursive: true });
      await fs.mkdir(this.licensesDir, { recursive: true });
      await fs.mkdir(this.doctorPhotosDir, { recursive: true });
      await fs.mkdir(this.clinicLogosDir, { recursive: true });
      await fs.mkdir(this.clinicPhotosDir, { recursive: true });
      
      console.log('📁 Папки для файлов созданы:', { 
        baseDir: this.baseDir, 
        licensesDir: this.licensesDir,
        doctorPhotosDir: this.doctorPhotosDir,
        clinicLogosDir: this.clinicLogosDir,
        clinicPhotosDir: this.clinicPhotosDir
      });
    } catch (error) {
      console.error('Ошибка создания папок:', error);
    }
  }

  // Сохраняет файл лицензии и возвращает путь
  async saveLicenseFile(file: Express.Multer.File): Promise<{
    fileName: string;
    filePath: string;
    fileSize: number;
    mimeType: string;
  }> {
    return this.saveFile(file, 'license', this.licensesDir, '/uploads/licenses/');
  }

  // Сохраняет фото врача
  async saveDoctorPhoto(file: Express.Multer.File): Promise<{
    fileName: string;
    filePath: string;
    fileSize: number;
    mimeType: string;
  }> {
    return this.saveFile(file, 'doctor-photo', this.doctorPhotosDir, '/uploads/doctor-photos/');
  }

  // Сохраняет логотип клиники
  async saveClinicLogo(file: Express.Multer.File): Promise<{
    fileName: string;
    filePath: string;
    fileSize: number;
    mimeType: string;
  }> {
    return this.saveFile(file, 'clinic-logo', this.clinicLogosDir, '/uploads/clinic-logos/');
  }

  // Сохраняет фото клиники
  async saveClinicPhoto(file: Express.Multer.File): Promise<{
    fileName: string;
    filePath: string;
    fileSize: number;
    mimeType: string;
  }> {
    return this.saveFile(file, 'clinic-photo', this.clinicPhotosDir, '/uploads/clinic-photos/');
  }

  // Универсальный метод для сохранения файлов
  private async saveFile(
    file: Express.Multer.File, 
    fileType: string, 
    targetDir: string, 
    webPath: string
  ): Promise<{
    fileName: string;
    filePath: string;
    fileSize: number;
    mimeType: string;
  }> {
    const fileId = randomUUID();
    const fileExtension = path.extname(file.originalname);
    const fileName = `${fileType}_${fileId}${fileExtension}`;
    const filePath = path.join(targetDir, fileName);

    // Копируем временный файл в постоянное место
    await fs.copyFile(file.path, filePath);
    
    // Удаляем временный файл
    try {
      await fs.unlink(file.path);
    } catch (error) {
      console.warn('Не удалось удалить временный файл:', error);
    }

    console.log(`💾 Файл ${fileType} сохранен: ${fileName} (${file.size} bytes)`);

    return {
      fileName,
      filePath: `${webPath}${fileName}`, // Веб-путь для доступа
      fileSize: file.size,
      mimeType: file.mimetype
    };
  }

  // Получает файл лицензии для скачивания
  async getLicenseFile(webPath: string): Promise<{
    filePath: string;
    fileName: string;
    stats: any;
  }> {
    // Извлекаем имя файла из веб-пути
    const fileName = path.basename(webPath);
    const filePath = path.join(this.licensesDir, fileName);

    try {
      const stats = await fs.stat(filePath);
      return {
        filePath,
        fileName,
        stats
      };
    } catch (error) {
      throw new FileNotFoundError();
    }
  }

  // Отправляет файл клиенту
  async downloadFile(filePath: string, fileName: string, res: Response) {
    try {
      const stats = await fs.stat(filePath);
      
      // Определяем MIME-тип по расширению
      const ext = path.extname(fileName).toLowerCase();
      let contentType = 'application/octet-stream';
      
      switch (ext) {
        case '.pdf':
          contentType = 'application/pdf';
          break;
        case '.jpg':
        case '.jpeg':
          contentType = 'image/jpeg';
          break;
        case '.png':
          contentType = 'image/png';
          break;
      }

      // Устанавливаем заголовки
      res.set({
        'Content-Type': contentType,
        'Content-Length': stats.size.toString(),
        'Content-Disposition': `inline; filename="${fileName}"`,
        'Cache-Control': 'private, max-age=3600'
      });

      // Читаем и отправляем файл
      const fileBuffer = await fs.readFile(filePath);
      res.send(fileBuffer);

      console.log(`📤 Файл отправлен: ${fileName} (${stats.size} bytes)`);
    } catch (error) {
      console.error('Ошибка отправки файла:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Ошибка загрузки файла' });
      }
    }
  }

  // Удаляет файл лицензии
  async deleteLicenseFile(webPath: string): Promise<boolean> {
    try {
      const fileName = path.basename(webPath);
      const filePath = path.join(this.licensesDir, fileName);
      
      await fs.unlink(filePath);
      console.log(`🗑️ Файл удален: ${fileName}`);
      return true;
    } catch (error) {
      console.error('Ошибка удаления файла:', error);
      return false;
    }
  }

  // Проверяет существование файла
  async fileExists(webPath: string): Promise<boolean> {
    try {
      const fileName = path.basename(webPath);
      const filePath = path.join(this.licensesDir, fileName);
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  // Получает размер файла
  async getFileSize(webPath: string): Promise<number> {
    try {
      const fileName = path.basename(webPath);
      const filePath = path.join(this.licensesDir, fileName);
      const stats = await fs.stat(filePath);
      return stats.size;
    } catch {
      return 0;
    }
  }
}