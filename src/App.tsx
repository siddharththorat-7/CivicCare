/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Activity,
  Bell,
  Calendar,
  FileText,
  Gauge,
  LogOut,
  MapPin,
  Menu,
  Pill,
  Users,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL, auth, googleProvider } from './lib/firebase';
import {
  createAppointment,
  createConsentRecord,
  createEmergencyContact,
  createMedicalHistory,
  createNotification,
  createPrescription,
  deleteEntityDoc,
  ensureUserProfile,
  loadWorkspaceDataset,
  markNotificationRead,
  saveMedicalDocumentMeta,
  savePatientProfile,
  seedFictionalDemoData,
  togglePrescriptionReminder,
  updateAppointmentStatus,
  updateConsentStatus,
  updatePrescriptionStatus,
  updateUserRole,
  type WorkspaceDataset,
} from './lib/dataService';
import { fetchInfrastructureStatus } from './lib/apiClient';
import type { AppSection, StorageHealthResponse } from './types/healthcare';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewView } from './components/OverviewView';
import { RecordsView } from './components/RecordsView';
import { AppointmentsView, PrescriptionsView } from './components/CareViews';
import { DocumentsView } from './components/DocumentsView';
import { ClinicMapView } from './components/ClinicMapView';
import { NotificationsView } from './components/NotificationsView';
import { InfrastructureView } from './components/InfrastructureView';

const EMPTY_DATASET: WorkspaceDataset = {
  userProfile: null,
  patientProfile: null,
  hospitals: [],
  doctors: [],
  appointments: [],
  prescriptions: [],
  medicalHistory: [],
  emergencyContacts: [],
  consentRecords: [],
  notifications: [],
  documents: [],
  allUsers: [],
};

const NAV_ITEMS: { id: AppSection; label: string; icon: typeof Activity }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'records', label: 'Patient Records', icon: Users },
  { id: 'appointments', label: 'Appointments', icon: Calendar },
  { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'clinics', label: 'Clinic Map', icon: MapPin },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'infrastructure', label: 'Quotas & Backup', icon: Gauge },
];

function WorkspaceShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [section, setSection] = useState<AppSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [dataset, setDataset] = useState<WorkspaceDataset>(EMPTY_DATASET);
  const [infra, setInfra] = useState<StorageHealthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isAdmin =
    Boolean(user?.emailVerified && user.email === ADMIN_EMAIL) ||
    dataset.userProfile?.role === 'admin';

  const refreshInfra = useCallback(async () => {
    try {
      const status = await fetchInfrastructureStatus();
      setInfra(status);
    } catch {
      // Backend adapter info optional if token is still propagating
    }
  }, []);

  const refreshData = useCallback(
    async (activeUser: User) => {
      setLoading(true);
      setActionError(null);
      try {
        const profile = await ensureUserProfile({
          uid: activeUser.uid,
          email: activeUser.email || '',
          displayName: activeUser.displayName || 'CivicCare User',
          emailVerified: activeUser.emailVerified,
        });
        const adminFlag =
          Boolean(activeUser.emailVerified && activeUser.email === ADMIN_EMAIL) ||
          profile.role === 'admin';
        const data = await loadWorkspaceDataset(activeUser.uid, adminFlag);
        setDataset({ ...data, userProfile: data.userProfile ?? profile });
        await refreshInfra();
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Unable to load workspace records.'
        );
      } finally {
        setLoading(false);
      }
    },
    [refreshInfra]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void refreshData(nextUser);
      } else {
        setDataset(EMPTY_DATASET);
        setInfra(null);
      }
    });
    return unsub;
  }, [refreshData]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSection('overview');
  };

  const runMutation = async (fn: () => Promise<void>) => {
    if (!user) return;
    setActionError(null);
    try {
      await fn();
      await refreshData(user);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Operation failed.');
    }
  };

  const handleSeedDemo = async () => {
    if (!user) return;
    setSeeding(true);
    setActionError(null);
    try {
      await seedFictionalDemoData(user.uid, user.displayName || 'Maya Lin', isAdmin);
      await refreshData(user);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not load fictional demo data.');
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8F9] flex items-center justify-center text-sm text-[#4B606B]">
        Initializing workspace...
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} error={authError} />;
  }

  const activeNav = NAV_ITEMS.find((item) => item.id === section);
  const unreadCount = dataset.notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#F6F8F9] flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#0F1D24]/30 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-[248px] shrink-0 bg-white border-r border-[#E2E8EC] flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#E2E8EC] flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-[#0F1D24]">
            CivicCare
          </span>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-[#4B606B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSection(id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EAF4F3] text-[#0B6E69]'
                    : 'text-[#4B606B] hover:bg-[#F6F8F9] hover:text-[#0F1D24]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </span>
                {id === 'notifications' && unreadCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-[#0B6E69]">{unreadCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8EC] space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0F1D24] truncate">
              {dataset.userProfile?.displayName || user.displayName || 'User'}
            </p>
            <p className="text-xs text-[#6E818B] truncate capitalize">
              {dataset.userProfile?.role ?? 'patient'} · {user.email}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#4B606B] border border-[#E2E8EC] rounded-md hover:bg-[#F6F8F9] hover:text-[#0F1D24] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-[#E2E8EC] px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 text-[#4B606B] hover:text-[#0F1D24]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm text-[#6E818B] truncate">
              CivicCare <span className="mx-1.5">/</span>
              <span className="font-medium text-[#0F1D24]">{activeNav?.label ?? 'Overview'}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSection('appointments')}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] transition-colors whitespace-nowrap shrink-0"
          >
            Book visit
          </button>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto space-y-5">
          <div className="text-xs text-[#6E818B] bg-white border border-[#E2E8EC] rounded-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span>Development build · Fictional patient records only. Do not enter real medical PHI.</span>
            <span className="font-mono text-[#0B6E69]">Zero-cost tier active</span>
          </div>

          {actionError && (
            <div className="text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3">
              {actionError}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
              <div className="h-28 bg-white border border-[#E2E8EC] rounded-lg" />
              <div className="h-28 bg-white border border-[#E2E8EC] rounded-lg" />
              <div className="h-28 bg-white border border-[#E2E8EC] rounded-lg" />
            </div>
          ) : section === 'overview' ? (
            <OverviewView
              dataset={dataset}
              infra={infra}
              seeding={seeding}
              onSeedDemo={handleSeedDemo}
              onNavigate={setSection}
            />
          ) : section === 'records' ? (
            <RecordsView
              patientProfile={dataset.patientProfile}
              medicalHistory={dataset.medicalHistory}
              emergencyContacts={dataset.emergencyContacts}
              consentRecords={dataset.consentRecords}
              onSaveProfile={(input) =>
                runMutation(() =>
                  savePatientProfile(user.uid, dataset.patientProfile?.id ?? null, input)
                )
              }
              onAddHistory={(input) => runMutation(() => createMedicalHistory(user.uid, input))}
              onDeleteHistory={(id) => runMutation(() => deleteEntityDoc('medicalHistory', id))}
              onAddContact={(input) => runMutation(() => createEmergencyContact(user.uid, input))}
              onDeleteContact={(id) => runMutation(() => deleteEntityDoc('emergencyContacts', id))}
              onAddConsent={(input) => runMutation(() => createConsentRecord(user.uid, input))}
              onToggleConsent={(id, status) => runMutation(() => updateConsentStatus(id, status))}
            />
          ) : section === 'appointments' ? (
            <AppointmentsView
              appointments={dataset.appointments}
              doctors={dataset.doctors}
              defaultPatientName={dataset.patientProfile?.fullName || user.displayName || 'Fictional Patient'}
              isAdmin={isAdmin}
              onCreate={(input) => runMutation(() => createAppointment(user.uid, input))}
              onUpdateStatus={(id, status) => runMutation(() => updateAppointmentStatus(id, status))}
            />
          ) : section === 'prescriptions' ? (
            <PrescriptionsView
              prescriptions={dataset.prescriptions}
              onCreate={(input) => runMutation(() => createPrescription(user.uid, input))}
              onToggleReminder={(id, next) => runMutation(() => togglePrescriptionReminder(id, next))}
              onUpdateStatus={(id, status) => runMutation(() => updatePrescriptionStatus(id, status))}
            />
          ) : section === 'documents' ? (
            <DocumentsView
              documents={dataset.documents}
              infra={infra}
              onSaveMeta={(input) => runMutation(() => saveMedicalDocumentMeta(user.uid, input))}
              onDeleteMeta={(id) => runMutation(() => deleteEntityDoc('medicalDocuments', id))}
              onRefreshInfra={refreshInfra}
            />
          ) : section === 'clinics' ? (
            <ClinicMapView hospitals={dataset.hospitals} />
          ) : section === 'notifications' ? (
            <NotificationsView
              notifications={dataset.notifications}
              onCreate={(input) => runMutation(() => createNotification(user.uid, input))}
              onMarkRead={(id, read) => runMutation(() => markNotificationRead(id, read))}
            />
          ) : (
            <InfrastructureView
              infra={infra}
              dataset={dataset}
              isAdmin={isAdmin}
              onUpdateRole={(targetUid, role) => runMutation(() => updateUserRole(targetUid, role))}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceShell />
    </ErrorBoundary>
  );
}
