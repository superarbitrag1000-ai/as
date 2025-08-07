import {
  users,
  clinics,
  doctors,
  services,
  promotions,
  appointments,
  reviews,
  reviewResponses,
  doctorWorkExperience,
  doctorEducation,
  doctorProfessionalDevelopment,
  type User,
  type Clinic,
  type Doctor,
  type Service,
  type Promotion,
  type Appointment,
  type Review,
  type ReviewResponse,
  type DoctorWorkExperience,
  type DoctorEducation,
  type DoctorProfessionalDevelopment,
  type InsertUser,
  type InsertClinic,
  type InsertDoctor,
  type InsertService,
  type InsertPromotion,
  type InsertAppointment,
  type InsertReview,
  type InsertReviewResponse,
  type InsertDoctorWorkExperience,
  type InsertDoctorEducation,
  type InsertDoctorProfessionalDevelopment,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, isNull, isNotNull } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User>;

  // Clinic operations
  getClinics(ownerId: string): Promise<Clinic[]>;
  getDeletedClinics(ownerId: string): Promise<Clinic[]>;
  getAllDeletedClinics(): Promise<Clinic[]>;
  getClinic(id: string): Promise<Clinic | undefined>;
  createClinic(clinic: InsertClinic): Promise<Clinic>;
  updateClinic(id: string, clinic: Partial<InsertClinic>): Promise<Clinic>;
  deleteClinic(id: string): Promise<void>;
  restoreClinic(id: string): Promise<Clinic>;
  permanentlyDeleteClinic(id: string): Promise<void>;

  // Doctor operations
  getDoctors(clinicId?: string): Promise<Doctor[]>;
  getDoctorsForUser(userId: string): Promise<Doctor[]>; // Новый оптимизированный метод
  getDoctor(id: string): Promise<Doctor | undefined>;
  createDoctor(doctor: InsertDoctor): Promise<Doctor>;
  updateDoctor(id: string, doctor: Partial<InsertDoctor>): Promise<Doctor>;
  deleteDoctor(id: string): Promise<void>;
  getDoctorWorkExperience(doctorId: string): Promise<DoctorWorkExperience[]>;
  createDoctorWorkExperience(doctorId: string, experience: InsertDoctorWorkExperience): Promise<DoctorWorkExperience>;
  deleteDoctorWorkExperience(id: string): Promise<void>;
  getDoctorEducation(doctorId: string): Promise<DoctorEducation[]>;
  createDoctorEducation(doctorId: string, education: InsertDoctorEducation): Promise<DoctorEducation>;
  deleteDoctorEducation(id: string): Promise<void>;

  // Service operations
  getServices(clinicId?: string): Promise<Service[]>;
  getService(id: string): Promise<Service | undefined>;
  createService(service: InsertService): Promise<Service>;
  updateService(id: string, service: Partial<InsertService>): Promise<Service>;
  deleteService(id: string): Promise<void>;

  // Promotion operations
  getPromotions(clinicId?: string): Promise<Promotion[]>;
  getPromotion(id: string): Promise<Promotion | undefined>;
  createPromotion(promotion: InsertPromotion): Promise<Promotion>;
  updatePromotion(id: string, promotion: Partial<InsertPromotion>): Promise<Promotion>;
  deletePromotion(id: string): Promise<void>;

  // Appointment operations
  getAppointments(clinicId?: string): Promise<Appointment[]>;
  getAppointment(id: string): Promise<Appointment | undefined>;
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: string, appointment: Partial<InsertAppointment>): Promise<Appointment>;
  deleteAppointment(id: string): Promise<void>;

  // Review operations
  getReviews(clinicId?: string): Promise<Review[]>;
  getReview(id: string): Promise<Review | undefined>;
  createReview(review: InsertReview): Promise<Review>;
  updateReview(id: string, review: Partial<InsertReview>): Promise<Review>;
  deleteReview(id: string): Promise<void>;
  getReviewResponses(reviewId: string): Promise<ReviewResponse[]>;
  createReviewResponse(response: InsertReviewResponse): Promise<ReviewResponse>;
  updateReviewResponse(id: string, response: Partial<InsertReviewResponse>): Promise<ReviewResponse>;

  // Statistics
  getStats(ownerId: string): Promise<{
    clinicsCount: number;
    doctorsCount: number;
    reviewsCount: number;
    appointmentsCount: number;
    averageRating: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: string, insertUser: Partial<InsertUser>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...insertUser, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  // Clinic operations
  async getClinics(userId: string): Promise<Clinic[]> {
    // Исключаем удаленные клиники (где deletedAt IS NOT NULL)
    return await db.select().from(clinics)
      .where(and(eq(clinics.userId, userId), isNull(clinics.deletedAt)))
      .orderBy(desc(clinics.createdAt));
  }

  async getDeletedClinics(userId: string): Promise<Clinic[]> {
    // Получаем только удаленные клиники (где deletedAt IS NOT NULL)
    return await db.select().from(clinics)
      .where(and(eq(clinics.userId, userId), isNotNull(clinics.deletedAt)))
      .orderBy(desc(clinics.deletedAt));
  }

  async getAllDeletedClinics(): Promise<Clinic[]> {
    // Для супер-админа - получаем все удаленные клиники независимо от владельца
    return await db.select().from(clinics)
      .where(isNotNull(clinics.deletedAt))
      .orderBy(desc(clinics.deletedAt));
  }

  async getClinic(id: string): Promise<Clinic | undefined> {
    const [clinic] = await db.select().from(clinics).where(eq(clinics.id, id));
    return clinic;
  }

  async createClinic(insertClinic: InsertClinic): Promise<Clinic> {
    const [clinic] = await db.insert(clinics).values(insertClinic).returning();
    return clinic;
  }

  async updateClinic(id: string, insertClinic: Partial<InsertClinic>): Promise<Clinic> {
    const [clinic] = await db
      .update(clinics)
      .set({ ...insertClinic, updatedAt: new Date() })
      .where(eq(clinics.id, id))
      .returning();
    return clinic;
  }

  async deleteClinic(id: string): Promise<void> {
    // Мягкое удаление - устанавливаем deletedAt вместо удаления записи
    await db.update(clinics)
      .set({ deletedAt: new Date() })
      .where(eq(clinics.id, id));
  }

  async restoreClinic(id: string): Promise<Clinic> {
    // Восстановление клиники - убираем deletedAt
    const [clinic] = await db.update(clinics)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(eq(clinics.id, id))
      .returning();
    return clinic;
  }

  async permanentlyDeleteClinic(id: string): Promise<void> {
    // Удаляем все связанные данные перед удалением клиники в правильном порядке
    
    // 1. Удаляем промоции
    await db.delete(promotions).where(eq(promotions.clinicId, id));
    
    // 2. Удаляем услуги
    await db.delete(services).where(eq(services.clinicId, id));
    
    // 3. Удаляем образование, опыт работы и профессиональное развитие врачей этой клиники
    const clinicDoctors = await db.select({ id: doctors.id }).from(doctors).where(eq(doctors.clinicId, id));
    for (const doctor of clinicDoctors) {
      await db.delete(doctorEducation).where(eq(doctorEducation.doctorId, doctor.id));
      await db.delete(doctorWorkExperience).where(eq(doctorWorkExperience.doctorId, doctor.id));
      await db.delete(doctorProfessionalDevelopment).where(eq(doctorProfessionalDevelopment.doctorId, doctor.id));
    }
    
    // 4. Удаляем врачей
    await db.delete(doctors).where(eq(doctors.clinicId, id));
    
    // 5. Удаляем записи
    await db.delete(appointments).where(eq(appointments.clinicId, id));
    
    // 6. Получаем все отзывы клиники для удаления ответов
    const clinicReviews = await db.select({ id: reviews.id }).from(reviews).where(eq(reviews.clinicId, id));
    
    // 7. Удаляем ответы на отзывы (СНАЧАЛА ответы, потом отзывы!)
    for (const review of clinicReviews) {
      await db.delete(reviewResponses).where(eq(reviewResponses.reviewId, review.id));
    }
    
    // 8. Удаляем отзывы
    await db.delete(reviews).where(eq(reviews.clinicId, id));
    
    // 9. Наконец удаляем саму клинику
    await db.delete(clinics).where(eq(clinics.id, id));
  }

  // Doctor operations
  async getDoctors(clinicId?: string): Promise<Doctor[]> {
    if (clinicId) {
      // Для конкретной клиники - сначала проверяем видимость клиники
      const clinic = await db.select({ isHidden: clinics.isHidden }).from(clinics).where(eq(clinics.id, clinicId));
      if (!clinic.length || clinic[0].isHidden) {
        return [];
      }
      
      // Возвращаем врачей только этой клиники
      return await db
        .select()
        .from(doctors)
        .where(eq(doctors.clinicId, clinicId))
        .orderBy(desc(doctors.createdAt));
    }
    
    // Для всех клиник - используем подзапрос для эффективной фильтрации
    return await db
      .select()
      .from(doctors)
      .where(sql`${doctors.clinicId} IN (SELECT id FROM ${clinics} WHERE is_hidden = false)`)
      .orderBy(desc(doctors.createdAt));
  }

  // Новый оптимизированный метод для получения врачей конкретного пользователя
  async getDoctorsForUser(userId: string): Promise<Doctor[]> {
    // Используем эффективный JOIN запрос для получения всех врачей пользователя
    const result = await db
      .select({
        id: doctors.id,
        firstName: doctors.firstName,
        lastName: doctors.lastName,
        middleName: doctors.middleName,
        specialties: doctors.specialties,
        experience: doctors.experience,
        practiceStartYear: doctors.practiceStartYear,
        qualification: doctors.qualification,
        academicDegree: doctors.academicDegree,
        consultationPrice: doctors.consultationPrice,
        treatmentProfiles: doctors.treatmentProfiles,
        photoUrl: doctors.photoUrl,
        isHidden: doctors.isHidden,
        clinicId: doctors.clinicId,
        createdAt: doctors.createdAt,
        updatedAt: doctors.updatedAt,
      })
      .from(doctors)
      .innerJoin(clinics, eq(doctors.clinicId, clinics.id))
      .where(and(
        eq(clinics.userId, userId),
        isNull(clinics.deletedAt) // Не показываем врачей удаленных клиник
      ))
      .orderBy(desc(doctors.createdAt));
    
    return result;
  }

  async getDoctor(id: string): Promise<Doctor | undefined> {
    const [doctor] = await db.select().from(doctors).where(eq(doctors.id, id));
    if (!doctor) return undefined;
    
    // Загружаем образование, опыт работы и профессиональное развитие
    const education = await db.select().from(doctorEducation).where(eq(doctorEducation.doctorId, id));
    const workExperience = await db.select().from(doctorWorkExperience).where(eq(doctorWorkExperience.doctorId, id));
    const professionalDevelopment = await db.select().from(doctorProfessionalDevelopment).where(eq(doctorProfessionalDevelopment.doctorId, id)).orderBy(doctorProfessionalDevelopment.sortOrder);
    
    return {
      ...doctor,
      education,
      workExperience,
      professionalDevelopment
    } as any;
  }

  async createDoctor(insertDoctor: InsertDoctor): Promise<Doctor> {
    console.log('📝 createDoctor received data:', {
      practiceStartYear: insertDoctor.practiceStartYear,
      typeof: typeof insertDoctor.practiceStartYear,
      allFields: Object.keys(insertDoctor)
    });
    
    // Вычисляем стаж на основе года начала практики
    const doctorData = {
      ...insertDoctor,
      experience: this.calculateExperience(insertDoctor.practiceStartYear ?? undefined, insertDoctor.qualification ?? undefined)
    };
    
    console.log('📊 Final doctorData being inserted:', {
      practiceStartYear: doctorData.practiceStartYear,
      experience: doctorData.experience
    });
    
    const [doctor] = await db.insert(doctors).values(doctorData).returning();
    console.log('✅ Doctor created with ID:', doctor.id, 'practiceStartYear:', doctor.practiceStartYear);
    return doctor;
  }

  async updateDoctor(id: string, insertDoctor: Partial<InsertDoctor>): Promise<Doctor> {
    // Для простых операций (например, изменение видимости) не обновляем updatedAt
    const updateData = insertDoctor.hasOwnProperty('isHidden') && Object.keys(insertDoctor).length === 1
      ? insertDoctor
      : { 
          ...insertDoctor, 
          updatedAt: new Date(),
          // Пересчитываем стаж при обновлении
          experience: this.calculateExperience(insertDoctor.practiceStartYear ?? undefined, insertDoctor.qualification ?? undefined)
        };
      
    const [doctor] = await db
      .update(doctors)
      .set(updateData)
      .where(eq(doctors.id, id))
      .returning();
    return doctor;
  }

  async deleteDoctor(id: string): Promise<void> {
    // Удаляем все связанные данные врача перед удалением самого врача
    
    // Удаляем образование врача
    await db.delete(doctorEducation).where(eq(doctorEducation.doctorId, id));
    
    // Удаляем опыт работы врача
    await db.delete(doctorWorkExperience).where(eq(doctorWorkExperience.doctorId, id));
    
    // Удаляем профессиональное развитие врача
    await db.delete(doctorProfessionalDevelopment).where(eq(doctorProfessionalDevelopment.doctorId, id));
    
    // Удаляем записи к врачу
    await db.delete(appointments).where(eq(appointments.doctorId, id));
    
    // Наконец удаляем самого врача
    await db.delete(doctors).where(eq(doctors.id, id));
  }

  async getDoctorWorkExperience(doctorId: string): Promise<DoctorWorkExperience[]> {
    return await db.select().from(doctorWorkExperience).where(eq(doctorWorkExperience.doctorId, doctorId));
  }

  async createDoctorWorkExperience(doctorId: string, experience: InsertDoctorWorkExperience): Promise<DoctorWorkExperience> {
    const workExpData = { ...experience, doctorId };
    const [workExp] = await db.insert(doctorWorkExperience).values(workExpData).returning();
    return workExp;
  }

  async updateDoctorWorkExperience(id: string, experience: Partial<InsertDoctorWorkExperience>): Promise<DoctorWorkExperience> {
    const [workExp] = await db
      .update(doctorWorkExperience)
      .set(experience)
      .where(eq(doctorWorkExperience.id, id))
      .returning();
    return workExp;
  }

  async deleteDoctorWorkExperience(id: string): Promise<void> {
    await db.delete(doctorWorkExperience).where(eq(doctorWorkExperience.id, id));
  }

  // Функция для вычисления стажа врача
  private calculateExperience(practiceStartYear?: number, qualification?: string): string {
    if (!practiceStartYear) {
      return qualification || "Стаж не указан";
    }
    
    const currentYear = new Date().getFullYear();
    const experience = currentYear - practiceStartYear;
    
    if (experience <= 0) {
      return qualification || "Начинающий специалист";
    }
    
    // Склоняем слово "год" правильно
    let yearText = "";
    if (experience % 10 === 1 && experience % 100 !== 11) {
      yearText = "год";
    } else if (experience % 10 >= 2 && experience % 10 <= 4 && (experience % 100 < 10 || experience % 100 >= 20)) {
      yearText = "года";
    } else {
      yearText = "лет";
    }
    
    const experienceText = `Стаж ${experience} ${yearText}`;
    
    // Добавляем квалификацию если есть
    if (qualification && qualification.trim()) {
      return `${experienceText}, ${qualification}`;
    }
    
    return experienceText;
  }

  // Функция для обновления стажа всех врачей
  async updateAllDoctorsExperience(): Promise<void> {
    const allDoctors = await db.select().from(doctors);
    
    for (const doctor of allDoctors) {
      const newExperience = this.calculateExperience(doctor.practiceStartYear ?? undefined, doctor.qualification ?? undefined);
      await db.update(doctors)
        .set({ experience: newExperience })
        .where(eq(doctors.id, doctor.id));
    }
  }

  async getDoctorEducation(doctorId: string): Promise<DoctorEducation[]> {
    return await db.select().from(doctorEducation).where(eq(doctorEducation.doctorId, doctorId));
  }

  async createDoctorEducation(doctorId: string, education: InsertDoctorEducation): Promise<DoctorEducation> {
    const educationData = { ...education, doctorId };
    const [edu] = await db.insert(doctorEducation).values(educationData).returning();
    return edu;
  }

  async updateDoctorEducation(id: string, education: Partial<InsertDoctorEducation>): Promise<DoctorEducation> {
    const [edu] = await db
      .update(doctorEducation)
      .set(education)
      .where(eq(doctorEducation.id, id))
      .returning();
    return edu;
  }

  async deleteDoctorEducation(id: string): Promise<void> {
    await db.delete(doctorEducation).where(eq(doctorEducation.id, id));
  }

  // Doctor Professional Development methods
  async getDoctorProfessionalDevelopment(doctorId: string): Promise<DoctorProfessionalDevelopment[]> {
    return await db
      .select()
      .from(doctorProfessionalDevelopment)
      .where(eq(doctorProfessionalDevelopment.doctorId, doctorId))
      .orderBy(doctorProfessionalDevelopment.sortOrder);
  }

  async createDoctorProfessionalDevelopment(doctorId: string, development: InsertDoctorProfessionalDevelopment): Promise<DoctorProfessionalDevelopment> {
    const developmentData = { ...development, doctorId };
    const [dev] = await db.insert(doctorProfessionalDevelopment).values(developmentData).returning();
    return dev;
  }

  async updateDoctorProfessionalDevelopment(id: string, development: Partial<InsertDoctorProfessionalDevelopment>): Promise<DoctorProfessionalDevelopment> {
    const [dev] = await db
      .update(doctorProfessionalDevelopment)
      .set(development)
      .where(eq(doctorProfessionalDevelopment.id, id))
      .returning();
    return dev;
  }

  async deleteDoctorProfessionalDevelopment(id: string): Promise<void> {
    await db.delete(doctorProfessionalDevelopment).where(eq(doctorProfessionalDevelopment.id, id));
  }

  // Service operations
  async getServices(clinicId?: string): Promise<Service[]> {
    if (clinicId) {
      // Для конкретной клиники - проверяем видимость клиники и возвращаем услуги
      const result = await db
        .select()
        .from(services)
        .innerJoin(clinics, eq(services.clinicId, clinics.id))
        .where(and(
          eq(services.clinicId, clinicId),
          eq(clinics.isHidden, false)
        ))
        .orderBy(desc(services.createdAt));
      return result.map(r => r.services);
    }
    
    // Для всех клиник - JOIN с видимыми клиниками для эффективной фильтрации
    const result = await db
      .select()
      .from(services)
      .innerJoin(clinics, eq(services.clinicId, clinics.id))
      .where(eq(clinics.isHidden, false))
      .orderBy(desc(services.createdAt));
    return result.map(r => r.services);
  }

  async getService(id: string): Promise<Service | undefined> {
    const [service] = await db.select().from(services).where(eq(services.id, id));
    return service;
  }

  async createService(insertService: InsertService): Promise<Service> {
    const [service] = await db.insert(services).values(insertService).returning();
    return service;
  }

  async updateService(id: string, insertService: Partial<InsertService>): Promise<Service> {
    const [service] = await db
      .update(services)
      .set({ ...insertService, updatedAt: new Date() })
      .where(eq(services.id, id))
      .returning();
    return service;
  }

  async deleteService(id: string): Promise<void> {
    await db.delete(services).where(eq(services.id, id));
  }

  // Promotion operations
  async getPromotions(clinicId?: string): Promise<Promotion[]> {
    if (clinicId) {
      // Для конкретной клиники - проверяем видимость клиники и возвращаем акции
      const result = await db
        .select()
        .from(promotions)
        .innerJoin(clinics, eq(promotions.clinicId, clinics.id))
        .where(and(
          eq(promotions.clinicId, clinicId),
          eq(clinics.isHidden, false)
        ))
        .orderBy(desc(promotions.createdAt));
      return result.map(r => r.promotions);
    }
    
    // Для всех клиник - JOIN с видимыми клиниками для эффективной фильтрации
    const result = await db
      .select()
      .from(promotions)
      .innerJoin(clinics, eq(promotions.clinicId, clinics.id))
      .where(eq(clinics.isHidden, false))
      .orderBy(desc(promotions.createdAt));
    return result.map(r => r.promotions);
  }

  async getPromotion(id: string): Promise<Promotion | undefined> {
    const [promotion] = await db.select().from(promotions).where(eq(promotions.id, id));
    return promotion;
  }

  async createPromotion(insertPromotion: InsertPromotion): Promise<Promotion> {
    const [promotion] = await db.insert(promotions).values(insertPromotion).returning();
    return promotion;
  }

  async updatePromotion(id: string, insertPromotion: Partial<InsertPromotion>): Promise<Promotion> {
    const [promotion] = await db
      .update(promotions)
      .set({ ...insertPromotion, updatedAt: new Date() })
      .where(eq(promotions.id, id))
      .returning();
    return promotion;
  }

  async deletePromotion(id: string): Promise<void> {
    await db.delete(promotions).where(eq(promotions.id, id));
  }

  // Appointment operations
  async getAppointments(clinicId?: string): Promise<Appointment[]> {
    if (clinicId) {
      // Для конкретной клиники - проверяем видимость клиники и возвращаем записи
      const result = await db
        .select()
        .from(appointments)
        .innerJoin(clinics, eq(appointments.clinicId, clinics.id))
        .where(and(
          eq(appointments.clinicId, clinicId),
          eq(clinics.isHidden, false)
        ))
        .orderBy(desc(appointments.createdAt));
      return result.map(r => r.appointments);
    }
    
    // Для всех клиник - JOIN с видимыми клиниками для эффективной фильтрации
    const result = await db
      .select()
      .from(appointments)
      .innerJoin(clinics, eq(appointments.clinicId, clinics.id))
      .where(eq(clinics.isHidden, false))
      .orderBy(desc(appointments.createdAt));
    return result.map(r => r.appointments);
  }

  async getAppointment(id: string): Promise<Appointment | undefined> {
    const [appointment] = await db.select().from(appointments).where(eq(appointments.id, id));
    return appointment;
  }

  async createAppointment(insertAppointment: InsertAppointment): Promise<Appointment> {
    const [appointment] = await db.insert(appointments).values(insertAppointment).returning();
    return appointment;
  }

  async updateAppointment(id: string, insertAppointment: Partial<InsertAppointment>): Promise<Appointment> {
    const [appointment] = await db
      .update(appointments)
      .set({ ...insertAppointment, updatedAt: new Date() })
      .where(eq(appointments.id, id))
      .returning();
    return appointment;
  }

  async deleteAppointment(id: string): Promise<void> {
    await db.delete(appointments).where(eq(appointments.id, id));
  }

  // Review operations
  async getReviews(clinicId?: string): Promise<Review[]> {
    // Получаем только отзывы из видимых клиnik
    const visibleClinicIds = await db.select({ id: clinics.id }).from(clinics).where(eq(clinics.isHidden, false));
    const visibleIds = visibleClinicIds.map(c => c.id);
    
    if (visibleIds.length === 0) {
      return [];
    }

    let rows;
    if (clinicId) {
      // Проверяем, что запрашиваемая клиника видима
      if (!visibleIds.includes(clinicId)) {
        return [];
      }
      rows = await db.select({
        review: reviews,
        responses: reviewResponses
      }).from(reviews)
      .leftJoin(reviewResponses, eq(reviews.id, reviewResponses.reviewId))
      .where(eq(reviews.clinicId, clinicId))
      .orderBy(desc(reviews.createdAt));
    } else {
      // Получаем все отзывы и фильтруем по видимым клиникам
      const allReviews = await db.select({
        review: reviews,
        responses: reviewResponses
      }).from(reviews)
      .leftJoin(reviewResponses, eq(reviews.id, reviewResponses.reviewId))
      .orderBy(desc(reviews.createdAt));
      
      rows = allReviews.filter(row => visibleIds.includes(row.review.clinicId));
    }
    
    // Group responses by review
    const reviewsMap = new Map();
    for (const row of rows) {
      const reviewId = row.review.id;
      if (!reviewsMap.has(reviewId)) {
        reviewsMap.set(reviewId, {
          ...row.review,
          responses: []
        });
      }
      if (row.responses) {
        reviewsMap.get(reviewId).responses.push(row.responses);
      }
    }
    
    return Array.from(reviewsMap.values());
  }

  async getReview(id: string): Promise<Review | undefined> {
    const [review] = await db.select().from(reviews).where(eq(reviews.id, id));
    return review;
  }

  async createReview(insertReview: InsertReview): Promise<Review> {
    const [review] = await db.insert(reviews).values(insertReview).returning();
    return review;
  }

  async updateReview(id: string, insertReview: Partial<InsertReview>): Promise<Review> {
    const [review] = await db
      .update(reviews)
      .set({ ...insertReview, updatedAt: new Date() })
      .where(eq(reviews.id, id))
      .returning();
    return review;
  }

  async deleteReview(id: string): Promise<void> {
    await db.delete(reviews).where(eq(reviews.id, id));
  }

  async getReviewResponses(reviewId: string): Promise<ReviewResponse[]> {
    return await db.select().from(reviewResponses).where(eq(reviewResponses.reviewId, reviewId));
  }

  async createReviewResponse(response: InsertReviewResponse): Promise<ReviewResponse> {
    // Check if response already exists for this review
    const existingResponses = await db.select().from(reviewResponses).where(eq(reviewResponses.reviewId, response.reviewId));
    
    if (existingResponses.length > 0) {
      // Update existing response instead of creating new one
      const [updatedResponse] = await db
        .update(reviewResponses)
        .set({ content: response.content, updatedAt: new Date() })
        .where(eq(reviewResponses.reviewId, response.reviewId))
        .returning();
      return updatedResponse;
    }
    
    // Create new response
    const [reviewResponse] = await db.insert(reviewResponses).values(response).returning();
    return reviewResponse;
  }

  async updateReviewResponse(id: string, response: Partial<InsertReviewResponse>): Promise<ReviewResponse> {
    const [reviewResponse] = await db
      .update(reviewResponses)
      .set({ ...response, updatedAt: new Date() })
      .where(eq(reviewResponses.id, id))
      .returning();
    return reviewResponse;
  }

  // Statistics
  async getStats(userId: string): Promise<{
    clinicsCount: number;
    doctorsCount: number;
    reviewsCount: number;
    appointmentsCount: number;
    averageRating: number;
  }> {
    // Get user's visible clinics only (not hidden)
    const userClinics = await db.select({ id: clinics.id }).from(clinics).where(and(
      eq(clinics.userId, userId),
      eq(clinics.isHidden, false)
    ));
    const clinicIds = userClinics.map(c => c.id);

    if (clinicIds.length === 0) {
      return {
        clinicsCount: 0,
        doctorsCount: 0,
        reviewsCount: 0,
        appointmentsCount: 0,
        averageRating: 0,
      };
    }

    // Count statistics по видимым клиникам using database queries for better performance
    const allDoctors = await db.select().from(doctors);
    const visibleDoctors = allDoctors.filter(doctor => doctor.clinicId && clinicIds.includes(doctor.clinicId));
    
    const allReviews = await db.select().from(reviews);
    const visibleReviews = allReviews.filter(review => clinicIds.includes(review.clinicId));
    
    const allAppointments = await db.select().from(appointments);
    const visibleAppointments = allAppointments.filter(appointment => clinicIds.includes(appointment.clinicId));
    
    const publishedReviews = visibleReviews.filter(review => review.status === 'published');
    const averageRating = publishedReviews.length > 0 
      ? publishedReviews.reduce((sum, review) => sum + (review.rating || 0), 0) / publishedReviews.length
      : 0;

    return {
      clinicsCount: clinicIds.length,
      doctorsCount: visibleDoctors.length,
      reviewsCount: visibleReviews.length,
      appointmentsCount: visibleAppointments.length,
      averageRating: Math.round(averageRating * 10) / 10,
    };
  }
}

export const storage = new DatabaseStorage();
