'use client';
import { useEffect, useState } from 'react';
import { ShieldCheck, Upload, Download } from 'lucide-react';
import { apiFetch, exportUrl } from '@/lib/api';

export function MediaGalleryAdminModule({ notify }) {
  const [assets, setAssets] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [events, setEvents] = useState([]);
  const [file, setFile] = useState(null);
  const [meta, setMeta] = useState({ title: '', caption: '', district_unit_id: '', event_id: '' });

  const load = () => {
    apiFetch('/media?include_pending=true').then((d) => setAssets(d.assets || [])).catch(() => {});
    apiFetch('/org/units?level_code=DISTRICT').then((d) => setDistricts(d.units || []));
    apiFetch('/events').then((d) => setEvents(d.events || []));
  };
  useEffect(() => { load(); }, []);

  const uploadMedia = async (e) => {
    e.preventDefault();
    if (!file) return notify('Choose an image or video file', true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('title', meta.title);
    fd.append('caption', meta.caption);
    if (meta.district_unit_id) { fd.append('district_unit_id', meta.district_unit_id); fd.append('org_unit_id', meta.district_unit_id); }
    if (meta.event_id) fd.append('event_id', meta.event_id);
    try {
      await apiFetch('/media/upload', { method: 'POST', body: fd });
      notify('Uploaded ONCE! Once approved, auto-appears in District, State, National & Event galleries.');
      setFile(null); setMeta({ title: '', caption: '', district_unit_id: '', event_id: '' });
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={uploadMedia} className="card grid gap-3 p-4 md:grid-cols-5">
        <input required type="file" accept="image/*,video/*" className="input md:col-span-2" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <input required placeholder="Title / शीर्षक" className="input" value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} />
        <select className="input" value={meta.district_unit_id} onChange={(e) => setMeta({ ...meta, district_unit_id: e.target.value })}>
          <option value="">District / जिला</option>
          {districts.map((d) => <option key={d.id} value={d.id}>{d.name_hi}</option>)}
        </select>
        <button type="submit" className="btn-primary text-xs"><Upload className="h-3.5 w-3.5" /> Single Upload</button>
        <select className="input md:col-span-2" value={meta.event_id} onChange={(e) => setMeta({ ...meta, event_id: e.target.value })}>
          <option value="">Link to Event (Optional)</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title_hi}</option>)}
        </select>
        <input placeholder="Caption / विवरण" className="input md:col-span-3" value={meta.caption} onChange={(e) => setMeta({ ...meta, caption: e.target.value })} />
      </form>

      <div className="grid gap-4 md:grid-cols-3">
        {assets.map((m) => (
          <div key={m.id} className="card overflow-hidden">
            <img src={m.file_url} alt={m.title} className="h-40 w-full object-cover" />
            <div className="p-3 text-xs space-y-2">
              <div className="font-bold text-navy-900">{m.title}</div>
              <div className="flex items-center justify-between">
                <span className={`badge ${m.approval_status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{m.approval_status}</span>
                {m.approval_status !== 'APPROVED' && (
                  <button onClick={() => apiFetch(`/media/${m.id}/approve`, { method: 'POST', body: { approval_status: 'APPROVED' } }).then(() => { notify('Approved! Visible in all galleries.'); load(); })} className="rounded bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white">Approve</button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">{(m.visible_in_galleries || []).map((g) => <span key={g} className="badge bg-slate-100 text-[9px]">{g}</span>)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SimpleListAdminModule({ kind, notify }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({});

  const endpoint = {
    cards: '/cards',
    groups: '/chat/groups',
    social: '/social-services',
    complaints: '/complaints',
    news: '/news',
    notices: '/notices',
    users: '/admin/users',
    audit: '/audit-logs',
    integrations: '/integrations',
    settings: '/settings',
    security: '/admin/backup-status',
  }[kind];

  const load = () => {
    apiFetch(endpoint).then((d) => setItems(d)).catch((e) => notify(e.message, true));
  };
  useEffect(() => { load(); }, [kind]);

  if (kind === 'reports') {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {[
          ['Membership Report', '/reports/members/export'],
          ['District Vacancy Report', '/reports/vacancies/export'],
          ['AI Calling & WhatsApp Report', '/reports/communications/export'],
        ].map(([label, path]) => (
          <div key={path} className="card p-5 space-y-3">
            <h4 suppressHydrationWarning className="font-bold text-navy-900">{label}</h4>
            <div className="flex gap-2">
              <a href={exportUrl(`${path}?format=xlsx`)} className="btn-navy !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> Excel</a>
              <a href={exportUrl(`${path}?format=pdf`)} className="btn-outline !py-1.5 text-xs"><Download className="h-3.5 w-3.5" /> PDF</a>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (kind === 'cards') {
    return (
      <div className="card overflow-x-auto"><table className="w-full text-left text-xs">
        <thead className="bg-slate-50"><tr><th className="p-3">Type</th><th className="p-3">Number</th><th className="p-3">Holder</th><th className="p-3">Unit</th><th className="p-3">Design</th><th className="p-3">Verify</th></tr></thead>
        <tbody className="divide-y">{(items.cards || []).map((c) => (
          <tr key={c.id}><td className="p-3">{c.card_type}</td><td className="p-3 font-mono">{c.card_number}</td><td className="p-3 font-semibold">{c.holder_name}</td><td className="p-3">{c.org_unit_snapshot}</td><td className="p-3"><span className="badge bg-slate-100">{c.design_variant}</span></td><td className="p-3"><a href={`/verify/${c.qr_token}`} target="_blank" rel="noreferrer" className="text-saffron-600 font-semibold hover:underline">QR Link</a></td></tr>
        ))}</tbody></table></div>
    );
  }

  if (kind === 'notices') {
    const createNotice = async (e) => {
      e.preventDefault();
      await apiFetch('/notices', { method: 'POST', body: { notice_type: form.notice_type || 'NATIONAL', title_en: form.title_en, title_hi: form.title_hi, body: form.body, priority: form.priority || 'HIGH' } });
      notify('Official notice published!'); setForm({}); load();
    };
    return (
      <div className="space-y-4">
        <form onSubmit={createNotice} className="card grid gap-3 p-4 md:grid-cols-4">
          <select className="input" value={form.notice_type || 'NATIONAL'} onChange={(e) => setForm({ ...form, notice_type: e.target.value })}>
            <option>NATIONAL</option><option>STATE</option><option>DISTRICT</option><option>MEETING</option><option>EMERGENCY</option>
          </select>
          <input required placeholder="Title (EN)" className="input" value={form.title_en || ''} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
          <input required placeholder="शीर्षक (HI)" className="input" value={form.title_hi || ''} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} />
          <button type="submit" className="btn-primary text-xs">Publish Notice</button>
          <textarea required placeholder="Notice body..." className="input md:col-span-4" value={form.body || ''} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </form>
        <div className="space-y-2">{(items.notices || []).map((n) => (
          <div key={n.id} className="card p-3 text-xs"><strong>{n.title_hi}</strong> ({n.notice_type} • {n.priority})<div className="text-slate-600">{n.body}</div></div>
        ))}</div>
      </div>
    );
  }

  if (kind === 'groups') {
    const createGroup = async (e) => {
      e.preventDefault();
      await apiFetch('/chat/groups', { method: 'POST', body: { group_type: form.group_type || 'DISTRICT', name_en: form.name_en, name_hi: form.name_hi } });
      notify('Group created!'); setForm({}); load();
    };
    return (
      <div className="space-y-4">
        <form onSubmit={createGroup} className="card grid gap-3 p-4 md:grid-cols-4">
          <select className="input" value={form.group_type || 'DISTRICT'} onChange={(e) => setForm({ ...form, group_type: e.target.value })}><option>NATIONAL</option><option>STATE</option><option>DISTRICT</option><option>ASSEMBLY</option><option>MANDAL</option><option>WARD</option><option>OFFICE_BEARER</option></select>
          <input required placeholder="Group Name (EN)" className="input" value={form.name_en || ''} onChange={(e) => setForm({ ...form, name_en: e.target.value })} />
          <input required placeholder="समूह का नाम (HI)" className="input" value={form.name_hi || ''} onChange={(e) => setForm({ ...form, name_hi: e.target.value })} />
          <button type="submit" className="btn-primary text-xs">Create Group</button>
        </form>
        <div className="grid gap-3 md:grid-cols-3">{(items.groups || []).map((g) => (
          <div key={g.id} className="card p-4 text-xs"><div className="font-bold text-navy-900">{g.name_hi}</div><div>{g.group_type} • {g.message_count} messages</div></div>
        ))}</div>
      </div>
    );
  }

  if (kind === 'social') {
    return (
      <div className="card overflow-x-auto"><table className="w-full text-left text-xs">
        <thead className="bg-slate-50"><tr><th className="p-3">Ref</th><th className="p-3">Category</th><th className="p-3">Applicant</th><th className="p-3">Title</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
        <tbody className="divide-y">{(items.requests || []).map((r) => (
          <tr key={r.id}><td className="p-3 font-mono">{r.ref_no}</td><td className="p-3">{r.category}</td><td className="p-3">{r.applicant_name}</td><td className="p-3">{r.title}</td><td className="p-3"><span className="badge bg-amber-100 text-amber-800">{r.status}</span></td>
          <td className="p-3"><button onClick={() => apiFetch(`/social-services/${r.id}`, { method: 'PATCH', body: { status: 'RESOLVED', resolution_notes: 'Resolved by team' } }).then(() => { notify('Marked Resolved'); load(); })} className="text-emerald-700 font-semibold hover:underline">Mark Resolved</button></td></tr>
        ))}</tbody></table></div>
    );
  }

  if (kind === 'complaints') {
    return (
      <div className="card overflow-x-auto"><table className="w-full text-left text-xs">
        <thead className="bg-slate-50"><tr><th className="p-3">Tracking</th><th className="p-3">Type</th><th className="p-3">Name</th><th className="p-3">Subject</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
        <tbody className="divide-y">{(items.complaints || []).map((c) => (
          <tr key={c.id}><td className="p-3 font-mono">{c.tracking_no}</td><td className="p-3">{c.entry_type}</td><td className="p-3">{c.complainant_name}</td><td className="p-3">{c.subject}</td><td className="p-3"><span className="badge bg-sky-100 text-sky-800">{c.status}</span></td>
          <td className="p-3"><button onClick={() => apiFetch(`/complaints/${c.id}`, { method: 'PATCH', body: { status: 'RESOLVED', resolution_details: 'Resolved via admin panel' } }).then(() => { notify('Complaint Resolved'); load(); })} className="text-emerald-700 font-semibold hover:underline">Resolve</button></td></tr>
        ))}</tbody></table></div>
    );
  }

  if (kind === 'news') {
    const addNews = async (e) => {
      e.preventDefault();
      await apiFetch('/news', { method: 'POST', body: { category: 'PRESS_RELEASE', title_en: form.title_en, title_hi: form.title_hi, body: form.body, summary: form.summary } });
      notify('News published!'); setForm({}); load();
    };
    return (
      <div className="space-y-4">
        <form onSubmit={addNews} className="card grid gap-3 p-4 md:grid-cols-3">
          <input required placeholder="Headline (EN)" className="input" value={form.title_en || ''} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />
          <input required placeholder="शीर्षक (HI)" className="input" value={form.title_hi || ''} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} />
          <button type="submit" className="btn-primary text-xs">Publish News</button>
          <textarea required placeholder="Article body..." className="input md:col-span-3" value={form.body || ''} onChange={(e) => setForm({ ...form, body: e.target.value })} />
        </form>
        <div className="space-y-2">{(items.articles || []).map((a) => <div key={a.id} className="card p-3 text-xs"><strong>{a.title_hi}</strong> ({a.category})</div>)}</div>
      </div>
    );
  }

  if (kind === 'users') {
    return (
      <div className="card overflow-x-auto"><table className="w-full text-left text-xs">
        <thead className="bg-slate-50"><tr><th className="p-3">Name</th><th className="p-3">Mobile</th><th className="p-3">Roles</th><th className="p-3">Unit</th><th className="p-3">Tier</th></tr></thead>
        <tbody className="divide-y">{(items.users || []).map((u) => (
          <tr key={u.id}><td className="p-3 font-semibold">{u.full_name}</td><td className="p-3 font-mono">{u.mobile}</td><td className="p-3"><span className="badge bg-navy-900/10 text-navy-900">{u.roles}</span></td><td className="p-3">{u.unit_hi}</td><td className="p-3">{u.member_tier}</td></tr>
        ))}</tbody></table></div>
    );
  }

  if (kind === 'integrations') {
    return (
      <div className="grid gap-3 md:grid-cols-2">{(items.integrations || []).map((i) => (
        <div key={i.id} className="card p-4 text-xs">
          <div className="flex justify-between"><strong className="text-navy-900">{i.service_code}</strong><span className={`badge ${i.mode === 'DISABLED' ? 'bg-red-100 text-red-700' : i.mode === 'LIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{i.mode}</span></div>
          <div className="mt-1 text-slate-600">{i.provider_name}</div>
          <div className="mt-1 font-mono text-[10px] text-slate-400">{i.endpoint_url}</div>
        </div>
      ))}</div>
    );
  }

  if (kind === 'settings') {
    return (
      <div className="card overflow-x-auto"><table className="w-full text-left text-xs">
        <thead className="bg-slate-50"><tr><th className="p-3">Group</th><th className="p-3">Key</th><th className="p-3">Value</th><th className="p-3">Description</th></tr></thead>
        <tbody className="divide-y">{(items.settings || []).map((s) => (
          <tr key={s.setting_key}><td className="p-3"><span className="badge bg-slate-100">{s.setting_group}</span></td><td className="p-3 font-mono">{s.setting_key}</td><td className="p-3 font-bold text-navy-900">{s.setting_value}</td><td className="p-3 text-slate-500">{s.description}</td></tr>
        ))}</tbody></table></div>
    );
  }

  if (kind === 'audit') {
    return (
      <div className="card overflow-x-auto"><table className="w-full text-left text-xs">
        <thead className="bg-slate-50"><tr><th className="p-3">Time</th><th className="p-3">Actor</th><th className="p-3">Role</th><th className="p-3">Action</th><th className="p-3">Module</th><th className="p-3">Entity</th></tr></thead>
        <tbody className="divide-y">{(items.logs || []).map((l) => (
          <tr key={l.id}><td className="p-3 font-mono text-[10px]">{l.created_at}</td><td className="p-3">{l.actor_name}</td><td className="p-3">{l.actor_role}</td><td className="p-3 font-bold text-saffron-700">{l.action}</td><td className="p-3">{l.module}</td><td className="p-3">{l.entity_type}#{l.entity_id}</td></tr>
        ))}</tbody></table></div>
    );
  }

  return (
    <div className="card p-5 space-y-3 text-xs">
      <div className="flex items-center gap-2 font-bold text-emerald-800"><ShieldCheck className="h-5 w-5" /> 3 Physically Isolated SQLite Databases (PostgreSQL Ready)</div>
      <div className="grid gap-3 md:grid-cols-3">
        {(items.databases || []).map((db) => (
          <div key={db.database} className="rounded-lg border p-3">
            <div className="font-mono font-bold text-navy-900">{db.database}</div>
            <div className="text-slate-500">Size: {Math.round(db.sizeBytes / 1024)} KB • Active ✓</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ElectionComplianceModule({ notify }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ campaign_id: 1, expense_category: 'PRINTING', vendor_name: '', amount_inr: '', payment_mode: 'BANK_TRANSFER', description: '' });

  const load = () => apiFetch('/election/compliance-summary').then(setData).catch((e) => notify(e.message, true));
  useEffect(() => { load(); }, []);

  const addExpense = async (e) => {
    e.preventDefault();
    try {
      const d = await apiFetch('/election/expenses', { method: 'POST', body: form });
      notify(`Election compliance voucher added: ${d.voucherNo}`);
      setForm({ ...form, vendor_name: '', amount_inr: '', description: '' });
      load();
    } catch (err) { notify(err.message, true); }
  };

  if (!data) return <div className="text-xs text-slate-500">Loading isolated compliance DB...</div>;
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-900">
        <strong>Isolated Database:</strong> {data.isolatedDatabase}<br />
        <span>{data.complianceNotice}</span>
      </div>
      <form onSubmit={addExpense} className="card grid gap-3 p-4 md:grid-cols-5">
        <select className="input" value={form.expense_category} onChange={(e) => setForm({ ...form, expense_category: e.target.value })}>
          <option>ADVERTISING</option><option>VEHICLE</option><option>EVENT</option><option>PRINTING</option><option>DIGITAL_AD</option>
        </select>
        <input required placeholder="Vendor Name" className="input" value={form.vendor_name} onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} />
        <input required type="number" placeholder="Amount INR" className="input" value={form.amount_inr} onChange={(e) => setForm({ ...form, amount_inr: e.target.value })} />
        <input placeholder="Description" className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button type="submit" className="btn-navy text-xs">Add Voucher</button>
      </form>
      <div className="card overflow-x-auto">
        <div className="border-b bg-slate-50 px-4 py-2 text-xs font-bold">Total Recorded: ₹{data.totals.grandTotal}</div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50"><tr><th className="p-3">Voucher</th><th className="p-3">Category</th><th className="p-3">Vendor</th><th className="p-3">Amount</th><th className="p-3">Member Data Used?</th></tr></thead>
          <tbody className="divide-y">{data.expenses.map((x) => (
            <tr key={x.id}><td className="p-3 font-mono">{x.voucher_no}</td><td className="p-3">{x.expense_category}</td><td className="p-3">{x.vendor_name}</td><td className="p-3 font-bold">₹{x.amount_inr}</td><td className="p-3"><span className="badge bg-emerald-100 text-emerald-800">{x.member_data_used_flag ? 'YES' : 'NO (Isolated)'}</span></td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
