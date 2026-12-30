'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Globe, FileText, Calendar, Image as ImageIcon, Newspaper, Bell, ShieldCheck,
  Save, Plus, Pencil, Trash2, Upload, Eye, EyeOff, CheckCircle2, XCircle, ExternalLink,
  ChevronDown, Check
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import {
  DEFAULT_NAV_PAGES,
  DEFAULT_INNER_PAGES,
  NAV_PAGE_BY_KEY,
  INNER_PAGE_BY_KEY,
  CHARTER_PROTECTED_KEYS,
  PROTECTED_PAGE_KEYS,
  resolveNavMenu,
} from '@/lib/navPages';

const SETTING_FIELDS = [
  { group: 'Header & Branding', key: 'org_name_hi', label: 'Organization Name (Hindi)' },
  { group: 'Header & Branding', key: 'org_name_en', label: 'Organization Name (English)' },
  { group: 'Header & Branding', key: 'tagline', label: 'Top Ribbon Main Tagline' },
  { group: 'Header & Branding', key: 'ribbon_suffix_hi', label: 'Top Ribbon Hindi Suffix' },
  { group: 'Homepage Hero Section', key: 'hero_badge', label: 'Hero Pill Badge Text' },
  { group: 'Homepage Hero Section', key: 'hero_title_en', label: 'Hero Main Title (English)' },
  { group: 'Homepage Hero Section', key: 'hero_title_hi', label: 'Hero Main Title (Hindi)' },
  { group: 'Homepage Hero Section', key: 'hero_subtitle_en', label: 'Hero Subtitle (English)' },
  { group: 'Homepage Hero Section', key: 'hero_subtitle_hi', label: 'Hero Subtitle (Hindi)' },
  { group: 'Homepage Hero Section', key: 'hero_desc_en', label: 'Hero Description (English)', area: true },
  { group: 'Homepage Hero Section', key: 'hero_desc_hi', label: 'Hero Description (Hindi)', area: true },
  { group: 'Homepage Hero Section', key: 'hero_cta_primary_en', label: 'Primary Button (English)' },
  { group: 'Homepage Hero Section', key: 'hero_cta_primary_hi', label: 'Primary Button (Hindi)' },
  { group: 'Homepage Hero Section', key: 'hero_cta_secondary_en', label: 'Secondary Button (English)' },
  { group: 'Homepage Hero Section', key: 'hero_cta_secondary_hi', label: 'Secondary Button (Hindi)' },
  { group: 'Contact, Footer & Social Links', key: 'contact_phone', label: 'Helpline Phone' },
  { group: 'Contact, Footer & Social Links', key: 'contact_email', label: 'Contact Email' },
  { group: 'Contact, Footer & Social Links', key: 'contact_address', label: 'Head Office Address' },
  { group: 'Contact, Footer & Social Links', key: 'footer_copyright', label: 'Footer Copyright Line' },
  { group: 'Contact, Footer & Social Links', key: 'social_facebook', label: 'Facebook URL' },
  { group: 'Contact, Footer & Social Links', key: 'social_instagram', label: 'Instagram URL' },
  { group: 'Contact, Footer & Social Links', key: 'social_youtube', label: 'YouTube URL' },
  { group: 'Contact, Footer & Social Links', key: 'social_x', label: 'X / Twitter URL' },
];

async function uploadCmsImage(file) {
  const fd = new FormData();
  fd.append('file', file);
  const res = await apiFetch('/cms/upload-image', { method: 'POST', body: fd });
  return res.url;
}

