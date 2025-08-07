import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Check, ChevronsUpDown } from 'lucide-react';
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
import { formatPrice, cleanPriceForInput, validatePrice } from "@shared/priceUtils";

interface Advantage {
  id: string;
  name: string;
  icon: string;
  active: boolean;
}

interface Service {
  name: string;
  price: string;
}

interface Doctor {
  id: string;
  firstName: string;
  lastName: string;
  middleName: string;
  specialties: string[];
  consultationPrice: string;
  photoUrl?: string;
}

const advantages: Advantage[] = [
  { id: 'online', name: 'Онлайн-консультация', icon: 'fas fa-video', active: true },
  { id: 'lab', name: 'Собственная лаборатория', icon: 'fas fa-flask', active: false },
  { id: '3d', name: '3D-моделирование', icon: 'fas fa-cube', active: false },
  { id: 'stationary', name: 'Стационар', icon: 'fas fa-procedures', active: true },
  { id: 'installment', name: 'Рассрочка', icon: 'fas fa-credit-card', active: false },
  { id: 'parking', name: 'Парковка', icon: 'fas fa-parking', active: false },
];

const plasticServices = {
  consultations: [],
  breast: [
    { name: 'Увеличение груди (Аугментационная маммопластика)', price: '300 000' },
    { name: 'Уменьшение груди (Редукционная маммопластика)', price: '350 000' },
    { name: 'Подтяжка груди (Мастопексия)', price: '350 000' },
    { name: 'Гинекомастия', price: '180 000' },
    { name: 'Коррекция асимметрии груди', price: '280 000' },
    { name: 'Восстановление груди', price: '400 000' },
  ],
  face: [
    { name: 'Хейлопластика', price: '80 000' },
    { name: 'Ринопластика', price: '250 000' },
    { name: 'Блефаропластика', price: '150 000' },
    { name: 'Отопластика', price: '120 000' },
    { name: 'Подтяжка лица', price: '400 000' },
    { name: 'Эндоскопическая подтяжка лица', price: '350 000' },
    { name: 'Платизмопластика (Подтяжка шеи)', price: '300 000' },
    { name: 'Септопластика', price: '180 000' },
  ],
  body: [
    { name: 'Абдоминопластика', price: '300 000' },
    { name: 'Липомоделирование', price: '250 000' },
    { name: 'Подтяжка плеч (Брахиопластика)', price: '250 000' },
    { name: 'Подтяжка бедер (Феморопластика)', price: '280 000' },
    { name: 'Аутодермопластика (пересадка кожи)', price: '200 000' },
    { name: 'Глютеопластика', price: '300 000' },
  ],
  liposuction: [
    { name: 'Липосакция живота', price: '150 000' },
    { name: 'Липосакция ног', price: '120 000' },
    { name: 'Липосакция галифе', price: '100 000' },
    { name: 'Липосакция холки', price: '80 000' },
    { name: 'Липосакция талии', price: '100 000' },
    { name: 'Липосакция плеч', price: '90 000' },
    { name: 'Липосакция колен', price: '70 000' },
    { name: 'Липосакция бедра', price: '120 000' },
    { name: 'Липосакция лобковой зоны', price: '60 000' },
    { name: 'Липосакция рук', price: '100 000' },
    { name: 'Липосакция спины', price: '120 000' },
    { name: 'Липосакция шеи', price: '80 000' },
    { name: 'Липосакция ягодиц', price: '100 000' },
    { name: 'Липосакция подбородка', price: '80 000' },
    { name: 'Липосакция лица', price: '90 000' },
  ],
  intimate: [
    { name: 'Лазерное омоложение', price: '50 000' },
    { name: 'Удаление рубцов', price: '30 000' },
    { name: 'Лабиоопластика', price: '80 000' },
    { name: 'Вагинопластика', price: '150 000' },
    { name: 'Гименопластика', price: '60 000' },
    { name: 'Клиторопластика', price: '70 000' },
    { name: 'Удаление шрамов', price: '25 000' },
  ],
  lipofilling: [
    { name: 'Липомоделирование живота', price: '150 000' },
    { name: 'Липофилинг груди', price: '200 000' },
    { name: 'Липомоделирование спины', price: '120 000' },
    { name: 'Липофилинг ягодиц (Фэтграфтинг)', price: '250 000' },
    { name: 'Липомоделирование талии', price: '100 000' },
    { name: 'Липофилинг рук', price: '80 000' },
    { name: 'Липофилинг голеней', price: '90 000' },
    { name: 'Липофилинг лица', price: '100 000' },
    { name: 'Липофилинг спины', price: '120 000' },
    { name: 'Липофилинг талии', price: '100 000' },
    { name: 'Липофилинг лба', price: '60 000' },
    { name: 'Липофилинг век', price: '50 000' },
    { name: 'Липофилинг губ', price: '40 000' },
  ],
};

