export type UserRole = 'patient' | 'doctor' | 'hospital' | 'admin';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';

export type HospitalType = 'Community Hospital' | 'Primary Clinic' | 'Diagnostic Center' | 'Urgent Care';

export type VisitType = 'In-Person' | 'Telehealth' | 'Follow-Up' | 'Lab Draw';
export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';

export type PrescriptionStatus = 'active' | 'completed' | 'paused';
export type MedicalCategory = 'Diagnosis' | 'Procedure' | 'Immunization' | 'Lab Result' | 'Allergy';
export type ConsentStatus = 'granted' | 'revoked' | 'expired';

export type NotificationCategory = 'medicine' | 'appointment' | 'emergency' | 'system';
export type NotificationChannel = 'in-app' | 'fcm-ready' | 'sms-stub';

export type StorageProviderName = 'local' | 'supabase' | 'r2';
export type DocumentCategory = 'Lab Report' | 'Prescription' | 'Diagnostic Document' | 'Patient Upload';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  phone?: string;
  demoSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PatientProfile {
  id: string;
  ownerId: string;
  fullName: string;
  dateOfBirth: string;
  bloodGroup: BloodGroup;
  allergies: string;
  chronicConditions: string;
  primaryHospitalId: string;
  insuranceNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Hospital {
  id: string;
  name: string;
  type: HospitalType;
  address: string;
  city: string;
  phone: string;
  hours: string;
  specialties: string;
  latitude: number;
  longitude: number;
  emergencyAvailable: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DoctorProfile {
  id: string;
  fullName: string;
  specialty: string;
  hospitalId: string;
  hospitalName: string;
  department: string;
  languages: string;
  availability: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Appointment {
  id: string;
  ownerId: string;
  patientName: string;
  doctorName: string;
  hospitalName: string;
  department: string;
  appointmentDate: string;
  appointmentTime: string;
  visitType: VisitType;
  status: AppointmentStatus;
  reason: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Prescription {
  id: string;
  ownerId: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  prescribedBy: string;
  startDate: string;
  endDate: string;
  status: PrescriptionStatus;
  notes: string;
  reminderEnabled: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicalHistoryRecord {
  id: string;
  ownerId: string;
  title: string;
  category: MedicalCategory;
  recordedDate: string;
  providerName: string;
  summary: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EmergencyContact {
  id: string;
  ownerId: string;
  fullName: string;
  relationship: string;
  phone: string;
  isPrimary: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConsentRecord {
  id: string;
  ownerId: string;
  recipientName: string;
  scope: string;
  purpose: string;
  status: ConsentStatus;
  expiresOn: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  ownerId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  channel: NotificationChannel;
  scheduledFor: string;
  read: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MedicalDocument {
  id: string;
  ownerId: string;
  storageKey: string;
  provider: StorageProviderName;
  originalName: string;
  category: DocumentCategory;
  mimeType: string;
  sizeBytes: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StorageHealthResponse {
  activeProvider: StorageProviderName;
  maxUploadSizeMb: number;
  usedBytes: number;
  fileCount: number;
  freeTierLimitBytes: number;
  providers: {
    name: StorageProviderName;
    label: string;
    configured: boolean;
    costNote: string;
  }[];
  otpProvider: {
    active: string;
    configured: boolean;
    devMode: boolean;
    costNote: string;
  };
  freeTierLimits: {
    service: string;
    plan: string;
    allowance: string;
    paidWarning: string;
  }[];
}

export type AppSection =
  | 'overview'
  | 'records'
  | 'appointments'
  | 'prescriptions'
  | 'documents'
  | 'clinics'
  | 'notifications'
  | 'infrastructure';
