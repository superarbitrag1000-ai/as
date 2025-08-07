// React хук для асинхронной загрузки файлов с валидацией
// Предоставляет простой интерфейс для загрузки с отслеживанием прогресса

import { useState, useCallback, useRef } from 'react';
import { validateFile, FileValidationOptions, VALIDATION_PRESETS, compressImage } from '@/utils/fileValidation';

export interface UploadStatus {
  id?: string;
  status: 'idle' | 'validating' | 'uploading' | 'completed' | 'error';
  progress: number;
  error?: string;
  warnings?: string[];
  result?: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  };
}

export interface UseFileUploadOptions {
  validationPreset?: keyof typeof VALIDATION_PRESETS;
  customValidation?: FileValidationOptions;
  autoCompress?: boolean;
  compressionOptions?: {
    quality?: number;
    maxWidth?: number;
    maxHeight?: number;
  };
  onProgress?: (status: UploadStatus) => void;
  onComplete?: (result: UploadStatus['result']) => void;
  onError?: (error: string) => void;
}

export function useFileUpload(options: UseFileUploadOptions = {}) {
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>({
    status: 'idle',
    progress: 0
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const updateStatus = useCallback((update: Partial<UploadStatus>) => {
    setUploadStatus(prev => {
      const newStatus = { ...prev, ...update };
      options.onProgress?.(newStatus);
      return newStatus;
    });
  }, [options]);

  /**
   * Загружает файл с валидацией и асинхронной обработкой
   */
  const uploadFile = useCallback(async (
    file: File,
    uploadOptions: {
      fileType: 'license' | 'clinic_photo' | 'doctor_photo' | 'clinic_logo';
      clinicId?: string;
      metadata?: Record<string, any>;
    }
  ) => {
    // Сбрасываем предыдущий статус
    updateStatus({ status: 'validating', progress: 0, error: undefined, warnings: undefined });

    try {
      // Получаем настройки валидации
      const validationOptions = options.validationPreset 
        ? VALIDATION_PRESETS[options.validationPreset]
        : options.customValidation || {};

      // Валидируем файл
      const validation = await validateFile(file, validationOptions);
      
      if (!validation.isValid) {
        updateStatus({ 
          status: 'error', 
          error: validation.error,
          progress: 0 
        });
        options.onError?.(validation.error!);
        return;
      }

      // Показываем предупреждения, если есть
      if (validation.warnings?.length) {
        updateStatus({ warnings: validation.warnings });
      }

      // Сжимаем изображение, если включено
      let fileToUpload = file;
      if (options.autoCompress && file.type.startsWith('image/')) {
        try {
          fileToUpload = await compressImage(file, options.compressionOptions);
          console.log(`📦 Файл сжат: ${file.size} -> ${fileToUpload.size} bytes`);
        } catch (error) {
          console.warn('Не удалось сжать изображение, загружаем оригинал:', error);
        }
      }

      updateStatus({ status: 'uploading', progress: 10 });

      // Создаем FormData для отправки
      const formData = new FormData();
      formData.append('file', fileToUpload);
      formData.append('fileType', uploadOptions.fileType);
      
      if (uploadOptions.clinicId) {
        formData.append('clinicId', uploadOptions.clinicId);
      }
      
      if (uploadOptions.metadata) {
        formData.append('metadata', JSON.stringify(uploadOptions.metadata));
      }

      // Создаем контроллер для отмены запроса
      abortControllerRef.current = new AbortController();

      // Отправляем файл на сервер (добавить в очередь)
      const response = await fetch('/api/upload/async', {
        method: 'POST',
        body: formData,
        signal: abortControllerRef.current.signal
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Ошибка сервера: ${response.status}`);
      }

      const { uploadId } = await response.json();
      
      updateStatus({ 
        id: uploadId,
        status: 'uploading', 
        progress: 20 
      });

      // Начинаем опрос статуса загрузки
      startProgressPolling(uploadId);

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        updateStatus({ 
          status: 'error', 
          error: 'Загрузка отменена',
          progress: 0 
        });
      } else {
        const errorMessage = error instanceof Error ? error.message : 'Неизвестная ошибка';
        updateStatus({ 
          status: 'error', 
          error: errorMessage,
          progress: 0 
        });
        options.onError?.(errorMessage);
      }
    }
  }, [updateStatus, options]);

  /**
   * Запускает опрос прогресса загрузки
   */
  const startProgressPolling = useCallback((uploadId: string) => {
    const pollProgress = async () => {
      try {
        const response = await fetch(`/api/upload/status/${uploadId}`);
        
        if (!response.ok) {
          throw new Error(`Ошибка получения статуса: ${response.status}`);
        }

        const status = await response.json();
        
        updateStatus({
          progress: status.progress,
          status: status.status === 'completed' ? 'completed' : 'uploading'
        });

        if (status.status === 'completed') {
          updateStatus({
            status: 'completed',
            progress: 100,
            result: status.result
          });
          
          options.onComplete?.(status.result);
          
          // Останавливаем опрос
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
        } else if (status.status === 'failed') {
          updateStatus({
            status: 'error',
            error: status.error || 'Ошибка загрузки файла'
          });
          
          options.onError?.(status.error || 'Ошибка загрузки файла');
          
          // Останавливаем опрос
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
        }
        
      } catch (error) {
        console.error('Ошибка опроса прогресса:', error);
        updateStatus({
          status: 'error',
          error: 'Ошибка отслеживания прогресса'
        });
        
        // Останавливаем опрос при ошибке
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
      }
    };

    // Опрашиваем каждые 2 секунды
    pollIntervalRef.current = setInterval(pollProgress, 2000);
    
    // Сразу делаем первый запрос
    pollProgress();
  }, [updateStatus, options]);

  /**
   * Отменяет текущую загрузку
   */
  const cancelUpload = useCallback(() => {
    // Отменяем HTTP запрос
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Останавливаем опрос
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }

    // Пытаемся отменить на сервере
    if (uploadStatus.id) {
      fetch(`/api/upload/cancel/${uploadStatus.id}`, { method: 'POST' })
        .catch(error => console.warn('Не удалось отменить загрузку на сервере:', error));
    }

    updateStatus({
      status: 'error',
      error: 'Загрузка отменена',
      progress: 0
    });
  }, [uploadStatus.id, updateStatus]);

  /**
   * Сбрасывает состояние загрузки
   */
  const reset = useCallback(() => {
    cancelUpload();
    updateStatus({
      status: 'idle',
      progress: 0,
      error: undefined,
      warnings: undefined,
      result: undefined,
      id: undefined
    });
  }, [cancelUpload, updateStatus]);

  // Очищаем интервалы при размонтировании
  useState(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  });

  return {
    uploadFile,
    cancelUpload,
    reset,
    status: uploadStatus,
    isUploading: uploadStatus.status === 'uploading' || uploadStatus.status === 'validating',
    isCompleted: uploadStatus.status === 'completed',
    hasError: uploadStatus.status === 'error'
  };
}