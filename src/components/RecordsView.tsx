import { useEffect, useState, type FormEvent } from 'react';
import { Trash2, Plus } from 'lucide-react';
import type {
  BloodGroup,
  ConsentRecord,
  EmergencyContact,
  MedicalCategory,
  MedicalHistoryRecord,
  PatientProfile,
} from '../types/healthcare';

interface RecordsViewProps {
  patientProfile: PatientProfile | null;
  medicalHistory: MedicalHistoryRecord[];
  emergencyContacts: EmergencyContact[];
  consentRecords: ConsentRecord[];
  onSaveProfile: (input: Omit<PatientProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onAddHistory: (input: Omit<MedicalHistoryRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteHistory: (id: string) => Promise<void>;
  onAddContact: (input: Omit<EmergencyContact, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
  onAddConsent: (input: Omit<ConsentRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleConsent: (id: string, nextStatus: ConsentRecord['status']) => Promise<void>;
}

type RecordsTab = 'profile' | 'history' | 'contacts' | 'consents';

export function RecordsView({
  patientProfile,
  medicalHistory,
  emergencyContacts,
  consentRecords,
  onSaveProfile,
  onAddHistory,
  onDeleteHistory,
  onAddContact,
  onDeleteContact,
  onAddConsent,
  onToggleConsent,
}: RecordsViewProps) {
  const [tab, setTab] = useState<RecordsTab>('profile');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [fullName, setFullName] = useState(patientProfile?.fullName ?? '');
  const [dob, setDob] = useState(patientProfile?.dateOfBirth ?? '');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(patientProfile?.bloodGroup ?? 'O+');
  const [allergies, setAllergies] = useState(patientProfile?.allergies ?? '');
  const [chronicConditions, setChronicConditions] = useState(patientProfile?.chronicConditions ?? '');
  const [insuranceNote, setInsuranceNote] = useState(patientProfile?.insuranceNote ?? '');

  useEffect(() => {
    setFullName(patientProfile?.fullName ?? '');
    setDob(patientProfile?.dateOfBirth ?? '');
    setBloodGroup(patientProfile?.bloodGroup ?? 'O+');
    setAllergies(patientProfile?.allergies ?? '');
    setChronicConditions(patientProfile?.chronicConditions ?? '');
    setInsuranceNote(patientProfile?.insuranceNote ?? '');
  }, [patientProfile]);

  const [histTitle, setHistTitle] = useState('');
  const [histCategory, setHistCategory] = useState<MedicalCategory>('Diagnosis');
  const [histDate, setHistDate] = useState('2026-12-20');
  const [histProvider, setHistProvider] = useState('');
  const [histSummary, setHistSummary] = useState('');

  const [contactName, setContactName] = useState('');
  const [contactRel, setContactRel] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactNotes, setContactNotes] = useState('');
  const [contactPrimary, setContactPrimary] = useState(false);

  const [consentRecipient, setConsentRecipient] = useState('');
  const [consentScope, setConsentScope] = useState('');
  const [consentPurpose, setConsentPurpose] = useState('');
  const [consentExpires, setConsentExpires] = useState('2027-12-31');

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        fullName: fullName.trim() || 'Fictional Test Patient',
        dateOfBirth: dob.trim() || '1990-01-01',
        bloodGroup,
        allergies: allergies.trim(),
        chronicConditions: chronicConditions.trim(),
        primaryHospitalId: patientProfile?.primaryHospitalId || 'hosp_harborview',
        insuranceNote: insuranceNote.trim(),
      });
      notify('Patient profile saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleHistorySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!histTitle.trim()) return;
    setSaving(true);
    try {
      await onAddHistory({
        title: histTitle.trim(),
        category: histCategory,
        recordedDate: histDate,
        providerName: histProvider.trim() || 'Harborview Community Hospital',
        summary: histSummary.trim(),
      });
      setHistTitle('');
      setHistProvider('');
      setHistSummary('');
      notify('Medical history entry added.');
    } finally {
      setSaving(false);
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;
    setSaving(true);
    try {
      await onAddContact({
        fullName: contactName.trim(),
        relationship: contactRel.trim() || 'Family',
        phone: contactPhone.trim(),
        isPrimary: contactPrimary,
        notes: contactNotes.trim(),
      });
      setContactName('');
      setContactRel('');
      setContactPhone('');
      setContactNotes('');
      setContactPrimary(false);
      notify('Emergency contact added.');
    } finally {
      setSaving(false);
    }
  };

  const handleConsentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consentRecipient.trim() || !consentScope.trim()) return;
    setSaving(true);
    try {
      await onAddConsent({
        recipientName: consentRecipient.trim(),
        scope: consentScope.trim(),
        purpose: consentPurpose.trim() || 'Coordinated outpatient care',
        status: 'granted',
        expiresOn: consentExpires,
      });
      setConsentRecipient('');
      setConsentScope('');
      setConsentPurpose('');
      notify('Consent record created.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F1D24]">Patient Records & Consent</h1>
          <p className="text-sm text-[#4B606B] mt-1">
            Fictional test profile · {medicalHistory.length} history entries · {emergencyContacts.length} contacts · {consentRecords.length} consents
          </p>
        </div>
        {feedback && <span className="text-xs font-medium text-[#166534]">{feedback}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAEFF2] rounded-md w-fit">
        {(
          [
            ['profile', 'Patient Profile'],
            ['history', 'Medical History'],
            ['contacts', 'Emergency Contacts'],
            ['consents', 'Consent Records'],
          ] as [RecordsTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              tab === id ? 'bg-white text-[#0F1D24] shadow-sm' : 'text-[#4B606B] hover:text-[#0F1D24]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <form onSubmit={handleProfileSubmit} className="bg-white border border-[#E2E8EC] rounded-lg p-6 space-y-5 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-[#0F1D24]">Full name (fictional)</span>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Maya Lin"
                className="w-full h-10 px-3 border border-[#E2E8EC] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/30"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-[#0F1D24]">Date of birth</span>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full h-10 px-3 border border-[#E2E8EC] rounded-md font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/30"
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-[#0F1D24]">Blood group</span>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                className="w-full h-10 px-3 border border-[#E2E8EC] rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/30"
              >
                {(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as BloodGroup[]).map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-[#0F1D24]">Coverage / plan note</span>
              <input
                value={insuranceNote}
                onChange={(e) => setInsuranceNote(e.target.value)}
                placeholder="Fictional test coverage"
                className="w-full h-10 px-3 border border-[#E2E8EC] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/30"
              />
            </label>
          </div>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[#0F1D24]">Allergies</span>
            <textarea
              rows={2}
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="List any drug or environmental allergies..."
              className="w-full p-3 border border-[#E2E8EC] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/30"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium text-[#0F1D24]">Ongoing conditions</span>
            <textarea
              rows={2}
              value={chronicConditions}
              onChange={(e) => setChronicConditions(e.target.value)}
              placeholder="Chronic conditions or care notes..."
              className="w-full p-3 border border-[#E2E8EC] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/30"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </form>
      )}

      {tab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E2E8EC] rounded-lg divide-y divide-[#E2E8EC]">
            {medicalHistory.length === 0 ? (
              <div className="p-8 text-sm text-[#6E818B]">No medical history entries recorded yet.</div>
            ) : (
              medicalHistory.map((item) => (
                <div key={item.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#0F1D24]">{item.title}</p>
                    <p className="text-xs text-[#6E818B] tabular-nums">
                      {item.category} · {item.recordedDate} · {item.providerName}
                    </p>
                    <p className="text-sm text-[#4B606B] pt-1">{item.summary}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete history entry"
                    onClick={() => onDeleteHistory(item.id)}
                    className="p-1.5 text-[#6E818B] hover:text-[#991B1B] rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleHistorySubmit} className="lg:col-span-5 bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#0F1D24]">Add history entry</h2>
            <input
              required
              value={histTitle}
              onChange={(e) => setHistTitle(e.target.value)}
              placeholder="Title (e.g. Lipid Panel)"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={histCategory}
                onChange={(e) => setHistCategory(e.target.value as MedicalCategory)}
                className="h-10 px-3 text-sm border border-[#E2E8EC] rounded-md bg-white"
              >
                {(['Diagnosis', 'Procedure', 'Immunization', 'Lab Result', 'Allergy'] as MedicalCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={histDate}
                onChange={(e) => setHistDate(e.target.value)}
                className="h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md"
              />
            </div>
            <input
              value={histProvider}
              onChange={(e) => setHistProvider(e.target.value)}
              placeholder="Provider or clinic name"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <textarea
              rows={3}
              value={histSummary}
              onChange={(e) => setHistSummary(e.target.value)}
              placeholder="Summary notes (fictional data only)"
              className="w-full p-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              Add entry
            </button>
          </form>
        </div>
      )}

      {tab === 'contacts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E2E8EC] rounded-lg divide-y divide-[#E2E8EC]">
            {emergencyContacts.length === 0 ? (
              <div className="p-8 text-sm text-[#6E818B]">No emergency contacts added yet.</div>
            ) : (
              emergencyContacts.map((c) => (
                <div key={c.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#0F1D24]">
                      {c.fullName}
                      {c.isPrimary ? ' · Primary' : ''}
                    </p>
                    <p className="text-xs text-[#6E818B] font-mono tabular-nums">
                      {c.relationship} · {c.phone}
                    </p>
                    {c.notes && <p className="text-xs text-[#4B606B]">{c.notes}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label="Delete contact"
                    onClick={() => onDeleteContact(c.id)}
                    className="p-1.5 text-[#6E818B] hover:text-[#991B1B] rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleContactSubmit} className="lg:col-span-5 bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#0F1D24]">Add emergency contact</h2>
            <input
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Full name (fictional)"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={contactRel}
                onChange={(e) => setContactRel(e.target.value)}
                placeholder="Relationship"
                className="h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
              />
              <input
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="555-010-0000"
                className="h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md"
              />
            </div>
            <input
              value={contactNotes}
              onChange={(e) => setContactNotes(e.target.value)}
              placeholder="Availability notes"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <label className="inline-flex items-center gap-2 text-sm text-[#4B606B]">
              <input
                type="checkbox"
                checked={contactPrimary}
                onChange={(e) => setContactPrimary(e.target.checked)}
                className="rounded border-[#CBD5E1]"
              />
              Mark as primary contact
            </label>
            <button
              type="submit"
              disabled={saving}
              className="block px-4 py-2 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60"
            >
              Add contact
            </button>
          </form>
        </div>
      )}

      {tab === 'consents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E2E8EC] rounded-lg divide-y divide-[#E2E8EC]">
            {consentRecords.length === 0 ? (
              <div className="p-8 text-sm text-[#6E818B]">No consent records created yet.</div>
            ) : (
              consentRecords.map((rec) => (
                <div key={rec.id} className="p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#0F1D24]">{rec.recipientName}</p>
                    <p className="text-xs text-[#6E818B] tabular-nums">
                      Status: <span className={rec.status === 'granted' ? 'text-[#166534] font-medium' : 'text-[#991B1B] font-medium'}>{rec.status}</span> · Expires {rec.expiresOn}
                    </p>
                    <p className="text-xs text-[#4B606B]">Scope: {rec.scope}</p>
                    <p className="text-xs text-[#4B606B]">Purpose: {rec.purpose}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleConsent(rec.id, rec.status === 'granted' ? 'revoked' : 'granted')}
                    className="px-3 py-1.5 text-xs font-medium border border-[#E2E8EC] rounded-md hover:bg-[#F6F8F9] whitespace-nowrap"
                  >
                    {rec.status === 'granted' ? 'Revoke' : 'Restore'}
                  </button>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleConsentSubmit} className="lg:col-span-5 bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#0F1D24]">Grant new consent</h2>
            <input
              required
              value={consentRecipient}
              onChange={(e) => setConsentRecipient(e.target.value)}
              placeholder="Recipient clinic or doctor"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <input
              required
              value={consentScope}
              onChange={(e) => setConsentScope(e.target.value)}
              placeholder="Data scope (e.g. Lab results & prescriptions)"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <input
              value={consentPurpose}
              onChange={(e) => setConsentPurpose(e.target.value)}
              placeholder="Purpose of sharing"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <label className="block space-y-1 text-xs text-[#4B606B]">
              <span>Expires on</span>
              <input
                type="date"
                value={consentExpires}
                onChange={(e) => setConsentExpires(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md text-[#0F1D24]"
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60"
            >
              Record consent
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
