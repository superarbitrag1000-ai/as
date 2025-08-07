import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { User } from "@shared/schema";
import { Menu } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

interface HeaderProps {
  onMenuClick?: () => void;
}

export default function Header({ onMenuClick }: HeaderProps) {
  const { data: user } = useQuery<User>({
    queryKey: ["/api/user"],
  });
  
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const logoutMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/logout", {});
    },
    onSuccess: () => {
      // Очищаем кеш и перенаправляем на авторизацию
      queryClient.clear();
      setLocation("/auth/login");
    },
    onError: () => {
      // Даже если API вернет ошибку, очищаем локальное состояние и перенаправляем
      queryClient.clear();
      setLocation("/auth/login");
    }
  });

  return (
    <header className="fixed top-0 left-0 right-0 bg-white shadow-sm z-50 border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-4">
            {/* Mobile menu button */}
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-offset-2"
              style={{ '--tw-ring-color': '#00ae9c' } as React.CSSProperties}
            >
              <Menu className="h-6 w-6" />
            </button>
            
            <div className="flex-shrink-0 lg:ml-64">
              {/* Заголовок убран по запросу пользователя */}
            </div>
          </div>
          
          <div className="flex items-center space-x-2 sm:space-x-4">
            <div className="relative">
              <button className="flex items-center space-x-2 sm:space-x-3 text-sm rounded-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
                {user?.profileImageUrl ? (
                  <img 
                    className="h-8 w-8 rounded-full object-cover" 
                    src={user.profileImageUrl} 
                    alt="User avatar" 
                  />
                ) : (
                  <div className="h-8 w-8 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: '#00ae9c' }}>
                    <i className="fas fa-user text-white"></i>
                  </div>
                )}
                <span className="hidden sm:block text-gray-700 truncate max-w-32">
                  {user?.fullName || 'Пользователь'}
                </span>
              </button>
            </div>
            
            <button 
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              className="primary-bg hover:primary-hover text-white px-3 sm:px-4 py-2 rounded-md text-sm font-medium transition-colors duration-200 disabled:opacity-50"
            >
              <span className="hidden sm:inline">
                {logoutMutation.isPending ? "Выход..." : "Выйти"}
              </span>
              <i className="fas fa-sign-out-alt sm:hidden"></i>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
