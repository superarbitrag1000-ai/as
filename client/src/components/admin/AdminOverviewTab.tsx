import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';

interface AdminOverviewTabProps {
  onTabChange: (tab: string) => void;
}

export default function AdminOverviewTab({ onTabChange }: AdminOverviewTabProps) {
  const [, setLocation] = useLocation();
  
  const { data: stats, isLoading } = useQuery({
    queryKey: ['/api/admin/overview-stats'],
    queryFn: async () => {
      const response = await fetch('/api/admin/overview-stats', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch stats');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const { data: recentRequests, isLoading: requestsLoading } = useQuery({
    queryKey: ['/api/admin/registration-requests'],
    queryFn: async () => {
      const response = await fetch('/api/admin/registration-requests', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch requests');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });

  const { data: recentReviews, isLoading: reviewsLoading } = useQuery({
    queryKey: ['/api/admin/all-reviews'],
    queryFn: async () => {
      const response = await fetch('/api/admin/all-reviews', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch reviews');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const overviewCards = [
    {
      title: "Всего клиник",
      value: (stats as any)?.totalClinics || 0,
      icon: "fas fa-hospital",
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      action: () => onTabChange("clinics-management")
    },
    {
      title: "Заявки на рассмотрении",
      value: (stats as any)?.pendingRequests || 0,
      icon: "fas fa-clock",
      color: "text-orange-600",
      bgColor: "bg-orange-50",
      action: () => onTabChange("registration-requests")
    },
    {
      title: "Отзывы на модерации",
      value: (stats as any)?.pendingReviews || 0,
      icon: "fas fa-star",
      color: "text-purple-600",
      bgColor: "bg-purple-50",
      action: () => onTabChange("reviews-management")
    },
    {
      title: "Активных врачей",
      value: (stats as any)?.activeDoctors || 0,
      icon: "fas fa-user-md",
      color: "text-green-600",
      bgColor: "bg-green-50",
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Обзор системы PRICEDOC</h1>
        <p className="text-gray-600">Управление клиниками пластической хирургии и модерация контента</p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {overviewCards.map((card, index) => (
          <Card 
            key={index}
            className={`cursor-pointer transition-all duration-200 hover:shadow-lg ${card.action ? 'hover:scale-105' : ''}`}
            onClick={card.action}
          >
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 mb-1">{card.title}</p>
                  <p className="text-3xl font-bold text-gray-900">{card.value}</p>
                </div>
                <div className={`${card.bgColor} ${card.color} p-3 rounded-full`}>
                  <i className={`${card.icon} text-xl`}></i>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Информационная панель */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Информация</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">
            Используйте левое меню для навигации по разделам управления клиниками, врачами, услугами, акциями, записями и отзывами.
          </p>
        </CardContent>
      </Card>

      {/* Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Registration Requests */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Последние заявки</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onTabChange("registration-requests")}
            >
              Все заявки
            </Button>
          </CardHeader>
          <CardContent>
            {requestsLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                ))}
              </div>
            ) : (recentRequests as any)?.length > 0 ? (
              <div className="space-y-4">
                {(recentRequests as any).slice(0, 5).map((request: any, index: number) => (
                  <div key={index} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div>
                      <p className="font-medium text-gray-900">{request.clinicName}</p>
                      <p className="text-sm text-gray-600">{request.representativeName}</p>
                    </div>
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      request.status === 'pending' ? 'bg-orange-100 text-orange-800' :
                      request.status === 'approved' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {request.status === 'pending' ? 'Ожидает' :
                       request.status === 'approved' ? 'Одобрено' : 'Отклонено'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">Нет новых заявок</p>
            )}
          </CardContent>
        </Card>

        {/* Recent Reviews */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Последние отзывы</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onTabChange("reviews-management")}
            >
              Все отзывы
            </Button>
          </CardHeader>
          <CardContent>
            {reviewsLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                ))}
              </div>
            ) : (recentReviews as any)?.length > 0 ? (
              <div className="space-y-4">
                {(recentReviews as any).slice(0, 5).map((review: any, index: number) => (
                  <div key={index} className="py-2 border-b border-gray-100 last:border-0">
                    <div className="flex items-center justify-between mb-1">
                      <p className="font-medium text-gray-900">{review.clientName}</p>
                      <div className="flex items-center">
                        {[...Array(5)].map((_, i) => (
                          <i
                            key={i}
                            className={`fas fa-star text-sm ${
                              i < review.rating ? 'text-yellow-400' : 'text-gray-300'
                            }`}
                          ></i>
                        ))}
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 truncate">{review.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-4">Нет новых отзывов</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}