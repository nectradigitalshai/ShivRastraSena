'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck, BookOpen, Compass, History, FileText, Award, Users,
  HeartHandshake, Scale, Eye, Flag, ArrowRight, CheckCircle2,
  MapPin, Building2, Landmark, Layers, Home, Lock, QrCode, ChevronRight
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import Card3D from '@/components/Card3D';

const PAGE_META = {
  HOME_PRESIDENT_MSG: {
    icon: Award,
    labelEn: 'Leadership Message',
    labelHi: 'नेतृत्व संदेश',
    highlightsEn: ['Service before self across all 7 tiers', 'Direct digital bridge from HQ to Gram Panchayat', 'Accountable, transparent & citizen-first leadership'],
    highlightsHi: ['सभी 7 स्तरों पर निःस्वार्थ जनसेवा', 'राष्ट्रीय मुख्यालय से ग्राम पंचायत तक सीधा डिजिटल संवाद', 'पारदर्शी, जवाबदेह एवं नागरिक-प्रथम नेतृत्व'],
  },
  HISTORY: {
    icon: History,
    labelEn: 'Heritage & Journey',
    labelHi: 'इतिहास एवं यात्रा',
    highlightsEn: ['Built for grassroots welfare & disaster relief', 'Expanded from community drives to national network', 'Unified under ONE digital platform in 2026'],
    highlightsHi: ['जन कल्याण और आपदा राहत से प्रारंभ', 'सामुदायिक अभियानों से राष्ट्रव्यापी विस्तार', '2026 में एकीकृत डिजिटल प्लेटफॉर्म का शुभारंभ'],
  },
  IDEOLOGY: {
    icon: Compass,
    labelEn: 'Core Ideology',
    labelHi: 'विचारधारा एवं संकल्प',
    highlightsEn: ['Nation first, unity & social harmony', 'Equal opportunity & youth empowerment', 'Ethical grassroots public leadership'],
    highlightsHi: ['राष्ट्र प्रथम, एकता और सामाजिक समरसता', 'समान अवसर एवं युवा सशक्तिकरण', 'नैतिक एवं पारदर्शी जमीनी नेतृत्व'],
  },
  CONSTITUTION: {
    icon: BookOpen,
    labelEn: 'Governance Framework',
    labelHi: 'संविधान एवं नियम',
    highlightsEn: ['7-tier hierarchy with dynamic extensibility', 'HO-approved Final Membership & tenure seats', 'Single active appointee per approved seat'],
    highlightsHi: ['7-स्तरीय विस्तार योग्य संगठनात्मक ढाँचा', 'मुख्यालय स्वीकृत स्थायी सदस्यता व कार्यकाल आधारित पद', 'एक स्वीकृत पद पर केवल एक सक्रिय नियुक्ति'],
  },
  PRIVACY_POLICY: {
    icon: ShieldCheck,
    labelEn: 'Data Protection',
    labelHi: 'डेटा संरक्षण नीति',
    highlightsEn: ['Strict consent-first AI Call & WhatsApp policy', 'Instant DNC / Opt-Out & DPDP deletion rights', 'Physically isolated Civic & Election databases'],
    highlightsHi: ['AI कॉल व WhatsApp हेतु सहमति अनिवार्य', 'तुरंत DNC / ऑप्ट-आउट और DPDP डेटा विलोपन अधिकार', 'सदस्यता, जन संवाद एवं चुनावी डेटाबेस पूर्णतः पृथक'],
  },
  TERMS: {
    icon: FileText,
    labelEn: 'Official Guidelines',
    labelHi: 'आधिकारिक दिशानिर्देश',
    highlightsEn: ['QR-verifiable ID cards & appointment letters', 'RSVP non-attendance is never auto-punitive', 'Complete digital ownership retained by organization'],
    highlightsHi: ['QR सत्यापित डिजिटल आईडी व नियुक्ति पत्र', 'RSVP अनुपस्थिति पर स्वतः कोई दंडात्मक कार्रवाई नहीं', 'सभी डिजिटल संसाधनों का स्वामित्व संगठन के पास'],
  },
};

