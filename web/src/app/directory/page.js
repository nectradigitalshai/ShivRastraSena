'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight, ArrowLeft, Building2, UserCheck, Users, Phone, Award,
  Search, MapPin, ShieldCheck, Lock, QrCode, Calendar, Briefcase,
  CheckCircle2, AlertCircle, ArrowRight, Flag, Landmark, Layers, Home
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import { matchesBilingualQuery } from '@/lib/transliterate';
import Card3D from '@/components/Card3D';

const LEVEL_STYLES = {
  NATIONAL: { badge: 'bg-[#4A0B13] text-[#F5D696] border-[#C8A15A]', icon: Flag },
  STATE: { badge: 'bg-[#FFEDD5] text-[#9A3412] border-[#E2BB80]', icon: MapPin },
  DISTRICT: { badge: 'bg-[#FEF4DC] text-[#4A0B13] border-[#D7B97E]', icon: Building2 },
  ASSEMBLY: { badge: 'bg-sky-50 text-sky-800 border-sky-200', icon: Landmark },
  MANDAL: { badge: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: Layers },
  WARD: { badge: 'bg-purple-50 text-purple-800 border-purple-200', icon: Home },
  GRAM_PANCHAYAT: { badge: 'bg-amber-50 text-amber-800 border-amber-300', icon: Home },
};

const LEVEL_LABELS_HI = {
  NATIONAL: 'राष्ट्रीय',
  STATE: 'प्रदेश',
  DISTRICT: 'जिला',
  ASSEMBLY: 'विधानसभा',
  MANDAL: 'मंडल',
  WARD: 'वार्ड',
  GRAM_PANCHAYAT: 'ग्राम पंचायत',
};

