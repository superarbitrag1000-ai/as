import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { User, insertUserSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { apiRequest } from "@/lib/queryClient";
import InputMask from "react-input-mask";

export default function AdminProfileTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: user } = useQuery<User>({
    queryKey: ["/api/user"],
  });

  const [formData, setFormData] = useState({
    fullName: "",
    position: "",
    phone: "",
    email: "",
  });

  // Phone change states
  const [isChangingPhone, setIsChangingPhone] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [codeStep, setCodeStep] = useState(false);

  // Email change states
  const [isChangingEmail, setIsChangingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailVerificationCode, setEmailVerificationCode] = useState("");
  const [emailCodeStep, setEmailCodeStep] = useState(false);

  // Password change states
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Update form data when user data loads
  useEffect(() => {
    if (user) {
      setFormData({
        fullName: user.fullName || "",
        position: user.position || "",
        phone: user.phone || "",
        email: user.email || "",
      });
    }
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("PUT", "/api/user", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({
        title: "Успешно",
        description: "Профиль администратора обновлен",
      });
    },
    onError: (error) => {
      toast({
        title: "Ошибка",
        description: "Не удалось обновить профиль",
        variant: "destructive",
      });
    },
  });

  const sendCodeMutation = useMutation({
    mutationFn: async (phone: string) => {
      return await apiRequest("POST", "/api/send-verification-code", { phone });
    },
    onSuccess: () => {
      setCodeStep(true);
      toast({
        title: "Код отправлен",
        description: "Проверьте SMS с кодом подтверждения",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось отправить код",
        variant: "destructive",
      });
    },
  });

  const verifyCodeMutation = useMutation({
    mutationFn: async (data: { phone: string; code: string }) => {
      return await apiRequest("POST", "/api/verify-phone-change", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      setFormData(prev => ({ ...prev, phone: newPhone }));
      setIsChangingPhone(false);
      setNewPhone("");
      setVerificationCode("");
      setCodeStep(false);
      toast({
        title: "Успешно",
        description: "Номер телефона изменен",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Неверный код подтверждения",
        variant: "destructive",
      });
    },
  });

  const sendEmailCodeMutation = useMutation({
    mutationFn: async (email: string) => {
      return await apiRequest("POST", "/api/send-email-verification-code", { email });
    },
    onSuccess: () => {
      setEmailCodeStep(true);
      toast({
        title: "Код отправлен",
        description: "Проверьте email с кодом подтверждения",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Не удалось отправить код",
        variant: "destructive",
      });
    },
  });

  const verifyEmailCodeMutation = useMutation({
    mutationFn: async (data: { email: string; code: string }) => {
      return await apiRequest("POST", "/api/verify-email-change", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      setFormData(prev => ({ ...prev, email: newEmail }));
      setIsChangingEmail(false);
      setNewEmail("");
      setEmailVerificationCode("");
      setEmailCodeStep(false);
      toast({
        title: "Успешно",
        description: "Email адрес изменен",
      });
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: "Неверный код подтверждения",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Only include fields that have values
      const dataToSubmit = Object.fromEntries(
        Object.entries(formData).filter(([_, value]) => value !== "")
      );
      updateMutation.mutate(dataToSubmit);
    } catch (error) {
      toast({
        title: "Ошибка валидации",
        description: "Проверьте правильность заполнения полей",
        variant: "destructive",
      });
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handlePhoneChange = () => {
    if (!newPhone) {
      toast({
        title: "Ошибка",
        description: "Введите новый номер телефона",
        variant: "destructive",
      });
      return;
    }
    sendCodeMutation.mutate(newPhone);
  };

  const handleVerifyCode = () => {
    if (!verificationCode) {
      toast({
        title: "Ошибка",
        description: "Введите код подтверждения",
        variant: "destructive",
      });
      return;
    }
    verifyCodeMutation.mutate({ phone: newPhone, code: verificationCode });
  };

  const cancelPhoneChange = () => {
    setIsChangingPhone(false);
    setNewPhone("");
    setVerificationCode("");
    setCodeStep(false);
  };

  const handleEmailChange = () => {
    if (!newEmail) {
      toast({
        title: "Ошибка",
        description: "Введите новый email адрес",
        variant: "destructive",
      });
      return;
    }
    sendEmailCodeMutation.mutate(newEmail);
  };

  const handleVerifyEmailCode = () => {
    if (!emailVerificationCode) {
      toast({
        title: "Ошибка",
        description: "Введите код подтверждения",
        variant: "destructive",
      });
      return;
    }
    verifyEmailCodeMutation.mutate({ email: newEmail, code: emailVerificationCode });
  };

  const cancelEmailChange = () => {
    setIsChangingEmail(false);
    setNewEmail("");
    setEmailVerificationCode("");
    setEmailCodeStep(false);
  };

  // Password change mutation
  const changePasswordMutation = useMutation({
    mutationFn: async (data: { currentPassword: string; newPassword: string }) => {
      return await apiRequest("POST", "/api/change-password", data);
    },
    onSuccess: () => {
      setIsChangingPassword(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast({
        title: "Успешно",
        description: "Пароль успешно изменен",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Ошибка",
        description: error.message || "Не удалось изменить пароль",
        variant: "destructive",
      });
    },
  });

  const handlePasswordChange = () => {
    if (!currentPassword) {
      toast({
        title: "Ошибка",
        description: "Введите текущий пароль",
        variant: "destructive",
      });
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      toast({
        title: "Ошибка",
        description: "Новый пароль должен содержать не менее 6 символов",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Ошибка",
        description: "Пароли не совпадают",
        variant: "destructive",
      });
      return;
    }

    changePasswordMutation.mutate({
      currentPassword,
      newPassword
    });
  };

  const cancelPasswordChange = () => {
    setIsChangingPassword(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };



  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Профиль администратора</h1>
        <p className="text-gray-600">Личные данные администратора клиники</p>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-2">
                ФИО
              </Label>
              <Input
                id="fullName"
                type="text"
                value={formData.fullName}
                onChange={(e) => handleChange("fullName", e.target.value)}
                className="w-full"
                required
              />
            </div>
            
            <div>
              <Label htmlFor="position" className="block text-sm font-medium text-gray-700 mb-2">
                Должность
              </Label>
              <Input
                id="position"
                type="text"
                value={formData.position}
                onChange={(e) => handleChange("position", e.target.value)}
                className="w-full"
              />
            </div>
            
            <div>
              <Label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
                Телефон
              </Label>
              <div className="flex gap-2">
                <InputMask
                  mask="+7 (999) 999-99-99"
                  value={formData.phone}
                  maskChar=" "
                  disabled
                >
                  {(inputProps: any) => (
                    <Input
                      {...inputProps}
                      id="phone"
                      type="tel"
                      className="w-full bg-gray-50"
                      placeholder="+7 (___) ___-__-__"
                      disabled
                    />
                  )}
                </InputMask>
                <Button
                  type="button"
                  onClick={() => setIsChangingPhone(true)}
                  variant="outline"
                  className="whitespace-nowrap"
                >
                  Изменить
                </Button>
              </div>
            </div>
            
            <div>
              <Label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </Label>
              <div className="flex gap-2">
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  className="w-full bg-gray-50"
                  disabled
                />
                <Button
                  type="button"
                  onClick={() => setIsChangingEmail(true)}
                  variant="outline"
                  className="whitespace-nowrap"
                >
                  Изменить
                </Button>
              </div>
            </div>
          </div>

          {/* Password Change Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                Пароль
              </Label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  value="••••••••"
                  className="w-full bg-gray-50"
                  disabled
                />
                <Button
                  type="button"
                  onClick={() => setIsChangingPassword(true)}
                  variant="outline"
                  className="whitespace-nowrap"
                >
                  Изменить
                </Button>
              </div>
            </div>
          </div>
          
          <div className="flex justify-end">
            <Button 
              type="submit" 
              className="primary-bg hover:primary-hover text-white px-6 py-2 rounded-md font-medium transition-colors duration-200"
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? "Сохранение..." : "Сохранить изменения"}
            </Button>
          </div>
        </form>
      </div>

      {/* Phone Change Modal */}
      {isChangingPhone && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md p-6 bg-white">
            <h3 className="text-lg font-semibold mb-4">Изменить номер телефона</h3>
            
            {!codeStep ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="newPhone" className="block text-sm font-medium text-gray-700 mb-2">
                    Новый номер телефона
                  </Label>
                  <InputMask
                    mask="+7 (999) 999-99-99"
                    value={newPhone}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewPhone(e.target.value)}
                    maskChar=" "
                  >
                    {(inputProps: any) => (
                      <Input
                        {...inputProps}
                        id="newPhone"
                        type="tel"
                        className="w-full"
                        placeholder="+7 (___) ___-__-__"
                      />
                    )}
                  </InputMask>
                </div>
                
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={cancelPhoneChange}>
                    Отмена
                  </Button>
                  <Button 
                    type="button" 
                    onClick={handlePhoneChange}
                    disabled={sendCodeMutation.isPending}
                    className="primary-bg hover:primary-hover text-white"
                  >
                    {sendCodeMutation.isPending ? "Отправка..." : "Получить код"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-4">
                  Код подтверждения отправлен на номер {newPhone}
                </p>
                
                <div>
                  <Label htmlFor="verificationCode" className="block text-sm font-medium text-gray-700 mb-2">
                    Код подтверждения
                  </Label>
                  <Input
                    id="verificationCode"
                    type="text"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    className="w-full"
                    placeholder="Введите код из SMS"
                    maxLength={6}
                  />
                </div>
                
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={cancelPhoneChange}>
                    Отмена
                  </Button>
                  <Button 
                    type="button" 
                    onClick={handleVerifyCode}
                    disabled={verifyCodeMutation.isPending}
                    className="primary-bg hover:primary-hover text-white"
                  >
                    {verifyCodeMutation.isPending ? "Проверка..." : "Подтвердить"}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Email Change Modal */}
      {isChangingEmail && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md p-6 bg-white">
            <h3 className="text-lg font-semibold mb-4">Изменить email адрес</h3>
            
            {!emailCodeStep ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="newEmail" className="block text-sm font-medium text-gray-700 mb-2">
                    Новый email адрес
                  </Label>
                  <Input
                    id="newEmail"
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full"
                    placeholder="example@email.com"
                  />
                </div>
                
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={cancelEmailChange}>
                    Отмена
                  </Button>
                  <Button 
                    type="button" 
                    onClick={handleEmailChange}
                    disabled={sendEmailCodeMutation.isPending}
                    className="primary-bg hover:primary-hover text-white"
                  >
                    {sendEmailCodeMutation.isPending ? "Отправка..." : "Получить код"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-600 mb-4">
                  Код подтверждения отправлен на {newEmail}
                </p>
                
                <div>
                  <Label htmlFor="emailVerificationCode" className="block text-sm font-medium text-gray-700 mb-2">
                    Код подтверждения
                  </Label>
                  <Input
                    id="emailVerificationCode"
                    type="text"
                    value={emailVerificationCode}
                    onChange={(e) => setEmailVerificationCode(e.target.value)}
                    className="w-full"
                    placeholder="Введите код из email"
                    maxLength={6}
                  />
                </div>
                
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={cancelEmailChange}>
                    Отмена
                  </Button>
                  <Button 
                    type="button" 
                    onClick={handleVerifyEmailCode}
                    disabled={verifyEmailCodeMutation.isPending}
                    className="primary-bg hover:primary-hover text-white"
                  >
                    {verifyEmailCodeMutation.isPending ? "Проверка..." : "Подтвердить"}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Password Change Modal */}
      {isChangingPassword && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md p-6 bg-white">
            <h3 className="text-lg font-semibold mb-4">Изменить пароль</h3>
            
            <div className="space-y-4">
              <div>
                <Label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700 mb-2">
                  Текущий пароль
                </Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full"
                  placeholder="Введите текущий пароль"
                />
              </div>
              
              <div>
                <Label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 mb-2">
                  Новый пароль
                </Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full"
                  placeholder="Введите новый пароль (минимум 6 символов)"
                />
              </div>
              
              <div>
                <Label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
                  Подтвердите новый пароль
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full"
                  placeholder="Повторите новый пароль"
                />
              </div>
              
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={cancelPasswordChange}>
                  Отмена
                </Button>
                <Button 
                  type="button" 
                  onClick={handlePasswordChange}
                  disabled={changePasswordMutation.isPending}
                  className="primary-bg hover:primary-hover text-white"
                >
                  {changePasswordMutation.isPending ? "Изменение..." : "Изменить пароль"}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
