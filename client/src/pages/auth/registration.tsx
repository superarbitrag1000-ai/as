import { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { useCaptcha } from "@/hooks/useCaptcha";

const registrationSchema = z.object({
  city: z.string().min(1, "Город обязателен"),
  clinicName: z.string().min(1, "Название клиники обязательно"),
  clinicAddress: z.string().optional(),
  representativeName: z.string().min(1, "ФИО представителя обязательно"),
  position: z.string().optional(),
  phone: z.string()
    .min(10, "Номер телефона обязателен")
    .refine(val => {
      const cleaned = val.replace(/\D/g, '');
      return cleaned.length === 11 && (cleaned.startsWith('7') || cleaned.startsWith('8'));
    }, "Введите российский номер телефона (+7 или 8)"),
  email: z.string().email("Некорректный email"),
  agreement: z.boolean().refine(val => val === true, "Необходимо согласие с условиями"),
});

type RegistrationData = z.infer<typeof registrationSchema>;

interface SmsCodeInputProps {
  onCodeComplete: (code: string) => void;
  onCodeChange: (code: string) => void;
}

const SmsCodeInput = ({ onCodeComplete, onCodeChange }: SmsCodeInputProps) => {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [code, setCode] = useState(['', '', '', '']);

  const handleInputChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;

    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);
    
    const codeString = newCode.join('');
    onCodeChange(codeString);

    if (value && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }

    if (codeString.length === 4) {
      onCodeComplete(codeString);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  return (
    <div className="flex gap-2 justify-center">
      {[0, 1, 2, 3].map((index) => (
        <input
          key={index}
          ref={(el) => (inputRefs.current[index] = el)}
          type="text"
          className="w-12 h-12 text-center border border-gray-300 rounded-lg text-lg font-semibold focus:border-blue-500 focus:outline-none"
          maxLength={1}
          value={code[index]}
          onChange={(e) => handleInputChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
        />
      ))}
    </div>
  );
};

export default function RegistrationPage() {
  const [step, setStep] = useState<'form' | 'verification' | 'success'>('form');
  const [confirmMethod, setConfirmMethod] = useState<'call' | 'sms'>('call');
  const [verificationCode, setVerificationCode] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [waitPhone, setWaitPhone] = useState('');
  const { toast } = useToast();
  const { executeRecaptcha, isEnabled: captchaEnabled } = useCaptcha();

  const form = useForm<RegistrationData>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      city: '',
      clinicName: '',
      clinicAddress: '',
      representativeName: '',
      position: '',
      phone: '',
      email: '',
      agreement: false,
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegistrationData) => {
      // Получаем токен капчи если включена
      let captchaToken = null;
      if (captchaEnabled) {
        console.log('Получение токена reCAPTCHA...');
        captchaToken = await executeRecaptcha('register');
        if (!captchaToken) {
          console.error('Не удалось получить токен reCAPTCHA');
          // Пробуем отправить без капчи, сервер проверит
        } else {
          console.log('Токен reCAPTCHA получен успешно');
        }
      }

      const response = await apiRequest('POST', '/api/auth/register', {
        ...data,
        captchaToken,
      });
      return await response.json();
    },
    onSuccess: () => {
      setStep('verification');
      if (confirmMethod === 'sms') {
        startResendTimer();
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка регистрации",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const verifyPhoneMutation = useMutation({
    mutationFn: async ({ method, code }: { method: 'call' | 'sms' | 'call_check'; code?: string }) => {
      const response = await apiRequest('POST', '/api/auth/verify-phone', {
        phone: form.getValues('phone'),
        method,
        code,
      });
      return await response.json();
    },
    onSuccess: (data: any) => {
      console.log('Ответ от API verify-phone:', data);
      if (data.waitPhone) {
        // Форматируем номер для отображения
        const phone = data.waitPhone;
        const formattedPhone = `+7 (${phone.slice(1, 4)}) ${phone.slice(4, 7)}-${phone.slice(7, 9)}-${phone.slice(9)}`;
        console.log('Устанавливаем waitPhone:', formattedPhone);
        setWaitPhone(formattedPhone);
        toast({
          title: "Номер получен",
          description: `Позвоните на ${formattedPhone} для подтверждения`,
        });
      } else if (data.fallbackToSms) {
        // Автоматический фолбэк на SMS
        toast({
          title: "SMS отправлен",
          description: data.message,
          variant: "default",
        });
        setConfirmMethod('sms');
        startResendTimer();
      } else if (data.verified) {
        // Подтверждение звонком успешно
        toast({
          title: "Номер подтвержден!",
          description: "Звонок получен, номер телефона подтвержден",
          variant: "default",
        });
        // Переходим к завершению регистрации
        setStep('success');
      } else {
        // Проверка статуса - подтверждение еще не получено
        if (data.message === 'Подтверждение не получено') {
          toast({
            title: "Ожидание подтверждения",
            description: "Пожалуйста, позвоните на указанный номер для подтверждения",
            variant: "default",
          });
        } else {
          toast({
            title: "Регистрация завершена",
            description: "Ваша заявка отправлена на рассмотрение администратору",
            variant: "default",
          });
          setStep('success');
        }
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка подтверждения",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resendCodeMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/auth/resend-code', {
        phone: form.getValues('phone'),
        method: 'sms',
      });
    },
    onSuccess: () => {
      startResendTimer();
      toast({
        title: "Код отправлен",
        description: "SMS с кодом подтверждения отправлен повторно",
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

  const startResendTimer = () => {
    setResendTimer(60);
    const interval = setInterval(() => {
      setResendTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const formatPhone = (value: string) => {
    // Убираем все кроме цифр и плюса
    let phoneNumber = value.replace(/[^\d+]/g, '');
    
    // Если поле пустое, возвращаем пустую строку
    if (phoneNumber.length === 0) return '';
    
    // Если начинается с +7, оставляем как есть
    if (phoneNumber.startsWith('+7')) {
      phoneNumber = phoneNumber.slice(2); // Убираем +7
      const limitedNumber = phoneNumber.slice(0, 10); // Максимум 10 цифр после +7
      
      if (limitedNumber.length === 0) return '+7';
      if (limitedNumber.length <= 3) return `+7 (${limitedNumber}`;
      if (limitedNumber.length <= 6) return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3)}`;
      if (limitedNumber.length <= 8) return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3, 6)}-${limitedNumber.slice(6)}`;
      return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3, 6)}-${limitedNumber.slice(6, 8)}-${limitedNumber.slice(8)}`;
    }
    
    // Если начинается с 8, заменяем на +7
    if (phoneNumber.startsWith('8')) {
      phoneNumber = '7' + phoneNumber.slice(1);
    }
    
    // Если начинается с 7, добавляем +
    if (phoneNumber.startsWith('7')) {
      phoneNumber = phoneNumber.slice(1);
      const limitedNumber = phoneNumber.slice(0, 10);
      
      if (limitedNumber.length === 0) return '+7';
      if (limitedNumber.length <= 3) return `+7 (${limitedNumber}`;
      if (limitedNumber.length <= 6) return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3)}`;
      if (limitedNumber.length <= 8) return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3, 6)}-${limitedNumber.slice(6)}`;
      return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3, 6)}-${limitedNumber.slice(6, 8)}-${limitedNumber.slice(8)}`;
    }
    
    // Для других случаев добавляем +7 только если есть цифры
    const limitedNumber = phoneNumber.slice(0, 10);
    if (limitedNumber.length <= 3) return `+7 (${limitedNumber}`;
    if (limitedNumber.length <= 6) return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3)}`;
    if (limitedNumber.length <= 8) return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3, 6)}-${limitedNumber.slice(6)}`;
    return `+7 (${limitedNumber.slice(0, 3)}) ${limitedNumber.slice(3, 6)}-${limitedNumber.slice(6, 8)}-${limitedNumber.slice(8)}`;
  };

  const onSubmit = (data: RegistrationData) => {
    registerMutation.mutate(data);
  };

  const handleMethodChange = (method: 'call' | 'sms') => {
    setConfirmMethod(method);
    setWaitPhone(''); // Сбрасываем предыдущий номер
    if (method === 'call') {
      // Initiate call verification
      verifyPhoneMutation.mutate({ method: 'call' });
    } else {
      // Send SMS code
      resendCodeMutation.mutate();
    }
  };

  const handleSmsConfirm = () => {
    if (verificationCode.length === 4) {
      verifyPhoneMutation.mutate({ method: 'sms', code: verificationCode });
    }
  };

  if (step === 'success') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <div className="mb-6">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Регистрация завершена!</h1>
            <p className="text-gray-600">Номер телефона подтвержден</p>
          </div>
          
          <div className="mb-6 p-4 bg-green-50 rounded-lg">
            <p className="text-sm text-green-800">
              Ваша заявка на регистрацию отправлена администратору. 
              В течение 24 часов вы получите уведомление о статусе рассмотрения.
            </p>
          </div>
          
          <Button
            onClick={() => window.location.href = '/auth/login'}
            className="w-full"
          >
            Перейти к входу
          </Button>
        </div>
      </div>
    );
  }

  if (step === 'verification') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Подтверждение номера</h1>
            <p className="text-gray-600">Номер: {form.getValues('phone')}</p>
          </div>

          {/* Method tabs */}
          <div className="flex mb-6 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => handleMethodChange('call')}
              className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                confirmMethod === 'call'
                  ? 'bg-white text-blue-600 shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Звонок
            </button>
            <button
              onClick={() => handleMethodChange('sms')}
              className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                confirmMethod === 'sms'
                  ? 'bg-white text-blue-600 shadow'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              SMS
            </button>
          </div>

          {confirmMethod === 'call' ? (
            <div className="text-center">
              <div className="mb-4">
                {verifyPhoneMutation.isPending && confirmMethod === 'call' ? (
                  <>
                    <p className="text-gray-700 mb-2">Получаем номер для подтверждения...</p>
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Ожидайте...</p>
                  </>
                ) : waitPhone ? (
                  <>
                    <p className="text-gray-700 mb-2">Для подтверждения позвоните на номер:</p>
                    <p className="text-2xl font-bold text-blue-600 mb-4">{waitPhone}</p>
                    <p className="text-gray-600 text-sm mb-4">Звонок бесплатный, автоматически сбросится после подтверждения</p>
                    <p className="text-sm text-amber-600">У вас есть 15 минут для подтверждения</p>
                  </>
                ) : (
                  <>
                    <p className="text-gray-700 mb-2">Нажмите "Звонок" для получения номера</p>
                    <p className="text-gray-600 text-sm">Или выберите SMS для получения кода</p>
                  </>
                )}
              </div>
              <div className="space-y-2 mt-4">
                {waitPhone && (
                  <Button
                    onClick={() => {
                      verifyPhoneMutation.mutate({ method: 'call_check' });
                    }}
                    disabled={verifyPhoneMutation.isPending}
                    className="w-full"
                  >
                    {verifyPhoneMutation.isPending ? "Проверяем..." : "Проверить подтверждение"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => setStep('form')}
                  className="w-full"
                >
                  Изменить номер
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center">
              <div className="mb-6">
                <p className="text-gray-700 mb-2">Мы отправили код подтверждения на номер:</p>
                <p className="text-lg font-semibold text-gray-900 mb-4">{form.getValues('phone')}</p>
                
                <SmsCodeInput
                  onCodeComplete={setVerificationCode}
                  onCodeChange={setVerificationCode}
                />
              </div>

              <div className="space-y-4">
                <Button
                  onClick={handleSmsConfirm}
                  disabled={verificationCode.length !== 4 || verifyPhoneMutation.isPending}
                  className="w-full"
                >
                  {verifyPhoneMutation.isPending ? 'Подтверждение...' : 'Подтвердить'}
                </Button>

                {resendTimer > 0 ? (
                  <p className="text-gray-500 text-sm">
                    Отправить код повторно через {resendTimer} сек
                  </p>
                ) : (
                  <button
                    onClick={() => resendCodeMutation.mutate()}
                    disabled={resendCodeMutation.isPending}
                    className="text-blue-600 hover:text-blue-800 text-sm underline"
                  >
                    Отправить код повторно
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Регистрация клиники</h1>
          <p className="text-gray-600">Заполните данные для регистрации</p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="city"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="required">Город</FormLabel>
                  <FormControl>
                    <Input placeholder="Введите город" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="clinicName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="required">Название клиники</FormLabel>
                  <FormControl>
                    <Input placeholder="Введите название клиники" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="clinicAddress"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Адрес клиники</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Введите адрес клиники" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="representativeName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="required">ФИО представителя</FormLabel>
                  <FormControl>
                    <Input placeholder="Введите ФИО" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="position"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Должность</FormLabel>
                  <FormControl>
                    <Input placeholder="Введите должность" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="required">Телефон</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="+7 (999) 999-99-99"
                      {...field}
                      onChange={(e) => {
                        const formatted = formatPhone(e.target.value);
                        field.onChange(formatted);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="required">Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="your@email.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="agreement"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div className="space-y-1 leading-none">
                    <FormLabel className="text-sm">
                      Нажимая кнопку "Продолжить" вы соглашаетесь с{' '}
                      <a href="#" className="text-blue-600 hover:underline">
                        Пользовательским соглашением
                      </a>{' '}
                      и{' '}
                      <a href="#" className="text-blue-600 hover:underline">
                        Политикой обработки персональных данных
                      </a>
                    </FormLabel>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />

            <Button
              type="submit"
              className="w-full mt-6"
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? 'Отправка...' : 'Продолжить'}
            </Button>

            <div className="text-center mt-4">
              <p className="text-sm text-gray-600">
                Уже зарегистрированы?{' '}
                <Link href="/auth/login" className="text-blue-600 hover:underline">
                  Войдите
                </Link>
              </p>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}