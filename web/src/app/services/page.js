'use client';
import { useEffect, useMemo, useState } from 'react';
import { HeartHandshake, MessageSquareWarning, Search, Sparkles, CheckCircle2, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import SearchableSelect from '@/components/SearchableSelect';

export default function ServicesPage() {
  const { lang, cmsPages } = useApp();
  const isHi = lang === 'hi';
  const pageMeta = cmsPages?.PAGE_SERVICES;
  const [districts, setDistricts] = useState([]);
  const [tab, setTab] = useState('social');
  const [msg, setMsg] = useState('');
  const [isErr, setIsErr] = useState(false);
  const [trackNo, setTrackNo] = useState('');
  const [trackRes, setTrackRes] = useState(null);

  const [svc, setSvc] = useState({ category: 'BLOOD_DONATION', applicant_name: '', applicant_mobile: '', district_unit_id: '', title: '', description: '', urgency: 'NORMAL' });
  const [cmp, setCmp] = useState({ entry_type: 'COMPLAINT', complainant_name: '', complainant_mobile: '', district_unit_id: '', subject: '', description: '' });

  useEffect(() => {
    apiFetch('/org/units?level_code=DISTRICT').then((d) => setDistricts(d.units || [])).catch(() => {});
  }, []);

  const districtOptions = useMemo(
    () => districts.map((d) => ({
      value: String(d.id),
      label: isHi ? d.name_hi : d.name_en,
      searchText: `${d.name_hi} ${d.name_en}`,
    })),
    [districts, isHi]
  );

  const submitSvc = async (e) => {
    e.preventDefault(); setMsg(''); setIsErr(false);
    try {
      const d = await apiFetch('/social-services', { method: 'POST', body: svc });
      setMsg(isHi ? `सामाजिक सहायता अनुरोध दर्ज हो गया! संदर्भ संख्या: ${d.refNo}` : `Assistance request submitted! Reference Number: ${d.refNo}`);
      setSvc({ category: 'BLOOD_DONATION', applicant_name: '', applicant_mobile: '', district_unit_id: '', title: '', description: '', urgency: 'NORMAL' });
    } catch (err) { setIsErr(true); setMsg(`Error: ${err.message}`); }
  };

  const submitCmp = async (e) => {
    e.preventDefault(); setMsg(''); setIsErr(false);
    try {
      const d = await apiFetch('/complaints', { method: 'POST', body: cmp });
      setMsg(isHi ? `शिकायत/सुझाव दर्ज हो गया! ट्रैकिंग संख्या: ${d.trackingNo}` : `Complaint/suggestion submitted! Tracking Number: ${d.trackingNo}`);
      setCmp({ entry_type: 'COMPLAINT', complainant_name: '', complainant_mobile: '', district_unit_id: '', subject: '', description: '' });
    } catch (err) { setIsErr(true); setMsg(`Error: ${err.message}`); }
  };

  const track = async (e) => {
    e.preventDefault(); setTrackRes(null); setMsg(''); setIsErr(false);
    try {
      const d = await apiFetch(`/complaints/track/${encodeURIComponent(trackNo)}`);
      setTrackRes(d.complaint);
    } catch (err) { setIsErr(true); setMsg(`Error: ${err.message}`); }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10">
      {/* Royal Hero Banner */}
      <section className="card-ornate p-6 md:p-8">
        <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C8A15A] bg-gradient-to-r from-[#FFF6E0] to-[#F5DC9B] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#4A0B13]">
          <Sparkles className="h-3.5 w-3.5 text-[#C24B00]" />
          {lang === 'hi' ? 'जन सेवा एवं शिकायत निवारण केंद्र' : 'SOCIAL ASSISTANCE & GRIEVANCE DESK'}
        </span>
        <h1 suppressHydrationWarning className="text-3xl font-extrabold leading-tight md:text-4xl">
          <span className="srs-title-gradient">
            {lang === 'hi'
              ? (pageMeta?.title_hi || 'सामाजिक सेवा, शिकायत एवं सुझाव पोर्टल')
              : (pageMeta?.title_en || 'Social Service, Grievance & Suggestions')}
          </span>
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-[#5E3A30]">
          {lang === 'hi'
            ? (pageMeta?.content_hi || 'रक्तदान, चिकित्सा, शिक्षा, आपातकालीन सहायता अनुरोध, शिकायत एवं सुझाव दर्ज करें और ऑनलाइन स्थिति ट्रैक करें।')
            : (pageMeta?.content_en || 'Submit public assistance requests, complaints or suggestions and track status online.')}
        </p>
      </section>

      <div className="flex flex-wrap gap-2.5">
        <button onClick={() => { setTab('social'); setMsg(''); }} className={tab === 'social' ? 'btn-navy shadow-lg' : 'btn-outline'}>
          <HeartHandshake className="h-4 w-4" /> {isHi ? 'सामाजिक सेवा अनुरोध' : 'Social Service Request'}
        </button>
        <button onClick={() => { setTab('complaint'); setMsg(''); }} className={tab === 'complaint' ? 'btn-navy shadow-lg' : 'btn-outline'}>
          <MessageSquareWarning className="h-4 w-4" /> {isHi ? 'शिकायत / सुझाव' : 'Complaint / Suggestion'}
        </button>
        <button onClick={() => { setTab('track'); setMsg(''); }} className={tab === 'track' ? 'btn-navy shadow-lg' : 'btn-outline'}>
          <Search className="h-4 w-4" /> {isHi ? 'स्थिति ट्रैक करें' : 'Track Status'}
        </button>
      </div>

      {msg && (
        <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-sm ${
          isErr ? 'border-red-300 bg-red-50 text-red-700' : 'border-emerald-300 bg-emerald-50 text-emerald-800'
        }`}>
          {!isErr && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{msg}</span>
        </div>
      )}

      {tab === 'social' && (
        <div className="srs-3d-form-shell overflow-visible">
          <div className="srs-3d-form-crown" />
          <form onSubmit={submitSvc} className="grid gap-4 p-4 sm:p-6 md:grid-cols-2 md:p-8">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'श्रेणी' : 'Category'}</label>
              <select className="srs-input-3d" value={svc.category} onChange={(e) => setSvc({ ...svc, category: e.target.value })}>
                <option value="BLOOD_DONATION">{isHi ? 'रक्तदान सहायता' : 'Blood Donation Assistance'}</option>
                <option value="MEDICAL">{isHi ? 'चिकित्सा सहायता' : 'Medical Assistance'}</option>
                <option value="EDUCATION">{isHi ? 'शिक्षा सहायता' : 'Education Assistance'}</option>
                <option value="POOR_FAMILY">{isHi ? 'गरीब परिवार सहायता' : 'Poor Family Assistance'}</option>
                <option value="EMERGENCY">{isHi ? 'आपातकालीन सहायता' : 'Emergency Assistance'}</option>
                <option value="DISASTER_RELIEF">{isHi ? 'आपदा राहत' : 'Disaster Relief'}</option>
                <option value="CAMPAIGN">{isHi ? 'सामाजिक सेवा अभियान' : 'Social Service Campaign'}</option>
                <option value="PUBLIC_HELP">{isHi ? 'जन सहायता अनुरोध' : 'Public Help Request'}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'जिला *' : 'District *'}</label>
              <SearchableSelect
                required
                name="district_unit_id"
                value={String(svc.district_unit_id)}
                onChange={(val) => setSvc({ ...svc, district_unit_id: val })}
                options={districtOptions}
                placeholder={isHi ? 'जिला चुनें' : 'Select District'}
                searchPlaceholder={isHi ? 'जिला खोजें...' : 'Search district...'}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'आवेदक का नाम *' : 'Applicant Name *'}</label>
              <input required placeholder={isHi ? 'पूरा नाम' : 'Full Name'} className="srs-input-3d" value={svc.applicant_name} onChange={(e) => setSvc({ ...svc, applicant_name: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'मोबाइल नंबर *' : 'Mobile Number *'}</label>
              <input required maxLength={10} placeholder={isHi ? '10 अंकों का मोबाइल' : '10-digit Mobile'} className="srs-input-3d font-mono" value={svc.applicant_mobile} onChange={(e) => setSvc({ ...svc, applicant_mobile: e.target.value.replace(/\D/g, '') })} />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'विषय *' : 'Title *'}</label>
              <input required placeholder={isHi ? 'सहायता अनुरोध का संक्षिप्त विषय' : 'Brief title of request'} className="srs-input-3d" value={svc.title} onChange={(e) => setSvc({ ...svc, title: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'पूरा विवरण *' : 'Details *'}</label>
              <textarea required rows={3} placeholder={isHi ? 'आवश्यक सहायता का विवरण लिखें...' : 'Explain assistance required...'} className="srs-input-3d" value={svc.description} onChange={(e) => setSvc({ ...svc, description: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'प्राथमिकता' : 'Urgency'}</label>
              <select className="srs-input-3d" value={svc.urgency} onChange={(e) => setSvc({ ...svc, urgency: e.target.value })}>
                <option value="NORMAL">{isHi ? 'सामान्य' : 'Normal Urgency'}</option>
                <option value="HIGH">{isHi ? 'उच्च प्राथमिकता' : 'High Urgency'}</option>
                <option value="CRITICAL">{isHi ? 'अत्यंत आवश्यक / आपातकालीन' : 'Critical / Emergency'}</option>
              </select>
            </div>
            <div className="flex items-end">
              <button type="submit" className="btn-primary w-full py-3 text-sm">
                <HeartHandshake className="h-4 w-4" /> {isHi ? 'सहायता अनुरोध भेजें' : 'Submit Assistance Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'complaint' && (
        <div className="srs-3d-form-shell overflow-visible">
          <div className="srs-3d-form-crown" />
          <form onSubmit={submitCmp} className="grid gap-4 p-4 sm:p-6 md:grid-cols-2 md:p-8">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'प्रकार' : 'Type'}</label>
              <select className="srs-input-3d" value={cmp.entry_type} onChange={(e) => setCmp({ ...cmp, entry_type: e.target.value })}>
                <option value="COMPLAINT">{isHi ? 'शिकायत' : 'Complaint'}</option>
                <option value="SUGGESTION">{isHi ? 'सुझाव' : 'Suggestion'}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'जिला (वैकल्पिक)' : 'District (Optional)'}</label>
              <SearchableSelect
                value={String(cmp.district_unit_id)}
                onChange={(val) => setCmp({ ...cmp, district_unit_id: val })}
                options={districtOptions}
                placeholder={isHi ? 'जिला चुनें (वैकल्पिक)' : 'Select District (Optional)'}
                searchPlaceholder={isHi ? 'जिला खोजें...' : 'Search district...'}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'आपका नाम *' : 'Your Name *'}</label>
              <input required placeholder={isHi ? 'पूरा नाम' : 'Full Name'} className="srs-input-3d" value={cmp.complainant_name} onChange={(e) => setCmp({ ...cmp, complainant_name: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'मोबाइल नंबर *' : 'Mobile Number *'}</label>
              <input required maxLength={10} placeholder={isHi ? '10 अंकों का मोबाइल' : '10-digit Mobile'} className="srs-input-3d font-mono" value={cmp.complainant_mobile} onChange={(e) => setCmp({ ...cmp, complainant_mobile: e.target.value.replace(/\D/g, '') })} />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'विषय *' : 'Subject *'}</label>
              <input required placeholder={isHi ? 'संक्षिप्त विषय लिखें' : 'Brief subject'} className="srs-input-3d" value={cmp.subject} onChange={(e) => setCmp({ ...cmp, subject: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'पूरा विवरण *' : 'Description *'}</label>
              <textarea required rows={3} placeholder={isHi ? 'अपनी शिकायत या सुझाव विस्तार से लिखें...' : 'Write complete complaint or suggestion...'} className="srs-input-3d" value={cmp.description} onChange={(e) => setCmp({ ...cmp, description: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className="btn-primary px-6 py-3 text-sm">
                <MessageSquareWarning className="h-4 w-4" /> {isHi ? 'शिकायत / सुझाव दर्ज करें' : 'Submit Complaint / Suggestion'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'track' && (
        <div className="srs-3d-form-shell overflow-hidden">
          <div className="srs-3d-form-crown" />
          <div className="p-6 md:p-8">
            <h2 suppressHydrationWarning className="mb-3 flex items-center gap-2 text-lg font-extrabold text-[#4A0B13]">
              <ShieldCheck className="h-5 w-5 text-[#C24B00]" />
              {lang === 'hi' ? 'शिकायत या अनुरोध की स्थिति ट्रैक करें' : 'Track Complaint or Request Status'}
            </h2>
            <form onSubmit={track} className="flex flex-wrap gap-3">
              <input required placeholder="Tracking Number (e.g. SRS-CMP-2026-0001)" className="srs-input-3d max-w-md font-mono" value={trackNo} onChange={(e) => setTrackNo(e.target.value)} />
              <button type="submit" className="btn-navy px-6 py-2.5 text-sm">
                <Search className="h-4 w-4" /> Track Status
              </button>
            </form>
            {trackRes && (
              <div className="srs-3d-subcard mt-6 space-y-2 p-5 text-sm text-[#4F322B]">
                <div><strong className="text-[#4A0B13]">Tracking No:</strong> <span className="font-mono font-bold">{trackRes.tracking_no}</span> ({trackRes.entry_type})</div>
                <div><strong className="text-[#4A0B13]">Subject:</strong> {trackRes.subject}</div>
                <div><strong className="text-[#4A0B13]">Status:</strong> <span className="badge border border-[#E2BB80] bg-[#FFEDD5] text-[#9A3412]">{trackRes.status}</span></div>
                <div><strong className="text-[#4A0B13]">Resolution:</strong> {trackRes.resolution_details || 'Pending review'}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
