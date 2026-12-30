const NAVBAR_PAGES = [
  {
    page_key: 'PAGE_HOME',
    href: '/',
    nav_en: 'Home',
    nav_hi: 'होम',
    title_en: 'Shiv Rashtra Sena',
    title_hi: 'शिव राष्ट्र सेना',
    content_en: 'Connecting National HQ down to State, District, Assembly, Mandal, Ward & Gram Panchayat with Digital Membership, QR ID Cards, Appointments, Vacancies, AI Voice Calling, WhatsApp Automation, RSVP, QR Attendance, and Central Media Gallery.',
    content_hi: 'राष्ट्रीय मुख्यालय से लेकर प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक सदस्यता, डिजिटल आईडी कार्ड, नियुक्तियाँ, रिक्त पद, AI Voice Calling, WhatsApp Automation, RSVP, QR उपस्थिति एवं केंद्रीय मीडिया गैलरी — सब कुछ एक ही सुरक्षित प्लेटफॉर्म पर।',
  },
  {
    page_key: 'PAGE_ABOUT',
    href: '/about',
    nav_en: 'About',
    nav_hi: 'संगठन परिचय',
    title_en: 'About Shiv Rashtra Sena',
    title_hi: 'शिव राष्ट्र सेना का परिचय',
    content_en: 'A disciplined, transparent, service-driven social organization connecting dedicated workers across India—from National Headquarters down to every Ward and Gram Panchayat through one unified digital platform.',
    content_hi: 'राष्ट्रीय मुख्यालय से प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक समर्पित कार्यकर्ताओं को जोड़ने वाला एक पारदर्शी, अनुशासित एवं सेवा-समर्पित सामाजिक संगठन।',
  },
  {
    page_key: 'PAGE_DIRECTORY',
    href: '/directory',
    nav_en: 'Directory',
    nav_hi: 'संगठन ढाँचा',
    title_en: 'Organization & Leadership Directory',
    title_hi: 'संगठन निर्देशिका एवं पदाधिकारी सूची',
    content_en: 'Drill down interactively from National HQ through State, District, Assembly, Mandal, Ward & Gram Panchayat—view verified office bearers, seat vacancies, and active members.',
    content_hi: 'राष्ट्रीय मुख्यालय से प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक सभी पदाधिकारियों, रिक्त पदों एवं सक्रिय सदस्यों की सत्यापित जानकारी।',
  },
  {
    page_key: 'PAGE_EVENTS',
    href: '/events',
    nav_en: 'Events',
    nav_hi: 'कार्यक्रम',
    title_en: 'Upcoming Events & Meetings',
    title_hi: 'आगामी कार्यक्रम एवं संगठनात्मक बैठकें',
    content_en: 'RSVP intent and actual venue QR attendance are tracked separately. Non-attendance is never used automatically for disciplinary action.',
    content_hi: 'RSVP पुष्टि और कार्यक्रम स्थल की वास्तविक QR उपस्थिति अलग-अलग रिकॉर्ड की जाती है। किसी सदस्य की अनुपस्थिति स्वतः अनुशासनात्मक कार्रवाई का आधार नहीं बनाई जाती।',
  },
  {
    page_key: 'PAGE_GALLERY',
    href: '/gallery',
    nav_en: 'Gallery',
    nav_hi: 'गैलरी',
    title_en: 'Central Media Gallery',
    title_hi: 'केंद्रीय मीडिया गैलरी',
    content_en: 'Single-Upload, Multi-Level Gallery: Photos & videos uploaded once and approved by Admin automatically appear across Event, District, State & National galleries with SHA-256 duplicate protection.',
    content_hi: 'एक बार अपलोड और एडमिन स्वीकृति के बाद कार्यक्रम की फोटो एवं वीडियो स्वतः जिला, प्रदेश एवं राष्ट्रीय गैलरी में प्रदर्शित होते हैं।',
  },
  {
    page_key: 'PAGE_NEWS',
    href: '/news',
    nav_en: 'News',
    nav_hi: 'समाचार',
    title_en: 'News, Press Releases & Reports',
    title_hi: 'समाचार, प्रेस विज्ञप्ति एवं कार्यक्रम रिपोर्ट',
    content_en: 'Latest organizational updates, official press releases, event summaries, and grassroots social activity reports.',
    content_hi: 'संगठन के नवीनतम समाचार, आधिकारिक प्रेस विज्ञप्तियाँ, कार्यक्रम रिपोर्ट एवं सामाजिक गतिविधियाँ।',
  },
  {
    page_key: 'PAGE_MEMBERSHIP',
    href: '/membership',
    nav_en: 'Membership',
    nav_hi: 'सदस्यता',
    title_en: 'Open Membership System',
    title_hi: 'ऑनलाइन सदस्यता प्रणाली',
    content_en: 'Free Temporary Membership with mandatory Mobile OTP verification → Final Permanent Membership approved exclusively by National Head Office.',
    content_hi: 'मोबाइल OTP सत्यापन के साथ निःशुल्क अस्थायी सदस्यता और राष्ट्रीय मुख्यालय स्वीकृति से स्थायी QR डिजिटल आईडी कार्ड।',
  },
  {
    page_key: 'PAGE_SERVICES',
    href: '/services',
    nav_en: 'Help & Grievance',
    nav_hi: 'सेवा एवं शिकायत',
    title_en: 'Social Service, Grievance & Suggestions',
    title_hi: 'सामाजिक सेवा, शिकायत एवं सुझाव पोर्टल',
    content_en: 'Submit public assistance requests, complaints or suggestions and track status online.',
    content_hi: 'रक्तदान, चिकित्सा, शिक्षा, आपातकालीन सहायता अनुरोध, शिकायत एवं सुझाव दर्ज करें और ऑनलाइन स्थिति ट्रैक करें।',
  },
  {
    page_key: 'PAGE_CIVIC',
    href: '/civic',
    nav_en: 'Civic Portal',
    nav_hi: 'जन संवाद',
    title_en: 'Public Leadership & Civic Portal',
    title_hi: 'सार्वजनिक नेतृत्व एवं नागरिक सहभागिता पोर्टल',
    content_en: 'Dedicated civic engagement & Jan Samasya portal operating on an isolated database separate from organizational membership.',
    content_hi: 'सार्वजनिक नेतृत्व, सामाजिक कार्य अभिलेखागार एवं जन समस्या निवारण हेतु पृथक नागरिक सहभागिता पोर्टल।',
  },
];

