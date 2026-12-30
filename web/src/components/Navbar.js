'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, X, LogOut, LayoutDashboard, User } from 'lucide-react';
import { useApp } from '@/lib/context';
import { resolveNavMenu } from '@/lib/navPages';
import { LANGUAGE_DICT } from '@/lib/languages';
import LanguageSelector from '@/components/LanguageSelector';

const PAGE_DICT_KEY = {
  PAGE_HOME: 'home',
  PAGE_ABOUT: 'about',
  PAGE_DIRECTORY: 'directory',
  PAGE_EVENTS: 'events',
  PAGE_GALLERY: 'gallery',
  PAGE_NEWS: 'news',
  PAGE_MEMBERSHIP: 'membership',
  PAGE_SERVICES: 'services',
  PAGE_CIVIC: 'civic',
};

export default function Navbar() {
  const { lang, t, user, isAdmin, logout, siteSettings } = useApp();
  const brandName = lang === 'hi'
    ? (siteSettings.org_name_hi || t.brand)
    : lang === 'en'
      ? (siteSettings.org_name_en || t.brand)
      : t.brand;
  const brandSubtitle = t.subtitle || 'Digital Organization System';
  const ribbonTagline = lang === 'en' ? (siteSettings.tagline || t.tagline) : t.tagline;
  const ribbonSuffix = siteSettings.ribbon_suffix_hi || 'राष्ट्रीय मुख्यालय से ग्राम पंचायत तक';
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const hasNativeDict = Boolean(LANGUAGE_DICT[lang]);
  const links = resolveNavMenu(siteSettings)
    .filter((item) => item.visible !== false)
    .map((item) => ({
      href: item.href,
      label: lang === 'hi'
        ? item.label_hi
        : lang === 'en'
          ? item.label_en
          : (t[PAGE_DICT_KEY[item.page_key]] || item.label_en),
    }));

  return (
    <header
      className={`no-print sticky top-0 z-40 w-full shadow-lg ${hasNativeDict ? 'notranslate' : ''}`}
      translate={hasNativeDict ? 'no' : undefined}
    >
      {/* Top Saffron Continuous Scrolling Ribbon */}
      <div className="overflow-hidden bg-gradient-to-r from-[#EE6600] via-[#FD7102] to-[#EE6600] py-1 text-[10px] font-semibold tracking-wider text-white shadow-sm sm:text-[11px]">
        <div className="srs-ribbon-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex shrink-0 items-center gap-12 pr-12 whitespace-nowrap" aria-hidden={dup === 1}>
              {[0, 1, 2, 3].map((idx) => (
                <span key={idx}>
                  ✦ {ribbonTagline}{lang === 'hi' ? ` • ${ribbonSuffix}` : ''} ✦
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Royal Deep Maroon Bar with antique gold trim — responsive across ALL 26 Indian scripts */}
      <div className="border-b-2 border-[#C8A15A]/70 bg-gradient-to-r from-[#3A070E] via-[#4A0B13] to-[#3A070E] text-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5">
          {/* Brand Logo + Title — flexibly truncates down to 320px phones */}
          <Link href="/" className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5 xl:flex-none xl:shrink-0">
            <img
              src="/logo.webp"
              alt="Shiv Rashtra Sena Logo"
              className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(255,180,50,0.35)] sm:h-11 sm:w-11"
            />
            <div className="min-w-0 xl:max-w-[185px] 2xl:max-w-none">
              <div className="truncate text-sm font-extrabold leading-tight tracking-wide text-[#FFF4DC] sm:text-base">
                {brandName}
              </div>
              <div className="hidden truncate text-[9px] font-medium leading-snug text-[#E2BB80] min-[360px]:block sm:text-[10px]">
                {brandSubtitle}
              </div>
            </div>
          </Link>

          {/* Desktop Navigation (>= 1280px) — ALWAYS crisp single line matching Hindi layout */}
          <nav className="no-scrollbar hidden min-w-0 flex-1 flex-nowrap items-center justify-center gap-0.5 overflow-x-auto px-1 xl:flex 2xl:gap-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-medium leading-none transition 2xl:px-2.5 2xl:text-xs ${
                  pathname === l.href
                    ? 'bg-gradient-to-b from-[#FF7E14] to-[#DE5500] font-bold text-white shadow-[0_0_14px_rgba(253,113,2,0.5)]'
                    : 'text-[#F5E7CF] hover:bg-white/10 hover:text-white'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Actions (>= 1280px) */}
          <div className="hidden shrink-0 items-center gap-1.5 xl:flex 2xl:gap-2">
            <LanguageSelector compact />

            {user ? (
              <>
                <Link
                  href="/member"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#C8917D]/60 bg-[#64131E] px-2.5 py-1.5 text-[11px] font-semibold text-[#FFF4DC] transition hover:bg-[#7E1E2A] 2xl:px-3 2xl:text-xs"
                >
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-[110px] truncate 2xl:max-w-none">{t.memberPortal}</span>
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#D4AF6A] bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-2.5 py-1.5 text-[11px] font-bold text-[#3B070E] shadow-[0_0_12px_rgba(226,187,128,0.4)] transition hover:brightness-105 2xl:px-3 2xl:text-xs"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-[110px] truncate 2xl:max-w-none">{t.adminPanel}</span>
                  </Link>
                )}
                <button
                  onClick={logout}
                  className="rounded-lg p-1.5 text-[#E2BB80] transition hover:bg-white/10 hover:text-white"
                  title={t.logout}
                  aria-label={t.logout}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="whitespace-nowrap rounded-lg border border-[#D4AF6A] bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-3.5 py-1.5 text-xs font-bold text-[#3B070E] shadow hover:brightness-105"
              >
                {t.login}
              </Link>
            )}
          </div>

          {/* Mobile / Tablet / Compact Laptop Controls (< 1280px) */}
          <div className="flex shrink-0 items-center gap-1.5 xl:hidden">
            <LanguageSelector compact />
            <button
              type="button"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen(!open)}
              className="rounded-lg border border-[#C8A15A]/40 p-1.5 text-[#FFF4DC] hover:bg-white/10 sm:p-2"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Responsive Slide-Down Drawer (< 1280px) */}
        {open && (
          <div className="max-h-[75vh] overflow-y-auto border-t border-[#C8A15A]/30 bg-[#31050A] px-3 py-3 sm:px-4 xl:hidden">
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 md:grid-cols-3">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm leading-snug break-words ${
                    pathname === l.href ? 'bg-[#EE6600] font-bold text-white' : 'text-[#F5E7CF] hover:bg-white/10'
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 flex flex-col gap-2 border-t border-[#C8A15A]/30 pt-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="w-full sm:w-auto sm:min-w-[240px]">
                <LanguageSelector mobile onSelect={() => setOpen(false)} />
              </div>
              {user ? (
                <div className="flex flex-wrap gap-2">
                  <Link href="/member" onClick={() => setOpen(false)} className="rounded-lg border border-[#C8917D]/60 bg-[#64131E] px-3 py-2 text-xs font-semibold text-white">{t.memberPortal}</Link>
                  {isAdmin && <Link href="/admin" onClick={() => setOpen(false)} className="rounded-lg bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-3 py-2 text-xs font-bold text-[#3B070E]">{t.adminPanel}</Link>}
                  <button onClick={() => { logout(); setOpen(false); }} className="rounded-lg border border-[#C8A15A]/40 px-3 py-2 text-xs text-[#F5E7CF]">{t.logout}</button>
                </div>
              ) : (
                <Link href="/login" onClick={() => setOpen(false)} className="rounded-lg bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-4 py-2 text-center text-xs font-bold text-[#3B070E]">{t.login}</Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
