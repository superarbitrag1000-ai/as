import { sql } from 'drizzle-orm';
import { 
  pgTable, 
  varchar, 
  text, 
  integer, 
  timestamp, 
  decimal, 
  boolean, 
  uuid,
  jsonb,
  index 
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// Sessions table for Express sessions
export const sessions = pgTable("sessions", {
  sid: varchar("sid").primaryKey(),
  sess: jsonb("sess").notNull(),
  expire: timestamp("expire").notNull(),
}, (table) => [
  index("IDX_session_expire").on(table.expire),
]);

// Users table for administrators
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  position: varchar("position", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  email: varchar("email", { length: 255 }).unique().notNull(),
  password: varchar("password", { length: 255 }),
  role: varchar("role", { length: 20 }).default("admin"),
  status: varchar("status", { length: 20 }).default("active"), // active, blocked, pending
  isEmailVerified: boolean("is_email_verified").default(false),
  isPhoneVerified: boolean("is_phone_verified").default(false),
  city: varchar("city", { length: 100 }),
  profileImageUrl: text("profile_image_url"),
  lastLoginAt: timestamp("last_login_at"),
  tempPassword: varchar("temp_password", { length: 255 }),
  tempPasswordExpires: timestamp("temp_password_expires"),
  resetPasswordToken: varchar("reset_password_token", { length: 255 }),
  resetPasswordExpires: timestamp("reset_password_expires"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_users_email").on(table.email),
  index("idx_users_status").on(table.status),
  index("idx_users_role").on(table.role),
]);

// Clinic accounts table for authentication
export const clinicAccounts = pgTable("clinic_accounts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email", { length: 255 }).unique().notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  isVerified: boolean("is_verified").default(false),
  status: varchar("status", { length: 20 }).default("active"), // active, blocked, pending
  verificationToken: varchar("verification_token", { length: 255 }),
  resetPasswordToken: varchar("reset_password_token", { length: 255 }),
  resetPasswordExpires: timestamp("reset_password_expires"),
  tempPassword: varchar("temp_password", { length: 255 }),
  tempPasswordExpires: timestamp("temp_password_expires"),
  lastLoginAt: timestamp("last_login_at"),
  clinicId: uuid("clinic_id").references(() => clinics.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_clinic_accounts_email").on(table.email),
  index("idx_clinic_accounts_status").on(table.status),
  index("idx_clinic_accounts_verification_token").on(table.verificationToken),
  index("idx_clinic_accounts_reset_token").on(table.resetPasswordToken),
]);

// Phone verification codes for registration
export const phoneVerifications = pgTable("phone_verifications", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  phone: varchar("phone", { length: 20 }).notNull(),
  code: varchar("code", { length: 10 }).notNull(),
  method: varchar("method", { length: 10 }).notNull(), // 'sms' or 'call'
  isUsed: boolean("is_used").default(false),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_phone_verifications_phone").on(table.phone),
  index("idx_phone_verifications_code").on(table.code),
]);

// Email verifications table
export const emailVerifications = pgTable("email_verifications", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email", { length: 255 }).notNull(),
  code: varchar("code", { length: 10 }).notNull(),
  isUsed: boolean("is_used").default(false),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_email_verifications_email").on(table.email),
  index("idx_email_verifications_code").on(table.code),
]);

// User notifications table for mass emails
export const userNotifications = pgTable("user_notifications", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  subject: varchar("subject", { length: 255 }).notNull(),
  message: text("message").notNull(),
  recipients: jsonb("recipients").notNull(), // array of user emails
  sentBy: varchar("sent_by", { length: 255 }).notNull(), // super admin email
  sentAt: timestamp("sent_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_user_notifications_sent_by").on(table.sentBy),
  index("idx_user_notifications_sent_at").on(table.sentAt),
]);

