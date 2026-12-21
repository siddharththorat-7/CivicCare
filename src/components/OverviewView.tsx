import { ArrowRight, Database, FileText, MapPin, ShieldAlert } from 'lucide-react';
import type { AppSection, StorageHealthResponse } from '../types/healthcare';
import type { WorkspaceDataset } from '../lib/dataService';

interface OverviewViewProps {
  dataset: WorkspaceDataset;
  infra: StorageHealthResponse | null;
  seeding: boolean;
  onSeedDemo: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
}

export function OverviewView({
  dataset,
  infra,
  seeding,
  onSeedDemo,
  onNavigate,
}: OverviewViewProps) {
  const upcomingAppointments = dataset.appointments.filter(
    (a) => a.status === 'scheduled' || a.status === 'confirmed'
  );
  const activeRx = dataset.prescriptions.filter((p) => p.status === 'active');
  const unreadAlerts = dataset.notifications.filter((n) => !n.read);
  const isEmpty =
    !dataset.patientProfile &&
    dataset.appointments.length === 0 &&
    dataset.prescriptions.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F1D24]">
            {dataset.patientProfile ? `Welcome back, ${dataset.patientProfile.fullName}` : 'Care Overview'}
          </h1>
          <p className="text-sm text-[#4B606B] mt-1">
            Role: <span className="capitalize font-medium text-[#0F1D24]">{dataset.userProfile?.role ?? 'patient'}</span> ·{' '}
            Fictional test workspace · Zero-cost configuration active
          </p>
        </div>
        {isEmpty && (
          <button
            type="button"
            onClick={onSeedDemo}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Loading fictional data...' : 'Load fictional demo data'}
          </button>
        )}
      </div>

      {isEmpty && (
        <div className="bg-white border border-[#E2E8EC] rounded-lg p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8 space-y-2">
            <h2 className="text-base font-semibold text-[#0F1D24]">Ready for fictional test records</h2>
            <p className="text-sm text-[#4B606B] leading-relaxed">
              To respect free-tier write quotas, CivicCare never auto-populates your database on load. Click &ldquo;Load fictional demo data&rdquo; to populate a sample patient profile, appointments, prescriptions, medical history, emergency contact, consent record, and reminders.
            </p>
          </div>
          <div className="md:col-span-4 flex md:justify-end">
            <button
              type="button"
              onClick={onSeedDemo}
              disabled={seeding}
              className="px-4 py-2.5 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60 whitespace-nowrap"
            >
              {seeding ? 'Seeding...' : 'Load fictional demo data'}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8EC] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8EC]">
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6E818B]">Upcoming visits</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F1D24]">
            {upcomingAppointments.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="text-xs font-medium text-[#0B6E69] hover:underline inline-flex items-center gap-1 pt-1"
          >
            Manage <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6E818B]">Active prescriptions</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F1D24]">
            {activeRx.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('prescriptions')}
            className="text-xs font-medium text-[#0B6E69] hover:underline inline-flex items-center gap-1 pt-1"
          >
            View schedule <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6E818B]">Private documents</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F1D24]">
            {dataset.documents.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="text-xs font-medium text-[#0B6E69] hover:underline inline-flex items-center gap-1 pt-1"
          >
            Open vault <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6E818B]">Unread alerts</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F1D24]">
            {unreadAlerts.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="text-xs font-medium text-[#0B6E69] hover:underline inline-flex items-center gap-1 pt-1"
          >
            Review feed <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-[#E2E8EC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1D24]">Next appointments</h2>
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="text-xs font-medium text-[#0B6E69] hover:underline"
              >
                View all
              </button>
            </div>
            <div className="divide-y divide-[#E2E8EC]">
              {upcomingAppointments.length === 0 ? (
                <div className="p-6 text-sm text-[#6E818B]">No upcoming appointments scheduled.</div>
              ) : (
                upcomingAppointments.slice(0, 4).map((apt) => (
                  <div key={apt.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0F1D24]">{apt.doctorName}</p>
                      <p className="text-xs text-[#6E818B]">
                        {apt.hospitalName} · {apt.visitType}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums text-[#0F1D24] shrink-0">
                      <div>{apt.appointmentDate}</div>
                      <div className="text-[#6E818B]">{apt.appointmentTime}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="bg-white border border-[#E2E8EC] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8EC] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1D24]">Active medications</h2>
              <button
                type="button"
                onClick={() => onNavigate('prescriptions')}
                className="text-xs font-medium text-[#0B6E69] hover:underline"
              >
                Manage
              </button>
            </div>
            <div className="divide-y divide-[#E2E8EC]">
              {activeRx.length === 0 ? (
                <div className="p-6 text-sm text-[#6E818B]">No active prescriptions logged.</div>
              ) : (
                activeRx.slice(0, 4).map((rx) => (
                  <div key={rx.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0F1D24]">{rx.medicationName}</p>
                      <p className="text-xs text-[#6E818B]">{rx.frequency}</p>
                    </div>
                    <span className="font-mono text-xs text-[#0B6E69] tabular-nums shrink-0">{rx.dosage}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1D24]">Patient summary</h2>
              <button
                type="button"
                onClick={() => onNavigate('records')}
                className="text-xs font-medium text-[#0B6E69] hover:underline"
              >
                Edit
              </button>
            </div>
            {dataset.patientProfile ? (
              <dl className="text-sm divide-y divide-[#E2E8EC]">
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#6E818B]">Blood group</dt>
                  <dd className="font-mono font-medium text-[#0F1D24]">{dataset.patientProfile.bloodGroup}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-3">
                  <dt className="text-[#6E818B]">Date of birth</dt>
                  <dd className="font-mono tabular-nums text-[#0F1D24]">{dataset.patientProfile.dateOfBirth}</dd>
                </div>
                <div className="py-2.5 space-y-1">
                  <dt className="text-[#6E818B]">Allergies</dt>
                  <dd className="text-[#0F1D24] text-xs">{dataset.patientProfile.allergies || 'None recorded'}</dd>
                </div>
                <div className="py-2.5 space-y-1">
                  <dt className="text-[#6E818B]">Conditions</dt>
                  <dd className="text-[#0F1D24] text-xs">{dataset.patientProfile.chronicConditions || 'None recorded'}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-xs text-[#6E818B] leading-relaxed">
                No patient profile saved yet. Open Patient Records or load fictional demo data above.
              </p>
            )}
          </section>

          <section className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0F1D24]">Quick actions</h2>
            <div className="space-y-2 text-sm">
              <button
                type="button"
                onClick={() => onNavigate('clinics')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-md border border-[#E2E8EC] hover:bg-[#F6F8F9] transition-colors"
              >
                <span className="inline-flex items-center gap-2 text-[#0F1D24]">
                  <MapPin className="w-4 h-4 text-[#0B6E69]" />
                  Find nearby clinics (OSM)
                </span>
                <ArrowRight className="w-4 h-4 text-[#6E818B]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-md border border-[#E2E8EC] hover:bg-[#F6F8F9] transition-colors"
              >
                <span className="inline-flex items-center gap-2 text-[#0F1D24]">
                  <FileText className="w-4 h-4 text-[#0B6E69]" />
                  Upload private report ({infra?.activeProvider ?? 'local'})
                </span>
                <ArrowRight className="w-4 h-4 text-[#6E818B]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('infrastructure')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-md border border-[#E2E8EC] hover:bg-[#F6F8F9] transition-colors"
              >
                <span className="inline-flex items-center gap-2 text-[#0F1D24]">
                  <ShieldAlert className="w-4 h-4 text-[#0B6E69]" />
                  Quotas, SQL & backups
                </span>
                <ArrowRight className="w-4 h-4 text-[#6E818B]" />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