const INNER_PAGES = [
  {
    page_key: 'PAGE_NEWS_DETAIL',
    href: '/news/gorakhpur-seva-campaign',
    route_label: '/news/[slug]',
    nav_en: 'News Detail Page',
    nav_hi: 'समाचार विवरण पेज',
    title_en: 'Join Shiv Rashtra Sena Today',
    title_hi: 'शिव राष्ट्र सेना के डिजिटल परिवार से जुड़ें',
    content_en: 'Apply free with Mobile OTP verification and receive your instant QR Digital ID Card.',
    content_hi: 'मोबाइल OTP सत्यापन के साथ निःशुल्क अस्थायी सदस्यता लें और QR डिजिटल आईडी कार्ड प्राप्त करें।',
  },
  {
    page_key: 'PAGE_PRIVACY',
    href: '/privacy',
    route_label: '/privacy',
    nav_en: 'Privacy & Terms Page',
    nav_hi: 'गोपनीयता एवं नियम पेज',
    title_en: 'Privacy Policy & Terms',
    title_hi: 'गोपनीयता नीति एवं नियम शर्तें',
    content_en: 'Official data protection policy, user consent framework, and terms of service for Shiv Rashtra Sena.',
    content_hi: 'शिव राष्ट्र सेना की आधिकारिक डेटा संरक्षण नीति, सहमति नियम एवं उपयोग की शर्तें।',
  },
  {
    page_key: 'PAGE_LOGIN',
    href: '/login',
    route_label: '/login',
    nav_en: 'Login Portal Page',
    nav_hi: 'लॉगिन पोर्टल पेज',
    title_en: 'Portal Sign In',
    title_hi: 'पोर्टल लॉगिन',
    content_en: 'Sign in with password or Mobile OTP to access Member Dashboard or Admin Panel.',
    content_hi: 'सदस्य डैशबोर्ड या एडमिन पैनल के लिए पासवर्ड अथवा मोबाइल OTP से लॉगिन करें।',
  },
  {
    page_key: 'PAGE_MEMBER',
    href: '/member',
    route_label: '/member',
    nav_en: 'Member Portal Page',
    nav_hi: 'सदस्य डैशबोर्ड पेज',
    title_en: 'Please Login for Member Dashboard',
    title_hi: 'कृपया सदस्य डैशबोर्ड के लिए लॉगिन करें',
    content_en: 'View your Digital QR ID Card, notices, appointments, vacancies, event RSVP & group chat.',
    content_hi: 'अपना डिजिटल QR आईडी कार्ड, नोटिस, नियुक्तियाँ, रिक्त पद, कार्यक्रम RSVP एवं ग्रुप चैट देखें।',
  },
  {
    page_key: 'PAGE_VERIFY',
    href: '/verify/DEMO-QR-VERIFY-001',
    route_label: '/verify/[token]',
    nav_en: 'QR Verification Page',
    nav_hi: 'QR सत्यापन पेज',
    title_en: 'Official QR Verification',
    title_hi: 'शिव राष्ट्र सेना — अधिकृत QR सत्यापन',
    content_en: 'Official Digital Credential Verification',
    content_hi: 'आधिकारिक डिजिटल पहचान एवं नियुक्ति पत्र सत्यापन',
  },
];

const NAVBAR_PAGE_KEYS = NAVBAR_PAGES.map((p) => p.page_key);
const INNER_PAGE_KEYS = INNER_PAGES.map((p) => p.page_key);

function ensureNavbarPagesSeeded(core) {
  for (const p of [...NAVBAR_PAGES, ...INNER_PAGES]) {
    core.run(
      `INSERT OR IGNORE INTO cms_pages (page_key, title_en, title_hi, content_en, content_hi)
       VALUES (?, ?, ?, ?, ?)`,
      [p.page_key, p.title_en, p.title_hi, p.content_en, p.content_hi]
    );
  }
  const existingNav = core.get(`SELECT setting_value FROM system_settings WHERE setting_key = 'nav_menu_json'`);
  if (!existingNav) {
    const defaultMenu = NAVBAR_PAGES.map((p) => ({
      page_key: p.page_key,
      href: p.href,
      label_en: p.nav_en,
      label_hi: p.nav_hi,
      visible: true,
    }));
    core.run(
      `INSERT OR IGNORE INTO system_settings (setting_key, setting_group, setting_value, description)
       VALUES ('nav_menu_json', 'WEBSITE', ?, 'Navbar menu labels & visibility managed via CMS Panel')`,
      [JSON.stringify(defaultMenu)]
    );
  }
}

module.exports = { NAVBAR_PAGES, NAVBAR_PAGE_KEYS, INNER_PAGES, INNER_PAGE_KEYS, ensureNavbarPagesSeeded };