const HIERARCHY_TIERS = [
  { icon: Flag, en: 'National', hi: 'राष्ट्रीय', subEn: 'HQ & Core Team', subHi: 'मुख्यालय व मुख्य टीम' },
  { icon: MapPin, en: 'State', hi: 'प्रदेश', subEn: 'State Units', subHi: 'प्रदेश इकाइयाँ' },
  { icon: Building2, en: 'District', hi: 'जिला', subEn: 'District Executive', subHi: 'जिला कार्यकारिणी' },
  { icon: Landmark, en: 'Assembly', hi: 'विधानसभा', subEn: 'Vidhan Sabha', subHi: 'विधानसभा इकाई' },
  { icon: Layers, en: 'Mandal', hi: 'मंडल', subEn: 'Mandal Teams', subHi: 'मंडल टीम' },
  { icon: Home, en: 'Ward', hi: 'वार्ड', subEn: 'Urban Wards', subHi: 'शहरी वार्ड' },
  { icon: Users, en: 'Gram Panchayat', hi: 'ग्राम पंचायत', subEn: 'Grassroots Seva', subHi: 'ग्रामीण सेवा' },
];

export default function AboutPage() {
  const { lang, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_ABOUT;
  const [pages, setPages] = useState([]);
  const [stats, setStats] = useState(null);
  const [active, setActive] = useState('HOME_PRESIDENT_MSG');

  useEffect(() => {
    apiFetch('/cms').then((d) => setPages((d.pages || []).filter((p) => !p.page_key.startsWith('PAGE_')))).catch(() => {});
    apiFetch('/analytics/dashboard').then(setStats).catch(() => {});
  }, []);

  const current = pages.find((p) => p.page_key === active);
  const currentMeta = PAGE_META[active] || { icon: FileText, labelEn: 'Official Charter', labelHi: 'आधिकारिक दस्तावेज़', highlightsEn: [], highlightsHi: [] };
  const ActiveIcon = currentMeta.icon;

  const coreValues = [
    {
      icon: HeartHandshake,
      title: lang === 'hi' ? 'निःस्वार्थ सेवा' : 'Selfless Service',
      desc: lang === 'hi'
        ? 'रक्तदान, चिकित्सा, शिक्षा और आपदा राहत के माध्यम से अंतिम व्यक्ति तक सहायता।'
        : 'Reaching every citizen through blood donation, healthcare, education & relief drives.',
    },
    {
      icon: Scale,
      title: lang === 'hi' ? 'अनुशासन एवं मर्यादा' : 'Discipline & Ethics',
      desc: lang === 'hi'
        ? 'संविधान, कार्यकाल और दायित्वों के प्रति पूर्ण निष्ठा एवं संगठित कार्यप्रणाली।'
        : 'Structured 7-tier accountability with defined roles, tenure & ethical conduct.',
    },
    {
      icon: Eye,
      title: lang === 'hi' ? 'पूर्ण पारदर्शिता' : 'Total Transparency',
      desc: lang === 'hi'
        ? 'QR सत्यापित डिजिटल पहचान, ऑडिट लॉग एवं रीयल-टाइम रिक्त पद डैशबोर्ड।'
        : 'QR-verified credentials, complete audit trails & real-time vacancy visibility.',
    },
    {
      icon: Flag,
      title: lang === 'hi' ? 'राष्ट्रीय एकता' : 'National Unity',
      desc: lang === 'hi'
        ? 'समरस समाज, युवा सशक्तिकरण एवं राष्ट्र निर्माण के लिए एकजुट मंच।'
        : 'Uniting dedicated citizens across India under one transparent civic platform.',
    },
  ];

  const impactPillars = [
    {
      img: '/uploads/event-deoria-meeting.webp',
      badge: lang === 'hi' ? 'संगठनात्मक नेतृत्व' : 'Leadership',
      title: lang === 'hi' ? 'जमीनी संवाद एवं बैठकें' : 'Grassroots Coordination',
      desc: lang === 'hi'
        ? 'राष्ट्रीय कार्यालय से जिला व मंडल स्तर तक नियमित संगठनात्मक बैठकें और लक्ष्य समीक्षा।'
        : 'Structured district, assembly & mandal meetings synchronized with central reporting.',
    },
    {
      img: '/uploads/event-gorakhpur-blood.webp',
      badge: lang === 'hi' ? 'समाज सेवा' : 'Social Seva',
      title: lang === 'hi' ? 'रक्तदान एवं स्वास्थ्य शिविर' : 'Medical & Relief Drives',
      desc: lang === 'hi'
        ? 'जरूरतमंद परिवारों हेतु रक्तदान, निःशुल्क चिकित्सा, शिक्षा सहायता और राहत अभियान।'
        : 'Verified public assistance requests tracked end-to-end with unique reference numbers.',
    },
    {
      img: '/uploads/event-lucknow-sammelan.webp',
      badge: lang === 'hi' ? 'युवा संकल्प' : 'Youth Power',
      title: lang === 'hi' ? 'युवा राष्ट्र निर्माण सम्मेलन' : 'Youth Nation Building',
      desc: lang === 'hi'
        ? 'नई पीढ़ी को सकारात्मक सामाजिक नेतृत्व और डिजिटल संगठन संचालन से जोड़ना।'
        : 'Empowering young leaders with digital identity, training & civic participation.',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10">
      {/* 1. Royal About Hero Banner */}
      <section className="card-ornate overflow-hidden p-5 sm:p-7 md:p-10">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <img src="/logo.webp" alt="Shiv Rashtra Sena Emblem" className="h-14 w-14 object-contain drop-shadow" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A15A] bg-gradient-to-r from-[#FFF6E0] to-[#F5DC9B] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#4A0B13]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#8A5D19]" />
                {lang === 'hi' ? 'एक संगठन – एक डिजिटल प्लेटफॉर्म' : 'ONE ORGANIZATION – ONE DIGITAL PLATFORM'}
              </span>
            </div>

            <h1 suppressHydrationWarning className="text-3xl font-extrabold leading-tight md:text-5xl">
              <span className="srs-title-gradient">
                {lang === 'hi'
                  ? (pageMeta?.title_hi || 'शिव राष्ट्र सेना का परिचय')
                  : (pageMeta?.title_en || 'About Shiv Rashtra Sena')}
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm font-medium leading-7 text-[#4F322B] md:text-base">
              {lang === 'hi'
                ? (pageMeta?.content_hi || 'राष्ट्रीय मुख्यालय से प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक समर्पित कार्यकर्ताओं को जोड़ने वाला एक पारदर्शी, अनुशासित एवं सेवा-समर्पित सामाजिक संगठन।')
                : (pageMeta?.content_en || 'A disciplined, transparent, service-driven social organization connecting dedicated workers across India—from National Headquarters down to every Ward and Gram Panchayat through one unified digital platform.')}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/membership" className="btn-primary text-xs md:text-sm">
                {lang === 'hi' ? 'निःशुल्क सदस्यता से जुड़ें' : 'Join Free Membership'} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/directory" className="btn-outline text-xs md:text-sm">
                {lang === 'hi' ? 'संगठन ढाँचा देखें' : 'Explore Directory'}
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2 sm:gap-3.5 lg:col-span-4">
            {[
              { label: lang === 'hi' ? 'स्थायी सदस्य' : 'Final Members', val: stats?.membership?.totalFinalMembers ?? '—' },
              { label: lang === 'hi' ? 'सक्रिय पदाधिकारी' : 'Office Bearers', val: stats?.organization?.totalOfficeBearers ?? '—' },
              { label: lang === 'hi' ? 'संगठन स्तर' : 'Hierarchy Tiers', val: '7' },
              { label: lang === 'hi' ? 'सुरक्षित डेटाबेस' : 'Isolated DBs', val: '3' },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#DFC48D] bg-gradient-to-b from-[#FFFDF8] to-[#FEF4DC] p-4 text-center shadow-sm">
                <div className="text-2xl font-extrabold tabular-nums text-[#4A0B13] md:text-3xl">{k.val}</div>
                <div className="mt-1 text-[11px] font-semibold text-[#7A523F]">{k.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Core Values (4 Interactive 3D Pillars) */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="badge mb-2 border border-[#E2BB80] bg-[#FFEDD5] text-[#9A3412]">
              {lang === 'hi' ? 'हमारे मूल आदर्श' : 'CORE PRINCIPLES'}
            </span>
            <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
              {lang === 'hi' ? 'विचारधारा एवं चार आधार स्तंभ' : 'Mission & Four Foundational Pillars'}
            </h2>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {coreValues.map((v) => (
            <Card3D key={v.title} maxTilt={9} className="h-full p-5">
              <div className="depth-icon mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF8B2E] to-[#C94800] text-white shadow-md">
                <v.icon className="h-5 w-5" />
              </div>
              <h3 suppressHydrationWarning className="depth-stat text-base font-extrabold text-[#4A0B13]">{v.title}</h3>
              <p className="depth-text mt-1.5 text-xs leading-relaxed text-[#5E3A30]">{v.desc}</p>
            </Card3D>
          ))}
        </div>
      </section>

      {/* 3. Interactive Constitution & Charter Explorer (Live CMS Data) */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="badge mb-2 border border-[#E2BB80] bg-[#FEF4DC] text-[#4A0B13]">
              {lang === 'hi' ? 'संगठन दस्तावेज़ एवं संविधान' : 'OFFICIAL CHARTER & CONSTITUTION'}
            </span>
            <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
              {lang === 'hi' ? 'संदेश, इतिहास, विचारधारा एवं नीतियाँ' : 'Message, History, Ideology & Governance'}
            </h2>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-wrap gap-2 lg:col-span-4 lg:flex-col">
            {pages.map((p) => {
              const meta = PAGE_META[p.page_key] || { icon: FileText, labelEn: 'Charter', labelHi: 'दस्तावेज़' };
              const TabIcon = meta.icon;
              const isSelected = active === p.page_key;
              return (
                <button
                  key={p.page_key}
                  onClick={() => setActive(p.page_key)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition ${
                    isSelected
                      ? 'border-[#C8A15A] bg-gradient-to-r from-[#4A0B13] to-[#6B1520] text-[#FFF4DC] shadow-lg'
                      : 'border-[#DFC48D]/85 bg-[#FFFDF6]/95 text-[#4A0B13] shadow-sm hover:border-[#EE6600] hover:bg-[#FFF6E0]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isSelected ? 'bg-[#EE6600] text-white' : 'bg-[#FEF4DC] text-[#C24B00]'}`}>
                      <TabIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold md:text-sm">
                        {lang === 'hi' ? p.title_hi : p.title_en}
                      </div>
                      <div className={`text-[10px] ${isSelected ? 'text-[#F5D696]' : 'text-[#7E4D37]'}`}>
                        {lang === 'hi' ? meta.labelHi : meta.labelEn}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className={`h-4 w-4 shrink-0 ${isSelected ? 'text-[#F5D696]' : 'text-[#B0863B]'}`} />
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-8">
            <div className="card-ornate h-full p-6 md:p-8">
              {current ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2BB80]/55 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#64131E] to-[#3A070E] text-[#F5D696] shadow">
                        <ActiveIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#C24B00]">
                          {lang === 'hi' ? currentMeta.labelHi : currentMeta.labelEn}
                        </span>
                        <h3 suppressHydrationWarning className="text-xl font-extrabold text-[#4A0B13] md:text-2xl">
                          {lang === 'hi' ? current.title_hi : current.title_en}
                        </h3>
                      </div>
                    </div>
                  </div>

                  {/* Special styled quote card for National President Message */}
                  {active === 'HOME_PRESIDENT_MSG' ? (
                    <div className="rounded-xl border-l-4 border-[#EE6600] bg-gradient-to-r from-[#FFF6E0] to-[#FFFDF8] p-5">
                      <p className="whitespace-pre-line text-sm font-medium italic leading-8 text-[#3E1F1A] md:text-base">
                        “{lang === 'hi' ? current.content_hi : current.content_en}”
                      </p>
                      <div className="mt-4 flex items-center gap-3 pt-2">
                        <div className="notranslate flex h-10 w-10 items-center justify-center rounded-full border border-[#D4AF6A] bg-[#4A0B13] text-xs font-extrabold text-[#F5D696]" translate="no">
                          DJ
                        </div>
                        <div>
                          <div className="text-sm font-extrabold text-[#4A0B13]">
                            {lang === 'hi' ? 'धर्मेंद्र जायसवाल' : 'Dharmendra Jaiswal'}
                          </div>
                          <div className="text-[11px] text-[#7E4D37]">
                            {lang === 'hi' ? 'राष्ट्रीय अध्यक्ष • शिव राष्ट्र सेना' : 'National President • Shiv Rashtra Sena'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="whitespace-pre-line text-sm leading-8 text-[#3E1F1A] md:text-[15px]">
                      {lang === 'hi' ? current.content_hi : current.content_en}
                    </p>
                  )}

                  {/* Key Takeaways */}
                  {(lang === 'hi' ? currentMeta.highlightsHi : currentMeta.highlightsEn)?.length > 0 && (
                    <div className="rounded-xl border border-[#E2BB80]/65 bg-[#FFF9EB] p-4">
                      <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#4A0B13]">
                        {lang === 'hi' ? 'प्रमुख बिंदु' : 'Key Highlights'}
                      </div>
                      <ul className="space-y-2 text-xs text-[#4F322B] md:text-sm">
                        {(lang === 'hi' ? currentMeta.highlightsHi : currentMeta.highlightsEn).map((h) => (
                          <li key={h} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C24B00]" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Secondary Language Reference */}
                  <div className="rounded-lg border border-dashed border-[#D7B97E] bg-white/60 px-4 py-3 text-xs leading-6 text-[#6E4938]">
                    <strong className="text-[#4A0B13]">
                      {lang === 'hi' ? 'English Reference: ' : 'हिन्दी संदर्भ: '}
                    </strong>
                    {lang === 'hi' ? current.content_en : current.content_hi}
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-sm text-[#7E4D37]">Loading official organization charter...</div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. 7-Tier Organizational Structure */}
      <section className="card p-6 md:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="badge mb-2 border border-[#E2BB80] bg-[#FFEDD5] text-[#9A3412]">
              {lang === 'hi' ? 'संगठनात्मक संरचना' : '7-TIER HIERARCHY'}
            </span>
            <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
              {lang === 'hi' ? 'राष्ट्रीय मुख्यालय से ग्राम पंचायत तक' : 'From National HQ to Gram Panchayat'}
            </h2>
          </div>
          <Link href="/directory" className="btn-navy text-xs">
            {lang === 'hi' ? 'पूरी निर्देशिका खोलें' : 'Open Full Directory'} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
          {HIERARCHY_TIERS.map((tier, idx) => (
            <div key={tier.en} className="relative flex flex-col items-center rounded-xl border border-[#DFC48D] bg-gradient-to-b from-[#FFFDF8] to-[#FEF4DC] p-3.5 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-[#EE6600]">
              <span className="absolute right-2 top-1.5 text-[10px] font-bold text-[#B0863B]">0{idx + 1}</span>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#64131E] to-[#3A070E] text-[#F5D696] shadow">
                <tier.icon className="h-4 w-4" />
              </div>
              <div className="text-xs font-extrabold text-[#4A0B13]">{lang === 'hi' ? tier.hi : tier.en}</div>
              <div className="mt-0.5 text-[10px] text-[#7E4D37]">{lang === 'hi' ? tier.subHi : tier.subEn}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Ground Impact Photo Showcase */}
      <section>
        <div className="mb-5">
          <span className="badge mb-2 border border-[#E2BB80] bg-[#FEF4DC] text-[#4A0B13]">
            {lang === 'hi' ? 'प्रमुख सामाजिक कार्य' : 'SOCIAL ACTIVITIES'}
          </span>
          <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
            {lang === 'hi' ? 'सेवा, संगठन और राष्ट्र निर्माण के कार्य' : 'Our Work Across Communities'}
          </h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {impactPillars.map((item) => (
            <Card3D key={item.title} ornate={false} maxTilt={7} className="group overflow-hidden border border-[#DFC48D]">
              <div className="relative h-48 overflow-hidden bg-[#31050A]">
                <img src={item.img} alt={item.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#31050A]/75 via-transparent to-transparent" />
                <span className="absolute left-3 top-3 rounded-full border border-[#E2BB80]/80 bg-[#3A070E]/85 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D696] backdrop-blur-sm">
                  {item.badge}
                </span>
              </div>
              <div className="p-5">
                <h3 suppressHydrationWarning className="text-base font-extrabold text-[#4A0B13]">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5E3A30]">{item.desc}</p>
              </div>
            </Card3D>
          ))}
        </div>
      </section>

      {/* 6. Digital Trust & Governance Strip + CTA */}
      <section className="overflow-hidden rounded-2xl border-2 border-[#C8A15A] bg-gradient-to-r from-[#3A070E] via-[#4A0B13] to-[#3A070E] p-7 text-white shadow-xl md:p-9">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#FFF4DC]">
              {lang === 'hi' ? 'पारदर्शी एवं सुरक्षित डिजिटल संचालन' : 'Built on Trust, Privacy & Accountability'}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs text-[#F2E3C9]">
              <div className="flex items-start gap-2 rounded-xl border border-[#C8A15A]/30 bg-white/5 p-3">
                <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[#F5D696]" />
                <span>{lang === 'hi' ? 'QR सत्यापित डिजिटल आईडी कार्ड एवं नियुक्ति पत्र' : 'QR-verified Digital ID Cards & Appointment Letters'}</span>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-[#C8A15A]/30 bg-white/5 p-3">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F5D696]" />
                <span>{lang === 'hi' ? '3 पृथक डेटाबेस (संगठन, जन संवाद एवं चुनावी अनुपालन)' : '3 Isolated Databases (Core, Civic & Election Compliance)'}</span>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-[#C8A15A]/30 bg-white/5 p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F5D696]" />
                <span>{lang === 'hi' ? 'अनिवार्य OTP सत्यापन, सहमति एवं DNC सुरक्षा' : 'Mandatory OTP, Consent & DNC protection'}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <Link href="/membership" className="btn-gold">
              {lang === 'hi' ? 'सदस्य बनें' : 'Become a Member'} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/services" className="rounded-xl border border-[#F5D696]/50 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20">
              {lang === 'hi' ? 'सेवा एवं सहायता' : 'Public Seva Portal'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
