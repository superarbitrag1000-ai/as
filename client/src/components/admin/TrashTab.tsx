import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2, RotateCcw, AlertTriangle, Calendar, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
} from '@/components/ui/alert-dialog';

interface DeletedClinic {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  email: string;
  deletedAt: string;
  userId: string;
}

export function TrashTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Получаем удаленные клиники
  const { data: deletedClinics, isLoading } = useQuery<DeletedClinic[]>({
    queryKey: ['/api/admin/deleted-clinics'],
  });

  // Мутация для восстановления клиники
  const restoreMutation = useMutation({
    mutationFn: async (clinicId: string) => {
      await apiRequest('PUT', `/api/admin/clinics/${clinicId}/restore`);
    },
    onMutate: (clinicId) => {
      setRestoringId(clinicId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/deleted-clinics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/clinics'] });
      toast({
        title: "Клиника восстановлена",
        description: "Клиника успешно восстановлена из корзины",
      });
    },
    onError: (error) => {
      toast({
        title: "Ошибка восстановления",
        description: "Не удалось восстановить клинику из корзины",
        variant: "destructive",
      });
      console.error('Error restoring clinic:', error);
    },
    onSettled: () => {
      setRestoringId(null);
    },
  });

  // Мутация для окончательного удаления клиники
  const permanentDeleteMutation = useMutation({
    mutationFn: async (clinicId: string) => {
      await apiRequest('DELETE', `/api/admin/clinics/${clinicId}/permanent`);
    },
    onMutate: (clinicId) => {
      setDeletingId(clinicId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/deleted-clinics'] });
      toast({
        title: "Клиника удалена окончательно",
        description: "Клиника и все связанные данные были окончательно удалены",
      });
    },
    onError: (error) => {
      toast({
        title: "Ошибка удаления",
        description: "Не удалось окончательно удалить клинику",
        variant: "destructive",
      });
      console.error('Error permanently deleting clinic:', error);
    },
    onSettled: () => {
      setDeletingId(null);
    },
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Корзина</h2>
        </div>
        <Card>
          <CardContent className="p-8 text-center">
            <div className="animate-pulse">Загрузка удаленных клиник...</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Корзина</h2>
          <p className="text-gray-600 mt-1">
            Управление удаленными клиниками
          </p>
        </div>
        <Badge variant="outline" className="text-sm">
          {deletedClinics?.length || 0} удаленных клиник
        </Badge>
      </div>

      {!deletedClinics || deletedClinics.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Trash2 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Корзина пуста
            </h3>
            <p className="text-gray-600">
              Удаленные клиники будут отображаться здесь
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Клиники в корзине можно восстановить или удалить окончательно. 
              Окончательное удаление невозможно отменить.
            </AlertDescription>
          </Alert>

          <div className="grid gap-4">
            {deletedClinics.map((clinic) => (
              <Card key={clinic.id} className="border-red-200 bg-red-50/30">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <CardTitle className="text-lg">{clinic.name}</CardTitle>
                      <div className="flex items-center text-sm text-gray-600 space-x-4">
                        <div className="flex items-center space-x-1">
                          <MapPin className="h-4 w-4" />
                          <span>{clinic.city}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Calendar className="h-4 w-4" />
                          <span>Удалена: {formatDate(clinic.deletedAt)}</span>
                        </div>
                      </div>
                      <CardDescription>
                        {clinic.address} • {clinic.phone} • {clinic.email}
                      </CardDescription>
                    </div>
                    <div className="flex space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => restoreMutation.mutate(clinic.id)}
                        disabled={restoringId === clinic.id}
                        className="text-green-600 border-green-200 hover:bg-green-50"
                      >
                        <RotateCcw className="h-4 w-4 mr-1" />
                        {restoringId === clinic.id ? 'Восстановление...' : 'Восстановить'}
                      </Button>
                      
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={deletingId === clinic.id}
                            className="text-red-600 border-red-200 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            {deletingId === clinic.id ? 'Удаление...' : 'Удалить навсегда'}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Окончательное удаление клиники</AlertDialogTitle>
                            <AlertDialogDescription>
                              Вы действительно хотите окончательно удалить клинику "{clinic.name}"?
                              
                              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-md">
                                <p className="text-sm text-red-800 font-medium">
                                  ⚠️ Это действие необратимо!
                                </p>
                                <p className="text-sm text-red-700 mt-1">
                                  Будут удалены:
                                </p>
                                <ul className="text-sm text-red-700 mt-1 list-disc list-inside space-y-1">
                                  <li>Информация о клинике</li>
                                  <li>Все врачи клиники</li>
                                  <li>Все услуги и акции</li>
                                  <li>Все записи и отзывы</li>
                                  <li>Вся история данных</li>
                                </ul>
                              </div>
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Отмена</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => permanentDeleteMutation.mutate(clinic.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Удалить окончательно
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}