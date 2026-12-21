import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';
import type {
  Appointment,
  AppNotification,
  ConsentRecord,
  DoctorProfile,
  EmergencyContact,
  Hospital,
  MedicalDocument,
  MedicalHistoryRecord,
  PatientProfile,
  Prescription,
  UserProfile,
  UserRole,
} from '../types/healthcare';

export interface WorkspaceDataset {
  userProfile: UserProfile | null;
  patientProfile: PatientProfile | null;
  hospitals: Hospital[];
  doctors: DoctorProfile[];
  appointments: Appointment[];
  prescriptions: Prescription[];
  medicalHistory: MedicalHistoryRecord[];
  emergencyContacts: EmergencyContact[];
  consentRecords: ConsentRecord[];
  notifications: AppNotification[];
  documents: MedicalDocument[];
  allUsers: UserProfile[];
}

function mapDocs<T extends { id: string }>(
  snapshot: Awaited<ReturnType<typeof getDocs>>
): T[] {
  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Record<string, unknown>),
  })) as T[];
}

async function listCollection<T extends { id: string }>(
  collectionName: string,
  constraints: QueryConstraint[]
): Promise<T[]> {
  try {
    const q = query(collection(db, collectionName), ...constraints);
    const snap = await getDocs(q);
    return mapDocs<T>(snap);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, collectionName);
  }
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const ref = doc(db, 'userProfiles', params.uid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      return { id: existing.id, ...(existing.data() as Omit<UserProfile, 'id'>) };
    }
    const defaultRole: UserRole =
      params.emailVerified && params.email === ADMIN_EMAIL ? 'admin' : 'patient';
    const payload = {
      uid: params.uid,
      email: params.email.slice(0, 200),
      displayName: (params.displayName || params.email.split('@')[0] || 'CivicCare User').slice(0, 120),
      role: defaultRole,
      demoSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: params.uid,
      uid: payload.uid,
      email: payload.email,
      displayName: payload.displayName,
      role: defaultRole,
      demoSeeded: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `userProfiles/${params.uid}`);
  }
}

export async function loadWorkspaceDataset(
  uid: string,
  isAdmin: boolean
): Promise<WorkspaceDataset> {
  const ownerFilter = isAdmin ? [] : [where('ownerId', '==', uid)];

  const [
    userProfileSnap,
    patientProfiles,
    hospitals,
    doctors,
    appointments,
    prescriptions,
    medicalHistory,
    emergencyContacts,
    consentRecords,
    notifications,
    documents,
    allUsers,
  ] = await Promise.all([
    getDoc(doc(db, 'userProfiles', uid)).catch((err) =>
      handleFirestoreError(err, OperationType.GET, `userProfiles/${uid}`)
    ),
    listCollection<PatientProfile>('patientProfiles', [...ownerFilter, limit(20)]),
    listCollection<Hospital>('hospitals', [limit(30)]),
    listCollection<DoctorProfile>('doctorProfiles', [limit(30)]),
    listCollection<Appointment>('appointments', [...ownerFilter, limit(50)]),
    listCollection<Prescription>('prescriptions', [...ownerFilter, limit(50)]),
    listCollection<MedicalHistoryRecord>('medicalHistory', [...ownerFilter, limit(50)]),
    listCollection<EmergencyContact>('emergencyContacts', [...ownerFilter, limit(20)]),
    listCollection<ConsentRecord>('consentRecords', [...ownerFilter, limit(30)]),
    listCollection<AppNotification>('notifications', [...ownerFilter, limit(50)]),
    listCollection<MedicalDocument>('medicalDocuments', [...ownerFilter, limit(40)]),
    isAdmin ? listCollection<UserProfile>('userProfiles', [limit(40)]) : Promise.resolve([]),
  ]);

  const userProfile = userProfileSnap.exists()
    ? ({ id: userProfileSnap.id, ...(userProfileSnap.data() as Omit<UserProfile, 'id'>) } as UserProfile)
    : null;

  const ownPatient = patientProfiles.find((p) => p.ownerId === uid) ?? patientProfiles[0] ?? null;

  return {
    userProfile,
    patientProfile: ownPatient,
    hospitals,
    doctors,
    appointments,
    prescriptions,
    medicalHistory,
    emergencyContacts,
    consentRecords,
    notifications,
    documents,
    allUsers,
  };
}

