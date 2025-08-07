import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import AdminLayout from '@/components/admin/AdminLayout';
import RegistrationRequestsTab from '@/components/admin/RegistrationRequestsTab';
import ClinicsManagementTab from '@/components/admin/ClinicsManagementTab';
import ReviewsManagementTab from '@/components/admin/ReviewsManagementTab';
import AdminOverviewTab from '@/components/admin/AdminOverviewTab';
import SystemStatisticsTab from '@/components/admin/SystemStatisticsTab';
import AllDoctorsTab from '@/components/admin/AllDoctorsTab';
import AllServicesTab from '@/components/admin/AllServicesTab';
import AllPromotionsTab from '@/components/admin/AllPromotionsTab';
import AllAppointmentsTab from '@/components/admin/AllAppointmentsTab';
import AllReviewsTab from '@/components/admin/AllReviewsTab';
import ClinicCreationTab from '@/components/tabs/ClinicCreationTab';
import { TrashTab } from '@/components/admin/TrashTab';
import UsersManagementTab from '@/components/admin/UsersManagementTab';
import { Card, CardContent } from '@/components/ui/card';
import { Shield, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AdminDashboard() {
  // Проверяем авторизацию супер-админа
  const { data: authCheck, isLoading, error } = useQuery({
    queryKey: ['/api/admin/overview-stats'],
    retry: false,
  });

  // Инициализируем активную вкладку из хеша URL, localStorage или используем "overview" по умолчанию
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      // Проверяем хеш в URL
      const hash = window.location.hash.replace('#', '');
      if (hash === 'promotions') {
        return 'all-promotions';
      }
      if (hash === 'doctors') {
        return 'all-doctors';
      }
      if (hash === 'services') {
        return 'all-services';
      }
      if (hash === 'appointments') {
        return 'all-appointments';
      }
      if (hash === 'reviews') {
        return 'all-reviews';
      }
      if (hash === 'clinics') {
        return 'clinics-management';
      }
      if (hash === 'users') {
        return 'users-management';
      }
      
      // Если хеша нет, берем из localStorage
      const savedTab = localStorage.getItem('admin-dashboard-active-tab');
      return savedTab || "overview";
    }
    return "overview";
  });

  // Перенаправляем на страницу авторизации если не авторизован
  useEffect(() => {
    if (error && !isLoading) {
      // Показываем ошибку авторизации на 2 секунды перед перенаправлением
      setTimeout(() => {
        window.location.href = '/superadmin-access-control-2024';
      }, 2000);
    }
  }, [error, isLoading]);

  // Сохраняем активную вкладку в localStorage при изменении
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      localStorage.setItem('admin-dashboard-active-tab', tab);
      
      // Обновляем хеш в URL для некоторых вкладок
      const hashMap: Record<string, string> = {
        'all-promotions': 'promotions',
        'all-doctors': 'doctors',
        'all-services': 'services',
        'all-appointments': 'appointments',
        'all-reviews': 'reviews',
        'clinics-management': 'clinics',
        'users-management': 'users',
      };
      
      if (hashMap[tab]) {
        window.location.hash = hashMap[tab];
      } else {
        window.location.hash = '';
      }
    }
  };

  const renderActiveTab = () => {
    switch (activeTab) {
      case "overview":
        return <AdminOverviewTab onTabChange={handleTabChange} />;
      case "registration-requests":
        return <RegistrationRequestsTab />;
      case "clinics-management":
        return <ClinicsManagementTab />;
      case "all-doctors":
        return <AllDoctorsTab />;
      case "all-services":
        return <AllServicesTab />;
      case "all-promotions":
        return <AllPromotionsTab />;
      case "all-appointments":
        return <AllAppointmentsTab />;
      case "all-reviews":
        return <AllReviewsTab />;
      case "reviews-management":
        return <ReviewsManagementTab />;
      case "users-management":
        return <UsersManagementTab />;
      case "trash":
        return <TrashTab />;
      case "system-statistics":
        return <SystemStatisticsTab />;
      default:
        return <AdminOverviewTab onTabChange={handleTabChange} />;
    }
  };

  // Показываем загрузку
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center p-8">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600 mb-4" />
            <p className="text-gray-600">Проверка доступа...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Показываем ошибку авторизации
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center justify-center p-8">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <Shield className="h-8 w-8 text-red-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Доступ запрещен</h2>
            <p className="text-gray-600 text-center mb-4">
              Требуется авторизация супер-администратора
            </p>
            <p className="text-sm text-gray-500 text-center mb-4">
              Перенаправление на страницу авторизации...
            </p>
            <Button 
              onClick={() => window.location.href = '/superadmin-access-control-2024'}
              className="w-full"
            >
              Перейти к авторизации
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <AdminLayout activeTab={activeTab} onTabChange={handleTabChange}>
      {renderActiveTab()}
    </AdminLayout>
  );
}