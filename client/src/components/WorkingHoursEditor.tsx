import { useState, useEffect } from "react";

interface WorkingDay {
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  breakStart?: string;
  breakEnd?: string;
}

interface WorkingHoursData {
  monday: WorkingDay;
  tuesday: WorkingDay;
  wednesday: WorkingDay;
  thursday: WorkingDay;
  friday: WorkingDay;
  saturday: WorkingDay;
  sunday: WorkingDay;
  template: string;
}

interface WorkingHoursEditorProps {
  value: string; // Текущее значение из формы (строка)
  initialData?: WorkingHoursData | null; // Начальные структурированные данные для восстановления выбранных табов
  onChange: (value: string, structuredData: WorkingHoursData) => void;
}

// Предустановленные шаблоны
const TEMPLATES = {
  weekdays: {
    name: "Будни",
    data: {
      monday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
      tuesday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
      wednesday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
      thursday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
      friday: { isOpen: true, openTime: "09:00", closeTime: "18:00" },
      saturday: { isOpen: false, openTime: "", closeTime: "" },
      sunday: { isOpen: false, openTime: "", closeTime: "" },
      template: "weekdays"
    }
  },
  daily: {
    name: "Ежедневно",
    data: {
      monday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      tuesday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      wednesday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      thursday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      friday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      saturday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      sunday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      template: "daily"
    }
  },
  weekends: {
    name: "Выходные",
    data: {
      monday: { isOpen: true, openTime: "00:00", closeTime: "24:00" },
      tuesday: { isOpen: true, openTime: "00:00", closeTime: "24:00" },
      wednesday: { isOpen: true, openTime: "00:00", closeTime: "24:00" },
      thursday: { isOpen: true, openTime: "00:00", closeTime: "24:00" },
      friday: { isOpen: true, openTime: "00:00", closeTime: "24:00" },
      saturday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      sunday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      template: "weekends"
    }
  },
  withBreak: {
    name: "Перерыв",
    data: {
      monday: { isOpen: true, openTime: "00:00", closeTime: "24:00", breakStart: "12:00", breakEnd: "13:00" },
      tuesday: { isOpen: true, openTime: "00:00", closeTime: "24:00", breakStart: "12:00", breakEnd: "13:00" },
      wednesday: { isOpen: true, openTime: "00:00", closeTime: "24:00", breakStart: "12:00", breakEnd: "13:00" },
      thursday: { isOpen: true, openTime: "00:00", closeTime: "24:00", breakStart: "12:00", breakEnd: "13:00" },
      friday: { isOpen: true, openTime: "00:00", closeTime: "24:00", breakStart: "12:00", breakEnd: "13:00" },
      saturday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      sunday: { isOpen: true, openTime: "10:00", closeTime: "18:00" },
      template: "withBreak"
    }
  }
};

const DAY_NAMES = {
  monday: "Понедельник",
  tuesday: "Вторник", 
  wednesday: "Среда",
  thursday: "Четверг",
  friday: "Пятница",
  saturday: "Суббота",
  sunday: "Воскресенье"
};

const DAY_ABBR = {
  monday: "Пн",
  tuesday: "Вт", 
  wednesday: "Ср",
  thursday: "Чт",
  friday: "Пт",
  saturday: "Сб",
  sunday: "Вс"
};

// Компонент кастомного селектора времени с ограниченными минутами
function TimeSelector({ value, disabled, onChange }: { 
  value: string; 
  disabled: boolean; 
  onChange: (value: string) => void; 
}) {
  const hours = Array.from({ length: 24 }, (_, i) => i.toString().padStart(2, '0'));
  const minutes = ['00', '15', '30', '45'];
  
  const [currentHour, currentMinute] = value && value.includes(':') ? value.split(':') : ['09', '00'];
  
  const handleHourChange = (hour: string) => {
    onChange(`${hour}:${currentMinute}`);
  };
  
  const handleMinuteChange = (minute: string) => {
    onChange(`${currentHour}:${minute}`);
  };
  
  return (
    <div className="time-selector">
      <select 
        value={currentHour} 
        disabled={disabled}
        className="working-hours-time-input time-hour-select"
        onChange={(e) => handleHourChange(e.target.value)}
      >
        {hours.map(hour => (
          <option key={hour} value={hour}>{hour}</option>
        ))}
      </select>
      <span className="time-separator">:</span>
      <select 
        value={currentMinute} 
        disabled={disabled}
        className="working-hours-time-input time-minute-select"
        onChange={(e) => handleMinuteChange(e.target.value)}
      >
        {minutes.map(minute => (
          <option key={minute} value={minute}>{minute}</option>
        ))}
      </select>
    </div>
  );
}

