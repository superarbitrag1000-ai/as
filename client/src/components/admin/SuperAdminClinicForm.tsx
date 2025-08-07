import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Upload, X, Camera, FileText } from 'lucide-react';
import InputMask from 'react-input-mask';
import WorkingHoursEditor from '@/components/WorkingHoursEditor';
import { LicenseManager } from '@/components/LicenseManager';
import { AsyncFileUpload } from '@/components/upload/AsyncFileUpload';
import { MultipleFileUpload } from '@/components/upload/MultipleFileUpload';

// Схема валидации - полностью синхронизирована с обычной формой клиники
const clinicSchema = z.object({
  // Основные поля (как в обычной форме)
  name: z.string().min(2, 'Название должно содержать минимум 2 символа'),
  legalName: z.string().optional(),
  description: z.string().optional(),
  address: z.string().min(5, 'Адрес должен содержать минимум 5 символов'),
  phone: z.string()
    .min(1, 'Телефон обязателен')
    .regex(/^[\d\+\-\(\)\s]+$/, 'Неверный формат телефона'),
  phoneExtra: z.string().optional(),
  email: z.string()
    .optional()
    .refine((val) => !val || val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Неверный формат email'),
  website: z.string()
    .optional()
    .refine((val) => !val || val === '' || /^https?:\/\/.+\..+/.test(val), 'Неверный формат сайта (должен начинаться с http:// или https://)'),
  workingHours: z.string().optional(),
  profile: z.string().default('plastic-surgery'),
  ogrn: z.string()
    .optional()
    .refine((val) => !val || val === '' || /^\d{13,15}$/.test(val), 'ОГРН должен содержать 13-15 цифр'),
  inn: z.string()
    .optional()
    .refine((val) => !val || val === '' || /^\d{10,12}$/.test(val), 'ИНН должен содержать 10-12 цифр'),
  // Социальные сети (добавляем отсутствующие поля)
  whatsapp: z.string().optional(),
  telegram: z.string().optional(),
  youtube: z.string().optional(),
  vk: z.string().optional(),
  // Поля для привязки
  assignmentMode: z.enum(['existing', 'new', 'none']).default('existing'),
  existingUserId: z.string().optional(),
  // Новый пользователь
  newUserFullName: z.string().optional(),
  newUserEmail: z.string().optional(),
  newUserPhone: z.string().optional(),
  newUserTempPassword: z.string().optional(),
});

type ClinicFormData = z.infer<typeof clinicSchema>;

interface SuperAdminClinicFormProps {
  clinic?: any; // Клиника для редактирования
  onCancel: () => void;
  onSuccess: () => void;
}

// Ограничиваем до одного профиля как в обычной форме
const CLINIC_PROFILES = [
  { value: 'plastic-surgery', label: 'Пластическая хирургия' },
];

export default function SuperAdminClinicForm({ clinic, onCancel, onSuccess }: SuperAdminClinicFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [removedLogo, setRemovedLogo] = useState(false);
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([]);
  const [uploadedLogoUrl, setUploadedLogoUrl] = useState<string | null>(null);
  const [uploadedPhotoUrls, setUploadedPhotoUrls] = useState<string[]>([]);
  const [workingHoursData, setWorkingHoursData] = useState<{text: string, structured: any}>({
    text: '',
    structured: null
  });
  const isEditing = Boolean(clinic);

  // Инициализируем файлы при редактировании
  useEffect(() => {
    if (clinic) {
      setLogoPreview(clinic.logoUrl || null);
      setPhotoPreviews(clinic.photos || []);
      setRemovedLogo(false);
      setRemovedPhotos([]);
      setWorkingHoursData({
        text: clinic.workingHours || '',
        structured: clinic.workingHoursStructured || null
      });
    } else {
      setLogoPreview(null);
      setPhotoPreviews([]);
      setRemovedLogo(false);
      setRemovedPhotos([]);
      setWorkingHoursData({
        text: '',
        structured: null
      });
    }
  }, [clinic]);

  // Обработчики асинхронной загрузки
  const handleLogoUploadComplete = (result: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }) => {
    console.log('Логотип клиники загружен (SuperAdmin):', result);
    setUploadedLogoUrl(result.fileUrl);
    setLogoPreview(result.fileUrl);
    setRemovedLogo(false);
    toast({
      title: "Логотип загружен",
      description: "Логотип клиники успешно загружен",
    });
  };

  const handleLogoUploadError = (error: string) => {
    toast({
      title: "Ошибка загрузки логотипа",
      description: error,
      variant: "destructive"
    });
  };

  const handlePhotosUploadComplete = (result: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }) => {
    console.log('Фото клиники загружено (SuperAdmin):', result);
    setUploadedPhotoUrls(prev => [...prev, result.fileUrl]);
    setPhotoPreviews(prev => [...prev, result.fileUrl]);
    toast({
      title: "Фото загружено",
      description: "Фото клиники успешно загружено",
    });
  };

  const handleMultiplePhotosUploadComplete = (results: Array<{
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }>) => {
    console.log('Множественные фото клиники загружены (SuperAdmin):', results);
    const newUrls = results.map(r => r.fileUrl);
    console.log('Extracted photo URLs:', newUrls);
    setUploadedPhotoUrls(prev => [...prev, ...newUrls]);
    setPhotoPreviews(prev => [...prev, ...newUrls]);
    toast({
      title: "Фото загружены",
      description: `Успешно загружено ${results.length} фото клиники`,
    });
  };

  const handlePhotosUploadError = (error: string) => {
    toast({
      title: "Ошибка загрузки фото",
      description: error,
      variant: "destructive"
    });
  };

  const form = useForm<ClinicFormData>({
    resolver: zodResolver(clinicSchema),
    defaultValues: {
      name: clinic?.name || '',
      legalName: clinic?.legalName || '',
      description: clinic?.description || '',
      address: clinic?.address || '',
      phone: clinic?.phone || '',
      phoneExtra: clinic?.phoneExtra || '',
      email: clinic?.email || '',
      website: clinic?.website || '',
      workingHours: clinic?.workingHours || '',
      profile: clinic?.profile || 'plastic-surgery',
      ogrn: clinic?.ogrn || '',
      inn: clinic?.inn || '',
      whatsapp: clinic?.whatsapp || '',
      telegram: clinic?.telegram || '',
      youtube: clinic?.youtube || '',
      vk: clinic?.vk || '',
      assignmentMode: 'none',
      existingUserId: clinic?.userId || '',
      newUserFullName: '',
      newUserEmail: '',
      newUserPhone: '',
      newUserTempPassword: '',
    },
  });

  const assignmentMode = form.watch('assignmentMode');

  // Получаем список пользователей для привязки
  const { data: availableUsers = [], isLoading: loadingUsers } = useQuery({
    queryKey: ['/api/admin/users-for-assignment'],
    queryFn: async () => {
      const response = await fetch('/api/admin/users-for-assignment');
      return await response.json();
    },
  });

  // Мутация для создания клиники
  const saveMutation = useMutation({
    mutationFn: async (data: ClinicFormData) => {
      console.log('🔍 SuperAdmin form submission started with data:', data);
      
      const formData = new FormData();
      
      // Добавляем все текстовые поля клиники
      const clinicFields = [
        'name', 'legalName', 'description', 'address', 'phone', 'phoneExtra', 
        'email', 'website', 'workingHours', 'profile', 'ogrn', 'inn', 
        'whatsapp', 'telegram', 'youtube', 'vk'
      ];
      
      clinicFields.forEach(key => {
        const value = data[key as keyof ClinicFormData];
        if (value !== undefined && value !== null) {
          formData.append(key, String(value || '')); // Отправляем пустую строку для очистки полей
          console.log(`📝 Added field ${key}: ${value || ''}`);
        }
      });

      // Добавляем структурированные рабочие часы (включая null для очистки)
      formData.append('workingHoursStructured', JSON.stringify(workingHoursData.structured || null));
      console.log('📝 Added workingHoursStructured:', workingHoursData.structured || null);
      
      // Добавляем поля для создания пользователя только при создании
      if (!isEditing) {
        if (data.assignmentMode) {
          formData.append('assignmentMode', data.assignmentMode);
          console.log('📝 Added assignmentMode:', data.assignmentMode);
        }
        if (data.existingUserId) {
          formData.append('existingUserId', data.existingUserId);
          console.log('📝 Added existingUserId:', data.existingUserId);
        }
        if (data.newUserFullName) {
          formData.append('newUserFullName', data.newUserFullName);
          console.log('📝 Added newUserFullName:', data.newUserFullName);
        }
        if (data.newUserEmail) {
          formData.append('newUserEmail', data.newUserEmail);
          console.log('📝 Added newUserEmail:', data.newUserEmail);
        }
        if (data.newUserPhone) {
          formData.append('newUserPhone', data.newUserPhone);
          console.log('📝 Added newUserPhone:', data.newUserPhone);
        }
        if (data.newUserTempPassword) {
          formData.append('newUserTempPassword', data.newUserTempPassword);
          console.log('📝 Added newUserTempPassword:', data.newUserTempPassword);
        }
      }
      
      // Добавляем URL загруженного логотипа из AsyncFileUpload
      if (uploadedLogoUrl) {
        formData.append('logoUrl', uploadedLogoUrl);
        console.log('📦 Added uploaded logo URL to FormData:', uploadedLogoUrl);
      }
      
      // Добавляем URL'ы загруженных фотографий из AsyncFileUpload
      if (uploadedPhotoUrls.length > 0) {
        formData.append('photoUrls', JSON.stringify(uploadedPhotoUrls));
        console.log('📦 Added uploaded photo URLs to FormData:', uploadedPhotoUrls);
      }
      
      // Добавляем флаги удаления для редактирования
      if (isEditing) {
        if (removedLogo) {
          formData.append('removeLogo', 'true');
          console.log('🗑️ Added removeLogo flag');
        }
        
        if (removedPhotos.length > 0) {
          formData.append('removedPhotos', JSON.stringify(removedPhotos));
          console.log('🗑️ Added photos to remove:', removedPhotos);
        }
      }
      
      // Логируем все поля FormData для отладки
      console.log('📋 SuperAdmin FormData entries:');
      const entries = Array.from(formData.entries());
      entries.forEach(([key, value]) => {
        console.log(`  ${key}:`, value instanceof File ? `File(${value.name || 'blob'})` : value);
      });
      
      const method = isEditing ? 'PUT' : 'POST';
      const url = isEditing ? `/api/admin/clinics/${clinic.id}` : '/api/admin/create-clinic-with-user';
      
      console.log(`🚀 Submitting ${method} ${url} with FormData`);
      
      // Используем прямой fetch вместо apiRequest для правильной отправки FormData
      const response = await fetch(url, {
        method,
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`${response.status}: ${errorText}`);
      }
      
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: 'Успешно',
        description: isEditing ? 'Клиника обновлена' : 'Клиника создана и пользователь уведомлен',
      });
      
      // Очищаем состояние файлов после успешного сохранения
      setLogoPreview(null);
      setPhotoPreviews([]);
      setRemovedLogo(false);
      setRemovedPhotos([]);
      
      queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users-for-assignment'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/unassigned-clinics'] });
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка',
        description: error.message || (isEditing ? 'Не удалось обновить клинику' : 'Не удалось создать клинику'),
        variant: 'destructive',
      });
    },
  });

  // Старые обработчики загрузки файлов удалены - используем AsyncFileUpload



  const onSubmit = (data: ClinicFormData) => {
    saveMutation.mutate(data);
  };

  return (
    <div className="space-y-6">
      {/* Заголовок с кнопкой возврата */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="outline"
            onClick={onCancel}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Назад к списку</span>
          </Button>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {isEditing ? 'Редактирование клиники' : 'Создание новой клиники'}
            </h2>
            <p className="text-gray-600">{isEditing ? 'Изменить информацию о клинике' : 'Заполните информацию о клинике и выберите способ привязки'}</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="basic" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="basic">Основная информация</TabsTrigger>
          <TabsTrigger value="details">Детали и контакты</TabsTrigger>
          <TabsTrigger value="assignment">Привязка пользователя</TabsTrigger>
          <TabsTrigger value="licenses" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Лицензии
          </TabsTrigger>
        </TabsList>

        <form onSubmit={form.handleSubmit(onSubmit)}>
          <TabsContent value="basic" className="space-y-6">
            {/* Основная информация */}
            <Card>
              <CardHeader>
                <CardTitle>Основная информация</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="name">Название клиники *</Label>
                <Input
                  id="name"
                  {...form.register('name')}
                  placeholder="Введите название клиники"
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-red-600">{form.formState.errors.name.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="legalName">Юридическое название</Label>
                <Input
                  id="legalName"
                  {...form.register('legalName')}
                  placeholder="ООО 'Название'"
                />
              </div>
              
              <div>
                <Label htmlFor="inn">ИНН</Label>
                <InputMask
                  mask="999999999999"
                  value={form.watch('inn')}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => form.setValue('inn', e.target.value)}
                  maskChar=""
                >
                  {(inputProps: any) => (
                    <Input
                      {...inputProps}
                      id="inn"
                      placeholder="1234567890"
                    />
                  )}
                </InputMask>
                {form.formState.errors.inn && (
                  <p className="text-sm text-red-600">{form.formState.errors.inn.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="ogrn">ОГРН</Label>
                <InputMask
                  mask="999999999999999"
                  value={form.watch('ogrn')}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => form.setValue('ogrn', e.target.value)}
                  maskChar=""
                >
                  {(inputProps: any) => (
                    <Input
                      {...inputProps}
                      id="ogrn"
                      placeholder="1234567890123"
                    />
                  )}
                </InputMask>
                {form.formState.errors.ogrn && (
                  <p className="text-sm text-red-600">{form.formState.errors.ogrn.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="profile">Профиль клиники *</Label>
                <Select value={form.watch('profile')} onValueChange={(value) => form.setValue('profile', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите профиль" />
                  </SelectTrigger>
                  <SelectContent>
                    {CLINIC_PROFILES.map((profile) => (
                      <SelectItem key={profile.value} value={profile.value}>
                        {profile.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

            </div>
            
            {/* Логотип и фотографии - размещаем после ИНН/ОГРН */}
            <div className="space-y-6 border-t pt-4">
              {/* Логотип */}
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2 block">
                  Логотип клиники
                </Label>
                <div className="flex items-center gap-4">
                  {/* Превью нового загруженного логотипа */}
                  {logoPreview && (
                    <div className="relative border-2 border-green-500 p-2 rounded-lg">
                      <img 
                        src={logoPreview} 
                        alt="Новый логотип" 
                        className="w-24 h-24 object-cover rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setLogoPreview(null);
                        }}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  
                  {/* Превью существующего логотипа */}
                  {clinic?.logoUrl && !logoPreview && !removedLogo && (
                    <div className="relative border-2 border-gray-300 p-2 rounded-lg">
                      <img 
                        src={clinic.logoUrl} 
                        alt="Текущий логотип" 
                        className="w-24 h-24 object-cover rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          // Удаляем логотип
                          setRemovedLogo(true);
                        }}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  
                  {/* Кнопка загрузки */}
                  <div>
                    <AsyncFileUpload
                      fileType="clinicLogo"
                      userId="current_user"
                      clinicId="default"
                      onComplete={handleLogoUploadComplete}
                      onError={handleLogoUploadError}
                    />
                  </div>
                </div>
              </div>

              {/* Фотографии */}
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-2 block">
                  Фотографии клиники
                </Label>
                
                {/* Превью новых загруженных фотографий (только base64, не URL) */}
                {photoPreviews.filter(preview => !preview.startsWith('http') && !preview.startsWith('/uploads/')).length > 0 && (
                  <div className="mb-4 border-2 border-green-500 p-3 rounded-lg">
                    <p className="text-sm font-medium text-green-700 mb-2">
                      Новые фотографии: {photoPreviews.filter(preview => !preview.startsWith('http') && !preview.startsWith('/uploads/')).length}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {photoPreviews.map((photo, index) => (
                        (!photo.startsWith('http') && !photo.startsWith('/uploads/')) && (
                          <div key={index} className="relative border-2 border-green-500 rounded-lg">
                            <img 
                              src={photo} 
                              alt={`Новое фото ${index + 1}`} 
                              className="w-20 h-20 object-cover rounded-lg" 
                            />
                            <button 
                              type="button"
                              onClick={() => setPhotoPreviews(prev => prev.filter((_, i) => i !== index))}
                              className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600"
                            >
                              ×
                            </button>
                          </div>
                        )
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Превью существующих фотографий */}
                {clinic?.photos && clinic.photos.length > 0 && (
                  <div className="mb-4">
                    <p className="text-sm font-medium text-gray-700 mb-2">
                      Текущие фотографии: {clinic.photos.filter((photo: string) => !removedPhotos.includes(photo)).length}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {clinic.photos.map((photo: string, index: number) => (
                        !removedPhotos.includes(photo) && (
                          <div 
                            key={`existing-photo-${index}`} 
                            className="relative border-2 border-gray-300 rounded-lg"
                          >
                            <img 
                              src={photo} 
                              alt={`Текущее фото ${index + 1}`} 
                              className="w-20 h-20 object-cover rounded-lg" 
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setRemovedPhotos(prev => [...prev, photo]);
                              }}
                              className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600"
                            >
                              ×
                            </button>
                          </div>
                        )
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Кнопка загрузки фотографий (до 10) */}
                <MultipleFileUpload
                  fileType="clinicPhoto"
                  userId="current_user"
                  clinicId="default"
                  maxFiles={10}
                  onComplete={handleMultiplePhotosUploadComplete}
                  onError={handlePhotosUploadError}
                />
              </div>
            </div>
            
            <div>
              <Label htmlFor="description">Описание клиники</Label>
              <Textarea
                id="description"
                {...form.register('description')}
                placeholder="Опишите деятельность клиники, специализацию, преимущества..."
                rows={3}
              />
              {form.formState.errors.description && (
                <p className="text-sm text-red-600">{form.formState.errors.description.message}</p>
              )}
            </div>
            
            <div>
              <Label htmlFor="address">Адрес *</Label>
              <Textarea
                id="address"
                {...form.register('address')}
                placeholder="Полный адрес клиники"
                rows={2}
              />
              {form.formState.errors.address && (
                <p className="text-sm text-red-600">{form.formState.errors.address.message}</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Контактная информация */}
        <Card>
          <CardHeader>
            <CardTitle>Контактная информация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="phone">Основной телефон *</Label>
                <InputMask
                  mask="+7 (999) 999-99-99"
                  value={form.watch('phone')}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => form.setValue('phone', e.target.value)}
                  maskChar=" "
                >
                  {(inputProps: any) => (
                    <Input
                      {...inputProps}
                      id="phone"
                      placeholder="+7 (___) ___-__-__"
                    />
                  )}
                </InputMask>
                {form.formState.errors.phone && (
                  <p className="text-sm text-red-600">{form.formState.errors.phone.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="phoneExtra">Дополнительный телефон</Label>
                <InputMask
                  mask="+7 (999) 999-99-99"
                  value={form.watch('phoneExtra')}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => form.setValue('phoneExtra', e.target.value)}
                  maskChar=" "
                >
                  {(inputProps: any) => (
                    <Input
                      {...inputProps}
                      id="phoneExtra"
                      placeholder="+7 (___) ___-__-__"
                    />
                  )}
                </InputMask>
              </div>
              
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  {...form.register('email')}
                  placeholder="info@clinic.ru"
                />
                {form.formState.errors.email && (
                  <p className="text-sm text-red-600">{form.formState.errors.email.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="website">Сайт</Label>
                <Input
                  id="website"
                  {...form.register('website')}
                  placeholder="https://clinic.ru"
                />
                {form.formState.errors.website && (
                  <p className="text-sm text-red-600">{form.formState.errors.website.message}</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Социальные сети */}
        <Card>
          <CardHeader>
            <CardTitle>Социальные сети</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="whatsapp">WhatsApp</Label>
                <Input
                  id="whatsapp"
                  {...form.register('whatsapp')}
                  placeholder="WhatsApp"
                />
              </div>
              
              <div>
                <Label htmlFor="telegram">Telegram</Label>
                <Input
                  id="telegram"
                  {...form.register('telegram')}
                  placeholder="@clinic_name"
                />
              </div>
              
              <div>
                <Label htmlFor="youtube">YouTube</Label>
                <Input
                  id="youtube"
                  {...form.register('youtube')}
                  placeholder="https://youtube.com/@clinic"
                />
              </div>
              
              <div>
                <Label htmlFor="vk">ВКонтакте</Label>
                <Input
                  id="vk"
                  {...form.register('vk')}
                  placeholder="https://vk.com/clinic"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* График работы */}
        <Card>
          <CardHeader>
            <CardTitle>График работы</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="workingHours">Режим работы</Label>
              <WorkingHoursEditor
                value={workingHoursData.text}
                initialData={workingHoursData.structured}
                onChange={(formattedText: string, structuredData: any) => {
                  setWorkingHoursData({ text: formattedText, structured: structuredData });
                  form.setValue('workingHours', formattedText);
                }}
              />
              {form.formState.errors.workingHours && (
                <p className="text-sm text-red-600">{form.formState.errors.workingHours.message}</p>
              )}
            </div>
          </CardContent>
        </Card>



        {/* Привязка к пользователю - только при создании */}
        {!isEditing && (
          <Card>
            <CardHeader>
              <CardTitle>Привязка клиники к аккаунту</CardTitle>
            </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Способ привязки</Label>
              <Select value={assignmentMode} onValueChange={(value) => form.setValue('assignmentMode', value as 'existing' | 'new' | 'none')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Без привязки (назначить позже)</SelectItem>
                  <SelectItem value="existing">Привязать к существующему пользователю</SelectItem>
                  <SelectItem value="new">Создать нового пользователя</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {assignmentMode === 'existing' && (
              <div>
                <Label htmlFor="existingUserId">Выберите пользователя</Label>
                {loadingUsers ? (
                  <div className="text-sm text-gray-500">Загрузка пользователей...</div>
                ) : (
                  <Select value={form.watch('existingUserId')} onValueChange={(value) => form.setValue('existingUserId', value)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Выберите пользователя" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableUsers.length === 0 ? (
                        <SelectItem value="" disabled>
                          Нет доступных пользователей
                        </SelectItem>
                      ) : (
                        availableUsers.map((user: any) => (
                          <SelectItem key={user.id} value={user.id}>
                            <div className="flex flex-col">
                              <span className="font-medium">{user.fullName}</span>
                              <span className="text-xs text-gray-500">
                                {user.email} • Клиник: {user.clinicsCount}
                              </span>
                            </div>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {assignmentMode === 'new' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="newUserFullName">ФИО нового пользователя</Label>
                  <Input
                    id="newUserFullName"
                    {...form.register('newUserFullName')}
                    placeholder="Иванов Иван Иванович"
                  />
                </div>
                
                <div>
                  <Label htmlFor="newUserEmail">Email нового пользователя</Label>
                  <Input
                    id="newUserEmail"
                    type="email"
                    {...form.register('newUserEmail')}
                    placeholder="admin@clinic.ru"
                  />
                </div>
                
                <div>
                  <Label htmlFor="newUserPhone">Телефон нового пользователя</Label>
                  <Input
                    id="newUserPhone"
                    {...form.register('newUserPhone')}
                    placeholder="+7 (999) 123-45-67"
                  />
                </div>
                
                <div>
                  <Label htmlFor="newUserTempPassword">Временный пароль</Label>
                  <Input
                    id="newUserTempPassword"
                    {...form.register('newUserTempPassword')}
                    placeholder="Будет сгенерирован автоматически"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        )}

          </TabsContent>

          <TabsContent value="details" className="space-y-6">
            {/* Детали и контакты - переместить остальные карточки сюда */}
            <Card>
              <CardHeader>
                <CardTitle>Детали и контакты</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Раздел в разработке - будет перенесен из основной вкладки</p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="assignment" className="space-y-6">
            {/* Привязка пользователя - переместить раздел с пользователями */}
            <Card>
              <CardHeader>
                <CardTitle>Привязка пользователя</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Раздел в разработке - будет перенесен из основной вкладки</p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="licenses" className="space-y-6">
            {/* Управление лицензиями */}
            <Card>
              <CardHeader>
                <CardTitle>Управление лицензиями</CardTitle>
                <p className="text-sm text-gray-600">
                  Поиск и управление лицензиями клиники по ИНН
                </p>
              </CardHeader>
              <CardContent>
                <LicenseManager 
                  inn={form.watch('inn') || ''}
                  selectedClinicId={clinic?.id}
                  onLicenseUpdate={(licenses) => {
                    console.log('Licenses updated:', licenses);
                    // TODO: Сохранить лицензии в форме или отправить на сервер
                  }}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Кнопки управления */}
          <div className="flex justify-end space-x-4 mt-6">
            <Button type="button" variant="outline" onClick={onCancel}>
              Отмена
            </Button>
            <Button 
              type="submit" 
              disabled={saveMutation.isPending}
              className="min-w-[120px]"
            >
              {saveMutation.isPending ? 
                (isEditing ? 'Сохранение...' : 'Создание...') : 
                (isEditing ? 'Сохранить изменения' : 'Создать клинику')
              }
            </Button>
          </div>
        </form>
      </Tabs>
    </div>
  );
}