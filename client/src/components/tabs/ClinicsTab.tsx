import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import InputMask from "react-input-mask";
import WorkingHoursEditor from "@/components/WorkingHoursEditor";
import { AsyncFileUpload } from "@/components/upload/AsyncFileUpload";
import { MultipleFileUpload } from "@/components/upload/MultipleFileUpload";

interface Clinic {
  id: string;
  name: string;
  legalName?: string;
  inn?: string;
  ogrn?: string;
  address: string;
  phone?: string;
  phoneExtra?: string;
  email?: string;
  website?: string;
  workingHours?: string;
  workingHoursStructured?: any;
  profile?: string;
  whatsapp?: string;
  telegram?: string;
  youtube?: string;
  vk?: string;
  description?: string;
  logoUrl?: string;
  photos?: string[];
  advantages?: string[];
  isHidden: boolean;
  deletedAt?: string | null;
}

export function ClinicsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingClinic, setEditingClinic] = useState<Clinic | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [removedLogo, setRemovedLogo] = useState(false);
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([]);
  const [showHideDialog, setShowHideDialog] = useState(false);
  const [clinicToHide, setClinicToHide] = useState<Clinic | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [clinicToDelete, setClinicToDelete] = useState<Clinic | null>(null);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [clinicToRestore, setClinicToRestore] = useState<Clinic | null>(null);
  const [showPermanentDeleteDialog, setShowPermanentDeleteDialog] = useState(false);
  const [clinicToPermanentDelete, setClinicToPermanentDelete] = useState<Clinic | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [workingHoursData, setWorkingHoursData] = useState<{text: string, structured: any}>({
    text: '',
    structured: null
  });
  

  // Получение списка клиник
  const { data: clinics = [], isLoading } = useQuery<Clinic[]>({
    queryKey: ['/api/clinics'],
    refetchInterval: 30000,
    staleTime: 0
  });

  // Получение списка удаленных клиник - всегда загружаем для показа счетчика
  const { data: deletedClinics = [] } = useQuery<Clinic[]>({
    queryKey: ['/api/deleted-clinics'],
    refetchInterval: 30000,
    staleTime: 0
  });

  // Хук для получения лицензий клиник - ОПТИМИЗИРОВАНО ДЛЯ ПРОИЗВОДИТЕЛЬНОСТИ
  const { data: clinicsLicenses = {}, isLoading: licensesLoading } = useQuery({
    queryKey: ['/api/clinic-licenses-tabs', clinics?.map(c => c.id).join(',')],
    queryFn: async () => {
      if (!clinics || clinics.length === 0) {
        console.log('🔍 Обычный кабинет (ClinicsTab): Нет клиник для загрузки лицензий');
        return {};
      }
      
      const licensesMap: Record<string, any[]> = {};
      console.log('🔍 Загружаем лицензии для клиник (ClinicsTab):', clinics.map(c => c.id));
      
      const promises = clinics.map(async (clinic) => {
        try {
          const response = await fetch(`/api/clinics/${clinic.id}/licenses`, {
            // Убираем no-cache для лучшего кэширования
            headers: {
              'Cache-Control': 'max-age=300', // 5 минут кэша
            }
          });
          if (response.ok) {
            const data = await response.json();
            console.log(`📄 Полный ответ для клиники ${clinic.id}:`, data);
            // API возвращает объект с полем licenses, извлекаем именно его
            const licenses = Array.isArray(data) ? data : (data.licenses || []);
            console.log(`📄 Извлеченные лицензии для клиники ${clinic.id}:`, licenses);
            return { clinicId: clinic.id, licenses };
          } else {
            console.log(`❌ Ошибка загрузки лицензий для клиники ${clinic.id}:`, response.status);
            return { clinicId: clinic.id, licenses: [] };
          }
        } catch (error) {
          console.error(`Ошибка получения лицензий для клиники ${clinic.id}:`, error);
          return { clinicId: clinic.id, licenses: [] };
        }
      });
      
      const results = await Promise.all(promises);
      results.forEach(({ clinicId, licenses }) => {
        licensesMap[clinicId] = licenses;
      });
      
      console.log('📋 Итоговая карта лицензий (ClinicsTab):', licensesMap);
      return licensesMap;
    },
    enabled: !!clinics && Array.isArray(clinics) && clinics.length > 0,
    staleTime: 5 * 60 * 1000, // 5 минут кэша вместо 1 секунды
    refetchOnWindowFocus: false, // Не перезагружать при фокусе
    refetchInterval: 5 * 60 * 1000, // 5 минут вместо 10 секунд
  });

  // Автоматическое обновление данных
  useAutoRefresh(['/api/clinics', '/api/deleted-clinics'], 30000);

  // Инициализация данных времени работы при редактировании
  useEffect(() => {
    if (editingClinic) {
      setWorkingHoursData({
        text: editingClinic.workingHours || '',
        structured: editingClinic.workingHoursStructured || null
      });
    } else {
      setWorkingHoursData({
        text: '',
        structured: null
      });
    }
  }, [editingClinic]);

  // Мутация для создания/обновления клиники
  const clinicMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const url = editingClinic ? `/api/clinics/${editingClinic.id}` : '/api/clinics';
      const method = editingClinic ? 'PUT' : 'POST';
      
      console.log(`📡 Making ${method} request to ${url}`);
      
      const response = await fetch(url, {
        method,
        body: data,
      });
      
      console.log(`📡 Response status: ${response.status}`);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server error response:', errorText);
        throw new Error(`Ошибка сервера: ${response.status}`);
      }
      
      const result = await response.json();
      console.log('📡 Response data:', result);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clinics'] });
      setShowForm(false);
      setEditingClinic(null);
      // Сброс состояний загрузки файлов
      setLogoPreview(null);
      setPhotoPreviews([]);
      setRemovedLogo(false);
      setRemovedPhotos([]);
      toast({
        title: "Успех",
        description: editingClinic ? "Клиника обновлена" : "Клиника создана",
      });
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Мутация для удаления клиники (перемещение в корзину)
  const deleteMutation = useMutation({
    mutationFn: async (clinicId: string) => {
      const response = await fetch(`/api/clinics/${clinicId}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Ошибка удаления');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/deleted-clinics'] });
      setShowTrash(true); // Автоматически показать корзину после удаления
      toast({
        title: "Успех",
        description: "Клиника перемещена в корзину",
      });
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: "Ошибка при удалении клиники",
        variant: "destructive",
      });
    },
  });

  // Мутация для переключения видимости клиники
  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ clinicId, isHidden }: { clinicId: string; isHidden: boolean }) => {
      const response = await fetch(`/api/clinics/${clinicId}/toggle-visibility`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isHidden: !isHidden }),
      });
      if (!response.ok) throw new Error('Ошибка изменения видимости');
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/clinics'] });
      // Инвалидируем связанные данные для каскадного обновления
      queryClient.invalidateQueries({ queryKey: ['/api/doctors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/services'] });
      queryClient.invalidateQueries({ queryKey: ['/api/appointments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/reviews'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      
      // Показываем уведомление об успешном изменении
      const action = variables.isHidden ? 'показана' : 'скрыта';
      toast({
        title: "Успешно",
        description: `Клиника ${action}. Все связанные данные обновлены.`,
      });
    },
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Предотвращаем множественные отправки
    if (clinicMutation.isPending) {
      console.log('⚠️ Form submission already in progress, ignoring');
      return;
    }
    
    try {
      console.log('🔍 ClinicsTab submit started');
      
      // Создаем чистую FormData вместо получения из формы (чтобы избежать пустых File() объектов)
      const formData = new FormData();
      
      // Получаем данные формы вручную
      const form = e.currentTarget;
      const formDataObj = new FormData(form);
      
      // Добавляем только текстовые поля (исключаем file input-ы)
      // Поля, которые должны быть отправлены даже если они пустые (для очистки)
      const nullableFields = ['legalName', 'inn', 'ogrn', 'description', 'city', 'phone', 'phoneExtra', 'email', 'website', 'whatsapp', 'telegram', 'youtube', 'vk'];
      
      for (const [key, value] of Array.from(formDataObj.entries())) {
        if (!(value instanceof File)) {
          // Для nullable полей отправляем даже пустые строки
          if (nullableFields.includes(key) || value !== '') {
            formData.append(key, value as string);
          }
        }
      }
      
      // Добавляем URL загруженных файлов вместо блобов (быстрее)
      if (logoPreview) {
        formData.append('logoUrl', logoPreview);
        console.log('📦 Added logo URL to FormData:', logoPreview);
      }
      
      // Добавляем URL фотографий из state
      if (photoPreviews.length > 0) {
        formData.append('photoUrls', JSON.stringify(photoPreviews));
        console.log('📦 Added photo URLs to FormData:', photoPreviews);
      }
      
      // Добавляем флаги удаления
      if (removedLogo) {
        formData.append('removeLogo', 'true');
        console.log('🗑️ Added removeLogo flag');
      }
      
      if (removedPhotos.length > 0) {
        // Отправляем конкретные URL фото для удаления
        formData.append('removePhotos', JSON.stringify(removedPhotos));
        formData.append('removedPhotoCount', removedPhotos.length.toString());
        console.log('🗑️ Added specific photos to remove:', removedPhotos);
      }
      
      // Логируем все поля FormData для отладки
      console.log('📋 FormData entries:');
      const entries = Array.from(formData.entries());
      entries.forEach(([key, value]) => {
        console.log(`  ${key}:`, value instanceof File ? `File(${value.name || 'blob'})` : value);
      });
      
      console.log('🚀 Submitting form with URLs:', {
        hasLogo: !!logoPreview,
        logoUrl: logoPreview,
        photosCount: photoPreviews.length,
        photoUrls: photoPreviews
      });
      
      clinicMutation.mutate(formData);
    } catch (error) {
      console.error('Error preparing form data:', error);
      toast({
        title: "Ошибка",
        description: "Ошибка подготовки данных формы",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (clinic: Clinic) => {
    setEditingClinic(clinic);
    setShowForm(true);
  };

  const handleDelete = (clinic: Clinic) => {
    setClinicToDelete(clinic);
    setShowDeleteDialog(true);
  };

  const confirmDeleteClinic = () => {
    if (clinicToDelete) {
      deleteMutation.mutate(clinicToDelete.id);
      setShowDeleteDialog(false);
      setClinicToDelete(null);
    }
  };

  const cancelDeleteClinic = () => {
    setShowDeleteDialog(false);
    setClinicToDelete(null);
  };

  const handleToggleVisibility = (clinic: Clinic) => {
    // Показываем предупреждение только при СКРЫТИИ видимой клиники
    if (!clinic.isHidden) {
      setClinicToHide(clinic);
      setShowHideDialog(true);
    } else {
      // Для показа клиники сразу выполняем действие
      toggleVisibilityMutation.mutate({ clinicId: clinic.id, isHidden: clinic.isHidden });
    }
  };

  const confirmHideClinic = () => {
    if (clinicToHide) {
      toggleVisibilityMutation.mutate({ clinicId: clinicToHide.id, isHidden: clinicToHide.isHidden });
      setShowHideDialog(false);
      setClinicToHide(null);
    }
  };

  const cancelHideClinic = () => {
    setShowHideDialog(false);
    setClinicToHide(null);
  };

  // Мутация для восстановления клиники
  const restoreMutation = useMutation({
    mutationFn: async (clinicId: string) => {
      const response = await fetch(`/api/clinics/${clinicId}/restore`, { method: 'PUT' });
      if (!response.ok) throw new Error('Ошибка восстановления');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/deleted-clinics'] });
      setShowTrash(false); // Вернуться к списку клиник после восстановления
      toast({
        title: "Успех",
        description: "Клиника восстановлена",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось восстановить клинику",
        variant: "destructive",
      });
    },
  });

  // Мутация для окончательного удаления клиники
  const permanentDeleteMutation = useMutation({
    mutationFn: async (clinicId: string) => {
      const response = await fetch(`/api/clinics/${clinicId}/permanent`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Ошибка окончательного удаления');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deleted-clinics'] });
      toast({
        title: "Успех",
        description: "Клиника окончательно удалена",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось окончательно удалить клинику",
        variant: "destructive",
      });
    },
  });

  const handleRestore = (clinic: Clinic) => {
    setClinicToRestore(clinic);
    setShowRestoreDialog(true);
  };

  const confirmRestoreClinic = () => {
    if (clinicToRestore) {
      restoreMutation.mutate(clinicToRestore.id);
      setShowRestoreDialog(false);
      setClinicToRestore(null);
    }
  };

  const cancelRestoreClinic = () => {
    setShowRestoreDialog(false);
    setClinicToRestore(null);
  };

  const handlePermanentDelete = (clinic: Clinic) => {
    setClinicToPermanentDelete(clinic);
    setShowPermanentDeleteDialog(true);
  };

  const confirmPermanentDelete = () => {
    if (clinicToPermanentDelete) {
      permanentDeleteMutation.mutate(clinicToPermanentDelete.id);
      setShowPermanentDeleteDialog(false);
      setClinicToPermanentDelete(null);
    }
  };

  const cancelPermanentDelete = () => {
    setShowPermanentDeleteDialog(false);
    setClinicToPermanentDelete(null);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="content-header">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96 mt-2" />
        </div>
        <div className="flex justify-between items-center flex-wrap gap-4">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="mobile-card-grid">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="mobile-card">
              <div className="flex flex-col sm:flex-row sm:space-x-4 space-y-4 sm:space-y-0">
                <div className="flex-shrink-0 self-center sm:self-start">
                  <Skeleton className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg mx-auto sm:mx-0" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-center sm:text-left space-y-2">
                    <Skeleton className="h-6 w-48 mx-auto sm:mx-0" />
                    <Skeleton className="h-4 w-32 mx-auto sm:mx-0" />
                    <Skeleton className="h-4 w-40 mx-auto sm:mx-0" />
                    <div className="flex justify-center sm:justify-start space-x-2 mt-3">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <Skeleton className="h-8 w-8 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (showForm) {
    return (
      <div className="space-y-6">
        <div className="content-header">
          <h1 className="content-title">
            {editingClinic ? 'Редактирование клиники' : 'Добавление клиники'}
          </h1>
          <p className="content-description">Заполните информацию о клинике</p>
        </div>
        <form onSubmit={handleSubmit} className="clinic-form space-y-6">
          <div className="form-header-actions">
            <button type="button" className="back-form-btn" onClick={() => {
              setShowForm(false);
              setEditingClinic(null);
              setLogoPreview(null);
              setPhotoPreviews([]);
              setRemovedLogo(false);
              setRemovedPhotos([]);
            }}>
              <i className="fas fa-arrow-left"></i> Назад
            </button>
            <button 
              type="submit" 
              className="save-btn" 
              disabled={clinicMutation.isPending}
              style={{ 
                opacity: clinicMutation.isPending ? 0.6 : 1,
                cursor: clinicMutation.isPending ? 'not-allowed' : 'pointer'
              }}
            >
              {clinicMutation.isPending ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Название центра</label>
              <input 
                type="text" 
                name="name"
                className="form-control" 
                placeholder="Введите название клиники" 
                defaultValue={editingClinic?.name || ''} 
                required 
                minLength={2}
                onInvalid={(e) => {
                  const target = e.target as HTMLInputElement;
                  if (target.validity.valueMissing) {
                    target.setCustomValidity('Название клиники обязательно');
                  } else if (target.validity.tooShort) {
                    target.setCustomValidity('Название должно содержать минимум 2 символа');
                  }
                }}
                onInput={(e) => {
                  const target = e.target as HTMLInputElement;
                  target.setCustomValidity('');
                }}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Юр. наименование</label>
              <input 
                type="text" 
                name="legalName"
                className="form-control" 
                placeholder="Полное юридическое наименование организации" 
                defaultValue={editingClinic?.legalName || ''} 
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">ИНН</label>
              <input 
                type="text" 
                name="inn"
                className="form-control" 
                placeholder="Введите ИНН (10 или 12 цифр)" 
                defaultValue={editingClinic?.inn || ''} 
                maxLength={12}
              />
            </div>
            <div className="form-group">
              <label className="form-label">ОГРН</label>
              <input 
                type="text" 
                name="ogrn"
                className="form-control" 
                placeholder="Введите ОГРН (13 или 15 цифр)" 
                defaultValue={editingClinic?.ogrn || ''} 
                maxLength={15}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Логотип клиники</label>
              <div className="logo-upload-container">
                <AsyncFileUpload
                  fileType="clinicLogo"
                  userId="current_user"
                  clinicId="default"
                  onComplete={(result) => {
                    console.log('Логотип клиники загружен:', result);
                    setLogoPreview(result.fileUrl);
                    toast({
                      title: "Логотип загружен",
                      description: "Логотип клиники успешно загружен",
                    });
                  }}
                  onError={(error) => {
                    toast({
                      title: "Ошибка загрузки логотипа",
                      description: error,
                      variant: "destructive"
                    });
                  }}
                />
                
                {/* Превью нового загруженного логотипа */}
                {logoPreview && (
                  <div className="logo-preview-wrapper mt-2" style={{ position: 'relative', display: 'inline-block', border: '2px solid green', padding: '10px', borderRadius: '5px' }}>
                    <img src={logoPreview} alt="Новый логотип" className="max-w-32 max-h-32 object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setLogoPreview(null);
                      }}
                      style={{ 
                        position: 'absolute', top: '-5px', right: '-5px', 
                        background: 'red', color: 'white', border: 'none', 
                        borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer',
                        fontSize: '16px', fontWeight: 'bold'
                      }}
                    >
                      ×
                    </button>
                  </div>
                )}
                
                {/* Превью существующего логотипа */}
                {editingClinic?.logoUrl && !logoPreview && (
                  <div style={{ marginTop: '15px' }}>
                    <p style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '10px', color: '#666' }}>
                      Текущий логотип:
                    </p>
                    <div style={{ 
                      position: 'relative', 
                      display: 'inline-block',
                      border: '2px solid #ddd',
                      borderRadius: '8px',
                      overflow: 'hidden'
                    }}>
                      <img 
                        src={editingClinic.logoUrl} 
                        alt="Текущий логотип" 
                        style={{ 
                          width: '80px', 
                          height: '80px', 
                          objectFit: 'cover',
                          display: 'block'
                        }} 
                      />
                      <button
                        type="button"
                        onClick={() => {
                          console.log('🗑️ REMOVE LOGO CLICKED in ClinicsTab');
                          // Удаляем логотип из клиники
                          if (editingClinic) {
                            setEditingClinic({...editingClinic, logoUrl: undefined});
                            setRemovedLogo(true);
                          }
                        }}
                        style={{ 
                          position: 'absolute', 
                          top: '5px', 
                          right: '5px', 
                          background: '#ff4757', 
                          color: 'white', 
                          border: 'none', 
                          borderRadius: '50%', 
                          width: '24px', 
                          height: '24px', 
                          cursor: 'pointer',
                          fontSize: '14px', 
                          fontWeight: 'bold',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                          zIndex: 10
                        }}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                )}

              </div>
            </div>

          </div>

          <div className="form-row">
            <div className="form-group form-full-row">
              <label className="form-label">Фотографии клиники</label>
              <div className="photos-upload-container">
                <MultipleFileUpload
                  fileType="clinicPhoto"
                  userId="current_user"
                  clinicId="default"
                  maxFiles={10}
                  onComplete={(results) => {
                    console.log('Множественные фото клиники загружены:', results);
                    const newUrls = results.map(r => r.fileUrl);
                    setPhotoPreviews(prev => [...prev, ...newUrls]);
                    toast({
                      title: "Фото загружены",
                      description: `Успешно загружено ${results.length} фото клиники`,
                    });
                  }}
                  onError={(error) => {
                    toast({
                      title: "Ошибка загрузки фото",
                      description: error,
                      variant: "destructive"
                    });
                  }}
                />
                
                {/* Превью существующих фотографий */}
                {editingClinic?.photos && editingClinic.photos.length > 0 && (
                  <div style={{ marginTop: '15px' }}>
                    <p style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '10px', color: '#666' }}>
                      Текущие фотографии: {editingClinic.photos.length}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                      {editingClinic.photos.map((photo, index) => (
                        <div 
                          key={`existing-photo-${index}`} 
                          style={{ 
                            position: 'relative', 
                            display: 'inline-block',
                            border: '2px solid #ddd',
                            borderRadius: '8px',
                            overflow: 'hidden'
                          }}
                        >
                          <img 
                            src={photo} 
                            alt={`Текущее фото ${index + 1}`} 
                            style={{ 
                              width: '80px', 
                              height: '80px', 
                              objectFit: 'cover',
                              display: 'block'
                            }} 
                          />
                          <button
                            type="button"
                            onClick={() => {
                              console.log('🗑️ REMOVE PHOTO CLICKED in ClinicsTab:', index);
                              // Удаляем фото из списка существующих фотографий
                              if (editingClinic && editingClinic.photos) {
                                const photoToRemove = editingClinic.photos[index];
                                const updatedPhotos = editingClinic.photos.filter((_, i) => i !== index);
                                setEditingClinic({...editingClinic, photos: updatedPhotos});
                                setRemovedPhotos(prev => [...prev, photoToRemove]);
                              }
                            }}
                            style={{ 
                              position: 'absolute', 
                              top: '5px', 
                              right: '5px', 
                              background: '#ff4757', 
                              color: 'white', 
                              border: 'none', 
                              borderRadius: '50%', 
                              width: '24px', 
                              height: '24px', 
                              cursor: 'pointer',
                              fontSize: '14px', 
                              fontWeight: 'bold',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                              zIndex: 10
                            }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group form-full-row">
              <label className="form-label">Адрес центра</label>
              <input 
                type="text" 
                name="address"
                className="form-control" 
                placeholder="Введите адрес клиники" 
                defaultValue={editingClinic?.address || ''} 
                required
                minLength={5}
                onInvalid={(e) => {
                  const target = e.target as HTMLInputElement;
                  if (target.validity.valueMissing) {
                    target.setCustomValidity('Адрес клиники обязателен');
                  } else if (target.validity.tooShort) {
                    target.setCustomValidity('Адрес должен содержать минимум 5 символов');
                  }
                }}
                onInput={(e) => {
                  const target = e.target as HTMLInputElement;
                  target.setCustomValidity('');
                }}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Телефон приемной</label>
              <InputMask
                mask="+7 (999) 999-99-99"
                defaultValue={editingClinic?.phone || ''}
                maskChar=" "
              >
                {(inputProps: any) => (
                  <input 
                    {...inputProps}
                    type="tel" 
                    name="phone"
                    className="form-control" 
                    placeholder="+7 (___) ___-__-__"
                    required
                    onInvalid={(e) => {
                      const target = e.target as HTMLInputElement;
                      if (target.validity.valueMissing) {
                        target.setCustomValidity('Телефон клиники обязателен');
                      }
                    }}
                    onInput={(e) => {
                      const target = e.target as HTMLInputElement;
                      target.setCustomValidity('');
                    }}
                  />
                )}
              </InputMask>
            </div>
            <div className="form-group">
              <label className="form-label">Дополнительный телефон</label>
              <InputMask
                mask="+7 (999) 999-99-99"
                defaultValue={editingClinic?.phoneExtra || ''}
                maskChar=" "
              >
                {(inputProps: any) => (
                  <input 
                    {...inputProps}
                    type="tel" 
                    name="phoneExtra"
                    className="form-control" 
                    placeholder="+7 (___) ___-__-__"
                  />
                )}
              </InputMask>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Вебсайт</label>
              <input 
                type="url" 
                name="website"
                className="form-control" 
                placeholder="https://example.com" 
                defaultValue={editingClinic?.website || ''}
                onInvalid={(e) => {
                  const target = e.target as HTMLInputElement;
                  if (target.validity.typeMismatch) {
                    target.setCustomValidity('Неверный формат сайта (должен начинаться с http:// или https://)');
                  }
                }}
                onInput={(e) => {
                  const target = e.target as HTMLInputElement;
                  target.setCustomValidity('');
                }}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Эл.почта</label>
              <input 
                type="email" 
                name="email"
                className="form-control" 
                placeholder="email@example.com" 
                defaultValue={editingClinic?.email || ''}
                onInvalid={(e) => {
                  const target = e.target as HTMLInputElement;
                  if (target.validity.typeMismatch) {
                    target.setCustomValidity('Неверный формат email');
                  }
                }}
                onInput={(e) => {
                  const target = e.target as HTMLInputElement;
                  target.setCustomValidity('');
                }}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group form-full-row">
              <label className="form-label">Социальные сети</label>
              <div className="social-inputs space-y-2">
                <input 
                  type="text" 
                  name="whatsapp"
                  className="form-control" 
                  placeholder="WhatsApp" 
                  defaultValue={editingClinic?.whatsapp || ''} 
                />
                <input 
                  type="text" 
                  name="telegram"
                  className="form-control" 
                  placeholder="Telegram" 
                  defaultValue={editingClinic?.telegram || ''} 
                />
                <input 
                  type="text" 
                  name="youtube"
                  className="form-control" 
                  placeholder="Youtube" 
                  defaultValue={editingClinic?.youtube || ''} 
                />
                <input 
                  type="text" 
                  name="vk"
                  className="form-control" 
                  placeholder="VK" 
                  defaultValue={editingClinic?.vk || ''} 
                />
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group form-full-row">
              <label className="form-label">Время работы</label>
              <WorkingHoursEditor 
                value={workingHoursData.text}
                initialData={workingHoursData.structured}
                onChange={(formattedText: string, structuredData: any) => {
                  setWorkingHoursData({ text: formattedText, structured: structuredData });
                }}
              />
              <input 
                type="hidden" 
                name="workingHours"
                value={workingHoursData.text}
              />
              <input 
                type="hidden" 
                name="workingHoursStructured"
                value={JSON.stringify(workingHoursData.structured)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Профиль клиники</label>
              <select name="profile" className="form-control" defaultValue={editingClinic?.profile || 'plastic-surgery'}>
                <option value="plastic-surgery">Пластическая хирургия</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group form-full-row">
              <label className="form-label">Описание центра</label>
              <textarea 
                name="description"
                className="form-control" 
                placeholder="Опишите вашу клинику" 
                rows={4}
                defaultValue={editingClinic?.description || ''} 
              />
            </div>
          </div>

          {/* Дополнительная кнопка сохранения под описанием */}
          <div className="form-header-actions" style={{ 
            marginTop: '20px', 
            marginBottom: '20px'
          }}>
            <button type="button" className="back-form-btn" onClick={() => {
              setShowForm(false);
              setEditingClinic(null);
              setLogoPreview(null);
              setPhotoPreviews([]);
              setRemovedLogo(false);
              setRemovedPhotos([]);
            }}>
              <i className="fas fa-arrow-left"></i> Назад
            </button>
            <button 
              type="submit" 
              className="save-btn" 
              disabled={clinicMutation.isPending}
              style={{ 
                opacity: clinicMutation.isPending ? 0.6 : 1,
                cursor: clinicMutation.isPending ? 'not-allowed' : 'pointer'
              }}
            >
              {clinicMutation.isPending ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      
      <div className="content-header">
        <h1 className="content-title">Профиль клиники</h1>
        <p className="content-description">Управление профилями ваших клиник</p>
      </div>



      <div className="flex gap-3 mb-6">
        <button 
          className="add-clinic-btn"
          onClick={() => {
            setEditingClinic(null);
            setShowForm(true);
          }}
        >
          ДОБАВИТЬ КЛИНИКУ
        </button>
{(deletedClinics.length > 0 || showTrash) && (
          <button 
            className={`h-12 px-4 py-2 border rounded-md font-medium transition-colors ${
              showTrash 
                ? 'bg-red-50 border-red-200 text-red-700' 
                : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
            }`}
            onClick={() => setShowTrash(!showTrash)}
          >
            <i className={`fas ${showTrash ? 'fa-arrow-left' : 'fa-trash'} mr-2`}></i>
            {showTrash ? 'Вернуться к клиникам' : `Корзина (${deletedClinics.length})`}
          </button>
        )}
      </div>

      {/* Список клиник или корзина */}
      {showTrash ? (
        <div className="space-y-4">
          <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <i className="fas fa-exclamation-triangle text-red-400"></i>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">
                  <strong>Корзина удаленных клиник.</strong> Клиники будут автоматически удалены через 30 дней.
                </p>
              </div>
            </div>
          </div>
          
          {deletedClinics.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <i className="fas fa-trash text-4xl mb-4 text-gray-300"></i>
              <p>Корзина пуста</p>
            </div>
          ) : (
            <div className="space-y-4">
              {deletedClinics.map((clinic) => (
                <div key={clinic.id} className="bg-red-50 rounded-lg shadow-sm p-6 border-l-4 border-red-400">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{clinic.name}</h3>
                      <span className="text-xs text-red-600 font-medium">УДАЛЕНА</span>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleRestore(clinic)}
                        className="w-8 h-8 bg-green-100 text-green-600 rounded-full flex items-center justify-center hover:bg-green-500 hover:text-white transition-colors"
                        title="Восстановить"
                      >
                        <i className="fas fa-undo text-sm"></i>
                      </button>
                      <button
                        onClick={() => handlePermanentDelete(clinic)}
                        className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors"
                        title="Удалить навсегда"
                      >
                        <i className="fas fa-times text-sm"></i>
                      </button>
                    </div>
                  </div>
                  <p className="text-gray-600 text-sm mb-4">{clinic.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                      В корзине
                    </span>
                    <div className="flex items-center text-sm text-gray-500">
                      <i className="fas fa-phone mr-2"></i>
                      <span>{clinic.phone}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="clinics-list space-y-4">
          {clinics.map((clinic) => (
          <div key={clinic.id} className={`bg-white rounded-lg shadow-sm p-6 border-l-4 ${clinic.isHidden ? 'border-red-400 opacity-75' : 'border-green-400'}`}>
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-start space-x-4">
                {/* Логотип клиники */}
                {clinic.logoUrl && (
                  <div className="flex-shrink-0">
                    <img 
                      src={clinic.logoUrl} 
                      alt={`Логотип ${clinic.name}`}
                      className="w-16 h-16 object-cover rounded-lg border-2 border-gray-200"
                      onError={(e) => {
                        console.error(`❌ Ошибка загрузки логотипа: ${clinic.logoUrl}`);
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-lg font-semibold text-gray-900">{clinic.name}</h3>
                    {/* Бейдж лицензии */}
                    {clinicsLicenses[clinic.id] && clinicsLicenses[clinic.id].length > 0 ? (
                      <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                        <i className="fas fa-certificate mr-1"></i>
                        Лицензирована
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 rounded-full">
                        <i className="fas fa-exclamation-triangle mr-1"></i>
                        Без лицензии
                      </span>
                    )}
                  </div>
                  <div className="flex items-center mt-2 text-sm text-gray-600">
                    <i className="fas fa-map-marker-alt mr-2"></i>
                    <span>{clinic.address}</span>
                  </div>
                  {/* Информация о лицензиях */}
                  {clinicsLicenses[clinic.id] && clinicsLicenses[clinic.id].length > 0 && (
                    <div className="mt-2 text-xs text-gray-500">
                      <i className="fas fa-file-alt mr-1"></i>
                      Лицензий: {clinicsLicenses[clinic.id].length} 
                      {clinicsLicenses[clinic.id][0] && (
                        <span className="ml-2">
                          (№ {clinicsLicenses[clinic.id][0].licenseNumber})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => handleEdit(clinic)}
                  className="w-8 h-8 bg-[var(--primary-light)] primary-text rounded-full flex items-center justify-center hover:primary-bg hover:text-white transition-colors"
                  title="Редактировать"
                >
                  <i className="fas fa-pencil-alt text-sm"></i>
                </button>
                <button
                  onClick={() => handleToggleVisibility(clinic)}
                  className={`w-8 h-8 ${
                    clinic.isHidden 
                      ? 'bg-red-100 text-red-600 hover:bg-red-500' 
                      : 'bg-green-100 text-green-600 hover:bg-green-500'
                  } rounded-full flex items-center justify-center hover:text-white transition-colors`}
                  title={clinic.isHidden ? "Показать" : "Скрыть"}
                >
                  <i className={`fas ${clinic.isHidden ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                </button>
                <button
                  onClick={() => handleDelete(clinic)}
                  className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors"
                  title="Удалить"
                >
                  <i className="fas fa-trash text-sm"></i>
                </button>
              </div>
            </div>
            <p className="text-gray-600 text-sm mb-4">{clinic.description}</p>
            <div className="flex items-center justify-between">
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                clinic.isHidden 
                  ? 'bg-red-100 text-red-800'
                  : 'bg-green-100 text-green-800'
              }`}>
                {clinic.isHidden ? 'Скрыта' : 'Активна'}
              </span>
              <div className="flex items-center text-sm text-gray-500">
                <i className="fas fa-phone mr-2"></i>
                <span>{clinic.phone}</span>
              </div>
            </div>
          </div>
        ))}

          {clinics.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              Клиники не найдены. Добавьте первую клинику.
            </div>
          )}
        </div>
      )}

      {/* Модальное окно подтверждения скрытия клиники */}
      <AlertDialog open={showHideDialog} onOpenChange={setShowHideDialog}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-gray-900">
              Скрыть клинику?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-gray-600">
              <div className="space-y-3">
                <div>
                  Вы уверены, что хотите скрыть клинику <strong>"{clinicToHide?.name}"</strong>?
                </div>
                <div>
                  <div>При скрытии клиники будут также скрыты:</div>
                  <ul className="list-disc list-inside space-y-1 text-gray-500 mt-2">
                    <li>Все врачи этой клиники</li>
                    <li>Все услуги клиники</li>
                    <li>Все записи к врачам</li>
                    <li>Все отзывы о клинике</li>
                  </ul>
                </div>
                <div className="text-amber-600 font-medium">
                  Данные не будут отображаться на сайте и в разделах управления.
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2">
            <AlertDialogCancel 
              onClick={cancelHideClinic}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Отмена
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmHideClinic}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
            >
              Да, скрыть
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Модальное окно подтверждения удаления клиники */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-gray-900">
              Удалить клинику?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-gray-600 space-y-3">
              <div>
                Вы уверены, что хотите удалить клинику <strong>"{clinicToDelete?.name}"</strong>?
              </div>
              <div className="bg-blue-50 p-3 rounded-md">
                <div className="text-blue-700 font-medium">
                  <i className="fas fa-info-circle mr-2"></i>
                  Клиника попадёт в корзину
                </div>
                <div className="text-blue-600 text-sm mt-1">
                  Её можно будет восстановить в течение 30 дней, после чего она будет удалена навсегда.
                </div>
              </div>
              <div className="text-gray-600 text-sm">
                Все связанные данные (врачи, услуги, записи, отзывы) временно скроются с сайта.
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2">
            <AlertDialogCancel 
              onClick={cancelDeleteClinic}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Отмена
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDeleteClinic}
              className="px-4 py-2 text-sm font-medium text-white bg-orange-600 border border-transparent rounded-md hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500"
            >
              В корзину
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Модальное окно подтверждения восстановления клиники */}
      <AlertDialog open={showRestoreDialog} onOpenChange={setShowRestoreDialog}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-gray-900">
              Восстановить клинику?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-gray-600">
              <div className="space-y-3">
                <div>
                  Вы уверены, что хотите восстановить клинику <strong>"{clinicToRestore?.name}"</strong>?
                </div>
                <div className="bg-green-50 p-3 rounded-md">
                  <div className="text-green-700 font-medium">
                    <i className="fas fa-check-circle mr-2"></i>
                    Клиника будет восстановлена
                  </div>
                  <div className="text-green-600 text-sm mt-1">
                    Все связанные данные (врачи, услуги, записи, отзывы) снова станут доступны на сайте.
                  </div>
                </div>
                <div className="text-gray-600 text-sm">
                  Клиника появится в общем списке и будет видна пользователям.
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2">
            <AlertDialogCancel 
              onClick={cancelRestoreClinic}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Отмена
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmRestoreClinic}
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
            >
              Да, восстановить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Модальное окно подтверждения окончательного удаления */}
      <AlertDialog open={showPermanentDeleteDialog} onOpenChange={setShowPermanentDeleteDialog}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-semibold text-gray-900">
              Удалить навсегда?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-gray-600">
              <div className="space-y-3">
                <div>
                  Вы уверены, что хотите окончательно удалить клинику <strong>"{clinicToPermanentDelete?.name}"</strong>?
                </div>
                <div className="bg-red-50 p-3 rounded-md border-l-4 border-red-400">
                  <div className="text-red-700 font-medium">
                    <i className="fas fa-exclamation-triangle mr-2"></i>
                    ВНИМАНИЕ! Это действие необратимо
                  </div>
                  <div className="text-red-600 text-sm mt-1">
                    Все данные клиники будут удалены навсегда и не подлежат восстановлению.
                  </div>
                </div>
                <div className="text-gray-600 text-sm">
                  Будут удалены все связанные данные: врачи, услуги, записи, отзывы, история.
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-2">
            <AlertDialogCancel 
              onClick={cancelPermanentDelete}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Отмена
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmPermanentDelete}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
            >
              Да, удалить навсегда
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}