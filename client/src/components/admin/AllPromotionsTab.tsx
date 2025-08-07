import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Eye, EyeOff, Plus, Pencil, Trash2, Search, Check, ChevronsUpDown } from 'lucide-react';
import SuperAdminPromotionForm from '@/components/admin/SuperAdminPromotionForm';
import { useToast } from '@/hooks/use-toast';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { apiRequest } from '@/lib/queryClient';
import { useAutoRefresh } from '@/hooks/use-auto-refresh';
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

interface Promotion {
  id: string;
  title: string;
  description: string;
  originalPrice?: string;
  discountPrice?: string;
  startDate: string;
  endDate: string;
  isHidden: boolean;
  clinicId: string;
  clinicName: string;
  createdAt: string;
}

interface Clinic {
  id: string;
  name: string;
}

export default function AllPromotionsTab() {
  const [selectedClinic, setSelectedClinic] = useState<string>('all');
  const [open, setOpen] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingPromotionId, setEditingPromotionId] = useState<string | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; promotion: Promotion | null }>({
    open: false,
    promotion: null
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Получаем все акции
  const { data: promotions = [], isLoading: promotionsLoading } = useQuery<Promotion[]>({
    queryKey: ['/api/admin/all-promotions'],
    queryFn: async () => {
      const response = await fetch('/api/admin/all-promotions', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch promotions');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });

  // Получаем список клиник
  const { data: clinics = [] } = useQuery<Clinic[]>({
    queryKey: ['/api/admin/clinics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/clinics', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch clinics');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });

  // Автоматическое обновление данных каждые 5 секунд для синхронизации между интерфейсами
  useAutoRefresh(['/api/admin/all-promotions', '/api/admin/clinics'], 5000);

  // Мутация для изменения видимости акции
  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, isHidden }: { id: string; isHidden: boolean }) => {
      return await apiRequest("PUT", `/api/promotions/${id}/toggle-visibility`, { isHidden });
    },
    onSuccess: (_, variables) => {
      // Принудительно обновляем данные сразу
      queryClient.refetchQueries({ queryKey: ['/api/admin/all-promotions'] });
      
      // Инвалидируем кэш обычного кабинета клиники для синхронизации
      queryClient.invalidateQueries({ queryKey: ['/api/promotions'] });
      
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

  // Мутация для удаления акции
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/promotions/${id}`);
    },
    onSuccess: () => {
      // Принудительно обновляем данные сразу
      queryClient.refetchQueries({ queryKey: ['/api/admin/all-promotions'] });
      
      // Инвалидируем кэш обычного кабинета клиники для синхронизации
      queryClient.invalidateQueries({ queryKey: ['/api/promotions'] });
      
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

  // Обработчики
  const handleToggleVisibility = (promotion: Promotion) => {
    toggleVisibilityMutation.mutate({
      id: promotion.id,
      isHidden: !promotion.isHidden,
    });
  };

  const handleAddPromotion = () => {
    setShowCreateForm(true);
  };

  const handleEditPromotion = (promotion: Promotion) => {
    setEditingPromotionId(promotion.id);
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



  // Фильтруем акции по выбранной клинике
  const filteredPromotions = selectedClinic === 'all' 
    ? promotions 
    : promotions.filter((promotion: Promotion) => promotion.clinicId === selectedClinic);

  if (promotionsLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Показываем форму создания/редактирования акции
  if (showCreateForm || editingPromotionId) {
    return (
      <SuperAdminPromotionForm
        promotionId={editingPromotionId || undefined}
        onCancel={() => {
          setShowCreateForm(false);
          setEditingPromotionId(null);
        }}
        onSuccess={() => {
          setShowCreateForm(false);
          setEditingPromotionId(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Все акции</h1>
          <p className="text-gray-600">Управление акциями из всех клиник</p>
        </div>
        <Button onClick={handleAddPromotion} className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Добавить акцию
        </Button>
      </div>

      {/* Фильтры */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-full sm:w-80">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className="w-full justify-between"
              >
                <div className="flex items-center">
                  <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  {selectedClinic === 'all'
                    ? "Все клиники"
                    : clinics.find((clinic: Clinic) => clinic.id === selectedClinic)?.name || "Выберите клинику"}
                </div>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0">
              <Command>
                <CommandInput placeholder="Поиск клиники..." />
                <CommandList>
                  <CommandEmpty>Клиника не найдена.</CommandEmpty>
                  <CommandGroup>
                    <CommandItem
                      value="all"
                      onSelect={() => {
                        setSelectedClinic('all');
                        setOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedClinic === 'all' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Все клиники
                    </CommandItem>
                    {clinics.map((clinic: Clinic) => (
                      <CommandItem
                        key={clinic.id}
                        value={clinic.name}
                        onSelect={() => {
                          setSelectedClinic(clinic.id);
                          setOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedClinic === clinic.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {clinic.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        <div className="text-sm text-gray-600">
          Найдено: {filteredPromotions.length} акций
        </div>
      </div>

      {/* Список акций */}
      <div className="space-y-4">
        {filteredPromotions.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <div className="text-center">
                <i className="fas fa-tags text-4xl text-gray-300 mb-4"></i>
                <p className="text-gray-500">Акции не найдены</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredPromotions.map((promotion: Promotion) => (
            <Card key={promotion.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 md:p-6">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {promotion.title}
                      </h3>
                      <Badge variant={promotion.isHidden ? "secondary" : "default"} className="w-fit">
                        {promotion.isHidden ? (
                          <>
                            <EyeOff className="w-3 h-3 mr-1" />
                            Скрыта
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3 mr-1" />
                            Видима
                          </>
                        )}
                      </Badge>
                    </div>
                    
                    <div className="text-gray-600 mb-3">
                      {formatDescription(promotion.description)}
                    </div>
                    
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs md:text-sm text-gray-500">
                      <span>
                        <i className="fas fa-hospital mr-1"></i>
                        {promotion.clinicName}
                      </span>
                      <span>
                        <i className="fas fa-calendar mr-1"></i>
                        {new Date(promotion.startDate).toLocaleDateString('ru-RU')} - {new Date(promotion.endDate).toLocaleDateString('ru-RU')}
                      </span>
                      <span>
                        <i className="fas fa-clock mr-1"></i>
                        {new Date(promotion.createdAt).toLocaleDateString('ru-RU')}
                      </span>
                    </div>
                  </div>
                  
                  {/* Действия */}
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="min-w-[44px] h-[44px] p-0 flex-shrink-0"
                      onClick={() => handleToggleVisibility(promotion)}
                      disabled={toggleVisibilityMutation.isPending}
                    >
                      {promotion.isHidden ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="min-w-[44px] h-[44px] p-0 flex-shrink-0"
                      onClick={() => handleEditPromotion(promotion)}
                    >
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="min-w-[44px] h-[44px] p-0 flex-shrink-0 text-red-600 hover:text-red-700"
                      onClick={() => handleDeletePromotion(promotion)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>



      {/* Диалог подтверждения удаления */}
      <AlertDialog open={deleteDialog.open} onOpenChange={(open) => !open && cancelDelete()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Подтверждение удаления</AlertDialogTitle>
            <AlertDialogDescription>
              Вы уверены, что хотите удалить акцию "{deleteDialog.promotion?.title}"? 
              Это действие нельзя отменить.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDelete}>Отмена</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Удаление..." : "Удалить"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}