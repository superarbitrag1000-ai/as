import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { apiRequest } from "@/lib/queryClient";

interface Stats {
  clinicsCount: number;
  doctorsCount: number;
  reviewsCount: number;
  appointmentsCount: number;
  servicesCount: number;
  averageRating: number;
}

interface Clinic {
  id: string;
  name: string;
  description: string;
  logoUrl?: string;
  photos: string[];
  website?: string;
  phone?: string;
  email?: string;
}

interface Doctor {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  photoUrl?: string;
  specialties: string[];
}

interface Service {
  id: string;
  name: string;
  category: string;
  price: number;
}

interface GeneralTabProps {
  onTabChange?: (tab: string) => void;
}

export default function GeneralTab({ onTabChange }: GeneralTabProps) {
  const [servicePricesCount, setServicePricesCount] = useState(0);

  const { data: stats } = useQuery<Stats>({
    queryKey: ["/api/stats"],
  });

  const { data: clinics = [] } = useQuery<Clinic[]>({
    queryKey: ["/api/clinics"],
  });

  const { data: doctors = [] } = useQuery<Doctor[]>({
    queryKey: ["/api/doctors"],
  });

  const { data: services = [] } = useQuery<Service[]>({
    queryKey: ["/api/services"],
  });

  // Загружаем количество цен для первой клиники
  useEffect(() => {
    const loadServicePricesCount = async () => {
      if (clinics.length === 0) return;
      
      try {
        const clinic = clinics[0];
        const response = await apiRequest('GET', `/api/clinics/${clinic.id}/service-prices`);
        const prices = await response.json();
        
        // Считаем количество установленных цен (не пустых значений)
        const count = Object.values(prices || {}).filter(price => 
          price && typeof price === 'string' && price.trim() !== ''
        ).length;
        
        setServicePricesCount(count);
      } catch (error) {
        console.error('Ошибка загрузки цен:', error);
        setServicePricesCount(0);
      }
    };

    loadServicePricesCount();
  }, [clinics]);

  // Вычисляем проценты заполненности
  const calculateCompletionPercentage = () => {
    let totalFields = 0;
    let filledFields = 0;

    // Проверяем основную информацию клиник
    const clinic = clinics[0]; // Берем первую клинику для примера
    if (clinic) {
      const clinicFields = ['name', 'description', 'phone', 'email', 'website', 'logoUrl'];
      totalFields += clinicFields.length;
      clinicFields.forEach(field => {
        if (clinic[field as keyof Clinic]) filledFields++;
      });

      // Проверяем фото
      totalFields += 1;
      if (clinic.photos && clinic.photos.length > 0) filledFields++;
    } else {
      totalFields += 7; // Если клиники нет, считаем все поля пустыми
    }

    // Проверяем врачей
    totalFields += 1;
    if (doctors.length > 0) filledFields++;

    // Проверяем услуги и цены
    totalFields += 1;
    if (servicePricesCount > 0) filledFields++;

    console.log(`Заполненность: ${filledFields}/${totalFields} полей`);
    return Math.round((filledFields / totalFields) * 100);
  };

  const completionPercentage = calculateCompletionPercentage();

  const getCompletionSections = () => {
    const clinic = clinics[0];
    return [
      {
        title: "Основная информация",
        description: "Название, контакты, описание, логотип",
        completed: clinic && clinic.name && clinic.description && clinic.phone && clinic.logoUrl,
        link: "clinic-profile",
        count: clinic ? `${[clinic.name, clinic.description, clinic.phone, clinic.email, clinic.website, clinic.logoUrl].filter(Boolean).length}/6` : "0/6"
      },
      {
        title: "Услуги и цены", 
        description: "Список предоставляемых услуг",
        completed: servicePricesCount > 0,
        link: "services",
        count: `${servicePricesCount} цен`
      },
      {
        title: "Фотографии",
        description: "Фото клиники и интерьера", 
        completed: clinic && clinic.photos && clinic.photos.length > 0,
        link: "clinic-profile",
        count: clinic && clinic.photos ? `${clinic.photos.length} фото` : "0 фото"
      },
      {
        title: "Врачи",
        description: "Информация о специалистах",
        completed: doctors.length > 0,
        link: "doctors", 
        count: `${doctors.length} врачей`
      }
    ];
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Общая информация</h1>
        <p className="text-gray-600">Основные данные и статистика вашего профиля</p>
      </div>

      {/* Profile Completion Section */}
      <div className="bg-[var(--primary-light)] rounded-xl p-6 mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-900">Заполненность профиля</h2>
          <span className={`text-white px-3 py-1 rounded-full text-sm font-medium ${
            completionPercentage === 100 ? 'primary-bg' : 'bg-yellow-500'
          }`}>
            {completionPercentage}%
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
          <div 
            className={`h-2 rounded-full transition-all duration-500 ${
              completionPercentage === 100 ? 'primary-bg' : 'bg-yellow-500'
            }`}
            style={{ width: `${completionPercentage}%` }}
          ></div>
        </div>
        <p className="text-gray-600 mb-6">Чем полнее заполнен профиль, тем больше клиентов смогут найти вас.</p>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {getCompletionSections().map((section, index) => (
            <div key={index} className="bg-white rounded-lg p-4 shadow-sm relative">
              <div className="absolute top-3 right-3">
                {section.completed ? (
                  <i className="fas fa-check primary-text"></i>
                ) : (
                  <i className="fas fa-exclamation-circle text-orange-500"></i>
                )}
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">{section.title}</h3>
              <p className="text-gray-600 text-sm mb-2">{section.description}</p>
              <p className="text-xs text-gray-500 mb-4">{section.count}</p>
              <button 
                onClick={() => onTabChange?.(section.link)}
                className="primary-bg hover:bg-primary-dark text-white px-3 py-2 rounded text-sm font-medium transition-colors w-full"
              >
                {section.completed ? 'Редактировать' : 'Добавить'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div 
          className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => onTabChange?.("clinic-profile")}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-hospital text-blue-600"></i>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Клиники</p>
                <p className="text-2xl font-bold text-gray-900">{stats?.clinicsCount || 0}</p>
              </div>
            </div>
            <i className="fas fa-chevron-right text-gray-400"></i>
          </div>
        </div>
        
        <div 
          className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => onTabChange?.("doctors")}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-user-md text-green-600"></i>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Врачи</p>
                <p className="text-2xl font-bold text-gray-900">{stats?.doctorsCount || 0}</p>
              </div>
            </div>
            <i className="fas fa-chevron-right text-gray-400"></i>
          </div>
        </div>
        
        <div 
          className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => onTabChange?.("services")}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-stethoscope text-purple-600"></i>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Услуги/цены</p>
                <p className="text-2xl font-bold text-gray-900">{services.filter(service => service.category !== 'consultations').length}</p>
              </div>
            </div>
            <i className="fas fa-chevron-right text-gray-400"></i>
          </div>
        </div>
        
        <div 
          className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => onTabChange?.("reviews")}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <i className="fas fa-star text-yellow-600"></i>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Отзывы</p>
                <p className="text-2xl font-bold text-gray-900">{stats?.reviewsCount || 0}</p>
              </div>
            </div>
            <i className="fas fa-chevron-right text-gray-400"></i>
          </div>
        </div>
      </div>

      {/* Additional Stats Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div 
          className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => onTabChange?.("appointments")}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Записи на прием</h3>
            <i className="fas fa-chevron-right text-gray-400"></i>
          </div>
          <div className="flex items-center">
            <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center mr-4">
              <i className="fas fa-calendar-alt text-indigo-600"></i>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats?.appointmentsCount || 0}</p>
              <p className="text-sm text-gray-600">Всего записей</p>
            </div>
          </div>
        </div>

        <div 
          className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => onTabChange?.("statistics")}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Рейтинг</h3>
            <i className="fas fa-chevron-right text-gray-400"></i>
          </div>
          <div className="flex items-center">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mr-4">
              <i className="fas fa-chart-bar text-orange-600"></i>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">
                {stats?.averageRating ? stats.averageRating.toFixed(1) : "0.0"}
              </p>
              <p className="text-sm text-gray-600">Средняя оценка</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