// Функция для округления времени до ближайших 15 минут
function roundToQuarterHour(timeString: string): string {
  if (!timeString) return timeString;
  
  const [hours, minutes] = timeString.split(':').map(Number);
  const roundedMinutes = Math.round(minutes / 15) * 15;
  
  if (roundedMinutes === 60) {
    return `${(hours + 1).toString().padStart(2, '0')}:00`;
  }
  
  return `${hours.toString().padStart(2, '0')}:${roundedMinutes.toString().padStart(2, '0')}`;
}

function formatWorkingHours(data: WorkingHoursData): string {
  const days = Object.keys(data).filter(key => key !== 'template') as (keyof typeof DAY_ABBR)[];
  const workingDays: string[] = [];
  
  let currentRange: string[] = [];
  let currentTime = "";
  
  for (const day of days) {
    const dayData = data[day];
    if (dayData.isOpen) {
      let timeStr = `${dayData.openTime}-${dayData.closeTime}`;
      
      // Добавляем информацию о перерыве если есть
      if (dayData.breakStart && dayData.breakEnd) {
        timeStr += `, перерыв ${dayData.breakStart}-${dayData.breakEnd}`;
      }
      if (currentTime === timeStr) {
        currentRange.push(DAY_ABBR[day]);
      } else {
        if (currentRange.length > 0) {
          const rangeStr = currentRange.length > 1 
            ? `${currentRange[0]}-${currentRange[currentRange.length - 1]}`
            : currentRange[0];
          workingDays.push(`${rangeStr}: ${currentTime}`);
        }
        currentRange = [DAY_ABBR[day]];
        currentTime = timeStr;
      }
    } else {
      if (currentRange.length > 0) {
        const rangeStr = currentRange.length > 1 
          ? `${currentRange[0]}-${currentRange[currentRange.length - 1]}`
          : currentRange[0];
        workingDays.push(`${rangeStr}: ${currentTime}`);
        currentRange = [];
        currentTime = "";
      }
    }
  }
  
  if (currentRange.length > 0) {
    const rangeStr = currentRange.length > 1 
      ? `${currentRange[0]}-${currentRange[currentRange.length - 1]}`
      : currentRange[0];
    workingDays.push(`${rangeStr}: ${currentTime}`);
  }
  
  return workingDays.join(", ");
}

