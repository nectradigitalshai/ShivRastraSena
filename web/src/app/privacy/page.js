'use client';
import { useEffect, useState } from 'react';
import { ShieldCheck, FileText } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';

export default function PrivacyPage() {
  const { lang, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_PRIVACY;
  const [privacy, setPrivacy] = useState(null);
  const [terms, setTerms] = useState(null);

  useEffect(() => {
    apiFetch('/cms/PRIVACY_POLICY').then((d) => setPrivacy(d.page)).catch(() => {});
    apiFetch('/cms/TERMS').then((d) => setTerms(d.page)).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div className="card-ornate p-6 md:p-8">
        <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#C8A15A] bg-[#FEF4DC] px-3 py-1 text-[11px] font-bold text-[#4A0B13]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#C24B00]" />
          DPDP & Consent-First Policy
        </span>
        <h1 suppressHydrationWarning className="text-3xl font-extrabold text-[#4A0B13]">
          {lang === 'hi'
            ? (pageMeta?.title_hi || 'गोपनीयता नीति एवं नियम शर्तें')
            : (pageMeta?.title_en || 'Privacy Policy & Terms')}
        </h1>
        {(pageMeta?.content_hi || pageMeta?.content_en) && (
          <p className="mt-2 text-sm text-[#5E3A30]">
            {lang === 'hi' ? pageMeta.content_hi : pageMeta.content_en}
          </p>
        )}
      </div>
      <div className="srs-3d-subcard p-6 md:p-8">
        <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
          <ShieldCheck className="h-5 w-5 text-[#C24B00]" />
          {lang === 'hi' ? (privacy?.title_hi || 'गोपनीयता एवं डेटा संरक्षण नीति') : (privacy?.title_en || 'Privacy & Data Protection Policy')}
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#4F322B]">{lang === 'hi' ? privacy?.content_hi : privacy?.content_en}</p>
        <p className="mt-2 text-xs leading-relaxed text-[#7E4D37]">{lang === 'hi' ? privacy?.content_en : privacy?.content_hi}</p>
      </div>
      <div className="srs-3d-subcard p-6 md:p-8">
        <h2 suppressHydrationWarning className="flex items-center gap-2 text-xl font-extrabold text-[#4A0B13]">
          <FileText className="h-5 w-5 text-[#C24B00]" />
          {lang === 'hi' ? (terms?.title_hi || 'नियम एवं शर्तें') : (terms?.title_en || 'Terms & Conditions')}
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#4F322B]">{lang === 'hi' ? terms?.content_hi : terms?.content_en}</p>
        <p className="mt-2 text-xs leading-relaxed text-[#7E4D37]">{lang === 'hi' ? terms?.content_en : terms?.content_hi}</p>
      </div>
    </div>
  );
}
