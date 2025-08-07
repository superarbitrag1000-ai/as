import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { useCaptcha } from "@/hooks/useCaptcha";

const phoneLoginSchema = z.object({
  phone: z.string()
    .min(10, "Номер телефона обязателен")
    .refine(val => {
      const cleaned = val.replace(/\D/g, '');
      return cleaned.length === 11 && (cleaned.startsWith('7') || cleaned.startsWith('8'));
    }, "Введите российский номер телефона (+7 или 8)"),
  agreement: z.boolean().refine(val => val === true, "Необходимо согласие с условиями"),
});

const clinicLoginSchema = z.object({
  email: z.string().email("Некорректный email"),
  password: z.string().min(6, "Пароль должен содержать минимум 6 символов"),
});

const forgotPasswordSchema = z.object({
  email: z.string().email("Некорректный email"),
});

type PhoneLoginData = z.infer<typeof phoneLoginSchema>;
type ClinicLoginData = z.infer<typeof clinicLoginSchema>;
type ForgotPasswordData = z.infer<typeof forgotPasswordSchema>;

interface SmsCodeInputProps {
  onCodeComplete: (code: string) => void;
  onCodeChange: (code: string) => void;
}

// Simple clinic login form without React Hook Form
const ClinicLoginForm = ({ onSubmit, isLoading, onForgotPassword }: { 
  onSubmit: (data: ClinicLoginData) => void; 
  isLoading: boolean;
  onForgotPassword: () => void;
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ email: '', password: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Simple validation
    const newErrors = { email: '', password: '' };
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Некорректный email';
    }
    if (!password || password.length < 6) {
      newErrors.password = 'Пароль должен содержать минимум 6 символов';
    }
    
    setErrors(newErrors);
    
    if (!newErrors.email && !newErrors.password) {
      onSubmit({ email, password });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <input
          type="email"
          placeholder="Электронная почта"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isLoading}
        />
        {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email}</p>}
      </div>

      <div>
        <input
          type="password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="flex h-10 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isLoading}
        />
        {errors.password && <p className="text-red-500 text-sm mt-1">{errors.password}</p>}
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={onForgotPassword}
          className="text-blue-600 hover:underline text-sm"
        >
          Забыли пароль?
        </button>
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={isLoading}
      >
        {isLoading ? 'Вход...' : 'Войти'}
      </Button>

      <Link href="/auth/registration">
        <Button variant="outline" className="w-full">
          Зарегистрироваться
        </Button>
      </Link>
    </form>
  );
};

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