export default function WorkingHoursEditor({ value, initialData, onChange }: WorkingHoursEditorProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<string>("weekdays");
  const [workingHours, setWorkingHours] = useState<WorkingHoursData>(TEMPLATES.weekdays.data);

  console.log("WorkingHoursEditor загружен, value:", value);

  // Инициализация при загрузке компонента
  useEffect(() => {
    if (initialData) {
      console.log('🔄 Восстанавливаем структурированные данные:', initialData);
      setWorkingHours(initialData);
      setSelectedTemplate(initialData.template || 'custom');
    } else if (value && value.trim()) {
      // Если есть значение - пытаемся определить шаблон или устанавливаем кастомный
      // Пока оставляем базовый шаблон
    }
  }, [initialData]);

  const handleTemplateSelect = (templateKey: string) => {
    setSelectedTemplate(templateKey);
    const template = TEMPLATES[templateKey as keyof typeof TEMPLATES];
    setWorkingHours(template.data);
    const formattedText = formatWorkingHours(template.data);
    onChange(formattedText, template.data);
  };



  // Валидация времени
  const validateTime = (timeString: string): boolean => {
    const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
    return timeRegex.test(timeString) || timeString === "24:00";
  };

  const handleDayChange = (day: keyof WorkingHoursData, field: keyof WorkingDay, value: string | boolean) => {
    if (day === 'template') return;
    
    let processedValue = value;
    
    // Округление времени до ближайших 15 минут
    if (typeof value === 'string' && (field === 'openTime' || field === 'closeTime' || field === 'breakStart' || field === 'breakEnd')) {
      if (value && validateTime(value)) {
        processedValue = roundToQuarterHour(value);
      } else if (value && !validateTime(value)) {
        return; // Игнорируем некорректные значения времени
      }
    }
    
    let updatedHours = {
      ...workingHours,
      [day]: {
        ...workingHours[day],
        [field]: processedValue
      },
      template: "custom"
    };
    
    // Автозаполнение стандартным рабочим временем при включении дня
    if (field === 'isOpen' && value === true) {
      const currentDay = updatedHours[day];
      if (!currentDay.openTime) {
        updatedHours[day].openTime = "09:00";
      }
      if (!currentDay.closeTime) {
        updatedHours[day].closeTime = "18:00";
      }
    } else if (field === 'isOpen' && value === false) {
      // Очищаем время и перерыв когда день закрыт
      updatedHours[day].openTime = "";
      updatedHours[day].closeTime = "";
      updatedHours[day].breakStart = "";
      updatedHours[day].breakEnd = "";
    }
    
    setWorkingHours(updatedHours);
    const formattedText = formatWorkingHours(updatedHours);
    onChange(formattedText, updatedHours);
  };

  return (
    <div className="working-hours-editor">
      <div className="working-hours-template-selector">
        <select 
          className="working-hours-select" 
          value={selectedTemplate}
          onChange={(e) => handleTemplateSelect(e.target.value)}
        >
          {Object.entries(TEMPLATES).map(([key, template]) => (
            <option key={key} value={key}>{template.name}</option>
          ))}
        </select>
      </div>

      <div className="working-hours-editor-content">
          <div className="working-hours-grid">
            {Object.entries(DAY_NAMES).map(([dayKey, dayName]) => {
              const day = dayKey as keyof WorkingHoursData;
              if (day === 'template') return null;
              const dayData = workingHours[day];
              
              return (
                <div key={day} className={`working-hours-day-row ${dayData.isOpen ? 'active' : 'inactive'} ${dayData.breakStart ? 'with-break' : 'no-break'}`}>
                  <label className="working-hours-day-label">{dayName}</label>
                  
                  <label className="working-hours-checkbox-wrapper">
                    <input
                      type="checkbox"
                      className="working-hours-checkbox"
                      checked={dayData.isOpen}
                      onChange={(e) => handleDayChange(day, "isOpen", e.target.checked)}
                    />
                    Работает
                  </label>
                  
                  <TimeSelector
                    value={dayData.openTime}
                    disabled={!dayData.isOpen}
                    onChange={(value) => handleDayChange(day, "openTime", value)}
                  />
                  
                  <span className="working-hours-separator">—</span>
                  
                  <TimeSelector
                    value={dayData.closeTime === "24:00" ? "23:59" : dayData.closeTime}
                    disabled={!dayData.isOpen}
                    onChange={(value) => {
                      const adjustedValue = value === "23:59" ? "24:00" : value;
                      handleDayChange(day, "closeTime", adjustedValue);
                    }}
                  />
                  
                  {dayData.breakStart && (
                    <>
                      <span className="working-hours-break-label">перерыв</span>
                      
                      <TimeSelector
                        value={dayData.breakStart}
                        disabled={!dayData.isOpen}
                        onChange={(value) => handleDayChange(day, "breakStart", value)}
                      />
                      
                      <span className="working-hours-separator">—</span>
                      
                      <TimeSelector
                        value={dayData.breakEnd || ''}
                        disabled={!dayData.isOpen}
                        onChange={(value) => handleDayChange(day, "breakEnd", value)}
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>
          
          <div className="working-hours-preview">
            <strong>Результат:</strong> {formatWorkingHours(workingHours)}
          </div>
        </div>
    </div>
  );
}