import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, MapPin, Search, Check, ChevronsUpDown } from 'lucide-react';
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
import { cn } from "@/lib/utils";

interface Appointment {
  id: string;
  patientName: string;
  patientPhone: string;
  serviceId: string;
  doctorId: string;
  appointmentDate: string;
  status: string;
  clinicId: string;
  clinicName: string;
  doctorName: string;
  serviceName: string;
  createdAt: string;
}

interface Clinic {
  id: string;
  name: string;
}

export default function AllAppointmentsTab() {
  const [selectedClinic, setSelectedClinic] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [clinicOpen, setClinicOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);

  // Получаем все записи
  const { data: appointments = [], isLoading: appointmentsLoading } = useQuery<Appointment[]>({
    queryKey: ['/api/admin/all-appointments'],
    queryFn: async () => {
      const response = await fetch('/api/admin/all-appointments', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch appointments');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });

  // Получаем список клиник
  const { data: clinics = [] } = useQuery<Clinic[]>({
    queryKey: ['/api/admin/clinics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/clinics', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch clinics');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });

  // Фильтруем записи
  const filteredAppointments = appointments.filter((appointment: Appointment) => {
    const clinicMatch = selectedClinic === 'all' || appointment.clinicId === selectedClinic;
    const statusMatch = selectedStatus === 'all' || appointment.status === selectedStatus;
    return clinicMatch && statusMatch;
  });

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'confirmed': return 'default';
      case 'pending': return 'secondary';
      case 'cancelled': return 'destructive';
      case 'completed': return 'outline';
      default: return 'secondary';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'confirmed': return 'Подтверждена';
      case 'pending': return 'Ожидает';
      case 'cancelled': return 'Отменена';
      case 'completed': return 'Завершена';
      default: return status;
    }
  };

  if (appointmentsLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Все записи</h1>
          <p className="text-gray-600">Управление записями из всех клиник</p>
        </div>
      </div>

      {/* Фильтры */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-full sm:w-80">
          <Popover open={clinicOpen} onOpenChange={setClinicOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={clinicOpen}
                className="w-full justify-between"
              >
                <div className="flex items-center">
                  <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  {selectedClinic === 'all'
                    ? "Все клиники"
                    : clinics.find((clinic) => clinic.id === selectedClinic)?.name || "Выберите клинику"}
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
                        setClinicOpen(false);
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
                    {clinics.map((clinic) => (
                      <CommandItem
                        key={clinic.id}
                        value={clinic.name}
                        onSelect={() => {
                          setSelectedClinic(clinic.id);
                          setClinicOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            selectedClinic === clinic.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {clinic.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        <div className="w-full sm:w-64">
          <Popover open={statusOpen} onOpenChange={setStatusOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={statusOpen}
                className="w-full justify-between"
              >
                <div className="flex items-center">
                  <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  {selectedStatus === 'all' ? "Все статусы" :
                   selectedStatus === 'pending' ? "Ожидает" :
                   selectedStatus === 'confirmed' ? "Подтверждена" :
                   selectedStatus === 'completed' ? "Завершена" :
                   selectedStatus === 'cancelled' ? "Отменена" : "Выберите статус"}
                </div>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-0">
              <Command>
                <CommandInput placeholder="Поиск статуса..." />
                <CommandList>
                  <CommandEmpty>Статус не найден.</CommandEmpty>
                  <CommandGroup>
                    <CommandItem
                      value="all"
                      onSelect={() => {
                        setSelectedStatus('all');
                        setStatusOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedStatus === 'all' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Все статусы
                    </CommandItem>
                    <CommandItem
                      value="pending"
                      onSelect={() => {
                        setSelectedStatus('pending');
                        setStatusOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedStatus === 'pending' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Ожидает
                    </CommandItem>
                    <CommandItem
                      value="confirmed"
                      onSelect={() => {
                        setSelectedStatus('confirmed');
                        setStatusOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedStatus === 'confirmed' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Подтверждена
                    </CommandItem>
                    <CommandItem
                      value="completed"
                      onSelect={() => {
                        setSelectedStatus('completed');
                        setStatusOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedStatus === 'completed' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Завершена
                    </CommandItem>
                    <CommandItem
                      value="cancelled"
                      onSelect={() => {
                        setSelectedStatus('cancelled');
                        setStatusOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedStatus === 'cancelled' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Отменена
                    </CommandItem>
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        <div className="text-sm text-gray-600 order-first sm:order-last">
          Найдено: {filteredAppointments.length} записей
        </div>
      </div>

      {/* Список записей */}
      <div className="space-y-4">
        {filteredAppointments.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <div className="text-center">
                <i className="fas fa-calendar-check text-4xl text-gray-300 mb-4"></i>
                <p className="text-gray-500">Записи не найдены</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredAppointments.map((appointment: Appointment) => (
            <Card key={appointment.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {appointment.patientName}
                      </h3>
                      <Badge variant={getStatusBadgeVariant(appointment.status)}>
                        {getStatusLabel(appointment.status)}
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                      <div>
                        <p><i className="fas fa-phone mr-2"></i>{appointment.patientPhone}</p>
                        <p><i className="fas fa-hospital mr-2"></i>{appointment.clinicName}</p>
                      </div>
                      <div>
                        <p><i className="fas fa-user-md mr-2"></i>{appointment.doctorName}</p>
                        <p><i className="fas fa-list mr-2"></i>{appointment.serviceName}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4 text-sm text-gray-500 mt-3">
                      <span>
                        <i className="fas fa-calendar mr-1"></i>
                        {new Date(appointment.appointmentDate).toLocaleDateString('ru-RU')}
                      </span>
                      <span>
                        <i className="fas fa-clock mr-1"></i>
                        {new Date(appointment.appointmentDate).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span>
                        <i className="fas fa-plus mr-1"></i>
                        {new Date(appointment.createdAt).toLocaleDateString('ru-RU')}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}