import { Menu } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface AdminHeaderProps {
  onMenuClick?: () => void;
}

export default function AdminHeader({ onMenuClick }: AdminHeaderProps) {
  const { toast } = useToast();

  const logoutMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/logout'),
    onSuccess: () => {
      toast({
        title: "Выход выполнен",
        description: "Вы успешно вышли из супер-админ панели",
        variant: "success",
      });
      // Перенаправляем на страницу авторизации супер-админа
      window.location.href = '/superadmin-access-control-2024';
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка выхода",
        description: error.message || "Не удалось выйти из системы",
        variant: "destructive",
      });
    }
  });

  const handleLogout = () => {
    logoutMutation.mutate();
  };
  return (
    <header className="fixed top-0 left-0 right-0 bg-white shadow-sm z-50 border-b border-gray-200">
      <div className="px-3 sm:px-4 lg:px-6">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-2 sm:space-x-4 flex-1 min-w-0">
            {/* Mobile menu button */}
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-offset-2 flex-shrink-0"
              style={{ '--tw-ring-color': 'hsl(var(--primary))' } as React.CSSProperties}
            >
              <Menu className="h-5 w-5 sm:h-6 sm:w-6" />
            </button>
            
            {/* Логотип скрыт на больших экранах, так как он уже есть в сайдбаре */}
            <div className="flex-shrink-0 lg:ml-64 lg:hidden min-w-0">
              <div className="flex items-center">
                <img 
                  className="h-6 sm:h-8 w-auto" 
                  src="https://pricedoc.ru/img/prdoclogo.svg" 
                  alt="PRICEDOC" 
                />
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-1 sm:space-x-2 lg:space-x-4 flex-shrink-0">
            <div className="relative">
              <button className="flex items-center space-x-1 sm:space-x-2 lg:space-x-3 text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2"
                style={{ '--tw-ring-color': 'hsl(var(--primary))' } as React.CSSProperties}>
                <div className="admin-user-icon h-6 w-6 sm:h-8 sm:w-8 rounded-full flex items-center justify-center bg-primary">
                  <i className="fas fa-user-shield text-white text-xs sm:text-sm"></i>
                </div>
                <span className="hidden sm:block text-gray-700 truncate max-w-20 lg:max-w-32 text-xs lg:text-sm">
                  Главный админ
                </span>
              </button>
            </div>
            
            <button 
              onClick={handleLogout}
              disabled={logoutMutation.isPending}
              className="admin-logout-btn bg-primary hover:bg-primary-dark text-white px-2 sm:px-3 lg:px-4 py-1.5 sm:py-2 rounded-md text-xs sm:text-sm font-medium transition-colors duration-200 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {logoutMutation.isPending ? (
                <>
                  <span className="hidden sm:inline">Выход...</span>
                  <i className="fas fa-spinner fa-spin sm:hidden text-xs"></i>
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Выйти</span>
                  <i className="fas fa-sign-out-alt sm:hidden text-xs"></i>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}