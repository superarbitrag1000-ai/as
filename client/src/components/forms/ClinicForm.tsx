import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Clinic, insertClinicSchema } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { z } from "zod";
import InputMask from "react-input-mask";
import WorkingHoursEditor from "@/components/WorkingHoursEditor";
import { AsyncFileUpload } from "@/components/upload/AsyncFileUpload";
import { MultipleFileUpload } from "@/components/upload/MultipleFileUpload";

interface ClinicFormProps {
  clinic?: Clinic | null;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function ClinicForm({ clinic, onSuccess, onCancel }: ClinicFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isEditing = Boolean(clinic);

  const [formData, setFormData] = useState({
    name: clinic?.name || "",
    legalName: clinic?.legalName || "",
    description: clinic?.description || "",
    address: clinic?.address || "",
    phone: clinic?.phone || "",
    phoneExtra: clinic?.phoneExtra || "",
    email: clinic?.email || "",
    website: clinic?.website || "",
    workingHours: clinic?.workingHours || "",
    workingHoursStructured: clinic?.workingHoursStructured || null,
    profile: clinic?.profile || "plastic-surgery",
    ogrn: clinic?.ogrn || "",
    inn: clinic?.inn || "",
    logoUrl: clinic?.logoUrl || "",
    photos: clinic?.photos || [],
    removeLogo: "",
    removePhotos: "",
  });

  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [uploadedLogoUrl, setUploadedLogoUrl] = useState<string | null>(null);
  const [uploadedPhotoUrls, setUploadedPhotoUrls] = useState<string[]>([]);

  // Обновляем formData при изменении clinic prop
  useEffect(() => {
    if (clinic) {
      setFormData({
        name: clinic.name || "",
        legalName: clinic.legalName || "",
        description: clinic.description || "",
        address: clinic.address || "",
        phone: clinic.phone || "",
        phoneExtra: clinic.phoneExtra || "",
        email: clinic.email || "",
        website: clinic.website || "",
        workingHours: clinic.workingHours || "",
        workingHoursStructured: clinic.workingHoursStructured || null,
        profile: clinic.profile || "plastic-surgery",
        ogrn: clinic.ogrn || "",
        inn: clinic.inn || "",
        logoUrl: clinic.logoUrl || "",
        photos: clinic.photos || [],
        removeLogo: "",
        removePhotos: "",
      });
      
      // Устанавливаем превью для существующих изображений
      setLogoPreview(clinic.logoUrl || null);
      setPhotoPreviews(clinic.photos || []);
    }
  }, [clinic]);
  




  const mutation = useMutation({
    mutationFn: async (data: any) => {
      console.log('🔍 Form data received:', data);
      
      // Создаем FormData для отправки файлов
      const formDataToSend = new FormData();
      
      // Добавляем все текстовые поля (включая пустые строки для очистки полей)
      // Поля, которые должны быть null вместо пустой строки или undefined
      const nullableFields = ['legalName', 'inn', 'ogrn', 'description', 'city', 'phone', 'phoneExtra', 'email', 'website', 'whatsapp', 'telegram', 'youtube', 'vk'];
      
      // Сначала добавляем все обычные поля из data
      Object.keys(data).forEach(key => {
        if (key !== 'logoUrl' && key !== 'photos' && key !== 'removeLogo' && key !== 'removePhotos') {
          // Для nullable полей отправляем пустую строку, если значение null, undefined или пустая строка
          if (nullableFields.includes(key)) {
            formDataToSend.append(key, data[key] || '');
          } else if (data[key] !== null && data[key] !== undefined) {
            // Для остальных полей отправляем только если есть значение
            formDataToSend.append(key, data[key] || '');
          }
        }
      });
      
      // Принудительно добавляем все nullable поля, которые могли быть пропущены
      nullableFields.forEach(field => {
        if (!formDataToSend.has(field)) {
          formDataToSend.append(field, '');
          console.log(`🔄 Force-adding missing nullable field: ${field} = ""`);
        }
      });
      
      // Добавляем URL загруженного логотипа из AsyncFileUpload
      if (uploadedLogoUrl) {
        formDataToSend.append('logoUrl', uploadedLogoUrl);
        console.log('📦 Added uploaded logo URL:', uploadedLogoUrl);
      }
      
      // Добавляем URL'ы загруженных фотографий из AsyncFileUpload
      if (uploadedPhotoUrls.length > 0) {
        formDataToSend.append('photoUrls', JSON.stringify(uploadedPhotoUrls));
        console.log('📦 Added uploaded photo URLs:', uploadedPhotoUrls);
      }

      // Флаги удаления файлов
      if (data.removeLogo === 'true') {
        formDataToSend.append('removeLogo', 'true');
      }
      
      if (data.removePhotos && data.removePhotos !== '') {
        formDataToSend.append('removePhotos', data.removePhotos);
        console.log('🗑️ Adding photos to remove:', data.removePhotos);
      }
      
      console.log('📦 FormData preparation complete');
      console.log('📋 FormData entries:');
      for (let pair of Array.from(formDataToSend.entries())) {
        if (pair[1] instanceof File) {
          console.log(`  ${pair[0]}:`, `File(${pair[1].name}, ${pair[1].size} bytes)`);
        } else {
          console.log(`  ${pair[0]}:`, pair[1]);
        }
      }
      
      console.log('🚀 Submitting clinic form');
      
      const url = isEditing ? `/api/clinics/${clinic!.id}` : "/api/clinics";
      console.log(`📡 Making ${isEditing ? 'PUT' : 'POST'} request to ${url}`);
      
      const response = await fetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        body: formDataToSend,
        credentials: 'include'
      });
      
      console.log('📡 Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`${response.status}: ${errorText}`);
      }
      
      const result = await response.json();
      console.log('📡 Response data:', result);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clinics"] });
      toast({
        title: "Успешно",
        description: isEditing ? "Клиника обновлена" : "Клиника создана",
      });
      onSuccess();
    },
    onError: () => {
      toast({
        title: "Ошибка",
        description: isEditing ? "Не удалось обновить клинику" : "Не удалось создать клинику",
        variant: "destructive",
      });
    },
  });

  const validateForm = () => {
    const errors: Record<string, string> = {};
    
    // Обязательные поля
    if (!formData.name.trim()) {
      errors.name = "Название клиники обязательно";
    } else if (formData.name.length < 2) {
      errors.name = "Название должно содержать минимум 2 символа";
    }
    
    if (!formData.address.trim()) {
      errors.address = "Адрес обязателен";
    }
    
    if (!formData.phone.trim()) {
      errors.phone = "Телефон обязателен";
    } else if (!/^[\d\+\-\(\)\s]+$/.test(formData.phone)) {
      errors.phone = "Неверный формат телефона";
    }
    
    // Валидация email если заполнен
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = "Неверный формат email";
    }
    
    // Валидация website если заполнен
    if (formData.website && !/^https?:\/\/.+\..+/.test(formData.website)) {
      errors.website = "Неверный формат сайта (должен начинаться с http:// или https://)";
    }
    
    // Валидация ОГРН если заполнен
    if (formData.ogrn && !/^\d{13,15}$/.test(formData.ogrn)) {
      errors.ogrn = "ОГРН должен содержать 13-15 цифр";
    }
    
    setValidationErrors(errors);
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
      console.log('🔍 Form data before validation:', formData);
      console.log('🔍 OGRN field specifically:', { 
        ogrn: formData.ogrn, 
        type: typeof formData.ogrn,
        isEmpty: formData.ogrn === '',
        isUndefined: formData.ogrn === undefined,
        isNull: formData.ogrn === null
      });
      
      // Используем Zod схему для финальной валидации
      const validatedData = insertClinicSchema.parse(formData);
      console.log('✅ Validated data:', validatedData);
      console.log('🔍 OGRN in validated data:', validatedData.ogrn);
      console.log('🚀 About to call mutation with data:', validatedData);
      mutation.mutate(validatedData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const zodErrors: Record<string, string> = {};
        error.errors.forEach(err => {
          if (err.path[0]) {
            zodErrors[err.path[0] as string] = err.message;
          }
        });
        setValidationErrors(zodErrors);
        toast({
          title: "Ошибка валидации",
          description: "Проверьте правильность заполнения полей",
          variant: "destructive",
        });
        return;
      }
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

  const handleWorkingHoursChange = (formattedText: string, structuredData: any) => {
    setFormData(prev => ({ 
      ...prev, 
      workingHours: formattedText,
      workingHoursStructured: structuredData
    }));
  };

  // Старые обработчики удалены - используем AsyncFileUpload

  const removeLogoPreview = () => {
    console.log('🗑️ REMOVE LOGO CLICKED');
    setLogoPreview(null);
    handleChange("logoUrl", "");
    // Устанавливаем флаг удаления логотипа
    setFormData(prev => {
      console.log('🗑️ Setting removeLogo to true');
      return { ...prev, removeLogo: 'true' };
    });
  };

  const removePhotoPreview = (index: number) => {
    setPhotoPreviews(prev => {
      const photoToRemove = prev[index];
      const newPreviews = prev.filter((_, i) => i !== index);
      
      // Если удаляем существующую фотографию (не новую), добавляем её в список для удаления
      if (photoToRemove && clinic?.photos && clinic.photos.includes(photoToRemove)) {
        setFormData(prevData => {
          const photosToRemove = prevData.removePhotos && prevData.removePhotos !== 'true' ? 
            JSON.parse(prevData.removePhotos) : [];
          return {
            ...prevData,
            removePhotos: JSON.stringify([...photosToRemove, photoToRemove])
          };
        });
        console.log('🗑️ Added photo to removal list:', photoToRemove);
      }
      
      return newPreviews;
    });
  };
  
  const removeAllPhotos = () => {
    // Сохраняем все существующие фото для удаления
    if (clinic?.photos && clinic.photos.length > 0) {
      setFormData(prev => ({ 
        ...prev, 
        removePhotos: JSON.stringify(clinic.photos) 
      }));
      console.log('🗑️ Added ALL photos to removal list:', clinic.photos);
    }
    
    setPhotoPreviews([]);
  };

  // Обработчики асинхронной загрузки
  const handleLogoUploadComplete = (result: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }) => {
    console.log('Логотип клиники загружен:', result);
    setUploadedLogoUrl(result.fileUrl);
    setLogoPreview(result.fileUrl);
    handleChange("logoUrl", result.fileUrl);
    toast({
      title: "Логотип загружен",
      description: "Логотип клиники успешно загружен",
    });
  };

  const handleLogoUploadError = (error: string) => {
    toast({
      title: "Ошибка загрузки логотипа",
      description: error,
      variant: "destructive"
    });
  };

  const handlePhotosUploadComplete = (result: {
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }) => {
    console.log('Фото клиники загружено:', result);
    setUploadedPhotoUrls(prev => [...prev, result.fileUrl]);
    setPhotoPreviews(prev => [...prev, result.fileUrl]);
    const updatedPhotos = [...formData.photos, result.fileUrl];
    handleChange("photos", updatedPhotos);
    toast({
      title: "Фото загружено",
      description: "Фото клиники успешно загружено",
    });
  };

  const handleMultiplePhotosUploadComplete = (results: Array<{
    fileUrl: string;
    fileSize: number;
    uploadedAt: Date;
  }>) => {
    console.log('Множественные фото клиники загружены:', results);
    const newUrls = results.map(r => r.fileUrl);
    setUploadedPhotoUrls(prev => [...prev, ...newUrls]);
    setPhotoPreviews(prev => [...prev, ...newUrls]);
    const updatedPhotos = [...formData.photos, ...newUrls];
    handleChange("photos", updatedPhotos);
    toast({
      title: "Фото загружены",
      description: `Успешно загружено ${results.length} фото клиники`,
    });
  };

  const handlePhotosUploadError = (error: string) => {
    toast({
      title: "Ошибка загрузки фото",
      description: error,
      variant: "destructive"
    });
  };



  return (
    <div className="space-y-6">
      <div className="content-header">
        <h1 className="content-title">
          {isEditing ? 'Редактирование клиники' : 'Добавление клиники'}
        </h1>
        <p className="content-description">Заполните информацию о клинике</p>
      </div>



      <form onSubmit={handleSubmit} className="clinic-form space-y-6">
        <div className="form-header-actions">
          <button type="button" className="back-form-btn" onClick={onCancel}>
            <i className="fas fa-arrow-left"></i> Назад
          </button>
          <button type="submit" className="save-btn" disabled={mutation.isPending}>
            {mutation.isPending ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Название клиники *</label>
            <input 
              type="text" 
              name="name"
              className="form-control" 
              placeholder="Введите название клиники" 
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Юр. наименование</label>
            <input 
              type="text" 
              name="legalName"
              className="form-control" 
              placeholder="Полное юридическое наименование организации" 
              value={formData.legalName}
              onChange={(e) => handleChange("legalName", e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Адрес *</label>
            <input 
              type="text" 
              name="address"
              className="form-control" 
              placeholder="г. Калуга, ул. Ленина, 10" 
              value={formData.address}
              onChange={(e) => handleChange("address", e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Телефон</label>
            <InputMask
              mask="+7 (999) 999-99-99"
              value={formData.phone}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange("phone", e.target.value)}
              maskChar=" "
            >
              {(inputProps: any) => (
                <input 
                  {...inputProps}
                  type="tel" 
                  name="phone"
                  className="form-control" 
                  placeholder="+7 (___) ___-__-__"
                />
              )}
            </InputMask>
          </div>
          <div className="form-group">
            <label className="form-label">Дополнительный телефон</label>
            <InputMask
              mask="+7 (999) 999-99-99"
              value={formData.phoneExtra}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleChange("phoneExtra", e.target.value)}
              maskChar=" "
            >
              {(inputProps: any) => (
                <input 
                  {...inputProps}
                  type="tel" 
                  name="phoneExtra"
                  className="form-control" 
                  placeholder="+7 (___) ___-__-__"
                />
              )}
            </InputMask>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Email</label>
            <input 
              type="email" 
              name="email"
              className="form-control" 
              placeholder="info@clinic.ru" 
              value={formData.email}
              onChange={(e) => handleChange("email", e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Сайт</label>
            <input 
              type="url" 
              name="website"
              className="form-control" 
              placeholder="https://clinic.ru" 
              value={formData.website}
              onChange={(e) => handleChange("website", e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group form-full-row">
            <label className="form-label">Время работы</label>
            <WorkingHoursEditor 
              value={formData.workingHours}
              onChange={handleWorkingHoursChange}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Профиль клиники</label>
            <select 
              name="profile"
              className="form-control" 
              value={formData.profile}
              onChange={(e) => handleChange("profile", e.target.value)}
            >
              <option value="plastic-surgery">Пластическая хирургия</option>
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group form-full-row">
            <label className="form-label">Описание</label>
            <textarea 
              name="description"
              className="form-control" 
              rows={3}
              placeholder="Краткое описание клиники и её специализации"
              value={formData.description}
              onChange={(e) => handleChange("description", e.target.value)}
            />
          </div>
        </div>

        {/* Дополнительная кнопка сохранения под описанием */}
        <div className="form-footer-actions" style={{ 
          marginTop: '20px', 
          marginBottom: '20px',
          padding: '15px 0', 
          borderTop: '1px solid #ddd',
          borderBottom: '1px solid #ddd',
          display: 'flex',
          justifyContent: 'center',
          gap: '15px',
          backgroundColor: '#f9f9f9',
          width: '100%',
          zIndex: 1,
          position: 'relative'
        }}>
          <button type="button" className="back-form-btn" onClick={onCancel} style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 15px',
            backgroundColor: 'transparent',
            border: '1px solid #ddd',
            borderRadius: '4px',
            color: '#333',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '500'
          }}>
            <i className="fas fa-arrow-left"></i> Назад
          </button>
          <button type="submit" className="save-btn" disabled={mutation.isPending} style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '12px 25px',
            backgroundColor: '#00d4aa',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: mutation.isPending ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: '600',
            opacity: mutation.isPending ? 0.7 : 1
          }}>
            {mutation.isPending ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Логотип клиники</label>
            

            
            <div className="logo-upload-container">
              <AsyncFileUpload
                fileType="clinicLogo"
                userId="current_user"
                clinicId="default"
                onComplete={handleLogoUploadComplete}
                onError={handleLogoUploadError}
              />
              
              {/* Превью логотипа над кнопкой */}
              {(logoPreview || formData.logoUrl) && (
                <div style={{ marginBottom: '15px' }}>
                  <div className="logo-preview-wrapper" style={{ 
                    position: 'relative',
                    border: '2px solid #ddd',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    display: 'inline-block',
                    backgroundColor: '#f9f9f9'
                  }}>
                    <img 
                      id="logo-preview" 
                      src={logoPreview || formData.logoUrl} 
                      alt="Предпросмотр логотипа" 
                      style={{ 
                        width: '150px', 
                        height: '150px', 
                        objectFit: 'cover',
                        display: 'block'
                      }}
                    />
                    <button 
                      type="button" 
                      onClick={removeLogoPreview}
                      title="Удалить логотип"
                      style={{
                        position: 'absolute',
                        top: '8px',
                        right: '8px',
                        background: '#ff4757',
                        color: 'white',
                        border: 'none',
                        borderRadius: '50%',
                        width: '28px',
                        height: '28px',
                        cursor: 'pointer',
                        fontSize: '16px',
                        fontWeight: 'bold',
                        lineHeight: '1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                        zIndex: 10
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}
            </div>
            

          </div>
          
          <div className="form-group">
            <label className="form-label">Фотографии клиники</label>
            <div className="photos-upload-container">
              <MultipleFileUpload
                fileType="clinicPhoto"
                userId="current_user"
                clinicId="default"
                maxFiles={10}
                onComplete={handleMultiplePhotosUploadComplete}
                onError={handlePhotosUploadError}
              />
              <div className="photos-preview-container" id="photos-preview">
                <div style={{ marginTop: '15px', minHeight: '100px' }}>
                  <p style={{ fontSize: '12px', color: '#666', marginBottom: '10px' }}>
                    Загружено фотографий: {photoPreviews.length}
                  </p>
                  {photoPreviews.length > 0 && photoPreviews.map((preview, index) => (
                    <div 
                      key={`photo-${index}`}
                      className="photo-preview-item"
                      style={{ 
                        position: 'relative', 
                        display: 'inline-block', 
                        margin: '5px',
                        border: '2px solid #ddd',
                        borderRadius: '8px',
                        overflow: 'hidden'
                      }}
                    >
                      <img 
                        src={preview} 
                        alt={`Предпросмотр ${index + 1}`}
                        style={{ 
                          width: '100px', 
                          height: '80px', 
                          objectFit: 'cover',
                          display: 'block'
                        }}
                      />
                      <button 
                        type="button" 
                        className="remove-photo-btn"
                        onClick={() => removePhotoPreview(index)}
                        title={`Удалить фото ${index + 1}`}
                        style={{
                          position: 'absolute',
                          top: '5px',
                          right: '5px',
                          background: '#ff4757',
                          color: 'white',
                          border: 'none',
                          borderRadius: '50%',
                          width: '22px',
                          height: '22px',
                          cursor: 'pointer',
                          fontSize: '14px',
                          lineHeight: '1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Дополнительная кнопка сохранения снизу для удобства */}
        <div className="form-footer-actions" style={{ 
          marginTop: '30px', 
          padding: '20px 0', 
          borderTop: '1px solid #eee',
          display: 'flex',
          justifyContent: 'center',
          gap: '15px'
        }}>
          <button type="button" className="back-form-btn" onClick={onCancel}>
            <i className="fas fa-arrow-left"></i> Назад
          </button>
          <button type="submit" className="save-btn" disabled={mutation.isPending}>
            {mutation.isPending ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </form>
    </div>
  );
}