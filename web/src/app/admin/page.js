'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard, Users, UserPlus, Award, Map, Building2, Landmark, Layers, Home,
  Briefcase, Grid, CreditCard, Calendar, PhoneCall, MessageSquare, CheckSquare, QrCode,
  Image as ImageIcon, MessagesSquare, HeartHandshake, MessageSquareWarning, Newspaper,
  Bell, BarChart3, Shield, Globe, Smartphone, Plug, FileClock, Lock, Vote
} from 'lucide-react';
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

export default function AdminPage() {
  const { user, authReady, isAdmin } = useApp();
  const [active, setActive] = useState('dashboard');
  const [toast, setToast] = useState(null);

  const notify = (text, isErr = false) => {
    setToast({ text, isErr });
    setTimeout(() => setToast(null), 5000);
  };

  if (!authReady) return <div className="p-10 text-center text-sm text-slate-500">Loading admin console...</div>;
  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="card p-8 space-y-3">
          <Lock className="mx-auto h-10 w-10 text-saffron-600" />
          <h1 suppressHydrationWarning className="text-xl font-bold text-navy-900">Admin Access Required</h1>
          <p className="text-xs text-slate-600">Sign in with Super Admin, National, State, District or Media role to manage the central console.</p>
          <Link href="/login" className="btn-primary">Sign In</Link>
        </div>
      </div>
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
            <div className="text-xs font-semibold text-amber-300">{user.primary_role}</div>
            <div className="truncate text-sm font-bold">{user.full_name}</div>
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
