import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Promotion, Clinic } from "@shared/schema";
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
import { apiRequest } from "@/lib/queryClient";
import PromotionForm from "@/components/forms/PromotionForm";
import { format } from "date-fns";

// Функция для красивого форматирования описания акций
const formatDescription = (description: string) => {
  if (!description) return description;
  
  // Разделяем текст на абзацы по двойным переносам строк
  const paragraphs = description.split('\n\n');
  
  return paragraphs.map((paragraph, pIndex) => {
    // Если абзац содержит пункты списка (строки заканчивающиеся на ';')
    if (paragraph.includes(';') && paragraph.split(';').length > 2) {
      const items = paragraph.split(';')
        .map(item => item.trim())
        .filter(item => item.length > 0);
      
      return (
        <div key={pIndex} className="mb-3">
          <ul className="space-y-1">
            {items.map((item, index) => (
              <li key={index} className="flex items-start">
                <span className="text-gray-600 mr-2 mt-1.5 text-[8px]">●</span>
                <span className="text-sm">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }
    
    // Обычный текст абзаца
    return (
      <div key={pIndex} className="mb-2">
        <p className="text-sm leading-relaxed">{paragraph}</p>
      </div>
    );
  });
};

export default function PromotionsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingPromotion, setEditingPromotion] = useState<Promotion | null>(null);
  const [selectedClinicId, setSelectedClinicId] = useState<string>("all");
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; promotion: Promotion | null }>({
    open: false,
    promotion: null
  });

  const { data: clinics = [] } = useQuery<Clinic[]>({
    queryKey: ["/api/clinics"],
    refetchInterval: 30000,
    staleTime: 0
  });

  const { data: promotions = [], isLoading } = useQuery<Promotion[]>({
    queryKey: ["/api/promotions", selectedClinicId === "all" ? undefined : selectedClinicId],
    queryFn: async () => {
      const url = selectedClinicId === "all" ? "/api/promotions" : `/api/promotions?clinicId=${selectedClinicId}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch promotions');
      }
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 30000
  });

  // Автоматическое обновление данных
  useAutoRefresh(["/api/clinics", "/api/promotions"], 30000);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/promotions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/promotions"] });
      toast({
        title: "Успешно",
        description: "Акция удалена",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось удалить акцию",
        variant: "destructive",
      });
    },
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, isHidden }: { id: string; isHidden: boolean }) => {
      return await apiRequest("PUT", `/api/promotions/${id}/toggle-visibility`, { isHidden });
    },
    onSuccess: (updatedPromotion, variables) => {
      // Инвалидируем кэш обычного кабинета клиники
      queryClient.invalidateQueries({ queryKey: ["/api/promotions"] });
      
      // Инвалидируем кэш супер-админ панели для синхронизации
      queryClient.invalidateQueries({ queryKey: ['/api/admin/all-promotions'] });
      
      toast({
        title: "Успешно",
        description: variables.isHidden ? "Акция скрыта" : "Акция показана",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось изменить видимость акции",
        variant: "destructive",
      });
    },
  });

  const handleAddPromotion = () => {
    setEditingPromotion(null);
    setShowForm(true);
  };

  const handleEditPromotion = (promotion: Promotion) => {
    setEditingPromotion(promotion);
    setShowForm(true);
  };

  const handleDeletePromotion = (promotion: Promotion) => {
    setDeleteDialog({ open: true, promotion });
  };

  const confirmDelete = () => {
    if (deleteDialog.promotion) {
      deleteMutation.mutate(deleteDialog.promotion.id);
      setDeleteDialog({ open: false, promotion: null });
    }
  };

  const cancelDelete = () => {
    setDeleteDialog({ open: false, promotion: null });
  };

  const handleToggleVisibility = (promotion: Promotion) => {
    toggleVisibilityMutation.mutate({
      id: promotion.id,
      isHidden: !promotion.isHidden,
    });
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingPromotion(null);
  };

  // Проверяем активность по датам (без учета видимости)
  const isActiveByDate = (promotion: Promotion) => {
    const now = new Date();
    const start = new Date(promotion.startDate);
    const end = new Date(promotion.endDate);
    return now >= start && now <= end;
  };

  // Определяем статус акции
  const getPromotionStatus = (promotion: Promotion) => {
    const now = new Date();
    const start = new Date(promotion.startDate);
    const end = new Date(promotion.endDate);
    
    if (promotion.isHidden) {
      return 'скрыта';
    } else if (now < start) {
      return 'ожидает';
    } else if (now > end) {
      return 'завершена';
    } else {
      return 'активна';
    }
  };

  if (showForm) {
    return <PromotionForm promotion={editingPromotion} clinics={clinics} onSuccess={handleFormSuccess} onCancel={() => setShowForm(false)} />;
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Акции</h1>
        <p className="text-gray-600 text-sm sm:text-base">Управление акциями и специальными предложениями</p>
      </div>

      {/* Clinic Selector - показываем только если есть 2+ видимых клиники */}
      {(() => {
        const visibleClinics = clinics.filter(clinic => !clinic.isHidden);
        
        if (visibleClinics.length <= 1) {
          return null;
        }

        return (
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8 overflow-x-auto">
              <button
                onClick={() => setSelectedClinicId("all")}
                className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                  selectedClinicId === "all"
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                } transition-colors duration-200`}
              >
                Все клиники
              </button>
              {visibleClinics.map((clinic) => (
                <button
                  key={clinic.id}
                  onClick={() => setSelectedClinicId(clinic.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                    selectedClinicId === clinic.id
                      ? "border-primary text-primary"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  } transition-colors duration-200`}
                >
                  {clinic.name}
                </button>
              ))}
            </nav>
          </div>
        );
      })()}

      <div className="mb-6">
        <Button 
          onClick={handleAddPromotion}
          className="primary-bg hover:primary-hover text-white px-4 py-2 rounded-md font-medium transition-colors duration-200 flex items-center"
        >
          <i className="fas fa-plus mr-2"></i>
          Добавить акцию
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow-sm p-6 border-l-4 border-gray-200">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <Skeleton className="h-6 w-48 mb-2" />
                  <div className="flex items-center text-sm text-gray-600">
                    <Skeleton className="h-4 w-32" />
                  </div>
                </div>
                <div className="flex space-x-2">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <Skeleton className="h-8 w-8 rounded-full" />
                </div>
              </div>
              <Skeleton className="h-16 w-full mb-4" />
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : promotions.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <i className="fas fa-percentage text-4xl text-gray-400 mb-4"></i>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Нет акций</h3>
          <p className="text-gray-600 mb-4">Создайте акции для привлечения клиентов</p>
          <Button onClick={handleAddPromotion} className="primary-bg hover:primary-hover text-white">
            Добавить акцию
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {promotions.map((promotion) => {
            const clinic = clinics.find(c => c.id === promotion.clinicId);
            const status = getPromotionStatus(promotion);
            const activeByDate = isActiveByDate(promotion);
            return (
              <div key={promotion.id} className={`bg-white rounded-lg shadow-sm p-6 border-l-4 ${
                status === 'активна' ? 'border-[var(--primary)]' : 
                status === 'ожидает' ? 'border-blue-500' :
                status === 'завершена' ? 'border-gray-400' :
                'border-yellow-500'
              } ${promotion.isHidden ? 'opacity-75' : ''}`}>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{promotion.title}</h3>
                    <div className="flex items-center mt-2 text-sm text-gray-600">
                      <i className="fas fa-calendar mr-2"></i>
                      <span>
                        {format(new Date(promotion.startDate), 'dd.MM.yyyy')} - {format(new Date(promotion.endDate), 'dd.MM.yyyy')}
                      </span>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEditPromotion(promotion)}
                      className="w-8 h-8 bg-[var(--primary-light)] primary-text rounded-full flex items-center justify-center hover:primary-bg hover:text-white transition-colors"
                      title="Редактировать"
                    >
                      <i className="fas fa-pencil-alt text-sm"></i>
                    </button>
                    <button
                      onClick={() => handleToggleVisibility(promotion)}
                      className={`w-8 h-8 ${
                        promotion.isHidden 
                          ? 'bg-yellow-100 text-yellow-600 hover:bg-yellow-500' 
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-500'
                      } rounded-full flex items-center justify-center hover:text-white transition-colors`}
                      title={promotion.isHidden ? "Показать" : "Скрыть"}
                    >
                      <i className={`fas ${promotion.isHidden ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                    </button>
                    <button
                      onClick={() => handleDeletePromotion(promotion)}
                      className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors"
                      title="Удалить"
                    >
                      <i className="fas fa-trash text-sm"></i>
                    </button>
                  </div>
                </div>
                <div className="text-gray-600 mb-4">
                  {formatDescription(promotion.description)}
                </div>
                <div className="flex items-center justify-between">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    status === 'активна' 
                      ? 'bg-green-100 text-green-800' 
                      : status === 'ожидает'
                        ? 'bg-blue-100 text-blue-800'
                        : status === 'скрыта'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                  }`}>
                    {status === 'активна' ? 'Активна' : 
                     status === 'ожидает' ? 'Ожидает' :
                     status === 'скрыта' ? 'Скрыта' : 'Завершена'}
                  </span>
                  <span className="text-sm text-gray-500">{clinic?.name}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialog.open} onOpenChange={cancelDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Подтвердите удаление</AlertDialogTitle>
            <AlertDialogDescription>
              Вы уверены, что хотите удалить акцию "{deleteDialog.promotion?.title}"? 
              Это действие нельзя отменить.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDelete}>Отмена</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
