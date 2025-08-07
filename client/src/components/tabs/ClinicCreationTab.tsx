import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Loader2, Building2, Plus, UserPlus, Link as LinkIcon, Mail, Phone, MapPin, Calendar, Users } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  createdAt: string;
  hasClinic: boolean;
}

interface Clinic {
  id: string;
  name: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  isVisible: boolean;
  createdAt: string;
}

export default function ClinicCreationTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // State для создания клиники
  const [clinicForm, setClinicForm] = useState({
    name: '',
    description: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    isVisible: true
  });

  // State для привязки к пользователю
  const [assignForm, setAssignForm] = useState({
    clinicId: '',
    userId: ''
  });

  // State для создания нового пользователя
  const [userForm, setUserForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    tempPassword: '',
    assignToClinic: true
  });

  // State для диалогов
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);

  // Загрузка данных
  const { data: unassignedClinics = [], refetch: refetchClinics } = useQuery<Clinic[]>({
    queryKey: ['/api/admin/unassigned-clinics'],
  });

  const { data: usersForAssignment = [] } = useQuery<User[]>({
    queryKey: ['/api/admin/users-for-assignment'],
  });

  // Мутации
  const createClinicMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/admin/create-clinic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to create clinic');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Клиника создана', description: 'Клиника успешно создана' });
      refetchClinics();
      setClinicForm({
        name: '',
        description: '',
        address: '',
        phone: '',
        email: '',
        website: '',
        isVisible: true
      });
      setIsCreateDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка',
        description: error.message || 'Не удалось создать клинику',
        variant: 'destructive'
      });
    }
  });

  const assignClinicMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/admin/assign-clinic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to assign clinic');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Клиника привязана', description: 'Клиника успешно привязана к пользователю' });
      refetchClinics();
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users-for-assignment'] });
      setAssignForm({ clinicId: '', userId: '' });
      setIsAssignDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка',
        description: error.message || 'Не удалось привязать клинику',
        variant: 'destructive'
      });
    }
  });

  const createUserAndAssignMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/admin/create-user-and-assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to create user and assign clinic');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Пользователь создан', description: 'Пользователь создан и клиника привязана' });
      refetchClinics();
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users-for-assignment'] });
      setUserForm({
        fullName: '',
        email: '',
        phone: '',
        tempPassword: '',
        assignToClinic: true
      });
      setIsAssignDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка',
        description: error.message || 'Не удалось создать пользователя',
        variant: 'destructive'
      });
    }
  });

  const handleCreateClinic = () => {
    if (!clinicForm.name || !clinicForm.address) {
      toast({
        title: 'Ошибка',
        description: 'Заполните обязательные поля',
        variant: 'destructive'
      });
      return;
    }
    createClinicMutation.mutate(clinicForm);
  };

  const handleAssignClinic = () => {
    if (!assignForm.clinicId || !assignForm.userId) {
      toast({
        title: 'Ошибка',
        description: 'Выберите клинику и пользователя',
        variant: 'destructive'
      });
      return;
    }
    assignClinicMutation.mutate(assignForm);
  };

  const handleCreateUserAndAssign = () => {
    if (!userForm.fullName || !userForm.email || !userForm.tempPassword || !assignForm.clinicId) {
      toast({
        title: 'Ошибка',
        description: 'Заполните все обязательные поля',
        variant: 'destructive'
      });
      return;
    }
    createUserAndAssignMutation.mutate({
      ...userForm,
      clinicId: assignForm.clinicId
    });
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let result = '';
    for (let i = 0; i < 12; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  return (
    <div className="space-y-6">
      {/* Заголовок */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Создание клиник</h2>
          <p className="text-gray-600 mt-1">
            Создавайте клиники напрямую и привязывайте их к пользователям
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center space-x-2">
              <Plus className="h-4 w-4" />
              <span>Создать клинику</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Создание новой клиники</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Название клиники *</Label>
                  <Input
                    id="name"
                    value={clinicForm.name}
                    onChange={(e) => setClinicForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Введите название"
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Телефон</Label>
                  <Input
                    id="phone"
                    value={clinicForm.phone}
                    onChange={(e) => setClinicForm(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="+7 (999) 123-45-67"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="address">Адрес *</Label>
                <Input
                  id="address"
                  value={clinicForm.address}
                  onChange={(e) => setClinicForm(prev => ({ ...prev, address: e.target.value }))}
                  placeholder="Введите адрес клиники"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={clinicForm.email}
                    onChange={(e) => setClinicForm(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="clinic@example.com"
                  />
                </div>
                <div>
                  <Label htmlFor="website">Веб-сайт</Label>
                  <Input
                    id="website"
                    value={clinicForm.website}
                    onChange={(e) => setClinicForm(prev => ({ ...prev, website: e.target.value }))}
                    placeholder="https://clinic.com"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="description">Описание</Label>
                <Textarea
                  id="description"
                  value={clinicForm.description}
                  onChange={(e) => setClinicForm(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Описание клиники"
                  rows={3}
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Отмена
                </Button>
                <Button 
                  onClick={handleCreateClinic}
                  disabled={createClinicMutation.isPending}
                >
                  {createClinicMutation.isPending ? 'Создание...' : 'Создать клинику'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Непривязанные клиники */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Building2 className="h-5 w-5" />
            <span>Непривязанные клиники ({unassignedClinics.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {unassignedClinics.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Building2 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>Нет непривязанных клиник</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {unassignedClinics.map((clinic: Clinic) => (
                <Card key={clinic.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4">
                    <div className="space-y-2">
                      <div className="flex justify-between items-start">
                        <h3 className="font-semibold text-lg">{clinic.name}</h3>
                        <Badge variant={clinic.isVisible ? "default" : "secondary"}>
                          {clinic.isVisible ? 'Видимая' : 'Скрытая'}
                        </Badge>
                      </div>
                      <div className="space-y-1 text-sm text-gray-600">
                        <div className="flex items-center space-x-2">
                          <MapPin className="h-4 w-4" />
                          <span>{clinic.address}</span>
                        </div>
                        {clinic.phone && (
                          <div className="flex items-center space-x-2">
                            <Phone className="h-4 w-4" />
                            <span>{clinic.phone}</span>
                          </div>
                        )}
                        {clinic.email && (
                          <div className="flex items-center space-x-2">
                            <Mail className="h-4 w-4" />
                            <span>{clinic.email}</span>
                          </div>
                        )}
                        <div className="flex items-center space-x-2">
                          <Calendar className="h-4 w-4" />
                          <span>{new Date(clinic.createdAt).toLocaleDateString('ru-RU')}</span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        className="w-full mt-3"
                        onClick={() => {
                          setAssignForm(prev => ({ ...prev, clinicId: clinic.id }));
                          setIsAssignDialogOpen(true);
                        }}
                      >
                        <LinkIcon className="h-4 w-4 mr-2" />
                        Привязать к пользователю
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Диалог привязки */}
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Привязка клиники к пользователю</DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="existing">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="existing">Существующий пользователь</TabsTrigger>
              <TabsTrigger value="new">Создать нового</TabsTrigger>
            </TabsList>
            
            <TabsContent value="existing" className="space-y-4">
              <div>
                <Label>Выберите пользователя</Label>
                <Select
                  value={assignForm.userId}
                  onValueChange={(value) => setAssignForm(prev => ({ ...prev, userId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите пользователя" />
                  </SelectTrigger>
                  <SelectContent>
                    {usersForAssignment
                      .filter((user: User) => !user.hasClinic)
                      .map((user: User) => (
                        <SelectItem key={user.id} value={user.id}>
                          <div className="flex flex-col">
                            <span>{user.fullName}</span>
                            <span className="text-sm text-gray-500">{user.email}</span>
                          </div>
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
                  Отмена
                </Button>
                <Button 
                  onClick={handleAssignClinic}
                  disabled={assignClinicMutation.isPending}
                >
                  {assignClinicMutation.isPending ? 'Привязка...' : 'Привязать'}
                </Button>
              </div>
            </TabsContent>
            
            <TabsContent value="new" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="newUserFullName">ФИО *</Label>
                  <Input
                    id="newUserFullName"
                    value={userForm.fullName}
                    onChange={(e) => setUserForm(prev => ({ ...prev, fullName: e.target.value }))}
                    placeholder="Иванов Иван Иванович"
                  />
                </div>
                <div>
                  <Label htmlFor="newUserEmail">Email *</Label>
                  <Input
                    id="newUserEmail"
                    type="email"
                    value={userForm.email}
                    onChange={(e) => setUserForm(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="admin@clinic.com"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="newUserPhone">Телефон</Label>
                  <Input
                    id="newUserPhone"
                    value={userForm.phone}
                    onChange={(e) => setUserForm(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="+7 (999) 123-45-67"
                  />
                </div>
                <div>
                  <Label htmlFor="newUserPassword">Временный пароль *</Label>
                  <div className="flex space-x-2">
                    <Input
                      id="newUserPassword"
                      value={userForm.tempPassword}
                      onChange={(e) => setUserForm(prev => ({ ...prev, tempPassword: e.target.value }))}
                      placeholder="Временный пароль"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setUserForm(prev => ({ 
                        ...prev, 
                        tempPassword: generateRandomPassword() 
                      }))}
                    >
                      Сгенерировать
                    </Button>
                  </div>
                </div>
              </div>
              <div className="flex justify-end space-x-2">
                <Button variant="outline" onClick={() => setIsAssignDialogOpen(false)}>
                  Отмена
                </Button>
                <Button 
                  onClick={handleCreateUserAndAssign}
                  disabled={createUserAndAssignMutation.isPending}
                >
                  {createUserAndAssignMutation.isPending ? 'Создание...' : 'Создать и привязать'}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}