export async function seedFictionalDemoData(
  uid: string,
  displayName: string,
  isAdmin: boolean
): Promise<void> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  // Only admins write global directory hospitals & doctorProfiles;
  // regular patients still get their own complete fictional clinical records.
  if (isAdmin) {
    const sampleHospitals = [
      {
        id: 'hosp_harborview',
        name: 'Harborview Community Hospital',
        type: 'Community Hospital',
        address: '420 Civic Center Way',
        city: 'Portland',
        phone: '555-010-2400',
        hours: 'Open 24 Hours',
        specialties: 'Emergency, Cardiology, Internal Medicine, Pediatrics',
        latitude: 45.5152,
        longitude: -122.6784,
        emergencyAvailable: true,
      },
      {
        id: 'hosp_cedarpark',
        name: 'Cedar Park Primary Clinic',
        type: 'Primary Clinic',
        address: '1188 Hawthorne Blvd',
        city: 'Portland',
        phone: '555-010-3190',
        hours: 'Mon-Sat 8:00 AM - 6:00 PM',
        specialties: 'Family Medicine, Preventive Care, Immunizations',
        latitude: 45.5122,
        longitude: -122.654,
        emergencyAvailable: false,
      },
      {
        id: 'hosp_westside_lab',
        name: 'Westside Diagnostics & Lab',
        type: 'Diagnostic Center',
        address: '890 NW Flanders St',
        city: 'Portland',
        phone: '555-010-4420',
        hours: 'Mon-Fri 7:00 AM - 5:00 PM',
        specialties: 'Blood Work, Imaging, ECG, Ultrasound',
        latitude: 45.5256,
        longitude: -122.6798,
        emergencyAvailable: false,
      },
      {
        id: 'hosp_riverbend',
        name: 'Riverbend Urgent Care',
        type: 'Urgent Care',
        address: '2150 SE Division St',
        city: 'Portland',
        phone: '555-010-5810',
        hours: 'Daily 7:00 AM - 10:00 PM',
        specialties: 'Urgent Care, Minor Injuries, X-Ray',
        latitude: 45.5048,
        longitude: -122.6432,
        emergencyAvailable: true,
      },
    ];
    for (const h of sampleHospitals) {
      batch.set(doc(db, 'hospitals', h.id), { ...h, createdAt: now, updatedAt: now });
    }

    const sampleDoctors = [
      {
        id: 'doc_amara_cole',
        fullName: 'Dr. Amara Cole',
        specialty: 'Internal Medicine',
        hospitalId: 'hosp_harborview',
        hospitalName: 'Harborview Community Hospital',
        department: 'Primary Care',
        languages: 'English, Spanish',
        availability: 'Mon, Wed, Fri · 9:00 AM - 4:30 PM',
      },
      {
        id: 'doc_daniel_okafor',
        fullName: 'Dr. Daniel Okafor',
        specialty: 'Cardiology',
        hospitalId: 'hosp_harborview',
        hospitalName: 'Harborview Community Hospital',
        department: 'Heart & Vascular',
        languages: 'English',
        availability: 'Tue, Thu · 10:00 AM - 5:00 PM',
      },
      {
        id: 'doc_meera_nair',
        fullName: 'Dr. Meera Nair',
        specialty: 'Family Medicine',
        hospitalId: 'hosp_cedarpark',
        hospitalName: 'Cedar Park Primary Clinic',
        department: 'Outpatient Care',
        languages: 'English, Hindi, Malayalam',
        availability: 'Mon-Thu · 8:30 AM - 3:30 PM',
      },
    ];
    for (const d of sampleDoctors) {
      batch.set(doc(db, 'doctorProfiles', d.id), { ...d, createdAt: now, updatedAt: now });
    }
  }

  batch.set(doc(db, 'patientProfiles', `pat_${uid}`), {
    ownerId: uid,
    fullName: (displayName || 'Maya Lin (Fictional Test)').slice(0, 120),
    dateOfBirth: '1989-04-18',
    bloodGroup: 'O+',
    allergies: 'Penicillin (mild rash), seasonal ragweed',
    chronicConditions: 'Mild essential hypertension (monitored)',
    primaryHospitalId: 'hosp_harborview',
    insuranceNote: 'Fictional Test Plan · Zero-Cost Dev Record',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'appointments', `apt_${uid}_1`), {
    ownerId: uid,
    patientName: (displayName || 'Maya Lin').slice(0, 120),
    doctorName: 'Dr. Amara Cole',
    hospitalName: 'Harborview Community Hospital',
    department: 'Primary Care',
    appointmentDate: '2026-12-28',
    appointmentTime: '10:30 AM',
    visitType: 'In-Person',
    status: 'scheduled',
    reason: 'Routine quarterly blood pressure and wellness check (fictional)',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'appointments', `apt_${uid}_2`), {
    ownerId: uid,
    patientName: (displayName || 'Maya Lin').slice(0, 120),
    doctorName: 'Dr. Daniel Okafor',
    hospitalName: 'Harborview Community Hospital',
    department: 'Cardiology',
    appointmentDate: '2027-01-12',
    appointmentTime: '2:15 PM',
    visitType: 'Telehealth',
    status: 'scheduled',
    reason: 'Review home blood pressure log and medication tolerance',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'prescriptions', `rx_${uid}_1`), {
    ownerId: uid,
    medicationName: 'Lisinopril',
    dosage: '10 mg tablet',
    frequency: 'Once daily · Morning',
    prescribedBy: 'Dr. Daniel Okafor',
    startDate: '2026-09-15',
    endDate: '2027-03-15',
    status: 'active',
    notes: 'Take with water; monitor dizziness during first week (fictional).',
    reminderEnabled: true,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'prescriptions', `rx_${uid}_2`), {
    ownerId: uid,
    medicationName: 'Vitamin D3',
    dosage: '2000 IU softgel',
    frequency: 'Once daily · With lunch',
    prescribedBy: 'Dr. Amara Cole',
    startDate: '2026-10-01',
    endDate: '2027-04-01',
    status: 'active',
    notes: 'Winter maintenance supplementation (fictional).',
    reminderEnabled: true,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'medicalHistory', `hist_${uid}_1`), {
    ownerId: uid,
    title: 'Annual Comprehensive Metabolic Panel',
    category: 'Lab Result',
    recordedDate: '2026-11-04',
    providerName: 'Westside Diagnostics & Lab',
    summary: 'Fasting glucose 92 mg/dL, eGFR > 90, lipid panel within nominal reference ranges (fictional).',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'medicalHistory', `hist_${uid}_2`), {
    ownerId: uid,
    title: 'Seasonal Influenza Immunization',
    category: 'Immunization',
    recordedDate: '2026-10-12',
    providerName: 'Cedar Park Primary Clinic',
    summary: 'Quadrivalent seasonal vaccine administered, left deltoid; no adverse reaction.',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'emergencyContacts', `ec_${uid}_1`), {
    ownerId: uid,
    fullName: 'Jordan Lin (Fictional)',
    relationship: 'Sibling',
    phone: '555-014-8821',
    isPrimary: true,
    notes: 'Available weekdays and evenings for emergency notification tests.',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'consentRecords', `con_${uid}_1`), {
    ownerId: uid,
    recipientName: 'Harborview Community Hospital',
    scope: 'Lab results, prescriptions, and appointment summary',
    purpose: 'Coordinated outpatient primary care and cardiology follow-up',
    status: 'granted',
    expiresOn: '2027-12-31',
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'notifications', `notif_${uid}_1`), {
    ownerId: uid,
    title: 'Morning Medication Reminder',
    message: 'Lisinopril 10 mg scheduled for 8:00 AM (in-app fallback active; SMS disabled to stay zero-cost).',
    category: 'medicine',
    channel: 'in-app',
    scheduledFor: '2026-12-21 08:00',
    read: false,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'notifications', `notif_${uid}_2`), {
    ownerId: uid,
    title: 'Upcoming Clinic Appointment',
    message: 'Reminder: Dr. Amara Cole at Harborview Community Hospital on 2026-12-28 at 10:30 AM.',
    category: 'appointment',
    channel: 'fcm-ready',
    scheduledFor: '2026-12-27 10:30',
    read: false,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'notifications', `notif_${uid}_3`), {
    ownerId: uid,
    title: 'Development Environment Notice',
    message: 'SMS OTP, WhatsApp, and transactional email are disabled by default to prevent paid charges. Use fictional patient data only.',
    category: 'system',
    channel: 'in-app',
    scheduledFor: '2026-12-20 09:00',
    read: true,
    createdAt: now,
    updatedAt: now,
  });

  batch.update(doc(db, 'userProfiles', uid), {
    demoSeeded: true,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedFictionalDemoData');
  }
}

