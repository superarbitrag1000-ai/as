import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, User, Mail, Phone, MapPin } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface AssignUserDialogProps {
  clinic: any;
  isOpen: boolean;
  onClose: () => void;
}

export default function AssignUserDialog({ clinic, isOpen, onClose }: AssignUserDialogProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Поиск пользователей
  const { data: users = [], isLoading: isSearching } = useQuery({
    queryKey: ['/api/admin/users-search', searchTerm],
    queryFn: async () => {
      const response = await fetch(`/api/admin/users-search?search=${encodeURIComponent(searchTerm)}`);
      return await response.json();
    },
    enabled: isOpen && searchTerm.length > 0,
  });

  // Мутация для назначения пользователя
  const assignUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiRequest('POST', `/api/admin/clinics/${clinic.id}/assign-user`, { userId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
      toast({
        title: 'Пользователь назначен',
        description: 'Пользователь успешно назначен клинике',
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка назначения',
        description: error.message || 'Не удалось назначить пользователя',
        variant: 'destructive',
      });
    },
  });

  // Мутация для отвязки пользователя
  const unassignUserMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/admin/clinics/${clinic.id}/unassign-user`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
      toast({
        title: 'Пользователь отвязан',
        description: 'Пользователь отвязан от клиники',
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка отвязки',
        description: error.message || 'Не удалось отвязать пользователя',
        variant: 'destructive',
      });
    },
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Назначение пользователя клинике</DialogTitle>
          <p className="text-sm text-gray-600">
            Клиника: <span className="font-medium">{clinic.name}</span>
          </p>
        </DialogHeader>

        <div className="space-y-4">
          {/* Текущий назначенный пользователь */}
          {clinic.userId ? (
            <div className="border rounded-lg p-4 bg-blue-50">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Текущий назначенный пользователь:</p>
                  <p className="font-medium">Пользователь ID: {clinic.userId}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => unassignUserMutation.mutate()}
                  disabled={unassignUserMutation.isPending}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                >
                  Отвязать
                </Button>
              </div>
            </div>
          ) : (
            <div className="border rounded-lg p-4 bg-yellow-50">
              <p className="text-sm text-yellow-800">
                <span className="font-medium">Статус:</span> Неназначенная
              </p>
              <p className="text-sm text-yellow-700">Клиника не привязана к пользователю</p>
            </div>
          )}

          {/* Поиск пользователей */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Поиск пользователя для назначения
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Введите имя, email или телефон пользователя..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Результаты поиска */}
          {searchTerm.length > 0 && (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {isSearching ? (
                <div className="text-center py-4">
                  <div className="animate-pulse">Поиск пользователей...</div>
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-4 text-gray-500">
                  Пользователи не найдены
                </div>
              ) : (
                users.map((user: any) => (
                  <div
                    key={user.id}
                    className="border rounded-lg p-3 hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <User className="h-4 w-4 text-gray-400" />
                          <span className="font-medium">{user.fullName}</span>
                          <Badge variant="outline" className="text-xs">
                            {user.role || 'user'}
                          </Badge>
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <div className="flex items-center gap-2">
                            <Mail className="h-3 w-3" />
                            {user.email}
                          </div>
                          {user.phone && (
                            <div className="flex items-center gap-2">
                              <Phone className="h-3 w-3" />
                              {user.phone}
                            </div>
                          )}
                          {user.city && (
                            <div className="flex items-center gap-2">
                              <MapPin className="h-3 w-3" />
                              {user.city}
                            </div>
                          )}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => assignUserMutation.mutate(user.id)}
                        disabled={assignUserMutation.isPending || user.id === clinic.userId}
                        className="bg-blue-600 hover:bg-blue-700"
                      >
                        {user.id === clinic.userId ? 'Назначен' : 'Назначить'}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Закрыть
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}