export default function CmsPanelModule({ notify }) {
  const { user, siteSettings, refreshSiteSettings, refreshCmsPages } = useApp();
  const isSuper = Boolean(user?.roles?.includes('SUPER_ADMIN'));
  const perms = user?.cms_permissions || {};

  const allowedTabs = [
    (isSuper || perms.can_branding) && ['branding', 'Branding & Hero', Globe],
    (isSuper || perms.can_pages) && ['pages', 'Pages & Content', FileText],
    (isSuper || perms.can_events) && ['events', 'Events CRUD', Calendar],
    (isSuper || perms.can_media) && ['media', 'Media Gallery', ImageIcon],
    (isSuper || perms.can_news) && ['news', 'News & Press', Newspaper],
    (isSuper || perms.can_notices) && ['notices', 'Notices', Bell],
    isSuper && ['access', 'CMS Access Control', ShieldCheck],
  ].filter(Boolean);

  const [tab, setTab] = useState(allowedTabs[0]?.[0] || 'pages');

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="card-ornate flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="badge mb-1 border border-[#E2BB80] bg-[#FFEDD5] text-[#9A3412]">
            {isSuper ? 'SUPER ADMIN FULL CONTROL' : 'DELEGATED CMS EDITOR ACCESS'}
          </span>
          <h2 suppressHydrationWarning className="text-xl font-extrabold text-[#4A0B13]">
            संपूर्ण वेबसाइट CMS कंट्रोल पैनल / Complete Website CMS
          </h2>
          <p className="text-xs text-[#6E4938]">
            Edit live branding, hero text, pages, events, gallery photos, news, notices & delegate edit permissions to any user.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="btn-outline !py-1.5 text-xs">
            <ExternalLink className="h-3.5 w-3.5" /> View Live Site
          </a>
        </div>
      </div>

      {/* CMS Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {allowedTabs.map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={tab === key ? 'btn-navy !py-2 text-xs' : 'btn-outline !py-2 text-xs'}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'branding' && <BrandingTab notify={notify} onSaved={refreshSiteSettings} />}
      {tab === 'pages' && (
        <PagesTab
          notify={notify}
          siteSettings={siteSettings}
          refreshSiteSettings={refreshSiteSettings}
          refreshCmsPages={refreshCmsPages}
          onJumpTab={setTab}
        />
      )}
      {tab === 'events' && <EventsCmsTab notify={notify} />}
      {tab === 'media' && <MediaCmsTab notify={notify} />}
      {tab === 'news' && <NewsCmsTab notify={notify} />}
      {tab === 'notices' && <NoticesCmsTab notify={notify} />}
      {tab === 'access' && isSuper && <AccessDelegationTab notify={notify} />}
    </div>
  );
}

/* ==================== TAB 1: BRANDING, HERO & FOOTER ==================== */
function BrandingTab({ notify, onSaved }) {
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch('/cms/public-settings').then((d) => setForm(d.settings || {})).catch((e) => notify(e.message, true));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/cms/settings', { method: 'PUT', body: { settings: form } });
      onSaved?.();
      notify('Website Branding, Hero & Footer saved! Live website updated instantly.');
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const groups = ['Header & Branding', 'Homepage Hero Section', 'Contact, Footer & Social Links'];
  return (
    <form onSubmit={save} className="space-y-5">
      {groups.map((grp) => (
        <div key={grp} className="card p-5 space-y-4">
          <h3 suppressHydrationWarning className="border-b border-[#E2BB80]/50 pb-2 text-sm font-extrabold text-[#4A0B13]">{grp}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {SETTING_FIELDS.filter((f) => f.group === grp).map((f) => (
              <div key={f.key} className={f.area ? 'md:col-span-2' : ''}>
                <label className="mb-1 block text-xs font-semibold text-[#5E3A30]">{f.label}</label>
                {f.area ? (
                  <textarea
                    rows={3}
                    className="input"
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  />
                ) : (
                  <input
                    className="input"
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
      <button type="submit" disabled={saving} className="btn-primary px-6 py-2.5 text-sm">
        <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save & Publish Live Website Settings'}
      </button>
    </form>
  );
}

/* ==================== TAB 2: NAVBAR PAGES + ABOUT/POLICY + CUSTOM PAGES ==================== */
function PagesTab({ notify, siteSettings, refreshSiteSettings, refreshCmsPages, onJumpTab }) {
  const [pages, setPages] = useState([]);
  const [editing, setEditing] = useState(null);
  const [navMenu, setNavMenu] = useState(() => resolveNavMenu(siteSettings));
  const [saving, setSaving] = useState(false);
  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const [innerDropdownOpen, setInnerDropdownOpen] = useState(false);
  const navDropdownRef = useRef(null);
  const innerDropdownRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (navDropdownRef.current && !navDropdownRef.current.contains(e.target)) {
        setNavDropdownOpen(false);
      }
      if (innerDropdownRef.current && !innerDropdownRef.current.contains(e.target)) {
        setInnerDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    setNavMenu(resolveNavMenu(siteSettings));
  }, [siteSettings]);

  const buildEditingState = (pageObj, currentNavMenu = navMenu) => {
    const navItem = currentNavMenu.find((n) => n.page_key === pageObj.page_key);
    const isHome = pageObj.page_key === 'PAGE_HOME';
    return {
      ...pageObj,
      title_en: isHome ? (siteSettings?.hero_title_en || pageObj.title_en) : pageObj.title_en,
      title_hi: isHome ? (siteSettings?.hero_title_hi || pageObj.title_hi) : pageObj.title_hi,
      content_en: isHome ? (siteSettings?.hero_desc_en || pageObj.content_en) : pageObj.content_en,
      content_hi: isHome ? (siteSettings?.hero_desc_hi || pageObj.content_hi) : pageObj.content_hi,
      nav_label_en: navItem?.label_en || '',
      nav_label_hi: navItem?.label_hi || '',
      nav_visible: navItem ? navItem.visible !== false : true,
      isNew: false,
    };
  };

  const load = (selectKey = null) => {
    apiFetch('/cms/pages').then((d) => {
      const list = d.pages || [];
      setPages(list);
      const currentMenu = resolveNavMenu(siteSettings);
      if (selectKey) {
        const target = list.find((p) => p.page_key === selectKey);
        if (target) setEditing(buildEditingState(target, currentMenu));
      } else if (!editing && list.length) {
        const firstNav = list.find((p) => p.page_key === 'PAGE_HOME') || list[0];
        setEditing(buildEditingState(firstNav, currentMenu));
      }
    }).catch((e) => notify(e.message, true));
  };

  useEffect(() => { load(); }, []);

  const navOrder = DEFAULT_NAV_PAGES.map((p) => p.page_key);
  const navbarPageRows = navOrder
    .map((k) => pages.find((p) => p.page_key === k))
    .filter(Boolean);
  const innerOrder = DEFAULT_INNER_PAGES.map((p) => p.page_key);
  const innerPageRows = innerOrder
    .map((k) => pages.find((p) => p.page_key === k))
    .filter(Boolean);
  const charterRows = pages.filter((p) => CHARTER_PROTECTED_KEYS.has(p.page_key));
  const customRows = pages.filter((p) => !PROTECTED_PAGE_KEYS.has(p.page_key));

  const savePage = async (e) => {
    e.preventDefault();
    const key = String(editing.page_key || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!key) return notify('Page key required (e.g. OUR_MISSION)', true);
    setSaving(true);
    try {
      await apiFetch(`/cms/pages/${key}`, {
        method: 'PUT',
        body: {
          title_en: editing.title_en,
          title_hi: editing.title_hi,
          content_en: editing.content_en,
          content_hi: editing.content_hi,
        },
      });

      const navMeta = NAV_PAGE_BY_KEY[key];
      if (navMeta) {
        const nextNav = navMenu.map((item) =>
          item.page_key === key
            ? {
                ...item,
                label_en: editing.nav_label_en.trim() || item.label_en,
                label_hi: editing.nav_label_hi.trim() || item.label_hi,
                visible: editing.nav_visible !== false,
              }
            : item
        );
        const settingsPatch = { nav_menu_json: JSON.stringify(nextNav) };
        if (key === 'PAGE_HOME') {
          settingsPatch.hero_title_en = editing.title_en;
          settingsPatch.hero_title_hi = editing.title_hi;
          settingsPatch.hero_desc_en = editing.content_en;
          settingsPatch.hero_desc_hi = editing.content_hi;
        }
        await apiFetch('/cms/settings', { method: 'PUT', body: { settings: settingsPatch } });
        setNavMenu(nextNav);
        refreshSiteSettings?.();
      }

      const innerMeta = INNER_PAGE_BY_KEY[key];
      refreshCmsPages?.();
      notify(
        navMeta
          ? `Saved "${navMeta.label_en}" (${navMeta.href}) — Navbar & live page updated!`
          : innerMeta
            ? `Saved "${innerMeta.label_en}" (${innerMeta.route_label}) — live page updated!`
            : `Saved page "${key}" — updated live on /about!`
      );
      load(key);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSaving(false);
    }
  };

  const delPage = async (key) => {
    if (!confirm(`Delete custom page "${key}"?`)) return;
    try {
      await apiFetch(`/cms/pages/${key}`, { method: 'DELETE' });
      refreshCmsPages?.();
      notify(`Deleted page ${key}`);
      setEditing(null);
      load();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const editingNavMeta = editing && !editing.isNew ? NAV_PAGE_BY_KEY[editing.page_key] : null;
  const editingInnerMeta = editing && !editing.isNew ? INNER_PAGE_BY_KEY[editing.page_key] : null;

  const renderPageItem = (p, { route = null, navEntry = null, deletable = false } = {}) => {
    const active = editing?.page_key === p.page_key && !editing?.isNew;
    return (
      <div
        key={p.page_key}
        className={`flex items-center justify-between rounded-xl border p-3 text-xs transition ${
          active
            ? 'border-[#C8A15A] bg-[#4A0B13] text-[#FFF4DC] shadow-sm'
            : 'border-[#DFC48D] bg-white hover:bg-[#FFF6E0]'
        }`}
      >
        <button onClick={() => setEditing(buildEditingState(p))} className="min-w-0 flex-1 text-left">
          <div className="flex items-center gap-1.5">
            <span className="truncate font-bold">{navEntry ? navEntry.label_hi : p.title_hi}</span>
            {navEntry && navEntry.visible === false && (
              <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">HIDDEN</span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] opacity-80">
            {route && (
              <span className={`rounded px-1.5 py-0.5 font-mono font-semibold ${active ? 'bg-[#EE6600] text-white' : 'bg-[#FEF4DC] text-[#9A3412]'}`}>
                {route}
              </span>
            )}
            <span className="truncate">{navEntry ? navEntry.label_en : `${p.page_key} • ${p.title_en}`}</span>
          </div>
        </button>
        {deletable && (
          <button onClick={() => delPage(p.page_key)} className="ml-2 text-rose-400 hover:text-rose-600" title="Delete">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-4">
        <button
          onClick={() => setEditing({ page_key: '', title_en: '', title_hi: '', content_en: '', content_hi: '', isNew: true })}
          className="btn-primary w-full !py-2 text-xs"
        >
          <Plus className="h-4 w-4" /> Create New Custom Page
        </button>

        <div ref={navDropdownRef} className="relative space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#4A0B13]">
              Navbar Website Pages ({navbarPageRows.length})
            </span>
            <span className="text-[10px] font-semibold text-[#C24B00]">Live Routes</span>
          </div>

          {(() => {
            const activeNavEntry = editingNavMeta
              ? navMenu.find((n) => n.page_key === editingNavMeta.page_key)
              : null;
            return (
              <>
                <button
                  type="button"
                  aria-expanded={navDropdownOpen}
                  aria-haspopup="listbox"
                  onClick={() => setNavDropdownOpen((o) => !o)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition shadow-sm ${
                    editingNavMeta
                      ? 'border-[#C8A15A] bg-gradient-to-r from-[#4A0B13] to-[#64131E] text-[#FFF4DC]'
                      : 'border-[#C8A15A] bg-[#FFFDF7] text-[#4A0B13] hover:bg-[#FFF6E0]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    {editingNavMeta ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-bold">
                            {activeNavEntry?.label_hi || editingNavMeta.label_hi}
                          </span>
                          {activeNavEntry?.visible === false && (
                            <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">
                              HIDDEN
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-90">
                          <span className="rounded bg-[#EE6600] px-1.5 py-0.5 font-mono font-semibold text-white">
                            {editingNavMeta.href}
                          </span>
                          <span className="truncate">
                            {activeNavEntry?.label_en || editingNavMeta.label_en}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div>
                        <div className="font-bold">Select a Navbar Page...</div>
                        <div className="mt-0.5 text-[10px] opacity-75">
                          Click to choose Home, About, Directory, Events, etc.
                        </div>
                      </div>
                    )}
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      navDropdownOpen ? 'rotate-180' : ''
                    } ${editingNavMeta ? 'text-[#F5D696]' : 'text-[#8A5D19]'}`}
                  />
                </button>

                {navDropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-[#C8A15A] bg-[#FFFDF7] p-1.5 shadow-2xl"
                  >
                    {navbarPageRows.map((p) => {
                      const meta = NAV_PAGE_BY_KEY[p.page_key];
                      const entry = navMenu.find((n) => n.page_key === p.page_key);
                      const isSelected = editing?.page_key === p.page_key && !editing?.isNew;
                      return (
                        <button
                          key={p.page_key}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            setEditing(buildEditingState(p));
                            setNavDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                            isSelected
                              ? 'bg-[#4A0B13] text-[#FFF4DC]'
                              : 'text-[#4A0B13] hover:bg-[#FFF3D6]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-bold">{entry?.label_hi || p.title_hi}</span>
                              {entry?.visible === false && (
                                <span className="shrink-0 rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-700">
                                  HIDDEN
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-85">
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono font-semibold ${
                                  isSelected ? 'bg-[#EE6600] text-white' : 'bg-[#FEF4DC] text-[#9A3412]'
                                }`}
                              >
                                {meta?.href}
                              </span>
                              <span className="truncate">{entry?.label_en || meta?.label_en}</span>
                            </div>
                          </div>
                          {isSelected && <Check className="h-4 w-4 shrink-0 text-[#F5D696]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* Inner, Detail & Portal Pages Dropdown (all remaining website routes!) */}
        <div ref={innerDropdownRef} className="relative space-y-1.5 border-t border-[#E2BB80]/50 pt-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#4A0B13]">
              Inner & Portal Pages ({innerPageRows.length})
            </span>
            <span className="text-[10px] font-semibold text-[#C24B00]">All Other Routes</span>
          </div>

          <button
            type="button"
            aria-expanded={innerDropdownOpen}
            aria-haspopup="listbox"
            onClick={() => setInnerDropdownOpen((o) => !o)}
            className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs transition shadow-sm ${
              editingInnerMeta
                ? 'border-[#C8A15A] bg-gradient-to-r from-[#4A0B13] to-[#64131E] text-[#FFF4DC]'
                : 'border-[#C8A15A] bg-[#FFFDF7] text-[#4A0B13] hover:bg-[#FFF6E0]'
            }`}
          >
            <div className="min-w-0 flex-1">
              {editingInnerMeta ? (
                <>
                  <div className="truncate font-bold">{editingInnerMeta.label_hi}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-90">
                    <span className="rounded bg-[#EE6600] px-1.5 py-0.5 font-mono font-semibold text-white">
                      {editingInnerMeta.route_label}
                    </span>
                    <span className="truncate">{editingInnerMeta.label_en}</span>
                  </div>
                </>
              ) : (
                <div>
                  <div className="font-bold">Select Inner / Detail / Portal Page...</div>
                  <div className="mt-0.5 text-[10px] opacity-75">
                    News Detail, Privacy, Login, Member, QR Verify
                  </div>
                </div>
              )}
            </div>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                innerDropdownOpen ? 'rotate-180' : ''
              } ${editingInnerMeta ? 'text-[#F5D696]' : 'text-[#8A5D19]'}`}
            />
          </button>

          {innerDropdownOpen && (
            <div
              role="listbox"
              className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#C8A15A] bg-[#FFFDF7] p-1.5 shadow-2xl"
            >
              {innerPageRows.map((p) => {
                const meta = INNER_PAGE_BY_KEY[p.page_key];
                const isSelected = editing?.page_key === p.page_key && !editing?.isNew;
                return (
                  <button
                    key={p.page_key}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setEditing(buildEditingState(p));
                      setInnerDropdownOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs transition ${
                      isSelected ? 'bg-[#4A0B13] text-[#FFF4DC]' : 'text-[#4A0B13] hover:bg-[#FFF3D6]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold">{meta?.label_hi || p.title_hi}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-85">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono font-semibold ${
                            isSelected ? 'bg-[#EE6600] text-white' : 'bg-[#FEF4DC] text-[#9A3412]'
                          }`}
                        >
                          {meta?.route_label}
                        </span>
                        <span className="truncate">{meta?.label_en}</span>
                      </div>
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[#F5D696]" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-[#E2BB80]/50 pt-3">
          <div className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#6E4938]">
            About & Policy Sections ({charterRows.length})
          </div>
          {charterRows.map((p) => renderPageItem(p))}
        </div>

        {customRows.length > 0 && (
          <div className="space-y-2 border-t border-[#E2BB80]/50 pt-3">
            <div className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-[#6E4938]">
              Custom Pages ({customRows.length})
            </div>
            {customRows.map((p) => renderPageItem(p, { deletable: true }))}
          </div>
        )}
      </div>

      <div className="lg:col-span-8">
        {editing ? (
          <form onSubmit={savePage} className="card space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2BB80]/50 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 suppressHydrationWarning className="text-sm font-extrabold text-[#4A0B13]">
                    {editing.isNew
                      ? 'Create New Custom Page'
                      : `Editing: ${editingNavMeta ? `${editingNavMeta.label_en} Page` : editingInnerMeta ? editingInnerMeta.label_en : editing.page_key}`}
                  </h3>
                  {(editingNavMeta || editingInnerMeta) && (
                    <span className="rounded bg-[#FEF4DC] px-2 py-0.5 font-mono text-[11px] font-bold text-[#9A3412]">
                      {editingNavMeta ? editingNavMeta.href : editingInnerMeta.route_label}
                    </span>
                  )}
                </div>
                {editing.page_key === 'PAGE_HOME' && (
                  <p className="mt-1 text-[11px] text-[#7E4D37]">
                    Synced directly with Homepage Hero Title & Description (changes appear live on <code>/</code>).
                  </p>
                )}
                {editingInnerMeta?.jumpTab && (
                  <p className="mt-1 text-[11px] text-[#7E4D37]">
                    Controls the detail-page CTA banner. To edit individual news stories, open{' '}
                    <button
                      type="button"
                      onClick={() => onJumpTab?.(editingInnerMeta.jumpTab)}
                      className="font-bold text-[#C24B00] underline"
                    >
                      News & Press tab →
                    </button>
                  </p>
                )}
              </div>
              {editingNavMeta && (
                <a
                  href={editingNavMeta.href}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline !py-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View Live Page
                </a>
              )}
              {editingInnerMeta && (
                <a
                  href={editingInnerMeta.href}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline !py-1.5 text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> View Live Page
                </a>
              )}
              {!editing.isNew && !editingNavMeta && !editingInnerMeta && (
                <a href="/about" target="_blank" rel="noreferrer" className="btn-outline !py-1.5 text-xs">
                  <ExternalLink className="h-3.5 w-3.5" /> View on /about
                </a>
              )}
            </div>

            {editing.isNew && (
              <div>
                <label className="mb-1 block text-xs font-semibold">Page Key (UPPERCASE_CODE) *</label>
                <input
                  required
                  placeholder="e.g. YOUTH_WING_CHARTER"
                  className="input font-mono"
                  value={editing.page_key}
                  onChange={(e) => setEditing({ ...editing, page_key: e.target.value })}
                />
              </div>
            )}

            {editingNavMeta && (
              <div className="space-y-3 rounded-xl border border-[#DFC48D] bg-[#FFF9EB] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-[#4A0B13]">Navbar Menu Settings</div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#4A0B13]">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#EE6600]"
                      checked={editing.nav_visible !== false}
                      onChange={(e) => setEditing({ ...editing, nav_visible: e.target.checked })}
                    />
                    {editing.nav_visible !== false ? 'Visible in Navbar' : 'Hidden from Navbar'}
                  </label>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#5E3A30]">Navbar Label (English)</label>
                    <input
                      required
                      className="input"
                      value={editing.nav_label_en || ''}
                      onChange={(e) => setEditing({ ...editing, nav_label_en: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#5E3A30]">Navbar Label (Hindi)</label>
                    <input
                      required
                      className="input"
                      value={editing.nav_label_hi || ''}
                      onChange={(e) => setEditing({ ...editing, nav_label_hi: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {editingNavMeta ? 'Page Headline (English) *' : 'Title (English) *'}
                </label>
                <input required className="input" value={editing.title_en} onChange={(e) => setEditing({ ...editing, title_en: e.target.value })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  {editingNavMeta ? 'Page Headline (Hindi) *' : 'Title (Hindi) *'}
                </label>
                <input required className="input" value={editing.title_hi} onChange={(e) => setEditing({ ...editing, title_hi: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {editingNavMeta ? 'Page Subtitle / Intro (English)' : 'Content (English)'}
              </label>
              <textarea rows={4} className="input" value={editing.content_en} onChange={(e) => setEditing({ ...editing, content_en: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                {editingNavMeta ? 'Page Subtitle / Intro (Hindi)' : 'Content (Hindi)'}
              </label>
              <textarea rows={4} className="input" value={editing.content_hi} onChange={(e) => setEditing({ ...editing, content_hi: e.target.value })} />
            </div>
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : editingNavMeta ? 'Save Page & Navbar Settings' : 'Save Page Content'}
            </button>
          </form>
        ) : (
          <div className="card p-10 text-center text-xs text-[#7E4D37]">Select a page on the left to edit.</div>
        )}
      </div>
    </div>
  );
}

/* ==================== TAB 3: FULL EVENTS CRUD ==================== */
function EventsCmsTab({ notify }) {
  const [events, setEvents] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const blank = {
    id: null, title_en: '', title_hi: '', objective: '', event_type: 'MEETING',
    state_unit_id: '', district_unit_id: '', event_date: '2027-01-20', start_time: '10:00', end_time: '14:00',
    venue_name: '', organizer_name: 'Shiv Rashtra Sena', chief_guest: '', poster_url: '', status: 'UPCOMING', is_public: 1,
  };
  const [form, setForm] = useState(blank);

  const load = () => {
    apiFetch('/events').then((d) => setEvents(d.events || []));
    apiFetch('/org/units?level_code=STATE').then((d) => setStates(d.units || []));
    apiFetch('/org/units?level_code=DISTRICT').then((d) => setDistricts(d.units || []));
  };
  useEffect(() => { load(); }, []);

  const handlePosterUpload = async (file) => {
    if (!file) return;
    try {
      const url = await uploadCmsImage(file);
      setForm((f) => ({ ...f, poster_url: url }));
      notify('Poster uploaded! Click Save Event to apply.');
    } catch (e) { notify(e.message, true); }
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (form.id) {
        await apiFetch(`/events/${form.id}`, { method: 'PUT', body: form });
        notify('Event updated live across website!');
      } else {
        await apiFetch('/events', { method: 'POST', body: form });
        notify('New event created live!');
      }
      setForm(blank);
      load();
    } catch (err) { notify(err.message, true); }
  };

  const del = async (id, name) => {
    if (!confirm(`Delete event "${name}"?`)) return;
    try {
      await apiFetch(`/events/${id}`, { method: 'DELETE' });
      notify('Event deleted.');
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="card space-y-3 p-5">
        <div className="flex items-center justify-between">
          <h3 suppressHydrationWarning className="text-sm font-extrabold text-[#4A0B13]">{form.id ? `Edit Event #${form.id}` : 'Create New Event'}</h3>
          {form.id && <button type="button" onClick={() => setForm(blank)} className="text-xs font-semibold text-[#C24B00] hover:underline">Cancel Edit</button>}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <input required placeholder="Event Title (English)" className="input" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
          <input required placeholder="कार्यक्रम का नाम (हिन्दी)" className="input" value={form.title_hi} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} />
          <select className="input" value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })}>
            <option>MEETING</option><option>CONFERENCE</option><option>SOCIAL_SERVICE</option><option>RALLY</option><option>CAMPAIGN</option><option>TRAINING</option>
          </select>
          <select required className="input" value={form.state_unit_id} onChange={(e) => setForm({ ...form, state_unit_id: e.target.value })}>
            <option value="">State *</option>
            {states.map((s) => <option key={s.id} value={s.id}>{s.name_hi} ({s.name_en})</option>)}
          </select>
          <select className="input" value={form.district_unit_id || ''} onChange={(e) => setForm({ ...form, district_unit_id: e.target.value })}>
            <option value="">District</option>
            {districts.map((d) => <option key={d.id} value={d.id}>{d.name_hi} ({d.name_en})</option>)}
          </select>
          <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option>UPCOMING</option><option>ONGOING</option><option>COMPLETED</option><option>CANCELLED</option><option>DRAFT</option>
          </select>
          <input required type="date" className="input" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} />
          <input required type="time" className="input" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
          <input placeholder="Venue Name *" required className="input" value={form.venue_name} onChange={(e) => setForm({ ...form, venue_name: e.target.value })} />
          <input placeholder="Chief Guest" className="input" value={form.chief_guest || ''} onChange={(e) => setForm({ ...form, chief_guest: e.target.value })} />
          <input placeholder="Poster URL (/uploads/...)" className="input" value={form.poster_url || ''} onChange={(e) => setForm({ ...form, poster_url: e.target.value })} />
          <label className="btn-outline cursor-pointer !py-2 text-xs">
            <Upload className="h-3.5 w-3.5" /> Upload New Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePosterUpload(e.target.files?.[0])} />
          </label>
        </div>
        <textarea rows={2} placeholder="Objective / description..." className="input" value={form.objective || ''} onChange={(e) => setForm({ ...form, objective: e.target.value })} />
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={Boolean(form.is_public)} onChange={(e) => setForm({ ...form, is_public: e.target.checked ? 1 : 0 })} />
            Show publicly on Website
          </label>
          <button type="submit" className="btn-primary text-xs">
            <Save className="h-3.5 w-3.5" /> {form.id ? 'Update Event' : 'Create Event'}
          </button>
        </div>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#4A0B13] text-[#FFF4DC]">
            <tr><th className="p-3">Poster</th><th className="p-3">Event</th><th className="p-3">Date</th><th className="p-3">Status</th><th className="p-3">Visibility</th><th className="p-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E2BB80]/35">
            {events.map((ev) => (
              <tr key={ev.id} className="hover:bg-[#FFF6E0]/60">
                <td className="p-2">{ev.poster_url && <img src={ev.poster_url} alt={ev.title_en} className="h-10 w-16 rounded object-cover" />}</td>
                <td className="p-3"><div className="font-bold text-[#4A0B13]">{ev.title_en}</div><div className="text-[11px] text-[#7E4D37]">{ev.district_hi || ev.state_hi} • {ev.venue_name}</div></td>
                <td className="p-3">{ev.event_date}</td>
                <td className="p-3"><span className="badge bg-amber-100 text-amber-800">{ev.status}</span></td>
                <td className="p-3">{ev.is_public ? <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold"><Eye className="h-3.5 w-3.5" /> Public</span> : <span className="inline-flex items-center gap-1 text-slate-500"><EyeOff className="h-3.5 w-3.5" /> Hidden</span>}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <button onClick={() => setForm({ ...ev })} className="inline-flex items-center gap-1 rounded bg-[#FEF4DC] px-2 py-1 font-semibold text-[#4A0B13] hover:bg-[#F5DC9B]"><Pencil className="h-3 w-3" /> Edit</button>
                    <button onClick={() => del(ev.id, ev.title_en)} className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-100"><Trash2 className="h-3 w-3" /> Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== TAB 4: FULL MEDIA GALLERY CRUD ==================== */
function MediaCmsTab({ notify }) {
  const [assets, setAssets] = useState([]);
  const [events, setEvents] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [file, setFile] = useState(null);
  const [uploadMeta, setUploadMeta] = useState({ title: '', caption: '', district_unit_id: '', event_id: '', auto_approve: 'true' });
  const [editItem, setEditItem] = useState(null);

  const load = () => {
    apiFetch('/media?include_pending=true').then((d) => setAssets(d.assets || []));
    apiFetch('/events').then((d) => setEvents(d.events || []));
    apiFetch('/org/units?level_code=DISTRICT').then((d) => setDistricts(d.units || []));
  };
  useEffect(() => { load(); }, []);

  const upload = async (e) => {
    e.preventDefault();
    if (!file) return notify('Select a photo or video file', true);
    const fd = new FormData();
    fd.append('file', file);
    Object.entries(uploadMeta).forEach(([k, v]) => { if (v) fd.append(k, v); });
    if (uploadMeta.district_unit_id) fd.append('org_unit_id', uploadMeta.district_unit_id);
    try {
      await apiFetch('/media/upload', { method: 'POST', body: fd });
      notify('Media uploaded & auto-linked across galleries!');
      setFile(null); setUploadMeta({ title: '', caption: '', district_unit_id: '', event_id: '', auto_approve: 'true' });
      load();
    } catch (err) { notify(err.message, true); }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch(`/media/${editItem.id}`, { method: 'PATCH', body: editItem });
      notify('Media item updated!');
      setEditItem(null);
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={upload} className="card grid gap-3 p-4 md:grid-cols-5">
        <input required type="file" accept="image/*,video/*" className="input md:col-span-2" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <input required placeholder="Title *" className="input" value={uploadMeta.title} onChange={(e) => setUploadMeta({ ...uploadMeta, title: e.target.value })} />
        <select className="input" value={uploadMeta.district_unit_id} onChange={(e) => setUploadMeta({ ...uploadMeta, district_unit_id: e.target.value })}>
          <option value="">District</option>
          {districts.map((d) => <option key={d.id} value={d.id}>{d.name_hi}</option>)}
        </select>
        <button type="submit" className="btn-primary text-xs"><Upload className="h-3.5 w-3.5" /> Upload</button>
        <select className="input md:col-span-2" value={uploadMeta.event_id} onChange={(e) => setUploadMeta({ ...uploadMeta, event_id: e.target.value })}>
          <option value="">Link to Event (optional)</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title_hi}</option>)}
        </select>
        <input placeholder="Caption" className="input md:col-span-3" value={uploadMeta.caption} onChange={(e) => setUploadMeta({ ...uploadMeta, caption: e.target.value })} />
      </form>

      {editItem && (
        <form onSubmit={saveEdit} className="card border-[#EE6600] p-4 grid gap-3 md:grid-cols-4">
          <input required className="input" value={editItem.title || ''} onChange={(e) => setEditItem({ ...editItem, title: e.target.value })} placeholder="Title" />
          <input className="input md:col-span-2" value={editItem.caption || ''} onChange={(e) => setEditItem({ ...editItem, caption: e.target.value })} placeholder="Caption" />
          <select className="input" value={editItem.approval_status} onChange={(e) => setEditItem({ ...editItem, approval_status: e.target.value })}>
            <option>APPROVED</option><option>PENDING</option><option>REJECTED</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={Boolean(editItem.is_public)} onChange={(e) => setEditItem({ ...editItem, is_public: e.target.checked ? 1 : 0 })} /> Publicly Visible
          </label>
          <div className="flex gap-2 md:col-span-3">
            <button type="submit" className="btn-primary !py-1.5 text-xs">Save Changes</button>
            <button type="button" onClick={() => setEditItem(null)} className="btn-outline !py-1.5 text-xs">Cancel</button>
          </div>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {assets.map((m) => (
          <div key={m.id} className="card overflow-hidden">
            <img src={m.file_url} alt={m.title} className="h-44 w-full object-cover" />
            <div className="p-3.5 text-xs space-y-2">
              <div className="font-bold text-[#4A0B13]">{m.title}</div>
              <div className="text-[11px] text-[#6E4938]">{m.caption}</div>
              <div className="flex items-center justify-between">
                <span className={`badge ${m.approval_status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{m.approval_status}</span>
                <span className="text-[10px] text-[#7E4D37]">{m.is_public ? 'Public' : 'Hidden'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {m.approval_status !== 'APPROVED' && (
                  <button onClick={() => apiFetch(`/media/${m.id}/approve`, { method: 'POST', body: { approval_status: 'APPROVED' } }).then(() => { notify('Approved! Live across galleries.'); load(); })} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white">Approve</button>
                )}
                <button onClick={() => setEditItem({ ...m })} className="rounded bg-[#FEF4DC] px-2 py-1 text-[10px] font-semibold text-[#4A0B13]">Edit</button>
                <button onClick={() => { if (confirm('Delete this media item?')) apiFetch(`/media/${m.id}`, { method: 'DELETE' }).then(() => { notify('Deleted'); load(); }); }} className="rounded bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700">Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== TAB 5: NEWS & PRESS CRUD ==================== */
function NewsCmsTab({ notify }) {
  const [articles, setArticles] = useState([]);
  const blank = { id: null, category: 'NEWS', title_en: '', title_hi: '', summary: '', body: '', cover_image_url: '', is_featured: 0, is_published: 1 };
  const [form, setForm] = useState(blank);

  const load = () => apiFetch('/news?include_unpublished=true').then((d) => setArticles(d.articles || []));
  useEffect(() => { load(); }, []);

  const uploadCover = async (file) => {
    if (!file) return;
    const url = await uploadCmsImage(file);
    setForm((f) => ({ ...f, cover_image_url: url }));
    notify('Cover image uploaded!');
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      if (form.id) await apiFetch(`/news/${form.id}`, { method: 'PUT', body: form });
      else await apiFetch('/news', { method: 'POST', body: form });
      notify(form.id ? 'Article updated!' : 'Article published!');
      setForm(blank);
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="card space-y-3 p-5">
        <h3 suppressHydrationWarning className="text-sm font-extrabold text-[#4A0B13]">{form.id ? `Edit Article #${form.id}` : 'Publish News / Press Release'}</h3>
        <div className="grid gap-3 md:grid-cols-3">
          <input required placeholder="Headline (English)" className="input" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
          <input required placeholder="शीर्षक (हिन्दी)" className="input" value={form.title_hi} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} />
          <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            <option>NEWS</option><option>PRESS_RELEASE</option><option>EVENT_REPORT</option><option>ACTIVITY</option>
          </select>
          <input placeholder="Summary" className="input md:col-span-2" value={form.summary || ''} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
          <label className="btn-outline cursor-pointer !py-2 text-xs">
            <Upload className="h-3.5 w-3.5" /> Cover Photo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadCover(e.target.files?.[0])} />
          </label>
        </div>
        <textarea required rows={3} placeholder="Full article body..." className="input" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.is_featured)} onChange={(e) => setForm({ ...form, is_featured: e.target.checked ? 1 : 0 })} /> Featured</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(form.is_published)} onChange={(e) => setForm({ ...form, is_published: e.target.checked ? 1 : 0 })} /> Published</label>
          <button type="submit" className="btn-primary text-xs"><Save className="h-3.5 w-3.5" /> {form.id ? 'Update Article' : 'Publish'}</button>
          {form.id && <button type="button" onClick={() => setForm(blank)} className="btn-outline text-xs">Cancel</button>}
        </div>
      </form>

      <div className="space-y-2">
        {articles.map((a) => (
          <div key={a.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div className="flex items-center gap-3">
              {a.cover_image_url && <img src={a.cover_image_url} alt={a.title_en} className="h-12 w-16 rounded object-cover" />}
              <div>
                <div className="font-bold text-[#4A0B13]">{a.title_hi}</div>
                <div className="text-[11px] text-[#7E4D37]">{a.category} • {a.is_published ? 'Published' : 'Draft'}</div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setForm({ ...a })} className="rounded bg-[#FEF4DC] px-2.5 py-1 font-semibold text-[#4A0B13]">Edit</button>
              <button onClick={() => { if (confirm('Delete article?')) apiFetch(`/news/${a.id}`, { method: 'DELETE' }).then(() => { notify('Deleted'); load(); }); }} className="rounded bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== TAB 6: NOTICES CRUD ==================== */
function NoticesCmsTab({ notify }) {
  const [notices, setNotices] = useState([]);
  const blank = { id: null, notice_type: 'NATIONAL', priority: 'HIGH', title_en: '', title_hi: '', body: '', is_archived: 0 };
  const [form, setForm] = useState(blank);

  const load = () => apiFetch('/notices?archived=true').then((d) => setNotices(d.notices || []));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      if (form.id) await apiFetch(`/notices/${form.id}`, { method: 'PUT', body: form });
      else await apiFetch('/notices', { method: 'POST', body: form });
      notify(form.id ? 'Notice updated!' : 'Notice published!');
      setForm(blank);
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="card space-y-3 p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <select className="input" value={form.notice_type} onChange={(e) => setForm({ ...form, notice_type: e.target.value })}>
            <option>NATIONAL</option><option>STATE</option><option>DISTRICT</option><option>MEETING</option><option>APPOINTMENT</option><option>EMERGENCY</option>
          </select>
          <select className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            <option>NORMAL</option><option>HIGH</option><option>URGENT</option>
          </select>
          <input required placeholder="Title (EN)" className="input" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
          <input required placeholder="शीर्षक (HI)" className="input" value={form.title_hi} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} />
        </div>
        <textarea required rows={3} placeholder="Notice content..." className="input" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        <div className="flex gap-3">
          <button type="submit" className="btn-primary text-xs"><Save className="h-3.5 w-3.5" /> {form.id ? 'Update Notice' : 'Publish Notice'}</button>
          {form.id && <button type="button" onClick={() => setForm(blank)} className="btn-outline text-xs">Cancel</button>}
        </div>
      </form>

      <div className="space-y-2">
        {notices.map((n) => (
          <div key={n.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
            <div>
              <span className="badge mr-1.5 bg-[#FEF4DC] text-[#4A0B13]">{n.notice_type}</span>
              <span className="badge bg-amber-100 text-amber-800">{n.priority}</span>
              <div className="mt-1 font-bold text-[#4A0B13]">{n.title_hi} ({n.title_en})</div>
              <div className="text-[#6E4938]">{n.body}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setForm({ ...n })} className="rounded bg-[#FEF4DC] px-2.5 py-1 font-semibold text-[#4A0B13]">Edit</button>
              <button onClick={() => { if (confirm('Delete notice?')) apiFetch(`/notices/${n.id}`, { method: 'DELETE' }).then(() => { notify('Deleted'); load(); }); }} className="rounded bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== TAB 7: SUPER ADMIN DELEGATION ==================== */
function AccessDelegationTab({ notify }) {
  const [users, setUsers] = useState([]);
  const load = () => apiFetch('/cms/editors').then((d) => setUsers(d.users || [])).catch((e) => notify(e.message, true));
  useEffect(() => { load(); }, []);

  const permCols = [
    ['can_branding', 'Branding'],
    ['can_pages', 'Pages'],
    ['can_events', 'Events'],
    ['can_media', 'Media'],
    ['can_news', 'News'],
    ['can_notices', 'Notices'],
  ];

  const togglePerm = async (u, key) => {
    const payload = {
      user_id: u.id,
      can_branding: u.can_branding,
      can_pages: u.can_pages,
      can_events: u.can_events,
      can_media: u.can_media,
      can_news: u.can_news,
      can_notices: u.can_notices,
      [key]: u[key] ? 0 : 1,
    };
    try {
      await apiFetch('/cms/editors/assign', { method: 'POST', body: payload });
      notify(`Updated CMS access for ${u.full_name}`);
      load();
    } catch (err) { notify(err.message, true); }
  };

  const revokeAll = async (u) => {
    try {
      await apiFetch(`/cms/editors/${u.id}`, { method: 'DELETE' });
      notify(`Revoked all delegated CMS rights from ${u.full_name}`);
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#C8A15A] bg-[#FFF9EB] p-4 text-xs text-[#4A0B13]">
        <strong>Super Admin Delegation Control:</strong> जिस भी यूज़र को नीचे किसी भी बॉक्स पर टिक देंगे, वह लॉगिन करके <strong>केवल वही</strong> वेबसाइट अनुभाग (Branding / Pages / Events / Media / News / Notices) एडिट कर पाएगा। कभी भी 1 क्लिक में अधिकार वापस ले सकते हैं।
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#4A0B13] text-[#FFF4DC]">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Role</th>
              {permCols.map(([k, label]) => <th key={k} className="p-3 text-center">{label}</th>)}
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2BB80]/35">
            {users.map((u) => {
              const isSuperRow = String(u.roles || '').includes('SUPER_ADMIN');
              const hasAny = permCols.some(([k]) => Boolean(u[k]));
              return (
                <tr key={u.id} className="hover:bg-[#FFF6E0]/60">
                  <td className="p-3">
                    <div className="font-bold text-[#4A0B13]">{u.full_name}</div>
                    <div className="font-mono text-[10px] text-[#7E4D37]">{u.mobile}</div>
                  </td>
                  <td className="p-3"><span className="badge bg-[#FEF4DC] text-[#4A0B13] text-[10px]">{u.roles}</span></td>
                  {permCols.map(([k]) => (
                    <td key={k} className="p-3 text-center">
                      {isSuperRow ? (
                        <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" title="Super Admin always has full access" />
                      ) : (
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-[#EE6600] cursor-pointer"
                          checked={Boolean(u[k])}
                          onChange={() => togglePerm(u, k)}
                        />
                      )}
                    </td>
                  ))}
                  <td className="p-3">
                    {isSuperRow ? (
                      <span className="text-[10px] font-bold text-emerald-700">ALL RIGHTS</span>
                    ) : hasAny ? (
                      <button onClick={() => revokeAll(u)} className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700 hover:bg-rose-100">
                        <XCircle className="h-3 w-3" /> Revoke
                      </button>
                    ) : (
                      <span className="text-[10px] text-slate-400">No CMS Access</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
