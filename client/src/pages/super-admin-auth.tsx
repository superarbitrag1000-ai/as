import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { Loader2, Shield, Mail, Phone } from 'lucide-react';

const authSchema = z.object({
  phone: z.string().min(10, 'Введите корректный номер телефона'),
  email: z.string().email('Введите корректный email'),
});

const verificationSchema = z.object({
  phoneCode: z.string().length(4, 'Код должен содержать 4 цифры'),
  emailCode: z.string().length(6, 'Код должен содержать 6 символов'),
});

type AuthData = z.infer<typeof authSchema>;
type VerificationData = z.infer<typeof verificationSchema>;

export default function SuperAdminAuth() {
  const [step, setStep] = useState<'auth' | 'verification'>('auth');
  const [authData, setAuthData] = useState<AuthData | null>(null);
  const { toast } = useToast();
  
  console.log('Current step:', step);

  // Проверяем сохраненные коды при загрузке страницы
  useEffect(() => {
    const savedCodes = localStorage.getItem('superAdminCodes');
    if (savedCodes && step === 'auth') {
      const codes = JSON.parse(savedCodes);
      // Если есть сохраненные коды, переключаемся на верификацию
      setStep('verification');
      setAuthData({ phone: '+79641466840', email: 'm@rogachev.com' });
      
      toast({
        title: "Коды восстановлены",
        description: `SMS: ${codes.phone}, Email: ${codes.email}`,
        duration: 10000,
      });
    }
  }, [step]);
  
  // Функция для принудительного переключения на ввод кодов
  const switchToVerification = () => {
    console.log('Switching to verification step');
    setStep('verification');
    setAuthData({ phone: '+79641466840', email: 'm@rogachev.com' });
    
    // Показываем текущие коды если есть
    const savedCodes = localStorage.getItem('superAdminCodes');
    if (savedCodes) {
      const codes = JSON.parse(savedCodes);
      toast({
        title: "Коды готовы",
        description: `SMS: ${codes.phone}, Email: ${codes.email}`,
        duration: 15000,
      });
    } else {
      toast({
        title: "Переключено на ввод кодов",
        description: "Используйте коды: SMS=3849, Email=PHHYR9",
        duration: 15000,
      });
    }
  };

  const authForm = useForm<AuthData>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      phone: '+79641466840',
      email: 'm@rogachev.com',
    },
  });

  const verificationForm = useForm<VerificationData>({
    resolver: zodResolver(verificationSchema),
    defaultValues: {
      phoneCode: '',
      emailCode: '',
    },
  });

  const authMutation = useMutation({
    mutationFn: async (data: AuthData) => {
      const response = await apiRequest('POST', '/api/super-admin/auth', data);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Ошибка аутентификации');
      }
      return await response.json();
    },
    onSuccess: (data: any) => {
      console.log('Auth success, data:', data);
      setAuthData(authForm.getValues());
      setStep('verification');
      
      // Сохраняем коды в localStorage для восстановления после перезагрузки
      if (data.dev_codes) {
        localStorage.setItem('superAdminCodes', JSON.stringify(data.dev_codes));
      }
      
      // В режиме разработки показываем коды для удобства
      const devMessage = data.dev_codes 
        ? `SMS: ${data.dev_codes.phone}, Email: ${data.dev_codes.email}`
        : "Проверьте телефон и email для получения кодов подтверждения";
      
      toast({
        title: "Коды отправлены",
        description: devMessage,
        duration: data.dev_codes ? 10000 : 5000, // Дольше показываем если есть коды
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка аутентификации",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const verificationMutation = useMutation({
    mutationFn: async (data: VerificationData) => {
      const response = await apiRequest('POST', '/api/super-admin/verify', {
        ...authData,
        ...data,
      });
      return await response.json();
    },
    onSuccess: () => {
      // Очищаем сохраненные коды
      localStorage.removeItem('superAdminCodes');
      
      toast({
        title: "Доступ разрешен",
        description: "Добро пожаловать в панель супер-администратора",
      });
      // Перенаправляем на админ-панель
      window.location.href = '/admin-dashboard';
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка верификации",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resendCodeMutation = useMutation({
    mutationFn: async (type: 'phone' | 'email') => {
      const response = await apiRequest('POST', '/api/super-admin/resend-code', {
        ...authData,
        type,
      });
      return await response.json();
    },
    onSuccess: (data: any, variables) => {
      toast({
        title: "Код отправлен",
        description: variables === 'phone' 
          ? "SMS код отправлен повторно" 
          : "Email код отправлен повторно",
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4">
            <Shield className="h-6 w-6 text-red-600" />
          </div>
          <CardTitle className="text-2xl font-bold">
            {step === 'auth' ? 'Доступ супер-администратора' : 'Подтверждение доступа'}
          </CardTitle>
          <CardDescription>
            {step === 'auth' 
              ? 'Введите свои данные для получения кодов подтверждения'
              : 'Введите коды, отправленные на телефон и email. В режиме разработки коды показаны выше в уведомлении.'
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 'auth' ? (
            <Form {...authForm}>
              <form onSubmit={authForm.handleSubmit((data) => authMutation.mutate(data))} className="space-y-6">
                <FormField
                  control={authForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        Номер телефона
                      </FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="+7 (___) ___-__-__" 
                          {...field}
                          onChange={(e) => {
                            let value = e.target.value.replace(/\D/g, '');
                            if (value.length > 0 && !value.startsWith('7')) {
                              if (value.startsWith('8')) {
                                value = '7' + value.substring(1);
                              } else {
                                value = '7' + value;
                              }
                            }
                            if (value.length > 11) {
                              value = value.substring(0, 11);
                            }
                            const formatted = value.length > 0 ? '+' + value : '';
                            field.onChange(formatted);
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={authForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        Email
                      </FormLabel>
                      <FormControl>
                        <Input 
                          type="email"
                          placeholder="admin@example.com" 
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={authMutation.isPending}
                >
                  {authMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Отправить коды подтверждения
                </Button>
                
                {/* Кнопка для ручного перехода к верификации */}
                <div className="mt-4">
                  <Button 
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={switchToVerification}
                  >
                    У меня уже есть коды
                  </Button>
                </div>
              </form>
            </Form>
          ) : (
            <div>
              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  Коды отправлены на +79641466840 и m@rogachev.com
                </p>
              </div>
              <Form {...verificationForm}>
                <form onSubmit={verificationForm.handleSubmit((data) => verificationMutation.mutate(data))} className="space-y-6">
                  <FormField
                    control={verificationForm.control}
                    name="phoneCode"
                    render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="flex items-center gap-2">
                          <Phone className="h-4 w-4" />
                          SMS код
                        </FormLabel>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => resendCodeMutation.mutate('phone')}
                          disabled={resendCodeMutation.isPending}
                        >
                          Отправить повторно
                        </Button>
                      </div>
                      <FormControl>
                        <Input 
                          placeholder="____" 
                          maxLength={4}
                          className="text-center text-lg tracking-widest"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                  />
                  <FormField
                    control={verificationForm.control}
                    name="emailCode"
                    render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="flex items-center gap-2">
                          <Mail className="h-4 w-4" />
                          Email код
                        </FormLabel>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => resendCodeMutation.mutate('email')}
                          disabled={resendCodeMutation.isPending}
                        >
                          Отправить повторно
                        </Button>
                      </div>
                      <FormControl>
                        <Input 
                          placeholder="______" 
                          maxLength={6}
                          className="text-center text-lg tracking-widest"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                  />
                  <div className="space-y-3">
                    <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={verificationMutation.isPending}
                  >
                    {verificationMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Войти в панель администратора
                    </Button>
                    <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => setStep('auth')}
                  >
                    Назад
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}