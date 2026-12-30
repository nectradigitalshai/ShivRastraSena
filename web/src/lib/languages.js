// All 22 Scheduled Languages of India + English + key State/UT regional languages
// Covers every single State (28) and Union Territory (8) of India.

export const INDIAN_LANGUAGES = [
  { code: 'hi', short: 'हिं', native: 'हिन्दी', name: 'Hindi', states: 'Uttar Pradesh, Bihar, Madhya Pradesh, Rajasthan, Haryana, Uttarakhand, Jharkhand, Chhattisgarh, Himachal Pradesh, Delhi, Chandigarh, Andaman & Nicobar', gtCode: 'hi' },
  { code: 'en', short: 'EN', native: 'English', name: 'English', states: 'All India, Nagaland, Meghalaya, Arunachal Pradesh, Mizoram, Chandigarh', gtCode: 'en' },
  { code: 'mr', short: 'मरा', native: 'मराठी', name: 'Marathi', states: 'Maharashtra, Goa, Dadra & Nagar Haveli', gtCode: 'mr' },
  { code: 'bn', short: 'বাং', native: 'বাংলা', name: 'Bengali', states: 'West Bengal, Tripura, Assam (Barak Valley), Andaman & Nicobar', gtCode: 'bn' },
  { code: 'te', short: 'తె', native: 'తెలుగు', name: 'Telugu', states: 'Andhra Pradesh, Telangana, Puducherry (Yanam)', gtCode: 'te' },
  { code: 'ta', short: 'தமி', native: 'தமிழ்', name: 'Tamil', states: 'Tamil Nadu, Puducherry, Andaman & Nicobar', gtCode: 'ta' },
  { code: 'gu', short: 'ગુ', native: 'ગુજરાતી', name: 'Gujarati', states: 'Gujarat, Dadra & Nagar Haveli and Daman & Diu', gtCode: 'gu' },
  { code: 'kn', short: 'ಕ', native: 'ಕನ್ನಡ', name: 'Kannada', states: 'Karnataka', gtCode: 'kn' },
  { code: 'ml', short: 'മ', native: 'മലയാളം', name: 'Malayalam', states: 'Kerala, Lakshadweep, Puducherry (Mahe)', gtCode: 'ml' },
  { code: 'pa', short: 'ਪੰ', native: 'ਪੰਜਾਬੀ', name: 'Punjabi', states: 'Punjab, Chandigarh, Delhi, Haryana', gtCode: 'pa' },
  { code: 'or', short: 'ଓଡ଼ି', native: 'ଓଡ଼ିଆ', name: 'Odia', states: 'Odisha', gtCode: 'or' },
  { code: 'as', short: 'অস', native: 'অসমীয়া', name: 'Assamese', states: 'Assam', gtCode: 'as' },
  { code: 'ur', short: 'اردو', native: 'اردو', name: 'Urdu', states: 'Jammu & Kashmir, Telangana, Uttar Pradesh, Bihar, Delhi', gtCode: 'ur', rtl: true },
  { code: 'mai', short: 'मैथ', native: 'मैथिली', name: 'Maithili', states: 'Bihar, Jharkhand', gtCode: 'mai' },
  { code: 'ne', short: 'नेपा', native: 'नेपाली', name: 'Nepali', states: 'Sikkim, West Bengal (Darjeeling), Assam', gtCode: 'ne' },
  { code: 'kok', short: 'कों', native: 'कोंकणी', name: 'Konkani', states: 'Goa, Maharashtra, Karnataka', gtCode: 'kok', altGtCodes: ['gom'] },
  { code: 'sa', short: 'संस्कृ', native: 'संस्कृतम्', name: 'Sanskrit', states: 'Uttarakhand, Himachal Pradesh', gtCode: 'sa' },
  { code: 'doi', short: 'डोग', native: 'डोगरी', name: 'Dogri', states: 'Jammu & Kashmir (Jammu), Himachal Pradesh', gtCode: 'doi' },
  { code: 'ks', short: 'کٲشُ', native: 'کٲشُر / कॉशुर', name: 'Kashmiri', states: 'Jammu & Kashmir', gtCode: 'ks', rtl: true },
  { code: 'sd', short: 'सिंधी', native: 'सिंधी / سنڌي', name: 'Sindhi', states: 'Gujarat, Maharashtra, Rajasthan', gtCode: 'sd', rtl: true },
  { code: 'mni', short: 'মৈতৈ', native: 'মৈতৈলোন্ (Manipuri)', name: 'Manipuri (Meitei)', states: 'Manipur', gtCode: 'mni-Mtei' },
  { code: 'brx', short: 'बड़ो', native: 'बड़ो (Bodo)', name: 'Bodo', states: 'Assam (Bodoland)', gtCode: 'brx' },
  { code: 'sat', short: 'ᱥᱟᱱ', native: 'ᱥᱟᱱᱛᱟᱲᱤ (Santali)', name: 'Santali', states: 'Jharkhand, Odisha, West Bengal, Bihar', gtCode: 'sat', altGtCodes: ['sat-Latn'] },
  { code: 'lus', short: 'Mizo', native: 'Mizo ṭawng', name: 'Mizo', states: 'Mizoram', gtCode: 'lus' },
  { code: 'kha', short: 'Khasi', native: 'Ka Ktien Khasi', name: 'Khasi', states: 'Meghalaya', gtCode: 'kha' },
  { code: 'bo', short: 'ལད', native: 'लद्दाखी / བོད་ཡིག', name: 'Ladakhi (Bhoti)', states: 'Ladakh', gtCode: 'bo' },
];

