import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { Skeleton } from "@/components/ui/skeleton";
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

// Список доступных услуг без предустановленных цен
const plasticServices = {
  consultations: [],
  breast: [
    { name: 'Увеличение груди (Аугментационная маммопластика)' },
    { name: 'Уменьшение груди (Редукционная маммопластика)' },
    { name: 'Подтяжка груди (Мастопексия)' },
    { name: 'Гинекомастия' },
    { name: 'Коррекция асимметрии груди' },
    { name: 'Восстановление груди' },
  ],
  face: [
    { name: 'Хейлопластика' },
    { name: 'Ринопластика' },
    { name: 'Блефаропластика' },
    { name: 'Отопластика' },
    { name: 'Подтяжка лица' },
    { name: 'Эндоскопическая подтяжка лица' },
    { name: 'Платизмопластика (Подтяжка шеи)' },
    { name: 'Септопластика' },
  ],
  body: [
    { name: 'Абдоминопластика' },
    { name: 'Липомоделирование' },
    { name: 'Подтяжка плеч (Брахиопластика)' },
    { name: 'Подтяжка бедер (Феморопластика)' },
    { name: 'Аутодермопластика (пересадка кожи)' },
    { name: 'Глютеопластика' },
  ],
  liposuction: [
    { name: 'Липосакция живота' },
    { name: 'Липосакция ног' },
    { name: 'Липосакция галифе' },
    { name: 'Липосакция холки' },
    { name: 'Липосакция талии' },
    { name: 'Липосакция плеч' },
    { name: 'Липосакция колен' },
    { name: 'Липосакция бедра' },
    { name: 'Липосакция лобковой зоны' },
    { name: 'Липосакция рук' },
    { name: 'Липосакция спины' },
    { name: 'Липосакция шеи' },
    { name: 'Липосакция ягодиц' },
    { name: 'Липосакция подбородка' },
    { name: 'Липосакция лица' },
  ],
  intimate: [
    { name: 'Лазерное омоложение' },
    { name: 'Удаление рубцов' },
    { name: 'Лабиоопластика' },
    { name: 'Вагинопластика' },
    { name: 'Гименопластика' },
    { name: 'Клиторопластика' },
    { name: 'Удаление шрамов' },
  ],
  lipofilling: [
    { name: 'Липомоделирование живота' },
    { name: 'Липофилинг груди' },
    { name: 'Липомоделирование спины' },
    { name: 'Липофилинг ягодиц (Фэтграфтинг)' },
    { name: 'Липомоделирование талии' },
    { name: 'Липофилинг рук' },
    { name: 'Липофилинг голеней' },
    { name: 'Липофилинг лица' },
    { name: 'Липофилинг спины' },
    { name: 'Липофилинг талии' },
    { name: 'Липофилинг лба' },
    { name: 'Липофилинг век' },
    { name: 'Липофилинг губ' },
  ],
};



