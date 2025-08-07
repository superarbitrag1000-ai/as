import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Doctor, Clinic } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/queryClient";
import DoctorForm from "@/components/forms/DoctorForm";
import { formatPrice } from "@shared/priceUtils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

// Функция для вычисления стажа врача на основе года начала практики
function calculateExperience(practiceStartYear?: number, qualification?: string): string {
  if (!practiceStartYear) {
    return qualification || "Стаж не указан";
  }
  
  const currentYear = new Date().getFullYear();
  const experience = currentYear - practiceStartYear;
  
  if (experience <= 0) {
    return qualification || "Начинающий специалист";
  }
  
  // Склоняем слово "год" правильно
  let yearText = "";
  if (experience % 10 === 1 && experience % 100 !== 11) {
    yearText = "год";
  } else if (experience % 10 >= 2 && experience % 10 <= 4 && (experience % 100 < 10 || experience % 100 >= 20)) {
    yearText = "года";
  } else {
    yearText = "лет";
  }
  
  const experienceText = `Стаж ${experience} ${yearText}`;
  
  // Добавляем квалификацию если есть
  if (qualification && qualification.trim()) {
    return `${experienceText}, ${qualification}`;
  }
  
  return experienceText;
}

export default function DoctorsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [selectedClinicId, setSelectedClinicId] = useState<string>("all");
  const [deleteDialog, setDeleteDialog] = useState<{ open: boolean; doctor: Doctor | null }>({
    open: false,
    doctor: null
  });

  const { data: clinics = [] } = useQuery<Clinic[]>({
    queryKey: ["/api/clinics"],
  });

  const { data: doctors = [], isLoading, refetch } = useQuery<Doctor[]>({
    queryKey: ["/api/doctors", selectedClinicId === "all" ? undefined : selectedClinicId],
    queryFn: async () => {
      const url = selectedClinicId === "all" ? "/api/doctors" : `/api/doctors?clinicId=${selectedClinicId}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch doctors');
      }
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    },
    staleTime: 30000, // Увеличиваем время кеширования до 30 секунд
    refetchOnWindowFocus: false, // Отключаем перезагрузку при фокусе
    refetchInterval: false // Отключаем автообновление - обновляем только через invalidateQueries
  });

  // Отключаем автоматическое обновление для более стабильной работы
  // useAutoRefresh(["/api/doctors", "/api/clinics"], 2000);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/doctors/${id}`);
    },
    onSuccess: () => {
      // Принудительно обновляем кеш врачей
      queryClient.invalidateQueries({ queryKey: ["/api/doctors"] });
      queryClient.refetchQueries({ queryKey: ["/api/doctors"] });
      toast({
        title: "Успешно",
        description: "Врач удален",
      });
      setDeleteDialog({ open: false, doctor: null });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось удалить врача",
        variant: "destructive",
      });
    },
  });

  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ id, isHidden }: { id: string; isHidden: boolean }) => {
      return await apiRequest("PUT", `/api/doctors/${id}/toggle-visibility`, { isHidden });
    },
    onSuccess: (updatedDoctor, variables) => {
      // Оптимистичное обновление - обновляем кеш напрямую вместо повторного запроса
      queryClient.setQueryData(["/api/doctors", selectedClinicId === "all" ? undefined : selectedClinicId], (oldData: Doctor[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(doctor => 
          doctor.id === variables.id 
            ? { ...doctor, isHidden: variables.isHidden }
            : doctor
        );
      });
      
      // Также обновляем кеш "all doctors" если это не он
      if (selectedClinicId !== "all") {
        queryClient.setQueryData(["/api/doctors", undefined], (oldData: Doctor[] | undefined) => {
          if (!oldData) return oldData;
          return oldData.map(doctor => 
            doctor.id === variables.id 
              ? { ...doctor, isHidden: variables.isHidden }
              : doctor
          );
        });
      }
      
      // Инвалидируем кэш супер-админ панели для синхронизации
      queryClient.invalidateQueries({ queryKey: ['/api/admin/all-doctors'] });
      
      // Инвалидируем все варианты кэша для врачей, включая разные clinicId
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey;
          return Array.isArray(key) && key[0] === '/api/doctors';
        }
      });
      
      // Показываем уведомление
      toast({
        title: "Успешно",
        description: variables.isHidden ? "Врач скрыт" : "Врач показан",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось изменить видимость врача",
        variant: "destructive",
      });
    },
  });

  const handleAddDoctor = () => {
    setEditingDoctor(null);
    setShowForm(true);
  };

  const handleEditDoctor = (doctor: Doctor) => {
    setEditingDoctor(doctor);
    setShowForm(true);
  };

  const handleDeleteDoctor = (doctor: Doctor) => {
    setDeleteDialog({ open: true, doctor });
  };

  const confirmDelete = () => {
    if (deleteDialog.doctor) {
      deleteMutation.mutate(deleteDialog.doctor.id);
      setDeleteDialog({ open: false, doctor: null });
    }
  };

  const handleToggleVisibility = (doctor: Doctor) => {
    toggleVisibilityMutation.mutate({
      id: doctor.id,
      isHidden: !doctor.isHidden,
    });
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingDoctor(null);
  };

  if (showForm) {
    return <DoctorForm doctor={editingDoctor} clinics={clinics} onSuccess={handleFormSuccess} onCancel={() => setShowForm(false)} />;
  }

  return (
    <div className="space-y-6">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Врачи</h1>
        <p className="text-gray-600 text-sm sm:text-base">Управление профилями врачей в ваших клиниках</p>
      </div>
      {/* Clinic Selector - показываем только если есть 2+ видимых клиники */}
      {(() => {
        const visibleClinics = clinics.filter(clinic => !clinic.isHidden);
        
        if (visibleClinics.length <= 1) {
          return null;
        }

        return (
          <div className="border-b border-gray-200 mb-6">
            <nav className="-mb-px flex space-x-8 overflow-x-auto">
              <button
                onClick={() => setSelectedClinicId("all")}
                className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                  selectedClinicId === "all"
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                } transition-colors duration-200`}
              >
                Все клиники
              </button>
              {visibleClinics.map((clinic) => (
                <button
                  key={clinic.id}
                  onClick={() => setSelectedClinicId(clinic.id)}
                  className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                    selectedClinicId === clinic.id
                      ? "border-primary text-primary"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  } transition-colors duration-200`}
                >
                  {clinic.name}
                </button>
              ))}
            </nav>
          </div>
        );
      })()}
      <div className="mb-6">
        <Button 
          onClick={handleAddDoctor}
          className="w-full sm:w-auto primary-bg hover:primary-hover text-white px-4 py-2 rounded-md font-medium transition-colors duration-200 flex items-center justify-center"
        >
          <i className="fas fa-plus mr-2"></i>
          Добавить врача
        </Button>
      </div>
      {isLoading ? (
        <div className="mobile-card-grid">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="mobile-card">
              <div className="flex flex-col sm:flex-row sm:space-x-4 space-y-4 sm:space-y-0">
                <div className="flex-shrink-0 self-center sm:self-start">
                  <Skeleton className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg mx-auto sm:mx-0" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between space-y-3 sm:space-y-0 w-full">
                    <div className="text-center sm:text-left flex-1 min-w-0 pr-4">
                      <Skeleton className="h-6 w-48 mb-2 mx-auto sm:mx-0" />
                      <Skeleton className="h-4 w-32 mb-1 mx-auto sm:mx-0" />
                      <Skeleton className="h-3 w-24 mb-1 mx-auto sm:mx-0" />
                      <Skeleton className="h-3 w-28 mx-auto sm:mx-0" />
                    </div>
                    <div className="flex justify-center sm:justify-end space-x-2 pt-2">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <Skeleton className="h-8 w-8 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : doctors.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <i className="fas fa-user-md text-4xl text-gray-400 mb-4"></i>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Нет врачей</h3>
          <p className="text-gray-600 mb-4">Добавьте врачей для ваших клиник</p>
          <Button onClick={handleAddDoctor} className="primary-bg hover:primary-hover text-white">
            Добавить врача
          </Button>
        </div>
      ) : (
        <div className="mobile-card-grid">
          {doctors.map((doctor) => {
            const clinic = clinics.find(c => c.id === doctor.clinicId);
            return (
              <div key={doctor.id} className={`mobile-card hover:shadow-md transition-shadow duration-200 ${doctor.isHidden ? 'opacity-75' : ''}`}>
                <div className="flex flex-col sm:flex-row sm:space-x-4 space-y-4 sm:space-y-0">
                  <div className="flex-shrink-0 self-center sm:self-start">
                    {doctor.photoUrl ? (
                      <img className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover mx-auto sm:mx-0" src={doctor.photoUrl} alt="Doctor photo" />
                    ) : (
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-gray-200 flex items-center justify-center mx-auto sm:mx-0">
                        <i className="fas fa-user-md text-xl sm:text-2xl text-gray-400"></i>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between space-y-3 sm:space-y-0 w-full">
                      <div className="text-center sm:text-left flex-1 min-w-0 pr-4">
                        <h3 className="text-base sm:text-lg font-semibold text-gray-900">
                          {doctor.lastName} {doctor.firstName} {doctor.middleName}
                        </h3>
                        <p className="primary-text sm:text-sm text-[12px] font-normal">{doctor.specialties?.join(', ')}</p>
                        <p className="text-xs sm:text-sm text-gray-600 mt-1">{calculateExperience(doctor.practiceStartYear || undefined, doctor.qualification)}</p>
                        <p className="text-xs sm:text-sm text-gray-500 mt-1">{clinic?.name}</p>
                        {doctor.isHidden && (
                          <span className="inline-flex items-center px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800 mt-2">
                            Скрыт
                          </span>
                        )}
                      </div>
                      <div className="flex justify-center sm:justify-end space-x-2 flex-shrink-0">
                        <button
                          onClick={() => handleEditDoctor(doctor)}
                          className="w-8 h-8 bg-[var(--primary-light)] primary-text rounded-full flex items-center justify-center hover:primary-bg hover:text-white transition-colors"
                          title="Редактировать"
                        >
                          <i className="fas fa-pencil-alt text-sm"></i>
                        </button>
                        <button
                          onClick={() => handleToggleVisibility(doctor)}
                          className={`w-8 h-8 ${
                            doctor.isHidden 
                              ? 'bg-yellow-100 text-yellow-600 hover:bg-yellow-500' 
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-500'
                          } rounded-full flex items-center justify-center hover:text-white transition-colors`}
                          title={doctor.isHidden ? "Показать" : "Скрыть"}
                        >
                          <i className={`fas ${doctor.isHidden ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                        </button>
                        <button
                          onClick={() => handleDeleteDoctor(doctor)}
                          className="w-8 h-8 bg-red-100 text-red-600 rounded-full flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors"
                          title="Удалить"
                        >
                          <i className="fas fa-trash text-sm"></i>
                        </button>
                      </div>
                    </div>
                    {doctor.consultationPrice && (
                      <div className="mt-3 flex items-center justify-center sm:justify-start text-sm text-gray-600">
                        <span className="font-medium">Консультация: </span>
                        <span className="ml-1">{formatPrice(doctor.consultationPrice)} <i className="fas fa-ruble-sign"></i></span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialog.open} onOpenChange={(open) => !open && setDeleteDialog({ open: false, doctor: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить врача</AlertDialogTitle>
            <AlertDialogDescription>
              Вы уверены, что хотите удалить врача <span className="font-semibold">{deleteDialog.doctor?.lastName} {deleteDialog.doctor?.firstName}</span>? 
              Это действие нельзя будет отменить.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
