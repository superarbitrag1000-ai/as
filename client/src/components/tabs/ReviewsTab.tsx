import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Review, ReviewResponse, Clinic, Doctor } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";

interface ReviewStats {
  averageRating: number;
}

export default function ReviewsTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({
    type: "all",
    status: "all",
    rating: "all",
    clinicId: "all",
  });
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");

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

  const { data: reviews = [], isLoading } = useQuery<Review[]>({
    queryKey: ["/api/reviews"],
    refetchInterval: 30000,
    staleTime: 0
  });

  const { data: stats } = useQuery<ReviewStats>({
    queryKey: ["/api/stats"],
    refetchInterval: 30000,
    staleTime: 0
  });

  // Автоматическое обновление данных
  useAutoRefresh(["/api/clinics", "/api/doctors", "/api/reviews", "/api/stats"], 30000);



  const replyMutation = useMutation({
    mutationFn: async ({ reviewId, content }: { reviewId: string; content: string }) => {
      return await apiRequest("POST", `/api/reviews/${reviewId}/responses`, { content });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviews"] });
      setReplyingTo(null);
      setReplyContent("");
      toast({
        title: "Успешно",
        description: "Ответ добавлен",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось добавить ответ",
        variant: "destructive",
      });
    },
  });

  // Убеждаемся что reviews - это массив
  const reviewsArray = Array.isArray(reviews) ? reviews : [];
  
  const filteredReviews = reviewsArray.filter(review => {
    if (filters.type !== "all" && review.type !== filters.type) return false;
    if (filters.status !== "all" && review.status !== filters.status) return false;
    if (filters.rating !== "all" && review.rating.toString() !== filters.rating) return false;
    if (filters.clinicId !== "all" && review.clinicId !== filters.clinicId) return false;
    return true;
  });

  const getStatusBadge = (status: string, verified: boolean) => {
    if (status === "pending") {
      return <span className="inline-flex items-center px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800">
        <i className="fas fa-clock mr-1"></i>
        На модерации
      </span>;
    }
    if (status === "rejected") {
      return <span className="inline-flex items-center px-2 py-1 text-xs font-medium rounded-full bg-red-100 text-red-800">
        <i className="fas fa-times mr-1"></i>
        Отклонен
      </span>;
    }
    if (status === "published" || verified) {
      return <span className="inline-flex items-center px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
        <i className="fas fa-check mr-1"></i>
        Опубликован
      </span>;
    }
    return null;
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <i key={i} className={`fas fa-star ${i < rating ? 'text-yellow-400' : 'text-gray-300'}`}></i>
    ));
  };



  const handleReply = (reviewId: string) => {
    if (replyContent.trim()) {
      replyMutation.mutate({ reviewId, content: replyContent });
    }
  };

  const getTargetName = (review: Review) => {
    if (review.type === "doctor" && review.targetId) {
      const doctor = doctors.find(d => d.id === review.targetId);
      return doctor ? `${doctor.lastName} ${doctor.firstName} ${doctor.middleName || ''}` : 'Неизвестный врач';
    }
    if (review.type === "clinic") {
      const clinic = clinics.find(c => c.id === review.clinicId);
      return clinic?.name || 'Неизвестная клиника';
    }
    return '';
  };

  return (
    <div className="space-y-6">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Отзывы</h1>
        <p className="text-gray-600 text-sm sm:text-base">Просмотр и ответы на отзывы о ваших клиниках</p>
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

      {/* Review Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <i className="fas fa-comments text-blue-600"></i>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Всего отзывов</p>
              <p className="text-2xl font-bold text-gray-900">{reviews.length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                <i className="fas fa-check text-green-600"></i>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Опубликованы</p>
              <p className="text-2xl font-bold text-gray-900">{reviews.filter(r => r.status === "published").length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                <i className="fas fa-clock text-yellow-600"></i>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">На модерации</p>
              <p className="text-2xl font-bold text-gray-900">{reviews.filter(r => r.status === "pending").length}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                <i className="fas fa-star text-yellow-600"></i>
              </div>
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Средний рейтинг</p>
              <p className="text-2xl font-bold text-gray-900">{stats?.averageRating ? Number(stats.averageRating.toFixed(1)) : 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Тип отзыва</label>
            <Select value={filters.type} onValueChange={(value) => setFilters(prev => ({ ...prev, type: value }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все типы</SelectItem>
                <SelectItem value="doctor">О врачах</SelectItem>
                <SelectItem value="clinic">О клиниках</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Статус</label>
            <Select value={filters.status} onValueChange={(value) => setFilters(prev => ({ ...prev, status: value }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все статусы</SelectItem>
                <SelectItem value="pending">На модерации</SelectItem>
                <SelectItem value="published">Опубликованы</SelectItem>
                <SelectItem value="rejected">Отклонены</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Рейтинг</label>
            <Select value={filters.rating} onValueChange={(value) => setFilters(prev => ({ ...prev, rating: value }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все рейтинги</SelectItem>
                <SelectItem value="5">5 звезд</SelectItem>
                <SelectItem value="4">4 звезды</SelectItem>
                <SelectItem value="3">3 звезды</SelectItem>
                <SelectItem value="2">2 звезды</SelectItem>
                <SelectItem value="1">1 звезда</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <Skeleton className="w-10 h-10 rounded-full" />
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                    <div className="flex items-center space-x-2">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                  </div>
                </div>
                <div className="flex space-x-2">
                  <Skeleton className="h-6 w-6 rounded" />
                  <Skeleton className="h-6 w-6 rounded" />
                </div>
              </div>
              <div className="space-y-2 mb-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-16 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <i className="fas fa-star text-4xl text-gray-400 mb-4"></i>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Нет отзывов</h3>
          <p className="text-gray-600">Отзывы пока отсутствуют или не соответствуют выбранным фильтрам</p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredReviews.map((review) => (
            <div key={review.id} className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-[var(--primary-light)] rounded-full flex items-center justify-center">
                    <span className="primary-text font-semibold">{review.author[0].toUpperCase()}</span>
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-medium text-gray-900">{review.author}</span>
                      {getStatusBadge(review.status || 'pending', review.verified || false)}
                    </div>
                    <div className="flex items-center mt-1">
                      <div className="flex text-sm">
                        {renderStars(review.rating)}
                      </div>
                      <span className="ml-2 text-sm text-gray-500">
                        {review.createdAt ? format(new Date(review.createdAt), 'dd.MM.yyyy') : ''}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex space-x-2">
                  {(review.status === "published" || review.status === "pending") && (
                    <button
                      onClick={() => {
                        if (replyingTo === review.id) {
                          setReplyingTo(null);
                          setReplyContent("");
                        } else {
                          setReplyingTo(review.id);
                          // If response exists, pre-fill for editing
                          const existingResponse = review.responses?.[0];
                          setReplyContent(existingResponse ? existingResponse.content : "");
                        }
                      }}
                      className="primary-text hover:text-[var(--primary-dark)]"
                      title={review.responses && review.responses.length > 0 ? "Редактировать ответ (отправит на модерацию)" : "Ответить (отправит отзыв на модерацию)"}
                    >
                      <i className={`fas ${review.responses && review.responses.length > 0 ? 'fa-edit' : 'fa-reply'}`}></i>
                    </button>
                  )}
                </div>
              </div>
              
              <div className="mb-4">
                <div className="text-sm text-gray-600 mb-2">
                  {review.type === "doctor" ? "Отзыв о враче: " : "Отзыв о клинике: "}
                  <span className="font-medium">{getTargetName(review)}</span>
                </div>
                <p className="text-gray-800">{review.content}</p>
              </div>

              {review.status === "rejected" && review.rejectionReason && (
                <div className="bg-red-50 rounded-lg p-4 mb-4">
                  <div className="text-sm font-medium text-red-800 mb-1">Причина отклонения:</div>
                  <div className="text-sm text-red-700">{review.rejectionReason}</div>
                </div>
              )}

              {/* Display existing responses */}
              {review.responses && review.responses.length > 0 && (
                <div className="mt-4 space-y-3">
                  {review.responses.map((response: any) => (
                    <div key={response.id} className="rounded-lg p-4 border-l-4" style={{ backgroundColor: 'hsl(var(--primary) / 0.1)', borderColor: 'hsl(var(--primary))' }}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="text-sm font-medium" style={{ color: 'hsl(var(--primary))' }}>{response.author}</div>
                        <div className="flex items-center space-x-2">
                          <div className="text-sm" style={{ color: 'hsl(var(--primary))' }}>
                            {format(new Date(response.createdAt), "dd.MM.yyyy HH:mm")}
                          </div>
                          <button
                            onClick={() => {
                              setReplyingTo(review.id);
                              setReplyContent(response.content);
                            }}
                            className="hover:opacity-80"
                            style={{ color: 'hsl(var(--primary))' }}
                            title="Редактировать ответ"
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                        </div>
                      </div>
                      <div className="text-sm" style={{ color: 'hsl(var(--primary))' }}>{response.content}</div>
                    </div>
                  ))}
                </div>
              )}

              {replyingTo === review.id && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-3">
                    <div className="flex items-center">
                      <i className="fas fa-info-circle text-yellow-600 mr-2"></i>
                      <span className="text-sm text-yellow-800">
                        После отправки ответа отзыв будет отправлен на модерацию для проверки
                      </span>
                    </div>
                  </div>
                  <Textarea
                    placeholder="Напишите ответ..."
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    className="mb-3"
                    rows={3}
                  />
                  <div className="flex space-x-2">
                    <Button
                      onClick={() => handleReply(review.id)}
                      className="primary-bg hover:primary-hover text-white"
                      disabled={!replyContent.trim() || replyMutation.isPending}
                    >
                      {replyMutation.isPending 
                        ? "Отправка..." 
                        : (review.responses && review.responses.length > 0 ? "Обновить ответ" : "Отправить ответ")
                      }
                    </Button>
                    <Button
                      onClick={() => {
                        setReplyingTo(null);
                        setReplyContent("");
                      }}
                      variant="outline"
                    >
                      Отмена
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
