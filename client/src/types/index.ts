export interface DoctorWithExtraInfo {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  specialties: string[];
  experience?: string;
  practiceStartYear?: number;
  qualification?: string;
  consultationPrice?: string;
  treatmentProfiles?: string[];
  photoUrl?: string;
  isHidden: boolean;
  clinicId: string;
  workExperience?: WorkExperience[];
  education?: Education[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WorkExperience {
  id?: string;
  doctorId?: string;
  institution: string;
  period: string;
  position: string;
}

export interface Education {
  id?: string;
  doctorId?: string;
  institution: string;
  year: string;
  specialty: string;
  description?: string;
}

export interface ProfessionalDevelopment {
  id?: string;
  doctorId?: string;
  institution: string;
  period: string;
  title: string;  
  description?: string;
  sortOrder?: number;
}

export interface ReviewWithResponse {
  id: string;
  author: string;
  email?: string;
  rating: number;
  content: string;
  type: 'doctor' | 'clinic';
  targetId?: string;
  status: 'pending' | 'published' | 'rejected';
  rejectionReason?: string;
  verified: boolean;
  clinicId: string;
  createdAt?: Date;
  updatedAt?: Date;
  responses?: ReviewResponse[];
}

export interface ReviewResponse {
  id: string;
  reviewId: string;
  author: string;
  content: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface StatisticsData {
  clinicsCount: number;
  doctorsCount: number;
  reviewsCount: number;
  appointmentsCount: number;
  averageRating: number;
  profileViews?: number;
  newReviews?: number;
  revenue?: number;
}
