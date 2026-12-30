'use client';
import { useEffect, useMemo, useState } from 'react';
import { Newspaper, Calendar, ArrowRight, Sparkles } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import Card3D from '@/components/Card3D';

const CATEGORIES = [
  { key: 'ALL', en: 'All Updates', hi: 'सभी समाचार' },
  { key: 'PRESS_RELEASE', en: 'Press Releases', hi: 'प्रेस विज्ञप्ति' },
  { key: 'EVENT_REPORT', en: 'Event Reports', hi: 'कार्यक्रम रिपोर्ट' },
  { key: 'NEWS', en: 'News', hi: 'समाचार' },
  { key: 'ACTIVITY', en: 'Social Activity', hi: 'सामाजिक गतिविधियाँ' },
];

export default function NewsPage() {
  const { lang, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_NEWS;
  const [articles, setArticles] = useState([]);
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/news')
      .then((d) => setArticles(d.articles || []))
      .catch(() => setArticles([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (category === 'ALL') return articles;
    return articles.filter((a) => String(a.category || '').toUpperCase() === category);
  }, [articles, category]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      {/* Royal Header Banner */}
      <section className="card-ornate p-6 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C8A15A] bg-gradient-to-r from-[#FFF6E0] to-[#F5DC9B] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#4A0B13]">
              <Newspaper className="h-3.5 w-3.5 text-[#8A5D19]" />
              {lang === 'hi' ? 'आधिकारिक समाचार कक्ष' : 'OFFICIAL NEWSROOM & PRESS DESK'}
            </span>
            <h1 suppressHydrationWarning className="text-3xl font-extrabold leading-tight md:text-4xl">
              <span className="srs-title-gradient">
                {lang === 'hi'
                  ? (pageMeta?.title_hi || 'समाचार, प्रेस विज्ञप्ति एवं कार्यक्रम रिपोर्ट')
                  : (pageMeta?.title_en || 'News, Press Releases & Reports')}
              </span>
            </h1>
            <p className="mt-2 max-w-3xl text-sm text-[#5E3A30]">
              {lang === 'hi'
                ? (pageMeta?.content_hi || 'संगठन के नवीनतम समाचार, आधिकारिक प्रेस विज्ञप्तियाँ, कार्यक्रम रिपोर्ट एवं सामाजिक गतिविधियाँ।')
                : (pageMeta?.content_en || 'Latest organizational updates, official press releases, event summaries, and grassroots social activity reports.')}
            </p>
          </div>
          <div className="rounded-xl border border-[#DFC48D] bg-[#FFFDF8] px-4 py-2.5 text-center shadow-sm">
            <div className="text-2xl font-extrabold tabular-nums text-[#4A0B13]">{articles.length}</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A5D19]">
              {lang === 'hi' ? 'प्रकाशित रिपोर्ट' : 'Published Stories'}
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E2BB80]/45 pt-4">
          {CATEGORIES.map((c) => {
            const active = category === c.key;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setCategory(c.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-gradient-to-r from-[#4A0B13] to-[#6B1520] text-[#FFF4DC] shadow'
                    : 'border border-[#DFC48D] bg-[#FFFDF8] text-[#4A0B13] hover:border-[#EE6600] hover:bg-[#FFF6E0]'
                }`}
              >
                {lang === 'hi' ? c.hi : c.en}
              </button>
            );
          })}
        </div>
      </section>

      {/* Clickable News Cards Grid */}
      {loading ? (
        <div className="card p-10 text-center text-sm text-[#7E4D37]">
          {lang === 'hi' ? 'समाचार लोड हो रहे हैं...' : 'Loading latest news...'}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          {filtered.map((a) => {
            const href = `/news/${encodeURIComponent(a.slug || a.id)}`;
            const dateStr = String(a.published_at || a.created_at || '').slice(0, 10);
            return (
              <Card3D
                key={a.id}
                href={href}
                ornate={false}
                maxTilt={5}
                className="group h-full overflow-hidden border border-[#DFC48D]"
              >
                <div className="flex h-full flex-col">
                  <div className="relative h-44 w-full shrink-0 overflow-hidden bg-[#31050A] sm:h-56">
                    {a.cover_image_url ? (
                      <img
                        src={a.cover_image_url}
                        alt={a.title_en}
                        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[#F5D696]/60">
                        <Newspaper className="h-12 w-12" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#31050A]/80 via-[#31050A]/10 to-transparent" />
                    <span className="absolute left-3.5 top-3.5 rounded-full border border-[#E2BB80]/80 bg-[#3A070E]/85 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D696] backdrop-blur-sm">
                      {lang === 'hi'
                        ? (CATEGORIES.find((c) => c.key === String(a.category || '').toUpperCase())?.hi || String(a.category || 'समाचार').replace('_', ' '))
                        : String(a.category || 'NEWS').replace('_', ' ')}
                    </span>
                    {Boolean(a.is_featured) && (
                      <span className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FF7E14] to-[#DE5500] px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                        <Sparkles className="h-3 w-3" /> {lang === 'hi' ? 'प्रमुख' : 'Featured'}
                      </span>
                    )}
                    <div className="absolute bottom-3 left-3.5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/40 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                      <Calendar className="h-3 w-3 text-[#F5D696]" /> {dateStr}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:p-6">
                    <h2 suppressHydrationWarning className="text-xl font-extrabold leading-snug text-[#4A0B13] transition group-hover:text-[#C24B00]">
                      {lang === 'hi' ? a.title_hi : a.title_en}
                    </h2>
                    <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-[#5E3A30]">
                      {a.summary || a.body}
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-[#E2BB80]/45 pt-3.5 text-xs">
                      <span className="font-semibold text-[#7E4D37]">
                        {lang === 'hi' ? 'पूरी रिपोर्ट व संबंधित पेज देखें' : 'Read full report & related pages'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF4DC] px-3 py-1 font-bold text-[#4A0B13] transition group-hover:bg-[#EE6600] group-hover:text-white">
                        {lang === 'hi' ? 'पूरा पढ़ें' : 'Read More'}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </Card3D>
            );
          })}
        </div>
      ) : (
        <div className="card p-10 text-center text-sm text-[#6E4938]">
          {lang === 'hi'
            ? 'इस श्रेणी में अभी कोई प्रकाशित समाचार उपलब्ध नहीं है।'
            : 'No published articles found in this category yet.'}
        </div>
      )}
    </div>
  );
}
