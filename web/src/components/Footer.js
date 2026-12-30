'use client';
import Link from 'next/link';
import { Phone, Mail, MapPin } from 'lucide-react';
import { useApp } from '@/lib/context';

export default function Footer() {
  const { lang, t, siteSettings } = useApp();
  const isHi = lang === 'hi';
  const address = siteSettings.contact_address || (isHi ? 'राष्ट्रीय मुख्यालय, नई दिल्ली, भारत' : 'National Head Office, New Delhi, India');
  const phone = siteSettings.contact_phone || '+91-11-4000-0001';
  const email = siteSettings.contact_email || 'contact@shivrashtrasena.org';
  const tagline = isHi ? t.tagline : (siteSettings.tagline || t.tagline);
  const copyright = isHi
    ? 'शिव राष्ट्र सेना • सर्वाधिकार सुरक्षित • ऑनलाइन भुगतान वर्तमान में बंद (संरचना तैयार) • संपूर्ण स्वामित्व संगठन के पास सुरक्षित'
    : (siteSettings.footer_copyright || 'Shiv Rashtra Sena • All Rights Reserved • Online Payment Disabled (Architecture Ready) • Complete Source Ownership Retained by Organization');
  return (
    <footer className="no-print mt-16 border-t-2 border-[#C8A15A]/75 bg-gradient-to-b from-[#4A0B13] to-[#2B0409] text-[#F2E3C9]">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0">
          <div className="mb-3 flex items-center gap-2.5">
            <img src="/logo.webp" alt="Shiv Rashtra Sena Logo" className="h-11 w-11 object-contain drop-shadow" />
            <span className="text-lg font-extrabold text-[#FFF4DC]">{t.brand}</span>
          </div>
          <p className="text-xs leading-relaxed text-[#E2CFAF]">
            {isHi
              ? `${tagline}। राष्ट्रीय मुख्यालय से प्रदेश, जिला, विधानसभा, मंडल, वार्ड एवं ग्राम पंचायत स्तर तक।`
              : `${tagline}. National Head Office down to State, District, Assembly, Mandal, Ward & Gram Panchayat.`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
            {siteSettings.social_facebook && <a href={siteSettings.social_facebook} target="_blank" rel="noreferrer" className="rounded border border-[#C8A15A]/40 px-2 py-0.5 hover:bg-white/10">Facebook</a>}
            {siteSettings.social_instagram && <a href={siteSettings.social_instagram} target="_blank" rel="noreferrer" className="rounded border border-[#C8A15A]/40 px-2 py-0.5 hover:bg-white/10">Instagram</a>}
            {siteSettings.social_youtube && <a href={siteSettings.social_youtube} target="_blank" rel="noreferrer" className="rounded border border-[#C8A15A]/40 px-2 py-0.5 hover:bg-white/10">YouTube</a>}
            {siteSettings.social_x && <a href={siteSettings.social_x} target="_blank" rel="noreferrer" className="rounded border border-[#C8A15A]/40 px-2 py-0.5 hover:bg-white/10">X</a>}
          </div>
        </div>

        <div>
          <h4 suppressHydrationWarning className="mb-3 text-sm font-bold text-[#F5D696]">{isHi ? 'त्वरित लिंक' : 'Quick Links'}</h4>
          <ul className="space-y-1.5 text-xs">
            <li><Link href="/about" className="hover:text-[#FF9E44]">{isHi ? 'संगठन परिचय एवं संविधान' : 'About & Constitution'}</Link></li>
            <li><Link href="/directory" className="hover:text-[#FF9E44]">{isHi ? 'संगठन निर्देशिका' : 'Organization Directory'}</Link></li>
            <li><Link href="/membership" className="hover:text-[#FF9E44]">{isHi ? 'ऑनलाइन सदस्यता' : 'Online Membership'}</Link></li>
            <li><Link href="/gallery" className="hover:text-[#FF9E44]">{isHi ? 'केंद्रीय मीडिया गैलरी' : 'Central Media Gallery'}</Link></li>
          </ul>
        </div>

        <div>
          <h4 suppressHydrationWarning className="mb-3 text-sm font-bold text-[#F5D696]">{isHi ? 'जन सेवा पोर्टल' : 'Public Portals'}</h4>
          <ul className="space-y-1.5 text-xs">
            <li><Link href="/events" className="hover:text-[#FF9E44]">{isHi ? 'आगामी कार्यक्रम' : 'Upcoming Events'}</Link></li>
            <li><Link href="/services" className="hover:text-[#FF9E44]">{isHi ? 'सामाजिक सेवा एवं शिकायत' : 'Social Service & Complaints'}</Link></li>
            <li><Link href="/civic" className="hover:text-[#FF9E44]">{isHi ? 'जन संवाद पोर्टल (पृथक डेटाबेस)' : 'Civic Engagement (Isolated DB)'}</Link></li>
            <li><Link href="/privacy" className="hover:text-[#FF9E44]">{isHi ? 'गोपनीयता नीति एवं शर्तें' : 'Privacy Policy & Terms'}</Link></li>
          </ul>
        </div>

        <div>
          <h4 suppressHydrationWarning className="mb-3 text-sm font-bold text-[#F5D696]">{isHi ? 'संपर्क सूत्र' : 'Contact'}</h4>
          <ul className="space-y-2 text-xs text-[#E2CFAF]">
            <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-3.5 w-3.5 text-[#FD7102]" /> {address}</li>
            <li className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-[#FD7102]" /> {phone}</li>
            <li className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[#FD7102]" /> <span className="notranslate" translate="no">{email}</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#C8A15A]/25 py-4 text-center text-[11px] text-[#D7BA8B]">
        © {new Date().getFullYear()} {copyright}
      </div>
    </footer>
  );
}
