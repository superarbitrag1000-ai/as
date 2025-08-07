import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Appointment, Clinic, Doctor } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/api";
import { format } from "date-fns";

export default function AppointmentsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    date: "",
    clinicId: "all",
    doctorId: "all",
    status: "all"
  });

  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);
  const [editForm, setEditForm] = useState({
    appointmentDate: "",
    doctorId: "",
    notes: "",
    clientName: "",
    clientPhone: "",
    clientEmail: ""
  });
  const [isChangingClientEmail, setIsChangingClientEmail] = useState(false);
  const [newClientEmail, setNewClientEmail] = useState("");
  const [clientEmailVerificationCode, setClientEmailVerificationCode] = useState("");
  const [clientEmailCodeStep, setClientEmailCodeStep] = useState(false);

  // Notification settings state
  const [notificationSettings, setNotificationSettings] = useState({
    email: "admin@clinic.ru",
    telegramConnected: false,
    telegramUsername: "@clinic_admin"
  });
  const [editingEmail, setEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailVerificationCode, setEmailVerificationCode] = useState("");
  const [emailCodeStep, setEmailCodeStep] = useState(false);

  const { data: clinics = [] } = useQuery<Clinic[]>({
    queryKey: ["/api/clinics"],
    refetchInterval: 30000,
    staleTime: 0
  });

  const { data: doctors = [] } = useQuery<Doctor[]>({
    queryKey: ["/api/doctors"],
    refetchInterval: 30000,
    staleTime: 0
  });

  const { data: appointments = [], isLoading } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments"],
    refetchInterval: 30000,
    staleTime: 0
  });

  // Автоматическое обновление данных
  useAutoRefresh(["/api/clinics", "/api/doctors", "/api/appointments"], 30000);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return await apiRequest("PUT", `/api/appointments/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({
        title: "Успешно",
        description: "Статус записи обновлен",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось обновить статус",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/appointments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({
        title: "Успешно",
        description: "Запись удалена",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось удалить запись",
        variant: "destructive",
      });
    },
  });

  const updateAppointmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      return await apiRequest("PUT", `/api/appointments/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      setEditingAppointment(null);
      toast({
        title: "Успешно",
        description: "Запись обновлена",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось обновить запись",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const statusMap = {
      pending: { label: "Ожидает подтверждения", className: "bg-yellow-100 text-yellow-800" },
      confirmed: { label: "Подтверждена", className: "bg-green-100 text-green-800" },
      cancelled: { label: "Отменена", className: "bg-red-100 text-red-800" },
      completed: { label: "Завершена", className: "bg-blue-100 text-blue-800" },
    };
    return statusMap[status as keyof typeof statusMap] || { label: status, className: "bg-gray-100 text-gray-800" };
  };

  // Убеждаемся что appointments - это массив
  const appointmentsArray = Array.isArray(appointments) ? appointments : [];
  
  const filteredAppointments = appointmentsArray.filter(appointment => {
    if (filters.date && format(new Date(appointment.appointmentDate), 'yyyy-MM-dd') !== filters.date) return false;
    if (filters.clinicId !== "all" && appointment.clinicId !== filters.clinicId) return false;
    if (filters.doctorId !== "all" && appointment.doctorId !== filters.doctorId) return false;
    if (filters.status !== "all" && appointment.status !== filters.status) return false;
    return true;
  });

  const handleStatusChange = (appointmentId: string, newStatus: string) => {
    updateStatusMutation.mutate({ id: appointmentId, status: newStatus });
  };

  const handleDeleteAppointment = (id: string) => {
    if (confirm("Вы уверены, что хотите удалить эту запись?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleEditAppointment = (appointment: Appointment) => {
    setEditingAppointment(appointment);
    setEditForm({
      appointmentDate: format(new Date(appointment.appointmentDate), "yyyy-MM-dd'T'HH:mm"),
      doctorId: appointment.doctorId,
      notes: appointment.notes || "",
      clientName: appointment.clientName,
      clientPhone: appointment.clientPhone,
      clientEmail: appointment.clientEmail || ""
    });
  };

  const handleSaveEdit = () => {
    if (!editingAppointment) return;
    
    updateAppointmentMutation.mutate({
      id: editingAppointment.id,
      data: {
        appointmentDate: new Date(editForm.appointmentDate).toISOString(),
        doctorId: editForm.doctorId,
        notes: editForm.notes,
        clientName: editForm.clientName,
        clientPhone: editForm.clientPhone,
        clientEmail: editForm.clientEmail
      }
    });
  };

  // Notification handlers
  const handleEditEmail = () => {
    setNewEmail(notificationSettings.email);
    setEditingEmail(true);
  };

  const sendEmailCodeMutation = useMutation({
    mutationFn: async (email: string) => {
      return await apiRequest("POST", "/api/send-email-verification-code", { email });
    },
    onSuccess: () => {
      setEmailCodeStep(true);
      toast({
        title: "Код отправлен",
        description: "Проверьте email с кодом подтверждения",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось отправить код",
        variant: "destructive",
      });
    },
  });

  const verifyEmailCodeMutation = useMutation({
    mutationFn: async (data: { email: string; code: string }) => {
      return await apiRequest("POST", "/api/verify-email-change", data);
    },
    onSuccess: () => {
      setNotificationSettings(prev => ({ ...prev, email: newEmail }));
      setEditingEmail(false);
      setNewEmail("");
      setEmailVerificationCode("");
      setEmailCodeStep(false);
      toast({
        title: "Успешно",
        description: "Email для уведомлений изменен",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Неверный код подтверждения",
        variant: "destructive",
      });
    },
  });

  const handleSaveEmail = () => {
    if (!newEmail) {
      toast({
        title: "Ошибка",
        description: "Введите новый email адрес",
        variant: "destructive",
      });
      return;
    }
    sendEmailCodeMutation.mutate(newEmail);
  };

  const handleVerifyEmailCode = () => {
    if (!emailVerificationCode) {
      toast({
        title: "Ошибка",
        description: "Введите код подтверждения",
        variant: "destructive",
      });
      return;
    }
    verifyEmailCodeMutation.mutate({ email: newEmail, code: emailVerificationCode });
  };

  const sendClientEmailCodeMutation = useMutation({
    mutationFn: async (email: string) => {
      return await apiRequest("POST", "/api/send-email-verification-code", { email });
    },
    onSuccess: () => {
      setClientEmailCodeStep(true);
      toast({
        title: "Код отправлен",
        description: "Проверьте email клиента с кодом подтверждения",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось отправить код",
        variant: "destructive",
      });
    },
  });

  const verifyClientEmailCodeMutation = useMutation({
    mutationFn: async (data: { email: string; code: string }) => {
      return await apiRequest("POST", "/api/verify-email-change", data);
    },
    onSuccess: () => {
      setEditForm(prev => ({ ...prev, clientEmail: newClientEmail }));
      setIsChangingClientEmail(false);
      setNewClientEmail("");
      setClientEmailVerificationCode("");
      setClientEmailCodeStep(false);
      toast({
        title: "Успешно",
        description: "Email клиента изменен",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Неверный код подтверждения",
        variant: "destructive",
      });
    },
  });

  const handleClientEmailChange = () => {
    if (!newClientEmail) {
      toast({
        title: "Ошибка",
        description: "Введите новый email адрес",
        variant: "destructive",
      });
      return;
    }
    sendClientEmailCodeMutation.mutate(newClientEmail);
  };

  const handleVerifyClientEmailCode = () => {
    if (!clientEmailVerificationCode) {
      toast({
        title: "Ошибка",
        description: "Введите код подтверждения",
        variant: "destructive",
      });
      return;
    }
    verifyClientEmailCodeMutation.mutate({ email: newClientEmail, code: clientEmailVerificationCode });
  };

  const handleCancelClientEmailEdit = () => {
    setIsChangingClientEmail(false);
    setNewClientEmail("");
    setClientEmailVerificationCode("");
    setClientEmailCodeStep(false);
  };

  const handleCancelEmailEdit = () => {
    setEditingEmail(false);
    setNewEmail("");
    setEmailVerificationCode("");
    setEmailCodeStep(false);
  };

  const handleTelegramConnect = () => {
    // Simulate Telegram connection
    setNotificationSettings(prev => ({ ...prev, telegramConnected: true }));
    toast({
      title: "Telegram подключен",
      description: "Уведомления в Telegram успешно настроены",
    });
  };

  const handleTelegramDisconnect = () => {
    setNotificationSettings(prev => ({ ...prev, telegramConnected: false }));
    toast({
      title: "Telegram отключен",
      description: "Уведомления в Telegram отключены",
    });
  };

  return (
    <div className="space-y-6">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Клиенты / Записи</h1>
        <p className="text-gray-600 text-sm sm:text-base">Управление записями клиентов и их данными</p>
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
                onClick={() => setFilters(prev => ({ ...prev, clinicId: "all" }))}
                className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                  filters.clinicId === "all"
                    ? "border-primary text-primary"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                } transition-colors duration-200`}
              >
                Все клиники
              </button>
              {visibleClinics.map((clinic) => (
                <button
                  key={clinic.id}
                  onClick={() => setFilters(prev => ({ ...prev, clinicId: clinic.id }))}
                  className={`py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap ${
                    filters.clinicId === clinic.id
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

      {/* Filter Controls */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="date" className="block text-sm font-medium text-gray-700 mb-1">Дата</Label>
            <Input
              id="date"
              type="date"
              value={filters.date}
              onChange={(e) => setFilters(prev => ({ ...prev, date: e.target.value }))}
              className="text-sm"
            />
          </div>
          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-1">Врач</Label>
            <Select value={filters.doctorId} onValueChange={(value) => setFilters(prev => ({ ...prev, doctorId: value }))}>
              <SelectTrigger className="text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все врачи</SelectItem>
                {doctors.map(doctor => (
                  <SelectItem key={doctor.id} value={doctor.id}>
                    {doctor.lastName} {doctor.firstName[0]}.{doctor.middleName?.[0] || ''}.
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-1">Статус</Label>
            <Select value={filters.status} onValueChange={(value) => setFilters(prev => ({ ...prev, status: value }))}>
              <SelectTrigger className="text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все статусы</SelectItem>
                <SelectItem value="pending">Ожидает подтверждения</SelectItem>
                <SelectItem value="confirmed">Подтверждена</SelectItem>
                <SelectItem value="cancelled">Отменена</SelectItem>
                <SelectItem value="completed">Завершена</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-6">
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center space-x-4 p-4 border-b border-gray-100">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <div className="flex space-x-2">
                    <Skeleton className="h-8 w-8 rounded" />
                    <Skeleton className="h-8 w-8 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="p-8 text-center">
            <i className="fas fa-calendar text-4xl text-gray-400 mb-4"></i>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Нет записей</h3>
            <p className="text-gray-600">Записи пока отсутствуют или не соответствуют выбранным фильтрам</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Клиент</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Врач</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Дата и время</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Статус</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Действия</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAppointments.map((appointment) => {
                  const doctor = doctors.find(d => d.id === appointment.doctorId);
                  const clinic = clinics.find(c => c.id === appointment.clinicId);
                  const statusInfo = getStatusBadge(appointment.status || 'pending');
                  
                  return (
                    <tr key={appointment.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-10 w-10">
                            <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                              <i className="fas fa-user text-gray-500"></i>
                            </div>
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{appointment.clientName}</div>
                            <div className="text-sm text-gray-500">{appointment.clientPhone}</div>
                            {appointment.clientEmail && (
                              <div className="text-sm text-gray-500">{appointment.clientEmail}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {doctor ? `${doctor.lastName} ${doctor.firstName[0]}.${doctor.middleName?.[0] || ''}.` : 'Неизвестно'}
                        </div>
                        <div className="text-sm text-gray-500">{doctor?.specialties?.[0]}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {format(new Date(appointment.appointmentDate), 'dd.MM.yyyy')}
                        </div>
                        <div className="text-sm text-gray-500">
                          {format(new Date(appointment.appointmentDate), 'HH:mm')}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${statusInfo.className}`}>
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          {appointment.status === 'pending' && (
                            <button
                              onClick={() => handleStatusChange(appointment.id, 'confirmed')}
                              className="text-green-600 hover:text-green-900"
                              title="Подтвердить"
                            >
                              <i className="fas fa-check"></i>
                            </button>
                          )}
                          {appointment.status === 'confirmed' && (
                            <button
                              onClick={() => handleStatusChange(appointment.id, 'completed')}
                              className="text-blue-600 hover:text-blue-900"
                              title="Завершить"
                            >
                              <i className="fas fa-check-circle"></i>
                            </button>
                          )}
                          {(appointment.status === 'pending' || appointment.status === 'confirmed') && (
                            <>
                              <button
                                onClick={() => handleEditAppointment(appointment)}
                                className="text-gray-600 hover:text-gray-900"
                                title="Редактировать"
                              >
                                <i className="fas fa-edit"></i>
                              </button>
                              <button
                                onClick={() => handleStatusChange(appointment.id, 'cancelled')}
                                className="text-red-600 hover:text-red-900"
                                title="Отменить"
                              >
                                <i className="fas fa-times"></i>
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => handleDeleteAppointment(appointment.id)}
                            className="text-red-600 hover:text-red-900"
                            title="Удалить"
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Notification Settings Section */}
      <div className="bg-white rounded-lg shadow-sm p-6 mt-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Уведомления о записях</h3>
        
        {/* Email Notifications */}
        <div className="mb-6">
          {!editingEmail ? (
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-sm text-gray-700">Email для уведомлений: </span>
                <strong className="text-gray-900">{notificationSettings.email}</strong>
              </div>
              <Button variant="outline" size="sm" onClick={handleEditEmail}>
                Изменить
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <Label htmlFor="notification-email" className="text-sm font-medium text-gray-700">
                  Email для уведомлений
                </Label>
                <Input
                  id="notification-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="mt-1"
                  readOnly={emailCodeStep}
                />
              </div>
              
              {emailCodeStep && (
                <div>
                  <Label htmlFor="email-verification-code" className="text-sm font-medium text-gray-700">
                    Код подтверждения из email
                  </Label>
                  <Input
                    id="email-verification-code"
                    type="text"
                    value={emailVerificationCode}
                    onChange={(e) => setEmailVerificationCode(e.target.value)}
                    className="mt-1"
                    placeholder="Введите код из email"
                  />
                </div>
              )}
              
              <div className="flex space-x-2">
                {!emailCodeStep ? (
                  <>
                    <Button 
                      size="sm" 
                      onClick={handleSaveEmail} 
                      disabled={sendEmailCodeMutation.isPending}
                      className="primary-bg hover:primary-hover text-white"
                    >
                      {sendEmailCodeMutation.isPending ? "Отправка..." : "Получить код"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleCancelEmailEdit}>
                      Отмена
                    </Button>
                  </>
                ) : (
                  <>
                    <Button 
                      size="sm" 
                      onClick={handleVerifyEmailCode} 
                      disabled={verifyEmailCodeMutation.isPending}
                      className="primary-bg hover:primary-hover text-white"
                    >
                      {verifyEmailCodeMutation.isPending ? "Проверка..." : "Подтвердить"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleCancelEmailEdit}>
                      Отмена
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Telegram Notifications */}
        <div className="border-t pt-6">
          <div className="mb-4">
            <p className="text-sm text-gray-600 mb-4">
              Подключите уведомления в Telegram, получайте актуальную информацию, не отрываясь от работы с мессенджером
            </p>
            
            <div className="space-y-3">
              {!notificationSettings.telegramConnected ? (
                <Button 
                  className="flex items-center space-x-2 bg-blue-500 hover:bg-blue-600 text-white"
                  onClick={handleTelegramConnect}
                >
                  <i className="fab fa-telegram"></i>
                  <span>Войти в Telegram</span>
                </Button>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-green-600 flex items-center space-x-2">
                    <i className="fab fa-telegram"></i>
                    <span>Вы подписаны на уведомления</span>
                  </p>
                  <p className="text-sm text-gray-600">
                    Аккаунт Telegram: <strong>{notificationSettings.telegramUsername}</strong>
                  </p>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="text-red-600 border-red-200 hover:bg-red-50"
                    onClick={handleTelegramDisconnect}
                  >
                    Отключить уведомления
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Appointment Dialog */}
      <Dialog open={!!editingAppointment} onOpenChange={() => setEditingAppointment(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Редактировать запись</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Client Information */}
            <div className="space-y-3 border-b pb-4">
              <h4 className="text-sm font-medium text-gray-900">Данные клиента</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="edit-client-name">Имя клиента</Label>
                  <Input
                    id="edit-client-name"
                    value={editForm.clientName}
                    onChange={(e) => setEditForm(prev => ({ ...prev, clientName: e.target.value }))}
                    placeholder="ФИО клиента"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-client-phone">Телефон клиента</Label>
                  <Input
                    id="edit-client-phone"
                    value={editForm.clientPhone}
                    onChange={(e) => setEditForm(prev => ({ ...prev, clientPhone: e.target.value }))}
                    placeholder="Номер телефона"
                  />
                </div>
              </div>
              
              {/* Client Email with Verification */}
              <div>
                <Label htmlFor="edit-client-email" className="text-sm font-medium text-gray-700">
                  Email клиента
                </Label>
                {!isChangingClientEmail ? (
                  <div className="flex items-center space-x-2 mt-1">
                    <Input
                      id="edit-client-email"
                      value={editForm.clientEmail}
                      readOnly
                      className="bg-gray-50"
                      placeholder="Email не указан"
                    />
                    <Button 
                      type="button"
                      variant="outline" 
                      size="sm" 
                      onClick={() => {
                        setNewClientEmail(editForm.clientEmail);
                        setIsChangingClientEmail(true);
                      }}
                    >
                      Изменить
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2 mt-1">
                    <Input
                      type="email"
                      value={newClientEmail}
                      onChange={(e) => setNewClientEmail(e.target.value)}
                      placeholder="Новый email клиента"
                      readOnly={clientEmailCodeStep}
                    />
                    
                    {clientEmailCodeStep && (
                      <Input
                        type="text"
                        value={clientEmailVerificationCode}
                        onChange={(e) => setClientEmailVerificationCode(e.target.value)}
                        placeholder="Код подтверждения из email"
                      />
                    )}
                    
                    <div className="flex space-x-2">
                      {!clientEmailCodeStep ? (
                        <>
                          <Button 
                            type="button"
                            size="sm" 
                            onClick={handleClientEmailChange} 
                            disabled={sendClientEmailCodeMutation.isPending}
                            className="primary-bg hover:primary-hover text-white"
                          >
                            {sendClientEmailCodeMutation.isPending ? "Отправка..." : "Получить код"}
                          </Button>
                          <Button 
                            type="button"
                            size="sm" 
                            variant="outline" 
                            onClick={handleCancelClientEmailEdit}
                          >
                            Отмена
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button 
                            type="button"
                            size="sm" 
                            onClick={handleVerifyClientEmailCode} 
                            disabled={verifyClientEmailCodeMutation.isPending}
                            className="primary-bg hover:primary-hover text-white"
                          >
                            {verifyClientEmailCodeMutation.isPending ? "Проверка..." : "Подтвердить"}
                          </Button>
                          <Button 
                            type="button"
                            size="sm" 
                            variant="outline" 
                            onClick={handleCancelClientEmailEdit}
                          >
                            Отмена
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Appointment Details */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-gray-900">Детали записи</h4>
              <div>
                <Label htmlFor="edit-date">Дата и время</Label>
                <Input
                  id="edit-date"
                  type="datetime-local"
                  value={editForm.appointmentDate}
                  onChange={(e) => setEditForm(prev => ({ ...prev, appointmentDate: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="edit-doctor">Врач</Label>
                <Select value={editForm.doctorId} onValueChange={(value) => setEditForm(prev => ({ ...prev, doctorId: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {doctors.map(doctor => (
                      <SelectItem key={doctor.id} value={doctor.id}>
                        {doctor.lastName} {doctor.firstName} {doctor.middleName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="edit-notes">Примечания</Label>
                <Input
                  id="edit-notes"
                  value={editForm.notes}
                  onChange={(e) => setEditForm(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Примечания к записи"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2">
              <Button
                variant="outline"
                onClick={() => setEditingAppointment(null)}
              >
                Отмена
              </Button>
              <Button
                onClick={handleSaveEdit}
                disabled={updateAppointmentMutation.isPending}
                className="primary-bg hover:primary-hover text-white"
              >
                {updateAppointmentMutation.isPending ? "Сохранение..." : "Сохранить"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
