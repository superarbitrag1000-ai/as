import { useState } from 'react';
import React from 'react';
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
import { ArrowLeft, Check, ChevronsUpDown } from 'lucide-react';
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
import { formatPrice } from "@shared/priceUtils";

// Схема валидации акции
const promotionSchema = z.object({
  clinicId: z.string().min(1, 'Выберите клинику'),
  title: z.string().min(1, 'Название акции обязательно'),
  description: z.string().min(1, 'Описание акции обязательно'),
  originalPrice: z.string().optional(),
  discountPrice: z.string().optional(),
  startDate: z.string().min(1, 'Дата начала обязательна'),
  endDate: z.string().min(1, 'Дата окончания обязательна'),
});

type PromotionFormData = z.infer<typeof promotionSchema>;

interface SuperAdminPromotionFormProps {
  onCancel: () => void;
  onSuccess: () => void;
  promotionId?: string; // Для редактирования
}

export default function SuperAdminPromotionForm({ onCancel, onSuccess, promotionId }: SuperAdminPromotionFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEdit = !!promotionId;
  const [clinicOpen, setClinicsOpen] = useState(false);

  // Получаем список клиник
  const { data: clinics = [], isLoading: loadingClinics } = useQuery({
    queryKey: ['/api/admin/clinics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/clinics');
      return await response.json();
    },
  });



  // Получаем данные акции для редактирования
  const { data: promotionData, isLoading: loadingPromotion } = useQuery({
    queryKey: ['/api/admin/promotions', promotionId],
    queryFn: async () => {
      if (!promotionId) return null;
      const response = await fetch(`/api/admin/promotions/${promotionId}`);
      return await response.json();
    },
    enabled: !!promotionId,
  });

  const form = useForm<PromotionFormData>({
    resolver: zodResolver(promotionSchema),
    defaultValues: {
      clinicId: '',
      title: '',
      description: '',
      originalPrice: '',
      discountPrice: '',
      startDate: '',
      endDate: '',
    },
  });

  // Заполняем форму данными акции при редактировании
  React.useEffect(() => {
    if (promotionData && isEdit) {
      const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toISOString().split('T')[0];
      };

      form.reset({
        clinicId: promotionData.clinicId || '',
        title: promotionData.title || '',
        description: promotionData.description || '',
        originalPrice: promotionData.originalPrice ? String(promotionData.originalPrice).replace('.00', '') : '',
        discountPrice: promotionData.discountPrice ? String(promotionData.discountPrice).replace('.00', '') : '',
        startDate: promotionData.startDate ? formatDate(promotionData.startDate) : '',
        endDate: promotionData.endDate ? formatDate(promotionData.endDate) : '',
      });
    }
  }, [promotionData, isEdit, form]);

  // Мутация для создания/обновления акции
  const saveMutation = useMutation({
    mutationFn: async (data: PromotionFormData) => {
      const url = isEdit 
        ? `/api/promotions/${promotionId}`
        : '/api/promotions';
      const method = isEdit ? 'PUT' : 'POST';
      
      const response = await apiRequest(method, url, data);
      return response;
    },
    onSuccess: () => {
      toast({
        title: 'Успешно',
        description: isEdit ? 'Акция обновлена' : 'Акция создана',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/all-promotions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/promotions'] });
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка',
        description: error.message || `Не удалось ${isEdit ? 'обновить' : 'создать'} акцию`,
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: PromotionFormData) => {
    // Валидируем даты
    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);
    
    if (endDate <= startDate) {
      toast({
        title: 'Ошибка',
        description: 'Дата окончания должна быть позже даты начала',
        variant: 'destructive',
      });
      return;
    }
    
    // Валидируем цены если они заполнены
    if (data.originalPrice && data.discountPrice) {
      const originalPrice = parseFloat(data.originalPrice.toString());
      const discountPrice = parseFloat(data.discountPrice.toString());
      
      if (discountPrice >= originalPrice) {
        toast({
          title: 'Ошибка',
          description: 'Цена со скидкой должна быть меньше первоначальной цены',
          variant: 'destructive',
        });
        return;
      }
    }

    // Обрабатываем данные перед отправкой - убираем пустые строки для цен
    const processedData = {
      ...data,
      originalPrice: data.originalPrice === "" ? undefined : data.originalPrice,
      discountPrice: data.discountPrice === "" ? undefined : data.discountPrice,
    };
    
    saveMutation.mutate(processedData);
  };

  if (loadingPromotion && isEdit) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="space-y-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-10 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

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
              {isEdit ? 'Редактирование акции' : 'Создание новой акции'}
            </h2>
            <p className="text-gray-600">
              {isEdit ? 'Обновите информацию об акции' : 'Заполните информацию о новой акции'}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Основная информация */}
        <Card>
          <CardHeader>
            <CardTitle>Основная информация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Выбор клиники */}
            <div>
              <Label>Клиника *</Label>
              <Popover open={clinicOpen} onOpenChange={setClinicsOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={clinicOpen}
                    className="w-full justify-between text-left"
                    disabled={loadingClinics}
                  >
                    {form.watch('clinicId')
                      ? clinics.find((clinic: any) => clinic.id === form.watch('clinicId'))?.name
                      : "Выберите клинику..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Поиск клиник..." />
                    <CommandList>
                      <CommandEmpty>Клиники не найдены</CommandEmpty>
                      <CommandGroup>
                        {clinics.map((clinic: any) => (
                          <CommandItem
                            key={clinic.id}
                            value={clinic.name}
                            onSelect={() => {
                              form.setValue('clinicId', clinic.id);
                              setClinicsOpen(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                form.watch('clinicId') === clinic.id ? "opacity-100" : "opacity-0"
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
              {form.formState.errors.clinicId && (
                <p className="text-sm text-red-600">{form.formState.errors.clinicId.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="title">Название акции *</Label>
              <Input
                id="title"
                {...form.register('title')}
                placeholder="Скидка 20% на пластику носа"
              />
              {form.formState.errors.title && (
                <p className="text-sm text-red-600">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="originalPrice">Первоначальная цена (руб.)</Label>
                <Input
                  id="originalPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  {...form.register('originalPrice')}
                  placeholder="5000"
                />
                {form.formState.errors.originalPrice && (
                  <p className="text-sm text-red-600">{form.formState.errors.originalPrice.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="discountPrice">Цена со скидкой (руб.)</Label>
                <Input
                  id="discountPrice"
                  type="number"
                  step="0.01"
                  min="0"
                  {...form.register('discountPrice')}
                  placeholder="4000"
                />
                {form.formState.errors.discountPrice && (
                  <p className="text-sm text-red-600">{form.formState.errors.discountPrice.message}</p>
                )}
              </div>
            </div>
              
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate">Дата начала *</Label>
                <Input
                  id="startDate"
                  type="date"
                  {...form.register('startDate')}
                />
                {form.formState.errors.startDate && (
                  <p className="text-sm text-red-600">{form.formState.errors.startDate.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="endDate">Дата окончания *</Label>
                <Input
                  id="endDate"
                  type="date"
                  {...form.register('endDate')}
                />
                {form.formState.errors.endDate && (
                  <p className="text-sm text-red-600">{form.formState.errors.endDate.message}</p>
                )}
              </div>
            </div>
            
            <div>
              <Label htmlFor="description">Описание акции *</Label>
              <Textarea
                id="description"
                {...form.register('description')}
                placeholder="Подробное описание акции, условия, ограничения..."
                rows={4}
              />
              {form.formState.errors.description && (
                <p className="text-sm text-red-600">{form.formState.errors.description.message}</p>
              )}
            </div>
          </CardContent>
        </Card>



        {/* Кнопки */}
        <div className="flex justify-end space-x-4">
          <Button type="button" variant="outline" onClick={onCancel}>
            Отмена
          </Button>
          <Button 
            type="submit" 
            disabled={saveMutation.isPending}
            className="min-w-[120px]"
          >
            {saveMutation.isPending 
              ? (isEdit ? 'Обновление...' : 'Создание...') 
              : (isEdit ? 'Обновить акцию' : 'Создать акцию')
            }
          </Button>
        </div>
      </form>
    </div>
  );
}