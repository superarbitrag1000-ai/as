import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { validateFile, formatFileSize, FILE_VALIDATION_PRESETS } from '@/utils/fileValidation';
import type { ValidationResult } from '@/utils/fileValidation';

interface MultipleFileUploadProps {
  fileType: 'clinicPhoto';
  userId: string;
  clinicId?: string;
  maxFiles?: number;
  onComplete?: (results: Array<{ fileUrl: string; fileSize: number; uploadedAt: Date }>) => void;
  onError?: (error: string) => void;
  className?: string;
  disabled?: boolean;
}

interface FileWithStatus {
  file: File;
  validation: ValidationResult;
  status: 'pending' | 'uploading' | 'completed' | 'failed';
  progress: number;
  error?: string;
  result?: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  };
}

export function MultipleFileUpload({
  fileType,
  userId,
  clinicId,
  maxFiles = 10,
  onComplete,
  onError,
  className = '',
  disabled = false
}: MultipleFileUploadProps) {
  const [selectedFiles, setSelectedFiles] = useState<FileWithStatus[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const preset = FILE_VALIDATION_PRESETS[fileType];

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    // Проверяем лимит файлов
    const remainingSlots = maxFiles - selectedFiles.length;
    const filesToProcess = files.slice(0, remainingSlots);

    if (files.length > remainingSlots) {
      onError?.(`Можно загрузить еще только ${remainingSlots} файлов из ${maxFiles}`);
    }

    // Валидируем каждый файл
    const filesWithStatus: FileWithStatus[] = [];
    
    for (const file of filesToProcess) {
      const validation = await validateFile(file, {
        maxSize: preset.maxSize,
        allowedTypes: [...preset.allowedTypes], // копируем readonly массив
        maxWidth: preset.maxWidth,
        maxHeight: preset.maxHeight,
      });
      filesWithStatus.push({
        file,
        validation,
        status: validation.isValid ? 'pending' : 'failed',
        progress: 0,
        error: validation.isValid ? undefined : validation.error
      });
    }

    setSelectedFiles(prev => [...prev, ...filesWithStatus]);

    // Автоматически загружаем валидные файлы
    const validFiles = filesWithStatus.filter(f => f.validation.isValid);
    if (validFiles.length > 0) {
      await handleUpload(validFiles);
    }

    // Сбрасываем input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUpload = async (filesToUpload?: FileWithStatus[]) => {
    const files = filesToUpload || selectedFiles.filter(f => f.status === 'pending' && f.validation.isValid);
    if (files.length === 0) return;

    setIsUploading(true);
    const uploadResults: Array<{ fileUrl: string; fileSize: number; uploadedAt: Date }> = [];

    try {
      // Загружаем файлы параллельно
      const uploadPromises = files.map(async (fileStatus, index) => {
        try {
          // Обновляем статус
          setSelectedFiles(prev => prev.map(f => 
            f.file === fileStatus.file 
              ? { ...f, status: 'uploading' as const, progress: 0 }
              : f
          ));

          const formData = new FormData();
          formData.append('file', fileStatus.file);
          formData.append('fileType', fileType);
          formData.append('userId', userId);
          if (clinicId) {
            formData.append('clinicId', clinicId);
          }

          const response = await fetch('/api/upload/async', {
            method: 'POST',
            body: formData,
            credentials: 'include'
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          const result = await response.json();

          if (!result.success) {
            throw new Error(result.message || 'Ошибка загрузки');
          }

          // Получаем uploadId и начинаем polling для получения результата
          const uploadId = result.uploadId;
          if (!uploadId) {
            throw new Error('Не получен uploadId от сервера');
          }
          console.log('Начинаем polling для файла:', fileStatus.file.name, 'uploadId:', uploadId);
          const finalResult = await pollUploadStatus(uploadId);
          
          // Обновляем статус с финальным результатом
          setSelectedFiles(prev => prev.map(f => 
            f.file === fileStatus.file 
              ? { ...f, progress: 100, status: 'completed' as const, result: finalResult }
              : f
          ));

          uploadResults.push(finalResult);
          return finalResult;

        } catch (error) {
          console.error(`Ошибка загрузки файла ${fileStatus.file.name}:`, error);
          const errorMessage = error instanceof Error ? error.message : 'Неизвестная ошибка';
          
          setSelectedFiles(prev => prev.map(f => 
            f.file === fileStatus.file 
              ? { ...f, status: 'failed' as const, error: errorMessage }
              : f
          ));

          throw error;
        }
      });

      const results = await Promise.allSettled(uploadPromises);
      
      // Подсчитываем успешные и неудачные загрузки
      const failedCount = results.filter(r => r.status === 'rejected').length;
      const successCount = uploadResults.length;

      if (successCount > 0) {
        onComplete?.(uploadResults);
      }
      
      if (failedCount > 0) {
        onError?.(`Ошибки в файлах: ${failedCount}. Проверьте размер и формат файлов.`);
      }

    } finally {
      setIsUploading(false);
    }
  };

  // Polling функция для получения результата загрузки
  const pollUploadStatus = async (uploadId: string): Promise<{ fileUrl: string; fileSize: number; uploadedAt: Date }> => {
    return new Promise((resolve, reject) => {
      const poll = async () => {
        try {
          const response = await fetch(`/api/upload/status/${uploadId}`);
          if (!response.ok) {
            throw new Error('Ошибка получения статуса');
          }

          const status = await response.json();
          
          if (status.status === 'completed' && status.result) {
            resolve(status.result);
          } else if (status.status === 'failed') {
            reject(new Error(status.error || 'Ошибка загрузки'));
          } else {
            // Продолжаем опрашивать через 1 секунду
            setTimeout(poll, 1000);
          }
        } catch (error) {
          console.error('Ошибка в polling для uploadId:', uploadId, error);
          reject(error);
        }
      };
      
      poll();
    });
  };

  const removeFile = (fileToRemove: File) => {
    setSelectedFiles(prev => prev.filter(f => f.file !== fileToRemove));
  };

  const clearAll = () => {
    setSelectedFiles([]);
  };

  const hasValidFiles = selectedFiles.some(f => f.validation.isValid);
  const hasCompletedFiles = selectedFiles.some(f => f.status === 'completed');
  const hasFailedFiles = selectedFiles.some(f => f.status === 'failed');

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Кнопка выбора файлов */}
      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || selectedFiles.length >= maxFiles}
          className="flex items-center gap-2"
        >
          <Upload className="w-4 h-4" />
          {selectedFiles.length === 0 
            ? `Выбрать фото (до ${maxFiles})`
            : `Добавить еще (${selectedFiles.length}/${maxFiles})`
          }
        </Button>

        {selectedFiles.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            onClick={clearAll}
            className="text-red-600 hover:text-red-700"
          >
            Очистить все
          </Button>
        )}
      </div>

      {/* Скрытый input для выбора файлов */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={preset.allowedTypes.join(',')}
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled}
      />

      {/* Список выбранных файлов */}
      {selectedFiles.length > 0 && (
        <div className="space-y-3 max-h-60 overflow-y-auto">
          {selectedFiles.map((fileStatus, index) => (
            <div
              key={`${fileStatus.file.name}-${index}`}
              className={`flex items-center gap-3 p-3 border rounded-lg ${
                fileStatus.status === 'completed' ? 'border-green-300 bg-green-50' :
                fileStatus.status === 'failed' ? 'border-red-300 bg-red-50' :
                fileStatus.status === 'uploading' ? 'border-blue-300 bg-blue-50' :
                'border-gray-300 bg-gray-50'
              }`}
            >
              {/* Превью изображения */}
              {fileStatus.file.type.startsWith('image/') && (
                <img
                  src={URL.createObjectURL(fileStatus.file)}
                  alt="Превью"
                  className="w-12 h-12 object-cover rounded border"
                />
              )}

              {/* Информация о файле */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-900 truncate">
                    {fileStatus.file.name}
                  </span>
                  <span className="text-xs text-gray-500">
                    ({formatFileSize(fileStatus.file.size)})
                  </span>
                </div>

                {/* Прогресс загрузки */}
                {fileStatus.status === 'uploading' && (
                  <Progress value={fileStatus.progress} className="w-full h-2 mt-1" />
                )}

                {/* Ошибка валидации или загрузки */}
                {(fileStatus.error || !fileStatus.validation.isValid) && (
                  <div className="text-xs text-red-600 mt-1">
                    {fileStatus.error || fileStatus.validation.error || 'Ошибка валидации'}
                  </div>
                )}
              </div>

              {/* Индикатор статуса */}
              <div className="flex items-center gap-2">
                {fileStatus.status === 'uploading' && (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                )}
                {fileStatus.status === 'completed' && (
                  <CheckCircle className="w-4 h-4 text-green-500" />
                )}
                {fileStatus.status === 'failed' && (
                  <AlertCircle className="w-4 h-4 text-red-500" />
                )}
                
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeFile(fileStatus.file)}
                  className="p-1 h-auto text-gray-500 hover:text-red-600"
                  disabled={fileStatus.status === 'uploading'}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Общие сообщения */}
      {hasCompletedFiles && (
        <Alert>
          <CheckCircle className="w-4 h-4" />
          <AlertDescription>
            Загружено файлов: {selectedFiles.filter(f => f.status === 'completed').length}
          </AlertDescription>
        </Alert>
      )}

      {hasFailedFiles && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>
            Ошибки в файлах: {selectedFiles.filter(f => f.status === 'failed').length}. 
            Проверьте размер и формат файлов.
          </AlertDescription>
        </Alert>
      )}

      {/* Информация о требованиях к файлам */}
      <div className="text-xs text-gray-500 space-y-1">
        <div>Форматы: {preset.allowedTypes.map(type => {
          // Преобразуем MIME-типы в расширения файлов
          if (type === 'image/jpeg') return 'jpeg';
          if (type === 'image/png') return 'png';
          if (type === 'image/webp') return 'webp';
          if (type === 'image/svg+xml') return 'svg';
          if (type === 'application/pdf') return 'pdf';
          return type;
        }).join(', ')}</div>
        <div>Максимальный размер: {formatFileSize(preset.maxSize)}</div>
        {(preset.maxWidth || preset.maxHeight) && (
          <div>
            Максимальные размеры: {preset.maxWidth}×{preset.maxHeight}px
          </div>
        )}
      </div>
    </div>
  );
}