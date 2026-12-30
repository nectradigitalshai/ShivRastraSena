'use client';
import { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch, getStoredUser, getToken, setStoredUser, setToken } from './api';
import { VALID_LANG_CODES, getDict, getLangMeta } from './languages';

const AppContext = createContext(null);

function clearLeftoverGoogTransCookie() {
  if (typeof document === 'undefined') return;
  const expires = 'expires=Thu, 01 Jan 1970 00:00:00 UTC';
  const host = window.location.hostname;
  document.cookie = `googtrans=; ${expires}; path=/;`;
  if (host) {
    document.cookie = `googtrans=; ${expires}; path=/; domain=${host};`;
    document.cookie = `googtrans=; ${expires}; path=/; domain=.${host};`;
  }
}

export function AppProvider({ children }) {
  const [lang, setLangState] = useState('en');
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [siteSettings, setSiteSettings] = useState({});
  const [cmsPages, setCmsPages] = useState({});

  const refreshSiteSettings = () => {
    apiFetch('/cms/public-settings')
      .then((d) => setSiteSettings(d.settings || {}))
      .catch(() => {});
  };

  const refreshCmsPages = () => {
    apiFetch('/cms/pages')
      .then((d) => {
        const map = {};
        for (const p of d.pages || []) map[p.page_key] = p;
        setCmsPages(map);
      })
      .catch(() => {});
  };

  useEffect(() => {
    // Always clear any legacy Google Translate cookies so React DOM stays 100% pristine
    clearLeftoverGoogTransCookie();
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('srs_gt_active');

    const savedLang = localStorage.getItem('srs_lang');
    if (savedLang && VALID_LANG_CODES.has(savedLang)) {
      setLangState(savedLang);
      document.documentElement.lang = savedLang;
      document.documentElement.dir = getLangMeta(savedLang).rtl ? 'rtl' : 'ltr';
    } else {
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
    }
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('srs_admin_unlocked') === '1') {
      setAdminUnlocked(true);
    }
    const cached = getStoredUser();
    if (cached) setUser(cached);
    refreshSiteSettings();
    refreshCmsPages();

    if (getToken()) {
      apiFetch('/auth/me')
        .then((d) => {
          setUser(d.user);
          setStoredUser(d.user);
        })
        .catch(() => {
          setToken(null);
          setStoredUser(null);
          setUser(null);
        })
        .finally(() => setAuthReady(true));
    } else {
      setAuthReady(true);
    }
  }, []);

  const setLang = (next) => {
    if (!VALID_LANG_CODES.has(next)) return;
    localStorage.setItem('srs_lang', next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
      document.documentElement.dir = getLangMeta(next).rtl ? 'rtl' : 'ltr';
    }
    setLangState(next);
  };

  const unlockAdmin = () => {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('srs_admin_unlocked', '1');
    setAdminUnlocked(true);
  };

  const lockAdmin = () => {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('srs_admin_unlocked');
    setAdminUnlocked(false);
  };

  const loginSuccess = (token, userData) => {
    setToken(token);
    setStoredUser(userData);
    setUser(userData);
  };

  const logout = async () => {
    try { await apiFetch('/auth/logout', { method: 'POST' }); } catch {}
    setToken(null);
    setStoredUser(null);
    setUser(null);
    lockAdmin();
  };

  const isAdmin = Boolean(
    user?.has_cms_access ||
    user?.roles?.some((r) =>
      ['SUPER_ADMIN', 'NATIONAL_ADMIN', 'STATE_ADMIN', 'DISTRICT_ADMIN', 'ASSEMBLY_ADMIN', 'MANDAL_ADMIN', 'WARD_ADMIN', 'MEDIA_INCHARGE', 'CMS_EDITOR'].includes(r)
    )
  );

  return (
    <AppContext.Provider value={{ lang, setLang, t: getDict(lang), user, authReady, isAdmin, adminUnlocked, unlockAdmin, lockAdmin, loginSuccess, logout, siteSettings, refreshSiteSettings, cmsPages, refreshCmsPages }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
