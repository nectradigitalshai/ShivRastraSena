'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, Check, X, Loader2 } from 'lucide-react';
import { matchesBilingualQuery } from '@/lib/transliterate';

/**
 * Reusable royal 3D searchable dropdown supporting English + Hindi transliteration search.
 * options: [{ value: string, label: string, sublabel?: string, searchText?: string }]
 */
export default function SearchableSelect({
  value = '',
  onChange,
  options = [],
  placeholder = 'Select...',
  searchPlaceholder = 'Search / खोजें...',
  disabled = false,
  loading = false,
  required = false,
  allowCustom = false,
  customLabel = 'Other / अन्य (Type manually)',
  customValue = '__OTHER__',
  name,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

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

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allOptions = useMemo(() => {
    if (!allowCustom) return options;
    return [
      ...options,
      { value: customValue, label: customLabel, sublabel: 'Custom entry', searchText: 'other custom manual अन्य' },
    ];
  }, [options, allowCustom, customValue, customLabel]);

  const selectedOpt = useMemo(
    () => allOptions.find((o) => String(o.value) === String(value)) || null,
    [allOptions, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return allOptions;
    return allOptions.filter((o) =>
      matchesBilingualQuery(q, o.label, o.sublabel || '', o.value, o.searchText || '')
    );
  }, [allOptions, query]);

  const pick = (val) => {
    onChange?.(val);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={wrapRef} className="relative">
      {/* Hidden input keeps native HTML `required` form validation intact */}
      {required && (
        <input
          type="text"
          name={name}
          tabIndex={-1}
          required
          value={value}
          onChange={() => {}}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0 w-full opacity-0"
          aria-hidden="true"
        />
      )}

      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`srs-input-3d flex items-center justify-between gap-2 text-left ${
          open ? '!border-[#EE6600] ring-2 ring-[#FD7102]/20' : ''
        }`}
      >
        <span className={`min-w-0 flex-1 truncate ${selectedOpt ? 'font-semibold text-[#31050A]' : 'text-slate-400'}`}>
          {loading ? 'Loading...' : selectedOpt ? selectedOpt.label : placeholder}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#EE6600]" />}
          {!disabled && !loading && value && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange?.('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onChange?.('');
                }
              }}
              className="rounded p-0.5 text-[#8A5D19] hover:bg-[#FEF4DC] hover:text-[#4A0B13]"
              title="Clear selection"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-[#8A5D19] transition-transform duration-200 ${open ? 'rotate-180 text-[#EE6600]' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-[#C8A15A] bg-[#FFFDF7] shadow-2xl"
        >
          {/* Sticky Search Input */}
          <div className="border-b border-[#E2BB80]/60 bg-gradient-to-r from-[#FFF6E0] to-[#FFFDF8] p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#C24B00]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered.length > 0) {
                    e.preventDefault();
                    pick(filtered[0].value);
                  }
                }}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-[#D9C398] bg-white py-1.5 pl-8 pr-7 text-xs text-[#31050A] outline-none placeholder:text-slate-400 focus:border-[#EE6600] focus:ring-2 focus:ring-[#FFEDD5]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#4A0B13]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto p-1">
            {filtered.map((opt) => {
              const active = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => pick(opt.value)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                    active
                      ? 'bg-[#4A0B13] font-bold text-[#FFF4DC]'
                      : 'text-[#31050A] hover:bg-[#FFF3D6]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{opt.label}</div>
                    {opt.sublabel && (
                      <div className={`truncate text-[10px] ${active ? 'text-[#F5D696]/90' : 'text-[#7E4D37]'}`}>
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#F5D696]" />}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="px-3 py-5 text-center text-xs text-[#7E4D37]">
                No match found for &ldquo;{query}&rdquo;
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