// Registration requests for clinics
export const registrationRequests = pgTable("registration_requests", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  city: varchar("city", { length: 100 }).notNull(),
  clinicName: varchar("clinic_name", { length: 255 }).notNull(),
  clinicAddress: text("clinic_address"),
  representativeName: varchar("representative_name", { length: 255 }).notNull(),
  position: varchar("position", { length: 255 }),
  phone: varchar("phone", { length: 20 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  isPhoneVerified: boolean("is_phone_verified").default(false),
  status: varchar("status", { length: 20 }).default("pending"), // pending, approved, rejected
  rejectionReason: text("rejection_reason"),
  createdUserId: varchar("created_user_id"),
  createdClinicId: uuid("created_clinic_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_registration_requests_email").on(table.email),
  index("idx_registration_requests_phone").on(table.phone),
  index("idx_registration_requests_status").on(table.status),
]);

// Clinics table
export const clinics = pgTable("clinics", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  legalName: varchar("legal_name", { length: 255 }),
  inn: varchar("inn", { length: 12 }),
  ogrn: varchar("ogrn", { length: 15 }),
  description: text("description"),
  address: text("address").notNull(),
  city: varchar("city", { length: 100 }),
  phone: varchar("phone", { length: 20 }),
  phoneExtra: varchar("phone_extra", { length: 20 }),
  email: varchar("email", { length: 255 }),
  website: varchar("website", { length: 255 }),
  workingHours: text("working_hours"),
  workingHoursStructured: jsonb("working_hours_structured"),
  profile: varchar("profile", { length: 100 }),
  whatsapp: varchar("whatsapp", { length: 255 }),
  telegram: varchar("telegram", { length: 255 }),
  youtube: varchar("youtube", { length: 255 }),
  vk: varchar("vk", { length: 255 }),
  logoUrl: text("logo_url"),
  photos: text("photos").array(),
  advantages: text("advantages").array(),
  servicePrices: jsonb("service_prices"),
  isHidden: boolean("is_hidden").default(false),
  deletedAt: timestamp("deleted_at"),
  userId: varchar("user_id").references(() => users.id),
  createdByAdminId: varchar("created_by_admin_id").references(() => users.id),
  isDirectCreated: boolean("is_direct_created").default(false),
  // License data fields
  licenseData: jsonb("license_data"), // JSON array of license objects
  licenseVerified: boolean("license_verified").default(false),
  licenseVerifiedAt: timestamp("license_verified_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_clinics_is_hidden").on(table.isHidden),
  index("idx_clinics_deleted_at").on(table.deletedAt),
  index("idx_clinics_user_id").on(table.userId),
  index("idx_clinics_created_by_admin").on(table.createdByAdminId),
  index("idx_clinics_is_direct_created").on(table.isDirectCreated),
  index("idx_clinics_name").on(table.name),
  index("idx_clinics_created_at").on(table.createdAt),
]);

// Doctors table
export const doctors = pgTable("doctors", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  middleName: varchar("middle_name", { length: 100 }),
  specialties: text("specialties").array().notNull(),
  experience: text("experience"),
  practiceStartYear: integer("practice_start_year"),
  qualification: varchar("qualification", { length: 255 }),
  academicDegree: varchar("academic_degree", { length: 255 }),
  consultationPrice: decimal("consultation_price", { precision: 10, scale: 2 }),
  treatmentProfiles: text("treatment_profiles").array(),
  photoUrl: text("photo_url"),
  isHidden: boolean("is_hidden").default(false),
  clinicId: uuid("clinic_id").references(() => clinics.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_doctors_clinic_id").on(table.clinicId),
  index("idx_doctors_is_hidden").on(table.isHidden),
  index("idx_doctors_clinic_hidden").on(table.clinicId, table.isHidden),
  index("idx_doctors_name").on(table.firstName, table.lastName),
  index("idx_doctors_specialties").using("gin", table.specialties),
  index("idx_doctors_practice_year").on(table.practiceStartYear),
]);

// Doctor work experience
export const doctorWorkExperience = pgTable("doctor_work_experience", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: uuid("doctor_id").references(() => doctors.id).notNull(),
  institution: varchar("institution", { length: 255 }).notNull(),
  period: varchar("period", { length: 100 }).notNull(),
  position: varchar("position", { length: 255 }).notNull(),
  sortOrder: integer("sort_order").default(0),
}, (table) => [
  index("idx_doctor_work_experience_doctor_id").on(table.doctorId),
]);

// Doctor education
export const doctorEducation = pgTable("doctor_education", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: uuid("doctor_id").references(() => doctors.id).notNull(),
  institution: varchar("institution", { length: 255 }).notNull(),
  year: varchar("year", { length: 10 }).notNull(),
  specialty: varchar("specialty", { length: 255 }).notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").default(0),
}, (table) => [
  index("idx_doctor_education_doctor_id").on(table.doctorId),
]);

