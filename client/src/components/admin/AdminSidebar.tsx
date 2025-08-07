interface AdminSidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export default function AdminSidebar({ activeTab, onTabChange, isOpen, onClose }: AdminSidebarProps) {
  const menuItems = [
    { id: "overview", icon: "fas fa-tachometer-alt", label: "Обзор системы" },
    { id: "registration-requests", icon: "fas fa-clipboard-list", label: "Заявки на регистрацию" },
    { id: "clinics-management", icon: "fas fa-hospital", label: "Управление клиниками" },
    { id: "all-doctors", icon: "fas fa-user-md", label: "Все врачи" },
    { id: "all-services", icon: "fas fa-list-ul", label: "Все услуги" },
    { id: "all-promotions", icon: "fas fa-tags", label: "Все акции" },
    { id: "all-appointments", icon: "fas fa-calendar-check", label: "Все записи" },
    { id: "all-reviews", icon: "fas fa-star", label: "Все отзывы" },
    { id: "users-management", icon: "fas fa-users", label: "Пользователи" },
    { id: "trash", icon: "fas fa-trash", label: "Корзина" },
    { id: "system-statistics", icon: "fas fa-chart-bar", label: "Системная статистика" },
  ];

  const handleTabChange = (tabId: string) => {
    onTabChange(tabId);
    // Close sidebar on mobile after selection
    if (window.innerWidth < 1024) {
      onClose();
    }
  };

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
          alt="PRICEDOC" 
        />
      </div>

      {/* Navigation */}
      <nav className="mt-4 px-3 space-y-1 pb-20">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => handleTabChange(item.id)}
            className={`
              w-full flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 group
              ${activeTab === item.id 
                ? 'text-white shadow-md' 
                : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
              }
            `}
            style={activeTab === item.id ? { backgroundColor: '#00ae9c' } : {}}
          >
            <i className={`${item.icon} w-4 h-4 mr-3 text-base flex-shrink-0`}></i>
            <span className="truncate text-left">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Footer info */}
      <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-gray-200 bg-gray-50">
        <div className="text-xs text-gray-500 text-center">
          <div className="font-medium">PRICEDOC</div>
          <div>Админ-панель v1.0</div>
        </div>
      </div>
    </aside>
  );
}