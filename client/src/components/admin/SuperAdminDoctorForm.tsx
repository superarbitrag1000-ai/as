import { useState, useRef } from 'react';
import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ArrowLeft, Upload } from 'lucide-react';
import { ProfessionalDevelopment } from '@/types';
import { AsyncFileUpload } from '@/components/upload/AsyncFileUpload';

// Схема валидации врача (синхронизирована с обычной формой)
const doctorSchema = z.object({
  clinicId: z.string().min(1, 'Выберите клинику'),
  firstName: z.string().min(1, 'Имя обязательно'),
  lastName: z.string().min(1, 'Фамилия обязательна'),
  middleName: z.string().optional(),
  specialties: z.array(z.string()).min(1, 'Добавьте хотя бы одну специальность'),
  practiceStartYear: z.coerce.number().min(1950, 'Год должен быть не менее 1950').max(new Date().getFullYear(), 'Год не может быть в будущем'),
  qualification: z.string().optional(),
  academicDegree: z.string().optional(),
  consultationPrice: z.string().optional(),
  operationProfiles: z.array(z.string()).optional(),
  photoUrl: z.string().optional(),
});

// Константы для специальностей
const SPECIALTIES_OPTIONS = [
  'Пластический хирург',
  'Реконструктивно-пластический хирург'
];

// Константы для квалификаций (точно как в обычной форме)
const QUALIFICATION_OPTIONS = [
  'Вторая категория',
  'Первая категория', 
  'Высшая категория'
];

// Константы для ученых степеней (точно как в обычной форме)
const ACADEMIC_DEGREE_OPTIONS = [
  'Кандидат медицинских наук',
  'Доктор медицинских наук'
];

// Структура операций по категориям (как в обычной форме)
const operationCategories = {
  "Пластика груди": [
    "Увеличение груди (Аугментационная маммопластика)",
    "Уменьшение груди (Редукционная маммопластика)",
    "Подтяжка груди (Мастопексия)",
    "Гинекомастия",
    "Коррекция асимметрии груди",
    "Восстановление груди"
  ],
  "Пластика тела": [
    "Абдоминопластика",
    "Липомоделирование",
    "Подтяжка плеч (Брахиопластика)",
    "Подтяжка бедер (Феморопластика)",
    "Аутодермопластика (пересадка кожи)",
    "Глютеопластика"
  ],
  "Пластика лица": [
    "Хейлопластика",
    "Ринопластика",
    "Блефаропластика",
    "Отопластика",
    "Подтяжка лица",
    "Эндоскопическая подтяжка лица",
    "Платизмопластика (Подтяжка шеи)",
    "Септопластика"
  ],
  "Интимная пластика": [
    "Лазерное омоложение",
    "Удаление рубцов",
    "Лабиоопластика",
    "Вагинопластика",
    "Гименопластика",
    "Клиторопластика",
    "Удаление шрамов"
  ],
  "Липофилинг": [
    "Липомоделирование живота",
    "Липофилинг груди",
    "Липомоделирование спины",
    "Липофилинг ягодиц (Фэтграфтинг)",
    "Липомоделирование талии",
    "Липофилинг рук",
    "Липофилинг голеней",
    "Липофилинг лица",
    "Липофилинг спины",
    "Липофилинг талии",
    "Липофилинг лба",
    "Липофилинг век",
    "Липофилинг губ"
  ],
  "Липосакция": [
    "Липосакция живота",
    "Липосакция ног",
    "Липосакция галифе",
    "Липосакция холки",
    "Липосакция талии",
    "Липосакция плеч",
    "Липосакция колен",
    "Липосакция бедра",
    "Липосакция лобковой зоны",
    "Липосакция рук",
    "Липосакция спины",
    "Липосакция шеи",
    "Липосакция ягодиц",
    "Липосакция подбородка",
    "Липосакция лица"
  ]
};

type DoctorFormData = z.infer<typeof doctorSchema>;

interface SuperAdminDoctorFormProps {
  onCancel: () => void;
  onSuccess: () => void;
  doctorId?: string; // Для редактирования
}