export const VALID_LANG_CODES = new Set(INDIAN_LANGUAGES.map((l) => l.code));

export function getLangMeta(code) {
  return INDIAN_LANGUAGES.find((l) => l.code === code) || INDIAN_LANGUAGES[0];
}

// Instant native Navbar & Core UI dictionary (zero-latency switch + fallback if offline)
export const LANGUAGE_DICT = {
  hi: {
    brand: 'शिव राष्ट्र सेना',
    tagline: 'एक संगठन – एक डिजिटल प्लेटफॉर्म',
    home: 'होम', about: 'संगठन परिचय', directory: 'संगठन ढाँचा', events: 'कार्यक्रम',
    gallery: 'गैलरी', news: 'समाचार', membership: 'सदस्यता', services: 'सेवा एवं शिकायत',
    civic: 'जन संवाद', login: 'लॉगिन', memberPortal: 'सदस्य डैशबोर्ड', adminPanel: 'एडमिन पैनल',
    logout: 'लॉगआउट', joinFree: 'निःशुल्क सदस्य बनें', viewOrg: 'अपना संगठन देखें',
  },
  en: {
    brand: 'Shiv Rashtra Sena',
    tagline: 'ONE ORGANIZATION – ONE DIGITAL PLATFORM',
    home: 'Home', about: 'About', directory: 'Directory', events: 'Events',
    gallery: 'Gallery', news: 'News', membership: 'Membership', services: 'Help & Grievance',
    civic: 'Civic Portal', login: 'Login', memberPortal: 'Member Portal', adminPanel: 'Admin Panel',
    logout: 'Logout', joinFree: 'Join Free (Temp)', viewOrg: 'My Organization',
  },
  mr: {
    brand: 'शिव राष्ट्र सेना',
    tagline: 'एक संघटना – एक डिजिटल प्लॅटफॉर्म',
    home: 'मुख्यपृष्ठ', about: 'संघटनेबद्दल', directory: 'संघटना रचना', events: 'कार्यक्रम',
    gallery: 'गॅलरी', news: 'बातम्या', membership: 'सदस्यत्व', services: 'सेवा व तक्रार',
    civic: 'नागरी पोर्टल', login: 'लॉगिन', memberPortal: 'सदस्य पोर्टल', adminPanel: 'अ‍ॅडमिन पॅनल',
    logout: 'लॉगआउट', joinFree: 'मोफत सदस्य व्हा', viewOrg: 'माझी संघटना',
  },
  bn: {
    brand: 'শিব রাষ্ট্র সেনা',
    tagline: 'এক সংগঠন – এক ডিজিটাল প্ল্যাটফর্ম',
    home: 'হোম', about: 'পরিচিতি', directory: 'সংগঠন কাঠামো', events: 'অনুষ্ঠান',
    gallery: 'গ্যালারি', news: 'সংবাদ', membership: 'সদস্যপদ', services: 'সেবা ও অভিযোগ',
    civic: 'নাগরিক পোর্টাল', login: 'লগইন', memberPortal: 'সদস্য পোর্টাল', adminPanel: 'অ্যাডমিন প্যানেল',
    logout: 'লগআউট', joinFree: 'বিনামূল্যে সদস্য হোন', viewOrg: 'আমার সংগঠন',
  },
  te: {
    brand: 'శివ రాష్ట్ర సేన',
    tagline: 'ఒక సంస్థ – ఒక డిజిటల్ ప్లాట్‌ఫారమ్',
    home: 'హోమ్', about: 'గురించి', directory: 'సంస్థ నిర్మాణం', events: 'కార్యక్రమాలు',
    gallery: 'గ్యాలరీ', news: 'వార్తలు', membership: 'సభ్యత్వం', services: 'సేవ & ఫిర్యాదు',
    civic: 'పౌర పోర్టల్', login: 'లాగిన్', memberPortal: 'సభ్య పోర్టల్', adminPanel: 'అడ్మిన్ ప్యానెల్',
    logout: 'లాగౌట్', joinFree: 'ఉచిత సభ్యత్వం', viewOrg: 'నా సంస్థ',
  },
  ta: {
    brand: 'சிவ ராஷ்டிர சேனா',
    tagline: 'ஒரு அமைப்பு – ஒரு டிஜிட்டல் தளம்',
    home: 'முகப்பு', about: 'எங்களைப் பற்றி', directory: 'அமைப்பு கட்டமைப்பு', events: 'நிகழ்வுகள்',
    gallery: 'புகைப்படங்கள்', news: 'செய்திகள்', membership: 'உறுப்பினர்', services: 'சேவை & புகார்',
    civic: 'குடிமக்கள் தளம்', login: 'உள்நுழைக', memberPortal: 'உறுப்பினர் பக்கம்', adminPanel: 'நிர்வாக பலகை',
    logout: 'வெளியேறு', joinFree: 'இலவச உறுப்பினர்', viewOrg: 'எனது அமைப்பு',
  },
  gu: {
    brand: 'શિવ રાષ્ટ્ર સેના',
    tagline: 'એક સંગઠન – એક ડિજિટલ પ્લેટફોર્મ',
    home: 'હોમ', about: 'પરિચય', directory: 'સંગઠન માળખું', events: 'કાર્યક્રમો',
    gallery: 'ગેલેરી', news: 'સમાચાર', membership: 'સભ્યપદ', services: 'સેવા અને ફરિયાદ',
    civic: 'નાગરિક પોર્ટલ', login: 'લોગિન', memberPortal: 'સભ્ય પોર્ટલ', adminPanel: 'એડમિન પેનલ',
    logout: 'લોગઆઉટ', joinFree: 'મફત સભ્ય બનો', viewOrg: 'મારું સંગઠન',
  },
  kn: {
    brand: 'ಶಿವ ರಾಷ್ಟ್ರ ಸೇನಾ',
    tagline: 'ಒಂದು ಸಂಘಟನೆ – ಒಂದು ಡಿಜಿಟಲ್ ವೇದಿಕೆ',
    home: 'ಮುಖಪುಟ', about: 'ಪರಿಚಯ', directory: 'ಸಂಘಟನಾ ರಚನೆ', events: 'ಕಾರ್ಯಕ್ರಮಗಳು',
    gallery: 'ಗ್ಯಾಲರಿ', news: 'ಸುದ್ದಿಗಳು', membership: 'ಸದಸ್ಯತ್ವ', services: 'ಸೇವೆ ಮತ್ತು ದೂರು',
    civic: 'ನಾಗರಿಕ ಪೋರ್ಟಲ್', login: 'ಲಾಗಿನ್', memberPortal: 'ಸದಸ್ಯ ಪೋರ್ಟಲ್', adminPanel: 'ಅಡ್ಮಿನ್ ಪ್ಯಾನೆಲ್',
    logout: 'ಲಾಗ್‌ಔಟ್', joinFree: 'ಉಚಿತ ಸದಸ್ಯತ್ವ', viewOrg: 'ನನ್ನ ಸಂಘಟನೆ',
  },
  ml: {
    brand: 'ശിവ രാഷ്ട്ര സേന',
    tagline: 'ഒരു സംഘടന – ഒരു ഡിജിറ്റൽ പ്ലാറ്റ്ഫോം',
    home: 'ഹോം', about: 'പരിചയം', directory: 'സംഘടനാ ഘടന', events: 'പരിപാടികൾ',
    gallery: 'ഗാലറി', news: 'വാർത്തകൾ', membership: 'അംഗത്വം', services: 'സേവനവും പരാതിയും',
    civic: 'പൗര പോർട്ടൽ', login: 'ലോഗിൻ', memberPortal: 'അംഗ പോർട്ടൽ', adminPanel: 'അഡ്മിൻ പാനൽ',
    logout: 'ലോഗൗട്ട്', joinFree: 'സൗജന്യ അംഗത്വം', viewOrg: 'എന്റെ സംഘടന',
  },
  pa: {
    brand: 'ਸ਼ਿਵ ਰਾਸ਼ਟਰ ਸੈਨਾ',
    tagline: 'ਇੱਕ ਸੰਗਠਨ – ਇੱਕ ਡਿਜੀਟਲ ਪਲੇਟਫਾਰਮ',
    home: 'ਹੋਮ', about: 'ਜਾਣ-ਪਛਾਣ', directory: 'ਸੰਗਠਨ ਢਾਂਚਾ', events: 'ਪ੍ਰੋਗਰਾਮ',
    gallery: 'ਗੈਲਰੀ', news: 'ਖਬਰਾਂ', membership: 'ਮੈਂਬਰਸ਼ਿਪ', services: 'ਸੇਵਾ ਤੇ ਸ਼ਿਕਾਇਤ',
    civic: 'ਨਾਗਰਿਕ ਪੋਰਟਲ', login: 'ਲੌਗਇਨ', memberPortal: 'ਮੈਂਬਰ ਪੋਰਟਲ', adminPanel: 'ਐਡਮਿਨ ਪੈਨਲ',
    logout: 'ਲੌਗਆਉਟ', joinFree: 'ਮੁਫ਼ਤ ਮੈਂਬਰ ਬਣੋ', viewOrg: 'ਮੇਰਾ ਸੰਗਠਨ',
  },
  or: {
    brand: 'ଶିବ ରାଷ୍ଟ୍ର ସେନା',
    tagline: 'ଏକ ସଂଗଠନ – ଏକ ଡିଜିଟାଲ୍ ପ୍ଲାଟଫର୍ମ',
    home: 'ହୋମ୍', about: 'ପରିଚୟ', directory: 'ସଂଗଠନ ଢାଞ୍ଚା', events: 'କାର୍ଯ୍ୟକ୍ରମ',
    gallery: 'ଗ୍ୟାଲେରୀ', news: 'ସମାଚାର', membership: 'ସଦସ୍ୟତା', services: 'ସେବା ଓ ଅଭିଯୋଗ',
    civic: 'ନାଗରିକ ପୋର୍ଟାଲ୍', login: 'ଲଗଇନ୍', memberPortal: 'ସଦସ୍ୟ ପୋର୍ଟାଲ୍', adminPanel: 'ଆଡମିନ୍ ପ୍ୟାନେଲ୍',
    logout: 'ଲଗଆଉଟ୍', joinFree: 'ମାଗଣା ସଦସ୍ୟ', viewOrg: 'ମୋ ସଂଗଠନ',
  },
  as: {
    brand: 'শিৱ ৰাষ্ট্ৰ সেনা',
    tagline: 'এক সংগঠন – এক ডিজিটেল প্লেটফৰ্ম',
    home: 'হোম', about: 'পৰিচয়', directory: 'সংগঠন গাঁথনি', events: 'অনুষ্ঠান',
    gallery: 'গেলাৰী', news: 'বাতৰি', membership: 'সদস্যতা', services: 'সেৱা আৰু অভিযোগ',
    civic: 'নাগৰিক পৰ্টেল', login: 'লগইন', memberPortal: 'সদস্য পৰ্টেল', adminPanel: 'এডমিন পেনেল',
    logout: 'লগআউট', joinFree: 'বিনামূলীয়া সদস্য', viewOrg: 'মোৰ সংগঠন',
  },
  ur: {
    brand: 'شیو راشٹر سینا',
    tagline: 'ایک تنظیم – ایک ڈیجیٹل پلیٹ فارم',
    home: 'ہوم', about: 'تعارف', directory: 'تنظیمی ڈھانچہ', events: 'پروگرام',
    gallery: 'گیلری', news: 'خبریں', membership: 'رکنیت', services: 'خدمت و شکایت',
    civic: 'عوامی پورٹل', login: 'لاگ ان', memberPortal: 'رکن پورٹل', adminPanel: 'ایڈمن پینل',
    logout: 'لاگ آؤٹ', joinFree: 'مفت رکن بنیں', viewOrg: 'میری تنظیم',
  },
  ne: {
    brand: 'शिव राष्ट्र सेना',
    tagline: 'एक संगठन – एक डिजिटल प्लेटफर्म',
    home: 'गृहपृष्ठ', about: 'परिचय', directory: 'संगठन संरचना', events: 'कार्यक्रम',
    gallery: 'ग्यालरी', news: 'समाचार', membership: 'सदस्यता', services: 'सेवा र गुनासो',
    civic: 'नागरिक पोर्टल', login: 'लगइन', memberPortal: 'सदस्य पोर्टल', adminPanel: 'एडमिन प्यानल',
    logout: 'लगआउट', joinFree: 'निःशुल्क सदस्य', viewOrg: 'मेरो संगठन',
  },
  mai: {
    brand: 'शिव राष्ट्र सेना',
    tagline: 'एक संगठन – एक डिजिटल प्लेटफॉर्म',
    home: 'होम', about: 'परिचय', directory: 'संगठन ढाँचा', events: 'कार्यक्रम',
    gallery: 'गैलरी', news: 'समाचार', membership: 'सदस्यता', services: 'सेवा आ शिकायत',
    civic: 'नागरिक पोर्टल', login: 'लॉगिन', memberPortal: 'सदस्य पोर्टल', adminPanel: 'एडमिन पैनल',
    logout: 'लॉगआउट', joinFree: 'निःशुल्क सदस्य बनू', viewOrg: 'अपन संगठन देखू',
  },
  sa: {
    brand: 'शिव राष्ट्र सेना',
    tagline: 'एकं संगठनम् – एकं डिजिटलमञ्चम्',
    home: 'मुख्यम्', about: 'परिचयः', directory: 'संगठनसंरचना', events: 'कार्यक्रमाः',
    gallery: 'चित्रवीथी', news: 'वार्ताः', membership: 'सदस्यता', services: 'सेवा एवं परिवादः',
    civic: 'नागरिकपटलम्', login: 'प्रवेशः', memberPortal: 'सदस्यपटलम्', adminPanel: 'प्रशासकपटलम्',
    logout: 'निर्गमः', joinFree: 'निःशुल्कसदस्यता', viewOrg: 'मम संगठनम्',
  },
  kok: {
    brand: 'शिव राष्ट्र सेना',
    tagline: 'एक संघटना – एक डिजिटल प्लॅटफॉर्म',
    home: 'मुखेलपान', about: 'संघटनेविशीं', directory: 'संघटना मांडणी', events: 'कार्यावळ',
    gallery: 'गॅलरी', news: 'बातम्यो', membership: 'सभासदत्व', services: 'सेवा आनी तक्रार',
    civic: 'नागरी पोर्टल', login: 'लॉगिन', memberPortal: 'सभासद पोर्टल', adminPanel: 'अ‍ॅडमिन पॅनल',
    logout: 'लॉगआउट', joinFree: 'फुकट सभासद जायात', viewOrg: 'म्हजी संघटना',
  },
  doi: {
    brand: 'शिव राष्ट्र सेना',
    tagline: 'इक्क संगठन – इक्क डिजिटल प्लेटफॉर्म',
    home: 'घर', about: 'पछान', directory: 'संगठन ढांचा', events: 'कार्यक्रम',
    gallery: 'गैलरी', news: 'खबरां', membership: 'मैंबरशिप', services: 'सेवा ते शकायत',
    civic: 'नागरिक पोर्टल', login: 'लॉगिन', memberPortal: 'मैंबर पोर्टल', adminPanel: 'एडमिन पैनल',
    logout: 'लॉगआउट', joinFree: 'मुफ्त मैंबर बनो', viewOrg: 'अपना संगठन दिक्खो',
  },
};

export function getDict(code) {
  return LANGUAGE_DICT[code] || LANGUAGE_DICT.en;
}
