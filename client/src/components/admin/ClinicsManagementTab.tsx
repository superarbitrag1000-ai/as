import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Eye, EyeOff, Search, Edit2, MapPin, Phone, Mail, Plus, Trash2, User, UserX, Shield } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import SuperAdminClinicForm from '@/components/admin/SuperAdminClinicForm';
import AssignUserDialog from '@/components/admin/AssignUserDialog';



export default function ClinicsManagementTab() {
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingClinic, setEditingClinic] = useState(null);
  const [assigningClinic, setAssigningClinic] = useState(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: clinics = [], isLoading } = useQuery({
    queryKey: ['/api/admin/clinics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/clinics?includeHidden=true', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      return await response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
  });

  // Принудительная очистка кэша для исправления проблем
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).queryClient) {
      const queryClient = (window as any).queryClient;
      // Полная очистка всех license-related запросов
      queryClient.removeQueries({ predicate: (query: any) => 
        query.queryKey.some((key: string) => 
          key && typeof key === 'string' && 
          (key.includes('license') || key.includes('License'))
        )
      });
      queryClient.clear(); // Радикальная очистка всего кэша
      console.log('🧹 Кэш полностью очищен для исправления проблем с лицензиями');
    }
  }, []);

  // Хук для получения лицензий клиник
  const { data: clinicsLicenses = {}, refetch: refetchLicenses, isLoading: licensesLoading } = useQuery({
    queryKey: ['/api/admin/clinic-licenses', clinics?.map((c: any) => c.id).join(',')],
    queryFn: async () => {
      const clinicsArray = Array.isArray(clinics) ? clinics : [];
      
      if (clinicsArray.length === 0) {
        console.log('🔍 Супер-админ: Нет клиник для загрузки лицензий');
        return {};
      }
      
      const licensesMap: Record<string, any[]> = {};
      console.log('🔍 Загружаем лицензии для клиник (супер-админ):', clinicsArray.map(c => c.id));
      
      // Получаем лицензии для каждой клиники
      for (const clinic of clinicsArray) {
        try {
          const response = await fetch(`/api/clinics/${clinic.id}/licenses?t=${Date.now()}`, {
            cache: 'no-cache',
            headers: {
              'Cache-Control': 'no-cache, no-store, must-revalidate',
              'Pragma': 'no-cache'
            }
          });
          if (response.ok) {
            const data = await response.json();
            console.log(`📄 Полный ответ для клиники ${clinic.id}:`, data);
            // API возвращает объект с полем licenses, извлекаем именно его
            const licenses = Array.isArray(data) ? data : (data.licenses || []);
            console.log(`📄 Извлеченные лицензии для клиники ${clinic.id}:`, licenses);
            licensesMap[clinic.id] = licenses;
          } else {
            console.log(`❌ Ошибка загрузки лицензий для клиники ${clinic.id}:`, response.status);
            licensesMap[clinic.id] = [];
          }
        } catch (error) {
          console.error(`Ошибка получения лицензий для клиники ${clinic.id}:`, error);
          licensesMap[clinic.id] = [];
        }
      }
      
      console.log('📋 Итоговая карта лицензий (супер-админ):', licensesMap);
      return licensesMap;
    },
    enabled: !!clinics && Array.isArray(clinics) && clinics.length > 0,
    staleTime: 1000,
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
  });



  // Мутация для удаления клиники
  const deleteClinicMutation = useMutation({
    mutationFn: async (clinicId: string) => {
      await apiRequest('DELETE', `/api/admin/clinics/${clinicId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/deleted-clinics'] });
      toast({ 
        title: 'Клиника удалена', 
        description: 'Клиника перемещена в корзину' 
      });
    },
    onError: (error) => {
      toast({ 
        title: 'Ошибка удаления', 
        description: 'Не удалось удалить клинику',
        variant: 'destructive' 
      });
      console.error('Error deleting clinic:', error);
    }
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: async (data: { id: string; isHidden: boolean }) => {
      const response = await apiRequest('PATCH', `/api/admin/clinics/${data.id}/toggle-visibility`, { isHidden: data.isHidden });
      return response.json();
    },
    onMutate: async ({ id, isHidden }) => {
      // Оптимистичное обновление - показываем изменения сразу
      await queryClient.cancelQueries({ queryKey: ['/api/admin/clinics'] });
      const previousClinics = queryClient.getQueryData(['/api/admin/clinics']);
      
      queryClient.setQueryData(['/api/admin/clinics'], (old: any) => {
        if (!old) return old;
        return old.map((clinic: any) => 
          clinic.id === id 
            ? { ...clinic, isHidden }
            : clinic
        );
      });
      
      return { previousClinics };
    },
    onError: (err, variables, context) => {
      // Откатываем изменения при ошибке
      if (context?.previousClinics) {
        queryClient.setQueryData(['/api/admin/clinics'], context.previousClinics);
      }
      toast({ title: 'Ошибка изменения видимости', variant: 'destructive' });
    },
    onSuccess: () => {
      // Синхронизируем с обычным кабинетом клиники
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey;
          return Array.isArray(key) && key[0] === '/api/clinics';
        }
      });
      toast({ title: 'Видимость клиники изменена' });
    },
  });

  // Убеждаемся что clinics - это массив
  const clinicsArray = Array.isArray(clinics) ? clinics : [];
  
  const filteredClinics = clinicsArray.filter((clinic: any) => {
    // Фильтруем только НЕ удаленные клиники в управлении клиниками
    const isNotDeleted = !clinic.deletedAt;
    
    const matchesSearch = 
      (clinic.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (clinic.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (clinic.address || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (clinic.inn || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    return isNotDeleted && matchesSearch;
  });

  // Обработчики форм
  const handleCreateSuccess = () => {
    setShowCreateForm(false);
    queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
  };

  const handleCreateCancel = () => {
    setShowCreateForm(false);
  };

  const handleEditSuccess = () => {
    setEditingClinic(null);
    queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
  };

  const handleEditCancel = () => {
    setEditingClinic(null);
  };

  // Если показываем форму создания, рендерим только её
  if (showCreateForm) {
    return (
      <SuperAdminClinicForm 
        onSuccess={handleCreateSuccess}
        onCancel={handleCreateCancel}
      />
    );
  }

  // Если редактируем клинику, показываем форму редактирования
  if (editingClinic) {
    return (
      <SuperAdminClinicForm 
        clinic={editingClinic}
        onSuccess={handleEditSuccess}
        onCancel={handleEditCancel}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-48 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Управление клиниками</h2>
        <p className="text-gray-600">Редактирование информации о всех клиниках</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Поиск по названию, описанию, адресу или ИНН..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          <span>Создать клинику</span>
        </Button>
      </div>

      <div className="grid gap-6">
        {filteredClinics.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-gray-500">Клиники не найдены</p>
            </CardContent>
          </Card>
        ) : (
          filteredClinics.map((clinic: any) => {
            const isDeleted = clinic.deletedAt;
            return (
              <Card key={clinic.id} className={`hover:shadow-md transition-shadow ${isDeleted ? 'opacity-60 bg-gray-50' : ''}`}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <CardTitle className={`text-xl ${isDeleted ? 'text-gray-500' : ''}`}>
                          {clinic.name || 'Название не указано'}
                        </CardTitle>
                        {isDeleted && (
                          <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-300">
                            В корзине
                          </Badge>
                        )}
                      </div>
                      <p className={`text-sm mt-1 flex items-center ${isDeleted ? 'text-gray-400' : 'text-gray-600'}`}>
                        <MapPin className="h-4 w-4 mr-1" />
                        {clinic.address || 'Адрес не указан'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEditingClinic(clinic)}
                        disabled={isDeleted}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => deleteClinicMutation.mutate(clinic.id)}
                        className="text-red-600 border-red-200 hover:bg-red-50"
                        disabled={isDeleted}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleVisibilityMutation.mutate({
                          id: clinic.id,
                          isHidden: !clinic.isHidden
                        })}
                        disabled={isDeleted}
                      >
                        {clinic.isHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </Button>
                      {!isDeleted && (
                        <>
                          {clinic.isHidden ? (
                            <Badge variant="secondary" className="bg-red-100 text-red-800">
                              Скрыта
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-green-100 text-green-800">
                              Видна
                            </Badge>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </CardHeader>
              <CardContent>
                {/* Статус назначения пользователя */}
                <div className="mb-4 p-3 rounded-lg border">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-700">Статус назначения:</span>
                      {clinic.userId ? (
                        <Badge variant="secondary" className="bg-green-100 text-green-800">
                          <User className="h-3 w-3 mr-1" />
                          Назначена
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                          <UserX className="h-3 w-3 mr-1" />
                          Неназначенная
                        </Badge>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setAssigningClinic(clinic)}
                      disabled={isDeleted}
                      className="text-blue-600 border-blue-200 hover:bg-blue-50"
                    >
                      {clinic.userId ? 'Управление' : 'Назначить'}
                    </Button>
                  </div>
                  {clinic.userId && (
                    <p className="text-xs text-gray-500 mt-1">
                      ID пользователя: {clinic.userId}
                    </p>
                  )}
                </div>

                {/* Статус лицензии */}
                {(() => {
                  const licenses = clinicsLicenses[clinic.id];
                  
                  // Преобразуем если получили объект вместо массива
                  const licensesArray = Array.isArray(licenses) ? licenses : 
                                       (licenses && typeof licenses === 'object') ? [licenses] : [];
                  
                  console.log(`🔍 [СУПЕР-АДМИН] Лицензии для ${clinic.id}:`, licensesArray);
                  console.log(`🔍 [СУПЕР-АДМИН] Первая лицензия:`, licensesArray[0]);
                  console.log(`🔍 [СУПЕР-АДМИН] Номер лицензии:`, licensesArray[0]?.licenseNumber);
                  console.log(`🔍 [СУПЕР-АДМИН] Длина массива:`, licensesArray.length);
                  console.log(`🔍 [СУПЕР-АДМИН] Тип данных:`, typeof licensesArray);
                  console.log(`🔍 [СУПЕР-АДМИН] Весь объект clinicsLicenses:`, clinicsLicenses);
                  
                  if (licensesLoading) {
                    return (
                      <div className="mb-4 p-3 rounded-lg border bg-blue-50 border-blue-200">
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-blue-500 animate-spin" />
                          <span className="text-sm text-blue-700">
                            Загружаю лицензии...
                          </span>
                        </div>
                      </div>
                    );
                  }
                  
                  if (licensesArray.length > 0) {
                    return (
                      <div className="mb-4 p-3 rounded-lg border bg-green-50 border-green-200">
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-green-600" />
                          <span className="text-sm font-medium text-green-800">
                            Лицензия проверена #{licensesArray[0].licenseNumber}
                          </span>
                          <Badge variant="secondary" className="bg-green-100 text-green-800">
                            {licensesArray.length} лиценз{licensesArray.length === 1 ? 'ия' : 'ий'}
                          </Badge>
                        </div>
                      </div>
                    );
                  } else {
                    return (
                      <div className="mb-4 p-3 rounded-lg border bg-orange-50 border-orange-200">
                        <div className="flex items-center gap-2">
                          <Shield className="h-4 w-4 text-orange-500" />
                          <span className="text-sm text-orange-700">
                            Лицензии не загружены
                          </span>
                        </div>
                      </div>
                    );
                  }
                })()}

                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Описание</p>
                      <p className="font-medium">{clinic.description || 'Не указано'}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Часы работы</p>
                      <p className="font-medium">{clinic.workingHours || 'Не указаны'}</p>
                    </div>
                    {clinic.website && (
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Веб-сайт</p>
                        <a 
                          href={clinic.website} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {clinic.website}
                        </a>
                      </div>
                    )}
                  </div>
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Контакты</p>
                      <div className="space-y-2">
                        <p className="font-medium flex items-center">
                          <Phone className="h-4 w-4 mr-2 text-gray-400" />
                          {clinic.phone || 'Не указан'}
                        </p>
                        <p className="font-medium flex items-center">
                          <Mail className="h-4 w-4 mr-2 text-gray-400" />
                          {clinic.email || 'Не указан'}
                        </p>
                      </div>
                    </div>
                    {clinic.inn && (
                      <div>
                        <p className="text-sm text-gray-600 mb-1">ИНН</p>
                        <p className="font-medium font-mono">{clinic.inn}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-sm text-gray-600 mb-1">Дата регистрации</p>
                      <p className="font-medium">
                        {clinic.createdAt 
                          ? new Date(clinic.createdAt).toLocaleDateString('ru-RU')
                          : 'Не указана'
                        }
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
            );
          })
        )}
      </div>

      {/* Диалог назначения пользователя */}
      {assigningClinic && (
        <AssignUserDialog
          clinic={assigningClinic}
          isOpen={!!assigningClinic}
          onClose={() => setAssigningClinic(null)}
        />
      )}
    </div>
  );
}