// Doctor professional development / internships
export const doctorProfessionalDevelopment = pgTable("doctor_professional_development", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  doctorId: uuid("doctor_id").references(() => doctors.id).notNull(),
  institution: varchar("institution", { length: 255 }).notNull(),
  period: varchar("period", { length: 100 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").default(0),
}, (table) => [
  index("idx_doctor_professional_development_doctor_id").on(table.doctorId),
]);

// Services table
export const services = pgTable("services", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  category: varchar("category", { length: 100 }).notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  isHidden: boolean("is_hidden").default(false),
  clinicId: uuid("clinic_id").references(() => clinics.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_services_clinic_id").on(table.clinicId),
  index("idx_services_is_hidden").on(table.isHidden),
  index("idx_services_clinic_hidden").on(table.clinicId, table.isHidden),
  index("idx_services_category").on(table.category),
]);

// Promotions table
export const promotions = pgTable("promotions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  originalPrice: decimal("original_price", { precision: 10, scale: 2 }),
  discountPrice: decimal("discount_price", { precision: 10, scale: 2 }),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date").notNull(),
  isHidden: boolean("is_hidden").default(false),
  clinicId: uuid("clinic_id").references(() => clinics.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_promotions_clinic_id").on(table.clinicId),
  index("idx_promotions_is_hidden").on(table.isHidden),
  index("idx_promotions_clinic_hidden").on(table.clinicId, table.isHidden),
  index("idx_promotions_dates").on(table.startDate, table.endDate),
]);

// Appointments table
export const appointments = pgTable("appointments", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  clientName: varchar("client_name", { length: 255 }).notNull(),
  clientPhone: varchar("client_phone", { length: 20 }).notNull(),
  clientEmail: varchar("client_email", { length: 255 }),
  appointmentDate: timestamp("appointment_date").notNull(),
  serviceId: uuid("service_id").references(() => services.id),
  doctorId: uuid("doctor_id").references(() => doctors.id).notNull(),
  clinicId: uuid("clinic_id").references(() => clinics.id).notNull(),
  status: varchar("status", { length: 50 }).default("pending"), // pending, confirmed, cancelled, completed
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_appointments_clinic_id").on(table.clinicId),
  index("idx_appointments_doctor_id").on(table.doctorId),
  index("idx_appointments_service_id").on(table.serviceId),
  index("idx_appointments_status").on(table.status),
  index("idx_appointments_date").on(table.appointmentDate),
  index("idx_appointments_client_phone").on(table.clientPhone),
]);

// Reviews table
export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  author: varchar("author", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }),
  rating: integer("rating").notNull(),
  content: text("content").notNull(),
  type: varchar("type", { length: 20 }).notNull(), // doctor, clinic
  targetId: uuid("target_id"), // doctor_id or clinic_id
  status: varchar("status", { length: 20 }).default("pending"), // pending, published, rejected
  rejectionReason: text("rejection_reason"),
  adminComment: text("admin_comment"),
  moderatedAt: timestamp("moderated_at"),
  verified: boolean("verified").default(false),
  clinicId: uuid("clinic_id").references(() => clinics.id).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_reviews_clinic_id").on(table.clinicId),
  index("idx_reviews_target_id").on(table.targetId),
  index("idx_reviews_status").on(table.status),
  index("idx_reviews_type").on(table.type),
  index("idx_reviews_rating").on(table.rating),
  index("idx_reviews_created_at").on(table.createdAt),
]);

// Review responses table
export const reviewResponses = pgTable("review_responses", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  reviewId: uuid("review_id").references(() => reviews.id).notNull(),
  author: varchar("author", { length: 255 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_review_responses_review_id").on(table.reviewId),
]);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  clinics: many(clinics),
}));

export const clinicAccountsRelations = relations(clinicAccounts, ({ one }) => ({
  clinic: one(clinics, {
    fields: [clinicAccounts.clinicId],
    references: [clinics.id],
  }),
}));

export const clinicsRelations = relations(clinics, ({ one, many }) => ({
  user: one(users, {
    fields: [clinics.userId],
    references: [users.id],
  }),
  account: one(clinicAccounts, {
    fields: [clinics.id],
    references: [clinicAccounts.clinicId],
  }),
  doctors: many(doctors),
  services: many(services),
  promotions: many(promotions),
  appointments: many(appointments),
  reviews: many(reviews),
}));

