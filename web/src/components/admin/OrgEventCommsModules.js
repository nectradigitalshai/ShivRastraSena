'use client';
import { useEffect, useState } from 'react';
import { PhoneCall, MessageSquare, Download, CheckCircle2, RefreshCw } from 'lucide-react';
import { apiFetch, exportUrl } from '@/lib/api';

export function AppointmentsModule({ notify }) {
  const [appts, setAppts] = useState([]);
  const [apps, setApps] = useState([]);
  const [vacancies, setVacancies] = useState([]);
  const [form, setForm] = useState({ allocation_id: '', holder_name: '', holder_mobile: '', tenure_end: '2029-01-19', show_phone_publicly: true });

  const load = () => {
    apiFetch('/appointments').then((d) => setAppts(d.appointments || [])).catch(() => {});
    apiFetch('/appointments/applications').then((d) => setApps(d.applications || [])).catch(() => {});
    apiFetch('/appointments/vacancies/summary').then((d) => setVacancies(d.rows || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const createAppt = async (e) => {
    e.preventDefault();
    try {
      const d = await apiFetch('/appointments', { method: 'POST', body: form });
      notify(`Appointment Issued! No: ${d.appointmentNo} (Slot #${d.seatSlotNo})`);
      setForm({ allocation_id: '', holder_name: '', holder_mobile: '', tenure_end: '2029-01-19', show_phone_publicly: true });
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={createAppt} className="card grid gap-3 p-4 md:grid-cols-5">
        <select required className="input md:col-span-2" value={form.allocation_id} onChange={(e) => setForm({ ...form, allocation_id: e.target.value })}>
          <option value="">Select Position Seat (Unit + Post)</option>
          {vacancies.map((v) => (
            <option key={v.allocation_id} value={v.allocation_id}>
              {v.unit_name_hi} — {v.position_hi} ({v.vacant_count} Vacant)
            </option>
          ))}
        </select>
        <input required placeholder="Appointee Name" className="input" value={form.holder_name} onChange={(e) => setForm({ ...form, holder_name: e.target.value })} />
        <input required placeholder="Mobile" className="input" value={form.holder_mobile} onChange={(e) => setForm({ ...form, holder_mobile: e.target.value })} />
        <button type="submit" className="btn-primary text-xs">Issue Appointment</button>
      </form>

      {apps.length > 0 && (
        <div className="card p-4">
          <h4 suppressHydrationWarning className="mb-2 text-xs font-bold text-navy-900">Pending Online Appointment Applications ({apps.length})</h4>
          <div className="space-y-2 text-xs">
            {apps.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between rounded border p-2.5">
                <div><strong>{a.applicant_name}</strong> ({a.applicant_mobile}) applied for <strong>{a.position_hi}</strong> — {a.unit_hi}</div>
                <span className="badge bg-amber-100 text-amber-800">{a.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50"><tr><th className="p-3">Appt No</th><th className="p-3">Holder</th><th className="p-3">Position</th><th className="p-3">Unit</th><th className="p-3">Status</th><th className="p-3">Letter & QR</th></tr></thead>
          <tbody className="divide-y">
            {appts.map((a) => (
              <tr key={a.id}>
                <td className="p-3 font-mono">{a.appointment_no}</td>
                <td className="p-3 font-semibold text-navy-900">{a.holder_name}</td>
                <td className="p-3">{a.position_hi}</td>
                <td className="p-3">{a.unit_name_hi}</td>
                <td className="p-3"><span className={`badge ${a.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>{a.status}</span></td>
                <td className="p-3 flex gap-2">
                  <a href={`/api/v1/appointments/${a.id}/letter-pdf`} target="_blank" rel="noreferrer" className="font-semibold text-saffron-600 hover:underline">PDF</a>
                  <a href={`/verify/${a.qr_token}`} target="_blank" rel="noreferrer" className="font-semibold text-navy-900 hover:underline">QR</a>
                  {a.status === 'ACTIVE' && (
                    <button onClick={() => apiFetch(`/appointments/${a.id}/revoke`, { method: 'POST', body: { reason: 'Revoked by admin' } }).then(load)} className="text-red-600 hover:underline">Revoke</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VacanciesModule({ notify }) {
  const [data, setData] = useState(null);
  const [districts, setDistricts] = useState([]);
  const [distFilter, setDistFilter] = useState('');

  useEffect(() => {
    apiFetch('/org/units?level_code=DISTRICT').then((d) => setDistricts(d.units || [])).catch(() => {});
  }, []);
  useEffect(() => {
    apiFetch(`/appointments/vacancies/summary${distFilter ? `?district_unit_id=${distFilter}` : ''}`).then(setData).catch((e) => notify(e.message, true));
  }, [distFilter]);

  if (!data) return <div className="text-xs text-slate-500">Loading vacancy matrix...</div>;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        {[
          ['Approved', data.totals.totalApprovedPositions, 'bg-slate-50'],
          ['Occupied', data.totals.occupiedPositions, 'bg-emerald-50 text-emerald-900'],
          ['Vacant', data.totals.vacantPositions, 'bg-rose-50 text-rose-900'],
          ['Pending Apps', data.totals.pendingApplications, 'bg-amber-50 text-amber-900'],
          ['Expired', data.totals.expiredAppointments, 'bg-slate-100'],
          ['Active Bearers', data.totals.activeOfficeBearers, 'bg-sky-50 text-sky-900'],
        ].map(([l, v, c]) => (
          <div key={l} className={`rounded-xl border p-3 text-center ${c}`}>
            <div className="text-[11px] font-medium opacity-75">{l}</div>
            <div className="text-2xl font-extrabold">{v}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <select className="input max-w-xs" value={distFilter} onChange={(e) => setDistFilter(e.target.value)}>
          <option value="">All India / सभी जिले</option>
          {districts.map((d) => <option key={d.id} value={d.id}>{d.name_hi} ({d.name_en})</option>)}
        </select>
        <div className="flex gap-2">
          <a href={exportUrl('/reports/vacancies/export?format=xlsx')} className="btn-navy !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Excel</a>
          <a href={exportUrl('/reports/vacancies/export?format=pdf')} className="btn-outline !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> PDF</a>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50"><tr><th className="p-3">Unit / जिला</th><th className="p-3">Level</th><th className="p-3">Position / पद</th><th className="p-3">Holder</th><th className="p-3">Approved</th><th className="p-3">Occupied</th><th className="p-3">Vacant</th><th className="p-3">Status</th></tr></thead>
          <tbody className="divide-y">
            {data.rows.map((r) => (
              <tr key={r.allocation_id}>
                <td className="p-3 font-semibold text-navy-900">{r.unit_name_hi}</td>
                <td className="p-3">{r.level_code}</td>
                <td className="p-3 font-medium">{r.position_hi} ({r.position_en})</td>
                <td className="p-3">{r.active_holder_name || '—'}</td>
                <td className="p-3">{r.approved_count}</td>
                <td className="p-3">{r.occupied_count}</td>
                <td className="p-3 font-bold text-rose-700">{r.vacant_count}</td>
                <td className="p-3">
                  <span className={`badge ${r.vacancy_status === 'OCCUPIED' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                    {r.vacancy_status === 'OCCUPIED' ? 'नियुक्त' : 'रिक्त (VACANT)'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EventsModule({ notify }) {
  const [events, setEvents] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selectable, setSelectable] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [targetDistrict, setTargetDistrict] = useState('');
  const [activeEventId, setActiveEventId] = useState('');
  const [form, setForm] = useState({ title_en: '', title_hi: '', objective: '', state_unit_id: '', district_unit_id: '', event_date: '2026-12-25', start_time: '11:00', venue_name: '', organizer_name: 'National Head Office', chief_guest: '' });

  const load = () => {
    apiFetch('/events').then((d) => {
      setEvents(d.events || []);
      if (d.events?.length && !activeEventId) setActiveEventId(String(d.events[0].id));
    }).catch(() => {});
    apiFetch('/org/units?level_code=STATE').then((d) => setStates(d.units || []));
    apiFetch('/org/units?level_code=DISTRICT').then((d) => {
      setDistricts(d.units || []);
      const deo = (d.units || []).find((x) => x.code === 'IN-UP-DEO');
      if (deo && !targetDistrict) setTargetDistrict(String(deo.id));
    });
  };
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!targetDistrict) return;
    apiFetch(`/events/members/selectable?district_unit_id=${targetDistrict}`).then((d) => {
      setSelectable(d.members || []);
      setSelectedIds((d.members || []).map((m) => m.mobile));
    }).catch(() => {});
  }, [targetDistrict]);

  const createEvent = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/events', { method: 'POST', body: form });
      notify('Event created successfully!');
      load();
    } catch (err) { notify(err.message, true); }
  };

  const inviteSelected = async () => {
    const recipients = selectable.filter((m) => selectedIds.includes(m.mobile));
    await apiFetch(`/events/${activeEventId}/invite`, { method: 'POST', body: { recipients, invited_via: 'ADMIN_PANEL' } });
    notify(`Invited ${recipients.length} selected members!`);
    load();
  };

  return (
    <div className="space-y-6">
      <form onSubmit={createEvent} className="card grid gap-3 p-4 md:grid-cols-3">
        <input required placeholder="Event Title (English)" className="input" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
        <input required placeholder="कार्यक्रम का नाम (हिन्दी)" className="input" value={form.title_hi} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} />
        <select required className="input" value={form.state_unit_id} onChange={(e) => setForm({ ...form, state_unit_id: e.target.value })}>
          <option value="">State / राज्य</option>
          {states.map((s) => <option key={s.id} value={s.id}>{s.name_hi}</option>)}
        </select>
        <select className="input" value={form.district_unit_id} onChange={(e) => setForm({ ...form, district_unit_id: e.target.value })}>
          <option value="">District / जिला</option>
          {districts.map((d) => <option key={d.id} value={d.id}>{d.name_hi}</option>)}
        </select>
        <input required type="date" className="input" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} />
        <input required type="time" className="input" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
        <input required placeholder="Venue Name / स्थान" className="input" value={form.venue_name} onChange={(e) => setForm({ ...form, venue_name: e.target.value })} />
        <input placeholder="Chief Guest / मुख्य अतिथि" className="input" value={form.chief_guest} onChange={(e) => setForm({ ...form, chief_guest: e.target.value })} />
        <button type="submit" className="btn-primary text-xs">+ Create Event</button>
      </form>

      {/* District Member Targeting Panel */}
      <div className="card p-5 space-y-3">
        <h3 suppressHydrationWarning className="text-sm font-bold text-navy-900">District-Wise Member Selection & Invitation</h3>
        <div className="flex flex-wrap gap-3">
          <select className="input max-w-xs" value={activeEventId} onChange={(e) => setActiveEventId(e.target.value)}>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title_hi}</option>)}
          </select>
          <select className="input max-w-xs" value={targetDistrict} onChange={(e) => setTargetDistrict(e.target.value)}>
            {districts.map((d) => <option key={d.id} value={d.id}>District: {d.name_hi} ({d.name_en})</option>)}
          </select>
          <button onClick={inviteSelected} className="btn-navy !py-2 text-xs">Invite {selectedIds.length} Selected Members</button>
        </div>
        <div className="max-h-52 overflow-y-auto rounded-lg border">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50"><tr><th className="p-2">Sel</th><th className="p-2">Name</th><th className="p-2">Mobile</th><th className="p-2">Tier</th><th className="p-2">Consent</th></tr></thead>
            <tbody className="divide-y">
              {selectable.map((m) => (
                <tr key={m.mobile}>
                  <td className="p-2"><input type="checkbox" checked={selectedIds.includes(m.mobile)} onChange={(e) => setSelectedIds(e.target.checked ? [...selectedIds, m.mobile] : selectedIds.filter((x) => x !== m.mobile))} /></td>
                  <td className="p-2 font-medium">{m.full_name}</td>
                  <td className="p-2 font-mono">{m.mobile}</td>
                  <td className="p-2">{m.member_tier}</td>
                  <td className="p-2">
                    <span className={`badge mr-1 ${m.is_dnc ? 'bg-red-100 text-red-700' : m.ai_consent ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100'}`}>AI:{m.is_dnc ? 'DNC' : m.ai_consent ? 'YES' : 'NO'}</span>
                    <span className={`badge ${m.whatsapp_consent ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>WA:{m.whatsapp_consent ? 'YES' : 'OFF'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50"><tr><th className="p-3">Event</th><th className="p-3">Date</th><th className="p-3">Invited</th><th className="p-3">RSVP Yes</th><th className="p-3">QR Attended</th><th className="p-3">Reports</th></tr></thead>
          <tbody className="divide-y">
            {events.map((ev) => (
              <tr key={ev.id}>
                <td className="p-3 font-bold text-navy-900">{ev.title_hi}</td>
                <td className="p-3">{ev.event_date}</td>
                <td className="p-3">{ev.total_invited}</td>
                <td className="p-3 text-emerald-700 font-bold">{ev.rsvp_attending}</td>
                <td className="p-3 text-saffron-700 font-bold">{ev.actual_attendance}</td>
                <td className="p-3 flex gap-2">
                  <a href={exportUrl(`/events/${ev.id}/reports/export?kind=rsvp&format=xlsx`)} className="text-navy-900 hover:underline">RSVP Excel</a>
                  <a href={exportUrl(`/events/${ev.id}/reports/export?kind=attendance&format=pdf`)} className="text-saffron-600 hover:underline">Att PDF</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AiCallingModule({ notify }) {
  const [campaigns, setCampaigns] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [events, setEvents] = useState([]);
  const [districtId, setDistrictId] = useState('');
  const [eventId, setEventId] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [logs, setLogs] = useState([]);
  const [script, setScript] = useState('आप सभी शिव राष्ट्र सैनिक जिला देवरिया के कार्यकर्ताओं एवं पदाधिकारियों को सूचित करते हुए हर्ष हो रहा है कि मैं धर्मेंद्र जायसवाल दिनांक 25 दिसंबर को आपके जनपद देवरिया में आ रहा हूँ। इस अवसर पर महत्वपूर्ण संगठनात्मक बैठक आयोजित की जाएगी। कृपया उपस्थित होकर कार्यक्रम को सफल बनाएं। जय हिंद! जय शिव राष्ट्र सेना!');

  const load = () => {
    apiFetch('/comms/ai-calls/campaigns').then((d) => setCampaigns(d.campaigns || [])).catch(() => {});
    apiFetch('/events').then((d) => { setEvents(d.events || []); if (d.events?.[0] && !eventId) setEventId(String(d.events[0].id)); });
    apiFetch('/org/units?level_code=DISTRICT').then((d) => {
      setDistricts(d.units || []);
      const deo = (d.units || []).find((x) => x.code === 'IN-UP-DEO');
      if (deo && !districtId) setDistrictId(String(deo.id));
    });
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!districtId) return;
    apiFetch(`/events/members/selectable?district_unit_id=${districtId}`).then((d) => setRecipients(d.members || []));
  }, [districtId]);

  const callAllSelected = async () => {
    try {
      const d = await apiFetch('/comms/ai-calls/launch', {
        method: 'POST',
        body: {
          title: `AI Voice Call — ${new Date().toISOString().slice(0, 10)}`,
          event_id: eventId || null,
          org_unit_id: districtId || null,
          script_text: script,
          language: 'hi',
          voice_mode: 'TTS',
          personalized_greeting: true,
          recipients,
        },
      });
      notify(`AI Call Campaign Completed! Success: ${d.campaign.total_success}, DNC/No-Consent Skipped: ${d.campaign.total_dnc_skipped}`);
      setLogs(d.logs || []);
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-6">
      <div className="card space-y-4 p-5 border-saffron-300">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 suppressHydrationWarning className="flex items-center gap-2 text-base font-bold text-navy-900">
            <PhoneCall className="h-5 w-5 text-saffron-600" /> AI Automated Voice Calling (TRAI / DLT / Consent / DNC Compliant)
          </h3>
          <span className="badge bg-amber-100 text-amber-900">Automated Disclosure Mandatory</span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title_hi}</option>)}
          </select>
          <select className="input" value={districtId} onChange={(e) => setDistrictId(e.target.value)}>
            {districts.map((d) => <option key={d.id} value={d.id}>{d.name_hi} ({recipients.length} members loaded)</option>)}
          </select>
        </div>
        <textarea rows={4} className="input" value={script} onChange={(e) => setScript(e.target.value)} />
        <button onClick={callAllSelected} className="btn-primary text-sm">
          <PhoneCall className="h-4 w-4" /> CALL ALL SELECTED MEMBERS ({recipients.length})
        </button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50"><tr><th className="p-3">Campaign</th><th className="p-3">Selected</th><th className="p-3">Eligible</th><th className="p-3">DNC Skipped</th><th className="p-3">Success</th><th className="p-3">No Ans</th><th className="p-3">Logs</th></tr></thead>
          <tbody className="divide-y">
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td className="p-3 font-semibold text-navy-900">{c.campaign_code} — {c.title}</td>
                <td className="p-3">{c.total_selected}</td>
                <td className="p-3">{c.total_eligible}</td>
                <td className="p-3 font-bold text-amber-700">{c.total_dnc_skipped}</td>
                <td className="p-3 font-bold text-emerald-700">{c.total_success}</td>
                <td className="p-3">{c.total_not_answered}</td>
                <td className="p-3"><button onClick={() => apiFetch(`/comms/ai-calls/campaigns/${c.id}/logs`).then((d) => setLogs(d.logs || []))} className="text-saffron-600 font-semibold hover:underline">View Logs</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {logs.length > 0 && (
        <div className="card overflow-x-auto p-4">
          <h4 suppressHydrationWarning className="mb-2 text-xs font-bold text-navy-900">Per-Recipient AI Call Status Report</h4>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50"><tr><th className="p-2">Name</th><th className="p-2">Mobile</th><th className="p-2">Status</th><th className="p-2">Duration</th><th className="p-2">Reason / Retry</th></tr></thead>
            <tbody className="divide-y">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-2 font-medium">{l.recipient_name}</td>
                  <td className="p-2 font-mono">{l.recipient_mobile}</td>
                  <td className="p-2"><span className={`badge ${l.call_status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' : l.call_status.includes('SKIPPED') ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>{l.call_status}</span></td>
                  <td className="p-2">{l.duration_seconds}s</td>
                  <td className="p-2">
                    {l.failure_reason || 'Completed'}
                    {!l.dnc_blocked && l.call_status === 'NOT_ANSWERED' && (
                      <button onClick={() => apiFetch(`/comms/ai-calls/logs/${l.id}/retry`, { method: 'POST' }).then(() => notify('Retry succeeded!'))} className="ml-2 inline-flex items-center gap-1 text-saffron-600 font-semibold"><RefreshCw className="h-3 w-3" /> Retry</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function WhatsAppModule({ notify }) {
  const [campaigns, setCampaigns] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [events, setEvents] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [districtId, setDistrictId] = useState('');
  const [eventId, setEventId] = useState('');
  const [body, setBody] = useState('');
  const [recipients, setRecipients] = useState([]);
  const [simMobile, setSimMobile] = useState('9800000006');
  const [simReply, setSimReply] = useState('RSVP_YES');

  const load = () => {
    apiFetch('/comms/whatsapp/campaigns').then((d) => setCampaigns(d.campaigns || []));
    apiFetch('/comms/whatsapp/templates').then((d) => { setTemplates(d.templates || []); if (d.templates?.[0] && !body) setBody(d.templates[0].body_text); });
    apiFetch('/events').then((d) => { setEvents(d.events || []); if (d.events?.[0] && !eventId) setEventId(String(d.events[0].id)); });
    apiFetch('/org/units?level_code=DISTRICT').then((d) => {
      setDistricts(d.units || []);
      const deo = (d.units || []).find((x) => x.code === 'IN-UP-DEO');
      if (deo && !districtId) setDistrictId(String(deo.id));
    });
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!districtId) return;
    apiFetch(`/events/members/selectable?district_unit_id=${districtId}`).then((d) => setRecipients(d.members || []));
  }, [districtId]);

  const sendCampaign = async () => {
    const d = await apiFetch('/comms/whatsapp/send', {
      method: 'POST',
      body: { title: 'District Event Invitation', event_id: eventId || null, org_unit_id: districtId || null, target_scope: 'DISTRICT', message_body: body, include_rsvp_buttons: true, recipients },
    });
    notify(`WhatsApp sent: ${d.campaign.total_sent}, Read: ${d.campaign.total_read}, Opt-Out Skipped: ${d.campaign.total_opted_out}`);
    load();
  };

  const simulateWebhook = async () => {
    const d = await apiFetch('/comms/webhooks/whatsapp', { method: 'POST', body: { mobile: simMobile, event_id: Number(eventId), reply_code: simReply } });
    notify(`Webhook processed! Reply=${simReply} → Mapped RSVP=${d.mappedRsvp || 'OPT-OUT'}`);
  };

  return (
    <div className="space-y-6">
      <div className="card space-y-4 p-5">
        <h3 suppressHydrationWarning className="flex items-center gap-2 text-base font-bold text-navy-900">
          <MessageSquare className="h-5 w-5 text-emerald-600" /> WhatsApp Business API Automation (Approved Templates + Interactive RSVP Buttons)
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          <select className="input" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title_hi}</option>)}
          </select>
          <select className="input" value={districtId} onChange={(e) => setDistrictId(e.target.value)}>
            {districts.map((d) => <option key={d.id} value={d.id}>{d.name_hi} ({recipients.length} members)</option>)}
          </select>
        </div>
        <textarea rows={4} className="input" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button onClick={sendCampaign} className="btn-primary text-xs">Send WhatsApp Invitations ({recipients.length})</button>
          <span className="badge bg-slate-100 text-slate-600">{templates.length} Approved Templates Ready</span>
        </div>
      </div>

      {/* Live Interactive Reply Webhook Simulator */}
      <div className="card bg-emerald-50/60 border-emerald-200 p-4 space-y-2">
        <div className="text-xs font-bold text-emerald-900">Simulate WhatsApp Interactive Button Reply Webhook → Auto-updates RSVP Table</div>
        <div className="flex flex-wrap gap-2">
          <input className="input max-w-[160px]" value={simMobile} onChange={(e) => setSimMobile(e.target.value)} />
          <select className="input max-w-xs" value={simReply} onChange={(e) => setSimReply(e.target.value)}>
            <option value="RSVP_YES">1. हाँ, उपस्थित रहूँगा (ATTENDING)</option>
            <option value="RSVP_NO">2. नहीं आ पाऊँगा (NOT_ATTENDING)</option>
            <option value="RSVP_MAYBE">3. निश्चित नहीं है (NOT_SURE)</option>
            <option value="STOP">STOP (Opt-Out DNC)</option>
          </select>
          <button onClick={simulateWebhook} className="btn-navy !py-2 text-xs">Trigger Webhook</button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50"><tr><th className="p-3">Campaign</th><th className="p-3">Sent</th><th className="p-3">Delivered</th><th className="p-3">Read</th><th className="p-3">Failed</th><th className="p-3">Opt-Out</th></tr></thead>
          <tbody className="divide-y">
            {campaigns.map((c) => (
              <tr key={c.id}><td className="p-3 font-semibold">{c.campaign_code} — {c.title}</td><td className="p-3">{c.total_sent}</td><td className="p-3">{c.total_delivered}</td><td className="p-3 font-bold text-emerald-700">{c.total_read}</td><td className="p-3">{c.total_failed}</td><td className="p-3 text-amber-700">{c.total_opted_out}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RsvpAttendanceModule({ mode, notify }) {
  const [events, setEvents] = useState([]);
  const [evId, setEvId] = useState('');
  const [detail, setDetail] = useState(null);
  const [manualName, setManualName] = useState('');
  const [manualMobile, setManualMobile] = useState('');

  useEffect(() => {
    apiFetch('/events').then((d) => {
      setEvents(d.events || []);
      if (d.events?.[0]) setEvId(String(d.events[0].id));
    });
  }, []);

  const loadDetail = () => {
    if (!evId) return;
    apiFetch(`/events/${evId}`).then(setDetail).catch(() => {});
  };
  useEffect(() => { loadDetail(); }, [evId]);

  const markManualQr = async (e) => {
    e.preventDefault();
    try {
      await apiFetch(`/events/${evId}/attendance/qr-checkin`, { method: 'POST', body: { member_name: manualName, member_mobile: manualMobile, checkin_method: 'QR_SCAN' } });
      notify(`Actual QR attendance marked for ${manualName}!`);
      setManualName(''); setManualMobile('');
      loadDetail();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select className="input max-w-md" value={evId} onChange={(e) => setEvId(e.target.value)}>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title_hi} ({ev.event_date})</option>)}
        </select>
        {evId && (
          <div className="flex gap-2">
            <a href={exportUrl(`/events/${evId}/reports/export?kind=${mode}&format=xlsx`)} className="btn-navy !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Excel</a>
            <a href={exportUrl(`/events/${evId}/reports/export?kind=${mode}&format=pdf`)} className="btn-outline !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> PDF</a>
          </div>
        )}
      </div>

      {detail && mode === 'rsvp' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-center text-xs sm:grid-cols-3 md:grid-cols-5">
            <div className="card p-3"><div className="text-slate-500">Invited</div><div className="text-xl font-bold">{detail.summary.totalInvited}</div></div>
            <div className="card p-3 bg-emerald-50"><div className="text-emerald-700">Confirmed</div><div className="text-xl font-bold text-emerald-800">{detail.summary.confirmed}</div></div>
            <div className="card p-3 bg-rose-50"><div className="text-rose-700">Not Attending</div><div className="text-xl font-bold text-rose-800">{detail.summary.notAttending}</div></div>
            <div className="card p-3 bg-amber-50"><div className="text-amber-700">Not Sure</div><div className="text-xl font-bold text-amber-800">{detail.summary.notSure}</div></div>
            <div className="card p-3"><div className="text-slate-500">No Response</div><div className="text-xl font-bold">{detail.summary.noResponse}</div></div>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50"><tr><th className="p-3">Member</th><th className="p-3">Mobile</th><th className="p-3">RSVP</th><th className="p-3">Reason</th><th className="p-3">Channel</th></tr></thead>
              <tbody className="divide-y">
                {detail.rsvps.map((r) => (
                  <tr key={r.id}><td className="p-3 font-semibold">{r.member_name}</td><td className="p-3">{r.member_mobile}</td><td className="p-3"><span className="badge bg-slate-100">{r.response_status}</span></td><td className="p-3">{r.decline_reason_code || '—'} {r.decline_notes ? `(${r.decline_notes})` : ''}</td><td className="p-3">{r.response_channel}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detail && mode === 'attendance' && (
        <div className="space-y-4">
          <div className="card p-4 bg-saffron-50/70 border-saffron-200 text-xs">
            <strong>Venue QR Token:</strong> <code className="rounded bg-white px-2 py-0.5 font-mono">{detail.event.checkin_qr_token}</code>
            <span className="ml-3 text-slate-600">(Separate from RSVP intent — Total Actual Present: <strong>{detail.summary.actualAttendance}</strong>)</span>
          </div>
          <form onSubmit={markManualQr} className="card flex flex-wrap gap-2 p-4">
            <input required placeholder="Member Name" className="input max-w-xs" value={manualName} onChange={(e) => setManualName(e.target.value)} />
            <input required placeholder="Mobile" className="input max-w-xs" value={manualMobile} onChange={(e) => setManualMobile(e.target.value)} />
            <button type="submit" className="btn-primary text-xs"><CheckCircle2 className="h-3.5 w-3.5" /> Record Actual Check-In</button>
          </form>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50"><tr><th className="p-3">Name</th><th className="p-3">Mobile</th><th className="p-3">Method</th><th className="p-3">Checked-In At</th></tr></thead>
              <tbody className="divide-y">
                {detail.attendance.map((a) => (
                  <tr key={a.id}><td className="p-3 font-semibold">{a.member_name}</td><td className="p-3">{a.member_mobile}</td><td className="p-3">{a.checkin_method}</td><td className="p-3">{a.checked_in_at}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
