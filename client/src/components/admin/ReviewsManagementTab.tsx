import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

export default function ReviewsManagementTab() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [adminComment, setAdminComment] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ['/api/admin/reviews', selectedStatus],
    queryFn: async () => {
      const url = selectedStatus === 'all' 
        ? '/api/admin/reviews'
        : `/api/admin/reviews?status=${selectedStatus}`;
      const response = await apiRequest(url);
      return await response.json();
    },
  });

  const moderateReviewMutation = useMutation({
    mutationFn: async ({ reviewId, status, comment }: { reviewId: string; status: string; comment?: string }) => {
      return await apiRequest(`/api/admin/reviews/${reviewId}/moderate`, 'PATCH', { status, adminComment: comment });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/reviews'] });
      setAdminComment('');
      toast({
        title: "Отзыв обработан",
        description: "Статус отзыва обновлен",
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

  const deleteReviewMutation = useMutation({
    mutationFn: async (reviewId: string) => {
      return await apiRequest(`/api/admin/reviews/${reviewId}`, 'DELETE');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/reviews'] });
      toast({
        title: "Отзыв удален",
        description: "Отзыв удален из системы",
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
        return <Badge variant="secondary" className="bg-orange-100 text-orange-800">На модерации</Badge>;
      case 'approved':
        return <Badge variant="secondary" className="bg-green-100 text-green-800">Одобрен</Badge>;
      case 'rejected':
        return <Badge variant="secondary" className="bg-red-100 text-red-800">Отклонен</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getRatingStars = (rating: number) => {
    return [...Array(5)].map((_, i) => (
      <i
        key={i}
        className={`fas fa-star text-sm ${
          i < rating ? 'text-yellow-400' : 'text-gray-300'
        }`}
      ></i>
    ));
  };

  const filteredReviews = reviews.filter((review: any) =>
    review.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    review.clinicName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    review.text.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Модерация отзывов</h1>
        <p className="text-gray-600">Управление отзывами пациентов о клиниках</p>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="flex-1">
          <Input
            placeholder="Поиск по клиенту, клинике или тексту отзыва..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-md"
          />
        </div>
        
        <div className="flex gap-2">
          {[
            { key: 'all', label: 'Все' },
            { key: 'pending', label: 'На модерации' },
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

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Всего отзывов</p>
                <p className="text-2xl font-bold">{reviews.length}</p>
              </div>
              <i className="fas fa-star text-yellow-600 text-2xl"></i>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">На модерации</p>
                <p className="text-2xl font-bold text-orange-600">
                  {reviews.filter((r: any) => r.status === 'pending').length}
                </p>
              </div>
              <i className="fas fa-clock text-orange-600 text-2xl"></i>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Одобрены</p>
                <p className="text-2xl font-bold text-green-600">
                  {reviews.filter((r: any) => r.status === 'approved').length}
                </p>
              </div>
              <i className="fas fa-check text-green-600 text-2xl"></i>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Отклонены</p>
                <p className="text-2xl font-bold text-red-600">
                  {reviews.filter((r: any) => r.status === 'rejected').length}
                </p>
              </div>
              <i className="fas fa-times text-red-600 text-2xl"></i>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {filteredReviews.length === 0 ? (
          <Card>
            <CardContent className="text-center py-8">
              <i className="fas fa-star text-4xl text-gray-400 mb-4"></i>
              <p className="text-gray-500">
                {searchTerm ? 'Отзывы не найдены по вашему запросу' : 'Нет отзывов для отображения'}
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredReviews.map((review: any) => (
            <Card key={review.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CardTitle className="text-lg">{review.clientName}</CardTitle>
                    <div className="flex items-center gap-2">
                      {getRatingStars(review.rating)}
                      <span className="text-sm text-gray-600">({review.rating}/5)</span>
                    </div>
                  </div>
                  {getStatusBadge(review.status)}
                </div>
                <p className="text-sm text-gray-600">
                  Клиника: <span className="font-medium">{review.clinicName}</span> • 
                  {new Date(review.createdAt).toLocaleDateString('ru-RU')}
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Текст отзыва</label>
                    <p className="text-gray-900 mt-1">{review.text}</p>
                  </div>

                  {review.clinicResponse && (
                    <div className="p-3 rounded-md border-l-4" style={{ backgroundColor: 'hsl(var(--primary) / 0.1)', borderColor: 'hsl(var(--primary))' }}>
                      <label className="text-sm font-medium" style={{ color: 'hsl(var(--primary))' }}>Ответ клиники</label>
                      <p className="mt-1" style={{ color: 'hsl(var(--primary))' }}>{review.clinicResponse}</p>
                    </div>
                  )}

                  {review.adminComment && (
                    <div className="bg-gray-50 p-3 rounded-md">
                      <label className="text-sm font-medium text-gray-800">Комментарий администратора</label>
                      <p className="text-gray-700 mt-1">{review.adminComment}</p>
                    </div>
                  )}

                  {review.status === 'pending' && (
                    <div className="flex gap-3 pt-4 border-t">
                      <Button
                        onClick={() => moderateReviewMutation.mutate({
                          reviewId: review.id,
                          status: 'approved'
                        })}
                        disabled={moderateReviewMutation.isPending}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <i className="fas fa-check mr-2"></i>
                        Одобрить
                      </Button>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="destructive">
                            <i className="fas fa-times mr-2"></i>
                            Отклонить
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Отклонить отзыв</AlertDialogTitle>
                            <AlertDialogDescription>
                              Укажите причину отклонения отзыва (необязательно).
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <Textarea
                            placeholder="Комментарий администратора (необязательно)..."
                            value={adminComment}
                            onChange={(e) => setAdminComment(e.target.value)}
                            className="min-h-24"
                          />
                          <AlertDialogFooter>
                            <AlertDialogCancel onClick={() => setAdminComment('')}>
                              Отмена
                            </AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => moderateReviewMutation.mutate({
                                reviewId: review.id,
                                status: 'rejected',
                                comment: adminComment
                              })}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Отклонить отзыв
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline">
                            <i className="fas fa-trash mr-2"></i>
                            Удалить
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Удалить отзыв</AlertDialogTitle>
                            <AlertDialogDescription>
                              Вы уверены, что хотите удалить этот отзыв? Это действие нельзя отменить.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Отмена</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteReviewMutation.mutate(review.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Удалить отзыв
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}