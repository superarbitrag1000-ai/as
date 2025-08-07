import { useQuery } from "@tanstack/react-query";
import { User } from "@shared/schema";

export default function Footer() {
  const { data: user } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  return (
    <footer className="lg:hidden bg-white border-t border-gray-200 mt-8">
      <div className="px-4 sm:px-6">
        <div className="py-3 space-y-2">
          {/* Текущий тариф */}
          <div className="text-center">
            <span className="text-sm text-gray-600">
              Текущий тариф: <span className="font-medium text-[var(--primary)]">Пилотный</span>
            </span>
          </div>
          
          {/* Контакты поддержки */}
          <div className="text-center">
            <span className="text-xs text-gray-500">
              Поддержка: <a href="mailto:support@pricedoc.ru" className="text-[var(--primary)] hover:underline">support@pricedoc.ru</a>
            </span>
          </div>
          
          {/* Копирайт и версия */}
          <div className="text-center border-t border-gray-100 pt-2">
            <span className="text-xs text-gray-400">
              © 2025 PRICEDOC • Версия 1.0.0
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}