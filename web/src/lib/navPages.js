export const DEFAULT_NAV_PAGES = [
  { page_key: 'PAGE_HOME', href: '/', label_en: 'Home', label_hi: 'होम', visible: true },
  { page_key: 'PAGE_ABOUT', href: '/about', label_en: 'About', label_hi: 'संगठन परिचय', visible: true },
  { page_key: 'PAGE_DIRECTORY', href: '/directory', label_en: 'Directory', label_hi: 'संगठन ढाँचा', visible: true },
  { page_key: 'PAGE_EVENTS', href: '/events', label_en: 'Events', label_hi: 'कार्यक्रम', visible: true },
  { page_key: 'PAGE_GALLERY', href: '/gallery', label_en: 'Gallery', label_hi: 'गैलरी', visible: true },
  { page_key: 'PAGE_NEWS', href: '/news', label_en: 'News', label_hi: 'समाचार', visible: true },
  { page_key: 'PAGE_MEMBERSHIP', href: '/membership', label_en: 'Membership', label_hi: 'सदस्यता', visible: true },
  { page_key: 'PAGE_SERVICES', href: '/services', label_en: 'Help & Grievance', label_hi: 'सेवा एवं शिकायत', visible: true },
  { page_key: 'PAGE_CIVIC', href: '/civic', label_en: 'Civic Portal', label_hi: 'जन संवाद', visible: true },
];

export const DEFAULT_INNER_PAGES = [
  { page_key: 'PAGE_NEWS_DETAIL', href: '/news/gorakhpur-seva-campaign', route_label: '/news/[slug]', label_en: 'News Detail Page', label_hi: 'समाचार विवरण पेज', jumpTab: 'news' },
  { page_key: 'PAGE_PRIVACY', href: '/privacy', route_label: '/privacy', label_en: 'Privacy & Terms Page', label_hi: 'गोपनीयता एवं नियम पेज' },
  { page_key: 'PAGE_LOGIN', href: '/login', route_label: '/login', label_en: 'Login Portal Page', label_hi: 'लॉगिन पोर्टल पेज' },
  { page_key: 'PAGE_MEMBER', href: '/member', route_label: '/member', label_en: 'Member Portal Page', label_hi: 'सदस्य डैशबोर्ड पेज' },
  { page_key: 'PAGE_VERIFY', href: '/verify/DEMO-QR-VERIFY-001', route_label: '/verify/[token]', label_en: 'QR Verification Page', label_hi: 'QR सत्यापन पेज' },
];

export const NAV_PAGE_BY_KEY = Object.fromEntries(DEFAULT_NAV_PAGES.map((p) => [p.page_key, p]));
export const INNER_PAGE_BY_KEY = Object.fromEntries(DEFAULT_INNER_PAGES.map((p) => [p.page_key, p]));

export const CHARTER_PROTECTED_KEYS = new Set([
  'HOME_PRESIDENT_MSG', 'HISTORY', 'IDEOLOGY', 'CONSTITUTION', 'PRIVACY_POLICY', 'TERMS',
]);

export const PROTECTED_PAGE_KEYS = new Set([
  ...CHARTER_PROTECTED_KEYS,
  ...DEFAULT_NAV_PAGES.map((p) => p.page_key),
  ...DEFAULT_INNER_PAGES.map((p) => p.page_key),
]);

/**
 * Parses live `nav_menu_json` from system_settings, merged safely over defaults
 * so missing keys or invalid JSON never break the navbar.
 */
export function resolveNavMenu(siteSettings = {}) {
  let overrides = [];
  const raw = siteSettings?.nav_menu_json;
  if (raw) {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed)) overrides = parsed;
    } catch {
      overrides = [];
    }
  }
  const byKey = new Map(overrides.map((item) => [item?.page_key, item]));
  return DEFAULT_NAV_PAGES.map((def) => {
    const ov = byKey.get(def.page_key);
    if (!ov) return { ...def };
    return {
      page_key: def.page_key,
      href: def.href,
      label_en: String(ov.label_en || def.label_en),
      label_hi: String(ov.label_hi || def.label_hi),
      visible: ov.visible !== false,
    };
  });
}
