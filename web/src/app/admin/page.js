'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, Users, UserPlus, Award, Map, Building2, Landmark, Layers, Home,
  Briefcase, Grid, CreditCard, Calendar, PhoneCall, MessageSquare, CheckSquare, QrCode,
  Image as ImageIcon, MessagesSquare, HeartHandshake, MessageSquareWarning, Newspaper,
  Bell, BarChart3, Shield, Globe, Smartphone, Plug, FileClock, Lock, Vote,
  KeyRound, Eye, EyeOff, ShieldCheck, ArrowRight, Loader2
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import { DashboardModule, TempMembershipModule, FinalMembershipModule, OrgHierarchyModule } from '@/components/admin/CoreModules';
import { AppointmentsModule, VacanciesModule, EventsModule, AiCallingModule, WhatsAppModule, RsvpAttendanceModule } from '@/components/admin/OrgEventCommsModules';
import { MediaGalleryAdminModule, SimpleListAdminModule, ElectionComplianceModule } from '@/components/admin/MediaCommunitySystemModules';
import CmsPanelModule from '@/components/admin/CmsPanelModule';

// ALL 30 SUPER ADMIN MODULES FROM SRS SECTION 21 + WEBSITE CMS + ELECTION COMPLIANCE
const MODULES = [
  ['cms', '★ Website CMS Panel', Globe],
  ['dashboard', '1. Dashboard', LayoutDashboard],
  ['members', '2. Member Mgmt', Users],
  ['temp', '3. Temp Membership', UserPlus],
  ['final', '4. Final Membership', Award],
  ['states', '5. State Mgmt', Map],
  ['districts', '6. District Mgmt', Building2],
  ['assemblies', '7. Assembly Mgmt', Landmark],
  ['mandals', '8. Mandal Mgmt', Layers],
  ['wards', '9. Ward / GP Mgmt', Home],
  ['appointments', '10. Appointments', Briefcase],
  ['vacancies', '11. Vacancy Matrix', Grid],
  ['cards', '12. Digital ID Mgmt', CreditCard],
  ['events', '13. Events & Target', Calendar],
  ['aicall', '14. AI Calling', PhoneCall],
  ['whatsapp', '15. WhatsApp Auto', MessageSquare],
  ['rsvp', '16. RSVP Mgmt', CheckSquare],
  ['attendance', '17. QR Attendance', QrCode],
  ['media', '18. Media Gallery', ImageIcon],
  ['groups', '19. Group Mgmt', MessagesSquare],
  ['social', '20. Social Service', HeartHandshake],
  ['complaints', '21. Complaints', MessageSquareWarning],
  ['news', '22. News & CMS', Newspaper],
  ['notices', '23. Notice System', Bell],
  ['reports', '24. Reports / Export', BarChart3],
  ['users', '25. RBAC Permissions', Shield],
  ['websettings', '26. Website Settings', Globe],
  ['appsettings', '27. App Settings', Smartphone],
  ['integrations', '28. API Integrations', Plug],
  ['audit', '29. Audit Logs', FileClock],
  ['security', '30. Security & DBs', Lock],
  ['election', '★ Election Compliance', Vote],
];

const ADMIN_ROLES = [
  'SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN',
  'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN', 'MEDIA_INCHARGE', 'CMS_EDITOR',
];

