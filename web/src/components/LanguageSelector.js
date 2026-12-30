'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, ChevronDown, Check, Search } from 'lucide-react';
import { INDIAN_LANGUAGES, getLangMeta } from '@/lib/languages';
import { useApp } from '@/lib/context';

export default function LanguageSelector({ mobile = false, compact = false, onSelect }) {
  const { lang, setLang } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [translating, setTranslating] = useState(false);
  const wrapRef = useRef(null);
  const activeMeta = getLangMeta(lang);

  useEffect(() => {
    const onTranslating = (e) => setTranslating(Boolean(e?.detail?.active));
    window.addEventListener('srs:translating', onTranslating);
    return () => window.removeEventListener('srs:translating', onTranslating);
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INDIAN_LANGUAGES;
    return INDIAN_LANGUAGES.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.native.toLowerCase().includes(q) ||
        l.states.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [query]);

  const choose = (code) => {
    setLang(code);
    setOpen(false);
    setQuery('');
    onSelect?.();
  };

  return (
    <div ref={wrapRef} className={`notranslate relative ${mobile ? 'w-full' : ''}`} translate="no">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#C8A15A]/60 bg-[#5C121C] px-2 py-1.5 text-[11px] font-semibold text-[#F6DDA6] transition hover:bg-[#711824] sm:gap-1.5 sm:px-2.5 sm:text-xs ${
          mobile ? 'w-full justify-between py-2' : ''
        }`}
        title={`${activeMeta.native} (${activeMeta.name}) — Select State Language`}
      >
        <span className="inline-flex min-w-0 items-center gap-1 sm:gap-1.5">
          <Globe className={`h-3.5 w-3.5 shrink-0 text-[#F5D696] ${translating ? 'animate-spin' : ''}`} />
          <span className={mobile ? 'truncate' : compact ? 'max-w-[58px] truncate sm:max-w-[110px] 2xl:max-w-[140px]' : 'max-w-[150px] truncate'}>
            {mobile ? `${activeMeta.native} (${activeMeta.name})` : activeMeta.native}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#F5D696] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`z-50 mt-2 overflow-hidden rounded-2xl border border-[#C8A15A] bg-[#FFFDF7] text-[#4A0B13] shadow-2xl ${
            mobile ? 'relative w-full' : 'absolute end-0 top-full w-[min(20rem,calc(100vw-1.5rem))]'
          }`}
        >
          {/* Header & Search */}
          <div className="border-b border-[#E2BB80]/60 bg-gradient-to-r from-[#4A0B13] to-[#64131E] p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-[#F5D696]">
              <span>🇮🇳 All Indian State Languages ({INDIAN_LANGUAGES.length})</span>
              <span className="rounded bg-[#EE6600] px-1.5 py-0.5 text-[9px] text-white">28 States + 8 UTs</span>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A5D19]" />
              <input
                type="text"
                autoFocus={!mobile}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search state or language (e.g. Maharashtra, Tamil)..."
                className="w-full rounded-lg border border-[#C8A15A] bg-[#FFFDF8] py-1.5 pl-8 pr-2.5 text-xs text-[#31050A] outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-[#EE6600]"
              />
            </div>
          </div>

          {/* Language List */}
          <div className="max-h-72 overflow-y-auto p-1.5">
            {filtered.map((item) => {
              const isSelected = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => choose(item.code)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                    isSelected
                      ? 'bg-[#4A0B13] text-[#FFF4DC]'
                      : 'text-[#4A0B13] hover:bg-[#FFF3D6]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold leading-snug">{item.native}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          isSelected ? 'bg-[#EE6600] text-white' : 'bg-[#FEF4DC] text-[#9A3412]'
                        }`}
                      >
                        {item.name}
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 truncate text-[10px] ${
                        isSelected ? 'text-[#F5D696]/90' : 'text-[#7E4D37]'
                      }`}
                    >
                      {item.states}
                    </div>
                  </div>
                  {isSelected && <Check className="h-4 w-4 shrink-0 text-[#F5D696]" />}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="px-3 py-6 text-center text-xs text-[#7E4D37]">
                No matching state or language found.
              </div>
            )}
          </div>

          <div className="border-t border-[#E2BB80]/50 bg-[#FFF8E6] px-3 py-1.5 text-[10px] text-[#6E4938]">
            Includes all 22 Scheduled Languages + regional state languages with live full-page translation.
          </div>
        </div>
      )}
    </div>
  );
}
