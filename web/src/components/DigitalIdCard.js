'use client';
import { useEffect, useState } from 'react';
import { Printer, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';

export default function DigitalIdCard({ card }) {
  const [qrDataUrl, setQrDataUrl] = useState(null);

  useEffect(() => {
    if (!card?.qr_token) return;
    apiFetch(`/cards/qr/${card.qr_token}`)
      .then((d) => setQrDataUrl(d.dataUrl))
      .catch(() => {});
  }, [card?.qr_token]);

  if (!card) return null;

  const isTemp = card.member_tier === 'TEMPORARY' || card.card_type === 'TEMP_ID_CARD';
  const isCert = card.card_type === 'FINAL_CERTIFICATE';

  return (
    <div className="w-full max-w-md">
      <div
        className={`relative overflow-hidden rounded-2xl border-2 p-5 shadow-lg ${
          isTemp
            ? 'border-[#C8A15A] bg-gradient-to-br from-[#FFFAEE] via-[#FFFDF7] to-[#FEEECA] text-[#31050A]'
            : 'border-[#E2BB80] bg-gradient-to-br from-[#4A0B13] via-[#64131E] to-[#31050A] text-white'
        }`}
      >
        <div className={`mb-3 flex items-center justify-between border-b pb-2.5 ${isTemp ? 'border-amber-300' : 'border-navy-700'}`}>
          <div className="flex items-center gap-2">
            <img src="/logo.webp" alt="Shiv Rashtra Sena" className="h-10 w-10 object-contain drop-shadow" />
            <div>
              <div className={`text-sm font-extrabold ${isTemp ? 'text-navy-900' : 'text-amber-300'}`}>शिव राष्ट्र सेना</div>
              <div className="text-[10px] font-semibold tracking-wider opacity-80">SHIV RASHTRA SENA</div>
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
              isTemp ? 'bg-amber-200 text-amber-900' : isCert ? 'bg-amber-400 text-navy-950' : 'bg-emerald-500 text-white'
            }`}
          >
            {isTemp ? 'TEMPORARY' : isCert ? 'CERTIFICATE' : 'FINAL MEMBER'}
          </span>
        </div>

        <div className="flex flex-col-reverse items-center gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 w-full space-y-1.5 break-words text-xs sm:w-auto">
            <div className={`text-lg font-extrabold leading-tight ${isTemp ? 'text-navy-900' : 'text-white'}`}>
              {card.holder_name}
            </div>
            <div className={`font-semibold ${isTemp ? 'text-amber-800' : 'text-saffron-400'}`}>
              {card.designation_snapshot}
            </div>
            <div className="opacity-85">
              <span className="font-semibold">ID:</span> {card.card_number}
            </div>
            <div className="opacity-85">
              <span className="font-semibold">Unit:</span> {card.org_unit_snapshot}
            </div>
            <div className="opacity-80">
              <span className="font-semibold">Issued:</span> {String(card.issued_at || '').slice(0, 10)}
              {card.valid_until ? ` • Valid: ${card.valid_until}` : ''}
            </div>
            {card.is_revoked ? (
              <div className="mt-1 inline-block rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">REVOKED</div>
            ) : (
              <div className={`mt-1 inline-block rounded px-2 py-0.5 text-[10px] font-bold ${isTemp ? 'bg-amber-100 text-amber-900' : 'bg-emerald-900/60 text-emerald-300'}`}>
                {isTemp ? 'PENDING HEAD OFFICE APPROVAL' : 'VERIFIED ACTIVE'}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-center">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Verification QR" className="h-24 w-24 rounded-lg bg-white p-1 shadow" />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-lg bg-white/80 text-[10px] text-slate-500">QR...</div>
            )}
            <span className="mt-1 text-[9px] opacity-75">Scan to Verify</span>
          </div>
        </div>
      </div>

      <div className="no-print mt-2 flex flex-wrap gap-2">
        <Link href={`/verify/${card.qr_token}`} className="btn-outline !py-1.5 text-xs">
          <ExternalLink className="h-3.5 w-3.5" /> Verify Public Link
        </Link>
        <button onClick={() => window.print()} className="btn-outline !py-1.5 text-xs">
          <Printer className="h-3.5 w-3.5" /> Print Card
        </button>
        {(isCert || card.card_type === 'APPOINTMENT_LETTER') && (
          <a href={`/api/v1/cards/${card.id}/certificate-pdf`} target="_blank" rel="noreferrer" className="btn-primary !py-1.5 text-xs">
            PDF Download
          </a>
        )}
      </div>
    </div>
  );
}
