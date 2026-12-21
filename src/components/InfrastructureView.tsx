import { useState } from 'react';
import { Download, AlertTriangle, Shield, KeyRound, Database } from 'lucide-react';
import type { StorageHealthResponse, UserProfile, UserRole } from '../types/healthcare';
import { requestDevOtp } from '../lib/apiClient';
import type { WorkspaceDataset } from '../lib/dataService';

interface InfrastructureViewProps {
  infra: StorageHealthResponse | null;
  dataset: WorkspaceDataset;
  isAdmin: boolean;
  onUpdateRole: (uid: string, role: UserRole) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function InfrastructureView({ infra, dataset, isAdmin, onUpdateRole }: InfrastructureViewProps) {
  const [otpResult, setOtpResult] = useState<{ code: string; expiresAt: string; note: string } | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);

  const totalDocs =
    dataset.appointments.length +
    dataset.prescriptions.length +
    dataset.medicalHistory.length +
    dataset.emergencyContacts.length +
    dataset.consentRecords.length +
    dataset.notifications.length +
    dataset.documents.length +
    (dataset.patientProfile ? 1 : 0);

  const storageUsedBytes = infra?.usedBytes ?? 0;
  const storageLimitBytes = infra?.freeTierLimitBytes ?? 1024 * 1024 * 1024;
  const storagePct = Math.min((storageUsedBytes / storageLimitBytes) * 100, 100);
  const recordQuotaPct = Math.min((totalDocs / 1000) * 100, 100);

