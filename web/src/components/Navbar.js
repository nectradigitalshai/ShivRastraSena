'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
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
  const ribbonTagline = (lang === 'hi' || lang === 'en') ? (siteSettings.tagline || t.tagline) : t.tagline;
  const ribbonSuffix = siteSettings.ribbon_suffix_hi || 'राष्ट्रीय मुख्यालय से ग्राम पंचायत तक';
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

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
      className={`no-print sticky top-0 z-40 shadow-lg ${hasNativeDict ? 'notranslate' : ''}`}
      translate={hasNativeDict ? 'no' : undefined}
    >
      {/* Top Saffron Continuous Scrolling Ribbon */}
      <div className="overflow-hidden bg-gradient-to-r from-[#EE6600] via-[#FD7102] to-[#EE6600] py-1 text-[11px] font-semibold tracking-wider text-white shadow-sm">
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

      {/* Royal Deep Maroon Bar with antique gold trim */}
      <div className="border-b-2 border-[#C8A15A]/70 bg-gradient-to-r from-[#3A070E] via-[#4A0B13] to-[#3A070E] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <img src="/logo.webp" alt="Shiv Rashtra Sena Logo" className="h-11 w-11 object-contain drop-shadow-[0_2px_6px_rgba(255,180,50,0.35)]" />
            <div>
              <div className="text-base font-extrabold leading-tight tracking-wide text-[#FFF4DC]">{brandName}</div>
              <div className="text-[10px] font-medium text-[#E2BB80]">
                {lang === 'hi' ? 'डिजिटल संगठन प्रणाली' : 'Digital Organization System'}
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                  pathname === l.href
                    ? 'bg-gradient-to-b from-[#FF7E14] to-[#DE5500] font-bold text-white shadow-[0_0_14px_rgba(253,113,2,0.5)]'
                    : 'text-[#F5E7CF] hover:bg-white/10 hover:text-white'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <LanguageSelector />

            {user ? (
              <>
                <Link
                  href="/member"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8917D]/60 bg-[#64131E] px-3 py-1.5 text-xs font-semibold text-[#FFF4DC] transition hover:bg-[#7E1E2A]"
                >
                  <User className="h-3.5 w-3.5" /> {t.memberPortal}
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4AF6A] bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-3 py-1.5 text-xs font-bold text-[#3B070E] shadow-[0_0_12px_rgba(226,187,128,0.4)] transition hover:brightness-105"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5" /> {t.adminPanel}
                  </Link>
                )}
                <button
                  onClick={logout}
                  className="rounded-lg p-1.5 text-[#E2BB80] transition hover:bg-white/10 hover:text-white"
                  title={t.logout}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="rounded-lg border border-[#D4AF6A] bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-4 py-1.5 text-xs font-bold text-[#3B070E] shadow hover:brightness-105"
              >
                {t.login}
              </Link>
            )}
          </div>

          <button onClick={() => setOpen(!open)} className="rounded-lg p-2 text-[#FFF4DC] hover:bg-white/10 lg:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-[#C8A15A]/30 bg-[#31050A] px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm ${
                    pathname === l.href ? 'bg-[#EE6600] font-bold text-white' : 'text-[#F5E7CF] hover:bg-white/10'
                  }`}
                >
                  {l.label}
                </Link>
              ))}
              <div className="mt-2 flex flex-wrap gap-2 border-t border-[#C8A15A]/30 pt-2">
                <LanguageSelector mobile onSelect={() => setOpen(false)} />
                {user ? (
                  <>
                    <Link href="/member" onClick={() => setOpen(false)} className="rounded-lg border border-[#C8917D]/60 bg-[#64131E] px-3 py-1.5 text-xs font-semibold text-white">{t.memberPortal}</Link>
                    {isAdmin && <Link href="/admin" onClick={() => setOpen(false)} className="rounded-lg bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-3 py-1.5 text-xs font-bold text-[#3B070E]">{t.adminPanel}</Link>}
                    <button onClick={() => { logout(); setOpen(false); }} className="rounded-lg border border-[#C8A15A]/40 px-3 py-1.5 text-xs text-[#F5E7CF]">{t.logout}</button>
                  </>
                ) : (
                  <Link href="/login" onClick={() => setOpen(false)} className="rounded-lg bg-gradient-to-b from-[#F5D696] to-[#DDA955] px-3 py-1.5 text-xs font-bold text-[#3B070E]">{t.login}</Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
