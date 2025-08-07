// Утилиты для валидации файлов на клиенте
// Проверяем файлы до загрузки, чтобы сэкономить время и трафик

export interface FileValidationOptions {
  maxSize: number; // в байтах
  allowedTypes: readonly string[]; // MIME типы
  maxWidth?: number; // для изображений
  maxHeight?: number; // для изображений
  minWidth?: number; // минимальная ширина
  minHeight?: number; // минимальная высота
  aspectRatio?: number; // соотношение сторон (1.0 = квадрат)
  aspectRatioTolerance?: number; // допустимое отклонение от соотношения сторон
}

export interface ValidationResult {
  isValid: boolean;
  error?: string;
  warnings?: string[];
}

// Предустановки для разных типов файлов
export const FILE_VALIDATION_PRESETS = {
  license: {
    maxSize: 10 * 1024 * 1024, // 10MB
    allowedTypes: ['application/pdf'],
  },
  doctorPhoto: {
    maxSize: 5 * 1024 * 1024, // 5MB
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxWidth: 2000,
    maxHeight: 2000,
  },
  clinicLogo: {
    maxSize: 2 * 1024 * 1024, // 2MB
    allowedTypes: ['image/jpeg', 'image/png', 'image/svg+xml'],
    maxWidth: 1000,
    maxHeight: 1000,
    minWidth: 200,
    minHeight: 200,
    aspectRatio: 1.0, // квадратное соотношение 1:1
    aspectRatioTolerance: 0.05, // 5% допуск
  },
  clinicPhoto: {
    maxSize: 8 * 1024 * 1024, // 8MB
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxWidth: 5000,
    maxHeight: 5000,
    minWidth: 640,
    minHeight: 480,
  },
} as const;

/**
 * Валидирует файл перед загрузкой
 */
export async function validateFile(
  file: File,
  options: FileValidationOptions
): Promise<ValidationResult> {
  const warnings: string[] = [];

  // Проверка размера
  if (file.size > options.maxSize) {
    return {
      isValid: false,
      error: `Файл слишком большой. Максимальный размер: ${formatFileSize(options.maxSize)}`,
    };
  }

  // Проверка типа файла
  if (!options.allowedTypes.includes(file.type)) {
    return {
      isValid: false,
      error: `Неподдерживаемый тип файла. Разрешены: ${options.allowedTypes.join(', ')}`,
    };
  }

  // Дополнительная проверка для изображений
  if (file.type.startsWith('image/') && (options.maxWidth || options.maxHeight || options.minWidth || options.minHeight || options.aspectRatio)) {
    try {
      const dimensions = await getImageDimensions(file);
      
      // Проверка минимальных размеров
      if (options.minWidth && dimensions.width < options.minWidth) {
        return {
          isValid: false,
          error: `Изображение слишком узкое (${dimensions.width}px). Минимальная ширина: ${options.minWidth}px`,
        };
      }
      
      if (options.minHeight && dimensions.height < options.minHeight) {
        return {
          isValid: false,
          error: `Изображение слишком низкое (${dimensions.height}px). Минимальная высота: ${options.minHeight}px`,
        };
      }
      
      // Проверка соотношения сторон
      if (options.aspectRatio && options.aspectRatioTolerance) {
        const currentRatio = dimensions.width / dimensions.height;
        const tolerance = options.aspectRatioTolerance;
        
        if (Math.abs(currentRatio - options.aspectRatio) > tolerance) {
          const expectedRatio = options.aspectRatio === 1.0 ? 'квадратное (1:1)' : `${options.aspectRatio}:1`;
          return {
            isValid: false,
            error: `Неподходящее соотношение сторон. Требуется: ${expectedRatio}. Текущий размер: ${dimensions.width}×${dimensions.height}px`,
          };
        }
      }
      
      // Предупреждения о максимальных размерах
      if (options.maxWidth && dimensions.width > options.maxWidth) {
        warnings.push(`Изображение очень широкое (${dimensions.width}px). Рекомендуется до ${options.maxWidth}px`);
      }
      
      if (options.maxHeight && dimensions.height > options.maxHeight) {
        warnings.push(`Изображение очень высокое (${dimensions.height}px). Рекомендуется до ${options.maxHeight}px`);
      }
    } catch (error) {
      console.warn('Не удалось получить размеры изображения:', error);
    }
  }

  return {
    isValid: true,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Получает размеры изображения
 */
function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.width, height: img.height });
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Не удалось загрузить изображение'));
    };
    
    img.src = url;
  });
}

/**
 * Форматирует размер файла в читаемый вид
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Предварительная проверка файла по типу
 */
export function validateFileByType(file: File, fileType: keyof typeof FILE_VALIDATION_PRESETS): Promise<ValidationResult> {
  const options = FILE_VALIDATION_PRESETS[fileType];
  return validateFile(file, options);
}