function AdminLoginGate({ existingAdmin, onUnlocked }) {
  const { lang, loginSuccess, unlockAdmin } = useApp();
  const isHi = lang === 'hi';
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setErr('');
    if (!identifier.trim() || !password) {
      setErr(isHi ? 'कृपया एडमिन ID और पासवर्ड दोनों दर्ज करें।' : 'Please enter both Admin ID and Password.');
      return;
    }
    setLoading(true);
    try {
      const d = await apiFetch('/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password },
      });
      const hasAdminRole = Boolean(
        d.user?.has_cms_access || d.user?.roles?.some((r) => ADMIN_ROLES.includes(r))
      );
      if (!hasAdminRole) {
        setErr(
          isHi
            ? 'इस खाते के पास एडमिन अधिकार नहीं हैं। कृपया एडमिन ID एवं पासवर्ड दर्ज करें।'
            : 'This account does not have Admin privileges. Please enter an Admin ID & Password.'
        );
        return;
      }
      loginSuccess(d.token, d.user);
      unlockAdmin();
      setPassword('');
      onUnlocked?.();
    } catch (e2) {
      setErr(
        e2.message || (isHi ? 'गलत एडमिन ID या पासवर्ड।' : 'Invalid Admin ID or Password.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="srs-3d-form-shell overflow-hidden">
        <div className="srs-3d-form-crown" />
        <div className="bg-gradient-to-br from-[#4A0B13] via-[#5E111B] to-[#31050A] px-6 py-7 text-center text-[#FFF4DC]">
          <img
            src="/logo.webp"
            alt="Shiv Rashtra Sena"
            className="mx-auto mb-3 h-14 w-14 object-contain drop-shadow"
          />
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-[#C8A15A]/60 bg-black/25 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D696]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {isHi ? 'सुरक्षित एडमिन प्रवेश' : 'Secure Admin Access'}
          </div>
          <h1 suppressHydrationWarning className="mt-1 text-2xl font-extrabold">
            {isHi ? 'एडमिन पैनल लॉगिन' : 'Admin Panel Login'}
          </h1>
          <p className="mt-1 text-xs text-[#E2CFAF]">
            {isHi
              ? 'केंद्रीय एडमिन पैनल खोलने के लिए अपनी एडमिन ID एवं पासवर्ड दर्ज करें।'
              : 'Enter your Admin ID (Mobile or Email) and Password to access the Central Admin Panel.'}
          </p>
        </div>

        <form onSubmit={handleAdminLogin} autoComplete="off" className="space-y-4 p-6 md:p-7">
          {existingAdmin && (
            <div className="rounded-lg border border-[#E2BB80] bg-[#FFF8E6] px-3 py-2 text-[11px] font-medium text-[#6E4938]">
              {isHi
                ? 'सुरक्षा सत्यापन: एडमिन पैनल खोलने के लिए अपनी एडमिन ID एवं पासवर्ड पुनः दर्ज करें।'
                : 'Security check: Please enter your Admin ID & Password to unlock the Admin Panel.'}
            </div>
          )}

          {err && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
              {err}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-[#4A0B13]">
              {isHi ? 'एडमिन ID (मोबाइल नंबर या ईमेल) *' : 'Admin ID (Mobile Number or Email) *'}
            </label>
            <input
              required
              autoComplete="off"
              className="srs-input-3d notranslate"
              translate="no"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={isHi ? 'मोबाइल नंबर या ईमेल दर्ज करें' : 'Enter mobile number or email'}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#4A0B13]">
              {isHi ? 'पासवर्ड *' : 'Password *'}
            </label>
            <div className="relative">
              <input
                required
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                className="srs-input-3d pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isHi ? 'अपना पासवर्ड दर्ज करें' : 'Enter your password'}
              />
              <button
                type="button"
                aria-label={showPass ? 'Hide password' : 'Show password'}
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#7E4D37] hover:text-[#4A0B13]"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 text-sm"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {loading
              ? (isHi ? 'सत्यापित हो रहा है...' : 'Verifying...')
              : (isHi ? 'एडमिन पैनल खोलें' : 'Sign In to Admin Panel')}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>

          <div className="flex items-center justify-between border-t border-[#E2BB80]/45 pt-3 text-[11px] text-[#7E4D37]">
            <Link href="/" className="font-semibold hover:text-[#EE6600]">
              {isHi ? '← होमपेज पर जाएँ' : '← Back to Website'}
            </Link>
            <Link href="/login" className="font-semibold text-[#C24B00] hover:underline">
              {isHi ? 'OTP / सदस्य लॉगिन' : 'Member / OTP Login'}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminPage() {
  const { user, authReady, isAdmin, adminUnlocked, lockAdmin } = useApp();
  const [active, setActive] = useState('dashboard');
  const [toast, setToast] = useState(null);

  const notify = (text, isErr = false) => {
    setToast({ text, isErr });
    setTimeout(() => setToast(null), 5000);
  };

  if (!authReady) return <div className="p-10 text-center text-sm text-slate-500">Loading admin console...</div>;
  if (!user || !isAdmin || !adminUnlocked) {
    return (
      <AdminLoginGate
        existingAdmin={user && isAdmin ? user : null}
        onUnlocked={() => setActive('dashboard')}
      />
    );
  }

  const isCmsOnlyEditor =
    user.roles?.includes('CMS_EDITOR') &&
    !user.roles?.some((r) => ['SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN', 'MEDIA_INCHARGE'].includes(r));
  const visibleModules = isCmsOnlyEditor
    ? MODULES.filter(([k]) => k === 'cms')
    : MODULES.filter(([k]) => k !== 'cms' || user.roles?.includes('SUPER_ADMIN') || user.has_cms_access);
  const currentKey = isCmsOnlyEditor ? 'cms' : active;
  const canHoApprove = user.roles.some((r) => ['SUPER_ADMIN', 'NATIONAL_ADMIN'].includes(r));
  const currentTitle = MODULES.find((m) => m[0] === currentKey)?.[1] || 'Dashboard';

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 lg:flex-row">
      {/* Left 30-Module Sidebar */}
      <aside className="w-full shrink-0 lg:w-64">
        <div className="card overflow-hidden">
          <div className="bg-navy-900 p-4 text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-amber-300">{user.primary_role}</div>
                <div className="truncate text-sm font-bold">{user.full_name}</div>
              </div>
              <button
                type="button"
                onClick={lockAdmin}
                title="Lock Admin Panel / Re-enter ID & Password"
                className="shrink-0 rounded-lg border border-amber-300/40 bg-white/10 p-1.5 text-amber-200 transition hover:bg-white/20 hover:text-white"
              >
                <Lock className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <nav className="max-h-[72vh] space-y-0.5 overflow-y-auto p-2">
            {visibleModules.map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => setActive(key)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                  currentKey === key
                    ? 'bg-saffron-600 text-white shadow-sm'
                    : key === 'cms'
                    ? 'border border-[#E2BB80] bg-[#FFF6E0] font-bold text-[#4A0B13] hover:bg-[#FCECC6]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 suppressHydrationWarning className="text-2xl font-extrabold text-navy-900">{currentTitle}</h1>
            <p className="text-xs text-slate-700">Central Admin Panel • Shiv Rashtra Sena v2.0 • Scope: {user.scope_path}</p>
          </div>
          <Link href="/civic" className="btn-outline !py-1.5 text-xs">Open Isolated Civic Portal →</Link>
        </div>

        {toast && (
          <div className={`rounded-lg border px-4 py-3 text-xs font-semibold ${toast.isErr ? 'border-red-300 bg-red-50 text-red-700' : 'border-emerald-300 bg-emerald-50 text-emerald-800'}`}>
            {toast.text}
          </div>
        )}

        {currentKey === 'cms' && <CmsPanelModule notify={notify} />}
        {currentKey === 'dashboard' && <DashboardModule notify={notify} />}
        {(active === 'members' || active === 'final') && <FinalMembershipModule notify={notify} />}
        {active === 'temp' && <TempMembershipModule notify={notify} canHoApprove={canHoApprove} />}
        {active === 'states' && <OrgHierarchyModule levelCode="STATE" notify={notify} />}
        {active === 'districts' && <OrgHierarchyModule levelCode="DISTRICT" notify={notify} />}
        {active === 'assemblies' && <OrgHierarchyModule levelCode="ASSEMBLY" notify={notify} />}
        {active === 'mandals' && <OrgHierarchyModule levelCode="MANDAL" notify={notify} />}
        {active === 'wards' && <OrgHierarchyModule levelCode="WARD" notify={notify} />}
        {active === 'appointments' && <AppointmentsModule notify={notify} />}
        {active === 'vacancies' && <VacanciesModule notify={notify} />}
        {active === 'cards' && <SimpleListAdminModule kind="cards" notify={notify} />}
        {active === 'events' && <EventsModule notify={notify} />}
        {active === 'aicall' && <AiCallingModule notify={notify} />}
        {active === 'whatsapp' && <WhatsAppModule notify={notify} />}
        {active === 'rsvp' && <RsvpAttendanceModule mode="rsvp" notify={notify} />}
        {active === 'attendance' && <RsvpAttendanceModule mode="attendance" notify={notify} />}
        {active === 'media' && <MediaGalleryAdminModule notify={notify} />}
        {active === 'groups' && <SimpleListAdminModule kind="groups" notify={notify} />}
        {active === 'social' && <SimpleListAdminModule kind="social" notify={notify} />}
        {active === 'complaints' && <SimpleListAdminModule kind="complaints" notify={notify} />}
        {active === 'news' && <SimpleListAdminModule kind="news" notify={notify} />}
        {active === 'notices' && <SimpleListAdminModule kind="notices" notify={notify} />}
        {active === 'reports' && <SimpleListAdminModule kind="reports" notify={notify} />}
        {active === 'users' && <SimpleListAdminModule kind="users" notify={notify} />}
        {(active === 'websettings' || active === 'appsettings') && <SimpleListAdminModule kind="settings" notify={notify} />}
        {active === 'integrations' && <SimpleListAdminModule kind="integrations" notify={notify} />}
        {active === 'audit' && <SimpleListAdminModule kind="audit" notify={notify} />}
        {active === 'security' && <SimpleListAdminModule kind="security" notify={notify} />}
        {active === 'election' && <ElectionComplianceModule notify={notify} />}
      </main>
    </div>
  );
}
