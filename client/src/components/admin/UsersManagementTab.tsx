import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, Users, Mail, Shield, Lock, LockOpen, RotateCcw, Send, History } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatPrice } from '@shared/priceUtils';

interface User {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  status: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  city?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
  clinics: Array<{
    id: string;
    name: string;
  }>;
}

interface NotificationHistory {
  id: string;
  subject: string;
  message: string;
  sentBy: string;
  sentAt: string;
  recipientsCount: number;
}

export default function UsersManagementTab() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [showMassNotification, setShowMassNotification] = useState(false);
  const [showNotificationHistory, setShowNotificationHistory] = useState(false);
  const [notificationSubject, setNotificationSubject] = useState('');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [sendToAll, setSendToAll] = useState(false);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Запрос пользователей с принудительным обновлением
  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ['/api/admin/all-users', searchTerm, statusFilter, roleFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      if (statusFilter) params.append('status', statusFilter);
      if (roleFilter) params.append('role', roleFilter);
      
      const response = await fetch(`/api/admin/all-users?${params.toString()}`, {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch users');
      return response.json();
    },
    staleTime: 0, // Данные всегда считаются устаревшими
    refetchOnWindowFocus: true, // Обновлять при фокусе на окне
    refetchInterval: 10000, // Обновлять каждые 10 секунд
  });

  // Запрос истории уведомлений
  const { data: notificationsHistory = [] } = useQuery<NotificationHistory[]>({
    queryKey: ['/api/admin/notifications-history'],
    enabled: showNotificationHistory,
  });

  // Мутация обновления статуса
  const statusMutation = useMutation({
    mutationFn: async ({ userId, status }: { userId: string; status: string }) => {
      const response = await fetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error('Ошибка обновления статуса');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Успешно', description: 'Статус пользователя обновлен' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/all-users'] });
    },
    onError: () => {
      toast({ title: 'Ошибка', description: 'Не удалось обновить статус', variant: 'destructive' });
    },
  });

  // Мутация сброса пароля
  const resetPasswordMutation = useMutation({
    mutationFn: async ({ userId, method }: { userId: string; method: string }) => {
      const response = await fetch(`/api/admin/users/${userId}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method }),
      });
      if (!response.ok) throw new Error('Ошибка сброса пароля');
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Успешно', description: data.message });
    },
    onError: (error: any) => {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    },
  });

  // Мутация массовых уведомлений
  const massNotificationMutation = useMutation({
    mutationFn: async (data: { subject: string; message: string; userIds?: string[]; sendToAll?: boolean }) => {
      const response = await fetch('/api/admin/send-mass-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Ошибка отправки уведомления');
      return response.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Успешно', description: data.message });
      setShowMassNotification(false);
      setNotificationSubject('');
      setNotificationMessage('');
      setSelectedUsers([]);
      setSendToAll(false);
    },
    onError: (error: any) => {
      toast({ title: 'Ошибка', description: error.message, variant: 'destructive' });
    },
  });

  // Фильтрованные пользователи
  const filteredUsers = users.filter(user => {
    const matchesSearch = !searchTerm || 
      user.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.phone && user.phone.includes(searchTerm));
    const matchesStatus = !statusFilter || user.status === statusFilter;
    const matchesRole = !roleFilter || user.role === roleFilter;
    return matchesSearch && matchesStatus && matchesRole;
  });

  // Обработчики
  const handleStatusChange = (userId: string, newStatus: string) => {
    statusMutation.mutate({ userId, status: newStatus });
  };

  const handleResetPassword = (userId: string, method: string) => {
    resetPasswordMutation.mutate({ userId, method });
  };

  const handleUserSelection = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUsers(prev => [...prev, userId]);
    } else {
      setSelectedUsers(prev => prev.filter(id => id !== userId));
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedUsers(filteredUsers.map(user => user.id));
    } else {
      setSelectedUsers([]);
    }
  };

  const handleSendMassNotification = () => {
    if (!notificationSubject || !notificationMessage) {
      toast({ title: 'Ошибка', description: 'Заполните тему и сообщение', variant: 'destructive' });
      return;
    }

    if (!sendToAll && selectedUsers.length === 0) {
      toast({ title: 'Ошибка', description: 'Выберите получателей', variant: 'destructive' });
      return;
    }

    massNotificationMutation.mutate({
      subject: notificationSubject,
      message: notificationMessage,
      userIds: sendToAll ? undefined : selectedUsers,
      sendToAll,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge variant="default" className="bg-green-100 text-green-800">Активен</Badge>;
      case 'blocked':
        return <Badge variant="destructive">Заблокирован</Badge>;
      case 'pending':
        return <Badge variant="secondary">Ожидает</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700">Админ</Badge>;
      case 'superadmin':
        return <Badge variant="outline" className="bg-purple-50 text-purple-700">Супер Админ</Badge>;
      default:
        return <Badge variant="outline">{role}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-2 text-gray-600">Загрузка пользователей...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Заголовок и статистика */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Users className="h-6 w-6 text-blue-600" />
          <h2 className="text-xl sm:text-2xl font-bold">Управление пользователями</h2>
          <Badge variant="outline" className="ml-2">
            {filteredUsers.length} из {users.length}
          </Badge>
        </div>
        
        <div className="flex gap-2 flex-wrap">
          <Dialog open={showNotificationHistory} onOpenChange={setShowNotificationHistory}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="whitespace-nowrap">
                <History className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">История уведомлений</span>
                <span className="sm:hidden">История</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl">
              <DialogHeader>
                <DialogTitle>История уведомлений</DialogTitle>
              </DialogHeader>
              <div className="max-h-96 overflow-y-auto">
                {notificationsHistory.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">История пуста</p>
                ) : (
                  <div className="space-y-4">
                    {notificationsHistory.map((notification) => (
                      <Card key={notification.id}>
                        <CardContent className="pt-4">
                          <div className="flex justify-between items-start mb-2">
                            <h4 className="font-semibold">{notification.subject}</h4>
                            <div className="text-sm text-gray-500">
                              {new Date(notification.sentAt).toLocaleString('ru-RU')}
                            </div>
                          </div>
                          <p className="text-gray-600 mb-2">{notification.message}</p>
                          <div className="flex justify-between text-sm text-gray-500">
                            <span>Отправитель: {notification.sentBy}</span>
                            <span>Получателей: {notification.recipientsCount}</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={showMassNotification} onOpenChange={setShowMassNotification}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="whitespace-nowrap">
                <Send className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Массовые уведомления</span>
                <span className="sm:hidden">Уведомления</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Отправка массового уведомления</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="subject">Тема</Label>
                  <Input
                    id="subject"
                    value={notificationSubject}
                    onChange={(e) => setNotificationSubject(e.target.value)}
                    placeholder="Введите тему уведомления"
                  />
                </div>
                <div>
                  <Label htmlFor="message">Сообщение</Label>
                  <Textarea
                    id="message"
                    value={notificationMessage}
                    onChange={(e) => setNotificationMessage(e.target.value)}
                    placeholder="Введите текст уведомления"
                    rows={6}
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="sendToAll"
                    checked={sendToAll}
                    onCheckedChange={(checked) => setSendToAll(checked as boolean)}
                  />
                  <Label htmlFor="sendToAll">Отправить всем активным пользователям</Label>
                </div>
                {!sendToAll && (
                  <div className="text-sm text-gray-600">
                    Выбрано получателей: {selectedUsers.length}
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowMassNotification(false)}>
                    Отмена
                  </Button>
                  <Button 
                    onClick={handleSendMassNotification}
                    disabled={massNotificationMutation.isPending}
                  >
                    {massNotificationMutation.isPending ? 'Отправка...' : 'Отправить'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Фильтры и поиск */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Фильтры и поиск</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Поиск по имени, email, телефону..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter || "all"} onValueChange={(value) => setStatusFilter(value === "all" ? "" : value)}>
              <SelectTrigger>
                <SelectValue placeholder="Все статусы" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все статусы</SelectItem>
                <SelectItem value="active">Активные</SelectItem>
                <SelectItem value="blocked">Заблокированные</SelectItem>
                <SelectItem value="pending">Ожидающие</SelectItem>
              </SelectContent>
            </Select>
            <Select value={roleFilter || "all"} onValueChange={(value) => setRoleFilter(value === "all" ? "" : value)}>
              <SelectTrigger>
                <SelectValue placeholder="Все роли" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все роли</SelectItem>
                <SelectItem value="admin">Администраторы</SelectItem>
                <SelectItem value="superadmin">Супер админы</SelectItem>
              </SelectContent>
            </Select>
            {selectedUsers.length > 0 && (
              <Button 
                variant="outline" 
                onClick={() => setShowMassNotification(true)}
                className="bg-blue-50 hover:bg-blue-100 whitespace-nowrap"
              >
                <Mail className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Уведомить ({selectedUsers.length})</span>
                <span className="sm:hidden">({selectedUsers.length})</span>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Список пользователей */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Список пользователей</CardTitle>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="selectAll"
                checked={selectedUsers.length === filteredUsers.length && filteredUsers.length > 0}
                onCheckedChange={handleSelectAll}
              />
              <Label htmlFor="selectAll">Выбрать всех</Label>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredUsers.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">Пользователи не найдены</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredUsers.map((user) => (
                <Card key={user.id} className="border-l-4 border-l-blue-500">
                  <CardContent className="pt-4">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        <Checkbox
                          checked={selectedUsers.includes(user.id)}
                          onCheckedChange={(checked) => handleUserSelection(user.id, checked as boolean)}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
                            <h3 className="font-semibold text-lg truncate">{user.fullName}</h3>
                            <div className="flex gap-2 flex-wrap">
                              {getStatusBadge(user.status)}
                              {getRoleBadge(user.role)}
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
                            <div className="space-y-1">
                              <p className="break-all"><strong>Email:</strong> {user.email}</p>
                              {user.phone && <p><strong>Телефон:</strong> {user.phone}</p>}
                              {user.city && <p><strong>Город:</strong> {user.city}</p>}
                            </div>
                            <div className="space-y-1">
                              <p><strong>Регистрация:</strong> {new Date(user.createdAt).toLocaleDateString('ru-RU')}</p>
                              {user.lastLoginAt && (
                                <p><strong>Последний вход:</strong> {new Date(user.lastLoginAt).toLocaleDateString('ru-RU')}</p>
                              )}
                              <div className="flex gap-2 mt-1 flex-wrap">
                                {user.isEmailVerified && <Badge variant="outline" className="text-xs bg-green-50 text-green-700">Email ✓</Badge>}
                                {user.isPhoneVerified && <Badge variant="outline" className="text-xs bg-green-50 text-green-700">Телефон ✓</Badge>}
                              </div>
                            </div>
                          </div>

                          {user.clinics.length > 0 && (
                            <div className="mt-3">
                              <p className="text-sm font-medium mb-1">Привязанные клиники:</p>
                              <div className="flex flex-wrap gap-1">
                                {user.clinics.map((clinic) => (
                                  <Badge key={clinic.id} variant="outline" className="text-xs">
                                    {clinic.name}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 lg:ml-4">
                        {/* Управление статусом */}
                        <div className="flex gap-1 flex-wrap">
                          {user.status === 'active' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusChange(user.id, 'blocked')}
                              className="text-red-600 hover:bg-red-50 whitespace-nowrap"
                            >
                              <Lock className="h-3 w-3 mr-1" />
                              <span className="hidden sm:inline">Заблокировать</span>
                              <span className="sm:hidden">Блок</span>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusChange(user.id, 'active')}
                              className="text-green-600 hover:bg-green-50 whitespace-nowrap"
                            >
                              <LockOpen className="h-3 w-3 mr-1" />
                              <span className="hidden sm:inline">Разблокировать</span>
                              <span className="sm:hidden">Разблок</span>
                            </Button>
                          )}
                        </div>

                        {/* Сброс пароля */}
                        <div className="flex gap-1 flex-wrap">
                          {user.email && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleResetPassword(user.id, 'email')}
                              disabled={resetPasswordMutation.isPending}
                              className="whitespace-nowrap"
                            >
                              <RotateCcw className="h-3 w-3 mr-1" />
                              Email
                            </Button>
                          )}
                          {user.phone && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleResetPassword(user.id, 'sms')}
                              disabled={resetPasswordMutation.isPending}
                              className="whitespace-nowrap"
                            >
                              <RotateCcw className="h-3 w-3 mr-1" />
                              SMS
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}