export default function LoginPage() {
  const [activeTab, setActiveTab] = useState<'patient' | 'clinic'>('patient');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [confirmMethod, setConfirmMethod] = useState<'call' | 'sms'>('call');
  const [verificationCode, setVerificationCode] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [currentPhone, setCurrentPhone] = useState('');
  const [showForgotSuccess, setShowForgotSuccess] = useState(false);
  const [waitPhone, setWaitPhone] = useState('');
  const { toast } = useToast();
  const { executeRecaptcha, isEnabled: captchaEnabled } = useCaptcha();

  const phoneForm = useForm<PhoneLoginData>({
    resolver: zodResolver(phoneLoginSchema),
    defaultValues: {
      phone: '',
      agreement: false,
    },
  });

  const clinicForm = useForm<ClinicLoginData>({
    resolver: zodResolver(clinicLoginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const forgotForm = useForm<ForgotPasswordData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  const phoneLoginMutation = useMutation({
    mutationFn: async (data: PhoneLoginData) => {
      // Получаем токен капчи если включена
      let captchaToken = null;
      if (captchaEnabled) {
        captchaToken = await executeRecaptcha('patient_login');
        if (!captchaToken) {
          console.warn('Не удалось получить токен reCAPTCHA для входа пациента');
        }
      }

      const response = await apiRequest('POST', '/api/auth/patient-login', {
        ...data,
        captchaToken,
      });
      return await response.json();
    },
    onSuccess: (data: any) => {
      if (data.waitPhone) {
        setWaitPhone(data.waitPhone);
      }
      setCurrentPhone(phoneForm.getValues('phone'));
      setShowConfirmation(true);
      if (confirmMethod === 'sms') {
        startResendTimer();
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка входа",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const clinicLoginMutation = useMutation({
    mutationFn: async (data: ClinicLoginData) => {
      // Получаем токен капчи если включена
      let captchaToken = null;
      if (captchaEnabled) {
        captchaToken = await executeRecaptcha('clinic_login');
        if (!captchaToken) {
          console.warn('Не удалось получить токен reCAPTCHA для входа клиники');
        }
      }

      const response = await apiRequest('POST', '/api/auth/clinic-login', {
        ...data,
        captchaToken,
      });
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Успешный вход",
        description: "Добро пожаловать в панель управления клиникой",
      });
      // Redirect to dashboard
      window.location.href = '/dashboard';
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка входа",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const verifyCodeMutation = useMutation({
    mutationFn: async ({ method, code }: { method: 'call' | 'sms'; code?: string }) => {
      const response = await apiRequest('POST', '/api/auth/verify-patient-login', {
        phone: currentPhone,
        method,
        code,
      });
      return await response.json();
    },
    onSuccess: (data: any) => {
      if (data.verified) {
        toast({
          title: "Успешный вход",
          description: "Добро пожаловать в пациентскую панель",
        });
        // Redirect to patient dashboard
        window.location.href = '/patient-dashboard';
      } else {
        // Подтверждение еще не получено
        toast({
          title: "Ожидание подтверждения",
          description: data.message || "Подтверждение входа в процессе",
          variant: "default",
        });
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
      const response = await apiRequest('POST', '/api/auth/resend-patient-code', {
        phone: currentPhone,
        method: 'sms',
      });
      return await response.json();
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

  const forgotPasswordMutation = useMutation({
    mutationFn: async (data: ForgotPasswordData) => {
      const response = await apiRequest('POST', '/api/auth/forgot-password', data);
      return await response.json();
    },
    onSuccess: () => {
      setShowForgotSuccess(true);
    },
    onError: (error: Error) => {
      toast({
        title: "Ошибка",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resendPasswordMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/auth/resend-password', {
        email: forgotForm.getValues('email'),
      });
    },
    onSuccess: () => {
      toast({
        title: "Письмо отправлено",
        description: "Инструкция по восстановлению пароля отправлена повторно",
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

  const handleMethodChange = (method: 'call' | 'sms') => {
    setConfirmMethod(method);
    if (method === 'call') {
      verifyCodeMutation.mutate({ method: 'call' });
    } else {
      resendCodeMutation.mutate();
    }
  };

  const handleSmsConfirm = () => {
    if (verificationCode.length === 4) {
      verifyCodeMutation.mutate({ method: 'sms', code: verificationCode });
    }
  };

  const resetAllStates = () => {
    setShowForgotPassword(false);
    setShowConfirmation(false);
    setShowForgotSuccess(false);
    setVerificationCode('');
    setResendTimer(0);
  };

  // Show forgot password success
  if (showForgotSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">Проверьте почту</h1>
          <div className="space-y-4 text-gray-600">
            <p>
              На почту вашего аккаунта было отправлено письмо с инструкцией по восстановлению пароля.
            </p>
            <p>
              Если вы не получили письмо в течение 5 минут, вы можете{' '}
              <button
                onClick={() => resendPasswordMutation.mutate()}
                disabled={resendPasswordMutation.isPending}
                className="text-blue-600 hover:underline"
              >
                отправить письмо повторно
              </button>
            </p>
          </div>
          <Button
            onClick={resetAllStates}
            variant="outline"
            className="mt-6"
          >
            ← Вернуться к входу
          </Button>
        </div>
      </div>
    );
  }

  // Show forgot password form
  if (showForgotPassword) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
          <h1 className="text-2xl font-bold text-gray-900 mb-6 text-center">Сменить пароль</h1>
          
          <Form {...forgotForm}>
            <form onSubmit={forgotForm.handleSubmit((data) => forgotPasswordMutation.mutate(data))} className="space-y-4">
              <FormField
                control={forgotForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="required">Электронная почта</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="Введите ваш email, указанный при регистрации"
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
                disabled={forgotPasswordMutation.isPending}
              >
                {forgotPasswordMutation.isPending ? 'Отправка...' : 'Запросить пароль'}
              </Button>
            </form>
          </Form>

          <div className="text-center mt-6">
            <button
              onClick={resetAllStates}
              className="text-blue-600 hover:underline text-sm"
            >
              ← Вернуться к входу
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Show phone confirmation
  if (showConfirmation) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Подтверждение</h1>
          </div>

          {confirmMethod === 'call' ? (
            <div className="text-center">
              <div className="mb-4">
                {waitPhone ? (
                  <>
                    <p className="text-gray-700 mb-2">Для входа позвоните на номер:</p>
                    <p className="text-2xl font-bold text-blue-600 mb-4">{waitPhone}</p>
                    <p className="text-gray-600 text-sm mb-2">Ваш номер: {currentPhone}</p>
                    <p className="text-gray-600">Звонок бесплатный, автоматически сбросится после подтверждения</p>
                  </>
                ) : (
                  <>
                    <p className="text-gray-700 mb-2">Получаем номер для подтверждения...</p>
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Ожидайте...</p>
                  </>
                )}
              </div>
              {waitPhone && (
                <Button
                  onClick={() => verifyCodeMutation.mutate({ method: 'call' })}
                  disabled={verifyCodeMutation.isPending}
                  className="w-full mt-4"
                >
                  {verifyCodeMutation.isPending ? "Проверяем..." : "Проверить подтверждение"}
                </Button>
              )}
            </div>
          ) : (
            <div className="text-center">
              <div className="mb-6">
                <p className="text-gray-700 mb-2">Мы отправили код подтверждения на номер:</p>
                <p className="text-lg font-semibold text-gray-900 mb-4">{currentPhone}</p>
                
                <SmsCodeInput
                  onCodeComplete={setVerificationCode}
                  onCodeChange={setVerificationCode}
                />
              </div>

              <div className="space-y-4">
                <Button
                  onClick={handleSmsConfirm}
                  disabled={verificationCode.length !== 4 || verifyCodeMutation.isPending}
                  className="w-full"
                >
                  {verifyCodeMutation.isPending ? 'Подтверждение...' : 'Подтвердить'}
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

          {/* Method tabs */}
          <div className="flex mt-6 bg-gray-100 rounded-lg p-1">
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
        </div>
      </div>
    );
  }

  // Main login form
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Вход в систему</h1>
          <p className="text-gray-600">Выберите способ входа</p>
        </div>

        {/* Auth tabs */}
        <div className="flex mb-6 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setActiveTab('patient')}
            className="flex-1 py-3 px-4 rounded-md text-sm font-medium transition-colors bg-white shadow text-[#00ae9c]"
          >
            Пациент
          </button>
          <button
            onClick={() => setActiveTab('clinic')}
            className={`flex-1 py-3 px-4 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'clinic'
                ? 'bg-white text-blue-600 shadow'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Клиника
          </button>
        </div>

        {activeTab === 'patient' ? (
          <Form {...phoneForm}>
            <form onSubmit={phoneForm.handleSubmit((data) => phoneLoginMutation.mutate(data))} className="space-y-4">
              <FormField
                control={phoneForm.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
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
                control={phoneForm.control}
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
                        Нажимая кнопку "Подтвердить" вы соглашаетесь с{' '}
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
                className="w-full"
                disabled={phoneLoginMutation.isPending}
              >
                {phoneLoginMutation.isPending ? 'Отправка...' : 'Подтвердить'}
              </Button>
            </form>
          </Form>
        ) : (
          <ClinicLoginForm 
            onSubmit={(data) => clinicLoginMutation.mutate(data)}
            isLoading={clinicLoginMutation.isPending}
            onForgotPassword={() => setShowForgotPassword(true)}
          />
        )}
      </div>
    </div>
  );
}