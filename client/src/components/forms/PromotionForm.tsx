import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Promotion, Clinic, insertPromotionSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { formatPrice } from "@shared/priceUtils";

interface PromotionFormProps {
  promotion?: Promotion | null;
  clinics: Clinic[];
  onSuccess: () => void;
  onCancel: () => void;
}

export default function PromotionForm({ promotion, clinics, onSuccess, onCancel }: PromotionFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEditing = Boolean(promotion);

  const [formData, setFormData] = useState({
    title: promotion?.title || "",
    description: promotion?.description || "",
    originalPrice: promotion?.originalPrice ? formatPrice(promotion.originalPrice).replace(/\s/g, '') : "",
    discountPrice: promotion?.discountPrice ? formatPrice(promotion.discountPrice).replace(/\s/g, '') : "",
    startDate: promotion?.startDate ? format(new Date(promotion.startDate), 'yyyy-MM-dd') : "",
    endDate: promotion?.endDate ? format(new Date(promotion.endDate), 'yyyy-MM-dd') : "",
    clinicId: promotion?.clinicId || "",
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditing) {
        return await apiRequest("PUT", `/api/promotions/${promotion!.id}`, data);
      } else {
        return await apiRequest("POST", "/api/promotions", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/promotions"] });
      toast({
        title: "Успешно",
        description: isEditing ? "Акция обновлена" : "Акция создана",
      });
      onSuccess();
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: isEditing ? "Не удалось обновить акцию" : "Не удалось создать акцию",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.startDate || !formData.endDate) {
      toast({
        title: "Ошибка",
        description: "Укажите даты начала и окончания акции",
        variant: "destructive",
      });
      return;
    }

    if (new Date(formData.startDate) >= new Date(formData.endDate)) {
      toast({
        title: "Ошибка",
        description: "Дата окончания должна быть позже даты начала",
        variant: "destructive",
      });
      return;
    }

    try {
      // Обрабатываем данные перед отправкой - убираем пустые строки для цен
      const processedData = {
        ...formData,
        originalPrice: formData.originalPrice === "" ? undefined : formData.originalPrice,
        discountPrice: formData.discountPrice === "" ? undefined : formData.discountPrice,
      };
      
      mutation.mutate(processedData);
    } catch (error) {
      toast({
        title: "Ошибка валидации",
        description: "Проверьте правильность заполнения полей",
        variant: "destructive",
      });
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {isEditing ? "Редактирование акции" : "Добавление акции"}
        </h1>
        <p className="text-gray-600">
          {isEditing ? "Обновите информацию об акции" : "Создайте новую акцию для привлечения клиентов"}
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="form-header-actions">
            <button type="button" className="back-form-btn" onClick={onCancel}>
              <i className="fas fa-arrow-left"></i> Назад
            </button>
          </div>
          <div>
            <Label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
              Название акции *
            </Label>
            <Input
              id="title"
              type="text"
              value={formData.title}
              onChange={(e) => handleChange("title", e.target.value)}
              className="w-full"
              required
              placeholder="Скидка 20% на первичный прием"
            />
          </div>

          <div>
            <Label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
              Описание акции *
            </Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleChange("description", e.target.value)}
              className="w-full"
              rows={4}
              required
              placeholder="Подробное описание условий акции, кому предоставляется скидка..."
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="originalPrice" className="block text-sm font-medium text-gray-700 mb-2">
                Первоначальная цена (руб.)
              </Label>
              <Input
                id="originalPrice"
                type="number"
                step="0.01"
                min="0"
                value={formData.originalPrice}
                onChange={(e) => handleChange("originalPrice", e.target.value)}
                className="w-full"
                placeholder="5000"
              />
            </div>

            <div>
              <Label htmlFor="discountPrice" className="block text-sm font-medium text-gray-700 mb-2">
                Цена со скидкой (руб.)
              </Label>
              <Input
                id="discountPrice"
                type="number"
                step="0.01"
                min="0"
                value={formData.discountPrice}
                onChange={(e) => handleChange("discountPrice", e.target.value)}
                className="w-full"
                placeholder="4000"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="startDate" className="block text-sm font-medium text-gray-700 mb-2">
                Дата начала *
              </Label>
              <Input
                id="startDate"
                type="date"
                value={formData.startDate}
                onChange={(e) => handleChange("startDate", e.target.value)}
                className="w-full"
                required
              />
            </div>

            <div>
              <Label htmlFor="endDate" className="block text-sm font-medium text-gray-700 mb-2">
                Дата окончания *
              </Label>
              <Input
                id="endDate"
                type="date"
                value={formData.endDate}
                onChange={(e) => handleChange("endDate", e.target.value)}
                className="w-full"
                required
              />
            </div>
          </div>

          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-2">
              Клиника *
            </Label>
            <Select value={formData.clinicId} onValueChange={(value) => handleChange("clinicId", value)}>
              <SelectTrigger>
                <SelectValue placeholder="Выберите клинику" />
              </SelectTrigger>
              <SelectContent>
                {clinics && clinics.length > 0 ? (
                  clinics.map(clinic => (
                    <SelectItem key={clinic.id} value={clinic.id}>{clinic.name}</SelectItem>
                  ))
                ) : (
                  <SelectItem value="" disabled>Клиники не найдены</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end space-x-4">
            <Button
              type="button"
              onClick={onCancel}
              variant="outline"
            >
              Отмена
            </Button>
            <Button
              type="submit"
              className="primary-bg hover:primary-hover text-white"
              disabled={mutation.isPending}
            >
              {mutation.isPending 
                ? (isEditing ? "Сохранение..." : "Создание...") 
                : (isEditing ? "Сохранить изменения" : "Создать акцию")
              }
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
