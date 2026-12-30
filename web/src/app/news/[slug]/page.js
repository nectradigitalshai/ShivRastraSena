'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, ArrowRight, Calendar, Clock, ChevronRight, Share2, Check,
  Newspaper, Image as ImageIcon, Users, HeartHandshake, Building2,
  Sparkles, Printer, CheckCircle2, Quote, ShieldCheck, Bookmark
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import Card3D from '@/components/Card3D';

/**
 * Parses editorial text blocks written with:
 *   ## Section Heading
 *   - Bullet item
 *   > Pull quote
 *   Regular paragraph
 */
function parseEditorialBlocks(rawBody = '') {
  const lines = String(rawBody || '').split(/\r?\n/);
  const blocks = [];
  let bullets = [];
  const allHighlights = [];

  const flushBullets = () => {
    if (bullets.length > 0) {
      blocks.push({ type: 'list', items: bullets });
      bullets = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushBullets();
      continue;
    }
    if (line.startsWith('## ')) {
      flushBullets();
      blocks.push({ type: 'heading', text: line.slice(3).trim() });
    } else if (line.startsWith('- ') || line.startsWith('• ')) {
      const item = line.slice(2).trim();
      bullets.push(item);
      if (allHighlights.length < 4) allHighlights.push(item);
    } else if (line.startsWith('> ')) {
      flushBullets();
      blocks.push({ type: 'quote', text: line.slice(2).trim() });
    } else {
      flushBullets();
      blocks.push({ type: 'para', text: line });
    }
  }
  flushBullets();
  return { blocks, highlights: allHighlights };
}

const NEWS_CAT_HI = {
  PRESS_RELEASE: 'प्रेस विज्ञप्ति',
  EVENT_REPORT: 'कार्यक्रम रिपोर्ट',
  NEWS: 'समाचार',
  ACTIVITY: 'सामाजिक गतिविधि',
};

