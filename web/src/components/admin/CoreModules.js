'use client';
import { useEffect, useState } from 'react';
import { apiFetch, exportUrl } from '@/lib/api';
import { matchesBilingualQuery } from '@/lib/transliterate';

export function DashboardModule({ notify }) {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    apiFetch('/analytics/dashboard').then(setStats).catch((e) => notify(e.message, true));
  }, []);
  if (!stats) return <div className="text-sm text-slate-500">Loading analytics dashboard...</div>;

  const kpis = [
    ['Temp Members', stats.membership.totalTemporaryMembers, 'bg-amber-50 border-amber-200 text-amber-900'],
    ['Final Members', stats.membership.totalFinalMembers, 'bg-emerald-50 border-emerald-200 text-emerald-900'],
    ['Pending Apps', stats.membership.pendingApplications, 'bg-orange-50 border-orange-200 text-orange-900'],
    ['Office Bearers', stats.organization.totalOfficeBearers, 'bg-sky-50 border-sky-200 text-sky-900'],
    ['Vacant Positions', stats.organization.vacantPositions, 'bg-rose-50 border-rose-200 text-rose-900'],
    ['Total Events', stats.events.totalEvents, 'bg-indigo-50 border-indigo-200 text-indigo-900'],
    ['AI Calls Success', stats.communication.aiCallsSuccess, 'bg-teal-50 border-teal-200 text-teal-900'],
    ['WhatsApp Delivered', stats.communication.whatsappDelivered, 'bg-green-50 border-green-200 text-green-900'],
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
        {kpis.map(([label, val, cls]) => (
          <div key={label} className={`rounded-xl border p-4 ${cls}`}>
            <div className="text-xs font-medium opacity-80">{label}</div>
            <div className="mt-1 text-3xl font-extrabold">{val}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h3 suppressHydrationWarning className="mb-4 text-sm font-bold text-navy-900">District-wise Membership Breakdown</h3>
          <div className="space-y-3">
            {stats.membership.districtWise.map((d) => {
              const max = Math.max(...stats.membership.districtWise.map((x) => x.final_count + x.temp_count), 1);
              const pct = Math.round(((d.final_count + d.temp_count) / max) * 100);
              return (
                <div key={d.id} className="text-xs">
                  <div className="mb-1 flex justify-between font-medium">
                    <span>{d.name_hi} ({d.name_en})</span>
                    <span>Final: {d.final_count} | Temp: {d.temp_count}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100">
                    <div className="h-2.5 rounded-full bg-gradient-to-r from-navy-900 to-saffron-500" style={{ width: `${Math.max(pct, 4)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-5 space-y-4">
          <h3 suppressHydrationWarning className="text-sm font-bold text-navy-900">System Snapshot & Exports</h3>
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 text-xs">
            <div className="rounded-lg bg-slate-50 p-3">RSVP Confirmed: <strong>{stats.events.confirmedRsvp}</strong></div>
            <div className="rounded-lg bg-slate-50 p-3">QR Attended: <strong>{stats.events.actualAttendance}</strong></div>
            <div className="rounded-lg bg-slate-50 p-3">Media Photos: <strong>{stats.media.totalPhotos}</strong></div>
            <div className="rounded-lg bg-slate-50 p-3">Media Pending: <strong>{stats.media.pendingApproval}</strong></div>
            <div className="rounded-lg bg-slate-50 p-3">Open Social Help: <strong>{stats.services.socialRequestsOpen}</strong></div>
            <div className="rounded-lg bg-slate-50 p-3">Open Complaints: <strong>{stats.services.complaintsOpen}</strong></div>
          </div>
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Online Payments:</strong> {stats.paymentConfig.onlinePaymentEnabled ? 'ENABLED' : 'DISABLED (Architecture Ready)'}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={exportUrl('/reports/members/export?format=xlsx')} className="btn-navy !py-1.5 text-xs">Members Excel</a>
            <a href={exportUrl('/reports/members/export?format=pdf')} className="btn-outline !py-1.5 text-xs">Members PDF</a>
            <a href={exportUrl('/reports/vacancies/export?format=xlsx')} className="btn-primary !py-1.5 text-xs">Vacancies Excel</a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TempMembershipModule({ notify, canHoApprove }) {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const load = () => apiFetch('/members/temporary').then((d) => setRows(d.members || [])).catch((e) => notify(e.message, true));
  useEffect(() => { load(); }, []);
  const visibleRows = q.trim()
    ? rows.filter((m) => matchesBilingualQuery(q, m.full_name, m.mobile, m.temp_member_no, m.district_en, m.district_hi))
    : rows;

  const act = async (id, action) => {
    try {
      const res = await apiFetch(`/members/temporary/${id}/action`, {
        method: 'POST',
        body: { action, remarks: `Admin action: ${action}` },
      });
      notify(res.permanentMemberNo ? `Promoted to Final Member: ${res.permanentMemberNo}` : `Status updated to ${res.status}`);
      load();
    } catch (e) { notify(e.message, true); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input placeholder="Search name / mobile / Temp ID..." className="input max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} />
        <button onClick={load} className="btn-navy !py-2 text-xs">Search</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3">Temp No</th><th className="p-3">Name</th><th className="p-3">Mobile</th>
              <th className="p-3">District</th><th className="p-3">Status</th><th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visibleRows.map((m) => (
              <tr key={m.id}>
                <td className="p-3 font-mono">{m.temp_member_no}</td>
                <td className="p-3 font-semibold text-navy-900">{m.full_name}</td>
                <td className="p-3">{m.mobile}</td>
                <td className="p-3">{m.district_hi}</td>
                <td className="p-3"><span className="badge bg-amber-100 text-amber-800">{m.status}</span></td>
                <td className="p-3">
                  {m.status !== 'PROMOTED_TO_FINAL' ? (
                    <div className="flex flex-wrap gap-1">
                      {canHoApprove && (
                        <button onClick={() => act(m.id, 'PROMOTE_TO_FINAL')} className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700">
                          HO Final Approve
                        </button>
                      )}
                      <button onClick={() => act(m.id, 'HOLD')} className="rounded border px-2 py-1 text-[10px]">Hold</button>
                      <button onClick={() => act(m.id, 'REQUEST_CORRECTION')} className="rounded border px-2 py-1 text-[10px]">Correction</button>
                      <button onClick={() => act(m.id, 'REJECT')} className="rounded bg-red-600 px-2 py-1 text-[10px] text-white">Reject</button>
                    </div>
                  ) : <span className="text-[11px] font-semibold text-emerald-700">Promoted ✓</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function FinalMembershipModule({ notify }) {
  const [rows, setRows] = useState([]);
  const [rules, setRules] = useState([]);
  const load = () => {
    apiFetch('/members/final').then((d) => setRows(d.members || [])).catch((e) => notify(e.message, true));
    apiFetch('/members/rules').then((d) => setRules(d.rules || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-2">
        {rules.map((r) => (
          <div key={r.membership_type} className="card p-4 text-xs">
            <div className="font-bold text-navy-900">{r.display_name_hi} ({r.membership_type})</div>
            <div className="mt-1 text-slate-600">Fee: ₹{r.fee_amount} • Validity: {r.validity_months} months • HO Approval: {r.requires_ho_approval ? 'Required' : 'No'}</div>
          </div>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3">Permanent ID</th><th className="p-3">Name</th><th className="p-3">District</th>
              <th className="p-3">AI/WA Consent</th><th className="p-3">Status</th><th className="p-3">Certificate & Verify</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((m) => (
              <tr key={m.id}>
                <td className="p-3 font-mono">{m.permanent_member_no}</td>
                <td className="p-3 font-semibold text-navy-900">{m.full_name}</td>
                <td className="p-3">{m.district_hi}</td>
                <td className="p-3">
                  <span className={`badge mr-1 ${m.ai_call_dnc ? 'bg-red-100 text-red-700' : m.ai_call_consent ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100'}`}>
                    AI:{m.ai_call_dnc ? 'DNC' : m.ai_call_consent ? 'OK' : 'NO'}
                  </span>
                  <span className={`badge ${m.whatsapp_consent ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    WA:{m.whatsapp_consent ? 'OK' : 'OFF'}
                  </span>
                </td>
                <td className="p-3"><span className="badge bg-emerald-100 text-emerald-800">{m.status}</span></td>
                <td className="p-3 flex gap-2">
                  {m.cert_card_id && <a href={`/api/v1/cards/${m.cert_card_id}/certificate-pdf`} target="_blank" rel="noreferrer" className="font-semibold text-saffron-600 hover:underline">Cert PDF</a>}
                  {m.id_qr_token && <a href={`/verify/${m.id_qr_token}`} target="_blank" rel="noreferrer" className="font-semibold text-navy-900 hover:underline">QR Verify</a>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function OrgHierarchyModule({ levelCode, notify }) {
  const [units, setUnits] = useState([]);
  const [parents, setParents] = useState([]);
  const [form, setForm] = useState({ parent_id: '', code: '', name_en: '', name_hi: '', pincode: '' });

  const load = () => {
    apiFetch(`/org/units?level_code=${levelCode}`).then((d) => setUnits(d.units || [])).catch(() => {});
    apiFetch('/org/units').then((d) => setParents(d.units || [])).catch(() => {});
  };
  useEffect(() => { load(); }, [levelCode]);

  const addUnit = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/org/units', { method: 'POST', body: { ...form, level_code: levelCode } });
      notify(`Added new ${levelCode} unit: ${form.name_en}`);
      setForm({ parent_id: '', code: '', name_en: '', name_hi: '', pincode: '' });
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={addUnit} className="card grid gap-3 p-4 md:grid-cols-5">
        <select className="input" value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })}>
          <option value="">Parent Unit</option>
          {parents.map((p) => <option key={p.id} value={p.id}>{p.level_code}: {p.name_en}</option>)}
        </select>
        <input required placeholder="Code (e.g. IN-UP-BAL)" className="input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
        <input required placeholder="Name (English)" className="input" value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} />
        <input required placeholder="नाम (हिन्दी)" className="input" value={form.name_hi} onChange={(e) => setForm({ ...form, name_hi: e.target.value })} />
        <button type="submit" className="btn-primary text-xs">+ Add {levelCode}</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50"><tr><th className="p-3">Code</th><th className="p-3">Name (HI)</th><th className="p-3">Name (EN)</th><th className="p-3">Parent</th><th className="p-3">Path</th></tr></thead>
          <tbody className="divide-y">
            {units.map((u) => (
              <tr key={u.id}><td className="p-3 font-mono">{u.code}</td><td className="p-3 font-bold text-navy-900">{u.name_hi}</td><td className="p-3">{u.name_en}</td><td className="p-3">{u.parent_name_en || 'ROOT'}</td><td className="p-3 font-mono text-[10px] text-slate-500">{u.materialized_path}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
