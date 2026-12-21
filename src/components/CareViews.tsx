import { useState, type FormEvent } from 'react';
import { Bell, BellOff, CalendarPlus, Pill } from 'lucide-react';
import type { Appointment, DoctorProfile, Prescription, VisitType } from '../types/healthcare';

interface AppointmentsViewProps {
  appointments: Appointment[];
  doctors: DoctorProfile[];
  defaultPatientName: string;
  onCreate: (input: Omit<Appointment, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateStatus: (id: string, status: Appointment['status']) => Promise<void>;
  isAdmin: boolean;
}

export function AppointmentsView({
  appointments,
  doctors,
  defaultPatientName,
  onCreate,
  onUpdateStatus,
  isAdmin,
}: AppointmentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | Appointment['status']>('all');
  const [doctorName, setDoctorName] = useState(doctors[0]?.fullName || 'Dr. Amara Cole');
  const [hospitalName, setHospitalName] = useState(
    doctors[0]?.hospitalName || 'Harborview Community Hospital'
  );
  const [department, setDepartment] = useState(doctors[0]?.department || 'Primary Care');
  const [date, setDate] = useState('2027-01-05');
  const [time, setTime] = useState('10:00 AM');
  const [visitType, setVisitType] = useState<VisitType>('In-Person');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const visible = appointments.filter((a) => statusFilter === 'all' || a.status === statusFilter);

  const handleDoctorSelect = (name: string) => {
    setDoctorName(name);
    const match = doctors.find((d) => d.fullName === name);
    if (match) {
      setHospitalName(match.hospitalName);
      setDepartment(match.department);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreate({
        patientName: defaultPatientName || 'Fictional Patient',
        doctorName: doctorName.trim(),
        hospitalName: hospitalName.trim(),
        department: department.trim(),
        appointmentDate: date,
        appointmentTime: time,
        visitType,
        reason: reason.trim() || 'General outpatient consultation (fictional)',
      });
      setReason('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F1D24]">Appointments</h1>
          <p className="text-sm text-[#4B606B] mt-1 tabular-nums">
            {appointments.length} total · {appointments.filter((a) => a.status === 'scheduled' || a.status === 'confirmed').length} upcoming
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAEFF2] rounded-md">
          {(['all', 'scheduled', 'confirmed', 'completed', 'cancelled'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
                statusFilter === s ? 'bg-white text-[#0F1D24] shadow-sm' : 'text-[#4B606B] hover:text-[#0F1D24]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E2E8EC] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F6F8F9] border-b border-[#E2E8EC] text-xs font-medium text-[#6E818B]">
                <tr>
                  <th className="px-4 py-3">Date & time</th>
                  <th className="px-4 py-3">Clinician & clinic</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8EC]">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[#6E818B]">
                      No appointments match this filter.
                    </td>
                  </tr>
                ) : (
                  visible.map((apt) => (
                    <tr key={apt.id} className="hover:bg-[#F6F8F9]/60 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#0F1D24] whitespace-nowrap">
                        <div>{apt.appointmentDate}</div>
                        <div className="text-[#6E818B]">{apt.appointmentTime}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-[#0F1D24]">{apt.doctorName}</div>
                        <div className="text-xs text-[#6E818B]">
                          {apt.hospitalName} · {apt.department}
                        </div>
                        <div className="text-xs text-[#4B606B] mt-0.5 truncate max-w-xs">{apt.reason}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#4B606B] whitespace-nowrap">{apt.visitType}</td>
                      <td className="px-4 py-3.5 text-xs font-medium capitalize whitespace-nowrap">
                        <span
                          className={
                            apt.status === 'confirmed'
                              ? 'text-[#166534]'
                              : apt.status === 'cancelled'
                                ? 'text-[#991B1B]'
                                : apt.status === 'completed'
                                  ? 'text-[#4B606B]'
                                  : 'text-[#0B6E69]'
                          }
                        >
                          {apt.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-2">
                        {apt.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(apt.id, 'confirmed')}
                            className="text-xs font-medium text-[#0B6E69] hover:underline"
                          >
                            Confirm
                          </button>
                        )}
                        {isAdmin && apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(apt.id, 'completed')}
                            className="text-xs font-medium text-[#4B606B] hover:underline"
                          >
                            Complete
                          </button>
                        )}
                        {apt.status !== 'completed' && apt.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(apt.id, 'cancelled')}
                            className="text-xs font-medium text-[#991B1B] hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-4 bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#0F1D24]">
            <CalendarPlus className="w-4 h-4 text-[#0B6E69]" />
            <h2 className="text-base font-semibold">Book appointment</h2>
          </div>
          <label className="block space-y-1 text-xs text-[#4B606B]">
            <span>Clinician</span>
            {doctors.length > 0 ? (
              <select
                value={doctorName}
                onChange={(e) => handleDoctorSelect(e.target.value)}
                className="w-full h-10 px-3 text-sm text-[#0F1D24] bg-white border border-[#E2E8EC] rounded-md"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.fullName}>
                    {d.fullName} — {d.specialty}
                  </option>
                ))}
              </select>
            ) : (
              <input
                required
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full h-10 px-3 text-sm text-[#0F1D24] border border-[#E2E8EC] rounded-md"
              />
            )}
          </label>
          <input
            required
            value={hospitalName}
            onChange={(e) => setHospitalName(e.target.value)}
            placeholder="Hospital or clinic"
            className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md"
            />
            <input
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="10:00 AM"
              className="h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md"
            />
          </div>
          <select
            value={visitType}
            onChange={(e) => setVisitType(e.target.value as VisitType)}
            className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8EC] rounded-md"
          >
            {(['In-Person', 'Telehealth', 'Follow-Up', 'Lab Draw'] as VisitType[]).map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Visit reason (fictional)"
            className="w-full p-3 text-sm border border-[#E2E8EC] rounded-md"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Scheduling...' : 'Schedule appointment'}
          </button>
        </form>
      </div>
    </div>
  );
}

interface PrescriptionsViewProps {
  prescriptions: Prescription[];
  onCreate: (input: Omit<Prescription, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleReminder: (id: string, next: boolean) => Promise<void>;
  onUpdateStatus: (id: string, status: Prescription['status']) => Promise<void>;
}

export function PrescriptionsView({
  prescriptions,
  onCreate,
  onToggleReminder,
  onUpdateStatus,
}: PrescriptionsViewProps) {
  const [medName, setMedName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('Once daily · Morning');
  const [prescribedBy, setPrescribedBy] = useState('Dr. Amara Cole');
  const [startDate, setStartDate] = useState('2026-12-20');
  const [endDate, setEndDate] = useState('2027-03-20');
  const [notes, setNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !dosage.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        medicationName: medName.trim(),
        dosage: dosage.trim(),
        frequency: frequency.trim(),
        prescribedBy: prescribedBy.trim() || 'Clinician',
        startDate,
        endDate,
        status: 'active',
        notes: notes.trim(),
        reminderEnabled,
      });
      setMedName('');
      setDosage('');
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#0F1D24]">Prescriptions</h1>
        <p className="text-sm text-[#4B606B] mt-1 tabular-nums">
          {prescriptions.filter((p) => p.status === 'active').length} active medications ·{' '}
          {prescriptions.filter((p) => p.reminderEnabled).length} with in-app reminders enabled
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E2E8EC] rounded-lg divide-y divide-[#E2E8EC]">
          {prescriptions.length === 0 ? (
            <div className="p-8 text-sm text-[#6E818B] text-center">No prescriptions recorded yet.</div>
          ) : (
            prescriptions.map((rx) => (
              <div key={rx.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F1D24]">{rx.medicationName}</span>
                    <span className="text-xs font-mono text-[#0B6E69] tabular-nums">{rx.dosage}</span>
                    <span className="text-xs text-[#6E818B]">· {rx.frequency}</span>
                  </div>
                  <p className="text-xs text-[#6E818B] tabular-nums">
                    Prescribed by {rx.prescribedBy} · {rx.startDate} to {rx.endDate} ·{' '}
                    <span className={rx.status === 'active' ? 'text-[#166534] font-medium' : 'text-[#4B606B]'}>
                      {rx.status}
                    </span>
                  </p>
                  {rx.notes && <p className="text-xs text-[#4B606B]">{rx.notes}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleReminder(rx.id, !rx.reminderEnabled)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                      rx.reminderEnabled
                        ? 'bg-[#EAF4F3] border-[#0B6E69]/30 text-[#0B6E69]'
                        : 'bg-white border-[#E2E8EC] text-[#6E818B]'
                    }`}
                  >
                    {rx.reminderEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                    {rx.reminderEnabled ? 'Reminder on' : 'Reminder off'}
                  </button>
                  <select
                    aria-label={`Status for ${rx.medicationName}`}
                    value={rx.status}
                    onChange={(e) => onUpdateStatus(rx.id, e.target.value as Prescription['status'])}
                    className="h-8 px-2 text-xs bg-white border border-[#E2E8EC] rounded-md text-[#0F1D24]"
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-4 bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#0F1D24]">
            <Pill className="w-4 h-4 text-[#0B6E69]" />
            <h2 className="text-base font-semibold">Add prescription</h2>
          </div>
          <input
            required
            value={medName}
            onChange={(e) => setMedName(e.target.value)}
            placeholder="Medication name"
            className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="10 mg tablet"
              className="h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <input
              value={prescribedBy}
              onChange={(e) => setPrescribedBy(e.target.value)}
              placeholder="Prescribed by"
              className="h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
          </div>
          <input
            required
            value={frequency}
            onChange={(e) => setFrequency(e.target.value)}
            placeholder="Once daily · Morning"
            className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md"
            />
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Dosage instructions (fictional)"
            className="w-full p-3 text-sm border border-[#E2E8EC] rounded-md"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[#4B606B]">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
            />
            Enable free in-app reminder
          </label>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60 transition-colors"
          >
            {saving ? 'Saving...' : 'Save prescription'}
          </button>
        </form>
      </div>
    </div>
  );
}
