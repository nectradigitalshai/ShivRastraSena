'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CheckCircle2, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';

export default function VerifyQrPage() {
  const { token } = useParams();
  const { lang, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_VERIFY;
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    apiFetch(`/cards/verify/${token}`)
      .then(setResult)
      .catch((e) => setError(e.message));
  }, [token]);

  return (
    <div className="mx-auto max-w-xl px-4 py-14">
      <div className="srs-3d-form-shell overflow-hidden">
        <div className="srs-3d-form-crown" />
        <div className="bg-gradient-to-br from-[#4A0B13] via-[#5E111B] to-[#31050A] p-7 text-center text-[#FFF4DC]">
          <img src="/logo.webp" alt="Shiv Rashtra Sena" className="mx-auto mb-3 h-16 w-16 object-contain drop-shadow" />
          <h1 suppressHydrationWarning className="text-xl font-extrabold">
            {lang === 'hi'
              ? (pageMeta?.title_hi || 'शिव राष्ट्र सेना — अधिकृत QR सत्यापन')
              : (pageMeta?.title_en || 'Official QR Verification')}
          </h1>
          <p className="mt-1 text-xs text-[#F5D696]">
            {lang === 'hi'
              ? (pageMeta?.content_hi || 'आधिकारिक डिजिटल पहचान एवं नियुक्ति पत्र सत्यापन')
              : (pageMeta?.content_en || 'Official Digital Credential Verification')}
          </p>
        </div>

        <div className="p-6 md:p-8">
          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 p-5 text-center">
              <XCircle className="mx-auto mb-2 h-10 w-10 text-red-600" />
              <div className="font-bold text-red-800">{error}</div>
            </div>
          )}

          {result && (
            <div>
              <div className={`mb-5 flex items-center justify-center gap-2 rounded-xl p-4 text-sm font-bold ${result.valid ? 'border border-emerald-300 bg-emerald-50 text-emerald-800' : 'border border-red-300 bg-red-50 text-red-800'}`}>
                {result.valid ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
                {result.valid ? 'VERIFIED & VALID / यह रिकॉर्ड पूर्णतः वैध एवं सत्यापित है' : 'INVALID OR REVOKED / अमान्य या निरस्त'}
              </div>

              <dl className="divide-y divide-[#E2BB80]/40 text-sm">
                <div className="flex justify-between py-2.5"><dt className="text-[#7E4D37]">Credential Type</dt><dd className="font-bold text-[#4A0B13]">{result.kind}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-[#7E4D37]">Reference Number</dt><dd className="font-mono font-bold text-[#4A0B13]">{result.number}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-[#7E4D37]">Holder Name</dt><dd className="font-extrabold text-[#4A0B13]">{result.holderName}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-[#7E4D37]">Designation / Tier</dt><dd className="text-right font-bold text-[#C24B00]">{result.designation}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-[#7E4D37]">Organization Unit</dt><dd className="text-right font-semibold text-[#4F322B]">{result.orgUnit}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-[#7E4D37]">Issued On</dt><dd className="text-[#4F322B]">{String(result.issuedAt || '').slice(0, 10)}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-[#7E4D37]">Valid Until</dt><dd className="text-[#4F322B]">{result.validUntil || 'Active / सक्रिय'}</dd></div>
              </dl>
            </div>
          )}

          {!result && !error && <div className="py-8 text-center text-sm text-[#7E4D37]">Verifying QR credential...</div>}
        </div>
      </div>
    </div>
  );
}
