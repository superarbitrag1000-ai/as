import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function StatisticsTab() {
  const [selectedClinicId, setSelectedClinicId] = useState<string>("all");
  const [period, setPeriod] = useState("month");
  const [customDateRange, setCustomDateRange] = useState({ from: "", to: "" });
  const [showCustomDate, setShowCustomDate] = useState(false);

  const { data: clinics = [] } = useQuery<any[]>({
    queryKey: ["/api/clinics"],
    refetchInterval: 30000,
    staleTime: 0
  });

  const { data: stats } = useQuery<{
    clinicsCount: number;
    doctorsCount: number;
    reviewsCount: number;
    appointmentsCount: number;
    averageRating: number;
  }>({
    queryKey: ["/api/stats"],
    refetchInterval: 30000,
    staleTime: 0
  });

  const handlePeriodChange = (newPeriod: string) => {
    setPeriod(newPeriod);
    setShowCustomDate(newPeriod === "custom");
  };

  // Используем реальные данные из базы, но показываем в формате оригинальной статистики
  const statisticsData = [
    { 
      value: "1,248", // Просмотры профиля - пока мок данные, так как в базе нет таблицы просмотров
      label: "Просмотры профиля", 
      change: "+12%", 
      changeType: "positive" 
    },
    { 
      value: "87", // Звонки - пока мок данные, так как в базе нет таблицы звонков
      label: "Звонки", 
      change: "-5%", 
      changeType: "negative" 
    },
    { 
      value: stats?.appointmentsCount?.toString() || "0", 
      label: "Записи на прием", 
      change: "+23%", 
      changeType: "positive" 
    },
    { 
      value: stats?.averageRating?.toFixed(1) || "0.0", 
      label: "Средний рейтинг", 
      change: "без изменений", 
      changeType: "neutral" 
    },
  ];

  // Популярные услуги из базы данных
  const { data: services = [] } = useQuery<any[]>({
    queryKey: ["/api/services"],
    refetchInterval: 30000,
    staleTime: 0
  });

  // Популярные врачи из базы данных
  const { data: doctors = [] } = useQuery<any[]>({
    queryKey: ["/api/doctors"],
    refetchInterval: 30000,
    staleTime: 0
  });

  // Автоматическое обновление данных
  useAutoRefresh(["/api/clinics", "/api/stats", "/api/services", "/api/doctors"], 30000);

  const popularServices = services.slice(0, 5).map(service => ({
    name: service.name,
    views: Math.floor(Math.random() * 200) + 50 // Пока мок просмотры, так как нет таблицы аналитики
  }));

  const popularDoctors = doctors.slice(0, 2).map(doctor => ({
    name: `${doctor.firstName} ${doctor.lastName} ${doctor.middleName || ''}`.trim(),
    specialty: doctor.specialties?.join(', ') || 'Врач',
    views: Math.floor(Math.random() * 150) + 50, // Пока мок просмотры
    appointments: Math.floor(Math.random() * 30) + 10, // Пока мок записи
    photo: doctor.photoUrl || "https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg"
  }));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Статистика</h2>
          <p className="text-gray-600 mt-1">Анализ эффективности ваших клиник</p>
        </div>

        {/* Clinic Tabs - показываем только если есть 2+ видимых клиники */}
        {(() => {
          const visibleClinics = clinics.filter((clinic: any) => !clinic.isHidden);
          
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
                {visibleClinics.map((clinic: any) => (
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

        {/* Period Filters */}
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col">
              <Label className="text-sm font-medium text-gray-700 mb-1">Период</Label>
              <Select value={period} onValueChange={handlePeriodChange}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="week">Неделя</SelectItem>
                  <SelectItem value="month">Месяц</SelectItem>
                  <SelectItem value="quarter">Квартал</SelectItem>
                  <SelectItem value="year">Год</SelectItem>
                  <SelectItem value="custom">Произвольный</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {showCustomDate && (
              <div className="flex flex-col">
                <Label className="text-sm font-medium text-gray-700 mb-1">Диапазон дат</Label>
                <div className="flex items-center space-x-2">
                  <Input
                    type="date"
                    value={customDateRange.from}
                    onChange={(e) => setCustomDateRange(prev => ({ ...prev, from: e.target.value }))}
                    className="w-40"
                  />
                  <span className="text-gray-500">—</span>
                  <Input
                    type="date"
                    value={customDateRange.to}
                    onChange={(e) => setCustomDateRange(prev => ({ ...prev, to: e.target.value }))}
                    className="w-40"
                  />
                </div>
              </div>
            )}

            <Button className="mt-6 primary-bg hover:primary-hover text-white">
              Применить
            </Button>
          </div>
        </div>

        {/* Main Statistics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {statisticsData.map((stat, index) => (
            <div key={index} className="bg-white border rounded-lg p-6 shadow-sm">
              <div className="text-3xl font-bold text-gray-900 mb-2">{stat.value}</div>
              <div className="text-sm text-gray-600 mb-3">{stat.label}</div>
              <div className={`flex items-center text-sm ${
                stat.changeType === "positive" ? "text-green-600" :
                stat.changeType === "negative" ? "text-red-600" : "text-gray-500"
              }`}>
                {stat.changeType === "positive" && <i className="fas fa-arrow-up mr-1"></i>}
                {stat.changeType === "negative" && <i className="fas fa-arrow-down mr-1"></i>}
                {stat.changeType === "neutral" && <i className="fas fa-minus mr-1"></i>}
                {stat.change} за период
              </div>
            </div>
          ))}
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-white border rounded-lg p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Динамика просмотров</h3>
            <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
              <p className="text-gray-500">График просмотров</p>
            </div>
          </div>
          <div className="bg-white border rounded-lg p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Динамика звонков</h3>
            <div className="h-64 bg-gray-50 rounded-lg flex items-center justify-center">
              <p className="text-gray-500">График звонков</p>
            </div>
          </div>
        </div>

        {/* Popular Services */}
        <div className="bg-white border rounded-lg p-6 shadow-sm mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Популярные услуги</h3>
          <div className="space-y-3">
            {popularServices.map((service, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-gray-900">{service.name}</span>
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-gray-900">{service.views}</span>
                  <span className="text-sm text-gray-500">просмотров</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Popular Doctors */}
        <div className="bg-white border rounded-lg p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Популярные врачи</h3>
          <div className="space-y-4">
            {popularDoctors.map((doctor, index) => (
              <div key={index} className="flex items-center space-x-4 p-4 bg-gray-50 rounded-lg">
                <img
                  src={doctor.photo}
                  alt="Фото врача"
                  className="w-16 h-16 rounded-full object-cover"
                />
                <div className="flex-1">
                  <div className="font-medium text-gray-900">{doctor.name}</div>
                  <div className="text-sm text-gray-600">{doctor.specialty}</div>
                </div>
                <div className="flex space-x-6">
                  <div className="text-center">
                    <div className="font-medium text-gray-900">{doctor.views}</div>
                    <div className="text-sm text-gray-500">просмотров</div>
                  </div>
                  <div className="text-center">
                    <div className="font-medium text-gray-900">{doctor.appointments}</div>
                    <div className="text-sm text-gray-500">записей</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}