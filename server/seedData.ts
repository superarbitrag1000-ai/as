import { db } from "./db";
import { users, clinics, doctors, services, reviews, doctorWorkExperience, doctorEducation } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function seedDatabase() {
  console.log("Начинаю загрузку тестовых данных...");

  try {
    // Очищаем зависимые данные
    await db.delete(doctorEducation);
    await db.delete(doctorWorkExperience);
    await db.delete(reviews);
    await db.delete(services);
    await db.delete(doctors);
    await db.delete(clinics);
    console.log("✓ Старые данные очищены");
    
    // Проверяем или создаем администратора
    let [admin] = await db.select().from(users).where(eq(users.email, "admin@pricedoc.ru"));
    
    if (!admin) {
      [admin] = await db.insert(users).values({
        fullName: "Александр Иванов",
        position: "Системный администратор",
        phone: "+7 (999) 123-45-67",
        email: "admin@pricedoc.ru",
        city: "Калуга",
        profileImageUrl: "https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg"
      }).returning();
      console.log("✓ Администратор создан");
    } else {
      console.log("✓ Используем существующего администратора");
    }

    // Создаем клиники
    const clinicsData = [
      {
        name: 'Клиника "ЛЮДИ"',
        inn: "4027123456",
        ogrn: "1024027890123",
        address: "г. Калуга, ул. Ленина, 10",
        phone: "+7 (4842) 123-456",
        phoneExtra: "+7 (4842) 123-457",
        email: "info@clinic-ludi.ru",
        website: "https://clinic-ludi.ru",
        workingHours: "пн-пт 8:00-20:00, сб 9:00-18:00",
        profile: "medical-center",
        whatsapp: "+7 (999) 123-4567",
        telegram: "@clinic_ludi",
        youtube: "ClinicLudi",
        vk: "clinic_ludi",
        description: "Многопрофильный медицинский центр с 15-летним опытом работы",
        logoUrl: "https://pricedoc.ru/upload/iblock/logo1.jpg",
        photos: [
          "https://pricedoc.ru/upload/iblock/photo1.jpg",
          "https://pricedoc.ru/upload/iblock/photo2.jpg",
          "https://pricedoc.ru/upload/iblock/photo3.jpg"
        ],
        advantages: ["online", "stationary", "installment"],
        ownerId: admin.id
      },
      {
        name: "Estetic Clinic",
        inn: "4027234567",
        ogrn: "1024027890234",
        address: "г. Калуга, пр. Маркса, 25",
        phone: "+7 (4842) 234-567",
        phoneExtra: "+7 (4842) 234-568",
        email: "info@estetic-clinic.ru",
        website: "https://estetic-clinic.ru",
        workingHours: "пн-сб 9:00-21:00",
        profile: "cosmetology",
        whatsapp: "+7 (999) 234-5678",
        telegram: "@estetic_clinic",
        youtube: "EsteticClinic",
        vk: "estetic_clinic",
        description: "Клиника эстетической медицины и пластической хирургии",
        logoUrl: "https://pricedoc.ru/upload/iblock/logo2.jpg",
        photos: [
          "https://pricedoc.ru/upload/iblock/photo4.jpg",
          "https://pricedoc.ru/upload/iblock/photo5.jpg"
        ],
        advantages: ["online", "lab", "3d", "parking"],
        ownerId: admin.id
      },
      {
        name: "Новая клиника",
        inn: "4027345678",
        ogrn: "1024027890345",
        address: "г. Калуга, ул. Кирова, 15",
        phone: "+7 (4842) 345-678",
        email: "info@new-clinic.ru",
        website: "https://new-clinic.ru",
        workingHours: "пн-пт 8:30-19:00",
        profile: "stomatology",
        description: "Современная стоматологическая клиника",
        logoUrl: "https://pricedoc.ru/upload/iblock/logo3.jpg",
        photos: [],
        advantages: ["modern", "guarantee"],
        ownerId: admin.id
      }
    ];

    const insertedClinics = await db.insert(clinics).values(clinicsData).returning();
    console.log("✓ Клиники созданы");

    // Создаем врачей (данные из HTML верстки)
    const doctorsData = [
      {
        firstName: "Владимир",
        lastName: "Демченко", 
        middleName: "Александрович",
        specialties: ["Пластический хирург"],
        treatmentProfiles: ["Пластическая хирургия", "Эстетическая медицина"],
        practiceStartYear: 2005,
        qualification: "Врач высшей категории, к.м.н.",
        consultationPrice: "5000",
        experience: "Стаж работы более 18 лет в области пластической хирургии. Специализируется на эстетической хирургии лица и тела",
        photoUrl: "https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg",
        clinicId: insertedClinics[1].id, // Estetic Clinic
        reviewsCount: 124,
        isHidden: false
      },
      {
        firstName: "Виталий",
        lastName: "Головач",
        middleName: "Анатольевич", 
        specialties: ["Терапевт", "Кардиолог"],
        treatmentProfiles: ["Кардиология", "Терапия", "Общая медицина"],
        practiceStartYear: 2010,
        qualification: "Врач первой категории",
        consultationPrice: "3500",
        experience: "Специализируется на диагностике и лечении сердечно-сосудистых заболеваний",
        photoUrl: "https://pricedoc.ru/upload/iblock/a02/c5tsl61jttmc2vbhjy3d519iq1375q09.jpg",
        clinicId: insertedClinics[0].id, // Клиника "ЛЮДИ"
        reviewsCount: 98,
        isHidden: false
      }
    ];

    const insertedDoctors = await db.insert(doctors).values(doctorsData).returning();
    console.log("✓ Врачи созданы");

    // Добавляем опыт работы врачей
    const workExperienceData = [
      {
        doctorId: insertedDoctors[0].id,
        institution: "НИИ пластической хирургии им. В.И. Шухова",
        period: "2005-2010",
        position: "Младший научный сотрудник"
      },
      {
        doctorId: insertedDoctors[0].id,
        institution: "Клиника эстетической медицины \"Ренессанс\"",
        period: "2010-2015",
        position: "Ведущий пластический хирург"
      },
      {
        doctorId: insertedDoctors[0].id,
        institution: "Estetic Clinic",
        period: "2015-н.в.",
        position: "Главный врач отделения пластической хирургии"
      },
      {
        doctorId: insertedDoctors[1].id,
        institution: "Калужская областная больница",
        period: "2010-2018",
        position: "Врач-кардиолог отделения интенсивной терапии"
      },
      {
        doctorId: insertedDoctors[1].id,
        institution: "Клиника \"ЛЮДИ\"",
        period: "2018-н.в.",
        position: "Заведующий кардиологическим отделением"
      }
    ];

    await db.insert(doctorWorkExperience).values(workExperienceData);
    console.log("✓ Опыт работы врачей добавлен");

    // Добавляем образование врачей
    const educationData = [
      {
        doctorId: insertedDoctors[0].id,
        institution: "РНИМУ им. Н.И. Пирогова",
        year: "2005",
        specialty: "Лечебное дело",
        description: "Базовое образование, красный диплом"
      },
      {
        doctorId: insertedDoctors[0].id,
        institution: "РМАПО",
        year: "2007",
        specialty: "Пластическая хирургия",
        description: "Интернатура"
      },
      {
        doctorId: insertedDoctors[0].id,
        institution: "Московский институт пластической хирургии",
        year: "2012",
        specialty: "Пластическая и реконструктивная хирургия",
        description: "Кандидатская диссертация"
      },
      {
        doctorId: insertedDoctors[1].id,
        institution: "Калужский государственный университет им. К.Э. Циолковского",
        year: "2010",
        specialty: "Лечебное дело",
        description: "Базовое образование"
      },
      {
        doctorId: insertedDoctors[1].id,
        institution: "Российская медицинская академия последипломного образования",
        year: "2012",
        specialty: "Кардиология",
        description: "Ординатура"
      }
    ];

    await db.insert(doctorEducation).values(educationData);
    console.log("✓ Образование врачей добавлено");

    // Создаем услуги
    const servicesData = [
      // Пластическая хирургия - консультации
      {
        name: "Консультация пластического хирурга",
        category: "consultations",
        price: "5000",
        clinicId: insertedClinics[1].id
      },
      // Пластика груди
      {
        name: "Увеличение груди (Аугментационная маммопластика)",
        category: "breast",
        price: "300000",
        clinicId: insertedClinics[1].id
      },
      {
        name: "Подтяжка груди (Мастопексия)",
        category: "breast",
        price: "350000",
        clinicId: insertedClinics[1].id
      },
      {
        name: "Уменьшение груди (Редукционная маммопластика)",
        category: "breast",
        price: "350000",
        clinicId: insertedClinics[1].id
      },
      {
        name: "Гинекомастия",
        category: "breast",
        price: "180000",
        clinicId: insertedClinics[1].id
      },
      // Пластика лица
      {
        name: "Ринопластика",
        category: "face",
        price: "250000",
        clinicId: insertedClinics[1].id
      },
      {
        name: "Блефаропластика",
        category: "face",
        price: "150000",
        clinicId: insertedClinics[1].id
      },
      {
        name: "Подтяжка лица",
        category: "face",
        price: "400000",
        clinicId: insertedClinics[1].id
      },
      // Стоматология
      {
        name: "Консультация стоматолога",
        category: "consultation",
        price: "2500",
        clinicId: insertedClinics[2].id
      },
      {
        name: "Лечение кариеса",
        category: "treatment",
        price: "5000",
        clinicId: insertedClinics[2].id
      },
      {
        name: "Установка имплантата",
        category: "implants",
        price: "35000",
        clinicId: insertedClinics[2].id
      }
    ];

    await db.insert(services).values(servicesData);
    console.log("✓ Услуги созданы");

    // Создаем отзывы
    const reviewsData = [
      {
        author: "Мария Иванова",
        email: "maria@example.com",
        rating: 5,
        content: "Отличная клиника! Врачи профессионалы, современное оборудование. Очень довольна результатом операции.",
        type: "clinic",
        targetId: insertedClinics[1].id,
        status: "published",
        verified: true,
        clinicId: insertedClinics[1].id
      },
      {
        author: "Алексей Петров",
        email: "alexey@example.com",
        rating: 5,
        content: "Демченко В.А. - потрясающий хирург! Все прошло идеально, результат превзошел ожидания.",
        type: "doctor",
        targetId: insertedDoctors[0].id,
        status: "published",
        verified: true,
        clinicId: insertedClinics[1].id
      },
      {
        author: "Елена Сидорова",
        email: "elena@example.com",
        rating: 4,
        content: "Хорошая клиника, качественное лечение зубов. Врач внимательная, все объяснила.",
        type: "clinic",
        targetId: insertedClinics[2].id,
        status: "published",
        verified: true,
        clinicId: insertedClinics[2].id
      },
      {
        author: "Дмитрий Козлов",
        email: "dmitry@example.com",
        rating: 3,
        content: "В целом неплохо, но долго ждал в очереди. Качество лечения хорошее.",
        type: "clinic",
        targetId: insertedClinics[0].id,
        status: "pending",
        verified: false,
        clinicId: insertedClinics[0].id
      }
    ];

    await db.insert(reviews).values(reviewsData);
    console.log("✓ Отзывы созданы");

    console.log("🎉 Тестовые данные успешно загружены!");
    console.log("Статистика:");
    console.log(`- Администраторов: 1`);
    console.log(`- Клиник: ${insertedClinics.length}`);
    console.log(`- Врачей: ${insertedDoctors.length}`);
    console.log(`- Опыт работы записей: ${workExperienceData.length}`);
    console.log(`- Образование записей: ${educationData.length}`);
    console.log(`- Услуг: ${servicesData.length}`);
    console.log(`- Отзывов: ${reviewsData.length}`);

  } catch (error) {
    console.error("Ошибка при загрузке тестовых данных:", error);
    throw error;
  }
}