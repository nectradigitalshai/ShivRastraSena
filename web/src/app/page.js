'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users, MapPin, Calendar, Image as ImageIcon, ShieldCheck, ArrowRight,
  PhoneCall, MessageSquare, CheckCircle2, HeartHandshake, Award, Newspaper, ArrowUpRight
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import Card3D from '@/components/Card3D';
import HanumanGuardian from '@/components/HanumanGuardian';

const EVENT_TYPE_HI = {
  MEETING: 'बैठक',
  SOCIAL_SERVICE: 'समाज सेवा',
  CONFERENCE: 'सम्मेलन',
  RALLY: 'रैली',
  TRAINING: 'प्रशिक्षण',
};

const NEWS_CAT_HI = {
  PRESS_RELEASE: 'प्रेस विज्ञप्ति',
  EVENT_REPORT: 'कार्यक्रम रिपोर्ट',
  NEWS: 'समाचार',
  ACTIVITY: 'सामाजिक गतिविधि',
};

export default function HomePage() {
  const { lang, t, siteSettings } = useApp();
  const isHi = lang === 'hi';
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [news, setNews] = useState([]);
  const [media, setMedia] = useState([]);
  const [presidentMsg, setPresidentMsg] = useState(null);

  useEffect(() => {
    apiFetch('/analytics/dashboard').then(setStats).catch(() => {});
    apiFetch('/events?public_only=true').then((d) => setEvents((d.events || []).slice(0, 3))).catch(() => {});
    apiFetch('/news').then((d) => setNews((d.articles || []).slice(0, 3))).catch(() => {});
    apiFetch('/media').then((d) => setMedia((d.assets || []).slice(0, 4))).catch(() => {});
    apiFetch('/cms/HOME_PRESIDENT_MSG').then((d) => setPresidentMsg(d.page)).catch(() => {});
  }, []);

  const kpis = [
    {
      href: '/membership',
      label: lang === 'hi' ? 'स्थायी सदस्य' : 'Final Members',
      sub: lang === 'hi' ? 'मुख्यालय स्वीकृत QR आईडी' : 'Head Office Verified IDs',
      tag: lang === 'hi' ? 'सत्यापित' : 'Verified',
      tagCls: 'border-emerald-300/70 bg-emerald-50 text-emerald-800',
      val: stats?.membership?.totalFinalMembers ?? '—',
      icon: Users,
      accentBar: 'from-[#FF8A2B] to-[#DE5500]',
      iconBg: 'bg-gradient-to-br from-[#FF8B2E] via-[#F26705] to-[#C94800] text-white shadow-[0_10px_20px_-6px_rgba(222,85,0,0.55)] ring-1 ring-amber-200/70',
    },
    {
      href: '/membership',
      label: lang === 'hi' ? 'अस्थायी आवेदन' : 'Temp Members',
      sub: lang === 'hi' ? 'OTP सत्यापित पंजीकरण' : 'OTP-Verified Applications',
      tag: lang === 'hi' ? 'समीक्षाधीन' : 'Pending',
      tagCls: 'border-amber-300/80 bg-amber-50 text-amber-800',
      val: stats?.membership?.totalTemporaryMembers ?? '—',
      icon: CheckCircle2,
      accentBar: 'from-[#7E1E2A] to-[#4A0B13]',
      iconBg: 'bg-gradient-to-br from-[#8E2231] via-[#64131E] to-[#3A070E] text-[#FFF4DC] shadow-[0_10px_20px_-6px_rgba(74,11,19,0.58)] ring-1 ring-[#E2BB80]/60',
    },
    {
      href: '/directory',
      label: lang === 'hi' ? 'सक्रिय पदाधिकारी' : 'Office Bearers',
      sub: lang === 'hi' ? '7-स्तरीय नियुक्त नेतृत्व' : '7-Tier Appointed Leaders',
      tag: lang === 'hi' ? 'सक्रिय' : 'Active',
      tagCls: 'border-[#DFC48D] bg-[#FEF4DC] text-[#4A0B13]',
      val: stats?.organization?.totalOfficeBearers ?? '—',
      icon: Award,
      accentBar: 'from-[#FF8A2B] to-[#DE5500]',
      iconBg: 'bg-gradient-to-br from-[#FF8B2E] via-[#F26705] to-[#C94800] text-white shadow-[0_10px_20px_-6px_rgba(222,85,0,0.55)] ring-1 ring-amber-200/70',
    },
    {
      href: '/directory',
      label: lang === 'hi' ? 'रिक्त पद' : 'Vacant Positions',
      sub: lang === 'hi' ? 'ऑनलाइन आवेदन हेतु उपलब्ध' : 'Open for Online Apply',
      tag: lang === 'hi' ? 'उपलब्ध' : 'Open Seats',
      tagCls: 'border-rose-300/70 bg-rose-50 text-rose-800',
      val: stats?.organization?.vacantPositions ?? '—',
      icon: Calendar,
      accentBar: 'from-[#7E1E2A] to-[#4A0B13]',
      iconBg: 'bg-gradient-to-br from-[#8E2231] via-[#64131E] to-[#3A070E] text-[#FFF4DC] shadow-[0_10px_20px_-6px_rgba(74,11,19,0.58)] ring-1 ring-[#E2BB80]/60',
    },
  ];

  const pillars = [
    {
      href: '/membership',
      icon: Users,
      tag: isHi ? 'चरण 1' : 'Phase 1',
      title: isHi ? 'डिजिटल सदस्यता प्रणाली' : 'Digital Membership',
      desc: isHi
        ? 'निःशुल्क OTP अस्थायी आईडी से राष्ट्रीय मुख्यालय स्वीकृत स्थायी QR आईडी व प्रमाण पत्र।'
        : 'Free OTP Temp ID promoted to Head Office approved Final QR ID & Certificate.',
    },
    {
      href: '/admin',
      icon: PhoneCall,
      tag: isHi ? 'AI सक्षम' : 'AI Powered',
      title: isHi ? 'AI वॉइस कॉलिंग' : 'AI Voice Calling',
      desc: isHi
        ? 'TRAI/DLT व DNC सहमति अनुपालन के साथ स्वचालित हिन्दी कार्यक्रम आमंत्रण।'
        : 'Consent & DNC compliant automated Hindi invitations with call status logs.',
    },
    {
      href: '/admin',
      icon: MessageSquare,
      tag: isHi ? 'स्वचालित' : 'Automated',
      title: isHi ? 'WhatsApp ऑटोमेशन' : 'WhatsApp Automation',
      desc: isHi
        ? 'इंटरैक्टिव RSVP बटन द्वारा उपस्थिति पुष्टि एवं रीयल-टाइम डिलीवरी रिपोर्ट।'
        : 'Interactive RSVP buttons synced live to events with opt-out & delivery tracking.',
    },
    {
      href: '/services',
      icon: HeartHandshake,
      tag: isHi ? 'जन सेवा' : 'Public Seva',
      title: isHi ? 'सामाजिक सेवा एवं सहायता' : 'Social Service Portal',
      desc: isHi
        ? 'रक्तदान, चिकित्सा, शिक्षा, आपदा राहत एवं जन शिकायतों का पारदर्शी ट्रैकिंग।'
        : 'Blood donation, medical, education, relief & grievance tracking with ref numbers.',
    },
  ];

  return (
    <div>
      {/* Hero Section with Animated Lord Hanuman Ji Guardians on Left & Right (Homepage ONLY) */}
      <section className="relative overflow-hidden">
        <HanumanGuardian side="left" />
        <HanumanGuardian side="right" />

        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-8 px-4 pt-4 pb-10 sm:gap-10 sm:pt-5 sm:pb-12 lg:grid-cols-12 lg:px-28 lg:pt-7 lg:pb-14 xl:px-36">
          <div className="min-w-0 lg:col-span-6">
            <span className="mb-5 inline-flex max-w-full flex-wrap items-center gap-2 rounded-full border border-[#C8A15A] bg-gradient-to-r from-[#FFF6E0] via-[#FCECC6] to-[#F5DC9B] px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-[#4A0B13] shadow-sm sm:px-4 sm:text-xs">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#8A5D19]" />
              <span>{isHi ? t.tagline : (siteSettings.hero_badge || t.tagline)}</span>
            </span>

            <h1 suppressHydrationWarning className="font-extrabold leading-tight">
              <span
                className={`srs-title-gradient block tracking-tight ${
                  lang === 'en'
                    ? 'sm:whitespace-nowrap text-[28px] leading-tight sm:text-5xl lg:text-[34px] xl:text-[43px]'
                    : 'break-words text-[26px] leading-[1.3] sm:text-4xl lg:text-[32px] xl:text-[38px]'
                }`}
              >
                {lang === 'hi' ? (siteSettings.hero_title_hi || 'शिव राष्ट्र सेना') : (siteSettings.hero_title_en || 'Shiv Rashtra Sena')}
              </span>
              <span className="mt-3 block break-words text-xl font-bold leading-snug text-[#C24B00] sm:text-2xl md:text-3xl">
                {lang === 'hi'
                  ? (siteSettings.hero_subtitle_hi || 'संपूर्ण AI-सक्षम डिजिटल संगठन प्रबंधन प्रणाली')
                  : (siteSettings.hero_subtitle_en || 'Complete AI-Powered Digital Organization Platform')}
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-sm font-medium leading-relaxed text-[#4A2622] md:text-base">
              {lang === 'hi'
                ? (siteSettings.hero_desc_hi || 'राष्ट्रीय मुख्यालय से लेकर प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक सदस्यता, डिजिटल आईडी कार्ड, नियुक्तियाँ, रिक्त पद, AI Voice Calling, WhatsApp Automation, RSVP, QR उपस्थिति एवं केंद्रीय मीडिया गैलरी — सब कुछ एक ही सुरक्षित प्लेटफॉर्म पर।')
                : (siteSettings.hero_desc_en || 'Connecting National HQ down to State, District, Assembly, Mandal, Ward & Gram Panchayat with Digital Membership, QR ID Cards, Appointments, Vacancies, AI Voice Calling, WhatsApp Automation, RSVP, QR Attendance, and Central Media Gallery.')}
            </p>

            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link href="/membership" className="btn-primary max-w-full px-6 py-3 text-center text-sm leading-snug">
                <span>{lang === 'hi' ? (siteSettings.hero_cta_primary_hi || 'निःशुल्क सदस्यता के लिए आवेदन करें') : (siteSettings.hero_cta_primary_en || 'Apply for Free Membership')}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
              <Link href="/directory" className="btn-outline max-w-full px-5 py-3 text-center text-sm leading-snug">
                <MapPin className="h-4 w-4 shrink-0 text-[#C24B00]" />
                <span>{lang === 'hi' ? (siteSettings.hero_cta_secondary_hi || 'अपना संगठन देखें') : (siteSettings.hero_cta_secondary_en || 'Explore Organization')}</span>
              </Link>
            </div>
          </div>

          {/* 2x2 Interactive 3D Frosted-Glass Executive KPI Boxes (tiger emblem shines through!) */}
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:col-span-6">
            {kpis.map((k) => (
              <Card3D key={k.label} href={k.href} glass maxTilt={11} className="group overflow-hidden p-5">
                {/* Top refined rounded crown accent bar */}
                <div className={`mx-3 h-1 rounded-b-full bg-gradient-to-r ${k.accentBar} -mt-5 mb-4`} />

                <div className="flex items-start justify-between gap-2">
                  <div className={`depth-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${k.iconBg}`}>
                    <k.icon className="h-6 w-6" />
                  </div>
                  <span className={`depth-text max-w-[65%] rounded-full border px-2 py-0.5 text-center text-[9.5px] font-bold leading-tight tracking-wide uppercase backdrop-blur-sm sm:px-2.5 sm:text-[10px] ${k.tagCls}`}>
                    {k.tag}
                  </span>
                </div>

                <div className="depth-stat mt-4 flex items-baseline justify-between">
                  <div className="text-4xl font-extrabold tabular-nums tracking-tight text-[#3B070E] drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]">
                    {k.val}
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[#8A5D19] opacity-70 transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#EE6600] group-hover:opacity-100" />
                </div>

                <div className="depth-text mt-1 border-t border-[#C8A15A]/55 pt-2.5">
                  <div className="text-sm font-extrabold text-[#3B070E] drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)]">{k.label}</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#5E3A2A] drop-shadow-[0_1px_2px_rgba(255,255,255,0.75)]">{k.sub}</div>
                </div>
              </Card3D>
            ))}
          </div>
        </div>
      </section>

      {/* President's Message & 3D Core Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Card3D maxTilt={6} className="h-full p-7">
              <div className="depth-text">
                <span className="badge mb-3 border border-[#E2BB80] bg-[#FFEDD5] text-[#9A3412]">
                  {lang === 'hi' ? 'राष्ट्रीय अध्यक्ष का संदेश' : 'Message from National President'}
                </span>
                <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
                  {lang === 'hi' ? presidentMsg?.title_hi || 'राष्ट्रीय अध्यक्ष का संदेश' : presidentMsg?.title_en || 'Leadership Vision'}
                </h2>
                <p className="mt-3 text-sm leading-7 text-[#4F322B]">
                  {lang === 'hi' ? presidentMsg?.content_hi : presidentMsg?.content_en}
                </p>
              </div>
              <div className="depth-stat mt-6 flex items-center gap-3.5 border-t border-[#E2BB80]/55 pt-4">
                <div className="notranslate flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#D4AF6A] bg-gradient-to-br from-[#7E1E2A] to-[#3A070E] text-sm font-extrabold text-[#F5D696] shadow-md" translate="no">
                  DJ
                </div>
                <div>
                  <div className="text-sm font-extrabold text-[#4A0B13]">
                    {isHi ? 'धर्मेंद्र जायसवाल' : 'Dharmendra Jaiswal'}
                  </div>
                  <div className="text-xs font-medium text-[#7E4D37]">
                    {isHi ? 'राष्ट्रीय अध्यक्ष • शिव राष्ट्र सेना' : 'National President • Shiv Rashtra Sena'}
                  </div>
                </div>
              </div>
            </Card3D>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            {pillars.map((p) => (
              <Card3D key={p.title} href={p.href} maxTilt={10} className="group h-full p-5">
                <div className="flex items-start justify-between">
                  <div className="depth-icon flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2BB80]/80 bg-gradient-to-br from-[#FFF4DC] to-[#F7E0B0] text-[#C24B00] shadow-sm">
                    <p.icon className="h-5 w-5" />
                  </div>
                  <span className="depth-text rounded-full border border-[#DFC48D] bg-[#FFF8E6] px-2 py-0.5 text-[10px] font-bold text-[#7E4D37]">
                    {p.tag}
                  </span>
                </div>
                <h3 suppressHydrationWarning className="depth-stat mt-3.5 text-sm font-extrabold text-[#4A0B13]">{p.title}</h3>
                <p className="depth-text mt-1.5 text-xs leading-relaxed text-[#5E3A30]">{p.desc}</p>
                <div className="depth-text mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-[#C24B00] transition group-hover:translate-x-0.5">
                  {isHi ? 'विवरण देखें' : 'Explore'} <ArrowRight className="h-3 w-3" />
                </div>
              </Card3D>
            ))}
          </div>
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="py-12">
        <div className="mx-auto max-w-7xl px-4">
          <div className="mb-6 flex items-center justify-between">
            <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
              {lang === 'hi' ? 'आगामी कार्यक्रम एवं बैठकें' : 'Upcoming Events & Meetings'}
            </h2>
            <Link href="/events" className="text-sm font-bold text-[#C24B00] hover:underline">
              {lang === 'hi' ? 'सभी देखें →' : 'View All →'}
            </Link>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {events.map((ev) => (
              <Card3D key={ev.id} href="/events" ornate={false} maxTilt={7} className="group overflow-hidden border border-[#DFC48D]">
                <div className="relative h-48 w-full overflow-hidden bg-[#31050A]">
                  {ev.poster_url && (
                    <img
                      src={ev.poster_url}
                      alt={ev.title_en}
                      className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#31050A]/80 via-[#31050A]/15 to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full border border-[#E2BB80]/80 bg-[#3A070E]/85 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D696] backdrop-blur-sm">
                    {isHi ? (EVENT_TYPE_HI[ev.event_type] || ev.event_type.replace('_', ' ')) : ev.event_type.replace('_', ' ')}
                  </span>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-semibold text-white">
                    <span className="rounded-full bg-gradient-to-r from-[#FF7E14] to-[#DE5500] px-2.5 py-0.5 shadow">
                      {ev.event_date}
                    </span>
                    <span className="rounded-full border border-white/30 bg-black/35 px-2.5 py-0.5 backdrop-blur-sm">
                      {isHi ? (ev.district_hi || ev.state_hi) : (ev.district_en || ev.state_en || ev.district_hi || ev.state_hi)}
                    </span>
                  </div>
                </div>
                <div className="p-5">
                  <h3 suppressHydrationWarning className="text-base font-extrabold leading-snug text-[#4A0B13]">{isHi ? ev.title_hi : ev.title_en}</h3>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-[#6E4938]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C24B00]" />
                    <span className="truncate">{ev.venue_name}</span>
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-[#E2BB80]/45 pt-3 text-xs text-[#6E4938]">
                    <span>{isHi ? 'आमंत्रित:' : 'Invited:'} <strong className="text-[#4A0B13]">{ev.total_invited}</strong> • {isHi ? 'पुष्टि:' : 'RSVP:'} <strong className="text-[#C24B00]">{ev.rsvp_attending}</strong></span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#C24B00] transition group-hover:translate-x-0.5">
                      {isHi ? 'विवरण' : 'Details'} <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Card3D>
            ))}
          </div>
        </div>
      </section>

      {/* Latest News & Central Media Gallery Preview */}
      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-12 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
              <Newspaper className="h-5 w-5 text-[#C24B00]" /> {lang === 'hi' ? 'नवीनतम समाचार एवं प्रेस विज्ञप्ति' : 'Latest News & Press'}
            </h2>
            <Link href="/news" className="text-xs font-bold text-[#C24B00] hover:underline">{isHi ? 'सभी देखें' : 'View All'}</Link>
          </div>
          <div className="space-y-4">
            {news.map((a) => (
              <Card3D key={a.id} href={`/news/${encodeURIComponent(a.slug || a.id)}`} ornate={false} maxTilt={5} className="group p-4">
                <span className="badge mb-2 border border-[#E2BB80] bg-[#FEF4DC] text-[#4A0B13]">
                  {isHi ? (NEWS_CAT_HI[a.category] || a.category.replace('_', ' ')) : a.category.replace('_', ' ')}
                </span>
                <h3 suppressHydrationWarning className="text-sm font-bold text-[#4A0B13] transition group-hover:text-[#C24B00]">{isHi ? a.title_hi : a.title_en}</h3>
                <p className="mt-1 text-xs text-[#5E3A30]">{a.summary}</p>
              </Card3D>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
              <ImageIcon className="h-5 w-5 text-[#C24B00]" /> {isHi ? 'केंद्रीय मीडिया गैलरी' : 'Central Media Gallery'}
            </h2>
            <Link href="/gallery" className="text-xs font-bold text-[#C24B00] hover:underline">{isHi ? 'सभी देखें' : 'View All'}</Link>
          </div>
          <div className="grid grid-cols-1 gap-3.5 min-[380px]:grid-cols-2">
            {media.map((m) => (
              <Card3D key={m.id} href="/gallery" ornate={false} maxTilt={8} className="group overflow-hidden border border-[#DFC48D]">
                <div className="relative h-36 w-full overflow-hidden bg-[#31050A]">
                  <img src={m.file_url} alt={m.title} className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#31050A]/65 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2 rounded-full border border-white/30 bg-black/40 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                    {isHi ? m.district_hi : (m.district_en || m.district_hi)}
                  </span>
                </div>
                <div className="p-2.5">
                  <div className="truncate text-xs font-bold text-[#4A0B13]">{m.title}</div>
                  <div className="text-[10px] text-[#7E4D37]">{isHi ? 'स्वतः जुड़ी गैलरी' : 'Auto-Linked Gallery'}</div>
                </div>
              </Card3D>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
