import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Service, Clinic, insertServiceSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";

interface ServiceFormProps {
  service?: Service | null;
  clinics: Clinic[];
  onSuccess: () => void;
  onCancel: () => void;
}

const serviceCategories = {
  "Пластика груди": [
    "Увеличение груди (Аугментационная маммопластика)",
    "Уменьшение груди (Редукционная маммопластика)",
    "Подтяжка груди (Мастопексия)",
    "Гинекомастия",
    "Коррекция асимметрии груди",
    "Восстановление груди"
  ],
  "Пластика тела": [
    "Абдоминопластика",
    "Липомоделирование",
    "Подтяжка плеч (Брахиопластика)",
    "Подтяжка бедер (Феморопластика)",
    "Аутодермопластика (пересадка кожи)",
    "Глютеопластика"
  ],
  "Пластика лица": [
    "Хейлопластика",
    "Ринопластика",
    "Блефаропластика",
    "Отопластика",
    "Подтяжка лица",
    "Эндоскопическая подтяжка лица",
    "Платизмопластика (Подтяжка шеи)",
    "Септопластика"
  ],
  "Интимная пластика": [
    "Лазерное омоложение",
    "Удаление рубцов",
    "Лабиоопластика",
    "Вагинопластика",
    "Гименопластика",
    "Клиторопластика",
    "Удаление шрамов"
  ],
  "Липофилинг": [
    "Липомоделирование живота",
    "Липофилинг груди",
    "Липомоделирование спины",
    "Липофилинг ягодиц (Фэтграфтинг)",
    "Липомоделирование талии",
    "Липофилинг рук",
    "Липофилинг голеней",
    "Липофилинг лица",
    "Липофилинг спины",
    "Липофилинг талии",
    "Липофилинг лба",
    "Липофилинг век",
    "Липофилинг губ"
  ],
  "Липосакция": [
    "Липосакция живота",
    "Липосакция ног",
    "Липосакция галифе",
    "Липосакция холки",
    "Липосакция талии",
    "Липосакция плеч",
    "Липосакция колен",
    "Липосакция бедра",
    "Липосакция лобковой зоны",
    "Липосакция рук",
    "Липосакция спины",
    "Липосакция шеи",
    "Липосакция ягодиц",
    "Липосакция подбородка",
    "Липосакция лица"
  ]
};

const allServices = Object.entries(serviceCategories).flatMap(([category, services]) => 
  services.map(service => ({ name: service, category }))
);

export default function ServiceForm({ service, clinics, onSuccess, onCancel }: ServiceFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEditing = Boolean(service);

  const [formData, setFormData] = useState({
    name: service?.name || "",
    description: service?.description || "",
    category: service?.category || "",
    price: service?.price || "",
    clinicId: service?.clinicId || "",
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditing) {
        return await apiRequest("PUT", `/api/services/${service!.id}`, data);
      } else {
        return await apiRequest("POST", "/api/services", data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/services"] });
      toast({
        title: "Успешно",
        description: isEditing ? "Услуга обновлена" : "Услуга создана",
      });
      onSuccess();
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: isEditing ? "Не удалось обновить услугу" : "Не удалось создать услугу",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Only include fields that have values
      const dataToSubmit = Object.fromEntries(
        Object.entries(formData).filter(([_, value]) => value !== "")
      );
      mutation.mutate(dataToSubmit);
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
          {isEditing ? "Редактирование услуги" : "Добавление услуги"}
        </h1>
        <p className="text-gray-600">
          {isEditing ? "Обновите информацию об услуге" : "Заполните информацию об услуге"}
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="md:col-span-2">
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                Название услуги *
              </Label>
              <Select value={formData.name} onValueChange={(value) => {
                const selectedService = allServices.find(s => s.name === value);
                handleChange("name", value);
                if (selectedService) {
                  handleChange("category", selectedService.category);
                }
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите услугу" />
                </SelectTrigger>
                <SelectContent className="max-h-80 overflow-y-auto">
                  {allServices.map(serviceInfo => (
                    <SelectItem key={serviceInfo.name} value={serviceInfo.name}>
                      <div className="flex flex-col">
                        <span>{serviceInfo.name}</span>
                        <span className="text-xs text-gray-500">{serviceInfo.category}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Описание услуги
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => handleChange("description", e.target.value)}
                className="w-full"
                rows={3}
                placeholder="Подробное описание услуги, что включает в себя прием..."
              />
            </div>

            <div>
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                Категория *
              </Label>
              <Input
                value={formData.category}
                readOnly
                className="bg-gray-50"
                placeholder="Выберите услугу для автозаполнения"
              />
            </div>

            <div>
              <Label htmlFor="price" className="block text-sm font-medium text-gray-700 mb-2">
                Цена *
              </Label>
              <div className="relative w-40">
                <Input
                  id="price"
                  type="number"
                  value={formData.price}
                  onChange={(e) => handleChange("price", e.target.value)}
                  className="pr-8 text-right"
                  required
                  min="0"
                  step="100"
                  placeholder="25000"
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <span className="text-gray-400 text-sm">₽</span>
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                Клиника *
              </Label>
              <Select value={formData.clinicId} onValueChange={(value) => handleChange("clinicId", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите клинику" />
                </SelectTrigger>
                <SelectContent>
                  {clinics.map(clinic => (
                    <SelectItem key={clinic.id} value={clinic.id}>{clinic.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
                : (isEditing ? "Сохранить изменения" : "Создать услугу")
              }
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