export default function SuperAdminDoctorForm({ onCancel, onSuccess, doctorId }: SuperAdminDoctorFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);
  
  // Refs для якорения к полям при ошибках валидации
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const clinicSelectRef = useRef<HTMLSelectElement>(null);
  const specialtiesRef = useRef<HTMLDivElement>(null);
  const practiceStartYearRef = useRef<HTMLInputElement>(null);
  
  // Состояния для образования и опыта работы
  const [workExperience, setWorkExperience] = useState<any[]>([]);
  const [education, setEducation] = useState<any[]>([]);
  const [professionalDevelopment, setProfessionalDevelopment] = useState<ProfessionalDevelopment[]>([]);
  const [newWorkExp, setNewWorkExp] = useState({
    institution: '',
    period: '',
    position: ''
  });
  const [newEducation, setNewEducation] = useState({
    institution: '',
    year: '',
    specialty: '',
    description: ''
  });
  const [newProfDev, setNewProfDev] = useState({
    institution: '',
    period: '',
    title: '',
    description: ''
  });
  
  // Состояния для редактирования
  const [editingEducation, setEditingEducation] = useState<{ [key: number]: boolean }>({});
  const [editingWorkExp, setEditingWorkExp] = useState<{ [key: number]: boolean }>({});
  const [editingProfDev, setEditingProfDev] = useState<{ [key: number]: boolean }>({});
  
  // Состояния для редактируемых значений
  const [editedEducation, setEditedEducation] = useState<{ [key: number]: any }>({});
  const [editedWorkExp, setEditedWorkExp] = useState<{ [key: number]: any }>({});
  const [editedProfDev, setEditedProfDev] = useState<{ [key: number]: any }>({})
  
  // Состояния для операционных профилей
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedOperation, setSelectedOperation] = useState<string>("");
  const isEdit = !!doctorId;

  // Получаем список клиник
  const { data: clinics = [], isLoading: loadingClinics } = useQuery({
    queryKey: ['/api/admin/clinics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/clinics');
      return await response.json();
    },
  });

  // Получаем данные врача для редактирования
  const { data: doctorData, isLoading: loadingDoctor } = useQuery({
    queryKey: ['/api/admin/doctor', doctorId],
    queryFn: async () => {
      if (!doctorId) return null;
      const response = await fetch(`/api/admin/doctor/${doctorId}`);
      return await response.json();
    },
    enabled: !!doctorId,
    staleTime: 10000, // Увеличиваем время кеша
    refetchOnWindowFocus: false, // Отключаем перезагрузку при фокусе
  });

  const form = useForm<DoctorFormData>({
    resolver: zodResolver(doctorSchema),
    defaultValues: {
      clinicId: '',
      firstName: '',
      lastName: '',
      middleName: '',
      specialties: [],
      practiceStartYear: undefined,
      qualification: '',
      academicDegree: '',
      consultationPrice: '',
      operationProfiles: [],
      photoUrl: '',
    },
  });

  const { setValue } = form;

  // Заполняем форму данными врача при редактировании
  const [formInitialized, setFormInitialized] = React.useState(false);
  React.useEffect(() => {
    if (doctorData && isEdit && !formInitialized) {
      form.reset({
        clinicId: doctorData.clinicId || '',
        firstName: doctorData.firstName || '',
        lastName: doctorData.lastName || '',
        middleName: doctorData.middleName || '',
        specialties: Array.isArray(doctorData.specialties) ? doctorData.specialties : [],
        practiceStartYear: doctorData.practiceStartYear || undefined,
        qualification: doctorData.qualification || '',
        academicDegree: doctorData.academicDegree || '',
        consultationPrice: doctorData.consultationPrice ? String(doctorData.consultationPrice).replace('.00', '') : '',
        operationProfiles: Array.isArray(doctorData.treatmentProfiles) ? doctorData.treatmentProfiles : [],
        photoUrl: doctorData.photoUrl || '',
      });
      if (doctorData.photoUrl) {
        setPhotoPreview(doctorData.photoUrl);
      }
      
      // Заполняем образование и опыт работы
      if (doctorData.education) {
        setEducation(Array.isArray(doctorData.education) ? doctorData.education : []);
      }
      if (doctorData.workExperience) {
        setWorkExperience(Array.isArray(doctorData.workExperience) ? doctorData.workExperience : []);
      }
      if (doctorData.professionalDevelopment) {
        setProfessionalDevelopment(Array.isArray(doctorData.professionalDevelopment) ? doctorData.professionalDevelopment : []);
      }
      
      setRemovedPhoto(false);
      setFormInitialized(true);
    }
  }, [doctorData, isEdit, form, formInitialized]);

  // Мутация для создания/обновления врача
  const saveMutation = useMutation({
    mutationFn: async (data: DoctorFormData) => {
      const formData = new FormData();
      
      // Добавляем все текстовые поля (включая пустые строки для правильного удаления данных)
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (Array.isArray(value)) {
            // Для массивов добавляем как JSON строку
            formData.append(key, JSON.stringify(value));
          } else {
            formData.append(key, value.toString());
          }
        }
      });
      
      // Добавляем operationProfiles как treatmentProfiles для совместимости с сервером
      if (data.operationProfiles && data.operationProfiles.length > 0) {
        formData.append('treatmentProfiles', JSON.stringify(data.operationProfiles));
      }
      
      // Добавляем данные об образовании и опыте работы (всегда отправляем, даже если пустые массивы)
      formData.append('education', JSON.stringify(education));
      console.log('📚 Образование добавлено в FormData:', education);
      
      formData.append('workExperience', JSON.stringify(workExperience));
      console.log('💼 Опыт работы добавлен в FormData:', workExperience);
      
      formData.append('professionalDevelopment', JSON.stringify(professionalDevelopment));
      console.log('🎓 Профессиональное развитие добавлено в FormData:', professionalDevelopment);
      
      // Обработка файлов теперь через AsyncFileUpload
      
      // Флаг удаления фото
      if (removedPhoto) {
        formData.append('removePhoto', 'true');
      }
      
      const url = isEdit 
        ? `/api/admin/doctors/${doctorId}`
        : '/api/admin/doctors';
      const method = isEdit ? 'PUT' : 'POST';
      
      console.log('🚀 Отправка запроса врача:', {
        url,
        method,
        formDataKeys: Array.from(formData.keys()),
        practiceStartYear: data.practiceStartYear,
        allFormData: data
      });

      const response = await fetch(url, {
        method: method,
        body: formData
      });
      
      console.log('📥 Ответ сервера:', {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Ошибка сервера:', errorText);
        throw new Error(`Failed to ${isEdit ? 'update' : 'create'} doctor: ${errorText}`);
      }
      
      const result = await response.json();
      console.log('✅ Успешный ответ:', result);
      return result;
    },
    onSuccess: () => {
      toast({
        title: 'Успешно',
        description: isEdit ? 'Врач обновлён' : 'Врач создан',
      });
      // Инвалидируем кеши супер-админа
      queryClient.invalidateQueries({ queryKey: ['/api/admin/all-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/doctors'] });
      
      // Инвалидируем кеши обычного интерфейса клиники
      if (isEdit && doctorId) {
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctorId, 'education'] });
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctorId, 'work-experience'] });
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctorId, 'professional-development'] });
        queryClient.invalidateQueries({ queryKey: ['/api/admin/doctor', doctorId] });
      }
      
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: 'Ошибка',
        description: error.message || `Не удалось ${isEdit ? 'обновить' : 'создать'} врача`,
        variant: 'destructive',
      });
    },
  });

  // Функции для управления операционными профилями
  const addOperationProfile = () => {
    if (selectedOperation) {
      const currentProfiles = form.getValues('operationProfiles') || [];
      if (!currentProfiles.includes(selectedOperation)) {
        form.setValue('operationProfiles', [...currentProfiles, selectedOperation]);
        setSelectedOperation('');
        setSelectedCategory('');
      }
    }
  };

  const removeOperationProfile = (profile: string) => {
    const currentProfiles = form.getValues('operationProfiles') || [];
    form.setValue('operationProfiles', currentProfiles.filter(p => p !== profile));
  };

  // Функции для образования (синхронизировано с обычной формой)
  const addEducation = () => {
    if (newEducation.institution && newEducation.year && newEducation.specialty) {
      const newEdu = { ...newEducation, id: Date.now().toString() };
      setEducation([...education, newEdu]);
      setNewEducation({ institution: '', year: '', specialty: '', description: '' });
      console.log('📚 Добавлено образование:', newEdu);
    }
  };

  const removeEducation = (index: number, edu: any) => {
    setEducation(education.filter((_, i) => i !== index));
    console.log('🗑️ Удалено образование:', edu);
  };

  // Функции для опыта работы (синхронизировано с обычной формой)
  const addWorkExperience = () => {
    if (newWorkExp.institution && newWorkExp.period && newWorkExp.position) {
      const newWork = { ...newWorkExp, id: Date.now().toString() };
      setWorkExperience([...workExperience, newWork]);
      setNewWorkExp({ institution: '', period: '', position: '' });
      console.log('💼 Добавлен опыт работы:', newWork);
    }
  };

  const removeWorkExperience = (index: number, exp: any) => {
    setWorkExperience(workExperience.filter((_, i) => i !== index));
    console.log('🗑️ Удален опыт работы:', exp);
  };

  // Функции для профессионального развития (синхронизировано с обычной формой)
  const addProfessionalDevelopment = () => {
    if (newProfDev.institution && newProfDev.period && newProfDev.title) {
      const newProfDevItem = { ...newProfDev, id: Date.now().toString() };
      setProfessionalDevelopment([...professionalDevelopment, newProfDevItem]);
      setNewProfDev({ institution: '', period: '', title: '', description: '' });
      console.log('🎓 Добавлено профессиональное развитие:', newProfDevItem);
    }
  };

  const removeProfessionalDevelopment = (index: number, profDev: ProfessionalDevelopment) => {
    setProfessionalDevelopment(professionalDevelopment.filter((_, i) => i !== index));
    console.log('🗑️ Удалено профессиональное развитие:', profDev);
  };

  // Функции для редактирования образования
  const startEditEducation = (index: number) => {
    setEditingEducation({ ...editingEducation, [index]: true });
    setEditedEducation({ ...editedEducation, [index]: { ...education[index] } });
  };

  const cancelEditEducation = (index: number) => {
    setEditingEducation({ ...editingEducation, [index]: false });
    setEditedEducation({ ...editedEducation, [index]: null });
  };

  const saveEditEducation = (index: number) => {
    const editedEdu = editedEducation[index];
    if (editedEdu) {
      // Локальное сохранение изменений
      const newEducation = [...education];
      newEducation[index] = editedEdu;
      setEducation(newEducation);
      setEditingEducation({ ...editingEducation, [index]: false });
      setEditedEducation({ ...editedEducation, [index]: null });
      toast({ title: 'Успешно', description: 'Изменения сохранены локально' });
    }
  };

  // Функции для редактирования опыта работы  
  const startEditWorkExp = (index: number) => {
    setEditingWorkExp({ ...editingWorkExp, [index]: true });
    setEditedWorkExp({ ...editedWorkExp, [index]: { ...workExperience[index] } });
  };

  const cancelEditWorkExp = (index: number) => {
    setEditingWorkExp({ ...editingWorkExp, [index]: false });
    setEditedWorkExp({ ...editedWorkExp, [index]: null });
  };

  const saveEditWorkExp = (index: number) => {
    const editedExp = editedWorkExp[index];
    if (editedExp) {
      // Локальное сохранение изменений
      const newWorkExp = [...workExperience];
      newWorkExp[index] = editedExp;
      setWorkExperience(newWorkExp);
      setEditingWorkExp({ ...editingWorkExp, [index]: false });
      setEditedWorkExp({ ...editedWorkExp, [index]: null });
      toast({ title: 'Успешно', description: 'Изменения сохранены локально' });
    }
  };

  // Функции для редактирования профессионального развития
  const startEditProfDev = (index: number) => {
    setEditingProfDev({ ...editingProfDev, [index]: true });
    setEditedProfDev({ ...editedProfDev, [index]: { ...professionalDevelopment[index] } });
  };

  const cancelEditProfDev = (index: number) => {
    setEditingProfDev({ ...editingProfDev, [index]: false });
    setEditedProfDev({ ...editedProfDev, [index]: null });
  };

  const saveEditProfDev = (index: number) => {
    const editedDev = editedProfDev[index];
    if (editedDev) {
      // Локальное сохранение изменений
      const newProfDev = [...professionalDevelopment];
      newProfDev[index] = editedDev;
      setProfessionalDevelopment(newProfDev);
      setEditingProfDev({ ...editingProfDev, [index]: false });
      setEditedProfDev({ ...editedProfDev, [index]: null });
      toast({ title: 'Успешно', description: 'Изменения сохранены локально' });
    }
  };

  // Старые обработчики фото удалены - используем AsyncFileUpload

  // Обработчики асинхронной загрузки фото
  const handlePhotoUploadComplete = (result: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }) => {
    console.log('Фото врача загружено (SuperAdmin):', result);
    const fullPhotoUrl = result.fileUrl.startsWith('/') ? result.fileUrl : `/${result.fileUrl}`;
    setUploadedPhotoUrl(fullPhotoUrl);
    setPhotoPreview(fullPhotoUrl);
    setRemovedPhoto(false);
    // Обновляем данные формы для сохранения
    setValue('photoUrl', fullPhotoUrl);
    toast({
      title: "Фото загружено",
      description: "Фото врача успешно загружено",
    });
  };

  const handlePhotoUploadError = (error: string) => {
    toast({
      title: "Ошибка загрузки фото",
      description: error,
      variant: "destructive"
    });
  };

  const handlePhotoRemove = () => {
    setPhotoPreview(null);
    setUploadedPhotoUrl(null);
    setRemovedPhoto(true);
    setValue('photoUrl', '');
  };

  // Функция скроллинга к полю с ошибкой (как в обычной форме)
  const scrollToField = (fieldName: string) => {
    setTimeout(() => {
      switch (fieldName) {
        case 'firstName':
          firstNameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstNameRef.current?.focus();
          break;
        case 'lastName':
          lastNameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          lastNameRef.current?.focus();
          break;
        case 'clinicId':
          clinicSelectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          clinicSelectRef.current?.focus();
          break;
        case 'specialties':
          specialtiesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          break;
        case 'practiceStartYear':
          practiceStartYearRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          practiceStartYearRef.current?.focus();
          break;
      }
    }, 100);
  };

  // Валидация формы (точно как в обычной форме)
  const validateForm = () => {
    const formValues = form.getValues();
    const errors: Record<string, string> = {};
    let firstErrorField = '';
    
    // Обязательные поля
    if (!formValues.firstName?.trim()) {
      errors.firstName = "Имя врача обязательно";
      if (!firstErrorField) firstErrorField = 'firstName';
    } else if (formValues.firstName.length < 2) {
      errors.firstName = "Имя должно содержать минимум 2 символа";
      if (!firstErrorField) firstErrorField = 'firstName';
    }
    
    if (!formValues.lastName?.trim()) {
      errors.lastName = "Фамилия врача обязательна";
      if (!firstErrorField) firstErrorField = 'lastName';
    } else if (formValues.lastName.length < 2) {
      errors.lastName = "Фамилия должна содержать минимум 2 символа";
      if (!firstErrorField) firstErrorField = 'lastName';
    }
    
    if (!formValues.clinicId) {
      errors.clinicId = "Выберите клинику";
      if (!firstErrorField) firstErrorField = 'clinicId';
    }
    
    if (!formValues.specialties || formValues.specialties.length === 0) {
      errors.specialties = "Добавьте хотя бы одну специальность";
      if (!firstErrorField) firstErrorField = 'specialties';
    }
    
    // Валидация года начала практики - обязательное поле
    const currentYear = new Date().getFullYear();
    if (!formValues.practiceStartYear || !formValues.practiceStartYear.toString().trim()) {
      errors.practiceStartYear = "Год начала практики обязателен";
      if (!firstErrorField) firstErrorField = 'practiceStartYear';
    } else if (formValues.practiceStartYear < 1950 || formValues.practiceStartYear > currentYear) {
      errors.practiceStartYear = `Год должен быть между 1950 и ${currentYear}`;
      if (!firstErrorField) firstErrorField = 'practiceStartYear';
    }
    
    // Устанавливаем ошибки в форму
    Object.entries(errors).forEach(([field, message]) => {
      form.setError(field as any, { message });
    });
    
    // Якорение к первому полю с ошибкой
    if (firstErrorField) {
      scrollToField(firstErrorField);
    }
    
    return Object.keys(errors).length === 0;
  };

  // Программная валидация с якорением к полям
  const validateAndSubmit = () => {
    if (!validateForm()) {
      return;
    }

    // Если все валидации прошли успешно, отправляем форму
    const formValues = form.getValues();
    console.log('📋 SuperAdmin Doctor Form Submit Data:', formValues);
    console.log('🎯 Practice Start Year:', formValues.practiceStartYear, 'Type:', typeof formValues.practiceStartYear);
    saveMutation.mutate(formValues);
  };

  const onSubmit = (data: DoctorFormData) => {
    validateAndSubmit();
  };

  if (loadingDoctor && isEdit) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mb-6"></div>
          <div className="space-y-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-10 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Заголовок с кнопкой возврата */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="outline"
            onClick={onCancel}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Назад к списку</span>
          </Button>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {isEdit ? 'Редактирование врача' : 'Создание нового врача'}
            </h2>
            <p className="text-gray-600">
              {isEdit ? 'Обновите информацию о враче' : 'Заполните информацию о новом враче'}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Основная информация */}
        <Card>
          <CardHeader>
            <CardTitle>Основная информация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Клиника */}
            <div>
              <Label htmlFor="clinicId">Клиника *</Label>
              {loadingClinics ? (
                <div className="text-sm text-gray-500">Загрузка клиник...</div>
              ) : (
                <Select value={form.watch('clinicId')} onValueChange={(value) => form.setValue('clinicId', value)}>
                  <SelectTrigger ref={clinicSelectRef}>
                    <SelectValue placeholder="Выберите клинику" />
                  </SelectTrigger>
                  <SelectContent>
                    {clinics.map((clinic: any) => (
                      <SelectItem key={clinic.id} value={clinic.id}>
                        {clinic.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {form.formState.errors.clinicId && (
                <p className="text-sm text-red-600">{form.formState.errors.clinicId.message}</p>
              )}
            </div>

            {/* ФИО раздельно */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="lastName">Фамилия *</Label>
                <Input
                  id="lastName"
                  ref={lastNameRef}
                  {...form.register('lastName')}
                  placeholder="Иванов"
                />
                {form.formState.errors.lastName && (
                  <p className="text-sm text-red-600">{form.formState.errors.lastName.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="firstName">Имя *</Label>
                <Input
                  id="firstName"
                  ref={firstNameRef}
                  {...form.register('firstName')}
                  placeholder="Иван"
                />
                {form.formState.errors.firstName && (
                  <p className="text-sm text-red-600">{form.formState.errors.firstName.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="middleName">Отчество</Label>
                <Input
                  id="middleName"
                  {...form.register('middleName')}
                  placeholder="Иванович"
                />
              </div>
            </div>

            {/* Специальности (точно как в обычной форме) */}
            <div>
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                Специальности *
              </Label>
              <div ref={specialtiesRef} className="space-y-2">
                {/* Предустановленные специальности */}
                <div className="flex flex-wrap gap-2 mb-3">
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm"
                    onClick={() => {
                      const specialty = "Пластический хирург";
                      const currentSpecialties = form.getValues('specialties');
                      if (!currentSpecialties.includes(specialty)) {
                        form.setValue('specialties', [...currentSpecialties, specialty]);
                      }
                    }}
                    className={form.watch('specialties').includes("Пластический хирург") ? "bg-blue-100 border-blue-300" : ""}
                  >
                    Пластический хирург
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm"
                    onClick={() => {
                      const specialty = "Реконструктивно-пластический хирург";
                      const currentSpecialties = form.getValues('specialties');
                      if (!currentSpecialties.includes(specialty)) {
                        form.setValue('specialties', [...currentSpecialties, specialty]);
                      }
                    }}
                    className={form.watch('specialties').includes("Реконструктивно-пластический хирург") ? "bg-blue-100 border-blue-300" : ""}
                  >
                    Реконструктивно-пластический хирург
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {form.watch('specialties').map((specialty, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-[var(--primary-light)] primary-text"
                    >
                      {specialty}
                      <button
                        type="button"
                        onClick={() => {
                          const currentSpecialties = form.getValues('specialties');
                          form.setValue('specialties', currentSpecialties.filter(s => s !== specialty));
                        }}
                        className="ml-2 text-red-500 hover:text-red-700"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                {form.formState.errors.specialties && (
                  <p className="text-red-500 text-sm mt-1">{form.formState.errors.specialties.message}</p>
                )}
              </div>
            </div>

            {/* Остальные поля */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="practiceStartYear">Год начала практики</Label>
                <Input
                  id="practiceStartYear"
                  ref={practiceStartYearRef}
                  type="number"
                  min="1950"
                  max={new Date().getFullYear()}
                  {...form.register('practiceStartYear')}
                  placeholder="например, 2010"
                />
                {form.formState.errors.practiceStartYear && (
                  <p className="text-sm text-red-600">{form.formState.errors.practiceStartYear.message}</p>
                )}
              </div>
              
              <div>
                <Label htmlFor="consultationPrice">Цена консультации (руб.)</Label>
                <Input
                  id="consultationPrice"
                  type="number"
                  min="0"
                  {...form.register('consultationPrice')}
                  placeholder="3000"
                />
                {form.formState.errors.consultationPrice && (
                  <p className="text-sm text-red-600">{form.formState.errors.consultationPrice.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="qualification">Квалификация</Label>
                <Select value={form.watch('qualification')} onValueChange={(value) => form.setValue('qualification', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите квалификацию" />
                  </SelectTrigger>
                  <SelectContent>
                    {QUALIFICATION_OPTIONS.map((qualification) => (
                      <SelectItem key={qualification} value={qualification}>
                        {qualification}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="academicDegree">Ученая степень</Label>
                <Select value={form.watch('academicDegree')} onValueChange={(value) => form.setValue('academicDegree', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите ученую степень" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACADEMIC_DEGREE_OPTIONS.map((degree) => (
                      <SelectItem key={degree} value={degree}>
                        {degree}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Фотография врача */}
            <div>
              <Label htmlFor="doctor-photo">Фото врача (необязательно)</Label>
              <div className="space-y-3">
                {photoPreview && (
                  <div className="relative w-32 h-32">
                    <img
                      src={photoPreview}
                      alt="Предпросмотр фото"
                      className="w-full h-full object-cover rounded-lg border"
                    />
                    <button
                      type="button"
                      onClick={handlePhotoRemove}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600 transition-colors"
                      title="Удалить фото"
                    >
                      ×
                    </button>
                  </div>
                )}
                
                <AsyncFileUpload
                  fileType="doctorPhoto"
                  userId="current_user"
                  clinicId="default"
                  onComplete={handlePhotoUploadComplete}
                  onError={handlePhotoUploadError}
                />
              </div>
            </div>

            {/* Основные категории операций (точно как в обычной форме) */}
            <div className="space-y-4">
              {/* Category Checkboxes */}
              <div>
                <Label className="block text-sm font-medium text-gray-700 mb-3">
                  Основные категории операций
                </Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {Object.keys(operationCategories).map((category) => (
                    <div key={category} className="flex items-center space-x-2">
                      <Checkbox
                        id={`category-${category}`}
                        checked={(form.watch('operationProfiles') || []).includes(category)}
                        onCheckedChange={(checked) => {
                          const currentProfiles = form.getValues('operationProfiles') || [];
                          if (checked) {
                            if (!currentProfiles.includes(category)) {
                              form.setValue('operationProfiles', [...currentProfiles, category]);
                            }
                          } else {
                            form.setValue('operationProfiles', currentProfiles.filter(p => p !== category));
                          }
                        }}
                      />
                      <Label htmlFor={`category-${category}`} className="text-sm font-medium cursor-pointer">
                        {category}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Specific Operations */}
              {Object.entries(operationCategories).map(([category, operations]) => (
                <div key={category} className="border rounded-lg p-4">
                  <Label className="block text-sm font-medium text-gray-700 mb-3">
                    {category} - конкретные операции
                  </Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {operations.map((operation) => (
                      <div key={operation} className="flex items-center space-x-2">
                        <Checkbox
                          id={`operation-${operation}`}
                          checked={(form.watch('operationProfiles') || []).includes(operation)}
                          onCheckedChange={(checked) => {
                            const currentProfiles = form.getValues('operationProfiles') || [];
                            if (checked) {
                              if (!currentProfiles.includes(operation)) {
                                form.setValue('operationProfiles', [...currentProfiles, operation]);
                              }
                            } else {
                              form.setValue('operationProfiles', currentProfiles.filter(p => p !== operation));
                            }
                          }}
                        />
                        <Label htmlFor={`operation-${operation}`} className="text-sm cursor-pointer">
                          {operation}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              
              {/* Selected Operations Display */}
              {(form.watch('operationProfiles') || []).length > 0 && (
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Выбранные операции ({(form.watch('operationProfiles') || []).length})
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {(form.watch('operationProfiles') || []).map((profile, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
                      >
                        {profile}
                        <button
                          type="button"
                          onClick={() => {
                            const currentProfiles = form.getValues('operationProfiles') || [];
                            form.setValue('operationProfiles', currentProfiles.filter(p => p !== profile));
                          }}
                          className="ml-2 text-red-500 hover:text-red-700"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>



        {/* Образование */}
        <Card>
          <CardHeader>
            <CardTitle>Образование</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="newEducationInstitution">Учебное заведение</Label>
                <Input
                  id="newEducationInstitution"
                  value={newEducation.institution}
                  onChange={(e) => setNewEducation({ ...newEducation, institution: e.target.value })}
                  placeholder="Название учебного заведения"
                />
              </div>
              
              <div>
                <Label htmlFor="newEducationYear">Год окончания</Label>
                <Input
                  id="newEducationYear"
                  value={newEducation.year}
                  onChange={(e) => setNewEducation({ ...newEducation, year: e.target.value })}
                  placeholder="2020"
                />
              </div>
              
              <div>
                <Label htmlFor="newEducationSpecialty">Специальность</Label>
                <Input
                  id="newEducationSpecialty"
                  value={newEducation.specialty}
                  onChange={(e) => setNewEducation({ ...newEducation, specialty: e.target.value })}
                  placeholder="Лечебное дело"
                />
              </div>
              
              <div>
                <Label htmlFor="newEducationDescription">Описание</Label>
                <Input
                  id="newEducationDescription"
                  value={newEducation.description}
                  onChange={(e) => setNewEducation({ ...newEducation, description: e.target.value })}
                  placeholder="Базовое образование, Интернатура"
                />
              </div>
            </div>
            
            <Button type="button" onClick={addEducation} variant="outline">
              Добавить образование
            </Button>
            
            {education.length > 0 && (
              <div className="space-y-3">
                <Label className="text-sm text-gray-600">Добавленное образование:</Label>
                {education.map((edu, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    {editingEducation[index] ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <Label>Учебное заведение</Label>
                            <Input
                              value={editedEducation[index]?.institution || ''}
                              onChange={(e) => setEditedEducation({
                                ...editedEducation,
                                [index]: { ...editedEducation[index], institution: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Год окончания</Label>
                            <Input
                              value={editedEducation[index]?.year || ''}
                              onChange={(e) => setEditedEducation({
                                ...editedEducation,
                                [index]: { ...editedEducation[index], year: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Специальность</Label>
                            <Input
                              value={editedEducation[index]?.specialty || ''}
                              onChange={(e) => setEditedEducation({
                                ...editedEducation,
                                [index]: { ...editedEducation[index], specialty: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Описание</Label>
                            <Input
                              value={editedEducation[index]?.description || ''}
                              onChange={(e) => setEditedEducation({
                                ...editedEducation,
                                [index]: { ...editedEducation[index], description: e.target.value }
                              })}
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => saveEditEducation(index)}
                            className="bg-green-600 hover:bg-green-700 text-white"
                          >
                            Сохранить
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => cancelEditEducation(index)}
                          >
                            Отменить
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">{edu.institution}</div>
                          <div className="text-sm text-gray-600">{edu.specialty} ({edu.year})</div>
                          {edu.description && <div className="text-sm text-gray-500 mt-1">{edu.description}</div>}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => startEditEducation(index)}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            Редактировать
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeEducation(index, edu)}
                            className="text-red-600 hover:text-red-800"
                          >
                            Удалить
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Опыт работы */}
        <Card>
          <CardHeader>
            <CardTitle>Опыт работы</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="newWorkInstitution">Место работы</Label>
                <Input
                  id="newWorkInstitution"
                  value={newWorkExp.institution}
                  onChange={(e) => setNewWorkExp({ ...newWorkExp, institution: e.target.value })}
                  placeholder="Название клиники/больницы"
                />
              </div>
              
              <div>
                <Label htmlFor="newWorkPeriod">Период работы</Label>
                <Input
                  id="newWorkPeriod"
                  value={newWorkExp.period}
                  onChange={(e) => setNewWorkExp({ ...newWorkExp, period: e.target.value })}
                  placeholder="2018-2022"
                />
              </div>
              
              <div>
                <Label htmlFor="newWorkPosition">Должность</Label>
                <Input
                  id="newWorkPosition"
                  value={newWorkExp.position}
                  onChange={(e) => setNewWorkExp({ ...newWorkExp, position: e.target.value })}
                  placeholder="Пластический хирург"
                />
              </div>
            </div>
            
            <Button type="button" onClick={addWorkExperience} variant="outline">
              Добавить опыт работы
            </Button>
            
            {workExperience.length > 0 && (
              <div className="space-y-3">
                <Label className="text-sm text-gray-600">Добавленный опыт работы:</Label>
                {workExperience.map((exp, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    {editingWorkExp[index] ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <Label>Место работы</Label>
                            <Input
                              value={editedWorkExp[index]?.institution || ''}
                              onChange={(e) => setEditedWorkExp({
                                ...editedWorkExp,
                                [index]: { ...editedWorkExp[index], institution: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Период работы</Label>
                            <Input
                              value={editedWorkExp[index]?.period || ''}
                              onChange={(e) => setEditedWorkExp({
                                ...editedWorkExp,
                                [index]: { ...editedWorkExp[index], period: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Должность</Label>
                            <Input
                              value={editedWorkExp[index]?.position || ''}
                              onChange={(e) => setEditedWorkExp({
                                ...editedWorkExp,
                                [index]: { ...editedWorkExp[index], position: e.target.value }
                              })}
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => saveEditWorkExp(index)}
                            className="bg-green-600 hover:bg-green-700 text-white"
                          >
                            Сохранить
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => cancelEditWorkExp(index)}
                          >
                            Отменить
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">{exp.institution}</div>
                          <div className="text-sm text-gray-600">{exp.position} ({exp.period})</div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => startEditWorkExp(index)}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            Редактировать
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeWorkExperience(index, exp)}
                            className="text-red-600 hover:text-red-800"
                          >
                            Удалить
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Профессиональное развитие */}
        <Card>
          <CardHeader>
            <CardTitle>Повышение квалификации / Курсы</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="newProfDevInstitution">Учебное заведение / Организация</Label>
                <Input
                  id="newProfDevInstitution"
                  value={newProfDev.institution}
                  onChange={(e) => setNewProfDev({ ...newProfDev, institution: e.target.value })}
                  placeholder="Название учебного заведения или организации"
                />
              </div>
              
              <div>
                <Label htmlFor="newProfDevPeriod">Период обучения</Label>
                <Input
                  id="newProfDevPeriod"
                  value={newProfDev.period}
                  onChange={(e) => setNewProfDev({ ...newProfDev, period: e.target.value })}
                  placeholder="2023 год, 2022-2023, июнь 2023"
                />
              </div>
              
              <div>
                <Label htmlFor="newProfDevTitle">Название курса / программы</Label>
                <Input
                  id="newProfDevTitle"
                  value={newProfDev.title}
                  onChange={(e) => setNewProfDev({ ...newProfDev, title: e.target.value })}
                  placeholder="Повышение квалификации по пластической хирургии"
                />
              </div>
              
              <div>
                <Label htmlFor="newProfDevDescription">Описание (опционально)</Label>
                <Input
                  id="newProfDevDescription"
                  value={newProfDev.description}
                  onChange={(e) => setNewProfDev({ ...newProfDev, description: e.target.value })}
                  placeholder="Дополнительная информация о курсе"
                />
              </div>
            </div>
            
            <Button type="button" onClick={addProfessionalDevelopment} variant="outline">
              Добавить курс
            </Button>
            
            {professionalDevelopment.length > 0 && (
              <div className="space-y-3">
                <Label className="text-sm text-gray-600">Добавленные курсы:</Label>
                {professionalDevelopment.map((profDev, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg">
                    {editingProfDev[index] ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <Label>Учебное заведение / Организация</Label>
                            <Input
                              value={editedProfDev[index]?.institution || ''}
                              onChange={(e) => setEditedProfDev({
                                ...editedProfDev,
                                [index]: { ...editedProfDev[index], institution: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Период обучения</Label>
                            <Input
                              value={editedProfDev[index]?.period || ''}
                              onChange={(e) => setEditedProfDev({
                                ...editedProfDev,
                                [index]: { ...editedProfDev[index], period: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Название курса / программы</Label>
                            <Input
                              value={editedProfDev[index]?.title || ''}
                              onChange={(e) => setEditedProfDev({
                                ...editedProfDev,
                                [index]: { ...editedProfDev[index], title: e.target.value }
                              })}
                            />
                          </div>
                          <div>
                            <Label>Описание</Label>
                            <Input
                              value={editedProfDev[index]?.description || ''}
                              onChange={(e) => setEditedProfDev({
                                ...editedProfDev,
                                [index]: { ...editedProfDev[index], description: e.target.value }
                              })}
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => saveEditProfDev(index)}
                            className="bg-green-600 hover:bg-green-700 text-white"
                          >
                            Сохранить
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => cancelEditProfDev(index)}
                          >
                            Отменить
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">{profDev.title}</div>
                          <div className="text-sm text-gray-600">{profDev.institution} ({profDev.period})</div>
                          {profDev.description && <div className="text-sm text-gray-500 mt-1">{profDev.description}</div>}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => startEditProfDev(index)}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            Редактировать
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => removeProfessionalDevelopment(index, profDev)}
                            className="text-red-600 hover:text-red-800"
                          >
                            Удалить
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Кнопки */}
        <div className="flex justify-end space-x-4">
          <Button type="button" variant="outline" onClick={onCancel}>
            Отмена
          </Button>
          <Button 
            type="submit" 
            disabled={saveMutation.isPending}
            className="min-w-[120px]"
          >
            {saveMutation.isPending 
              ? (isEdit ? 'Обновление...' : 'Создание...') 
              : (isEdit ? 'Обновить врача' : 'Создать врача')
            }
          </Button>
        </div>
      </form>
    </div>
  );
}