export const doctorsRelations = relations(doctors, ({ one, many }) => ({
  clinic: one(clinics, {
    fields: [doctors.clinicId],
    references: [clinics.id],
  }),
  workExperience: many(doctorWorkExperience),
  education: many(doctorEducation),
  professionalDevelopment: many(doctorProfessionalDevelopment),
  appointments: many(appointments),
}));

export const doctorWorkExperienceRelations = relations(doctorWorkExperience, ({ one }) => ({
  doctor: one(doctors, {
    fields: [doctorWorkExperience.doctorId],
    references: [doctors.id],
  }),
}));

export const doctorEducationRelations = relations(doctorEducation, ({ one }) => ({
  doctor: one(doctors, {
    fields: [doctorEducation.doctorId],
    references: [doctors.id],
  }),
}));

export const doctorProfessionalDevelopmentRelations = relations(doctorProfessionalDevelopment, ({ one }) => ({
  doctor: one(doctors, {
    fields: [doctorProfessionalDevelopment.doctorId],
    references: [doctors.id],
  }),
}));

export const servicesRelations = relations(services, ({ one, many }) => ({
  clinic: one(clinics, {
    fields: [services.clinicId],
    references: [clinics.id],
  }),
  appointments: many(appointments),
}));

export const promotionsRelations = relations(promotions, ({ one }) => ({
  clinic: one(clinics, {
    fields: [promotions.clinicId],
    references: [clinics.id],
  }),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  clinic: one(clinics, {
    fields: [appointments.clinicId],
    references: [clinics.id],
  }),
  doctor: one(doctors, {
    fields: [appointments.doctorId],
    references: [doctors.id],
  }),
  service: one(services, {
    fields: [appointments.serviceId],
    references: [services.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one, many }) => ({
  clinic: one(clinics, {
    fields: [reviews.clinicId],
    references: [clinics.id],
  }),
  responses: many(reviewResponses),
}));

export const reviewResponsesRelations = relations(reviewResponses, ({ one }) => ({
  review: one(reviews, {
    fields: [reviewResponses.reviewId],
    references: [reviews.id],
  }),
}));

// License files table for manually uploaded licenses
export const licenseFiles = pgTable("license_files", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: uuid("clinic_id").references(() => clinics.id, { onDelete: "cascade" }).notNull(),
  licenseNumber: varchar("license_number", { length: 100 }).notNull(),
  licenseType: varchar("license_type", { length: 100 }).notNull(),
  issueDate: timestamp("issue_date").notNull(),
  expiryDate: timestamp("expiry_date"),
  organizationName: varchar("organization_name", { length: 255 }).notNull(),
  activities: jsonb("activities").default('[]'), // Array of license activities
  fileName: varchar("file_name", { length: 255 }).notNull(),
  fileUrl: text("file_url").notNull(),
  fileSize: integer("file_size"),
  mimeType: varchar("mime_type", { length: 100 }),
  uploadedBy: varchar("uploaded_by", { length: 255 }),
  notes: text("notes"),
  status: varchar("status", { length: 20 }).default("active"), // active, expired, revoked
  isVerified: boolean("is_verified").default(false),
  verifiedBy: varchar("verified_by", { length: 255 }),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_license_files_clinic_id").on(table.clinicId),
  index("idx_license_files_license_number").on(table.licenseNumber),
  index("idx_license_files_status").on(table.status),
]);

export const licenseFilesRelations = relations(licenseFiles, ({ one }) => ({
  clinic: one(clinics, {
    fields: [licenseFiles.clinicId],
    references: [clinics.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true, updatedAt: true });
export const insertClinicAccountSchema = createInsertSchema(clinicAccounts).omit({ id: true, createdAt: true, updatedAt: true });
export const insertPhoneVerificationSchema = createInsertSchema(phoneVerifications).omit({ id: true, createdAt: true });
export const insertRegistrationRequestSchema = createInsertSchema(registrationRequests).omit({ id: true, createdAt: true, updatedAt: true });
export const insertClinicSchema = createInsertSchema(clinics).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDoctorSchema = createInsertSchema(doctors).omit({ id: true, createdAt: true, updatedAt: true });
export const insertServiceSchema = createInsertSchema(services).omit({ id: true, createdAt: true, updatedAt: true });
export const insertPromotionSchema = createInsertSchema(promotions).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAppointmentSchema = createInsertSchema(appointments).omit({ id: true, createdAt: true, updatedAt: true });
export const insertReviewSchema = createInsertSchema(reviews).omit({ id: true, createdAt: true, updatedAt: true });
export const insertReviewResponseSchema = createInsertSchema(reviewResponses).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDoctorWorkExperienceSchema = createInsertSchema(doctorWorkExperience).omit({ id: true });
export const insertDoctorEducationSchema = createInsertSchema(doctorEducation).omit({ id: true });
export const insertDoctorProfessionalDevelopmentSchema = createInsertSchema(doctorProfessionalDevelopment).omit({ id: true });
export const insertUserNotificationSchema = createInsertSchema(userNotifications).omit({ id: true, createdAt: true });
export const insertLicenseFileSchema = createInsertSchema(licenseFiles).omit({ id: true, createdAt: true, updatedAt: true });

// Select schemas
export const selectUserSchema = createSelectSchema(users);
export const selectClinicAccountSchema = createSelectSchema(clinicAccounts);
export const selectPhoneVerificationSchema = createSelectSchema(phoneVerifications);
export const selectRegistrationRequestSchema = createSelectSchema(registrationRequests);
export const selectClinicSchema = createSelectSchema(clinics);
export const selectDoctorSchema = createSelectSchema(doctors);
export const selectServiceSchema = createSelectSchema(services);
export const selectPromotionSchema = createSelectSchema(promotions);
export const selectAppointmentSchema = createSelectSchema(appointments);
export const selectReviewSchema = createSelectSchema(reviews);
export const selectReviewResponseSchema = createSelectSchema(reviewResponses);
export const selectDoctorWorkExperienceSchema = createSelectSchema(doctorWorkExperience);
export const selectDoctorEducationSchema = createSelectSchema(doctorEducation);
export const selectDoctorProfessionalDevelopmentSchema = createSelectSchema(doctorProfessionalDevelopment);
export const selectUserNotificationSchema = createSelectSchema(userNotifications);
export const selectLicenseFileSchema = createSelectSchema(licenseFiles);

// Types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertClinicAccount = z.infer<typeof insertClinicAccountSchema>;
export type InsertPhoneVerification = z.infer<typeof insertPhoneVerificationSchema>;
export type InsertRegistrationRequest = z.infer<typeof insertRegistrationRequestSchema>;
export type InsertClinic = z.infer<typeof insertClinicSchema>;
export type InsertDoctor = z.infer<typeof insertDoctorSchema>;
export type InsertService = z.infer<typeof insertServiceSchema>;
export type InsertPromotion = z.infer<typeof insertPromotionSchema>;
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type InsertReviewResponse = z.infer<typeof insertReviewResponseSchema>;
export type InsertDoctorWorkExperience = z.infer<typeof insertDoctorWorkExperienceSchema>;
export type InsertDoctorEducation = z.infer<typeof insertDoctorEducationSchema>;
export type InsertDoctorProfessionalDevelopment = z.infer<typeof insertDoctorProfessionalDevelopmentSchema>;
export type InsertUserNotification = z.infer<typeof insertUserNotificationSchema>;
export type InsertLicenseFile = z.infer<typeof insertLicenseFileSchema>;

export type User = typeof users.$inferSelect;
export type ClinicAccount = typeof clinicAccounts.$inferSelect;
export type PhoneVerification = typeof phoneVerifications.$inferSelect;
export type RegistrationRequest = typeof registrationRequests.$inferSelect;
export type Clinic = typeof clinics.$inferSelect;
export type Doctor = typeof doctors.$inferSelect;
export type Service = typeof services.$inferSelect;
export type Promotion = typeof promotions.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type Review = typeof reviews.$inferSelect & {
  responses?: ReviewResponse[];
};
export type ReviewResponse = typeof reviewResponses.$inferSelect;
export type DoctorWorkExperience = typeof doctorWorkExperience.$inferSelect;
export type DoctorEducation = typeof doctorEducation.$inferSelect;
export type DoctorProfessionalDevelopment = typeof doctorProfessionalDevelopment.$inferSelect;
export type UserNotification = typeof userNotifications.$inferSelect;
export type LicenseFile = typeof licenseFiles.$inferSelect;
