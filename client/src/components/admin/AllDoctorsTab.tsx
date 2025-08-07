import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Search, Plus, Edit2, Eye, EyeOff, Calendar, MapPin, Briefcase, Check, ChevronsUpDown, Trash2 } from 'lucide-react';
import SuperAdminDoctorForm from '@/components/admin/SuperAdminDoctorForm';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { formatPrice } from '@shared/priceUtils';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

// Функция для вычисления стажа врача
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

export default function AllDoctorsTab() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClinic, setSelectedClinic] = useState<string>('all');
  const [open, setOpen] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingDoctorId, setEditingDoctorId] = useState<string | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: doctors = [], isLoading } = useQuery({
    queryKey: ['/api/admin/all-doctors'],
    queryFn: async () => {
      const response = await fetch('/api/admin/all-doctors', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      return await response.json();
    },
    staleTime: 0, // Данные всегда считаются устаревшими
    refetchOnWindowFocus: true, // Обновлять при фокусе на окне
    refetchInterval: 10000, // Обновлять каждые 10 секунд
  });

  const { data: clinics = [] } = useQuery({
    queryKey: ['/api/admin/clinics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/clinics', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      return await response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  // Мутация для переключения видимости
  const toggleVisibilityMutation = useMutation({
    mutationFn: async ({ doctorId, isHidden }: { doctorId: string, isHidden: boolean }) => {
      return await apiRequest('PATCH', `/api/admin/doctors/${doctorId}/toggle-visibility`, { isHidden: !isHidden });
    },
    onMutate: async ({ doctorId, isHidden }) => {
      // Оптимистичное обновление - показываем изменения сразу
      await queryClient.cancelQueries({ queryKey: ['/api/admin/all-doctors'] });
      const previousDoctors = queryClient.getQueryData(['/api/admin/all-doctors']);
      
      queryClient.setQueryData(['/api/admin/all-doctors'], (old: any) => {
        if (!old) return old;
        return old.map((doctor: any) => 
          doctor.id === doctorId 
            ? { ...doctor, isHidden: !isHidden }
            : doctor
        );
      });
      
      return { previousDoctors };
    },
    onError: (err, variables, context) => {
      // Откатываем изменения при ошибке
      if (context?.previousDoctors) {
        queryClient.setQueryData(['/api/admin/all-doctors'], context.previousDoctors);
      }
      toast({ title: 'Ошибка изменения видимости', variant: 'destructive' });
    },
    onSuccess: () => {
      // Инвалидируем все варианты кэша для врачей в обычном кабинете клиники
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey;
          return Array.isArray(key) && key[0] === '/api/doctors';
        }
      });
      toast({ title: 'Видимость врача изменена' });
    },
  });

  // Мутация для удаления врача
  const deleteDoctorMutation = useMutation({
    mutationFn: async (doctorId: string) => {
      return await apiRequest('DELETE', `/api/admin/doctors/${doctorId}`);
    },
    onSuccess: () => {
      // Инвалидируем кэш для обновления списка врачей
      queryClient.invalidateQueries({ queryKey: ['/api/admin/all-doctors'] });
      // Также инвалидируем обычный кэш врачей для синхронизации
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey;
          return Array.isArray(key) && key[0] === '/api/doctors';
        }
      });
      toast({ title: 'Врач успешно удален' });
    },
    onError: (error: any) => {
      toast({ 
        title: 'Ошибка удаления врача', 
        description: error.message || 'Произошла ошибка при удалении врача',
        variant: 'destructive' 
      });
    },
  });

  // Убеждаемся что doctors - это массив
  const doctorsArray = Array.isArray(doctors) ? doctors : [];
  
  const filteredDoctors = doctorsArray.filter((doctor: any) => {
    const fullName = `${doctor.first_name || ''} ${doctor.middle_name || ''} ${doctor.last_name || ''}`.trim();
    const specialtiesText = Array.isArray(doctor.specialties) ? doctor.specialties.join(' ') : (doctor.specialties || '');
    const matchesSearch = 
      fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      specialtiesText.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doctor.clinic_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesClinic = selectedClinic === 'all' || doctor.clinic_id === selectedClinic;
    
    return matchesSearch && matchesClinic;
  });

  const uniqueClinics = Array.from(
    new Set(doctorsArray.map((d: any) => d.clinic_id))
  ).map(clinicId => {
    const doctor = doctorsArray.find((d: any) => d.clinic_id === clinicId);
    return { id: clinicId, name: doctor?.clinic_name || 'Неизвестная клиника' };
  });

  const handleEdit = (doctor: any) => {
    setEditingDoctorId(doctor.id);
  };

  const handleCreate = () => {
    setShowCreateForm(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-40 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Показываем форму создания/редактирования врача
  if (showCreateForm || editingDoctorId) {
    return (
      <SuperAdminDoctorForm
        doctorId={editingDoctorId || undefined}
        onCancel={() => {
          setShowCreateForm(false);
          setEditingDoctorId(null);
        }}
        onSuccess={() => {
          setShowCreateForm(false);
          setEditingDoctorId(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Все врачи</h2>
          <p className="text-gray-600">Управление врачами из всех клиник</p>
        </div>
        <Button onClick={handleCreate} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="h-4 w-4 mr-2" />
          Добавить врача
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Поиск по имени, специальности или клинике..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="w-full sm:w-80">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className="w-full justify-between"
              >
                <div className="flex items-center">
                  <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  {selectedClinic === 'all'
                    ? "Все клиники"
                    : uniqueClinics.find((clinic) => clinic.id === selectedClinic)?.name || "Выберите клинику"}
                </div>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-0">
              <Command>
                <CommandInput placeholder="Поиск клиники..." />
                <CommandList>
                  <CommandEmpty>Клиника не найдена.</CommandEmpty>
                  <CommandGroup>
                    <CommandItem
                      value="all"
                      onSelect={() => {
                        setSelectedClinic('all');
                        setOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedClinic === 'all' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Все клиники
                    </CommandItem>
                    {uniqueClinics.map((clinic) => (
                      <CommandItem
                        key={clinic.id as string}
                        value={clinic.name as string}
                        onSelect={() => {
                          setSelectedClinic(clinic.id as string);
                          setOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedClinic === clinic.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {clinic.name as string}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredDoctors.length === 0 ? (
          <div className="col-span-full text-center py-12">
            <i className="fa-solid fa-user-md text-5xl text-gray-400 mx-auto mb-4 block"></i>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Врачи не найдены</h3>
            <p className="text-gray-500">Попробуйте изменить критерии поиска</p>
          </div>
        ) : (
          filteredDoctors.map((doctor: any) => (
            <Card key={doctor.id} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="space-y-4">
                  {/* Заголовок с фото и именем */}
                  <div className="flex items-start gap-4">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                      {doctor.photo_url ? (
                        <img
                          src={doctor.photo_url}
                          alt={`${doctor.first_name} ${doctor.last_name}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <i className="fa-solid fa-user-md text-2xl text-gray-400"></i>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 truncate">
                        {`${doctor.last_name || ''} ${doctor.first_name || ''} ${doctor.middle_name || ''}`.trim() || 'Имя не указано'}
                      </h3>
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <MapPin className="h-3 w-3" />
                        <span className="truncate">{doctor.clinic_name || 'Без клиники'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Специальности */}
                  <div>
                    <div className="flex flex-wrap gap-1">
                      {Array.isArray(doctor.specialties) && doctor.specialties.length > 0 ? (
                        doctor.specialties.slice(0, 3).map((specialty: string, index: number) => (
                          <Badge key={index} variant="outline" className="text-xs">
                            {specialty}
                          </Badge>
                        ))
                      ) : (
                        <Badge variant="outline" className="text-xs text-gray-500">
                          Специальность не указана
                        </Badge>
                      )}
                      {Array.isArray(doctor.specialties) && doctor.specialties.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{doctor.specialties.length - 3}
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Опыт и стоимость */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-3 w-3 text-gray-400" />
                      <span className="text-gray-600">
                        {doctor.experience || calculateExperience(doctor.practice_start_year, doctor.qualification)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Briefcase className="h-3 w-3 text-gray-400" />
                      <span className="text-gray-600">
                        Консультация: {doctor.consultation_price > 0 ? `${formatPrice(doctor.consultation_price)} ₽` : 'не указана'}
                      </span>
                    </div>
                  </div>

                  {/* Квалификация */}
                  {doctor.qualification && (
                    <div className="text-sm">
                      <span className="text-gray-500">Квалификация:</span>
                      <p className="text-gray-700 mt-1">{doctor.qualification}</p>
                    </div>
                  )}

                  {/* Ученая степень */}
                  {doctor.academic_degree && (
                    <div className="text-sm">
                      <span className="text-gray-500">Ученая степень:</span>
                      <p className="text-gray-700 mt-1">{doctor.academic_degree}</p>
                    </div>
                  )}

                  {/* Статус и действия */}
                  <div className="flex justify-between items-center pt-4 border-t">
                    <div className="flex items-center gap-2">
                      {doctor.isHidden ? (
                        <Badge variant="secondary" className="bg-red-100 text-red-800">
                          Скрыт
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="bg-green-100 text-green-800">
                          Активен
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(doctor)}
                      >
                        <Edit2 className="h-3 w-3" />
                      </Button>
                      <button
                        onClick={() => toggleVisibilityMutation.mutate({ doctorId: doctor.id, isHidden: doctor.isHidden })}
                        disabled={toggleVisibilityMutation.isPending}
                        className={`w-8 h-8 ${
                          doctor.isHidden 
                            ? 'bg-yellow-100 text-yellow-600 hover:bg-yellow-500' 
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-500'
                        } rounded-full flex items-center justify-center hover:text-white transition-colors`}
                        title={doctor.isHidden ? "Показать" : "Скрыть"}
                      >
                        <i className={`fas ${doctor.isHidden ? 'fa-eye-slash' : 'fa-eye'} text-sm`}></i>
                      </button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Удалить врача?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Вы действительно хотите удалить врача <strong>{`${doctor.last_name} ${doctor.first_name} ${doctor.middle_name || ''}`.trim()}</strong>?
                              <br /><br />
                              Это действие нельзя отменить. Будут удалены:
                              <ul className="list-disc list-inside mt-2 space-y-1">
                                <li>Информация о враче</li>
                                <li>Образование и опыт работы</li>
                                <li>Связанные записи на прием</li>
                                <li>Фотографии</li>
                              </ul>
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Отмена</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteDoctorMutation.mutate(doctor.id)}
                              disabled={deleteDoctorMutation.isPending}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              {deleteDoctorMutation.isPending ? 'Удаление...' : 'Удалить'}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <div className="text-sm text-gray-500 mt-4">
        Найдено врачей: {filteredDoctors.length} из {doctors.length}
      </div>
    </div>
  );
}