import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

interface TariffPlan {
  id: string;
  name: string;
  price: number;
  features: string[];
  limitations: string[];
  isRecommended?: boolean;
  isCurrent?: boolean;
}

export default function TariffsTab() {
  const { toast } = useToast();
  const currentPlan = {
    name: "Профессиональный",
    price: 2999,
    expiryDate: "15.09.2023",
    features: [
      "До 5 клиник",
      "Неограниченное количество врачей",
      "Приоритетная поддержка"
    ]
  };

  const plans: TariffPlan[] = [
    {
      id: "basic",
      name: "Базовый",
      price: 999,
      features: [
        "1 клиника",
        "До 10 врачей",
        "Базовая поддержка"
      ],
      limitations: [
        "Аналитика"
      ],
      isCurrent: false
    },
    {
      id: "professional",
      name: "Профессиональный",
      price: 2999,
      features: [
        "До 5 клиник",
        "Неограниченно врачей",
        "Приоритетная поддержка",
        "Расширенная аналитика"
      ],
      limitations: [],
      isRecommended: true,
      isCurrent: true
    },
    {
      id: "corporate",
      name: "Корпоративный",
      price: 4999,
      features: [
        "Неограниченно клиник",
        "Неограниченно врачей",
        "VIP поддержка",
        "Полная аналитика"
      ],
      limitations: [],
      isCurrent: false
    }
  ];

  const handleUpgrade = (planId: string) => {
    toast({
      title: "Смена тарифа",
      description: `Переходим на тариф: ${planId}`,
    });
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Тарифы</h1>
        <p className="text-gray-600">Управление тарифными планами и подписками</p>
      </div>

      {/* Current Plan */}
      <div className="bg-gradient-to-r from-[var(--primary)] to-[var(--primary-dark)] rounded-lg p-4 sm:p-6 text-white mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
          <div className="flex-1">
            <h3 className="text-lg sm:text-xl font-semibold mb-2">Текущий тариф: {currentPlan.name}</h3>
            <p className="text-[var(--primary-light)] text-sm sm:text-base">Активен до {currentPlan.expiryDate}</p>
            <div className="mt-4 space-y-2">
              {currentPlan.features.map((feature, index) => (
                <div key={index} className="flex items-center">
                  <i className="fas fa-check mr-2 text-sm"></i>
                  <span className="text-sm sm:text-base">{feature}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="text-center sm:text-right flex-shrink-0">
            <div className="text-2xl sm:text-3xl font-bold">{currentPlan.price} <i className="fas fa-ruble-sign"></i></div>
            <div className="text-[var(--primary-light)] text-sm">в месяц</div>
          </div>
        </div>
      </div>

      {/* Available Plans */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {plans.map((plan) => (
          <div 
            key={plan.id}
            className={`bg-white rounded-lg shadow-sm p-4 sm:p-6 border ${
              plan.isRecommended ? 'border-2 primary-border relative' : 'border border-gray-200'
            }`}
          >
            {plan.isRecommended && (
              <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                <span className="primary-bg text-white px-3 py-1 rounded-full text-sm font-medium">
                  Рекомендуется
                </span>
              </div>
            )}
            <div className="text-center">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-2">{plan.name}</h3>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">
                {plan.price} <i className="fas fa-ruble-sign"></i><span className="text-xs sm:text-sm font-normal text-gray-600">/мес</span>
              </div>
              <ul className="space-y-2 sm:space-y-3 mb-4 sm:mb-6">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-center text-left">
                    <i className="fas fa-check text-green-500 mr-2 text-xs sm:text-sm flex-shrink-0"></i>
                    <span className="text-xs sm:text-sm">{feature}</span>
                  </li>
                ))}
                {plan.limitations.map((limitation, index) => (
                  <li key={index} className="flex items-center text-left">
                    <i className="fas fa-times text-red-500 mr-2 text-xs sm:text-sm flex-shrink-0"></i>
                    <span className="text-xs sm:text-sm text-gray-500">{limitation}</span>
                  </li>
                ))}
              </ul>
              {plan.isCurrent ? (
                <Button 
                  className="w-full bg-gray-200 text-gray-800 text-sm sm:text-base py-2" 
                  disabled
                >
                  Активен
                </Button>
              ) : (
                <Button 
                  onClick={() => handleUpgrade(plan.id)}
                  className="w-full primary-bg hover:primary-hover text-white text-sm sm:text-base py-2"
                >
                  Перейти на тариф
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Payment History */}
      <div className="mt-8 sm:mt-12">
        <h2 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 sm:mb-6">История платежей</h2>
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Дата
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Тариф
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Сумма
                  </th>
                  <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Статус
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                <tr className="hover:bg-gray-50">
                  <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-900">
                    15.08.2023
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm text-gray-900">
                    <span className="hidden sm:inline">Профессиональный</span>
                    <span className="sm:hidden">Проф.</span>
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-900">
                    2999 <i className="fas fa-ruble-sign"></i>
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                      Оплачено
                    </span>
                  </td>
                </tr>
                <tr className="hover:bg-gray-50">
                  <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-900">
                    15.07.2023
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm text-gray-900">
                    <span className="hidden sm:inline">Профессиональный</span>
                    <span className="sm:hidden">Проф.</span>
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-gray-900">
                    2999 <i className="fas fa-ruble-sign"></i>
                  </td>
                  <td className="px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                      Оплачено
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