export default function NewsDetailPage() {
  const params = useParams();
  const slug = String(params?.slug || '');
  const { lang, cmsPages } = useApp();
  const detailMeta = cmsPages?.PAGE_NEWS_DETAIL;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setError('');
    window.scrollTo({ top: 0, behavior: 'auto' });
    apiFetch(`/news/${encodeURIComponent(slug)}`)
      .then((d) => setData(d))
      .catch((e) => setError(e.message || 'Article not found'))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) return setProgress(0);
      setProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const parsed = useMemo(() => parseEditorialBlocks(data?.article?.body || ''), [data?.article?.body]);

  const shareArticle = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16">
        <div className="card-ornate p-12 text-center text-sm font-semibold text-[#6E4938]">
          {lang === 'hi' ? 'पूरी रिपोर्ट लोड हो रही है...' : 'Loading full report...'}
        </div>
      </div>
    );
  }

  if (error || !data?.article) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <div className="card-ornate space-y-4 p-10 text-center">
          <h1 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
            {lang === 'hi' ? 'समाचार उपलब्ध नहीं मिला' : 'Article Not Found'}
          </h1>
          <p className="text-sm text-[#6E4938]">{error}</p>
          <Link href="/news" className="btn-primary text-xs">
            <ArrowLeft className="h-4 w-4" /> {lang === 'hi' ? 'सभी समाचारों पर लौटें' : 'Back to All News'}
          </Link>
        </div>
      </div>
    );
  }

  const { article, related = [], relatedMedia = [] } = data;
  const dateStr = String(article.published_at || article.created_at || '').slice(0, 10);
  const wordCount = String(article.body || '').trim().split(/\s+/).filter(Boolean).length;
  const readMins = Math.max(2, Math.ceil(wordCount / 140));
  const categoryLabel = lang === 'hi'
    ? (NEWS_CAT_HI[String(article.category || '').toUpperCase()] || String(article.category || 'समाचार').replace('_', ' '))
    : String(article.category || 'NEWS').replace('_', ' ');

  let firstParaRendered = false;

  const explorePages = [
    {
      href: '/events',
      icon: Calendar,
      title: lang === 'hi' ? 'आगामी कार्यक्रम' : 'Upcoming Events',
      desc: lang === 'hi' ? 'बैठकें, RSVP एवं QR उपस्थिति।' : 'Meetings, RSVP & QR attendance.',
    },
    {
      href: '/gallery',
      icon: ImageIcon,
      title: lang === 'hi' ? 'केंद्रीय मीडिया गैलरी' : 'Media Gallery',
      desc: lang === 'hi' ? 'अखिल भारतीय व जिलावार फोटो।' : 'All-India & district photos.',
    },
    {
      href: '/directory',
      icon: Building2,
      title: lang === 'hi' ? 'संगठन निर्देशिका' : 'Org Directory',
      desc: lang === 'hi' ? 'पदाधिकारी व रिक्त पद सूची।' : 'Office bearers & vacancies.',
    },
    {
      href: '/membership',
      icon: Users,
      title: lang === 'hi' ? 'निःशुल्क सदस्यता' : 'Free Membership',
      desc: lang === 'hi' ? 'OTP सत्यापित डिजिटल आईडी कार्ड।' : 'OTP-verified digital ID card.',
    },
  ];

  const tags = lang === 'hi'
    ? ['शिव राष्ट्र सेना', categoryLabel, 'डिजिटल संगठन', 'समाज सेवा']
    : ['Shiv Rashtra Sena', categoryLabel, 'Digital Organization', 'Social Seva'];

  return (
    <>
      {/* Subtle Top Reading Progress Bar */}
      <div className="no-print fixed left-0 right-0 top-0 z-50 h-1 bg-transparent pointer-events-none">
        <div
          className="h-full bg-gradient-to-r from-[#FF8B2E] via-[#F5D696] to-[#EE6600] transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 md:py-10">
        {/* Top Breadcrumb & Actions Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFC48D] bg-[#FFFDF8]/95 px-4 py-2.5 text-xs shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5 text-[#6E4938]">
            <Link href="/" className="font-semibold hover:text-[#EE6600]">{lang === 'hi' ? 'होम' : 'Home'}</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#B0863B]" />
            <Link href="/news" className="font-semibold hover:text-[#EE6600]">{lang === 'hi' ? 'समाचार' : 'News'}</Link>
            <ChevronRight className="h-3.5 w-3.5 text-[#B0863B]" />
            <span className="max-w-[240px] truncate font-bold text-[#4A0B13] sm:max-w-md">
              {lang === 'hi' ? article.title_hi : article.title_en}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8BE8B] bg-[#FFFDF8] px-3 py-1.5 font-bold text-[#4A0B13] transition hover:bg-[#FEF4DC]"
            >
              <Printer className="h-3.5 w-3.5 text-[#C24B00]" />
              {lang === 'hi' ? 'प्रिंट / PDF' : 'Print'}
            </button>
            <button
              type="button"
              onClick={shareArticle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8BE8B] bg-[#FEF4DC] px-3 py-1.5 font-bold text-[#4A0B13] transition hover:bg-[#F5DC9B]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Share2 className="h-3.5 w-3.5 text-[#C24B00]" />}
              {copied ? (lang === 'hi' ? 'लिंक कॉपी हुआ!' : 'Link Copied!') : (lang === 'hi' ? 'शेयर करें' : 'Share')}
            </button>
            <Link href="/news" className="btn-outline !py-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" /> {lang === 'hi' ? 'सभी समाचार' : 'All News'}
            </Link>
          </div>
        </div>

        {/* Full-Width Magazine Hero Feature Banner */}
        <section className="card-ornate overflow-hidden">
          {article.cover_image_url && (
            <div className="relative h-[230px] w-full overflow-hidden bg-[#31050A] sm:h-[340px] md:h-[430px]">
              <img
                src={article.cover_image_url}
                alt={article.title_en}
                className="h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2B0408] via-[#2B0408]/45 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 md:p-10">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-[#F5D696]/70 bg-[#4A0B13]/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#F5D696] backdrop-blur-sm">
                    {categoryLabel}
                  </span>
                  {Boolean(article.is_featured) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FF7E14] to-[#DE5500] px-3 py-1 text-[10px] font-bold text-white shadow">
                      <Sparkles className="h-3 w-3" /> {lang === 'hi' ? 'प्रमुख रिपोर्ट' : 'Featured Report'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/40 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                    <Calendar className="h-3 w-3 text-[#F5D696]" /> {dateStr}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/40 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                    <Clock className="h-3 w-3 text-[#F5D696]" /> {readMins} {lang === 'hi' ? 'मिनट पठन' : 'min read'}
                  </span>
                </div>

                <h1 suppressHydrationWarning className="max-w-4xl text-2xl font-extrabold leading-tight text-[#FFF8EA] drop-shadow md:text-4xl lg:text-[42px]">
                  {lang === 'hi' ? article.title_hi : article.title_en}
                </h1>
              </div>
            </div>
          )}

          {/* Author Byline Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2BB80]/60 bg-gradient-to-r from-[#FFFDF8] via-[#FEF7E6] to-[#FFFDF8] px-6 py-4 md:px-10">
            <div className="flex items-center gap-3">
              <img src="/logo.webp" alt="Shiv Rashtra Sena" className="h-11 w-11 rounded-full border border-[#C8A15A] bg-[#31050A] object-contain p-1 shadow-sm" />
              <div>
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#4A0B13]">
                  {lang === 'hi' ? 'शिव राष्ट्र सेना — राष्ट्रीय मीडिया प्रकोष्ठ' : 'Shiv Rashtra Sena — National Media Cell'}
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="text-[11px] font-medium text-[#7E4D37]">
                  {lang === 'hi' ? 'आधिकारिक एवं सत्यापित प्रकाशन' : 'Verified Official Publication'} • {dateStr}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#6E4938]">
              <Bookmark className="h-3.5 w-3.5 text-[#C24B00]" />
              {lang === 'hi' ? 'संदर्भ ID:' : 'Ref ID:'}{' '}
              <span className="font-mono font-bold text-[#4A0B13]">SRS-NEWS-{String(article.id).padStart(4, '0')}</span>
            </div>
          </div>
        </section>

        {/* Main Editorial Content + Sticky Right Rail */}
        <div className="grid gap-8 lg:grid-cols-12">
          <article className="space-y-6 lg:col-span-8">
            <div className="card space-y-6 border border-[#DFC48D] p-4 sm:p-6 md:p-10">
              {/* Executive Summary Lead */}
              {article.summary && (
                <div className="rounded-xl border border-[#E2BB80] border-l-4 border-l-[#EE6600] bg-gradient-to-r from-[#FFF6E0] to-[#FFFDF8] p-5">
                  <div className="mb-1 text-[10px] font-extrabold uppercase tracking-widest text-[#C24B00]">
                    {lang === 'hi' ? 'सारांश एवं मुख्य बात' : 'EXECUTIVE SUMMARY'}
                  </div>
                  <p className="text-base font-semibold leading-relaxed text-[#3B070E]">
                    {article.summary}
                  </p>
                </div>
              )}

              {/* Key Highlights Panel (auto-extracted from article bullets) */}
              {parsed.highlights.length > 0 && (
                <div className="rounded-2xl border border-[#DFC48D] bg-[#FFF9EB] p-5">
                  <h2 suppressHydrationWarning className="mb-3 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#4A0B13]">
                    <Sparkles className="h-4 w-4 text-[#EE6600]" />
                    {lang === 'hi' ? 'मुख्य बिंदु' : 'Key Highlights at a Glance'}
                  </h2>
                  <ul className="grid gap-2.5 sm:grid-cols-2">
                    {parsed.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2 rounded-lg border border-[#E2BB80]/60 bg-white/80 p-3 text-xs leading-relaxed text-[#4A2622]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#EE6600]" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Rich Editorial Body Blocks */}
              <div className="space-y-5 text-[15px] leading-8 text-[#3F231E] md:text-base">
                {parsed.blocks.map((blk, idx) => {
                  if (blk.type === 'heading') {
                    return (
                      <h2
                        key={idx}
                        suppressHydrationWarning
                        className="mt-6 flex items-center gap-3 border-b border-[#E2BB80]/60 pb-2 text-xl font-extrabold text-[#4A0B13]"
                      >
                        <span className="inline-block h-6 w-1.5 rounded-full bg-gradient-to-b from-[#FF8B2E] to-[#DE5500]" />
                        {blk.text}
                      </h2>
                    );
                  }
                  if (blk.type === 'quote') {
                    return (
                      <blockquote
                        key={idx}
                        className="relative my-6 overflow-hidden rounded-2xl border border-[#C8A15A] bg-gradient-to-br from-[#4A0B13] via-[#5E111B] to-[#31050A] p-6 text-[#FFF4DC] shadow-lg md:p-7"
                      >
                        <Quote className="mb-2 h-7 w-7 text-[#F5D696]/70" />
                        <p className="text-base font-semibold italic leading-relaxed md:text-lg">
                          {blk.text}
                        </p>
                      </blockquote>
                    );
                  }
                  if (blk.type === 'list') {
                    return (
                      <ul key={idx} className="space-y-2.5 pl-1">
                        {blk.items.map((item, li) => (
                          <li key={li} className="flex items-start gap-3 text-[#3F231E]">
                            <span className="mt-2.5 h-2 w-2 shrink-0 rounded-full bg-[#EE6600]" />
                            <span className="leading-7">{item}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  }
                  const isFirst = !firstParaRendered;
                  firstParaRendered = true;
                  return (
                    <p
                      key={idx}
                      className={
                        isFirst
                          ? 'text-base font-medium leading-8 text-[#351B16] md:text-[17px]'
                          : 'leading-8 text-[#3F231E]'
                      }
                    >
                      {blk.text}
                    </p>
                  );
                })}
              </div>

              {/* Topic Tags */}
              <div className="flex flex-wrap items-center gap-2 border-t border-[#E2BB80]/55 pt-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7E4D37]">
                  {lang === 'hi' ? 'टैग:' : 'Topics:'}
                </span>
                {tags.map((tag) => (
                  <span key={tag} className="rounded-full border border-[#DFC48D] bg-[#FEF4DC] px-3 py-1 text-[11px] font-semibold text-[#4A0B13]">
                    #{tag}
                  </span>
                ))}
              </div>

              {/* Bottom Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFC48D] bg-[#FFF8E6] p-4">
                <div className="text-xs text-[#5E3A30]">
                  <strong className="text-[#4A0B13]">{lang === 'hi' ? 'शिव राष्ट्र सेना' : 'Shiv Rashtra Sena'}</strong> • {lang === 'hi' ? 'क्या आप भी इस अभियान का हिस्सा बनना चाहते हैं?' : 'Want to contribute to this mission?'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/membership" className="btn-primary !py-2 text-xs">
                    <Users className="h-3.5 w-3.5" /> {lang === 'hi' ? 'निःशुल्क जुड़ें' : 'Join Free'}
                  </Link>
                  <Link href="/services" className="btn-outline !py-2 text-xs">
                    <HeartHandshake className="h-3.5 w-3.5 text-[#C24B00]" /> {lang === 'hi' ? 'सहायता अनुरोध' : 'Help & Seva'}
                  </Link>
                </div>
              </div>
            </div>
          </article>

          {/* Right Sticky Context Sidebar */}
          <aside className="space-y-5 lg:col-span-4">
            <div className="space-y-5 lg:sticky lg:top-28">
              {/* Report Overview */}
              <div className="card space-y-3 border border-[#DFC48D] p-5">
                <h2 suppressHydrationWarning className="flex items-center gap-2 border-b border-[#E2BB80]/50 pb-2.5 text-sm font-extrabold text-[#4A0B13]">
                  <Newspaper className="h-4 w-4 text-[#C24B00]" />
                  {lang === 'hi' ? 'रिपोर्ट विवरण' : 'Report Overview'}
                </h2>
                <dl className="space-y-2.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#7E4D37]">{lang === 'hi' ? 'श्रेणी' : 'Category'}</dt>
                    <dd className="rounded bg-[#FEF4DC] px-2 py-0.5 font-bold text-[#4A0B13]">{categoryLabel}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#7E4D37]">{lang === 'hi' ? 'प्रकाशन तिथि' : 'Published'}</dt>
                    <dd className="font-bold text-[#4A0B13]">{dateStr}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#7E4D37]">{lang === 'hi' ? 'पठन समय' : 'Read Time'}</dt>
                    <dd className="font-bold text-[#4A0B13]">{readMins} {lang === 'hi' ? 'मिनट' : 'min'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#7E4D37]">{lang === 'hi' ? 'प्रकाशक' : 'Publisher'}</dt>
                    <dd className="font-bold text-[#4A0B13]">{lang === 'hi' ? 'राष्ट्रीय मीडिया प्रकोष्ठ' : 'National Media Cell'}</dd>
                  </div>
                </dl>
              </div>

              {/* Media Gallery Highlights */}
              {relatedMedia.length > 0 && (
                <div className="card space-y-3 border border-[#DFC48D] p-5">
                  <div className="flex items-center justify-between border-b border-[#E2BB80]/50 pb-2.5">
                    <h2 suppressHydrationWarning className="flex items-center gap-2 text-sm font-extrabold text-[#4A0B13]">
                      <ImageIcon className="h-4 w-4 text-[#C24B00]" />
                      {lang === 'hi' ? 'संबंधित गैलरी' : 'Media Highlights'}
                    </h2>
                    <Link href="/gallery" className="text-[11px] font-bold text-[#C24B00] hover:underline">
                      {lang === 'hi' ? 'सभी देखें' : 'View All'}
                    </Link>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {relatedMedia.map((m) => (
                      <Link key={m.id} href="/gallery" className="group overflow-hidden rounded-lg border border-[#DFC48D]">
                        <img src={m.file_url} alt={m.title} className="h-20 w-full object-cover transition duration-300 group-hover:scale-105" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Royal CTA Card (CMS Editable via PAGE_NEWS_DETAIL) */}
              <div className="overflow-hidden rounded-2xl border border-[#C8A15A] bg-gradient-to-br from-[#4A0B13] via-[#5E111B] to-[#31050A] p-6 text-[#FFF4DC] shadow-lg">
                <span className="inline-block rounded-full bg-[#EE6600] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  {lang === 'hi' ? 'एक संगठन – एक डिजिटल प्लेटफॉर्म' : 'Get Involved'}
                </span>
                <h3 suppressHydrationWarning className="mt-3 text-lg font-extrabold leading-snug">
                  {lang === 'hi'
                    ? (detailMeta?.title_hi || 'शिव राष्ट्र सेना के डिजिटल परिवार से जुड़ें')
                    : (detailMeta?.title_en || 'Join Shiv Rashtra Sena Today')}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#F5D696]/90">
                  {lang === 'hi'
                    ? (detailMeta?.content_hi || 'मोबाइल OTP सत्यापन के साथ निःशुल्क अस्थायी सदस्यता लें और QR डिजिटल आईडी कार्ड प्राप्त करें।')
                    : (detailMeta?.content_en || 'Apply free with Mobile OTP verification and receive your instant QR Digital ID Card.')}
                </p>
                <Link href="/membership" className="btn-gold mt-4 w-full !py-2 text-xs">
                  {lang === 'hi' ? 'निःशुल्क सदस्य बनें' : 'Apply for Free Membership'} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </aside>
        </div>

        {/* SECTION: Related News & Reports */}
        {related.length > 0 && (
          <section className="space-y-5 border-t border-[#C8A15A]/50 pt-8">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <span className="badge mb-1.5 border border-[#E2BB80] bg-[#FFEDD5] text-[#9A3412]">
                  {lang === 'hi' ? 'आगे पढ़ें' : 'KEEP READING'}
                </span>
                <h2 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
                  {lang === 'hi' ? 'संबंधित समाचार एवं प्रेस रिपोर्ट' : 'Related News & Reports'}
                </h2>
              </div>
              <Link href="/news" className="inline-flex items-center gap-1 text-xs font-bold text-[#C24B00] hover:underline">
                {lang === 'hi' ? 'सभी समाचार देखें' : 'View All News'} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <Card3D
                  key={item.id}
                  href={`/news/${encodeURIComponent(item.slug || item.id)}`}
                  ornate={false}
                  maxTilt={6}
                  className="group h-full overflow-hidden border border-[#DFC48D]"
                >
                  <div className="flex h-full flex-col">
                    <div className="relative h-44 w-full shrink-0 overflow-hidden bg-[#31050A]">
                      {item.cover_image_url && (
                        <img
                          src={item.cover_image_url}
                          alt={item.title_en}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#31050A]/75 via-transparent to-transparent" />
                      <span className="absolute left-3 top-3 rounded-full border border-[#E2BB80]/70 bg-[#3A070E]/85 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#F5D696]">
                        {lang === 'hi'
                          ? (NEWS_CAT_HI[String(item.category || '').toUpperCase()] || String(item.category || 'समाचार').replace('_', ' '))
                          : String(item.category || 'NEWS').replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <div className="text-[11px] font-semibold text-[#8A5D19]">
                        {String(item.published_at || '').slice(0, 10)}
                      </div>
                      <h3 suppressHydrationWarning className="mt-1 text-base font-extrabold leading-snug text-[#4A0B13] group-hover:text-[#C24B00]">
                        {lang === 'hi' ? item.title_hi : item.title_en}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-[#5E3A30]">
                        {item.summary || item.body}
                      </p>
                      <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#C24B00]">
                        {lang === 'hi' ? 'पूरी खबर पढ़ें' : 'Read Article'}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    </div>
                  </div>
                </Card3D>
              ))}
            </div>
          </section>
        )}

        {/* SECTION: Explore More Relevant Pages */}
        <section className="space-y-4 border-t border-[#C8A15A]/50 pt-8">
          <h2 suppressHydrationWarning className="text-xl font-extrabold text-[#4A0B13]">
            {lang === 'hi' ? 'अन्य महत्वपूर्ण पेज देखें' : 'Explore More Relevant Pages'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {explorePages.map((p) => (
              <Card3D key={p.href} href={p.href} maxTilt={8} className="group p-5">
                <div className="depth-icon mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF8B2E] to-[#C94800] text-white shadow">
                  <p.icon className="h-5 w-5" />
                </div>
                <div className="depth-stat text-sm font-extrabold text-[#4A0B13] group-hover:text-[#C24B00]">
                  {p.title}
                </div>
                <p className="depth-text mt-1 text-xs text-[#6E4938]">{p.desc}</p>
              </Card3D>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
