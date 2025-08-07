import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import GeneralTab from "@/components/tabs/GeneralTab";
import AdminProfileTab from "@/components/tabs/AdminProfileTab";
import ClinicProfileTab from "@/components/tabs/ClinicProfileTab";
import DoctorsTab from "@/components/tabs/DoctorsTab";
import ServicesTab from "@/components/tabs/ServicesTab";
import { ClinicsTab } from "@/components/tabs/ClinicsTab";
import PromotionsTab from "@/components/tabs/PromotionsTab";
import AppointmentsTab from "@/components/tabs/AppointmentsTab";
import ReviewsTab from "@/components/tabs/ReviewsTab";
import TariffsTab from "@/components/tabs/TariffsTab";
import StatisticsTab from "@/components/tabs/StatisticsTab";

export default function Dashboard() {
  // Инициализируем активную вкладку из localStorage или используем "general" по умолчанию
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const savedTab = localStorage.getItem('dashboard-active-tab');
      return savedTab || "general";
    }
    return "general";
  });

  // Сохраняем активную вкладку в localStorage при изменении
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      localStorage.setItem('dashboard-active-tab', tab);
    }
  };

  const renderActiveTab = () => {
    switch (activeTab) {
      case "general":
        return <GeneralTab onTabChange={handleTabChange} />;
      case "admin-profile":
        return <AdminProfileTab />;
      case "clinic-profile":
        return <ClinicsTab />;
      case "doctors":
        return <DoctorsTab />;
      case "services":
        return <ServicesTab />;
      case "promotions":
        return <PromotionsTab />;
      case "appointments":
        return <AppointmentsTab />;
      case "reviews":
        return <ReviewsTab />;
      case "tariffs":
        return <TariffsTab />;
      case "statistics":
        return <StatisticsTab />;
      default:
        return <GeneralTab onTabChange={handleTabChange} />;
    }
  };

  return (
    <Layout activeTab={activeTab} onTabChange={handleTabChange}>
      {renderActiveTab()}
    </Layout>
  );
}
