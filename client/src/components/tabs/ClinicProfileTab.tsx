import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Clinic } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Shield } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import ClinicForm from "@/components/forms/ClinicForm";


export default function ClinicProfileTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingClinic, setEditingClinic] = useState<Clinic | null>(null);

  const { data: clinics = [], isLoading } = useQuery<Clinic[]>({
    queryKey: ["/api/clinics"],
  });

  // Принудительная очистка кэша для исправления проблем  
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).queryClient) {
      const queryClient = (window as any).queryClient;
      queryClient.removeQueries({ queryKey: ['/api/clinic-licenses'] });
      queryClient.removeQueries({ queryKey: ['/api/admin/clinic-licenses'] });
    }
  }, []);

  // Хук для получения лицензий клиник
  const { data: clinicsLicenses = {}, isLoading: licensesLoading } = useQuery({
    queryKey: ['/api/clinic-licenses', clinics?.map(c => c.id).join(',')],
    queryFn: async () => {
      if (!clinics || clinics.length === 0) {
        console.log('🔍 Обычный кабинет: Нет клиник для загрузки лицензий');
        return {};
      }
      
      const licensesMap: Record<string, any[]> = {};
      console.log('🔍 Загружаем лицензии для клиник (обычный кабинет):', clinics.map(c => c.id));
      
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
      
      console.log('📋 Итоговая карта лицензий (обычный кабинет):', licensesMap);
      return licensesMap;
    },
    enabled: !!clinics && Array.isArray(clinics) && clinics.length > 0,
    staleTime: 5 * 60 * 1000, // 5 минут кэша вместо 1 секунды
    refetchOnWindowFocus: false, // Не перезагружать при фокусе
    refetchInterval: 5 * 60 * 1000, // 5 минут вместо 10 секунд
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/clinics/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clinics"] });
      toast({
        title: "Успешно",
        description: "Клиника удалена",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось удалить клинику",
        variant: "destructive",
      });
    },
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, isHidden }: { id: string; isHidden: boolean }) => {
      return await apiRequest("PUT", `/api/clinics/${id}`, { isHidden });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clinics"] });
    },
  });

  const handleAddClinic = () => {
    setEditingClinic(null);
    setShowForm(true);
  };

  const handleEditClinic = (clinic: Clinic) => {
    setEditingClinic(clinic);
    setShowForm(true);
  };

  const handleDeleteClinic = (id: string) => {
    if (confirm("Вы уверены, что хотите удалить эту клинику?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleToggleVisibility = (clinic: Clinic) => {
    toggleVisibilityMutation.mutate({
      id: clinic.id,
      isHidden: !clinic.isHidden,
    });
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingClinic(null);
  };

  if (showForm) {
    return <ClinicForm clinic={editingClinic} onSuccess={handleFormSuccess} onCancel={() => setShowForm(false)} />;
  }

  return (
    <div>


      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Профиль клиники</h1>
        <p className="text-gray-600">Управление профилями ваших клиник</p>
      </div>

      <div className="mb-6">
        <button 
          onClick={handleAddClinic}
          className="add-clinic-btn flex items-center gap-2"
        >
          <i className="fas fa-plus"></i>
          Добавить клинику
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8">
          <div className="text-gray-500">Загрузка...</div>
        </div>
      ) : clinics.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <i className="fas fa-hospital text-4xl text-gray-400 mb-4"></i>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Нет клиник</h3>
          <p className="text-gray-600 mb-4">Добавьте свою первую клинику, чтобы начать работу</p>
          <Button onClick={handleAddClinic} className="primary-bg hover:primary-hover text-white">
            Добавить клинику
          </Button>
        </div>
      ) : (
        <div className="clinics-list">
          {/* ДИАГНОСТИЧЕСКАЯ КАРТОЧКА - временно для отладки */}
          <div style={{ 
            background: '#f0f0f0', 
            padding: '10px', 
            marginBottom: '10px', 
            border: '2px solid #ccc',
            borderRadius: '8px'
          }}>
            <h3>🔧 ДИАГНОСТИКА</h3>
            <p>Клиник загружено: {clinics.length}</p>
            <p>Загрузка лицензий: {licensesLoading ? 'Да' : 'Нет'}</p>
            <p>Данные лицензий: {JSON.stringify(clinicsLicenses)}</p>
            {clinics[0] && (
              <div>
                <p>Первая клиника: {clinics[0].name}</p>
                <p>logoUrl: {clinics[0].logoUrl || 'НЕТ'}</p>
                <p>Лицензии для первой: {JSON.stringify(clinicsLicenses[clinics[0].id])}</p>
              </div>
            )}
          </div>
          
          {clinics.map((clinic) => (
            <div key={clinic.id} className={`clinic-card ${clinic.isHidden ? 'hidden-clinic' : ''}`}>
              <div style={{ display: 'flex', gap: '15px' }}>
                {(() => {
                  console.log(`🖼️ [ЛОГОТИП] Клиника ${clinic.name}: logoUrl=${clinic.logoUrl}`);
                  if (clinic.logoUrl) {
                    return (
                      <img 
                        src={clinic.logoUrl} 
                        alt={`Логотип ${clinic.name}`}
                        style={{ 
                          width: '60px', 
                          height: '60px', 
                          objectFit: 'cover', 
                          borderRadius: '8px',
                          border: '1px solid #ddd'
                        }}
                        onError={(e) => {
                          console.error(`❌ Ошибка загрузки логотипа:`, clinic.logoUrl);
                          e.currentTarget.style.display = 'none';
                        }}
                        onLoad={() => {
                          console.log(`✅ Логотип загружен успешно:`, clinic.logoUrl);
                        }}
                      />
                    );
                  }
                  return null;
                })()}
                <div>
                  <div className="clinic-name">{clinic.name}</div>
                  <p className="text-gray-600 text-sm mt-1">{clinic.address}</p>
                  {clinic.photos && clinic.photos.length > 0 && (
                    <p className="text-blue-600 text-xs mt-1">📷 {clinic.photos.length} фото</p>
                  )}
                  <div className="flex gap-2 mt-2">
                    {clinic.isHidden && (
                      <span className="inline-flex items-center px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800">
                        Скрыта
                      </span>
                    )}
                    {/* Плашка лицензии */}
                    {(() => {
                      const licenses = clinicsLicenses[clinic.id];
                      
                      // Преобразуем если получили объект вместо массива  
                      const licensesArray = Array.isArray(licenses) ? licenses : 
                                           (licenses && typeof licenses === 'object') ? [licenses] : [];
                      
                      console.log(`🔍 [ОБЫЧНЫЙ КАБИНЕТ] Лицензии для ${clinic.id}:`, licensesArray);
                      console.log(`🔍 [ОБЫЧНЫЙ КАБИНЕТ] clinicsLicenses:`, clinicsLicenses);
                      console.log(`🔍 [ОБЫЧНЫЙ КАБИНЕТ] clinic.logoUrl:`, clinic.logoUrl);
                      
                      if (licensesLoading) {
                        return (
                          <Badge className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-100 text-blue-600 border-blue-300">
                            <Shield className="h-3 w-3 animate-spin" />
                            Загрузка...
                          </Badge>
                        );
                      }
                      
                      if (licensesArray.length > 0) {
                        return (
                          <Badge className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-green-100 text-green-800 border-green-300">
                            <Shield className="h-3 w-3" />
                            Лицензия #{licensesArray[0].licenseNumber}
                          </Badge>
                        );
                      } else {
                        return (
                          <Badge className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-orange-100 text-orange-600 border-orange-300">
                            <Shield className="h-3 w-3" />
                            Без лицензии
                          </Badge>
                        );
                      }
                    })()}
                  </div>
                </div>
              </div>
              <div className="clinic-actions">
                <button
                  onClick={() => handleEditClinic(clinic)}
                  className="action-btn edit-btn"
                  title="Редактировать"
                >
                  <i className="fas fa-pencil-alt"></i>
                </button>
                <button
                  onClick={() => handleToggleVisibility(clinic)}
                  className="action-btn deactivate-btn"
                  title={clinic.isHidden ? "Показать" : "Скрыть"}
                >
                  <i className={`fas ${clinic.isHidden ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                </button>
                <button
                  onClick={() => handleDeleteClinic(clinic.id)}
                  className="action-btn delete-btn"
                  title="Удалить"
                  disabled={deleteMutation.isPending}
                >
                  <i className="fas fa-trash"></i>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
