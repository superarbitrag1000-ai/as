import { X } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ activeTab, onTabChange, isOpen, onClose }: SidebarProps) {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  // Получаем список клиник для проверки видимости вкладок
  const { data: clinics = [], isLoading: clinicsLoading } = useQuery<any[]>({
    queryKey: ['/api/clinics'],
  });

  // Мутация для выхода из системы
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

  // Проверяем, есть ли видимые клиники
  const hasVisibleClinics = clinics.some(clinic => !clinic.isHidden);

  const allMenuItems = [
    { id: "general", icon: "fas fa-home", label: "Общее", alwaysShow: true },
    { id: "admin-profile", icon: "fas fa-user-tie", label: "Профиль администратора", alwaysShow: true },
    { id: "clinic-profile", icon: "fas fa-hospital", label: "Профиль клиники", alwaysShow: true },
    { id: "doctors", icon: "fas fa-user-md", label: "Врачи", alwaysShow: false },
    { id: "services", icon: "fas fa-list-alt", label: "Услуги / Цены", alwaysShow: false },
    { id: "promotions", icon: "fas fa-percentage", label: "Акции", alwaysShow: false },
    { id: "appointments", icon: "fas fa-users", label: "Клиенты / Записи", alwaysShow: false },
    { id: "reviews", icon: "fas fa-star", label: "Отзывы", alwaysShow: false },
    { id: "tariffs", icon: "fas fa-credit-card", label: "Тарифы", alwaysShow: true },
    { id: "statistics", icon: "fas fa-chart-line", label: "Статистика", alwaysShow: true },
  ];

  // Фильтруем меню в зависимости от наличия видимых клиник
  const menuItems = allMenuItems.filter(item => item.alwaysShow || hasVisibleClinics);

  const handleTabChange = (tabid: string) => {
    onTabChange(tabid);
    // Close sidebar on mobile after selection
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

  // Если активная вкладка больше не доступна, переключаемся на "Общее"
  useEffect(() => {
    // Ждём загрузки данных о клиниках, прежде чем проверять доступность вкладки
    if (clinicsLoading) {
      return;
    }
    
    const isActiveTabAvailable = menuItems.some(item => item.id === activeTab);
    if (!isActiveTabAvailable && activeTab !== "general") {
      onTabChange("general");
    }
  }, [menuItems, activeTab, onTabChange, hasVisibleClinics, clinicsLoading]);

  return (
    <aside className={`
      w-64 bg-white border-r border-gray-200 text-gray-900 fixed inset-y-0 left-0 overflow-y-auto z-50 transition-transform duration-300 ease-in-out shadow-lg
      ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
    `}>
      {/* Logo section */}
      <div className="h-16 flex items-center justify-center px-4 border-b border-gray-200">
        <img 
          className="h-8 w-auto" 
          src="https://pricedoc.ru/img/prdoclogo.svg" 
          alt="PRICEDOC Logo" 
        />
      </div>

      {/* Mobile close button */}
      <div className="lg:hidden flex justify-end p-4">
        <button
          onClick={onClose}
          className="text-gray-600 hover:text-gray-900"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      <nav className="mt-2 lg:mt-5 px-2">
        <div className="space-y-1">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => handleTabChange(item.id)}
              className={`sidebar-link w-full text-left ${
                activeTab === item.id ? 'active' : ''
              }`}
            >
              <i className={`${item.icon} w-5 h-5 mr-3 flex-shrink-0`}></i>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
        
        <div className="mt-8 pt-8 border-t border-gray-200">
          <button 
            onClick={() => logoutMutation.mutate()}
            disabled={logoutMutation.isPending}
            className="sidebar-link w-full text-left text-red-600 hover:text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <i className="fas fa-sign-out-alt w-5 h-5 mr-3 flex-shrink-0"></i>
            <span className="truncate">
              {logoutMutation.isPending ? "Выход..." : "Выйти из кабинета"}
            </span>
          </button>
        </div>
      </nav>
    </aside>
  );
}