  const exportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      environment: 'development-fictional-data',
      records: {
        patientProfile: dataset.patientProfile,
        appointments: dataset.appointments,
        prescriptions: dataset.prescriptions,
        medicalHistory: dataset.medicalHistory,
        emergencyContacts: dataset.emergencyContacts,
        consentRecords: dataset.consentRecords,
        notifications: dataset.notifications,
        documentsMeta: dataset.documents,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civiccare-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const exportAppointmentsCsv = () => {
    const header = ['Date', 'Time', 'Doctor', 'Hospital', 'Department', 'VisitType', 'Status', 'Reason'];
    const escapeCell = (val: string) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = dataset.appointments.map((a) =>
      [a.appointmentDate, a.appointmentTime, a.doctorName, a.hospitalName, a.department, a.visitType, a.status, a.reason]
        .map(escapeCell)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civiccare-appointments-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleRequestOtp = async () => {
    setOtpError(null);
    setOtpLoading(true);
    try {
      const res = await requestDevOtp();
      setOtpResult({ code: res.code, expiresAt: res.expiresAt, note: res.note });
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Unable to run dev OTP simulation.');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F1D24]">Free-Tier Quotas & Backups</h1>
          <p className="text-sm text-[#4B606B] mt-1">
            Monitor storage usage, swap adapters, test dev-mode OTP, and export portable backups
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportJsonBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F1D24] bg-white border border-[#E2E8EC] rounded-md hover:bg-[#F6F8F9] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#0B6E69]" />
            Export JSON backup
          </button>
          <button
            type="button"
            onClick={exportAppointmentsCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F1D24] bg-white border border-[#E2E8EC] rounded-md hover:bg-[#F6F8F9] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#0B6E69]" />
            Export CSV
          </button>
          <a
            href="/api/export/schema-sql"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5" />
            Download SQL schema
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-2">
          <p className="text-xs font-medium text-[#6E818B]">Stored private files</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F1D24]">
            {formatBytes(storageUsedBytes)}
          </p>
          <div className="h-1.5 bg-[#EAEFF2] rounded-full overflow-hidden">
            <div
              className={`h-full ${storagePct >= 90 ? 'bg-[#991B1B]' : storagePct >= 70 ? 'bg-[#D97706]' : 'bg-[#0B6E69]'}`}
              style={{ width: `${Math.max(storagePct, 2)}%` }}
            />
          </div>
          <p className="text-xs text-[#6E818B] tabular-nums">
            {infra?.fileCount ?? 0} files · Reference cap {formatBytes(storageLimitBytes)} (warn at 70%)
          </p>
        </div>

        <div className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-2">
          <p className="text-xs font-medium text-[#6E818B]">Your saved records</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-[#0F1D24]">
            {totalDocs}
          </p>
          <div className="h-1.5 bg-[#EAEFF2] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0B6E69]"
              style={{ width: `${Math.max(recordQuotaPct, 2)}%` }}
            />
          </div>
          <p className="text-xs text-[#6E818B] tabular-nums">
            Soft dev monitor target: 1,000 docs/user
          </p>
        </div>

        <div className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-2">
          <p className="text-xs font-medium text-[#6E818B]">Active storage & OTP adapters</p>
          <p className="text-base font-semibold text-[#0F1D24] capitalize">
            {infra?.activeProvider ?? 'local'} storage · {infra?.otpProvider.active ?? 'dev'} OTP
          </p>
          <p className="text-xs text-[#4B606B] leading-relaxed">
            Zero-cost mode active. No paid SMS or object storage billing is triggered.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E2E8EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8EC]">
            <h2 className="text-base font-semibold text-[#0F1D24]">Free-tier allowance & cost warnings</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F6F8F9] border-b border-[#E2E8EC] text-xs font-medium text-[#6E818B]">
                <tr>
                  <th className="px-4 py-2.5">Service</th>
                  <th className="px-4 py-2.5">Allowance</th>
                  <th className="px-4 py-2.5">Cost warning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8EC] text-xs">
                {(infra?.freeTierLimits ?? []).map((row) => (
                  <tr key={row.service}>
                    <td className="px-4 py-3 font-medium text-[#0F1D24] align-top">
                      <div>{row.service}</div>
                      <div className="text-[#6E818B] font-normal mt-0.5">{row.plan}</div>
                    </td>
                    <td className="px-4 py-3 text-[#4B606B] align-top">{row.allowance}</td>
                    <td className="px-4 py-3 text-[#92400E] align-top">{row.paidWarning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#0F1D24]">Replaceable storage adapters</h2>
            <div className="divide-y divide-[#E2E8EC] text-xs">
              {(infra?.providers ?? []).map((p) => (
                <div key={p.name} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0F1D24]">{p.label}</span>
                    <span className={p.configured ? 'text-[#166534] font-medium' : 'text-[#6E818B]'}>
                      {p.configured ? 'Configured' : 'Needs env vars'}
                    </span>
                  </div>
                  <p className="text-[#4B606B] leading-relaxed">{p.costNote}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#0F1D24]">
              <KeyRound className="w-4 h-4 text-[#0B6E69]" />
              <h2 className="text-base font-semibold">OTP development simulator</h2>
            </div>
            <p className="text-xs text-[#4B606B] leading-relaxed">
              {infra?.otpProvider.costNote ?? 'SMS OTP delivery is NOT free in production. Use dev mode during testing.'}
            </p>
            <button
              type="button"
              onClick={handleRequestOtp}
              disabled={otpLoading}
              className="px-3.5 py-2 text-xs font-medium text-[#0F1D24] bg-[#F6F8F9] border border-[#E2E8EC] rounded-md hover:bg-[#EAEFF2] disabled:opacity-60"
            >
              {otpLoading ? 'Generating...' : 'Generate test OTP code'}
            </button>
            {otpResult && (
              <div className="p-3 bg-[#EAF4F3] rounded-md text-xs space-y-1">
                <p className="font-mono text-base font-semibold text-[#0B6E69] tabular-nums">{otpResult.code}</p>
                <p className="text-[#4B606B]">{otpResult.note}</p>
              </div>
            )}
            {otpError && <p className="text-xs text-[#991B1B]">{otpError}</p>}
          </div>
        </div>
      </div>

      {isAdmin && dataset.allUsers.length > 0 && (
        <div className="bg-white border border-[#E2E8EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8EC] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#0B6E69]" />
            <h2 className="text-base font-semibold text-[#0F1D24]">Account role management (Admin only)</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F6F8F9] border-b border-[#E2E8EC] text-xs font-medium text-[#6E818B]">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8EC] text-xs">
                {dataset.allUsers.map((u: UserProfile) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium text-[#0F1D24]">{u.displayName}</td>
                    <td className="px-4 py-3 text-[#4B606B] font-mono">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${u.email}`}
                        value={u.role}
                        onChange={(e) => onUpdateRole(u.id, e.target.value as UserRole)}
                        className="h-8 px-2 bg-white border border-[#E2E8EC] rounded-md text-[#0F1D24]"
                      >
                        <option value="patient">patient</option>
                        <option value="doctor">doctor</option>
                        <option value="hospital">hospital</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-4 flex items-start gap-3 text-xs text-[#92400E]">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Production compliance reminder:</strong> Use fictional patient data only during development and testing. Before storing real patient records, complete a dedicated review covering security, encrypted backups, least-privilege access control, audit logging, and healthcare regulatory compliance.
        </p>
      </div>
    </div>
  );
}
