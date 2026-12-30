'use client';
import { useEffect, useState } from 'react';
import { ShieldCheck, FileText, MessageSquare, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';

export default function CivicPortalPage() {
  const { lang, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_CIVIC;
  const [data, setData] = useState(null);
  const [js, setJs] = useState({ citizen_name: '', citizen_mobile: '', ward_or_area: '', issue_category: 'ROAD_DRAINAGE', issue_summary: '', issue_details: '', consent_for_followup: true });
  const [msg, setMsg] = useState('');

  const load = () => apiFetch('/civic/overview').then(setData).catch(() => {});
  useEffect(() => { load(); }, []);

  const submitJanSamasya = async (e) => {
    e.preventDefault(); setMsg('');
    try {
      const d = await apiFetch('/civic/jan-samasya', { method: 'POST', body: js });
      setMsg(`जन समस्या रिकॉर्ड दर्ज (Isolated Civic DB)! Ref: ${d.refNo}`);
      setJs({ citizen_name: '', citizen_mobile: '', ward_or_area: '', issue_category: 'ROAD_DRAINAGE', issue_summary: '', issue_details: '', consent_for_followup: true });
      load();
    } catch (err) { setMsg(`Error: ${err.message}`); }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <section className="card-ornate p-4 sm:p-6 md:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-[11px] font-bold text-emerald-800">
          <ShieldCheck className="h-4 w-4" /> Physically Isolated Database: srs_civic.db (Zero link to Organization Member Database)
        </div>
        <h1 suppressHydrationWarning className="text-3xl font-extrabold leading-tight md:text-4xl">
          <span className="srs-title-gradient">
            {lang === 'hi'
              ? (pageMeta?.title_hi || 'सार्वजनिक नेतृत्व एवं नागरिक सहभागिता पोर्टल')
              : (pageMeta?.title_en || 'Public Leadership & Civic Portal')}
          </span>
        </h1>
        {(pageMeta?.content_hi || pageMeta?.content_en) && (
          <p className="mt-2 max-w-3xl text-sm text-[#5E3A30]">
            {lang === 'hi' ? pageMeta.content_hi : pageMeta.content_en}
          </p>
        )}
      </section>

      {data && (
        <div className="space-y-8">
          {data.profiles.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-2xl border border-[#C8A15A] bg-gradient-to-r from-[#4A0B13] via-[#5E111B] to-[#31050A] p-6 text-[#FFF4DC] shadow-xl md:p-8">
              <div className="text-xs font-bold uppercase tracking-wider text-[#F5D696]">{p.designation_title} • {p.constituency_area}</div>
              <h2 suppressHydrationWarning className="mt-1 text-2xl font-extrabold md:text-3xl">{p.leader_name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#F5E7CF]">{lang === 'hi' ? p.bio_hi : p.bio_en}</p>
              <div className="mt-4 rounded-xl border border-[#C8A15A]/40 bg-black/20 px-4 py-2.5 text-xs italic text-[#F5D696]">“{p.vision_statement}”</div>
            </div>
          ))}

          <div className="grid gap-6 md:grid-cols-2">
            <div className="srs-3d-subcard p-6">
              <h3 suppressHydrationWarning className="mb-4 flex items-center gap-2 border-b border-[#E2BB80]/50 pb-2.5 text-lg font-extrabold text-[#4A0B13]">
                <FileText className="h-5 w-5 text-[#C24B00]" /> Social Work Archive
              </h3>
              {data.socialWork.map((w) => (
                <div key={w.id} className="border-b border-[#E2BB80]/35 py-3 text-sm last:border-0">
                  <div className="font-bold text-[#4A0B13]">{w.title_hi}</div>
                  <div className="text-xs font-semibold text-[#C24B00]">{w.area_name} • {w.work_date}</div>
                  <p className="mt-1 text-xs text-[#5E3A30]">{w.summary}</p>
                </div>
              ))}
            </div>

            <div className="srs-3d-subcard p-6">
              <h3 suppressHydrationWarning className="mb-4 flex items-center gap-2 border-b border-[#E2BB80]/50 pb-2.5 text-lg font-extrabold text-[#4A0B13]">
                <MessageSquare className="h-5 w-5 text-[#C24B00]" /> Jan Samasya Record Submit
              </h3>
              {msg && (
                <div className="mb-3 flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
                </div>
              )}
              <form onSubmit={submitJanSamasya} className="space-y-3 text-xs">
                <input required placeholder={lang === 'hi' ? 'नागरिक का नाम' : 'Citizen Name'} className="srs-input-3d" value={js.citizen_name} onChange={(e) => setJs({ ...js, citizen_name: e.target.value })} />
                <input required maxLength={10} placeholder={lang === 'hi' ? 'मोबाइल नंबर' : 'Mobile Number'} className="srs-input-3d font-mono" value={js.citizen_mobile} onChange={(e) => setJs({ ...js, citizen_mobile: e.target.value.replace(/\D/g, '') })} />
                <input required placeholder={lang === 'hi' ? 'वार्ड / क्षेत्र' : 'Ward / Area'} className="srs-input-3d" value={js.ward_or_area} onChange={(e) => setJs({ ...js, ward_or_area: e.target.value })} />
                <input required placeholder={lang === 'hi' ? 'समस्या का संक्षिप्त सारांश' : 'Issue Summary'} className="srs-input-3d" value={js.issue_summary} onChange={(e) => setJs({ ...js, issue_summary: e.target.value })} />
                <label className="flex items-start gap-2 rounded-lg border border-[#E2BB80] bg-[#FFF8E6] p-2.5 text-[11px] font-medium text-[#4A0B13]">
                  <input type="checkbox" required className="mt-0.5 accent-[#EE6600]" checked={js.consent_for_followup} onChange={(e) => setJs({ ...js, consent_for_followup: e.target.checked })} />
                  {lang === 'hi'
                    ? 'मैं केवल इस जन समस्या के समाधान हेतु संपर्क किए जाने की सहमति देता/देती हूँ।'
                    : 'I consent to follow-up solely for resolving this civic issue.'}
                </label>
                <button type="submit" className="btn-primary w-full py-2.5 text-xs">
                  {lang === 'hi' ? 'जन समस्या दर्ज करें' : 'Submit Civic Issue'}
                </button>
              </form>
            </div>
          </div>

          <div className="srs-3d-form-shell overflow-hidden">
            <div className="srs-3d-form-crown" />
            <div className="p-6">
              <h3 suppressHydrationWarning className="mb-3 text-lg font-extrabold text-[#4A0B13]">Recorded Jan Samasya Entries</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#4A0B13] text-[#FFF4DC]">
                    <tr><th className="p-3">Ref</th><th className="p-3">Area</th><th className="p-3">Summary</th><th className="p-3">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2BB80]/35">
                    {data.janSamasya.map((j) => (
                      <tr key={j.id} className="hover:bg-[#FFF6E0]/60">
                        <td className="p-3 font-mono font-bold text-[#4A0B13]">{j.ref_no}</td>
                        <td className="p-3 text-[#5E3A30]">{j.ward_or_area}</td>
                        <td className="p-3 text-[#3F231E]">{j.issue_summary}</td>
                        <td className="p-3"><span className="badge bg-[#FFEDD5] text-[#9A3412]">{j.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
