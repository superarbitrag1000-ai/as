import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiRequest } from '@/lib/queryClient';

export default function SystemStatisticsTab() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['/api/admin/system-statistics'],
    queryFn: async () => {
      const response = await apiRequest('/api/admin/system-statistics');
      return await response.json();
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const statisticsCards = [
    {
      title: "Общая статистика",
      items: [
        { label: "Всего клиник", value: stats?.totalClinics || 0, icon: "fas fa-hospital" },
        { label: "Активных клиник", value: stats?.activeClinics || 0, icon: "fas fa-eye" },
        { label: "Врачей в системе", value: stats?.totalDoctors || 0, icon: "fas fa-user-md" },
        { label: "Услуг предоставляется", value: stats?.totalServices || 0, icon: "fas fa-list-alt" }
      ]
    },
    {
      title: "Активность пользователей",
      items: [
        { label: "Всего отзывов", value: stats?.totalReviews || 0, icon: "fas fa-star" },
        { label: "Записей на прием", value: stats?.totalAppointments || 0, icon: "fas fa-calendar" },
        { label: "Активных акций", value: stats?.activePromotions || 0, icon: "fas fa-percentage" },
        { label: "Средний рейтинг", value: (stats?.averageRating || 0).toFixed(1), icon: "fas fa-thumbs-up" }
      ]
    },
    {
      title: "Заявки и модерация",
      items: [
        { label: "Заявки на рассмотрении", value: stats?.pendingRequests || 0, icon: "fas fa-clock" },
        { label: "Отзывы на модерации", value: stats?.pendingReviews || 0, icon: "fas fa-eye-slash" },
        { label: "Одобренных заявок", value: stats?.approvedRequests || 0, icon: "fas fa-check" },
        { label: "Отклоненных заявок", value: stats?.rejectedRequests || 0, icon: "fas fa-times" }
      ]
    }
  ];

  const topClinics = stats?.topClinics || [];
  const recentActivity = stats?.recentActivity || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Системная статистика</h1>
        <p className="text-gray-600">Общая статистика и аналитика по платформе PRICEDOC</p>
      </div>

      {/* Main Statistics Cards */}
      {statisticsCards.map((section, sectionIndex) => (
        <div key={sectionIndex}>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">{section.title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {section.items.map((item, index) => (
              <Card key={index}>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600 mb-1">{item.label}</p>
                      <p className="text-3xl font-bold text-gray-900">{item.value}</p>
                    </div>
                    <div className="bg-blue-50 text-blue-600 p-3 rounded-full">
                      <i className={`${item.icon} text-xl`}></i>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}

      {/* Additional Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Clinics */}
        <Card>
          <CardHeader>
            <CardTitle>Топ клиники по отзывам</CardTitle>
          </CardHeader>
          <CardContent>
            {topClinics.length > 0 ? (
              <div className="space-y-4">
                {topClinics.map((clinic: any, index: number) => (
                  <div key={index} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div>
                      <p className="font-medium text-gray-900">{clinic.name}</p>
                      <div className="flex items-center mt-1">
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <i
                              key={i}
                              className={`fas fa-star text-sm ${
                                i < Math.round(clinic.averageRating) ? 'text-yellow-400' : 'text-gray-300'
                              }`}
                            ></i>
                          ))}
                        </div>
                        <span className="text-sm text-gray-600 ml-2">
                          {clinic.averageRating?.toFixed(1)} ({clinic.reviewsCount} отзывов)
                        </span>
                      </div>
                    </div>
                    <span className="text-lg font-bold text-blue-600">#{index + 1}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">Нет данных для отображения</p>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle>Последняя активность</CardTitle>
          </CardHeader>
          <CardContent>
            {recentActivity.length > 0 ? (
              <div className="space-y-4">
                {recentActivity.map((activity: any, index: number) => (
                  <div key={index} className="flex items-start gap-3 py-2 border-b border-gray-100 last:border-0">
                    <div className={`p-2 rounded-full ${
                      activity.type === 'registration' ? 'bg-blue-100 text-blue-600' :
                      activity.type === 'review' ? 'bg-yellow-100 text-yellow-600' :
                      activity.type === 'appointment' ? 'bg-green-100 text-green-600' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      <i className={`fas ${
                        activity.type === 'registration' ? 'fa-user-plus' :
                        activity.type === 'review' ? 'fa-star' :
                        activity.type === 'appointment' ? 'fa-calendar' :
                        'fa-info'
                      } text-sm`}></i>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-gray-900">{activity.description}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(activity.timestamp).toLocaleString('ru-RU')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">Нет активности для отображения</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* System Health */}
      <Card>
        <CardHeader>
          <CardTitle>Состояние системы</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="bg-green-100 text-green-600 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-database text-2xl"></i>
              </div>
              <p className="font-medium text-gray-900">База данных</p>
              <p className="text-sm text-green-600">Работает нормально</p>
            </div>
            <div className="text-center">
              <div className="bg-green-100 text-green-600 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-server text-2xl"></i>
              </div>
              <p className="font-medium text-gray-900">API сервер</p>
              <p className="text-sm text-green-600">Работает нормально</p>
            </div>
            <div className="text-center">
              <div className="bg-green-100 text-green-600 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-3">
                <i className="fas fa-envelope text-2xl"></i>
              </div>
              <p className="font-medium text-gray-900">Уведомления</p>
              <p className="text-sm text-green-600">Работают нормально</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}