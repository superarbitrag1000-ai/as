import { useState, useEffect, useRef } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Doctor, Clinic, insertDoctorSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest } from "@/lib/queryClient";
import { WorkExperience, Education, ProfessionalDevelopment } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import InputMask from "react-input-mask";
import { formatPrice, cleanPriceForInput } from "@shared/priceUtils";
import { AsyncFileUpload } from "@/components/upload/AsyncFileUpload";

interface DoctorFormProps {
  doctor?: Doctor | null;
  clinics: Clinic[];
  onSuccess: () => void;
  onCancel: () => void;
}

export default function DoctorForm({ doctor, clinics, onSuccess, onCancel }: DoctorFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEditing = Boolean(doctor);

  const [formData, setFormData] = useState({
    firstName: doctor?.firstName || "",
    lastName: doctor?.lastName || "",
    middleName: doctor?.middleName || "",
    specialties: doctor?.specialties || [],

    practiceStartYear: doctor?.practiceStartYear || '',
    qualification: doctor?.qualification || "",
    academicDegree: doctor?.academicDegree || "",
    consultationPrice: (doctor?.consultationPrice && Number(doctor.consultationPrice) > 0) ? doctor.consultationPrice.toString() : "",
    operationProfiles: doctor?.treatmentProfiles || [],
    photoUrl: doctor?.photoUrl || "",
    clinicId: doctor?.clinicId || "",
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [photoPreview, setPhotoPreview] = useState<string | null>(doctor?.photoUrl || null);
  const [removedPhoto, setRemovedPhoto] = useState(false);
  const [uploadedPhotoUrl, setUploadedPhotoUrl] = useState<string | null>(null);

  // Реф-ссылки для якорения к полям
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const clinicSelectRef = useRef<HTMLButtonElement>(null);
  const specialtiesRef = useRef<HTMLDivElement>(null);
  const consultationPriceRef = useRef<HTMLInputElement>(null);
  const practiceStartYearRef = useRef<HTMLInputElement>(null);


  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedOperation, setSelectedOperation] = useState<string>("");
  
  // Структура операций по категориям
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
  const [workExperience, setWorkExperience] = useState<WorkExperience[]>([]);
  const [education, setEducation] = useState<Education[]>([]);
  const [professionalDevelopment, setProfessionalDevelopment] = useState<ProfessionalDevelopment[]>([]);
  
  // Editing states
  const [editingWorkExp, setEditingWorkExp] = useState<number | null>(null);
  const [editingEducation, setEditingEducation] = useState<number | null>(null);
  const [editingProfDev, setEditingProfDev] = useState<number | null>(null);
  
  // New work experience form state
  const [newWorkExp, setNewWorkExp] = useState({
    institution: "",
    period: "",
    position: ""
  });
  
  // New education form state  
  const [newEducation, setNewEducation] = useState({
    institution: "",
    year: "",
    specialty: "",
    description: ""
  });

  // New professional development form state
  const [newProfDev, setNewProfDev] = useState({
    institution: "",
    period: "",
    title: "",
    description: ""
  });

  // Load work experience and education when editing
  const { data: doctorWorkExp } = useQuery<WorkExperience[]>({
    queryKey: ['/api/doctors', doctor?.id, 'work-experience'],
    enabled: Boolean(doctor?.id),
  });

  const { data: doctorEducation } = useQuery<Education[]>({
    queryKey: ['/api/doctors', doctor?.id, 'education'],
    enabled: Boolean(doctor?.id),
  });

  const { data: doctorProfDev } = useQuery<ProfessionalDevelopment[]>({
    queryKey: ['/api/doctors', doctor?.id, 'professional-development'],
    enabled: Boolean(doctor?.id),
  });

  useEffect(() => {
    if (doctorWorkExp) {
      setWorkExperience(doctorWorkExp);
    }
  }, [doctorWorkExp]);

  useEffect(() => {
    if (doctorEducation) {
      setEducation(doctorEducation);
    }
  }, [doctorEducation]);

  useEffect(() => {
    if (doctorProfDev) {
      setProfessionalDevelopment(doctorProfDev);
    }
  }, [doctorProfDev]);

  // Обновляем формы при изменении doctor prop
  useEffect(() => {
    if (doctor) {
      setFormData({
        firstName: doctor.firstName || "",
        lastName: doctor.lastName || "",
        middleName: doctor.middleName || "",
        specialties: doctor.specialties || [],
        practiceStartYear: doctor.practiceStartYear || new Date().getFullYear(),
        qualification: doctor.qualification || "",
        academicDegree: doctor.academicDegree || "",
        consultationPrice: (doctor.consultationPrice && Number(doctor.consultationPrice) > 0) ? doctor.consultationPrice.toString() : "",
        operationProfiles: doctor.treatmentProfiles || [],
        photoUrl: doctor.photoUrl || "",
        clinicId: doctor.clinicId || "",
      });
      
      // Устанавливаем превью для существующего фото
      setPhotoPreview(doctor.photoUrl || null);
      setRemovedPhoto(false);
    }
  }, [doctor]);

  const mutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const url = isEditing ? `/api/doctors/${doctor!.id}` : "/api/doctors";
      const method = isEditing ? "PUT" : "POST";
      
      const response = await fetch(url, {
        method: method,
        body: formData
      });
      
      if (!response.ok) {
        throw new Error(`Failed to ${isEditing ? 'update' : 'create'} doctor`);
      }
      
      return response.json();
    },
    onSuccess: (updatedDoctor) => {
      queryClient.invalidateQueries({ queryKey: ["/api/doctors"] });
      
      // Обновляем UI с новыми данными врача
      if (isEditing && updatedDoctor) {
        setFormData(prev => ({
          ...prev,
          photoUrl: updatedDoctor.photoUrl || ""
        }));
        
        // Обновляем превью фото
        setPhotoPreview(updatedDoctor.photoUrl || null);
      }
      
      setRemovedPhoto(false); // Сброс флага удаления после успешного сохранения
      toast({
        title: "Успешно",
        description: isEditing ? "Врач обновлен" : "Врач добавлен",
      });
      
      // Прокрутка к началу страницы перед переходом к списку (фиксит проблему в мобильной версии)
      window.scrollTo(0, 0); // Мгновенная прокрутка без анимации
      onSuccess();
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: isEditing ? "Не удалось обновить врача" : "Не удалось добавить врача",
        variant: "destructive",
      });
    },
  });

  // Функция якорения к полю с ошибкой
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
        case 'consultationPrice':
          consultationPriceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          consultationPriceRef.current?.focus();
          break;
        case 'practiceStartYear':
          practiceStartYearRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          practiceStartYearRef.current?.focus();
          break;
      }
    }, 100);
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    let firstErrorField = '';
    
    // Обязательные поля
    if (!formData.firstName.trim()) {
      errors.firstName = "Имя врача обязательно";
      if (!firstErrorField) firstErrorField = 'firstName';
    } else if (formData.firstName.length < 2) {
      errors.firstName = "Имя должно содержать минимум 2 символа";
      if (!firstErrorField) firstErrorField = 'firstName';
    } else if (!/^[А-Яа-яЁё\s-]+$/.test(formData.firstName)) {
      errors.firstName = "Имя должно содержать только буквы";
      if (!firstErrorField) firstErrorField = 'firstName';
    }
    
    if (!formData.lastName.trim()) {
      errors.lastName = "Фамилия врача обязательна";
      if (!firstErrorField) firstErrorField = 'lastName';
    } else if (formData.lastName.length < 2) {
      errors.lastName = "Фамилия должна содержать минимум 2 символа";
      if (!firstErrorField) firstErrorField = 'lastName';
    } else if (!/^[А-Яа-яЁё\s-]+$/.test(formData.lastName)) {
      errors.lastName = "Фамилия должна содержать только буквы";
      if (!firstErrorField) firstErrorField = 'lastName';
    }
    
    if (!formData.clinicId) {
      errors.clinicId = "Выберите клинику";
      if (!firstErrorField) firstErrorField = 'clinicId';
    }
    
    if (formData.specialties.length === 0) {
      errors.specialties = "Добавьте хотя бы одну специальность";
      if (!firstErrorField) firstErrorField = 'specialties';
    }
    
    // Валидация цены консультации если заполнена
    if (formData.consultationPrice && (isNaN(Number(formData.consultationPrice)) || Number(formData.consultationPrice) < 0)) {
      errors.consultationPrice = "Цена должна быть положительным числом";
      if (!firstErrorField) firstErrorField = 'consultationPrice';
    }
    
    // Валидация года начала практики - обязательное поле
    const currentYear = new Date().getFullYear();
    if (!formData.practiceStartYear || !formData.practiceStartYear.toString().trim()) {
      errors.practiceStartYear = "Год начала практики обязателен";
      if (!firstErrorField) firstErrorField = 'practiceStartYear';
    } else if (formData.practiceStartYear < 1950 || formData.practiceStartYear > currentYear) {
      errors.practiceStartYear = `Год должен быть между 1950 и ${currentYear}`;
      if (!firstErrorField) firstErrorField = 'practiceStartYear';
    }
    
    setValidationErrors(errors);
    
    // Якорение к первому полю с ошибкой
    if (firstErrorField) {
      scrollToField(firstErrorField);
    }
    
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast({
        title: "Ошибка валидации",
        description: "Пожалуйста, исправьте ошибки в форме",
        variant: "destructive",
      });
      return;
    }
    
    try {
      // Создаем FormData для отправки файлов
      const formDataToSend = new FormData();
      
      // Добавляем все текстовые поля (включая пустые строки для правильного удаления данных)
      Object.entries(formData).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          if (Array.isArray(value)) {
            // Для массивов добавляем как JSON строку
            formDataToSend.append(key, JSON.stringify(value));
          } else {
            formDataToSend.append(key, value.toString());
          }
        }
      });
      
      // Добавляем специальности как treatmentProfiles для совместимости с сервером
      formDataToSend.append('treatmentProfiles', JSON.stringify(formData.operationProfiles));
      
      // Добавляем данные об образовании и опыте работы для новых врачей
      if (education.length > 0) {
        formDataToSend.append('education', JSON.stringify(education));
        console.log('📚 Образование добавлено в обычную форму:', education);
      }
      if (workExperience.length > 0) {
        formDataToSend.append('workExperience', JSON.stringify(workExperience));
        console.log('💼 Опыт работы добавлен в обычную форму:', workExperience);
      }
      
      // Обработка файлов теперь через AsyncFileUpload
      
      // Флаг удаления фото
      if (removedPhoto) {
        formDataToSend.append('removePhoto', 'true');
        console.log('🗑️ Added removePhoto flag to doctor data');
      }
      
      console.log("Submitting doctor data as FormData");
      mutation.mutate(formDataToSend);
    } catch (error) {
      toast({
        title: "Ошибка валидации",
        description: "Проверьте правильность заполнения полей",
        variant: "destructive",
      });
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Старые обработчики фото удалены - используем AsyncFileUpload

  // Обработчики для асинхронной загрузки фото
  const handlePhotoUploadComplete = (result: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }) => {
    console.log('Фото врача загружено:', result);
    setUploadedPhotoUrl(result.fileUrl);
    setPhotoPreview(result.fileUrl);
    setRemovedPhoto(false);
    handleChange("photoUrl", result.fileUrl);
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

  const removePhotoPreview = () => {
    setPhotoPreview(null);
    setUploadedPhotoUrl(null);
    handleChange("photoUrl", "");
    setRemovedPhoto(true);
    console.log('🗑️ REMOVE PHOTO CLICKED in DoctorForm');
  };



  const removeSpecialty = (specialty: string) => {
    setFormData(prev => ({
      ...prev,
      specialties: prev.specialties.filter(s => s !== specialty)
    }));
  };

  const addOperationProfile = () => {
    if (selectedOperation && !formData.operationProfiles.includes(selectedOperation)) {
      setFormData(prev => ({
        ...prev,
        operationProfiles: [...prev.operationProfiles, selectedOperation]
      }));
      setSelectedOperation("");
    }
  };

  const removeOperationProfile = (profile: string) => {
    setFormData(prev => ({
      ...prev,
      operationProfiles: prev.operationProfiles.filter((p: string) => p !== profile)
    }));
  };

  // Work experience management - only for editing existing doctors
  const addWorkExperience = async () => {
    if (!newWorkExp.institution.trim() || !newWorkExp.period.trim() || !newWorkExp.position.trim()) {
      return;
    }

    if (doctor?.id) {
      // If editing existing doctor, create work experience on server
      try {
        await apiRequest("POST", `/api/doctors/${doctor.id}/work-experience`, newWorkExp);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'work-experience'] });
        setNewWorkExp({
          institution: "",
          period: "",
          position: ""
        });
        toast({
          title: "Успешно",
          description: "Опыт работы добавлен",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось добавить опыт работы",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, just add to local state
      setWorkExperience(prev => [...prev, { ...newWorkExp }]);
      setNewWorkExp({
        institution: "",
        period: "",
        position: ""
      });
    }
  };

  const removeWorkExperience = async (index: number, workExp: WorkExperience) => {
    if (doctor?.id && workExp.id) {
      // If editing existing doctor, delete from server
      try {
        await apiRequest("DELETE", `/api/doctors/${doctor.id}/work-experience/${workExp.id}`);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'work-experience'] });
        toast({
          title: "Успешно",
          description: "Опыт работы удален",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось удалить опыт работы",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, remove from local state
      setWorkExperience(prev => prev.filter((_, i) => i !== index));
    }
  };

  const editWorkExperience = (index: number) => {
    setEditingWorkExp(index);
  };

  const saveWorkExperience = async (index: number, workExp: WorkExperience) => {
    if (doctor?.id && workExp.id) {
      // If editing existing doctor, update on server
      try {
        await apiRequest("PUT", `/api/doctors/${doctor.id}/work-experience/${workExp.id}`, workExp);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'work-experience'] });
        setEditingWorkExp(null);
        toast({
          title: "Успешно",
          description: "Опыт работы обновлен",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось обновить опыт работы",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, update local state
      setWorkExperience(prev => prev.map((exp, i) => i === index ? workExp : exp));
      setEditingWorkExp(null);
    }
  };

  const cancelEditWorkExperience = () => {
    setEditingWorkExp(null);
  };

  // Education management - only for editing existing doctors
  const addEducation = async () => {
    if (!newEducation.institution.trim() || !newEducation.year.trim() || !newEducation.specialty.trim()) {
      return;
    }

    if (doctor?.id) {
      // If editing existing doctor, create education on server
      try {
        await apiRequest("POST", `/api/doctors/${doctor.id}/education`, newEducation);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'education'] });
        setNewEducation({
          institution: "",
          year: "",
          specialty: "",
          description: ""
        });
        toast({
          title: "Успешно",
          description: "Образование добавлено",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось добавить образование",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, just add to local state
      setEducation(prev => [...prev, { ...newEducation }]);
      setNewEducation({
        institution: "",
        year: "",
        specialty: "",
        description: ""
      });
    }
  };

  const removeEducation = async (index: number, edu: Education) => {
    if (doctor?.id && edu.id) {
      // If editing existing doctor, delete from server
      try {
        await apiRequest("DELETE", `/api/doctors/${doctor.id}/education/${edu.id}`);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'education'] });
        toast({
          title: "Успешно",
          description: "Образование удалено",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось удалить образование",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, remove from local state
      setEducation(prev => prev.filter((_, i) => i !== index));
    }
  };

  const editEducation = (index: number) => {
    setEditingEducation(index);
  };

  const saveEducation = async (index: number, edu: Education) => {
    if (doctor?.id && edu.id) {
      // If editing existing doctor, update on server
      try {
        await apiRequest("PUT", `/api/doctors/${doctor.id}/education/${edu.id}`, edu);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'education'] });
        setEditingEducation(null);
        toast({
          title: "Успешно",
          description: "Образование обновлено",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось обновить образование",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, update local state
      setEducation(prev => prev.map((education, i) => i === index ? edu : education));
      setEditingEducation(null);
    }
  };

  const cancelEditEducation = () => {
    setEditingEducation(null);
  };

  // Professional development management
  const addProfessionalDevelopment = async () => {
    if (!newProfDev.institution.trim() || !newProfDev.period.trim() || !newProfDev.title.trim()) {
      return;
    }

    if (doctor?.id) {
      // If editing existing doctor, create professional development on server
      try {
        await apiRequest("POST", `/api/doctors/${doctor.id}/professional-development`, newProfDev);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'professional-development'] });
        setNewProfDev({
          institution: "",
          period: "",
          title: "",
          description: ""
        });
        toast({
          title: "Успешно",
          description: "Повышение квалификации добавлено",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось добавить повышение квалификации",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, just add to local state
      setProfessionalDevelopment(prev => [...prev, { ...newProfDev }]);
      setNewProfDev({
        institution: "",
        period: "",
        title: "",
        description: ""
      });
    }
  };

  const removeProfessionalDevelopment = async (index: number, profDev: ProfessionalDevelopment) => {
    if (doctor?.id && profDev.id) {
      // If editing existing doctor, delete from server
      try {
        await apiRequest("DELETE", `/api/doctors/${doctor.id}/professional-development/${profDev.id}`);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'professional-development'] });
        toast({
          title: "Успешно",
          description: "Повышение квалификации удалено",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось удалить повышение квалификации",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, remove from local state
      setProfessionalDevelopment(prev => prev.filter((_, i) => i !== index));
    }
  };

  const editProfessionalDevelopment = (index: number) => {
    setEditingProfDev(index);
  };

  const saveProfessionalDevelopment = async (index: number, profDev: ProfessionalDevelopment) => {
    if (doctor?.id && profDev.id) {
      // If editing existing doctor, update on server
      try {
        await apiRequest("PUT", `/api/doctors/${doctor.id}/professional-development/${profDev.id}`, profDev);
        queryClient.invalidateQueries({ queryKey: ['/api/doctors', doctor.id, 'professional-development'] });
        setEditingProfDev(null);
        toast({
          title: "Успешно",
          description: "Повышение квалификации обновлено",
        });
      } catch (error) {
        toast({
          title: "Ошибка",
          description: "Не удалось обновить повышение квалификации",
          variant: "destructive",
        });
      }
    } else {
      // If creating new doctor, update local state
      setProfessionalDevelopment(prev => prev.map((pd, i) => i === index ? profDev : pd));
      setEditingProfDev(null);
    }
  };

  const cancelEditProfessionalDevelopment = () => {
    setEditingProfDev(null);
  };

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {isEditing ? "Редактирование врача" : "Добавление врача"}
        </h1>
        <p className="text-gray-600">
          {isEditing ? "Обновите информацию о враче" : "Заполните информацию о враче"}
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-6">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <div className="form-header-actions">
            <button type="button" className="back-form-btn" onClick={onCancel}>
              <i className="fas fa-arrow-left"></i> Назад
            </button>
          </div>
          {/* Basic Information */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Основная информация</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <Label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-2">
                  Фамилия *
                </Label>
                <Input
                  ref={lastNameRef}
                  id="lastName"
                  type="text"
                  value={formData.lastName}
                  onChange={(e) => {
                    handleChange("lastName", e.target.value);
                    if (validationErrors.lastName) {
                      setValidationErrors({...validationErrors, lastName: ""});
                    }
                  }}
                  className={`w-full ${validationErrors.lastName ? 'border-red-500' : ''}`}
                />
                {validationErrors.lastName && (
                  <p className="text-red-500 text-sm mt-1">{validationErrors.lastName}</p>
                )}
              </div>

              <div>
                <Label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-2">
                  Имя *
                </Label>
                <Input
                  ref={firstNameRef}
                  id="firstName"
                  type="text"
                  value={formData.firstName}
                  onChange={(e) => {
                    handleChange("firstName", e.target.value);
                    if (validationErrors.firstName) {
                      setValidationErrors({...validationErrors, firstName: ""});
                    }
                  }}
                  className={`w-full ${validationErrors.firstName ? 'border-red-500' : ''}`}
                />
                {validationErrors.firstName && (
                  <p className="text-red-500 text-sm mt-1">{validationErrors.firstName}</p>
                )}
              </div>

              <div>
                <Label htmlFor="middleName" className="block text-sm font-medium text-gray-700 mb-2">
                  Отчество
                </Label>
                <Input
                  id="middleName"
                  type="text"
                  value={formData.middleName}
                  onChange={(e) => handleChange("middleName", e.target.value)}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          {/* Clinic Selection */}
          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-2">
              Клиника *
            </Label>
            <Select value={formData.clinicId} onValueChange={(value) => {
              handleChange("clinicId", value);
              if (validationErrors.clinicId) {
                setValidationErrors({...validationErrors, clinicId: ""});
              }
            }}>
              <SelectTrigger ref={clinicSelectRef} className={validationErrors.clinicId ? 'border-red-500' : ''}>
                <SelectValue placeholder="Выберите клинику" />
              </SelectTrigger>
              <SelectContent>
                {clinics.map(clinic => (
                  <SelectItem key={clinic.id} value={clinic.id}>{clinic.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {validationErrors.clinicId && (
              <p className="text-red-500 text-sm mt-1">{validationErrors.clinicId}</p>
            )}
          </div>

          {/* Specialties */}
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
                    if (!formData.specialties.includes(specialty)) {
                      setFormData(prev => ({
                        ...prev,
                        specialties: [...prev.specialties, specialty]
                      }));
                      if (validationErrors.specialties) {
                        setValidationErrors({...validationErrors, specialties: ""});
                      }
                    }
                  }}
                  className={formData.specialties.includes("Пластический хирург") ? "bg-blue-100 border-blue-300" : ""}
                >
                  Пластический хирург
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    const specialty = "Реконструктивно-пластический хирург";
                    if (!formData.specialties.includes(specialty)) {
                      setFormData(prev => ({
                        ...prev,
                        specialties: [...prev.specialties, specialty]
                      }));
                      if (validationErrors.specialties) {
                        setValidationErrors({...validationErrors, specialties: ""});
                      }
                    }
                  }}
                  className={formData.specialties.includes("Реконструктивно-пластический хирург") ? "bg-blue-100 border-blue-300" : ""}
                >
                  Реконструктивно-пластический хирург
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {formData.specialties.map((specialty, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-[var(--primary-light)] primary-text"
                  >
                    {specialty}
                    <button
                      type="button"
                      onClick={() => removeSpecialty(specialty)}
                      className="ml-2 text-red-500 hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              {validationErrors.specialties && (
                <p className="text-red-500 text-sm mt-1">{validationErrors.specialties}</p>
              )}
            </div>
          </div>

          {/* Professional Information */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <Label htmlFor="practiceStartYear" className="block text-sm font-medium text-gray-700 mb-2">
                Год начала практики <span className="text-red-500">*</span>
              </Label>
              <Input
                ref={practiceStartYearRef}
                id="practiceStartYear"
                type="number"
                value={formData.practiceStartYear}
                onChange={(e) => {
                  handleChange("practiceStartYear", parseInt(e.target.value));
                  if (validationErrors.practiceStartYear) {
                    setValidationErrors({...validationErrors, practiceStartYear: ""});
                  }
                }}
                className={`w-full ${validationErrors.practiceStartYear ? 'border-red-500' : ''}`}
                min="1950"
                max={new Date().getFullYear()}
              />
              {validationErrors.practiceStartYear && (
                <p className="text-red-500 text-sm mt-1">{validationErrors.practiceStartYear}</p>
              )}
            </div>

            <div>
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                Категория
              </Label>
              <Select value={formData.qualification} onValueChange={(value) => handleChange("qualification", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите категорию" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Вторая категория">Вторая категория</SelectItem>
                  <SelectItem value="Первая категория">Первая категория</SelectItem>
                  <SelectItem value="Высшая категория">Высшая категория</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="block text-sm font-medium text-gray-700 mb-2">
                Ученая степень
              </Label>
              <Select value={formData.academicDegree} onValueChange={(value) => handleChange("academicDegree", value)}>
                <SelectTrigger>
                  <SelectValue placeholder="Выберите ученую степень" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Кандидат медицинских наук">Кандидат медицинских наук</SelectItem>
                  <SelectItem value="Доктор медицинских наук">Доктор медицинских наук</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="consultationPrice" className="block text-sm font-medium text-gray-700 mb-2">
              Стоимость консультации (<i className="fas fa-ruble-sign"></i>)
            </Label>
            <Input
              ref={consultationPriceRef}
              id="consultationPrice"
              type="text"
              value={formData.consultationPrice ? formatPrice(Number(formData.consultationPrice)) : ''}
              onChange={(e) => {
                const cleanValue = cleanPriceForInput(e.target.value);
                handleChange("consultationPrice", cleanValue);
                if (validationErrors.consultationPrice) {
                  setValidationErrors({...validationErrors, consultationPrice: ""});
                }
              }}
              className={`w-full ${validationErrors.consultationPrice ? 'border-red-500' : ''}`}
              placeholder="3500"
            />
            {validationErrors.consultationPrice && (
              <p className="text-red-500 text-sm mt-1">{validationErrors.consultationPrice}</p>
            )}
          </div>



          {/* Photo Upload - Async */}
          <div>
            <Label className="block text-sm font-medium text-gray-700 mb-2">
              Фото врача
            </Label>
            <div className="space-y-4">
              <AsyncFileUpload
                fileType="doctorPhoto"
                userId="current_user"
                clinicId={formData.clinicId || "default"}
                onComplete={handlePhotoUploadComplete}
                onError={handlePhotoUploadError}
              />
              
              {(photoPreview || formData.photoUrl) && (
                <div className="relative inline-block">
                  <img 
                    src={photoPreview || formData.photoUrl} 
                    alt="Превью фото врача" 
                    className="w-32 h-32 object-cover rounded-lg border-2 border-gray-200"
                  />
                  <button
                    type="button"
                    onClick={removePhotoPreview}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm hover:bg-red-600"
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Operation Profiles */}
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
                      checked={formData.operationProfiles.includes(category)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          if (!formData.operationProfiles.includes(category)) {
                            setFormData(prev => ({
                              ...prev,
                              operationProfiles: [...prev.operationProfiles, category]
                            }));
                          }
                        } else {
                          removeOperationProfile(category);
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
                        checked={formData.operationProfiles.includes(operation)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            if (!formData.operationProfiles.includes(operation)) {
                              setFormData(prev => ({
                                ...prev,
                                operationProfiles: [...prev.operationProfiles, operation]
                              }));
                            }
                          } else {
                            removeOperationProfile(operation);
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
            {formData.operationProfiles.length > 0 && (
              <div>
                <Label className="block text-sm font-medium text-gray-700 mb-2">
                  Выбранные операции ({formData.operationProfiles.length})
                </Label>
                <div className="flex flex-wrap gap-2">
                  {formData.operationProfiles.map((profile, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-blue-100 text-blue-800"
                    >
                      {profile}
                      <button
                        type="button"
                        onClick={() => removeOperationProfile(profile)}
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

          {/* Education Section */}
          <Card>
            <CardHeader>
              <CardTitle>Образование</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add new education */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Учебное заведение
                  </Label>
                  <Input
                    value={newEducation.institution}
                    onChange={(e) => setNewEducation(prev => ({ ...prev, institution: e.target.value }))}
                    placeholder="Название ВУЗа"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Год окончания
                  </Label>
                  <Input
                    value={newEducation.year}
                    onChange={(e) => setNewEducation(prev => ({ ...prev, year: e.target.value }))}
                    placeholder="2015"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Специальность
                  </Label>
                  <Input
                    value={newEducation.specialty}
                    onChange={(e) => setNewEducation(prev => ({ ...prev, specialty: e.target.value }))}
                    placeholder="Лечебное дело"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Описание (опционально)
                  </Label>
                  <Input
                    value={newEducation.description}
                    onChange={(e) => setNewEducation(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Базовое образование, Интернатура"
                  />
                </div>
              </div>
              <Button type="button" onClick={addEducation} variant="outline">
                Добавить образование
              </Button>

              {/* Display existing education */}
              {education.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900">Добавленное образование:</h4>
                  {education.map((edu, index) => (
                    <div key={index} className="p-3 bg-gray-50 rounded-lg">
                      {editingEducation === index ? (
                        // Edit mode
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Учебное заведение
                              </Label>
                              <Input
                                value={edu.institution}
                                onChange={(e) => {
                                  const updatedEdu = { ...edu, institution: e.target.value };
                                  setEducation(prev => prev.map((item, i) => i === index ? updatedEdu : item));
                                }}
                                placeholder="Название ВУЗа"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Год окончания
                              </Label>
                              <Input
                                value={edu.year}
                                onChange={(e) => {
                                  const updatedEdu = { ...edu, year: e.target.value };
                                  setEducation(prev => prev.map((item, i) => i === index ? updatedEdu : item));
                                }}
                                placeholder="2015"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Специальность
                              </Label>
                              <Input
                                value={edu.specialty}
                                onChange={(e) => {
                                  const updatedEdu = { ...edu, specialty: e.target.value };
                                  setEducation(prev => prev.map((item, i) => i === index ? updatedEdu : item));
                                }}
                                placeholder="Лечебное дело"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Описание (опционально)
                              </Label>
                              <Input
                                value={edu.description || ''}
                                onChange={(e) => {
                                  const updatedEdu = { ...edu, description: e.target.value };
                                  setEducation(prev => prev.map((item, i) => i === index ? updatedEdu : item));
                                }}
                                placeholder="Базовое образование, Интернатура"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end space-x-2">
                            <Button
                              type="button"
                              onClick={cancelEditEducation}
                              variant="outline"
                              size="sm"
                            >
                              Отмена
                            </Button>
                            <Button
                              type="button"
                              onClick={() => saveEducation(index, edu)}
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              Сохранить
                            </Button>
                          </div>
                        </div>
                      ) : (
                        // Display mode
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{edu.institution}</div>
                            <div className="text-sm text-gray-600">
                              {edu.specialty} ({edu.year})
                            </div>
                            {edu.description && (
                              <div className="text-sm text-gray-500 mt-1">{edu.description}</div>
                            )}
                          </div>
                          <div className="flex space-x-2">
                            <Button
                              type="button"
                              onClick={() => editEducation(index)}
                              variant="outline"
                              size="sm"
                              className="text-blue-600 hover:text-blue-800"
                            >
                              Редактировать
                            </Button>
                            <Button
                              type="button"
                              onClick={() => removeEducation(index, edu)}
                              variant="outline"
                              size="sm"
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

          {/* Work Experience Section */}
          <Card>
            <CardHeader>
              <CardTitle>Опыт работы</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add new work experience */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Учреждение
                  </Label>
                  <Input
                    value={newWorkExp.institution}
                    onChange={(e) => setNewWorkExp(prev => ({ ...prev, institution: e.target.value }))}
                    placeholder="Название медицинского учреждения"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Период
                  </Label>
                  <Input
                    value={newWorkExp.period}
                    onChange={(e) => setNewWorkExp(prev => ({ ...prev, period: e.target.value }))}
                    placeholder="2015-2020"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Должность
                  </Label>
                  <Input
                    value={newWorkExp.position}
                    onChange={(e) => setNewWorkExp(prev => ({ ...prev, position: e.target.value }))}
                    placeholder="Врач-кардиолог"
                  />
                </div>
              </div>
              <Button type="button" onClick={addWorkExperience} variant="outline">
                Добавить опыт работы
              </Button>

              {/* Display existing work experience */}
              {workExperience.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900">Добавленный опыт:</h4>
                  {workExperience.map((exp, index) => (
                    <div key={index} className="p-3 bg-gray-50 rounded-lg">
                      {editingWorkExp === index ? (
                        // Edit mode
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Учреждение
                              </Label>
                              <Input
                                value={exp.institution}
                                onChange={(e) => {
                                  const updatedExp = { ...exp, institution: e.target.value };
                                  setWorkExperience(prev => prev.map((item, i) => i === index ? updatedExp : item));
                                }}
                                placeholder="Название медицинского учреждения"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Период
                              </Label>
                              <Input
                                value={exp.period}
                                onChange={(e) => {
                                  const updatedExp = { ...exp, period: e.target.value };
                                  setWorkExperience(prev => prev.map((item, i) => i === index ? updatedExp : item));
                                }}
                                placeholder="2015-2020"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Должность
                              </Label>
                              <Input
                                value={exp.position}
                                onChange={(e) => {
                                  const updatedExp = { ...exp, position: e.target.value };
                                  setWorkExperience(prev => prev.map((item, i) => i === index ? updatedExp : item));
                                }}
                                placeholder="Врач-кардиолог"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end space-x-2">
                            <Button
                              type="button"
                              onClick={cancelEditWorkExperience}
                              variant="outline"
                              size="sm"
                            >
                              Отмена
                            </Button>
                            <Button
                              type="button"
                              onClick={() => saveWorkExperience(index, exp)}
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              Сохранить
                            </Button>
                          </div>
                        </div>
                      ) : (
                        // Display mode
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{exp.institution}</div>
                            <div className="text-sm text-gray-600">
                              {exp.position} ({exp.period})
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <Button
                              type="button"
                              onClick={() => editWorkExperience(index)}
                              variant="outline"
                              size="sm"
                              className="text-blue-600 hover:text-blue-800"
                            >
                              Редактировать
                            </Button>
                            <Button
                              type="button"
                              onClick={() => removeWorkExperience(index, exp)}
                              variant="outline"
                              size="sm"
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

          {/* Professional Development Section */}
          <Card>
            <CardHeader>
              <CardTitle>Повышение квалификации / Курсы</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add new professional development */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Учебное заведение / Организация
                  </Label>
                  <Input
                    value={newProfDev.institution}
                    onChange={(e) => setNewProfDev(prev => ({ ...prev, institution: e.target.value }))}
                    placeholder="Название учебного заведения или организации"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Период обучения
                  </Label>
                  <Input
                    value={newProfDev.period}
                    onChange={(e) => setNewProfDev(prev => ({ ...prev, period: e.target.value }))}
                    placeholder="2023 год, 2022-2023, июнь 2023"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Название курса / программы
                  </Label>
                  <Input
                    value={newProfDev.title}
                    onChange={(e) => setNewProfDev(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Повышение квалификации по пластической хирургии"
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-gray-700 mb-2">
                    Описание (опционально)
                  </Label>
                  <Input
                    value={newProfDev.description}
                    onChange={(e) => setNewProfDev(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Дополнительная информация о курсе"
                  />
                </div>
              </div>
              <Button type="button" onClick={addProfessionalDevelopment} variant="outline">
                Добавить курс
              </Button>

              {/* Display existing professional development */}
              {professionalDevelopment.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-gray-900">Добавленные курсы:</h4>
                  {professionalDevelopment.map((profDev, index) => (
                    <div key={index} className="p-3 bg-gray-50 rounded-lg">
                      {editingProfDev === index ? (
                        // Edit mode
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Учебное заведение / Организация
                              </Label>
                              <Input
                                value={profDev.institution}
                                onChange={(e) => {
                                  const updatedProfDev = { ...profDev, institution: e.target.value };
                                  setProfessionalDevelopment(prev => prev.map((item, i) => i === index ? updatedProfDev : item));
                                }}
                                placeholder="Название учебного заведения или организации"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Период обучения
                              </Label>
                              <Input
                                value={profDev.period}
                                onChange={(e) => {
                                  const updatedProfDev = { ...profDev, period: e.target.value };
                                  setProfessionalDevelopment(prev => prev.map((item, i) => i === index ? updatedProfDev : item));
                                }}
                                placeholder="2023 год, 2022-2023, июнь 2023"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Название курса / программы
                              </Label>
                              <Input
                                value={profDev.title}
                                onChange={(e) => {
                                  const updatedProfDev = { ...profDev, title: e.target.value };
                                  setProfessionalDevelopment(prev => prev.map((item, i) => i === index ? updatedProfDev : item));
                                }}
                                placeholder="Повышение квалификации по пластической хирургии"
                              />
                            </div>
                            <div>
                              <Label className="block text-sm font-medium text-gray-700 mb-2">
                                Описание (опционально)
                              </Label>
                              <Input
                                value={profDev.description || ''}
                                onChange={(e) => {
                                  const updatedProfDev = { ...profDev, description: e.target.value };
                                  setProfessionalDevelopment(prev => prev.map((item, i) => i === index ? updatedProfDev : item));
                                }}
                                placeholder="Дополнительная информация о курсе"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end space-x-2">
                            <Button
                              type="button"
                              onClick={cancelEditProfessionalDevelopment}
                              variant="outline"
                              size="sm"
                            >
                              Отмена
                            </Button>
                            <Button
                              type="button"
                              onClick={() => saveProfessionalDevelopment(index, profDev)}
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-white"
                            >
                              Сохранить
                            </Button>
                          </div>
                        </div>
                      ) : (
                        // Display mode
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-medium">{profDev.title}</div>
                            <div className="text-sm text-gray-600">
                              {profDev.institution} ({profDev.period})
                            </div>
                            {profDev.description && (
                              <div className="text-sm text-gray-500 mt-1">{profDev.description}</div>
                            )}
                          </div>
                          <div className="flex space-x-2">
                            <Button
                              type="button"
                              onClick={() => editProfessionalDevelopment(index)}
                              variant="outline"
                              size="sm"
                              className="text-blue-600 hover:text-blue-800"
                            >
                              Редактировать
                            </Button>
                            <Button
                              type="button"
                              onClick={() => removeProfessionalDevelopment(index, profDev)}
                              variant="outline"
                              size="sm"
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

          <div className="flex justify-end space-x-4">
            <Button
              type="button"
              onClick={onCancel}
              variant="outline"
            >
              Отмена
            </Button>
            <Button
              type="submit"
              className="primary-bg hover:primary-hover text-white"
              disabled={mutation.isPending}
            >
              {mutation.isPending 
                ? (isEditing ? "Сохранение..." : "Создание...") 
                : (isEditing ? "Сохранить изменения" : "Добавить врача")
              }
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