export default function AllServicesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedClinic, setSelectedClinic] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('consultations');
  const [clinicAdvantages, setClinicAdvantages] = useState<Advantage[]>([]);
  const [servicePrices, setServicePrices] = useState<Record<string, string>>({});

  // Получаем список клиник
  const { data: clinics = [], isLoading: clinicsLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/clinics'],
    refetchInterval: 30000,
    staleTime: 25000,
  });

  // Получаем врачей выбранной клиники через супер админ API
  const { data: doctors = [], isLoading: doctorsLoading } = useQuery<Doctor[]>({
    queryKey: ['/api/admin/clinic-doctors', selectedClinic],
    queryFn: async () => {
      if (!selectedClinic) return [];
      const response = await fetch(`/api/admin/clinic-doctors/${selectedClinic}`);
      const data = await response.json();
      console.log('🔍 СУПЕР АДМИН: Загружены врачи клиники:', data);
      return data;
    },
    enabled: !!selectedClinic,
    refetchInterval: 30000,
    staleTime: 25000,
  });

  // Загружаем данные клиники при её выборе
  useEffect(() => {
    if (selectedClinic) {
      loadClinicData();
    }
  }, [selectedClinic]);

  // Обновляем цены врачей при загрузке новых данных
  useEffect(() => {
    if (selectedCategory === 'consultations' && doctors.length > 0) {
      console.log('🔍 Синхронизация цен врачей в супер админе:', doctors);
      const newPrices: Record<string, string> = {};
      doctors.forEach((doctor: Doctor) => {
        console.log(`👨‍⚕️ Врач ${doctor.firstName} ${doctor.lastName}:`, {
          id: doctor.id,
          consultationPrice: doctor.consultationPrice,
          type: typeof doctor.consultationPrice,
          isZero: doctor.consultationPrice === 0,
          isNull: doctor.consultationPrice === null,
          isUndefined: doctor.consultationPrice === undefined,
          isEmpty: doctor.consultationPrice === '',
          rawValue: JSON.stringify(doctor.consultationPrice)
        });
        if (doctor.consultationPrice && doctor.consultationPrice !== 0) {
          // Используем функцию форматирования для консистентности
          const cleanPrice = cleanPriceForInput(doctor.consultationPrice);
          newPrices[`doctor-${doctor.id}`] = cleanPrice;
          console.log(`💰 Цена для врача ${doctor.firstName}: ${cleanPrice}`);
        } else {
          console.log(`❌ Врач ${doctor.firstName} НЕ имеет цены консультации:`, doctor.consultationPrice);
        }
      });
      console.log('📋 Новые цены врачей:', newPrices);
      setServicePrices(prev => {
        const nonDoctorPrices = Object.fromEntries(
          Object.entries(prev).filter(([key]) => !key.startsWith('doctor-'))
        );
        const result = {
          ...nonDoctorPrices,
          ...newPrices
        };
        console.log('✅ Итоговые цены после синхронизации:', result);
        return result;
      });
    }
  }, [selectedCategory, doctors]);

  const loadClinicData = async () => {
    try {
      // Загружаем преимущества клиники через супер админ API
      const advantagesResponse = await fetch(`/api/admin/clinics/${selectedClinic}/advantages`);
      const savedAdvantages = await advantagesResponse.json();
      
      const updatedAdvantages = advantages.map(advantage => {
        const saved = savedAdvantages.find((s: any) => s.id === advantage.id);
        return { ...advantage, active: saved ? saved.active : advantage.active };
      });
      setClinicAdvantages(updatedAdvantages);

      // Загружаем цены на услуги через супер админ API, но НЕ перезаписываем цены врачей
      const pricesResponse = await fetch(`/api/admin/clinics/${selectedClinic}/service-prices`);
      const savedPrices = await pricesResponse.json();
      
      setServicePrices(prev => {
        // Сохраняем цены врачей из предыдущего состояния
        const doctorPrices = Object.fromEntries(
          Object.entries(prev).filter(([key]) => key.startsWith('doctor-'))
        );
        
        // Загружаем только НЕ-врачебные услуги из сохраненных цен
        const nonDoctorPrices = Object.fromEntries(
          Object.entries(savedPrices || {}).filter(([key]) => !key.startsWith('doctor-'))
        );
        
        return {
          ...nonDoctorPrices,
          ...doctorPrices
        };
      });
    } catch (error) {
      console.error('Ошибка загрузки данных клиники:', error);
    }
  };

  const validatePrices = () => {
    const invalidPrices: string[] = [];
    
    Object.entries(servicePrices).forEach(([serviceName, price]) => {
      if (price && !/^[\d\s]+$/.test(price.trim())) {
        invalidPrices.push(serviceName);
      }
    });
    
    if (invalidPrices.length > 0) {
      toast({
        title: "Ошибка валидации",
        description: `Неверные цены у услуг: ${invalidPrices.length} позиций. Цены должны содержать только цифры и пробелы.`,
        variant: "destructive",
      });
      return false;
    }
    
    return true;
  };

  const savePricesMutation = useMutation({
    mutationFn: async (data: any) => {
      return await fetch(`/api/admin/clinics/${selectedClinic}/service-prices`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
    },
    onSuccess: () => {
      // Инвалидируем кэш супер-админ панели
      queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/doctors', selectedClinic] });
      
      // Инвалидируем кэш обычного кабинета клиники для синхронизации
      queryClient.invalidateQueries({ queryKey: ['/api/clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/doctors'] });
      
      toast({
        title: "Успешно",
        description: "Цены сохранены",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось сохранить цены",
        variant: "destructive",
      });
    },
  });

  const toggleAdvantage = (id: string) => {
    setClinicAdvantages(prev => 
      prev.map(adv => 
        adv.id === id ? { ...adv, active: !adv.active } : adv
      )
    );
  };

  const updatePrice = (serviceName: string, price: string) => {
    // Валидация цены с помощью общей функции
    if (!validatePrice(price)) {
      toast({
        title: "Ошибка валидации",
        description: "Цена должна содержать только цифры и пробелы (например: 1200 или 150 000)",
        variant: "destructive",
      });
      return;
    }
    
    setServicePrices(prev => ({
      ...prev,
      [serviceName]: price
    }));
  };

  const getServicesForCategory = () => {
    const services = plasticServices;
    if (selectedCategory === 'consultations') {
      return [];
    }
    const categoryData = (services as any)[selectedCategory];
    return categoryData || [];
  };

  const getCategoryButtons = () => {
    return [
      { id: 'consultations', name: 'Консультации' },
      { id: 'breast', name: 'Пластика груди' },
      { id: 'face', name: 'Пластика лица' },
      { id: 'body', name: 'Пластика тела' },
      { id: 'liposuction', name: 'Липосакция' },
      { id: 'intimate', name: 'Интимная пластика' },
      { id: 'lipofilling', name: 'Липофилинг' },
    ];
  };

  if (clinicsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="content-header">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Услуги и цены</h1>
        <p className="text-gray-600 text-sm sm:text-base">Управление услугами и ценами клиник</p>
      </div>

      {/* Выбор клиники */}
      <div className="bg-white rounded-lg shadow-sm border p-4 md:p-6">
        <h2 className="text-lg font-semibold mb-4">Выберите клинику</h2>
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
                {selectedClinic
                  ? (clinics || []).find((clinic: any) => clinic.id === selectedClinic)?.name || "Выберите клинику"
                  : "Выберите клинику для редактирования"}
              </div>
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0">
            <Command>
              <CommandInput placeholder="Поиск клиники..." />
              <CommandList>
                <CommandEmpty>Клиника не найдена.</CommandEmpty>
                <CommandGroup>
                  {(clinics || []).map((clinic: any) => (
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

      {selectedClinic && (
        <>
          {/* Преимущества клиники */}
          <div className="services-container mobile-card">
            <h3 className="text-base sm:text-lg font-semibold mb-4">Преимущества клиники</h3>
            <div className="advantages-list grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
              {clinicAdvantages.map((advantage) => (
                <div
                  key={advantage.id}
                  className={`advantage-item ${advantage.active ? 'active' : ''} p-3 rounded-lg border cursor-pointer hover:bg-gray-50 transition-colors`}
                  onClick={() => toggleAdvantage(advantage.id)}
                >
                  <div className="advantage-checkbox w-4 h-4 rounded border-2 mr-3 flex-shrink-0"></div>
                  <div className="advantage-name text-sm flex items-center">
                    <i className={`${advantage.icon} mr-2`}></i> 
                    <span className="truncate">{advantage.name}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Категории услуг */}
          <div className="category-selector plastic-categories mobile-card">
            <h3 className="text-base sm:text-lg font-semibold mb-4">Категории</h3>
            <div className="category-buttons mobile-tabs overflow-x-auto">
              {getCategoryButtons().map((category) => (
                <button
                  key={category.id}
                  className={`category-btn mobile-tab-btn ${selectedCategory === category.id ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </div>

          {/* Услуги и цены */}
          <div className="service-category">
            {selectedCategory === 'consultations' ? (
              <div>
                <h3 className="text-lg font-semibold mb-4">Консультации врачей</h3>
                <div className="consultation-doctors">
                  {(doctors as Doctor[]).length > 0 ? (
                    (doctors as Doctor[]).map((doctor: Doctor) => (
                      <div key={doctor.id} className="consultation-doctor">
                        {doctor.photoUrl ? (
                          <img
                            src={doctor.photoUrl}
                            alt="Фото врача"
                            className="doctor-photo-small"
                          />
                        ) : (
                          <div className="doctor-photo-small bg-gray-100 flex items-center justify-center">
                            <i className="fa-solid fa-user-md text-2xl text-gray-400"></i>
                          </div>
                        )}
                        <div className="doctor-info-small">
                          <div className="doctor-name-small">
                            {doctor.lastName} {doctor.firstName} {doctor.middleName}
                          </div>
                          <div className="doctor-specialty-small">
                            {doctor.specialties?.join(', ') || 'Врач'}
                          </div>
                        </div>
                        <div className="doctor-price">
                          <div className="price-input-container">
                            <input
                              type="text"
                              className="price-input-doctor"
                              value={servicePrices[`doctor-${doctor.id}`] || ''}
                              onChange={(e) => updatePrice(`doctor-${doctor.id}`, e.target.value)}
                              placeholder="0"
                            />
                            <span className="price-currency"><i className="fas fa-ruble-sign"></i></span>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : doctorsLoading ? (
                    <div className="space-y-3">
                      {[...Array(3)].map((_, i) => (
                        <Skeleton key={i} className="h-16" />
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <p>В системе пока нет врачей.</p>
                      <p className="text-sm mt-2">Добавьте врачей в разделе "Врачи", чтобы они отображались здесь.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <h3 className="text-lg font-semibold mb-4">
                  {getCategoryButtons().find(c => c.id === selectedCategory)?.name} - основные услуги
                </h3>
                <table className="services-table">
                  <thead>
                    <tr>
                      <th>Услуга</th>
                      <th>Цена</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getServicesForCategory().map((service: any, index: number) => (
                      <tr key={index}>
                        <td>{service.name}</td>
                        <td>
                          <div className="price-input-container">
                            <input
                              type="text"
                              className="price-input"
                              value={servicePrices[service.name] || ''}
                              onChange={(e) => updatePrice(service.name, e.target.value)}
                              placeholder="не указана"
                            />
                            <span className="price-currency"><i className="fas fa-ruble-sign"></i></span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Кнопка сохранения */}
          <div className="flex justify-end">
            <button
              className="save-btn"
              onClick={() => {
                if (!validatePrices()) {
                  return;
                }
                savePricesMutation.mutate({
                  clinicId: selectedClinic,
                  serviceType: 'plastic',
                  category: selectedCategory,
                  prices: servicePrices,
                  advantages: clinicAdvantages.filter(a => a.active).map(a => a.id)
                });
              }}
              disabled={savePricesMutation.isPending}
            >
              {savePricesMutation.isPending ? 'Сохранение...' : 'Сохранить изменения'}
            </button>
          </div>
        </>
      )}

      {!selectedClinic && (
        <div className="text-center py-12 text-gray-500">
          <i className="fas fa-hospital text-4xl text-gray-300 mb-4"></i>
          <p>Выберите клинику для начала редактирования услуг и цен</p>
        </div>
      )}
    </div>
  );
}