export async function createAppointment(
  uid: string,
  input: Omit<Appointment, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'appointments'), {
      ...input,
      ownerId: uid,
      status: 'scheduled',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'appointments');
  }
}

export async function updateAppointmentStatus(
  id: string,
  status: Appointment['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'appointments', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `appointments/${id}`);
  }
}

export async function createPrescription(
  uid: string,
  input: Omit<Prescription, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'prescriptions'), {
      ...input,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'prescriptions');
  }
}

export async function togglePrescriptionReminder(
  id: string,
  reminderEnabled: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'prescriptions', id), {
      reminderEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `prescriptions/${id}`);
  }
}

export async function updatePrescriptionStatus(
  id: string,
  status: Prescription['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'prescriptions', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `prescriptions/${id}`);
  }
}

export async function savePatientProfile(
  uid: string,
  existingId: string | null,
  input: Omit<PatientProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const id = existingId || `pat_${uid}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'patientProfiles', id), {
        ...input,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'patientProfiles', id), {
        ...input,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `patientProfiles/${id}`);
  }
}

export async function createMedicalHistory(
  uid: string,
  input: Omit<MedicalHistoryRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'medicalHistory'), {
      ...input,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'medicalHistory');
  }
}

export async function createEmergencyContact(
  uid: string,
  input: Omit<EmergencyContact, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'emergencyContacts'), {
      ...input,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'emergencyContacts');
  }
}

export async function deleteEntityDoc(collectionName: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
  }
}

export async function createConsentRecord(
  uid: string,
  input: Omit<ConsentRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'consentRecords'), {
      ...input,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'consentRecords');
  }
}

export async function updateConsentStatus(
  id: string,
  status: ConsentRecord['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'consentRecords', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `consentRecords/${id}`);
  }
}

export async function createNotification(
  uid: string,
  input: Omit<AppNotification, 'id' | 'ownerId' | 'read' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      ...input,
      ownerId: uid,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export async function markNotificationRead(id: string, read: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), {
      read,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function saveMedicalDocumentMeta(
  uid: string,
  input: Omit<MedicalDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'medicalDocuments'), {
      ...input,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'medicalDocuments');
  }
}

export async function updateUserRole(targetUid: string, role: UserRole): Promise<void> {
  try {
    await updateDoc(doc(db, 'userProfiles', targetUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `userProfiles/${targetUid}`);
  }
}
