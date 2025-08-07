// Простой компонент для загрузки файлов без Google Cloud Storage
// Загружает файлы напрямую на сервер в папку uploads/

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, X, CheckCircle, FileText, AlertCircle } from 'lucide-react';

interface SimpleFileUploadProps {
  onComplete?: (result: { 
    fileName: string; 
    fileUrl: string; 
    fileSize: number; 
    mimeType: string; 
  }) => void;
  onError?: (error: string) => void;
  accept?: string;
  maxSize?: number; // в байтах
  className?: string;
  disabled?: boolean;
}

export function SimpleFileUpload({ 
  onComplete, 
  onError, 
  accept = '.pdf,.jpg,.jpeg,.png',
  maxSize = 10 * 1024 * 1024, // 10MB по умолчанию
  className = '',
  disabled = false
}: SimpleFileUploadProps) {
  const [uploadState, setUploadState] = useState<{
    status: 'idle' | 'uploading' | 'completed' | 'error';
    progress: number;
    error?: string;
    fileName?: string;
  }>({ status: 'idle', progress: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const validateFile = (file: File): string | null => {
    // Проверка размера
    if (file.size > maxSize) {
      const maxSizeMB = Math.round(maxSize / (1024 * 1024));
      return `Файл слишком большой. Максимальный размер: ${maxSizeMB}MB`;
    }

    // Проверка типа файла
    const allowedTypes = [
      'application/pdf',
      'image/jpeg', 
      'image/png', 
      'image/jpg'
    ];
    
    if (!allowedTypes.includes(file.type)) {
      return `Неподдерживаемый тип файла. Разрешены: PDF, JPG, PNG`;
    }

    return null;
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Валидация файла
    const validationError = validateFile(file);
    if (validationError) {
      setUploadState({ 
        status: 'error', 
        error: validationError,
        progress: 0 
      });
      onError?.(validationError);
      return;
    }

    setUploadState({ 
      status: 'uploading', 
      progress: 0, 
      fileName: file.name 
    });

    // Создаем AbortController для возможности отмены
    abortControllerRef.current = new AbortController();

    try {
      // Создаем FormData
      const formData = new FormData();
      formData.append('file', file);

      setUploadState(prev => ({ ...prev, progress: 10 }));

      // Отправляем файл на сервер
      const response = await fetch('/api/licenses/upload', {
        method: 'POST',
        body: formData,
        signal: abortControllerRef.current.signal
      });

      setUploadState(prev => ({ ...prev, progress: 70 }));

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Ошибка сервера: ${response.status}`);
      }

      const result = await response.json();
      
      setUploadState(prev => ({ ...prev, progress: 100 }));

      if (result.success) {
        setUploadState({
          status: 'completed',
          progress: 100,
          fileName: file.name
        });
        
        onComplete?.(result.file);
        console.log(`✅ Файл загружен: ${result.file.fileName} (${result.file.fileSize} bytes)`);
      } else {
        throw new Error(result.error || 'Неизвестная ошибка');
      }

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setUploadState({
          status: 'error',
          error: 'Загрузка отменена',
          progress: 0
        });
      } else {
        const errorMessage = error instanceof Error ? error.message : 'Неизвестная ошибка';
        setUploadState({ 
          status: 'error', 
          error: errorMessage,
          progress: 0 
        });
        onError?.(errorMessage);
      }
    } finally {
      abortControllerRef.current = null;
    }
  };

  const cancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const reset = () => {
    cancelUpload();
    setUploadState({ status: 'idle', progress: 0 });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const isUploading = uploadState.status === 'uploading';
  const isCompleted = uploadState.status === 'completed';
  const hasError = uploadState.status === 'error';

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Кнопка загрузки */}
      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleFileSelect}
          disabled={disabled || isUploading}
          className="hidden"
        />
        
        <Button
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || isUploading}
          variant={isCompleted ? "secondary" : "default"}
          className="flex items-center gap-2"
        >
          {isCompleted ? (
            <>
              <CheckCircle className="h-4 w-4 text-green-600" />
              Файл загружен
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              {isUploading ? 'Загрузка...' : 'Выбрать файл'}
            </>
          )}
        </Button>

        {isUploading && (
          <Button
            onClick={cancelUpload}
            variant="outline"
            size="sm"
            className="flex items-center gap-1"
          >
            <X className="h-3 w-3" />
            Отменить
          </Button>
        )}

        {(isCompleted || hasError) && (
          <Button
            onClick={reset}
            variant="outline"
            size="sm"
          >
            Сбросить
          </Button>
        )}
      </div>

      {/* Информация о выбранном файле */}
      {uploadState.fileName && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <FileText className="h-4 w-4" />
          {uploadState.fileName}
        </div>
      )}

      {/* Прогресс-бар */}
      {isUploading && (
        <div className="space-y-2">
          <Progress value={uploadState.progress} className="w-full" />
          <p className="text-sm text-muted-foreground">
            Загружено {uploadState.progress}%
          </p>
        </div>
      )}

      {/* Ошибки */}
      {hasError && uploadState.error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {uploadState.error}
          </AlertDescription>
        </Alert>
      )}

      {/* Успешная загрузка */}
      {isCompleted && (
        <Alert className="border-green-200 bg-green-50">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Файл успешно загружен
          </AlertDescription>
        </Alert>
      )}

      {/* Информация о лимитах */}
      <div className="text-xs text-muted-foreground">
        <p>
          Максимальный размер: {Math.round(maxSize / (1024 * 1024))}MB
        </p>
        <p>
          Поддерживаемые форматы: PDF, JPG, PNG
        </p>
      </div>
    </div>
  );
}