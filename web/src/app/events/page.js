'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, Clock, MapPin, Users, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import Card3D from '@/components/Card3D';

export default function EventsPage() {
  const { lang, user, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_EVENTS;
  const [events, setEvents] = useState([]);
  const [reasons, setReasons] = useState([]);
  const [selectedEv, setSelectedEv] = useState(null);
  const [declineReason, setDeclineReason] = useState('TRAVELING');
  const [declineNotes, setDeclineNotes] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    apiFetch('/events?public_only=true').then((d) => setEvents(d.events || [])).catch(() => {});
    apiFetch('/events/meta/decline-reasons').then((d) => setReasons(d.reasons || [])).catch(() => {});
  }, []);

  const submitRsvp = async (eventId, status) => {
    setMsg('');
    try {
      await apiFetch(`/events/${eventId}/rsvp`, {
        method: 'POST',
        body: { response_status: status, decline_reason_code: status === 'NOT_ATTENDING' ? declineReason : null, decline_notes: declineNotes, channel: 'WEB' },
      });
      setMsg(lang === 'hi' ? 'आपकी उपस्थिति की पुष्टि दर्ज कर ली गई है!' : 'Your RSVP response has been recorded!');
      setSelectedEv(null);
      setDeclineNotes('');
      apiFetch('/events?public_only=true').then((d) => setEvents(d.events || []));
    } catch (e) {
      setMsg(`Error: ${e.message}`);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10">
      <section className="card-ornate p-6 md:p-8">
        <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C8A15A] bg-gradient-to-r from-[#FFF6E0] to-[#F5DC9B] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#4A0B13]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#8A5D19]" />
          {lang === 'hi' ? 'कार्यक्रम, RSVP एवं QR उपस्थिति' : 'EVENTS, RSVP & QR ATTENDANCE'}
        </span>
        <h1 suppressHydrationWarning className="text-3xl font-extrabold leading-tight md:text-4xl">
          <span className="srs-title-gradient">
            {lang === 'hi'
              ? (pageMeta?.title_hi || 'आगामी कार्यक्रम एवं संगठनात्मक बैठकें')
              : (pageMeta?.title_en || 'Upcoming Events & Meetings')}
          </span>
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[#5E3A30]">
          {lang === 'hi'
            ? (pageMeta?.content_hi || 'RSVP पुष्टि और कार्यक्रम स्थल की वास्तविक QR उपस्थिति अलग-अलग रिकॉर्ड की जाती है। किसी सदस्य की अनुपस्थिति स्वतः अनुशासनात्मक कार्रवाई का आधार नहीं बनाई जाती।')
            : (pageMeta?.content_en || 'RSVP intent and actual venue QR attendance are tracked separately. Non-attendance is never used automatically for disciplinary action.')}
        </p>
      </section>

      {msg && <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{msg}</div>}

      <div className="grid gap-6 md:grid-cols-2">
        {events.map((ev) => (
          <Card3D key={ev.id} ornate={false} maxTilt={5} className="group h-full overflow-hidden border border-[#DFC48D]">
            <div className="flex h-full flex-col">
            <div className="relative h-56 w-full shrink-0 overflow-hidden bg-[#31050A]">
              {ev.poster_url && (
                <img
                  src={ev.poster_url}
                  alt={ev.title_en}
                  className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#31050A]/80 via-[#31050A]/15 to-transparent" />
              <span className="absolute left-3.5 top-3.5 rounded-full border border-[#E2BB80]/80 bg-[#3A070E]/85 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D696] backdrop-blur-sm">
                {ev.event_type.replace('_', ' ')}
              </span>
              <span className="absolute right-3.5 top-3.5 rounded-full bg-emerald-600/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                {ev.status}
              </span>
              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-xs font-semibold text-white">
                <span className="rounded-full bg-gradient-to-r from-[#FF7E14] to-[#DE5500] px-3 py-0.5 shadow">
                  {ev.event_date}
                </span>
                <span className="rounded-full border border-white/30 bg-black/35 px-3 py-0.5 backdrop-blur-sm">
                  {ev.district_hi || ev.state_hi}
                </span>
              </div>
            </div>

            <div className="flex flex-1 flex-col p-6">
              <h2 suppressHydrationWarning className="text-xl font-extrabold text-[#4A0B13]">
                {lang === 'hi' ? ev.title_hi : ev.title_en}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5E3A30]">{ev.objective}</p>

              <div className="mt-4 space-y-1.5 text-xs text-[#4F322B]">
                <div className="flex items-center gap-2"><Calendar className="h-3.5 w-3.5 text-[#C24B00]" /> {ev.event_date}</div>
                <div className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-[#C24B00]" /> {ev.start_time} – {ev.end_time || 'Onwards'}</div>
                <div className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-[#C24B00]" /> {ev.venue_name}</div>
                {ev.chief_guest && <div><strong className="text-[#4A0B13]">Chief Guest / मुख्य अतिथि:</strong> {ev.chief_guest}</div>}
                {ev.google_maps_url && (
                  <a href={ev.google_maps_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-[#C24B00] hover:underline">
                    Open in Google Maps <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-[#E2BB80]/55 bg-[#FFF9EB] p-3 text-center text-xs">
                <div><div className="text-base font-extrabold text-[#4A0B13]">{ev.total_invited}</div><div className="text-[10px] font-medium text-[#7E4D37]">Invited</div></div>
                <div><div className="text-base font-extrabold text-emerald-700">{ev.rsvp_attending}</div><div className="text-[10px] font-medium text-[#7E4D37]">RSVP Yes</div></div>
                <div><div className="text-base font-extrabold text-[#C24B00]">{ev.actual_attendance}</div><div className="text-[10px] font-medium text-[#7E4D37]">QR Attended</div></div>
              </div>

              <div className="mt-auto pt-4">
                {user ? (
                  <div className="space-y-2 border-t border-[#E2BB80]/45 pt-4">
                    <div className="text-xs font-bold text-[#4A0B13]">Confirm Attendance (RSVP):</div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => submitRsvp(ev.id, 'ATTENDING')} className="btn-primary !py-1.5 text-xs">
                        <CheckCircle2 className="h-3.5 w-3.5" /> उपस्थित रहूँगा
                      </button>
                      <button onClick={() => setSelectedEv(ev.id)} className="btn-outline !py-1.5 text-xs">
                        नहीं आ पाऊँगा
                      </button>
                      <button onClick={() => submitRsvp(ev.id, 'NOT_SURE')} className="btn-outline !py-1.5 text-xs">
                        निश्चित नहीं हूँ
                      </button>
                    </div>

                    {selectedEv === ev.id && (
                      <div className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
                        <label className="block text-xs font-semibold text-amber-900">कारण चुनें / Select Reason:</label>
                        <select value={declineReason} onChange={(e) => setDeclineReason(e.target.value)} className="input">
                          {reasons.map((r) => (
                            <option key={r.code} value={r.code}>{lang === 'hi' ? r.hi : r.en}</option>
                          ))}
                        </select>
                        <input value={declineNotes} onChange={(e) => setDeclineNotes(e.target.value)} placeholder="अतिरिक्त जानकारी (वैकल्पिक)" className="input" />
                        <button onClick={() => submitRsvp(ev.id, 'NOT_ATTENDING')} className="btn-navy !py-1.5 text-xs">Submit Reason</button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between border-t border-[#E2BB80]/45 pt-3 text-xs text-[#6E4938]">
                    <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-[#C24B00]" /> Login to submit RSVP or QR check-in</span>
                    <Link href="/login" className="font-bold text-[#C24B00] hover:underline">Login →</Link>
                  </div>
                )}
              </div>
            </div>
            </div>
          </Card3D>
        ))}
      </div>
    </div>
  );
}
