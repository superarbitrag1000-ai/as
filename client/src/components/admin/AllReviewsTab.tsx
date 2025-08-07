import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Star, Search, Check, ChevronsUpDown, Eye, EyeOff, Trash2, MessageSquare } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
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
import { apiRequest } from "@/lib/queryClient";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";

interface Review {
  id: string;
  clientName: string;
  text: string;
  rating: number;
  status: string;
  clinicId?: string;
  clinicName: string;
  clinicResponse?: string;
  adminComment?: string;
  createdAt: string;
  moderatedAt?: string;
}

interface Clinic {
  id: string;
  name: string;
}

export default function AllReviewsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedClinic, setSelectedClinic] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [clinicOpen, setClinicOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [moderationDialog, setModerationDialog] = useState<{
    reviewId: string;
    action: 'approve' | 'reject';
  } | null>(null);
  const [moderationComment, setModerationComment] = useState('');
  const [deleteDialog, setDeleteDialog] = useState<string | null>(null);

  // Получаем все отзывы
  const { data: reviews = [], isLoading: reviewsLoading, refetch: refetchReviews } = useQuery<Review[]>({
    queryKey: ['/api/admin/reviews'],
    queryFn: async () => {
      const response = await fetch('/api/admin/reviews', {
        cache: 'no-cache',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) throw new Error('Failed to fetch reviews');
      return response.json();
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 10000,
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

  // Автоматическое обновление данных
  useAutoRefresh(['/api/admin/reviews', '/api/admin/clinics'], 30000);

  // Мутация для модерации отзыва
  const moderateReviewMutation = useMutation({
    mutationFn: async ({ reviewId, status, adminComment }: { reviewId: string; status: string; adminComment?: string }) => {
      return await apiRequest('PATCH', `/api/admin/reviews/${reviewId}/moderate`, { status, adminComment });
    },
    onSuccess: () => {
      // Принудительно обновляем данные отзывов для отображения ответов клиники
      queryClient.invalidateQueries({ queryKey: ['/api/admin/reviews'] });
      queryClient.refetchQueries({ queryKey: ['/api/admin/reviews'] });
      setModerationDialog(null);
      setModerationComment('');
      toast({
        title: 'Успешно',
        description: 'Отзыв обработан',
      });
    },
    onError: () => {
      toast({
        title: 'Ошибка',
        description: 'Не удалось обработать отзыв',
        variant: 'destructive',
      });
    },
  });

  // Мутация для удаления отзыва
  const deleteReviewMutation = useMutation({
    mutationFn: async (reviewId: string) => {
      return await apiRequest('DELETE', `/api/admin/reviews/${reviewId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/reviews'] });
      setDeleteDialog(null);
      toast({
        title: 'Успешно',
        description: 'Отзыв удален',
      });
    },
    onError: () => {
      toast({
        title: 'Ошибка',
        description: 'Не удалось удалить отзыв',
        variant: 'destructive',
      });
    },
  });

  const handleModerate = (reviewId: string, action: 'approve' | 'reject') => {
    if (action === 'approve') {
      moderateReviewMutation.mutate({ reviewId, status: 'published' });
    } else {
      setModerationDialog({ reviewId, action });
    }
  };

  const handleModerationSubmit = () => {
    if (moderationDialog) {
      moderateReviewMutation.mutate({
        reviewId: moderationDialog.reviewId,
        status: 'rejected',
        adminComment: moderationComment,
      });
    }
  };

  const handleDelete = (reviewId: string) => {
    setDeleteDialog(reviewId);
  };

  const confirmDelete = () => {
    if (deleteDialog) {
      deleteReviewMutation.mutate(deleteDialog);
    }
  };

  // Фильтруем отзывы
  const filteredReviews = (reviews as Review[]).filter((review: Review) => {
    const clinicMatch = selectedClinic === 'all' || review.clinicId === selectedClinic;
    const statusMatch = selectedStatus === 'all' || review.status === selectedStatus;
    return clinicMatch && statusMatch;
  });

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'published': return 'default';
      case 'pending': return 'secondary';
      case 'rejected': return 'destructive';
      default: return 'secondary';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'published': return 'Опубликован';
      case 'pending': return 'На модерации';
      case 'rejected': return 'Отклонен';
      default: return status;
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            className={`w-4 h-4 ${
              i < rating 
                ? 'text-yellow-400 fill-current' 
                : 'text-gray-300'
            }`}
          />
        ))}
      </div>
    );
  };

  if (reviewsLoading) {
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
    <div className="space-y-6 w-full max-w-full overflow-x-hidden box-border admin-reviews-container" style={{ maxWidth: '100vw' }}>
      {/* Заголовок */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Все отзывы</h1>
          <p className="text-gray-600">Управление отзывами из всех клиник</p>
        </div>
      </div>

      {/* Фильтры */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 w-full max-w-full overflow-hidden">
        <div className="w-full sm:w-64 lg:w-80 min-w-0 flex-shrink">
          <Popover open={clinicOpen} onOpenChange={setClinicOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={clinicOpen}
                className="w-full justify-between min-w-0"
              >
                <div className="flex items-center min-w-0">
                  <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  <span className="truncate">
                    {selectedClinic === 'all'
                      ? "Все клиники"
                      : clinics.find((clinic) => clinic.id === selectedClinic)?.name || "Выберите клинику"}
                  </span>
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
        <div className="w-full sm:w-48 lg:w-64 min-w-0 flex-shrink">
          <Popover open={statusOpen} onOpenChange={setStatusOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={statusOpen}
                className="w-full justify-between min-w-0"
              >
                <div className="flex items-center min-w-0">
                  <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                  <span className="truncate">
                    {selectedStatus === 'all' ? "Все статусы" :
                     selectedStatus === 'pending' ? "На модерации" :
                     selectedStatus === 'published' ? "Опубликован" :
                     selectedStatus === 'rejected' ? "Отклонен" : "Выберите статус"}
                  </span>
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
                      На модерации
                    </CommandItem>
                    <CommandItem
                      value="published"
                      onSelect={() => {
                        setSelectedStatus('published');
                        setStatusOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedStatus === 'published' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Опубликован
                    </CommandItem>
                    <CommandItem
                      value="rejected"
                      onSelect={() => {
                        setSelectedStatus('rejected');
                        setStatusOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          selectedStatus === 'rejected' ? "opacity-100" : "opacity-0"
                        )}
                      />
                      Отклонен
                    </CommandItem>
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm text-gray-600 order-first sm:order-last min-w-0 flex-shrink-0">
          <span className="whitespace-nowrap">Найдено: {filteredReviews.length} отзывов</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetchReviews()}
            className="h-8 px-2 sm:px-3 text-xs sm:text-sm flex-shrink-0"
          >
            <span className="hidden sm:inline">Обновить</span>
            <span className="sm:hidden">↻</span>
          </Button>
        </div>
      </div>

      {/* Список отзывов */}
      <div className="space-y-4 w-full max-w-full overflow-hidden">
        {filteredReviews.length === 0 ? (
          <Card>
            <CardContent className="flex items-center justify-center py-12">
              <div className="text-center">
                <i className="fas fa-star text-4xl text-gray-300 mb-4"></i>
                <p className="text-gray-500">Отзывы не найдены</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          filteredReviews.map((review: Review) => (
            <Card key={review.id} className="hover:shadow-md transition-shadow w-full max-w-full overflow-hidden">
              <CardContent className="p-6 w-full max-w-full overflow-hidden">
                <div className="flex items-start justify-between w-full max-w-full">
                  <div className="flex-1 min-w-0 pr-4 max-w-full overflow-hidden">
                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                      <h3 className="text-lg font-semibold text-gray-900 break-words">
                        {review.clientName}
                      </h3>
                      <Badge variant={getStatusBadgeVariant(review.status)}>
                        {getStatusLabel(review.status)}
                      </Badge>
                      {renderStars(review.rating)}
                    </div>
                    
                    <p className="text-gray-600 mb-3 break-words">{review.text}</p>
                    
                    {review.adminComment && (
                      <div className="bg-gray-50 p-3 rounded-lg mb-3">
                        <p className="text-sm font-medium text-gray-700 mb-1">Комментарий модератора:</p>
                        <p className="text-sm text-gray-600 break-words">{review.adminComment}</p>
                      </div>
                    )}

                    {review.clinicResponse && (
                      <div className="p-3 rounded-lg mb-3 border-l-4" style={{ backgroundColor: 'hsl(var(--primary) / 0.1)', borderColor: 'hsl(var(--primary))' }}>
                        <p className="text-sm font-medium mb-1" style={{ color: 'hsl(var(--primary))' }}>
                          <MessageSquare className="w-4 h-4 inline mr-1" />
                          Ответ клиники:
                        </p>
                        <p className="text-sm break-words" style={{ color: 'hsl(var(--primary))' }}>{review.clinicResponse}</p>
                      </div>
                    )}
                    
                    <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-sm text-gray-500 mb-4">
                      <span className="flex items-center gap-1 whitespace-nowrap">
                        <i className="fas fa-hospital"></i>
                        <span className="truncate max-w-[150px]">{review.clinicName}</span>
                      </span>
                      <span className="flex items-center gap-1 whitespace-nowrap">
                        <i className="fas fa-clock"></i>
                        {new Date(review.createdAt).toLocaleDateString('ru-RU')}
                      </span>
                      {review.moderatedAt && (
                        <span className="flex items-center gap-1 whitespace-nowrap">
                          <i className="fas fa-check"></i>
                          Модерация: {new Date(review.moderatedAt).toLocaleDateString('ru-RU')}
                        </span>
                      )}
                    </div>

                    {/* Кнопки модерации */}
                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-100">
                      {review.status === 'pending' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-green-600 border-green-600 hover:bg-green-50"
                            onClick={() => handleModerate(review.id, 'approve')}
                            disabled={moderateReviewMutation.isPending}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            Одобрить
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 border-red-600 hover:bg-red-50"
                            onClick={() => handleModerate(review.id, 'reject')}
                            disabled={moderateReviewMutation.isPending}
                          >
                            <EyeOff className="w-4 h-4 mr-1" />
                            Отклонить
                          </Button>
                        </>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 border-red-600 hover:bg-red-50 ml-auto shrink-0"
                        onClick={() => handleDelete(review.id)}
                        disabled={deleteReviewMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        <span className="hidden sm:inline">Удалить</span>
                        <span className="sm:hidden">×</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Диалог модерации */}
      <AlertDialog open={!!moderationDialog} onOpenChange={() => setModerationDialog(null)}>
        <AlertDialogContent className="max-w-md mx-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Отклонить отзыв</AlertDialogTitle>
            <AlertDialogDescription>
              Укажите причину отклонения отзыва. Эта информация будет доступна автору отзыва.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="my-4">
            <Textarea
              placeholder="Причина отклонения..."
              value={moderationComment}
              onChange={(e) => setModerationComment(e.target.value)}
              rows={3}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setModerationComment('')}>
              Отмена
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleModerationSubmit}
              disabled={!moderationComment.trim() || moderateReviewMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {moderateReviewMutation.isPending ? 'Обработка...' : 'Отклонить'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Диалог удаления */}
      <AlertDialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <AlertDialogContent className="max-w-md mx-4">
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить отзыв</AlertDialogTitle>
            <AlertDialogDescription>
              Вы уверены, что хотите удалить этот отзыв? Это действие нельзя отменить.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteReviewMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteReviewMutation.isPending ? 'Удаление...' : 'Удалить'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}