export default function ServicesTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedClinic, setSelectedClinic] = useState("");

  const [selectedCategory, setSelectedCategory] = useState('consultations');

  const [clinicAdvantages, setClinicAdvantages] = useState<Advantage[]>([]);
  const [servicePrices, setServicePrices] = useState<Record<string, string>>({});

  const { data: clinics = [] } = useQuery<any[]>({
    queryKey: ['/api/clinics'],
    refetchInterval: 30000,
    staleTime: 0
  });

  const { data: doctors = [] } = useQuery<Doctor[]>({
    queryKey: ['/api/doctors', selectedClinic],
    queryFn: selectedClinic ? () => 
      fetch(`/api/doctors?clinicId=${selectedClinic}`)
        .then(res => res.json()) : undefined,
    enabled: !!selectedClinic,
    refetchInterval: 30000,
    staleTime: 0
  });

  // Автоматическое обновление данных
  useAutoRefresh(['/api/clinics', '/api/doctors'], 30000);

  // Set default clinic when clinics are loaded
  useEffect(() => {
    if (clinics.length > 0 && !selectedClinic) {
      setSelectedClinic(clinics[0].id);
    }
  }, [clinics, selectedClinic]);

  // Load clinic advantages and service prices when selected clinic changes
  useEffect(() => {
    const loadClinicData = async () => {
      if (!selectedClinic) return;

      try {
        // Загружаем преимущества
        const advantagesResponse = await apiRequest('GET', `/api/clinics/${selectedClinic}/advantages`);
        const savedAdvantages = await advantagesResponse.json();
        
        const updatedAdvantages = advantages.map(advantage => {
          const saved = savedAdvantages.find((s: any) => s.id === advantage.id);
          return { ...advantage, active: saved ? saved.active : advantage.active };
        });
        
        setClinicAdvantages(updatedAdvantages);

        // Загружаем цены на услуги
        const pricesResponse = await apiRequest('GET', `/api/clinics/${selectedClinic}/service-prices`);
        const savedPrices = await pricesResponse.json();
        
        // Сохраняем загруженные цены, но НЕ перезаписываем цены врачей
        setServicePrices(prev => {
          console.log('Loading saved prices:', savedPrices);
          console.log('Current prices:', prev);
          
          const newPrices = { ...prev };
          
          // Загружаем только НЕ-врачебные услуги из сохраненных цен
          Object.keys(savedPrices || {}).forEach(key => {
            if (!key.startsWith('doctor-')) {
              newPrices[key] = savedPrices[key];
            } else {
              console.log(`Skipping saved doctor price for ${key}, will use profile price`);
            }
          });
          
          return newPrices;
        });
      } catch (error) {
        console.error('Ошибка загрузки данных клиники:', error);
        
        // Fallback - используем данные из clinics query
        if (clinics.length > 0) {
          const clinic = clinics.find((c: any) => c.id === selectedClinic);
          if (clinic && clinic.advantages) {
            setClinicAdvantages(prev => 
              prev.map(adv => ({
                ...adv,
                active: clinic.advantages?.includes(adv.id) || false
              }))
            );
          } else {
            setClinicAdvantages(advantages);
          }
        }
      }
    };

    loadClinicData();
  }, [selectedClinic, clinics]);

  // Sync consultation prices with doctors data when category is consultations
  useEffect(() => {
    if (selectedCategory === 'consultations' && doctors.length > 0) {
      setServicePrices(prev => {
        const newPrices = { ...prev };
        doctors.forEach((doctor: Doctor) => {
          const doctorKey = `doctor-${doctor.id}`;
          
          if (doctor.consultationPrice) {
            // Всегда синхронизируем цену из профиля врача, используя функцию форматирования
            const cleanPrice = cleanPriceForInput(doctor.consultationPrice);
            newPrices[doctorKey] = cleanPrice;
            console.log(`Doctor ${doctor.firstName} ${doctor.lastName}: synced price from profile=${cleanPrice}`);
          }
        });
        return newPrices;
      });
    }
  }, [selectedCategory, doctors, selectedClinic]); // Добавил selectedClinic в зависимости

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
      return await apiRequest("PUT", "/api/clinic-services", data);
    },
    onSuccess: () => {
      // Инвалидируем кэш обычного кабинета клиники
      queryClient.invalidateQueries({ queryKey: ['/api/clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/doctors'] });
      
      // Инвалидируем кэш супер-админ панели для синхронизации
      queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
      
      // Принудительно перезагружаем данные преимуществ после сохранения
      setTimeout(async () => {
        try {
          const response = await fetch(`/api/clinics/${selectedClinic}/advantages`);
          if (response.ok) {
            const savedAdvantages = await response.json();
            
            const updatedAdvantages = advantages.map(advantage => {
              const saved = savedAdvantages.find((s: any) => s.id === advantage.id);
              return { ...advantage, active: saved ? saved.active : advantage.active };
            });
            setClinicAdvantages(updatedAdvantages);
          }
        } catch (error) {
          console.error('Ошибка перезагрузки преимуществ:', error);
        }
      }, 500);
      
      toast({
        title: "Успешно",
        description: "Изменения сохранены",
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
    // Консультации не отображаются в таблице, они имеют свой специальный блок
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

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="content-header">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Услуги и цены</h1>
        <p className="text-gray-600 text-sm sm:text-base">Управление услугами и ценами ваших клиник</p>
      </div>

      {/* Выбор клиники - показываем только если есть 2+ видимых клиники */}
      {(() => {
        const visibleClinics = (clinics as any[]).filter((clinic: any) => !clinic.isHidden);
        
        if (visibleClinics.length <= 1) {
          return null;
        }

        return (
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8 overflow-x-auto">
              {visibleClinics.map((clinic: any) => (
                <button
                  key={clinic.id}
                  onClick={() => setSelectedClinic(clinic.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                    selectedClinic === clinic.id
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

      {/* Детализация услуг будет добавлена позже */}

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
                          value={servicePrices[service.isDoctor ? `doctor-${service.doctor?.id}` : service.name] || ''}
                          onChange={(e) => updatePrice(service.isDoctor ? `doctor-${service.doctor?.id}` : service.name, e.target.value)}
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
    </div>
  );
}