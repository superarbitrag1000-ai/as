import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { validateFile, formatFileSize, FILE_VALIDATION_PRESETS } from '@/utils/fileValidation';
import type { ValidationResult } from '@/utils/fileValidation';

interface AsyncFileUploadProps {
  fileType: 'license' | 'doctorPhoto' | 'clinicLogo' | 'clinicPhoto';
  userId: string;
  clinicId?: string;
  onComplete?: (result: { fileUrl: string; fileSize: number; uploadedAt: Date }) => void;
  onError?: (error: string) => void;
  className?: string;
  disabled?: boolean;
}

interface UploadStatus {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  error?: string;
  result?: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  };
}

export function AsyncFileUpload({
  fileType,
  userId,
  clinicId,
  onComplete,
  onError,
  className = '',
  disabled = false
}: AsyncFileUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const preset = FILE_VALIDATION_PRESETS[fileType];
  
  // Переводы типов файлов на русский
  const fileTypeLabels: Record<string, string> = {
    'license': 'лицензия',
    'doctorPhoto': 'фото врача',
    'clinicLogo': 'логотип клиники', 
    'clinicPhoto': 'фото клиники'
  };

  // Проверяем наличие preset
  if (!preset) {
    console.error('Не найден preset для типа файла:', fileType);
    return (
      <div className="text-red-600 p-4 border border-red-300 rounded">
        Ошибка: неподдерживаемый тип файла "{fileType}"
      </div>
    );
  }

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setValidation(null);
    setUploadStatus(null);

    // Валидируем файл
    const validationResult = await validateFile(file, preset);
    setValidation(validationResult);

    // Автоматически загружаем файл если он валидный
    if (validationResult.isValid) {
      await handleUpload(file);
    }
  };

  const handleUpload = async (fileToUpload?: File) => {
    const file = fileToUpload || selectedFile;
    if (!file || isUploading) return;

    setIsUploading(true);
    setUploadStatus(null);

    try {
      // Создаем FormData
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileType', fileType);
      formData.append('userId', userId);
      if (clinicId) formData.append('clinicId', clinicId);

      // Отправляем на асинхронный endpoint
      const response = await fetch('/api/upload/async', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Ошибка загрузки: ${response.statusText}`);
      }

      const result = await response.json();
      const jobId = result.uploadId || result.jobId;
      
      // Начинаем отслеживать прогресс
      pollUploadStatus(jobId);

    } catch (error) {
      console.error('Ошибка загрузки:', error);
      const errorMessage = error instanceof Error ? error.message : 'Неизвестная ошибка';
      setIsUploading(false);
      onError?.(errorMessage);
    }
  };

  const pollUploadStatus = async (jobId: string) => {
    const poll = async () => {
      try {
        const response = await fetch(`/api/upload/status/${jobId}`);
        if (!response.ok) {
          throw new Error('Ошибка получения статуса');
        }

        const status: UploadStatus = await response.json();
        setUploadStatus(status);

        if (status.status === 'completed' && status.result) {
          setIsUploading(false);
          onComplete?.(status.result);
        } else if (status.status === 'failed') {
          setIsUploading(false);
          onError?.(status.error || 'Ошибка загрузки');
        } else if (status.status === 'processing' || status.status === 'pending') {
          // Продолжаем опрашивать
          setTimeout(poll, 1000);
        }
      } catch (error) {
        console.error('Ошибка получения статуса:', error);
        setIsUploading(false);
        onError?.('Ошибка отслеживания прогресса');
      }
    };

    poll();
  };

  const handleCancel = async () => {
    if (uploadStatus?.jobId) {
      try {
        await fetch(`/api/upload/cancel/${uploadStatus.jobId}`, { method: 'POST' });
      } catch (error) {
        console.warn('Ошибка отмены загрузки:', error);
      }
    }
    
    resetUpload();
  };

  const resetUpload = () => {
    setSelectedFile(null);
    setValidation(null);
    setUploadStatus(null);
    setIsUploading(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getStatusColor = () => {
    if (uploadStatus?.status === 'completed') return 'text-green-600';
    if (uploadStatus?.status === 'failed') return 'text-red-600';
    if (uploadStatus?.status === 'processing') return 'text-blue-600';
    return 'text-gray-600';
  };

  const getStatusIcon = () => {
    if (uploadStatus?.status === 'completed') return <CheckCircle className="h-4 w-4 text-green-600" />;
    if (uploadStatus?.status === 'failed') return <AlertCircle className="h-4 w-4 text-red-600" />;
    if (uploadStatus?.status === 'processing') return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
    return null;
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Информация о требованиях к файлу */}
      <div className="text-sm text-gray-600">
        <p>Максимальный размер: {formatFileSize(preset.maxSize)}</p>
        <p>Поддерживаемые форматы: {preset.allowedTypes.map(type => {
          // Преобразуем MIME-типы в расширения файлов
          if (type === 'image/jpeg') return 'jpeg';
          if (type === 'image/png') return 'png';
          if (type === 'image/webp') return 'webp';
          if (type === 'image/svg+xml') return 'svg';
          if (type === 'application/pdf') return 'pdf';
          return type;
        }).join(', ')}</p>
      </div>

      {/* Выбор файла */}
      <div className="flex items-center gap-4">
        <input
          ref={fileInputRef}
          type="file"
          accept={preset.allowedTypes.join(',')}
          onChange={handleFileSelect}
          disabled={disabled || isUploading}
          className="hidden"
        />
        
        <Button
          type="button"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled || isUploading}
          className="flex items-center gap-2"
        >
          <Upload className="h-4 w-4" />
          Выбрать файл
        </Button>

        {selectedFile && (
          <div className="flex items-center gap-2 text-sm">
            <span>{selectedFile.name}</span>
            <span className="text-gray-500">({formatFileSize(selectedFile.size)})</span>
          </div>
        )}
      </div>

      {/* Результат валидации */}
      {validation && !validation.isValid && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{validation.error}</AlertDescription>
        </Alert>
      )}

      {validation?.warnings && validation.warnings.length > 0 && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <ul className="list-disc pl-4">
              {validation.warnings.map((warning, index) => (
                <li key={index}>{warning}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Кнопки управления (только при загрузке) */}
      {isUploading && (
        <div className="flex items-center gap-2">
          <Button
            onClick={handleCancel}
            variant="outline"
            className="flex items-center gap-2"
          >
            <X className="h-4 w-4" />
            Отменить загрузку
          </Button>
        </div>
      )}

      {selectedFile && !isUploading && uploadStatus?.status !== 'completed' && (
        <div className="flex items-center gap-2">
          <Button
            onClick={resetUpload}
            variant="ghost"
            size="sm"
          >
            Выбрать другой файл
          </Button>
        </div>
      )}

      {/* Прогресс загрузки */}
      {uploadStatus && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <span className={`text-sm font-medium ${getStatusColor()}`}>
              {uploadStatus.status === 'pending' && 'Ожидание...'}
              {uploadStatus.status === 'processing' && 'Загружается...'}
              {uploadStatus.status === 'completed' && 'Загружено!'}
              {uploadStatus.status === 'failed' && 'Ошибка загрузки'}
            </span>
          </div>
          
          {uploadStatus.status !== 'failed' && (
            <Progress value={uploadStatus.progress} className="w-full" />
          )}
          
          {uploadStatus.error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{uploadStatus.error}</AlertDescription>
            </Alert>
          )}
        </div>
      )}
    </div>
  );
}