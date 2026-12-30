'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  User, CreditCard, Briefcase, Bell, MessageCircle, Shield, Send, CheckCircle2, VolumeX, Flag
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import DigitalIdCard from '@/components/DigitalIdCard';

export default function MemberDashboardPage() {
  const { lang, user, authReady, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_MEMBER;
  const [tab, setTab] = useState('id');
  const [profile, setProfile] = useState(null);
  const [notices, setNotices] = useState([]);
  const [vacancies, setVacancies] = useState([]);
  const [myAppts, setMyAppts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [msg, setMsg] = useState('');
  const [qrInput, setQrInput] = useState('DEMO-EVT-QR-DEORIA-25DEC');
  const [events, setEvents] = useState([]);

  const loadAll = async () => {
    try {
      const [me, ntc, vac, ap, gr, ev] = await Promise.all([
        apiFetch('/auth/me'),
        apiFetch('/notices'),
        apiFetch('/appointments/vacancies/summary'),
        apiFetch('/appointments?mine=true'),
        apiFetch('/chat/groups'),
        apiFetch('/events'),
      ]);
      setProfile(me);
      setNotices(ntc.notices || []);
      setVacancies((vac.rows || []).filter((r) => r.vacant_count > 0));
      setMyAppts(ap.appointments || []);
      setGroups(gr.groups || []);
      setEvents(ev.events || []);
      if (gr.groups?.length && !activeGroup) setActiveGroup(gr.groups[0].id);
    } catch {}
  };

  useEffect(() => {
    if (authReady && user) loadAll();
  }, [authReady, user]);

  useEffect(() => {
    if (activeGroup) {
      apiFetch(`/chat/groups/${activeGroup}/messages`).then((d) => setMessages(d.messages || [])).catch(() => {});
    }
  }, [activeGroup]);

  if (!authReady) return <div className="p-10 text-center text-sm text-slate-500">Loading...</div>;
  if (!user) return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="card p-8">
        <h1 suppressHydrationWarning className="text-xl font-bold text-navy-900">
          {lang === 'hi'
            ? (pageMeta?.title_hi || 'कृपया सदस्य डैशबोर्ड के लिए लॉगिन करें')
            : (pageMeta?.title_en || 'Please Login for Member Dashboard')}
        </h1>
        {(pageMeta?.content_hi || pageMeta?.content_en) && (
          <p className="mt-2 text-xs text-slate-600">{lang === 'hi' ? pageMeta.content_hi : pageMeta.content_en}</p>
        )}
        <Link href="/login" className="btn-primary mt-4">Login Now</Link>
      </div>
    </div>
  );

  const sendChat = async (e) => {
    e.preventDefault();
    if (!chatText.trim() || !activeGroup) return;
    await apiFetch(`/chat/groups/${activeGroup}/messages`, { method: 'POST', body: { content_text: chatText } });
    setChatText('');
    const d = await apiFetch(`/chat/groups/${activeGroup}/messages`);
    setMessages(d.messages || []);
  };

  const toggleConsent = async (channel, granted, dnc) => {
    await apiFetch('/members/consents', {
      method: 'PUT',
      body: { consents: [{ consent_channel: channel, is_granted: granted, is_dnc: dnc }] },
    });
    setMsg(`Consent preference updated for ${channel}.`);
    loadAll();
  };

  const markNoticeRead = async (id) => {
    await apiFetch(`/notices/${id}/read`, { method: 'POST' });
    loadAll();
  };

  const applyForSeat = async (allocationId) => {
    try {
      const d = await apiFetch('/appointments/apply', {
        method: 'POST',
        body: { allocation_id: allocationId, statement_of_purpose: 'Applied from Member Dashboard' },
      });
      setMsg(`नियुक्ति आवेदन दर्ज! Application No: ${d.applicationNo}`);
    } catch (e) { setMsg(`Error: ${e.message}`); }
  };

  const doQrCheckin = async () => {
    if (!events[0]) return;
    try {
      await apiFetch(`/events/${events[0].id}/attendance/qr-checkin`, { method: 'POST', body: { qr_token: qrInput, checkin_method: 'VENUE_QR' } });
      setMsg('QR उपस्थिति सफलतापूर्वक दर्ज की गई! (Separate from RSVP)');
    } catch (e) { setMsg(`Error: ${e.message}`); }
  };

  const requestDeletion = async () => {
    const d = await apiFetch('/privacy/deletion-requests', { method: 'POST', body: { reason: 'User self-service DPDP request' } });
    setMsg(`Data deletion request submitted: ${d.requestNo}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-navy-900 to-navy-800 p-6 text-white">
        <div>
          <span className="badge mb-2 bg-saffron-600 text-white">{user.member_tier} MEMBER</span>
          <h1 suppressHydrationWarning className="text-2xl font-extrabold">{user.full_name}</h1>
          <p className="text-xs text-slate-300">Mobile: {user.mobile} • Role: {user.primary_role}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/directory" className="rounded-lg bg-white/15 px-4 py-2 text-xs font-semibold hover:bg-white/25">MY ORGANIZATION / अपना संगठन देखें</Link>
          <Link href="/events" className="rounded-lg bg-saffron-600 px-4 py-2 text-xs font-semibold hover:bg-saffron-700">Events & RSVP</Link>
        </div>
      </div>

      {msg && <div className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">{msg}</div>}

      <div className="mb-6 flex flex-wrap gap-2">
        {[
          ['id', 'Digital ID & Profile', CreditCard],
          ['appts', 'Appointments & Vacancies', Briefcase],
          ['notices', 'Notices', Bell],
          ['chat', 'Group Chat', MessageCircle],
          ['privacy', 'Consent, DNC & Privacy', Shield],
        ].map(([key, label, Icon]) => (
          <button key={key} onClick={() => setTab(key)} className={tab === key ? 'btn-navy !py-2 text-xs' : 'btn-outline !py-2 text-xs'}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'id' && profile && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {(profile.cards || []).map((c) => <DigitalIdCard key={c.id} card={c} />)}
          </div>
          <div className="card p-5">
            <h3 suppressHydrationWarning className="mb-3 flex items-center gap-2 text-sm font-bold text-navy-900"><CheckCircle2 className="h-4 w-4 text-saffron-600" /> Quick Venue QR Attendance Check-In</h3>
            <div className="flex flex-wrap gap-2">
              <input value={qrInput} onChange={(e) => setQrInput(e.target.value)} className="input max-w-sm" placeholder="Paste Event QR Token" />
              <button onClick={doQrCheckin} className="btn-primary !py-2 text-xs">Mark Actual QR Attendance</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'appts' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-5">
            <h3 suppressHydrationWarning className="mb-3 text-base font-bold text-navy-900">My Appointments / मेरी नियुक्तियाँ</h3>
            {myAppts.length === 0 ? <p className="text-xs text-slate-500">No active appointments.</p> : myAppts.map((a) => (
              <div key={a.id} className="mb-3 rounded-lg border p-3 text-xs">
                <div className="font-bold text-navy-900">{a.position_hi} ({a.position_en})</div>
                <div>{a.unit_hi} • {a.appointment_no}</div>
                <a href={`/api/v1/appointments/${a.id}/letter-pdf`} target="_blank" rel="noreferrer" className="mt-1 inline-block font-semibold text-saffron-600 hover:underline">Download Appointment Letter PDF →</a>
              </div>
            ))}
          </div>
          <div className="card p-5">
            <h3 suppressHydrationWarning className="mb-3 text-base font-bold text-navy-900">Apply for Vacant Positions / रिक्त पद</h3>
            <div className="space-y-2">
              {vacancies.map((v) => (
                <div key={v.allocation_id} className="flex items-center justify-between rounded-lg border p-3 text-xs">
                  <div>
                    <div className="font-bold text-navy-900">{v.position_hi} — {v.unit_name_hi}</div>
                    <div className="text-slate-500">Vacant: {v.vacant_count} / {v.approved_count}</div>
                  </div>
                  <button onClick={() => applyForSeat(v.allocation_id)} className="btn-primary !px-3 !py-1 text-xs">Apply</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'notices' && (
        <div className="space-y-3">
          {notices.map((n) => (
            <div key={n.id} className={`card p-4 ${n.is_read ? 'opacity-80' : 'border-l-4 border-l-saffron-600'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="badge bg-navy-900/10 text-navy-900">{n.notice_type}</span>
                  <span className="ml-2 badge bg-amber-100 text-amber-800">{n.priority}</span>
                  <h3 suppressHydrationWarning className="mt-2 text-sm font-bold text-navy-900">{n.title_hi} ({n.title_en})</h3>
                  <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                </div>
                {!n.is_read && <button onClick={() => markNoticeRead(n.id)} className="btn-outline !py-1 text-xs shrink-0">Mark Read</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'chat' && (
        <div className="card grid overflow-hidden md:grid-cols-12" style={{ minHeight: 420 }}>
          <div className="border-r bg-slate-50 p-3 md:col-span-4 space-y-1.5">
            {groups.map((g) => (
              <button
                key={g.id}
                onClick={() => setActiveGroup(g.id)}
                className={`w-full rounded-lg p-3 text-left text-xs ${activeGroup === g.id ? 'bg-navy-900 text-white' : 'bg-white border hover:bg-slate-100'}`}
              >
                <div className="font-bold">{g.name_hi}</div>
                <div className="opacity-75 text-[10px]">{g.group_type} • {g.message_count} msgs</div>
              </button>
            ))}
          </div>
          <div className="flex flex-col md:col-span-8">
            <div className="flex items-center justify-between border-b px-4 py-2.5 text-xs">
              <strong>{groups.find((g) => g.id === activeGroup)?.name_hi || 'Select Group'}</strong>
              <button onClick={() => apiFetch(`/chat/groups/${activeGroup}/mute`, { method: 'POST', body: { is_muted: true } }).then(() => setMsg('Notifications muted for group.'))} className="inline-flex items-center gap-1 text-slate-500 hover:text-navy-900">
                <VolumeX className="h-3.5 w-3.5" /> Mute
              </button>
            </div>
            <div className="flex-1 space-y-2.5 overflow-y-auto bg-slate-50/50 p-4 max-h-80">
              {messages.map((m) => (
                <div key={m.id} className={`rounded-xl p-3 text-xs max-w-[85%] ${m.sender_user_id === user.id ? 'ml-auto bg-navy-900 text-white' : 'bg-white border'}`}>
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span className="font-bold opacity-85">{m.sender_name}</span>
                    {m.sender_user_id !== user.id && (
                      <button title="Report Message" onClick={() => apiFetch(`/chat/messages/${m.id}/report`, { method: 'POST', body: { reason: 'Reported by member' } }).then(() => setMsg('Message reported to admin.'))}>
                        <Flag className="h-3 w-3 text-slate-400 hover:text-red-500" />
                      </button>
                    )}
                  </div>
                  <div>{m.content_text}</div>
                </div>
              ))}
            </div>
            <form onSubmit={sendChat} className="flex gap-2 border-t p-3">
              <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder="Type message / संदेश लिखें..." className="input" />
              <button type="submit" className="btn-primary !px-4"><Send className="h-4 w-4" /></button>
            </form>
          </div>
        </div>
      )}

      {tab === 'privacy' && profile && (
        <div className="card space-y-4 p-6">
          <h3 suppressHydrationWarning className="text-base font-bold text-navy-900">Consent, DNC & Data Privacy Controls (DPDP Compliant)</h3>
          <div className="space-y-2">
            {['AI_VOICE_CALL', 'WHATSAPP', 'SMS', 'PUBLIC_PHONE_DISPLAY'].map((ch) => {
              const row = (profile.consents || []).find((c) => c.consent_channel === ch);
              const granted = Boolean(row?.is_granted);
              const dnc = Boolean(row?.is_dnc);
              return (
                <div key={ch} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs">
                  <div>
                    <div className="font-bold text-navy-900">{ch}</div>
                    <div className="text-slate-500">Status: {dnc ? 'DNC BLOCKED' : granted ? 'GRANTED' : 'OPTED OUT'}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => toggleConsent(ch, true, false)} className={granted && !dnc ? 'btn-navy !py-1 text-xs' : 'btn-outline !py-1 text-xs'}>Allow / सहमति</button>
                    <button onClick={() => toggleConsent(ch, false, true)} className={dnc ? 'rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white' : 'btn-outline !py-1 text-xs'}>Opt-Out / DNC</button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="border-t pt-4">
            <button onClick={requestDeletion} className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100">
              Request Account / Data Deletion (DPDP Right to Erasure)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
