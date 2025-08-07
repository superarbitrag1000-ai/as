import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

export default function RegistrationRequestsTab() {
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [rejectionReason, setRejectionReason] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['/api/admin/registration-requests', selectedStatus],
    queryFn: async () => {
      const url = selectedStatus === 'all' 
        ? '/api/admin/registration-requests'
        : `/api/admin/registration-requests?status=${selectedStatus}`;
      const response = await apiRequest('GET', url);
      return await response.json();
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return await apiRequest('POST', `/api/admin/registration-requests/${requestId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/registration-requests'] });
      toast({
        title: "Заявка одобрена",
        description: "Клиника успешно зарегистрирована",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ requestId, reason }: { requestId: string; reason: string }) => {
      return await apiRequest('POST', `/api/admin/registration-requests/${requestId}/reject`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/registration-requests'] });
      setRejectionReason('');
      toast({
        title: "Заявка отклонена",
        description: "Причина отклонения отправлена заявителю",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (requestId: string) => {
      return await apiRequest('DELETE', `/api/admin/registration-requests/${requestId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/registration-requests'] });
      toast({
        title: "Заявка удалена",
        description: "Заявка на регистрацию успешно удалена",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-orange-100 text-orange-800">Ожидает</Badge>;
      case 'approved':
        return <Badge variant="secondary" className="bg-green-100 text-green-800">Одобрено</Badge>;
      case 'rejected':
        return <Badge variant="secondary" className="bg-red-100 text-red-800">Отклонено</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-48 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Заявки на регистрацию</h1>
          <p className="text-gray-600">Управление заявками клиник на регистрацию в системе</p>
        </div>

        {/* Filter buttons */}
        <div className="flex gap-2">
          {[
            { key: 'all', label: 'Все' },
            { key: 'pending', label: 'Ожидают' },
            { key: 'approved', label: 'Одобрены' },
            { key: 'rejected', label: 'Отклонены' }
          ].map((filter) => (
            <Button
              key={filter.key}
              variant={selectedStatus === filter.key ? "default" : "outline"}
              size="sm"
              onClick={() => setSelectedStatus(filter.key)}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Requests list */}
      <div className="space-y-4">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <i className="fas fa-clipboard-list text-4xl text-gray-400 mb-4"></i>
              <p className="text-gray-500">Нет заявок для отображения</p>
            </CardContent>
          </Card>
        ) : (
          requests.map((request: any) => (
            <Card key={request.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{request.clinicName}</CardTitle>
                  {getStatusBadge(request.status)}
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm font-medium text-gray-500">Представитель</label>
                      <p className="text-gray-900">{request.representativeName}</p>
                      {request.position && (
                        <p className="text-sm text-gray-600">{request.position}</p>
                      )}
                    </div>
                    
                    <div>
                      <label className="text-sm font-medium text-gray-500">Контакты</label>
                      <div className="flex items-center gap-2">
                        <p className="text-gray-900">{request.phone}</p>
                        {request.isPhoneVerified ? (
                          <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs">
                            <i className="fas fa-check mr-1"></i>Подтвержден
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 text-xs">
                            <i className="fas fa-clock mr-1"></i>Не подтвержден
                          </Badge>
                        )}
                      </div>
                      <p className="text-gray-900">{request.email}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-sm font-medium text-gray-500">Адрес клиники</label>
                      <p className="text-gray-900">{request.clinicAddress || 'Не указан'}</p>
                      <p className="text-sm text-gray-600">{request.city}</p>
                    </div>
                    
                    <div>
                      <label className="text-sm font-medium text-gray-500">Дата подачи</label>
                      <p className="text-gray-900">
                        {new Date(request.createdAt).toLocaleDateString('ru-RU')}
                      </p>
                    </div>
                  </div>
                </div>

                {request.status === 'rejected' && request.rejectionReason && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
                    <label className="text-sm font-medium text-red-800">Причина отклонения</label>
                    <p className="text-red-700 mt-1">{request.rejectionReason}</p>
                  </div>
                )}

                {/* Кнопки действий - адаптивный макет */}
                <div className="mt-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div className="flex flex-col sm:flex-row gap-3">
                    {request.status === 'pending' && (
                      <>
                        <Button
                          onClick={() => approveMutation.mutate(request.id)}
                          disabled={approveMutation.isPending}
                          className="bg-green-600 hover:bg-green-700 w-full sm:w-auto"
                        >
                          <i className="fas fa-check mr-2"></i>
                          Одобрить
                        </Button>

                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" className="w-full sm:w-auto">
                              <i className="fas fa-times mr-2"></i>
                              Отклонить
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Отклонить заявку</AlertDialogTitle>
                              <AlertDialogDescription>
                                Укажите причину отклонения заявки от клиники "{request.clinicName}". 
                                Эта информация будет отправлена заявителю.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <Textarea
                              placeholder="Введите причину отклонения..."
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              className="min-h-24"
                            />
                            <AlertDialogFooter>
                              <AlertDialogCancel onClick={() => setRejectionReason('')}>
                                Отмена
                              </AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => rejectMutation.mutate({ 
                                  requestId: request.id, 
                                  reason: rejectionReason 
                                })}
                                disabled={!rejectionReason.trim() || rejectMutation.isPending}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Отклонить заявку
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </>
                    )}
                  </div>

                  {/* Кнопка удаления */}
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        variant="outline" 
                        className="border-red-300 text-red-600 hover:bg-red-50 w-full sm:w-auto"
                      >
                        <i className="fas fa-trash mr-2"></i>
                        Удалить
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Удалить заявку</AlertDialogTitle>
                        <AlertDialogDescription>
                          Вы уверены, что хотите удалить заявку от клиники "{request.clinicName}"? 
                          Это действие нельзя отменить.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Отмена</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => deleteMutation.mutate(request.id)}
                          disabled={deleteMutation.isPending}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Удалить заявку
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}