function levelText(code, isHi) {
  return isHi ? (LEVEL_LABELS_HI[code] || code) : String(code || '').replace('_', ' ');
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DirectoryPage() {
  const { lang, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_DIRECTORY;
  const [unitId, setUnitId] = useState(1);
  const [data, setData] = useState(null);
  const [allUnits, setAllUnits] = useState([]);
  const [vacancies, setVacancies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unitSearch, setUnitSearch] = useState('');
  const [memberSearch, setMemberSearch] = useState('');

  useEffect(() => {
    apiFetch('/org/units').then((d) => setAllUnits(d.units || [])).catch(() => {});
    apiFetch('/appointments/vacancies/summary').then((d) => setVacancies(d.rows || [])).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setMemberSearch('');
    apiFetch(`/org/directory/${unitId}`)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [unitId]);

  const quickUnits = useMemo(() => {
    const wanted = ['IN', 'IN-UP', 'IN-UP-DEO', 'IN-UP-GKP', 'IN-UP-VNS', 'IN-UP-LKO'];
    return wanted
      .map((code) => allUnits.find((u) => u.code === code))
      .filter(Boolean);
  }, [allUnits]);

  const searchResults = useMemo(() => {
    const q = unitSearch.trim();
    if (!q) return [];
    return allUnits
      .filter((u) => matchesBilingualQuery(q, u.name_en, u.name_hi, u.code, u.pincode))
      .slice(0, 8);
  }, [allUnits, unitSearch]);

  const unitVacancies = useMemo(() => {
    if (!data?.unit) return [];
    const currentPath = data.unit.materialized_path || '/';
    const matchingUnitIds = new Set(
      allUnits.filter((u) => (u.materialized_path || '').startsWith(currentPath)).map((u) => u.id)
    );
    matchingUnitIds.add(data.unit.id);
    return vacancies.filter((v) => matchingUnitIds.has(v.org_unit_id));
  }, [vacancies, allUnits, data?.unit]);

  const filteredMembers = useMemo(() => {
    const rows = data?.membersPreview || [];
    const q = memberSearch.trim();
    if (!q) return rows;
    return rows.filter((m) =>
      matchesBilingualQuery(q, m.full_name, m.permanent_member_no, m.district_en, m.district_hi)
    );
  }, [data?.membersPreview, memberSearch]);

  const occupancyPct = data?.counts?.approvedSeats
    ? Math.min(100, Math.round((data.counts.occupiedSeats / data.counts.approvedSeats) * 100))
    : 0;

  const parentCrumb = data?.breadcrumbs?.length > 1 ? data.breadcrumbs[data.breadcrumbs.length - 2] : null;
  const totalUnitVacant = unitVacancies.reduce((s, r) => s + (r.vacant_count || 0), 0);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      {/* 1. Royal Directory Hero Banner with Instant Unit Search & Quick Jump */}
      <section className="card-ornate relative z-40 overflow-visible p-6 md:p-8">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C8A15A] bg-gradient-to-r from-[#FFF6E0] to-[#F5DC9B] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#4A0B13]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#8A5D19]" />
              {lang === 'hi' ? 'अपना संगठन देखें • लाइव निर्देशिका' : 'MY ORGANIZATION • LIVE DIRECTORY'}
            </span>
            <h1 suppressHydrationWarning className="text-3xl font-extrabold leading-tight md:text-4xl">
              <span className="srs-title-gradient">
                {lang === 'hi'
                  ? (pageMeta?.title_hi || 'संगठन निर्देशिका एवं पदाधिकारी सूची')
                  : (pageMeta?.title_en || 'Organization & Leadership Directory')}
              </span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5E3A30]">
              {lang === 'hi'
                ? (pageMeta?.content_hi || 'राष्ट्रीय मुख्यालय से प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक सभी पदाधिकारियों, रिक्त पदों एवं सक्रिय सदस्यों की सत्यापित जानकारी।')
                : (pageMeta?.content_en || 'Drill down interactively from National HQ through State, District, Assembly, Mandal, Ward & Gram Panchayat—view verified office bearers, seat vacancies, and active members.')}
            </p>
          </div>

          {/* Search Any Unit Dropdown */}
          <div className="relative lg:col-span-5">
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#7E4D37]">
              {lang === 'hi' ? 'किसी भी इकाई या पिनकोड से खोजें' : 'Quick Search Any Unit or Pincode'}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B0863B]" />
                <input
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder={lang === 'hi' ? 'उदा. देवरिया, गोरखपुर, लखनऊ, 274001...' : 'Search Deoria, Gorakhpur, UP, 274001...'}
                className="input pl-9 pr-4 py-2.5 shadow-sm"
              />

              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#C8A15A] bg-[#FFFDF7] shadow-2xl">
                  {searchResults.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => {
                        setUnitId(u.id);
                        setUnitSearch('');
                      }}
                      className="flex w-full items-center justify-between border-b border-[#E2BB80]/30 px-4 py-2.5 text-left text-xs transition last:border-0 hover:bg-[#FFF3D6]"
                    >
                      <div>
                        <div className="font-bold text-[#4A0B13]">
                          {u.name_hi} <span className="font-normal text-[#7E4D37]">({u.name_en})</span>
                        </div>
                        <div className="font-mono text-[10px] text-[#9A6B4A]">{u.code}{u.pincode ? ` • PIN ${u.pincode}` : ''}</div>
                      </div>
                      <span className={`badge border text-[10px] ${LEVEL_STYLES[u.level_code]?.badge || 'bg-slate-100'}`}>
                        {u.level_code}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Jump Chips */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {quickUnits.map((q) => (
                <button
                  key={q.id}
                  onClick={() => setUnitId(q.id)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    unitId === q.id
                      ? 'border-[#4A0B13] bg-[#4A0B13] text-[#F5D696] shadow'
                      : 'border-[#DFC48D] bg-white/80 text-[#4A0B13] hover:border-[#EE6600] hover:bg-[#FFF3D6]'
                  }`}
                >
                  {lang === 'hi' ? q.name_hi.replace(' (राष्ट्रीय मुख्यालय)', '') : q.name_en.replace(' (National HQ)', '')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Breadcrumb & Back Trail */}
      <div className="card relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          {(data?.breadcrumbs || []).map((b, i) => {
            const Icon = LEVEL_STYLES[b.level_code]?.icon || Flag;
            const isCurrent = b.id === unitId;
            return (
              <div key={b.id} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-[#B0863B]" />}
                <button
                  onClick={() => setUnitId(b.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${
                    isCurrent
                      ? 'bg-gradient-to-r from-[#4A0B13] to-[#6B1520] text-[#FFF4DC] shadow'
                      : 'border border-transparent text-[#9A3412] hover:border-[#E2BB80] hover:bg-[#FFF3D6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{lang === 'hi' ? b.name_hi : b.name_en}</span>
                  <span className="text-[10px] opacity-70">({levelText(b.level_code, lang === 'hi')})</span>
                </button>
              </div>
            );
          })}
        </div>

        {parentCrumb && (
          <button
            onClick={() => setUnitId(parentCrumb.id)}
            className="btn-outline !px-3 !py-1.5 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {lang === 'hi' ? 'ऊपरी स्तर' : 'Up One Level'}
          </button>
        )}
      </div>

      {loading && (
        <div className="card p-12 text-center text-sm font-medium text-[#7E4D37]">
          Loading organization structure & leadership records...
        </div>
      )}

      {!loading && data && (
        <div className="space-y-10">
          {/* 3. Four Executive 3D KPI Stat Boxes */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card3D maxTilt={8} className="p-5">
              <div className="depth-text flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7E4D37]">
                  {lang === 'hi' ? 'चयनित इकाई' : 'Selected Unit'}
                </span>
                <span className={`badge border text-[10px] ${LEVEL_STYLES[data.unit.level_code]?.badge || 'bg-slate-100'}`}>
                  {levelText(data.unit.level_code, lang === 'hi')}
                </span>
              </div>
              <div className="depth-stat mt-2 text-xl font-extrabold text-[#4A0B13]">
                {lang === 'hi' ? data.unit.name_hi : data.unit.name_en}
              </div>
              <div className="depth-text mt-2 space-y-0.5 text-[11px] text-[#6E4938]">
                <div className="font-mono text-[#C24B00]">{lang === 'hi' ? 'कोड:' : 'Code:'} {data.unit.code}</div>
                {data.unit.contact_phone && <div className="flex items-center gap-1"><Phone className="h-3 w-3 text-[#C24B00]" /> {data.unit.contact_phone}</div>}
                {data.unit.pincode && <div>{lang === 'hi' ? 'पिनकोड:' : 'PIN:'} {data.unit.pincode}</div>}
              </div>
            </Card3D>

            <Card3D maxTilt={8} className="p-5">
              <div className="depth-text flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7E4D37]">
                  {lang === 'hi' ? 'स्वीकृत पद स्थिति' : 'Seat Occupancy'}
                </span>
                <span className="badge border border-amber-300 bg-amber-50 text-[10px] text-amber-800">{occupancyPct}%</span>
              </div>
              <div className="depth-stat mt-2 text-3xl font-extrabold tabular-nums text-[#4A0B13]">
                {data.counts.occupiedSeats} <span className="text-lg font-bold text-[#9A6B4A]">/ {data.counts.approvedSeats}</span>
              </div>
              <div className="depth-text mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F3E2BA]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF7E14] to-[#4A0B13] transition-all duration-500"
                  style={{ width: `${occupancyPct}%` }}
                />
              </div>
              <div className="depth-text mt-1.5 text-[11px] font-semibold text-[#9A3412]">
                {lang === 'hi' ? `रिक्त पद: ${data.counts.vacantSeats}` : `Vacant Seats: ${data.counts.vacantSeats}`}
              </div>
            </Card3D>

            <Card3D maxTilt={8} className="p-5">
              <div className="depth-text flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7E4D37]">
                  {lang === 'hi' ? 'स्थायी सदस्य (सभी अधीनस्थ इकाइयाँ)' : 'Final Members (Subtree)'}
                </span>
                <span className="badge border border-emerald-300 bg-emerald-50 text-[10px] text-emerald-800">{lang === 'hi' ? 'सत्यापित' : 'VERIFIED'}</span>
              </div>
              <div className="depth-stat mt-2 text-3xl font-extrabold tabular-nums text-emerald-800">
                {data.counts.finalMembers}
              </div>
              <div className="depth-text mt-2 text-[11px] text-[#6E4938]">
                {lang === 'hi' ? 'मुख्यालय स्वीकृत QR आईडी धारक' : 'Head Office approved QR ID holders'}
              </div>
            </Card3D>

            <Card3D maxTilt={8} className="p-5">
              <div className="depth-text flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7E4D37]">
                  {lang === 'hi' ? 'अस्थायी सदस्य' : 'Temp Members'}
                </span>
                <span className="badge border border-amber-300 bg-amber-50 text-[10px] text-amber-800">OTP</span>
              </div>
              <div className="depth-stat mt-2 text-3xl font-extrabold tabular-nums text-[#C24B00]">
                {data.counts.temporaryMembers}
              </div>
              <div className="depth-text mt-2 text-[11px] text-[#6E4938]">
                {lang === 'hi' ? 'अंतिम स्वीकृति की प्रतीक्षा में' : 'Awaiting Head Office final review'}
              </div>
            </Card3D>
          </div>

          {/* 4. Sub-Units Interactive Grid */}
          {data.children.length > 0 && (
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
                  <Building2 className="h-5 w-5 text-[#C24B00]" />
                  {lang === 'hi' ? 'अधीनस्थ इकाइयाँ (क्लिक करके खोलें)' : 'Sub-Units (Click to Drill Down)'}
                </h2>
                <span className="badge border border-[#E2BB80] bg-[#FEF4DC] text-[#4A0B13]">
                  {data.children.length} {lang === 'hi' ? 'इकाइयाँ' : 'Units'}
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.children.map((ch) => {
                  const st = LEVEL_STYLES[ch.level_code] || { badge: 'bg-slate-100', icon: Building2 };
                  const LevelIcon = st.icon;
                  return (
                    <Card3D
                      key={ch.id}
                      onClick={() => setUnitId(ch.id)}
                      maxTilt={8}
                      className="group cursor-pointer p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="depth-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#64131E] to-[#3A070E] text-[#F5D696] shadow">
                            <LevelIcon className="h-5 w-5" />
                          </div>
                          <div>
                            <span className={`badge border text-[10px] ${st.badge}`}>{levelText(ch.level_code, lang === 'hi')}</span>
                            <div className="depth-stat mt-1 text-base font-extrabold text-[#4A0B13]">
                              {lang === 'hi' ? ch.name_hi : ch.name_en}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="mt-1 h-5 w-5 text-[#B0863B] transition group-hover:translate-x-1 group-hover:text-[#EE6600]" />
                      </div>

                      <div className="depth-text mt-4 flex items-center justify-between border-t border-[#E2BB80]/45 pt-3 text-[11px] text-[#6E4938]">
                        <span>
                          {lang === 'hi' ? 'पदाधिकारी:' : 'Office Bearers:'}{' '}
                          <strong className="text-[#4A0B13]">{ch.active_office_bearers}</strong>
                        </span>
                        <span className="font-mono text-[10px] text-[#9A6B4A]">{ch.code}</span>
                      </div>
                    </Card3D>
                  );
                })}
              </div>
            </section>
          )}

          {/* 5. Active Office Bearers (Luxury Profile Cards) */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
                <UserCheck className="h-5 w-5 text-[#C24B00]" />
                {lang === 'hi' ? 'सक्रिय पदाधिकारी' : 'Active Office Bearers'}
              </h2>
              <span className="badge border border-emerald-300 bg-emerald-50 text-emerald-800">
                {data.officeBearers.length} {lang === 'hi' ? 'नियुक्त' : 'Appointed'}
              </span>
            </div>

            {data.officeBearers.length === 0 ? (
              <div className="card-ornate flex flex-wrap items-center justify-between gap-4 p-6 text-sm text-[#6E4938]">
                <div className="flex items-center gap-3">
                  <Briefcase className="h-6 w-6 text-[#C24B00]" />
                  <span>
                    {lang === 'hi'
                      ? 'इस स्तर पर वर्तमान में कोई सीधी नियुक्ति दर्ज नहीं है — नीचे रिक्त पद देखें या आवेदन करें।'
                      : 'No office bearers are currently appointed directly at this unit level—check vacant seats below or apply online.'}
                  </span>
                </div>
                <Link href="/member" className="btn-primary !py-2 text-xs">
                  {lang === 'hi' ? 'पद हेतु आवेदन करें' : 'Apply for Position'}
                </Link>
              </div>
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {data.officeBearers.map((ob) => (
                  <Card3D key={ob.id} maxTilt={8} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="depth-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#D4AF6A] bg-gradient-to-br from-[#64131E] to-[#31050A] text-sm font-extrabold text-[#F5D696] shadow-md">
                          {getInitials(ob.holder_name)}
                        </div>
                        <div>
                          <span className="badge border border-[#E2BB80] bg-[#FFEDD5] text-[10px] text-[#9A3412]">
                            {lang === 'hi' ? ob.position_hi : ob.position_en}
                          </span>
                          <h3 suppressHydrationWarning className="depth-stat mt-1 text-base font-extrabold text-[#4A0B13]">
                            {ob.holder_name}
                          </h3>
                        </div>
                      </div>
                      <Award className="h-5 w-5 shrink-0 text-[#C8A15A]" />
                    </div>

                    <div className="depth-text mt-4 space-y-1.5 rounded-xl border border-[#E2BB80]/45 bg-[#FFF9EB]/80 p-3 text-xs text-[#4F322B]">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#7E4D37]">{lang === 'hi' ? 'नियुक्ति सं.:' : 'Appt No:'}</span>
                        <span className="font-mono font-semibold text-[#4A0B13]">{ob.appointment_no}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#7E4D37]">{lang === 'hi' ? 'सदस्य ID:' : 'Member ID:'}</span>
                        <span className="font-mono text-[11px]">{ob.permanent_member_no || '—'}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="flex items-center gap-1 text-[#7E4D37]"><Calendar className="h-3 w-3" /> {lang === 'hi' ? 'कार्यकाल:' : 'Tenure:'}</span>
                        <span className="font-medium">{ob.tenure_start} → {ob.tenure_end || (lang === 'hi' ? 'सक्रिय' : 'Active')}</span>
                      </div>
                    </div>

                    <div className="depth-text mt-4 flex items-center justify-between text-xs">
                      {ob.mobile_public ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <Phone className="h-3.5 w-3.5" /> {ob.mobile_public}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#8E6F5E]">
                          <Lock className="h-3 w-3" /> {lang === 'hi' ? 'गोपनीय (सहमति अनुसार)' : 'Private (Consent)'}
                        </span>
                      )}
                      <Link
                        href={`/verify/${ob.qr_token}`}
                        className="inline-flex items-center gap-1 font-bold text-[#C24B00] hover:underline"
                      >
                        <QrCode className="h-3.5 w-3.5" /> {lang === 'hi' ? 'QR सत्यापित करें' : 'Verify QR'}
                      </Link>
                    </div>
                  </Card3D>
                ))}
              </div>
            )}
          </section>

          {/* 6. Seat Allocation & Vacant Positions Matrix (Subtree) */}
          {unitVacancies.length > 0 && (
            <section>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
                  <Briefcase className="h-5 w-5 text-[#C24B00]" />
                  {lang === 'hi' ? 'स्वीकृत एवं रिक्त पदों की स्थिति' : 'Position Allocations & Vacancy Matrix'}
                </h2>
                <div className="flex gap-2 text-xs">
                  <span className="badge border border-rose-300 bg-rose-50 text-rose-800">
                    {totalUnitVacant} {lang === 'hi' ? 'रिक्त पद' : 'Vacant'}
                  </span>
                  <Link href="/member" className="badge border border-[#C8A15A] bg-[#FEF4DC] text-[#4A0B13] hover:bg-[#FFF3D6]">
                    {lang === 'hi' ? 'आवेदन करें →' : 'Apply Online →'}
                  </Link>
                </div>
              </div>

              <div className="card overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2BB80]/60 bg-[#4A0B13] text-[#FFF4DC]">
                    <tr>
                      <th className="px-4 py-3">{lang === 'hi' ? 'इकाई' : 'Unit'}</th>
                      <th className="px-4 py-3">{lang === 'hi' ? 'पद नाम' : 'Designation'}</th>
                      <th className="px-4 py-3">{lang === 'hi' ? 'वर्तमान पदाधिकारी' : 'Current Holder'}</th>
                      <th className="px-4 py-3 text-center">{lang === 'hi' ? 'स्वीकृत / भरे' : 'Seats'}</th>
                      <th className="px-4 py-3">{lang === 'hi' ? 'स्थिति' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2BB80]/35">
                    {unitVacancies.map((v) => (
                      <tr key={v.allocation_id} className="transition hover:bg-[#FFF6E0]/70">
                        <td className="px-4 py-3 font-semibold text-[#4A0B13]">
                          {lang === 'hi' ? v.unit_name_hi : v.unit_name_en}
                          <div className="text-[10px] font-normal text-[#8E6F5E]">{levelText(v.level_code, lang === 'hi')}</div>
                        </td>
                        <td className="px-4 py-3 font-medium text-[#3E1F1A]">
                          {lang === 'hi' ? v.position_hi : v.position_en}
                        </td>
                        <td className="px-4 py-3 text-[#5E3A30]">
                          {v.active_holder_name || <span className="italic text-[#9A6B4A]">{lang === 'hi' ? '— रिक्त —' : '— Vacant —'}</span>}
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-semibold text-[#4A0B13]">
                          {v.occupied_count} / {v.approved_count}
                        </td>
                        <td className="px-4 py-3">
                          {v.vacancy_status === 'OCCUPIED' ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" /> {lang === 'hi' ? 'नियुक्त' : 'OCCUPIED'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                              <AlertCircle className="h-3 w-3" /> {lang === 'hi' ? `रिक्त (${v.vacant_count})` : `VACANT (${v.vacant_count})`}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 7. Searchable Registered Final Members Table */}
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
                <Users className="h-5 w-5 text-[#C24B00]" />
                {lang === 'hi' ? 'पंजीकृत स्थायी सदस्य' : 'Active Final Members'}
              </h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#B0863B]" />
                <input
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder={lang === 'hi' ? 'नाम या सदस्यता ID खोजें...' : 'Search Hindi/English name or ID (e.g. ankit)...'}
                  className="input pl-8 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="card overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2BB80]/60 bg-[#FEF4DC] text-[#4A0B13]">
                  <tr>
                    <th className="px-4 py-3">{lang === 'hi' ? 'सदस्य नाम' : 'Member Name'}</th>
                    <th className="px-4 py-3">{lang === 'hi' ? 'स्थायी सदस्यता ID' : 'Permanent Member ID'}</th>
                    <th className="px-4 py-3">{lang === 'hi' ? 'जिला' : 'District'}</th>
                    <th className="px-4 py-3">{lang === 'hi' ? 'स्थिति' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2BB80]/30">
                  {filteredMembers.map((m) => (
                    <tr key={m.id} className="transition hover:bg-[#FFF6E0]/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#64131E] to-[#3A070E] text-[10px] font-bold text-[#F5D696]">
                            {getInitials(m.full_name)}
                          </div>
                          <span className="font-bold text-[#4A0B13]">{m.full_name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#7E4D37]">{m.permanent_member_no}</td>
                      <td className="px-4 py-3 text-[#5E3A30]">{lang === 'hi' ? m.district_hi : m.district_en}</td>
                      <td className="px-4 py-3">
                        <span className="badge border border-emerald-300 bg-emerald-50 text-emerald-800">{lang === 'hi' && m.status === 'ACTIVE' ? 'सक्रिय' : m.status}</span>
                      </td>
                    </tr>
                  ))}
                  {filteredMembers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-xs text-[#7E4D37]">
                        {lang === 'hi' ? 'इस खोज के लिए कोई सदस्य नहीं मिला।' : 'No matching members found in this unit.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* 8. Royal Maroon CTA Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#C8A15A] bg-gradient-to-r from-[#3A070E] via-[#4A0B13] to-[#3A070E] p-6 text-white shadow-xl md:p-8">
        <div>
          <h2 suppressHydrationWarning className="text-xl font-extrabold text-[#FFF4DC] md:text-2xl">
            {lang === 'hi' ? 'अपने क्षेत्र के संगठन से जुड़ें' : 'Want to Join or Lead Your Local Unit?'}
          </h2>
          <p className="mt-1 text-xs text-[#E2CFAF]">
            {lang === 'hi'
              ? 'निःशुल्क अस्थायी सदस्यता प्राप्त करें या किसी रिक्त पद हेतु ऑनलाइन आवेदन जमा करें।'
              : 'Apply for free OTP-verified Temporary Membership or submit an appointment application for any vacant seat.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/membership" className="btn-gold">
            {lang === 'hi' ? 'निःशुल्क सदस्य बनें' : 'Join Free'} <ArrowRight className="h-4 w-4" />
          </Link>
          <Link href="/login" className="rounded-xl border border-[#F5D696]/50 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20">
            {lang === 'hi' ? 'सदस्य लॉगिन' : 'Member Login'}
          </Link>
        </div>
      </section>
    </div>
  );
}
