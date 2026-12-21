import { useState } from 'react';
import { ShieldCheck, FileText, MapPin, Bell, ArrowRight } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

const HERO_IMG = '/src/assets/images/civiccare_clinic_hero_1797823375797.jpg';
const DOCTOR_IMG = '/src/assets/images/civiccare_doctor_portrait_1797823376097.jpg';

export function AuthGate({ onSignIn, error }: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8F9] flex flex-col">
      <header className="h-16 bg-white border-b border-[#E2E8EC] px-6 md:px-10 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-[#0F1D24] whitespace-nowrap shrink-0">
          CivicCare
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4B606B]">
          <a href="#capabilities" className="hover:text-[#0F1D24] transition-colors whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#architecture" className="hover:text-[#0F1D24] transition-colors whitespace-nowrap shrink-0">
            Zero-Cost Stack
          </a>
          <a href="#safety" className="hover:text-[#0F1D24] transition-colors whitespace-nowrap shrink-0">
            Data Safety
          </a>
        </nav>
        <button
          type="button"
          onClick={handleClick}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {signingIn ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 md:px-10 py-10 md:py-14 space-y-14">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-[#0B6E69] tracking-wide">
              Community Health · Zero-Cost Infrastructure · Portable SQL Ready
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4vw,3.35rem)] font-bold leading-[1.1] tracking-tight text-[#0F1D24] [text-wrap:balance]">
              Patient care built without mandatory cloud costs.
            </h1>
            <p className="text-base text-[#4B606B] leading-relaxed max-w-xl">
              Manage fictional patient records, appointments, prescriptions, consent logs, and private medical documents inside a portable workspace architected around free-tier databases, OpenStreetMap clinics, and swappable storage adapters.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={handleClick}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {signingIn ? 'Connecting account...' : 'Continue with Google'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#6E818B]">
                Development build · Fictional test records only
              </span>
            </div>
            {error && (
              <div className="text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3">
                {error}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 rounded-lg overflow-hidden border border-[#E2E8EC] bg-[#DCE7E9] relative min-h-[320px]">
            <img
              src={HERO_IMG}
              alt="Daylight community healthcare clinic reception overlooking green courtyard"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F1D24]/85 via-[#0F1D24]/45 to-transparent p-6 text-white">
              <div className="flex items-center gap-3">
                <img
                  src={DOCTOR_IMG}
                  alt="Attending physician portrait"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-white/40 shrink-0"
                />
                <div>
                  <p className="text-sm font-semibold">Dr. Amara Cole · Internal Medicine</p>
                  <p className="text-xs text-white/80">Harborview Community Hospital (Fictional Directory)</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="capabilities"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border-y border-[#E2E8EC] divide-y md:divide-y-0 md:divide-x divide-[#E2E8EC] bg-white"
        >
          <div className="p-6 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#0B6E69]" />
            <h2 className="text-sm font-semibold text-[#0F1D24]">Role-based access</h2>
            <p className="text-xs text-[#4B606B] leading-relaxed">
              Patient, doctor, hospital, and admin roles with strict owner-scoped data access and consent tracking.
            </p>
          </div>
          <div className="p-6 space-y-2">
            <FileText className="w-5 h-5 text-[#0B6E69]" />
            <h2 className="text-sm font-semibold text-[#0F1D24]">Pluggable file storage</h2>
            <p className="text-xs text-[#4B606B] leading-relaxed">
              Private authenticated uploads defaulting to local disk with adapters ready for Supabase Storage and Cloudflare R2.
            </p>
          </div>
          <div className="p-6 space-y-2">
            <MapPin className="w-5 h-5 text-[#0B6E69]" />
            <h2 className="text-sm font-semibold text-[#0F1D24]">OpenStreetMap finder</h2>
            <p className="text-xs text-[#4B606B] leading-relaxed">
              Zero paid map API keys. Browse clinics and urgent care centers with browser geolocation and configurable tile layers.
            </p>
          </div>
          <div className="p-6 space-y-2">
            <Bell className="w-5 h-5 text-[#0B6E69]" />
            <h2 className="text-sm font-semibold text-[#0F1D24]">Reminders & quotas</h2>
            <p className="text-xs text-[#4B606B] leading-relaxed">
              In-app medicine and appointment reminders, FCM-ready push hooks, quota warnings, and JSON/SQL backup exports.
            </p>
          </div>
        </section>

        <section id="architecture" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-xl font-semibold text-[#0F1D24]">Portable zero-cost foundation</h2>
            <p className="text-sm text-[#4B606B] leading-relaxed">
              This workspace runs immediately on free-tier cloud persistence in preview while shipping complete Supabase PostgreSQL migrations, Docker Compose definitions, and Netlify hosting rules so nothing locks you into paid infrastructure.
            </p>
          </div>
          <div id="safety" className="lg:col-span-7 bg-white border border-[#E2E8EC] rounded-lg divide-y divide-[#E2E8EC] text-sm">
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <span className="font-medium text-[#0F1D24]">Relational SQL migration</span>
              <span className="text-xs font-mono text-[#4B606B]">supabase/migrations/0001_initial_schema.sql</span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <span className="font-medium text-[#0F1D24]">SMS OTP, WhatsApp & email</span>
              <span className="text-xs text-[#92400E]">Disabled in dev · Paid in production</span>
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between gap-4">
              <span className="font-medium text-[#0F1D24]">Patient data safety policy</span>
              <span className="text-xs text-[#4B606B]">Fictional test records only</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8EC] bg-white px-6 md:px-10 py-5 text-xs text-[#6E818B] flex flex-wrap items-center justify-between gap-4">
        <span>CivicCare · Open infrastructure blueprint for community healthcare</span>
        <span>Not for real PHI in unverified development deployments</span>
      </footer>
    </div>
  );
}
