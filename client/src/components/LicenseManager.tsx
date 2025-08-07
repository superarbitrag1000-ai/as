import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AsyncFileUpload } from '@/components/upload/AsyncFileUpload';
import { FileText, Upload, Download, Trash2, Calendar, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
// Удаляем импорт для Uppy - больше не используется

interface UploadedLicense {
  id: string;
  licenseNumber: string;
  licenseType: string;
  issueDate: string;
  expiryDate?: string;
  organizationName: string;
  activities: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  uploadedBy: string;
  createdAt: string;
}

interface LicenseManagerProps {
  inn?: string;
  selectedClinicId?: string;
  onLicenseUpdate?: (licenses: UploadedLicense[]) => void;
}

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('ru-RU');
};

export function LicenseManager({ inn: propInn, selectedClinicId, onLicenseUpdate }: LicenseManagerProps) {
  const [uploadedLicenses, setUploadedLicenses] = useState<UploadedLicense[]>([]);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    licenseNumber: '',
    licenseType: 'medical',
    issueDate: '',
    expiryDate: '',
    organizationName: '',
    activities: '',
  });
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null);
  const { toast } = useToast();

  // Загрузка лицензий для выбранной клиники
  useEffect(() => {
    if (selectedClinicId) {
      fetchUploadedLicenses();
    }
  }, [selectedClinicId]);

  const fetchUploadedLicenses = async () => {
    if (!selectedClinicId) return;
    
    try {
      const response = await fetch(`/api/clinics/${selectedClinicId}/licenses`);
      if (response.ok) {
        const data = await response.json();
        console.log('License data received:', data);
        // API возвращает объект с полем licenses
        setUploadedLicenses(data.licenses || []);
      }
    } catch (error) {
      console.error('Ошибка загрузки лицензий клиники:', error);
    }
  };

  // Удаляем старую функцию - заменяем на прямую загрузку

  const handleFileUploadComplete = (result: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }) => {
    console.log('Файл загружен:', result);
    setUploadedFileUrl(result.fileUrl);
    toast({
      title: "Файл загружен",
      description: "Файл лицензии успешно загружен. Теперь заполните метаданные.",
    });
  };

  const handleFileUploadError = (error: string) => {
    toast({
      title: "Ошибка загрузки",
      description: error,
      variant: "destructive"
    });
  };

  const deleteLicense = async (licenseId: string) => {
    if (!confirm('Вы уверены, что хотите удалить эту лицензию?')) {
      return;
    }
    
    try {
      const response = await fetch(`/api/licenses/files/${licenseId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        toast({
          title: "Успешно",
          description: "Лицензия удалена",
        });
        // Инвалидируем кэш и обновляем список
        await fetchUploadedLicenses();
        
        // Инвалидируем кэш лицензий в других компонентах
        if (typeof window !== 'undefined' && (window as any).queryClient) {
          (window as any).queryClient.invalidateQueries({ queryKey: ['/api/clinic-licenses'] });
          (window as any).queryClient.invalidateQueries({ queryKey: ['/api/admin/clinic-licenses'] });
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Ошибка удаления');
      }
    } catch (error) {
      console.error('Ошибка удаления лицензии:', error);
      toast({
        title: "Ошибка",
        description: error instanceof Error ? error.message : "Ошибка удаления лицензии",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Информация и ссылка на проверку */}
      <div className="border-l-4 border-blue-400 bg-blue-50 p-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <FileText className="h-5 w-5 text-blue-400" />
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-blue-800">
              Управление лицензиями
            </h3>
            <div className="mt-2 text-sm text-blue-700">
              <p>Загружайте лицензии вручную после проверки на официальном сайте.</p>
              <div className="mt-2">
                <a 
                  href="https://roszdravnadzor.gov.ru/services/licenses" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-blue-800 underline hover:text-blue-600"
                >
                  Проверить лицензии на roszdravnadzor.gov.ru
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Загруженные лицензии */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Загруженные лицензии
            </CardTitle>
            <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
              <DialogTrigger asChild>
                <Button 
                  disabled={!selectedClinicId}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Загрузить лицензию
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Загрузка лицензии</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="licenseNumber">Номер лицензии *</Label>
                    <Input
                      id="licenseNumber"
                      value={uploadForm.licenseNumber}
                      onChange={(e) => setUploadForm(prev => ({ ...prev, licenseNumber: e.target.value }))}
                      placeholder="Введите номер лицензии"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="licenseType">Тип лицензии *</Label>
                    <Select 
                      value={uploadForm.licenseType} 
                      onValueChange={(value) => setUploadForm(prev => ({ ...prev, licenseType: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Выберите тип лицензии" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="medical">Медицинская деятельность</SelectItem>
                        <SelectItem value="pharmaceutical">Фармацевтическая деятельность</SelectItem>
                        <SelectItem value="other">Другое</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="organizationName">Название организации *</Label>
                    <Input
                      id="organizationName"
                      value={uploadForm.organizationName}
                      onChange={(e) => setUploadForm(prev => ({ ...prev, organizationName: e.target.value }))}
                      placeholder="Введите название организации"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-2">
                      <Label htmlFor="issueDate">Дата выдачи *</Label>
                      <Input
                        id="issueDate"
                        type="date"
                        value={uploadForm.issueDate}
                        onChange={(e) => setUploadForm(prev => ({ ...prev, issueDate: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="expiryDate">Дата окончания</Label>
                      <Input
                        id="expiryDate"
                        type="date"
                        value={uploadForm.expiryDate}
                        onChange={(e) => setUploadForm(prev => ({ ...prev, expiryDate: e.target.value }))}
                      />
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="activities">Виды деятельности</Label>
                    <Textarea
                      id="activities"
                      value={uploadForm.activities}
                      onChange={(e) => setUploadForm(prev => ({ ...prev, activities: e.target.value }))}
                      placeholder="Опишите виды деятельности, указанные в лицензии"
                      rows={3}
                    />
                  </div>
                  
                  <div className="space-y-3">
                    <AsyncFileUpload
                      fileType="license"
                      userId="current_user" // Можно получить из контекста
                      clinicId={selectedClinicId || ""}
                      onComplete={handleFileUploadComplete}
                      onError={handleFileUploadError}
                    />
                    
                    <Button
                      type="button"
                      onClick={async () => {
                        // Проверяем обязательные поля
                        if (!uploadForm.licenseNumber.trim()) {
                          toast({
                            title: "Ошибка",
                            description: "Необходимо указать номер лицензии",
                            variant: "destructive",
                          });
                          return;
                        }
                        if (!uploadForm.licenseType) {
                          toast({
                            title: "Ошибка", 
                            description: "Необходимо выбрать тип лицензии",
                            variant: "destructive",
                          });
                          return;
                        }
                        if (!uploadForm.organizationName.trim()) {
                          toast({
                            title: "Ошибка",
                            description: "Необходимо указать название организации", 
                            variant: "destructive",
                          });
                          return;
                        }
                        if (!uploadForm.issueDate) {
                          toast({
                            title: "Ошибка",
                            description: "Необходимо указать дату выдачи",
                            variant: "destructive", 
                          });
                          return;
                        }

                        // Проверяем наличие загруженного файла
                        if (!uploadedFileUrl) {
                          toast({
                            title: "Внимание",
                            description: "Необходимо загрузить файл лицензии перед сохранением",
                            variant: "destructive",
                          });
                          return;
                        }

                        try {
                          setIsUploading(true);
                          
                          if (!selectedClinicId) {
                            throw new Error('Не выбрана клиника');
                          }

                          // Сохраняем метаданные лицензии с файлом
                          const response = await fetch('/api/licenses/files', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              clinicId: selectedClinicId,
                              licenseNumber: uploadForm.licenseNumber,
                              licenseType: uploadForm.licenseType,
                              issueDate: uploadForm.issueDate,
                              expiryDate: uploadForm.expiryDate || null,
                              organizationName: uploadForm.organizationName,
                              activities: uploadForm.activities,
                              fileUrl: uploadedFileUrl,
                              fileName: `license_${uploadForm.licenseNumber}.pdf`,
                              fileSize: 1024, // placeholder
                              mimeType: 'application/pdf',
                            }),
                          });

                          if (!response.ok) {
                            const errorData = await response.json();
                            throw new Error(errorData.error || 'Ошибка сохранения лицензии');
                          }

                          toast({
                            title: "Лицензия сохранена",
                            description: `Лицензия ${uploadForm.licenseNumber} успешно сохранена с файлом`,
                            variant: "default",
                          });

                          // Обновляем список лицензий
                          fetchUploadedLicenses();
                          setShowUploadDialog(false);
                          setUploadForm({
                            licenseNumber: '',
                            licenseType: 'medical',
                            issueDate: '',
                            expiryDate: '',
                            organizationName: '',
                            activities: '',
                          });
                          setUploadedFileUrl(null);

                        } catch (error) {
                          console.error('Ошибка сохранения лицензии:', error);
                          toast({
                            title: "Ошибка",
                            description: error instanceof Error ? error.message : "Ошибка сохранения лицензии",
                            variant: "destructive",
                          });
                        } finally {
                          setIsUploading(false);
                        }
                      }}
                      disabled={isUploading}
                      className="w-full bg-green-600 hover:bg-green-700"
                    >
                      {isUploading ? (
                        <>
                          <Upload className="h-4 w-4 mr-2 animate-spin" />
                          Сохранение...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          Сохранить
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {uploadedLicenses.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <FileText className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p>Лицензии не загружены</p>
              <p className="text-sm">Загрузите файлы лицензий для выбранной клиники</p>
            </div>
          ) : (
            <div className="space-y-3">
              {uploadedLicenses.map((license) => (
                <div key={license.id} className="border rounded-lg p-4 bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <FileText className="h-4 w-4 text-blue-600" />
                        <span className="font-medium">{license.licenseNumber}</span>
                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                          {license.licenseType}
                        </span>
                      </div>
                      <div className="space-y-1 text-sm text-gray-600">
                        <div>{license.organizationName}</div>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3 w-3" />
                          Выдана: {formatDate(license.issueDate)}
                          {license.expiryDate && ` - ${formatDate(license.expiryDate)}`}
                        </div>
                        <div className="text-xs">
                          Файл: {license.fileName} ({Math.round(license.fileSize / 1024)} КБ)
                        </div>
                        {license.activities && (
                          <div className="text-xs bg-blue-50 p-2 rounded border-l-2 border-blue-200">
                            {license.activities}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          window.open(license.fileUrl, '_blank');
                        }}
                        title="Скачать лицензию"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          deleteLicense(license.id);
                        }}
                        title="Удалить лицензию"
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}