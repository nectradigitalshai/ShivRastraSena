'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2, Search, ShieldAlert, User, Smartphone, MapPin, ShieldCheck,
  Sparkles, ArrowRight, Loader2, LocateFixed, ChevronRight, Award, QrCode,
  FileCheck2, Building2, Trees
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';
import DigitalIdCard from '@/components/DigitalIdCard';
import SearchableSelect from '@/components/SearchableSelect';
import INDIA_STATES_DISTRICTS from '@/data/indiaStatesDistricts.json';

function normName(v = '') {
  return String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export default function MembershipPage() {
  const { lang, loginSuccess, cmsPages } = useApp();
  const isHi = lang === 'hi';
  const pageMeta = cmsPages?.PAGE_MEMBERSHIP;
  const genderOptions = useMemo(() => [
    { value: 'MALE', label: isHi ? 'पुरुष' : 'Male', searchText: 'male purush man m पुरुष' },
    { value: 'FEMALE', label: isHi ? 'महिला' : 'Female', searchText: 'female mahila woman f महिला' },
    { value: 'OTHER', label: isHi ? 'अन्य' : 'Other', searchText: 'other anya अन्य' },
  ], [isHi]);
  const [tab, setTab] = useState('apply');
  const [paymentCfg, setPaymentCfg] = useState(null);

  // Live backend org units for enriching Hindi names when available
  const [orgStates, setOrgStates] = useState([]);
  const [orgDistricts, setOrgDistricts] = useState([]);

  // All-India Location Cascade State
  const [assemblies, setAssemblies] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [localities, setLocalities] = useState([]);
  const [loadingAsm, setLoadingAsm] = useState(false);
  const [loadingMandal, setLoadingMandal] = useState(false);
  const [loadingLoc, setLoadingLoc] = useState(false);
  const [pinLookupList, setPinLookupList] = useState([]);
  const [loadingPin, setLoadingPin] = useState(false);
  const [customAsm, setCustomAsm] = useState('');
  const [customMandal, setCustomMandal] = useState('');
  const [customLocality, setCustomLocality] = useState('');

  const [form, setForm] = useState({
    full_name: '', father_or_husband_name: '', dob: '', gender: 'MALE',
    mobile: '', email: '', address: '', pincode: '',
    state_name: '', district_name: '', assembly_name: '', mandal_name: '',
    area_type: 'RURAL', // 'RURAL' (Gramin) | 'URBAN' (Shahar)
    locality_name: '',
    requested_type: 'ORDINARY', declaration_accepted: true,
    consent_ai_call: true, consent_whatsapp: true, consent_public_phone: false,
  });

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [createdCard, setCreatedCard] = useState(null);

  const [lookupQ, setLookupQ] = useState('');
  const [lookupRes, setLookupRes] = useState(null);

  useEffect(() => {
    apiFetch('/payments/config').then(setPaymentCfg).catch(() => {});
    apiFetch('/org/units?level_code=STATE').then((d) => setOrgStates(d.units || [])).catch(() => {});
    apiFetch('/org/units?level_code=DISTRICT').then((d) => setOrgDistricts(d.units || [])).catch(() => {});
  }, []);

  // ALL 36 States & UTs of India merged with any custom DB states
  const allStates = useMemo(() => {
    const dbByNorm = new Map(orgStates.map((s) => [normName(s.name_en), s]));
    const list = INDIA_STATES_DISTRICTS.map((item) => ({
      name_en: item.state,
      name_hi: dbByNorm.get(normName(item.state))?.name_hi || '',
      districts: item.districts,
    }));
    const seen = new Set(list.map((s) => normName(s.name_en)));
    for (const s of orgStates) {
      if (!seen.has(normName(s.name_en))) {
        list.push({ name_en: s.name_en, name_hi: s.name_hi || '', districts: [] });
      }
    }
    return list.sort((a, b) => a.name_en.localeCompare(b.name_en, 'en'));
  }, [orgStates]);

  const activeStateObj = useMemo(
    () => allStates.find((s) => s.name_en === form.state_name) || null,
    [allStates, form.state_name]
  );

  // ALL real Districts of selected State
  const stateDistricts = useMemo(() => {
    if (!activeStateObj) return [];
    const dbByNorm = new Map(orgDistricts.map((d) => [normName(d.name_en), d]));
    return (activeStateObj.districts || [])
      .map((dName) => ({
        name_en: dName,
        name_hi: dbByNorm.get(normName(dName))?.name_hi || '',
      }))
      .sort((a, b) => a.name_en.localeCompare(b.name_en, 'en'));
  }, [activeStateObj, orgDistricts]);

  // Fetch REAL Assembly Constituencies + REAL Blocks when District changes
  useEffect(() => {
    if (!form.state_name || !form.district_name) {
      setAssemblies([]);
      setMandals([]);
      setLocalities([]);
      return;
    }

    setLoadingAsm(true);
    apiFetch(`/geo/assemblies?state=${encodeURIComponent(form.state_name)}&district=${encodeURIComponent(form.district_name)}`)
      .then((d) => setAssemblies(d.assemblies || []))
      .catch(() => setAssemblies([]))
      .finally(() => setLoadingAsm(false));

    setLoadingMandal(true);
    apiFetch(`/geo/mandals?state=${encodeURIComponent(form.state_name)}&district=${encodeURIComponent(form.district_name)}`)
      .then((d) => setMandals(d.mandals || []))
      .catch(() => setMandals([]))
      .finally(() => setLoadingMandal(false));
  }, [form.state_name, form.district_name]);

  // Fetch REAL Cities/Towns (URBAN) OR Gram Panchayats (RURAL) + exact PIN codes when Block or Area Type changes
  useEffect(() => {
    if (!form.state_name || !form.district_name || !form.mandal_name || form.mandal_name === '__OTHER__') {
      setLocalities([]);
      return;
    }
    const cleanAsm = form.assembly_name === '__OTHER__' ? customAsm : form.assembly_name;
    setLoadingLoc(true);
    apiFetch(
      `/geo/localities?state=${encodeURIComponent(form.state_name)}&district=${encodeURIComponent(form.district_name)}&assembly=${encodeURIComponent(cleanAsm || '')}&mandal=${encodeURIComponent(form.mandal_name)}&area_type=${form.area_type}`
    )
      .then((d) => setLocalities(d.items || []))
      .catch(() => setLocalities([]))
      .finally(() => setLoadingLoc(false));
  }, [form.state_name, form.district_name, form.assembly_name, form.mandal_name, form.area_type, customAsm]);

  // Reverse lookup when user enters any 6-digit PIN Code
  useEffect(() => {
    if (form.pincode.length !== 6) {
      setPinLookupList([]);
      return;
    }
    setLoadingPin(true);
    apiFetch(`/geo/pincode/${form.pincode}`)
      .then((d) => setPinLookupList(d.panchayats || []))
      .catch(() => setPinLookupList([]))
      .finally(() => setLoadingPin(false));
  }, [form.pincode]);

  // Memoized searchable options arrays
  const stateOptions = useMemo(
    () => allStates.map((s) => ({
      value: s.name_en,
      label: isHi ? (s.name_hi || s.name_en) : s.name_en,
      sublabel: isHi ? `${s.districts.length} जिले` : `${s.districts.length} Districts`,
      searchText: `${s.name_en} ${s.name_hi}`,
    })),
    [allStates, isHi]
  );

  const districtOptions = useMemo(
    () => stateDistricts.map((d) => ({
      value: d.name_en,
      label: isHi ? (d.name_hi || d.name_en) : d.name_en,
      searchText: `${d.name_en} ${d.name_hi}`,
    })),
    [stateDistricts, isHi]
  );

  const assemblyOptions = useMemo(
    () => assemblies.map((a) => ({
      value: a.name,
      label: a.ac_no ? `${a.ac_no} — ${a.name}` : a.name,
      sublabel: a.name_hi || (a.ac_no ? `Vidhan Sabha Seat #${a.ac_no}` : ''),
      searchText: `${a.ac_no || ''} ${a.name} ${a.name_hi || ''}`,
    })),
    [assemblies]
  );

  const mandalOptions = useMemo(
    () => mandals.map((m) => ({
      value: m.name,
      label: m.name_hi ? `${m.name_hi} (${m.name})` : m.name,
      sublabel: m.code ? `Block Code: ${m.code}` : '',
      searchText: `${m.name} ${m.name_hi || ''}`,
    })),
    [mandals]
  );

  const localityOptions = useMemo(
    () => localities.map((l) => ({
      value: `${l.name}::${l.pincode}`,
      label: l.name,
      sublabel: `PIN ${l.pincode}${l.branchType ? ` • ${l.branchType}` : ''}${l.block ? ` • ${l.block}` : ''}`,
      searchText: `${l.name} ${l.pincode} ${l.block || ''}`,
      raw: l,
    })),
    [localities]
  );

  const sendOtp = async () => {
    setErrorMsg('');
    if (form.mobile.length !== 10) {
      setErrorMsg(lang === 'hi' ? 'कृपया 10 अंकों का वैध मोबाइल नंबर दर्ज करें।' : 'Please enter a valid 10-digit mobile number.');
      return;
    }
    try {
      const d = await apiFetch('/auth/otp/send', { method: 'POST', body: { mobile: form.mobile, purpose: 'REGISTRATION' } });
      setOtpSent(true);
      if (d.devOtp) setDevOtpHint(`Dev OTP Simulator: ${d.devOtp}`);
    } catch (e) { setErrorMsg(e.message); }
  };

  const verifyOtp = async () => {
    setErrorMsg('');
    try {
      await apiFetch('/auth/otp/verify', { method: 'POST', body: { mobile: form.mobile, otp: otpCode, purpose: 'REGISTRATION' } });
      setOtpVerified(true);
      setStatusMsg(lang === 'hi' ? 'मोबाइल नंबर सफलतापूर्वक OTP से सत्यापित हो गया!' : 'Mobile number verified successfully with OTP!');
    } catch (e) { setErrorMsg(e.message); }
  };

  const selectedLocalityObj = useMemo(() => {
    if (!form.locality_name || form.locality_name === '__OTHER__') return null;
    const hit = localityOptions.find((o) => o.value === form.locality_name);
    return hit?.raw || null;
  }, [form.locality_name, localityOptions]);

  const resolvedAsm = form.assembly_name === '__OTHER__' ? customAsm.trim() : form.assembly_name;
  const resolvedMandal = form.mandal_name === '__OTHER__' ? customMandal.trim() : form.mandal_name;
  const resolvedLocality = form.locality_name === '__OTHER__'
    ? customLocality.trim()
    : (selectedLocalityObj?.name || form.locality_name.split('::')[0] || '');

  const submitForm = async (e) => {
    e.preventDefault();
    setErrorMsg(''); setStatusMsg('');
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        assembly_name: resolvedAsm,
        mandal_name: resolvedMandal,
        city_name: form.area_type === 'URBAN' ? resolvedLocality : '',
        gram_panchayat_name: form.area_type === 'RURAL' ? resolvedLocality : '',
      };
      const d = await apiFetch('/auth/register-temp', { method: 'POST', body: payload });
      loginSuccess(d.token, d.user);
      const me = await apiFetch('/auth/me');
      setCreatedCard(me.cards?.[0] || null);
      setStatusMsg(isHi
        ? `बधाई! आपकी अस्थायी सदस्यता संख्या: ${d.tempMemberNo} (स्थिति: अस्थायी / स्वीकृति लंबित)`
        : `Congratulations! Your Temporary Membership No: ${d.tempMemberNo} (Status: TEMPORARY / PENDING APPROVAL)`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const doLookup = async (e) => {
    e.preventDefault();
    setErrorMsg(''); setLookupRes(null);
    try {
      const d = await apiFetch(`/members/status-lookup?q=${encodeURIComponent(lookupQ)}`);
      setLookupRes(d);
    } catch (err) { setErrorMsg(err.message); }
  };

  const step1Done = Boolean(form.full_name.trim() && form.father_or_husband_name.trim() && form.dob);
  const step2Done = otpVerified;
  const step3Done = Boolean(form.state_name && form.district_name && form.pincode.length === 6);
  const step4Done = Boolean(step1Done && step2Done && step3Done && form.address.trim() && form.declaration_accepted);

  const steps = [
    { num: 1, icon: User, label: lang === 'hi' ? 'व्यक्तिगत विवरण' : 'Personal Info', done: step1Done },
    { num: 2, icon: Smartphone, label: lang === 'hi' ? 'मोबाइल OTP' : 'OTP Verify', done: step2Done },
    { num: 3, icon: MapPin, label: lang === 'hi' ? 'संपूर्ण पता चयन' : 'Location Hierarchy', done: step3Done },
    { num: 4, icon: FileCheck2, label: lang === 'hi' ? 'सहमति एवं QR ID' : 'Consent & QR ID', done: step4Done },
  ];

  const locationTrail = [
    form.state_name,
    form.district_name,
    resolvedAsm,
    resolvedMandal,
    form.mandal_name ? (form.area_type === 'URBAN' ? (isHi ? 'शहरी' : 'Urban') : (isHi ? 'ग्रामीण' : 'Rural')) : '',
    resolvedLocality,
    form.pincode.length === 6 ? `PIN ${form.pincode}` : '',
  ].filter(Boolean);

  const isUrban = form.area_type === 'URBAN';

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      {/* 1. Royal Hero Header */}
      <section className="card-ornate overflow-hidden p-6 md:p-8">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C8A15A] bg-gradient-to-r from-[#FFF6E0] to-[#F5DC9B] px-3.5 py-1 text-[11px] font-bold tracking-wider text-[#4A0B13]">
              <Sparkles className="h-3.5 w-3.5 text-[#C24B00]" />
              {lang === 'hi' ? 'निःशुल्क ऑनलाइन सदस्यता • तुरंत QR डिजिटल आईडी' : 'FREE MEMBERSHIP • INSTANT QR DIGITAL ID'}
            </span>
            <h1 suppressHydrationWarning className="text-3xl font-extrabold leading-tight md:text-4xl">
              <span className="srs-title-gradient">
                {lang === 'hi'
                  ? (pageMeta?.title_hi || 'ऑनलाइन सदस्यता प्रणाली')
                  : (pageMeta?.title_en || 'Open Membership System')}
              </span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5E3A30]">
              {lang === 'hi'
                ? (pageMeta?.content_hi || 'मोबाइल OTP सत्यापन के साथ निःशुल्क अस्थायी सदस्यता और राष्ट्रीय मुख्यालय स्वीकृति से स्थायी QR डिजिटल आईडी कार्ड।')
                : (pageMeta?.content_en || 'Free Temporary Membership with mandatory Mobile OTP verification → Final Permanent Membership approved exclusively by National Head Office.')}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-3 sm:gap-2.5 lg:col-span-4">
            {[
              { icon: MapPin, val: '36', lbl: lang === 'hi' ? 'राज्य/UT' : 'States/UTs' },
              { icon: QrCode, val: '784', lbl: lang === 'hi' ? 'जिले' : 'Districts' },
              { icon: Award, val: '4.1K+', lbl: lang === 'hi' ? 'विधानसभा' : 'Assemblies' },
            ].map((stat) => (
              <div key={stat.lbl} className="srs-3d-subcard p-3 text-center">
                <stat.icon className="mx-auto mb-1 h-4 w-4 text-[#C24B00]" />
                <div className="text-lg font-extrabold tabular-nums text-[#4A0B13]">{stat.val}</div>
                <div className="text-[10px] font-semibold text-[#7E4D37]">{stat.lbl}</div>
              </div>
            ))}
          </div>
        </div>

        {paymentCfg && !paymentCfg.onlinePaymentEnabled && (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-[#E2BB80] bg-[#FFF6E0] px-4 py-2.5 text-xs font-semibold text-[#7A3F06]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#EE6600]" />
            {isHi
              ? 'ऑनलाइन भुगतान वर्तमान में बंद है। भविष्य में UPI एवं पेमेंट गेटवे जोड़ने हेतु प्रणाली तैयार है।'
              : 'Online payment is currently disabled. Architecture is ready for future UPI & Payment Gateway integration.'}
          </div>
        )}
      </section>

      {/* Mode Switch Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setTab('apply')}
          className={tab === 'apply' ? 'btn-navy px-5 py-2.5 text-sm shadow-lg' : 'btn-outline px-5 py-2.5 text-sm'}
        >
          <User className="h-4 w-4" /> {isHi ? 'नया आवेदन (निःशुल्क अस्थायी)' : 'New Application (Free Temp)'}
        </button>
        <button
          type="button"
          onClick={() => setTab('status')}
          className={tab === 'status' ? 'btn-navy px-5 py-2.5 text-sm shadow-lg' : 'btn-outline px-5 py-2.5 text-sm'}
        >
          <Search className="h-4 w-4" /> {isHi ? 'आवेदन की स्थिति जांचें' : 'Application Status Lookup'}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 shadow-sm">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 shadow-sm">
          {statusMsg}
        </div>
      )}

      {/* ==================== 3D ANIMATED APPLICATION FORM ==================== */}
      {tab === 'apply' && !createdCard && (
        <div className="srs-3d-form-shell overflow-visible">
          <div className="srs-3d-form-crown" />

          <form onSubmit={submitForm} className="space-y-6 p-4 sm:space-y-7 sm:p-6 md:p-9">
            {/* Live 4-Step Animated Progress Stepper */}
            <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 sm:gap-3 md:grid-cols-4">
              {steps.map((s) => (
                <div
                  key={s.num}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-all duration-300 ${
                    s.done
                      ? 'border-emerald-400 bg-gradient-to-r from-emerald-50 to-emerald-100/80 shadow-sm'
                      : 'border-[#DFC48D] bg-white/80'
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold transition-all duration-300 ${
                      s.done
                        ? 'bg-emerald-600 text-white shadow'
                        : 'bg-gradient-to-br from-[#4A0B13] to-[#7E1E2A] text-[#F5D696]'
                    }`}
                  >
                    {s.done ? <CheckCircle2 className="h-4 w-4" /> : s.num}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A5D19]">{isHi ? `चरण ${s.num}` : `Step ${s.num}`}</div>
                    <div className="truncate text-xs font-extrabold text-[#4A0B13]">{s.label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* SECTION 1: Personal Details (z-30 so Gender searchable dropdown floats cleanly) */}
            <div className="srs-3d-subcard relative z-30 space-y-4 p-4 sm:p-5 md:p-6">
              <div className="flex items-center gap-2.5 border-b border-[#E2BB80]/50 pb-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF8B2E] to-[#C94800] text-white shadow-md">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <h2 suppressHydrationWarning className="text-sm font-extrabold text-[#4A0B13]">
                    {lang === 'hi' ? '1. व्यक्तिगत जानकारी' : '1. Personal Information'}
                  </h2>
                  <p className="text-[11px] text-[#7E4D37]">
                    {lang === 'hi' ? 'यह विवरण आपके डिजिटल आईडी कार्ड पर प्रदर्शित होगा।' : 'These details will appear on your QR Digital ID Card.'}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'पूरा नाम *' : 'Full Name *'}</label>
                  <input required placeholder={isHi ? 'अपना पूरा नाम लिखें' : 'Enter full name'} className="srs-input-3d" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'पिता / पति का नाम *' : 'Father / Husband Name *'}</label>
                  <input required placeholder={isHi ? 'पिता या पति का नाम लिखें' : 'Father / Husband name'} className="srs-input-3d" value={form.father_or_husband_name} onChange={(e) => setForm({ ...form, father_or_husband_name: e.target.value })} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'जन्मतिथि *' : 'Date of Birth *'}</label>
                  <input required type="date" className="srs-input-3d" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'लिंग' : 'Gender'}</label>
                    <SearchableSelect
                      value={form.gender}
                      onChange={(val) => setForm({ ...form, gender: val || 'MALE' })}
                      options={genderOptions}
                      placeholder={isHi ? 'चुनें' : 'Gender'}
                      searchPlaceholder={isHi ? 'खोजें...' : 'Search gender...'}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'ईमेल (वैकल्पिक)' : 'Email (Optional)'}</label>
                    <input type="email" placeholder="example@mail.com" className="srs-input-3d" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 2: Mandatory OTP Verification */}
            <div className={`srs-3d-subcard relative z-20 p-5 md:p-6 ${otpVerified ? '!border-emerald-400 !bg-gradient-to-br !from-emerald-50/90 !to-white' : ''}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-md ${otpVerified ? 'bg-emerald-600' : 'bg-gradient-to-br from-[#64131E] to-[#3A070E]'}`}>
                    {otpVerified ? <ShieldCheck className="h-4 w-4" /> : <Smartphone className="h-4 w-4 text-[#F5D696]" />}
                  </div>
                  <div>
                    <h2 suppressHydrationWarning className="text-sm font-extrabold text-[#4A0B13]">
                      {lang === 'hi' ? '2. अनिवार्य मोबाइल OTP सत्यापन *' : '2. Mandatory Mobile OTP Verification *'}
                    </h2>
                    <p className="text-[11px] text-[#7E4D37]">
                      {lang === 'hi' ? 'डुप्लिकेट सदस्यता रोकने हेतु मोबाइल सत्यापन आवश्यक है।' : 'Prevents duplicate mobile numbers & registrations.'}
                    </p>
                  </div>
                </div>
                {otpVerified && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {isHi ? 'OTP सत्यापित' : 'OTP Verified'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  required maxLength={10} placeholder={isHi ? '10 अंकों का मोबाइल नंबर' : '10-digit Mobile Number'}
                  disabled={otpVerified}
                  className="srs-input-3d max-w-xs font-mono tracking-wider"
                  value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '') })}
                />
                {!otpVerified && (
                  <button type="button" onClick={sendOtp} className="btn-primary !py-2.5 px-5 text-xs">
                    {otpSent ? (isHi ? 'OTP पुनः भेजें' : 'Resend OTP') : (isHi ? 'OTP भेजें' : 'Send OTP')}
                  </button>
                )}
              </div>
              {otpSent && !otpVerified && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <input placeholder={isHi ? '6 अंकों का OTP दर्ज करें' : 'Enter 6-digit OTP'} maxLength={6} className="srs-input-3d w-full sm:max-w-[200px] font-mono tracking-widest" value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))} />
                  <button type="button" onClick={verifyOtp} className="btn-navy !py-2.5 px-5 text-xs">{isHi ? 'OTP सत्यापित करें' : 'Verify OTP'}</button>
                  {devOtpHint && (
                    <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900">
                      {devOtpHint}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* SECTION 3: 7-STEP SEARCHABLE ALL-INDIA LOCATION HIERARCHY */}
            <div className="srs-3d-subcard relative z-20 space-y-5 p-5 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2BB80]/50 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF8B2E] to-[#C94800] text-white shadow-md">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 suppressHydrationWarning className="text-sm font-extrabold text-[#4A0B13]">
                      {lang === 'hi' ? '3. संपूर्ण भारत पता चयन (खोज सुविधा सहित)' : '3. All-India Location Hierarchy (All Searchable)'}
                    </h2>
                    <p className="text-[11px] text-[#7E4D37]">
                      {lang === 'hi'
                        ? 'राज्य → जिला → विधानसभा → ब्लॉक → शहरी/ग्रामीण → शहर/ग्राम पंचायत → स्वतः पिन कोड'
                        : 'State → District → Assembly → Block → Urban/Rural → City or Gram Panchayat → Auto PIN Code'}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-[#C8A15A] bg-[#FEF4DC] px-2.5 py-0.5 text-[10px] font-bold text-[#4A0B13]">
                  {isHi ? 'हिन्दी एवं अंग्रेज़ी खोज' : 'Hindi & English Search'}
                </span>
              </div>

              {/* Live Breadcrumb Trail Pill */}
              {locationTrail.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E2BB80] bg-gradient-to-r from-[#4A0B13] to-[#64131E] px-3.5 py-2 text-[11px] font-semibold text-[#FFF4DC] shadow-sm">
                  <LocateFixed className="h-3.5 w-3.5 text-[#F5D696]" />
                  {locationTrail.map((part, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5">
                      {i > 0 && <ChevronRight className="h-3 w-3 text-[#F5D696]/70" />}
                      <span className={i === locationTrail.length - 1 ? 'font-bold text-[#F5D696]' : ''}>{part}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Row 1: State -> District -> Assembly -> Block */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* 1. STATE / UT */}
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#4A0B13]">
                    <span>{isHi ? '1. राज्य / केंद्र शासित प्रदेश *' : '1. State / Union Territory *'}</span>
                    <span className="text-[10px] font-semibold text-[#C24B00]">{allStates.length} {isHi ? 'राज्य/UT' : 'States/UTs'}</span>
                  </label>
                  <SearchableSelect
                    required
                    name="state_name"
                    value={form.state_name}
                    onChange={(val) => {
                      setForm({
                        ...form,
                        state_name: val,
                        district_name: '',
                        assembly_name: '',
                        mandal_name: '',
                        locality_name: '',
                        pincode: '',
                      });
                      setCustomAsm(''); setCustomMandal(''); setCustomLocality('');
                    }}
                    options={stateOptions}
                    placeholder={isHi ? 'राज्य चुनें' : 'Select State'}
                    searchPlaceholder={isHi ? 'राज्य खोजें (उदा. उत्तर प्रदेश, बिहार)...' : 'Search state (e.g. UP, Bihar, Maharashtra)...'}
                  />
                </div>

                {/* 2. DISTRICT */}
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#4A0B13]">
                    <span>{isHi ? '2. जिला *' : '2. District *'}</span>
                    {form.state_name && (
                      <span className="text-[10px] font-semibold text-[#C24B00]">{stateDistricts.length} {isHi ? 'जिले' : 'Districts'}</span>
                    )}
                  </label>
                  <SearchableSelect
                    required
                    name="district_name"
                    disabled={!form.state_name}
                    value={form.district_name}
                    onChange={(val) => {
                      setForm({
                        ...form,
                        district_name: val,
                        assembly_name: '',
                        mandal_name: '',
                        locality_name: '',
                        pincode: '',
                      });
                      setCustomAsm(''); setCustomMandal(''); setCustomLocality('');
                    }}
                    options={districtOptions}
                    placeholder={form.state_name ? (isHi ? 'जिला चुनें' : 'Select District') : (isHi ? 'पहले राज्य चुनें' : 'Select State first')}
                    searchPlaceholder={isHi ? 'जिला खोजें (उदा. कुशीनगर, देवरिया)...' : 'Search district (e.g. Kushinagar, Deoria)...'}
                  />
                </div>

                {/* 3. ASSEMBLY / VIDHAN SABHA */}
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#4A0B13]">
                    <span>{isHi ? '3. विधानसभा क्षेत्र' : '3. Assembly Constituency'}</span>
                    {!loadingAsm && form.district_name && (
                      <span className="text-[10px] font-semibold text-[#C24B00]">{assemblies.length} {isHi ? 'सीटें' : 'Seats'}</span>
                    )}
                  </label>
                  <SearchableSelect
                    disabled={!form.district_name}
                    loading={loadingAsm}
                    value={form.assembly_name}
                    onChange={(val) => setForm({ ...form, assembly_name: val, locality_name: '', pincode: '' })}
                    options={assemblyOptions}
                    allowCustom
                    customLabel={isHi ? 'अन्य विधानसभा (स्वयं लिखें)' : 'Other Assembly (Type manually)'}
                    placeholder={form.district_name ? (isHi ? 'विधानसभा चुनें' : 'Select Assembly') : (isHi ? 'पहले जिला चुनें' : 'Select District first')}
                    searchPlaceholder={isHi ? 'विधानसभा या सीट संख्या खोजें...' : 'Search assembly or seat no. (e.g. 329, Khadda)...'}
                  />
                  {form.assembly_name === '__OTHER__' && (
                    <input
                      placeholder={isHi ? 'विधानसभा का नाम लिखें' : 'Enter Assembly Name'}
                      className="srs-input-3d mt-2"
                      value={customAsm}
                      onChange={(e) => setCustomAsm(e.target.value)}
                    />
                  )}
                </div>

                {/* 4. BLOCK / MANDAL */}
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#4A0B13]">
                    <span>{isHi ? '4. ब्लॉक (मंडल)' : '4. Block (Mandal)'}</span>
                    {!loadingMandal && form.district_name && (
                      <span className="text-[10px] font-semibold text-[#C24B00]">{mandals.length} {isHi ? 'ब्लॉक' : 'Blocks'}</span>
                    )}
                  </label>
                  <SearchableSelect
                    disabled={!form.district_name}
                    loading={loadingMandal}
                    value={form.mandal_name}
                    onChange={(val) => {
                      setForm({ ...form, mandal_name: val, locality_name: '', pincode: '' });
                      setCustomLocality('');
                    }}
                    options={mandalOptions}
                    allowCustom
                    customLabel={isHi ? 'अन्य ब्लॉक (स्वयं लिखें)' : 'Other Block (Type manually)'}
                    placeholder={form.district_name ? (isHi ? 'ब्लॉक चुनें' : 'Select Block') : (isHi ? 'पहले जिला चुनें' : 'Select District first')}
                    searchPlaceholder={isHi ? 'ब्लॉक खोजें...' : 'Search block (e.g. Nebua, Baitalpur)...'}
                  />
                  {form.mandal_name === '__OTHER__' && (
                    <input
                      placeholder={isHi ? 'ब्लॉक / मंडल का नाम लिखें' : 'Enter Block / Mandal Name'}
                      className="srs-input-3d mt-2"
                      value={customMandal}
                      onChange={(e) => setCustomMandal(e.target.value)}
                    />
                  )}
                </div>
              </div>

              {/* Step 5: URBAN / RURAL SELECTOR */}
              <div className="rounded-xl border border-[#DFC48D] bg-gradient-to-r from-[#FFF9EB] via-[#FFFDF7] to-[#FFF9EB] p-4">
                <label className="mb-2.5 block text-xs font-extrabold text-[#4A0B13]">
                  {isHi ? '5. क्षेत्र का प्रकार चुनें (ग्रामीण या शहरी) *' : '5. Select Area Type (Rural or Urban) *'}
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, area_type: 'RURAL', locality_name: '', pincode: '' }));
                      setCustomLocality('');
                    }}
                    className={`flex items-center justify-center gap-2.5 rounded-xl border-2 px-4 py-3 text-xs font-extrabold transition-all duration-200 sm:text-sm ${
                      !isUrban
                        ? 'border-[#EE6600] bg-gradient-to-r from-[#4A0B13] to-[#6B1520] text-[#FFF4DC] shadow-lg scale-[1.01]'
                        : 'border-[#DFC48D] bg-white text-[#4A0B13] hover:border-[#EE6600] hover:bg-[#FFF6E0]'
                    }`}
                  >
                    <Trees className={`h-4 w-4 ${!isUrban ? 'text-[#F5D696]' : 'text-[#C24B00]'}`} />
                    <span>{isHi ? 'ग्रामीण (ग्राम पंचायत)' : 'Rural (Gram Panchayat)'}</span>
                    {!isUrban && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, area_type: 'URBAN', locality_name: '', pincode: '' }));
                      setCustomLocality('');
                    }}
                    className={`flex items-center justify-center gap-2.5 rounded-xl border-2 px-4 py-3 text-xs font-extrabold transition-all duration-200 sm:text-sm ${
                      isUrban
                        ? 'border-[#EE6600] bg-gradient-to-r from-[#4A0B13] to-[#6B1520] text-[#FFF4DC] shadow-lg scale-[1.01]'
                        : 'border-[#DFC48D] bg-white text-[#4A0B13] hover:border-[#EE6600] hover:bg-[#FFF6E0]'
                    }`}
                  >
                    <Building2 className={`h-4 w-4 ${isUrban ? 'text-[#F5D696]' : 'text-[#C24B00]'}`} />
                    <span>{isHi ? 'शहरी (शहर / नगर)' : 'Urban (City / Town)'}</span>
                    {isUrban && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  </button>
                </div>
              </div>

              {/* Row 3: Dynamic City/Town (Urban) OR Gram Panchayat (Rural) -> Auto-Fetch PIN Code */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* 6. CITY / TOWN OR GRAM PANCHAYAT */}
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#4A0B13]">
                    <span>
                      {isUrban
                        ? (isHi ? '6. शहर / नगर का नाम *' : '6. City / Town Name *')
                        : (isHi ? '6. ग्राम पंचायत / डाकघर का नाम *' : '6. Gram Panchayat / Post Office *')}
                    </span>
                    {!loadingLoc && localities.length > 0 && (
                      <span className="text-[10px] font-semibold text-[#C24B00]">
                        {localities.length} {isUrban ? (isHi ? 'शहर/नगर' : 'Cities/Towns') : (isHi ? 'ग्राम पंचायत' : 'GPs/POs')}
                      </span>
                    )}
                  </label>
                  <SearchableSelect
                    disabled={!form.mandal_name || form.mandal_name === '__OTHER__'}
                    loading={loadingLoc}
                    value={form.locality_name}
                    onChange={(val) => {
                      if (val === '__OTHER__') {
                        setForm((f) => ({ ...f, locality_name: val }));
                        return;
                      }
                      const hit = localityOptions.find((o) => o.value === val);
                      setForm((f) => ({
                        ...f,
                        locality_name: val,
                        pincode: hit?.raw?.pincode || f.pincode,
                      }));
                    }}
                    options={localityOptions}
                    allowCustom
                    customLabel={
                      isUrban
                        ? (isHi ? 'अन्य शहर या वार्ड (स्वयं लिखें)' : 'Other City / Ward (Type manually)')
                        : (isHi ? 'अन्य ग्राम पंचायत या गाँव (स्वयं लिखें)' : 'Other Gram Panchayat / Village (Type manually)')
                    }
                    placeholder={
                      !form.mandal_name
                        ? (isHi ? 'पहले ब्लॉक चुनें' : 'Select Block first')
                        : isUrban
                          ? (isHi ? 'शहर / नगर चुनें' : 'Select City / Town')
                          : (isHi ? 'ग्राम पंचायत चुनें' : 'Select Gram Panchayat')
                    }
                    searchPlaceholder={
                      isUrban
                        ? (isHi ? 'शहर या पिनकोड खोजें...' : 'Search city/town or PIN...')
                        : (isHi ? 'ग्राम पंचायत या पिनकोड खोजें...' : 'Search gram panchayat or PIN...')
                    }
                  />
                  {form.locality_name === '__OTHER__' && (
                    <input
                      placeholder={isUrban ? (isHi ? 'शहर / वार्ड का नाम लिखें' : 'Enter City / Town / Ward Name') : (isHi ? 'ग्राम पंचायत / गाँव का नाम लिखें' : 'Enter Gram Panchayat / Village Name')}
                      className="srs-input-3d mt-2"
                      value={customLocality}
                      onChange={(e) => setCustomLocality(e.target.value)}
                    />
                  )}
                </div>

                {/* 7. AUTO-FETCHED PIN CODE */}
                <div>
                  <label className="mb-1 flex items-center justify-between text-xs font-bold text-[#4A0B13]">
                    <span>{isHi ? '7. पिन कोड (स्वतः प्राप्त) *' : '7. PIN Code (Auto-Fetched) *'}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                      {loadingPin && <Loader2 className="h-3 w-3 animate-spin" />}
                      {form.pincode.length === 6 && !loadingPin && pinLookupList.length > 0 && (isHi ? '✓ सत्यापित पिनकोड' : '✓ Verified PIN')}
                    </span>
                  </label>
                  <input
                    required
                    maxLength={6}
                    placeholder={isHi ? 'चयन पर स्वतः भरेगा या 6 अंकों का पिनकोड लिखें' : 'Auto-fills on selection or enter 6-digit PIN'}
                    className="srs-input-3d font-mono font-bold tracking-widest"
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })}
                  />
                  {pinLookupList.length > 0 && !selectedLocalityObj && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-semibold text-[#7E4D37]">PIN matches:</span>
                      {pinLookupList.slice(0, 5).map((po) => (
                        <button
                          key={`${po.name}-${po.pincode}`}
                          type="button"
                          onClick={() => {
                            const matchedOpt = localityOptions.find(
                              (o) => o.raw.name.toLowerCase() === po.name.toLowerCase() && o.raw.pincode === po.pincode
                            );
                            if (matchedOpt) {
                              setForm((f) => ({ ...f, locality_name: matchedOpt.value, pincode: po.pincode }));
                            } else {
                              setForm((f) => ({ ...f, locality_name: '__OTHER__', pincode: po.pincode }));
                              setCustomLocality(po.name);
                            }
                          }}
                          className="rounded-md border border-[#DFC48D] bg-[#FEF4DC] px-2 py-0.5 text-[10px] font-semibold text-[#4A0B13] hover:bg-[#EE6600] hover:text-white"
                        >
                          {po.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{isHi ? 'पूरा पता *' : 'Street Address *'}</label>
                <textarea required rows={2} placeholder={isHi ? 'मकान संख्या, मोहल्ला / गाँव, प्रमुख स्थल...' : 'House no., mohalla / village, landmark...'} className="srs-input-3d" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
            </div>

            {/* SECTION 4: Consents & Declaration */}
            <div className="srs-3d-subcard relative z-10 space-y-3 p-5 text-xs md:p-6">
              <div className="flex items-center gap-2 font-extrabold text-[#4A0B13]">
                <ShieldCheck className="h-4 w-4 text-[#C24B00]" />
                {isHi ? '4. सहमति एवं आवश्यक घोषणा' : '4. Communication Consent & Declaration'}
              </div>
              <label className="flex cursor-pointer items-start gap-2.5 text-[#4F322B]">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#EE6600]" checked={form.consent_ai_call} onChange={(e) => setForm({ ...form, consent_ai_call: e.target.checked })} />
                <span>{isHi ? 'मुझे संगठन की बैठकों एवं कार्यक्रमों की स्वचालित AI वॉइस कॉल प्राप्त करने की सहमति है।' : 'I consent to receive automated AI Voice Calls for organizational meetings and events.'}</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 text-[#4F322B]">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#EE6600]" checked={form.consent_whatsapp} onChange={(e) => setForm({ ...form, consent_whatsapp: e.target.checked })} />
                <span>{isHi ? 'मुझे WhatsApp पर आधिकारिक सूचना एवं आमंत्रण प्राप्त करने की सहमति है।' : 'I consent to receive official notices and invitations on WhatsApp.'}</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E2BB80] bg-[#FFF8E6] p-3 font-bold text-[#4A0B13]">
                <input type="checkbox" required className="mt-0.5 h-4 w-4 accent-[#EE6600]" checked={form.declaration_accepted} onChange={(e) => setForm({ ...form, declaration_accepted: e.target.checked })} />
                <span>{isHi ? 'मैं घोषणा करता/करती हूँ कि दी गई जानकारी सत्य है और मैं शिव राष्ट्र सेना के संविधान एवं गोपनीयता नीति से सहमत हूँ। *' : 'I declare that the information provided is true and I agree to the Constitution and Privacy Policy of Shiv Rashtra Sena. *'}</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="text-xs text-[#6E4938]">
                {otpVerified
                  ? (isHi ? '✓ OTP सत्यापित — आवेदन जमा करने और डिजिटल आईडी बनाने के लिए तैयार!' : '✓ OTP verified — Ready to submit & generate your instant QR Digital ID!')
                  : (isHi ? 'आवेदन जमा करने हेतु पहले चरण 2 में मोबाइल OTP सत्यापित करें।' : 'Complete Mobile OTP Verification (Step 2) to enable submission.')}
              </div>
              <button
                type="submit"
                disabled={!otpVerified || submitting}
                className="btn-primary px-8 py-3.5 text-sm shadow-xl transition hover:scale-[1.02] disabled:hover:scale-100"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {submitting ? (isHi ? 'जमा हो रहा है...' : 'Submitting...') : (isHi ? 'अस्थायी सदस्यता आवेदन जमा करें' : 'Submit Temporary Membership Application')}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== INSTANT QR DIGITAL ID CARD ==================== */}
      {tab === 'apply' && createdCard && (
        <div className="srs-3d-form-shell overflow-hidden">
          <div className="srs-3d-form-crown" />
          <div className="p-6 md:p-8">
            <h2 suppressHydrationWarning className="mb-4 flex items-center gap-2 text-2xl font-extrabold text-[#4A0B13]">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              {isHi ? 'आपका अस्थायी डिजिटल आईडी कार्ड तैयार है!' : 'Your Temporary Digital ID Card is Ready!'}
            </h2>
            <DigitalIdCard card={createdCard} />
          </div>
        </div>
      )}

      {/* ==================== 3D STATUS LOOKUP ==================== */}
      {tab === 'status' && (
        <div className="srs-3d-form-shell overflow-hidden">
          <div className="srs-3d-form-crown" />
          <div className="p-6 md:p-8">
            <h2 suppressHydrationWarning className="mb-3 text-lg font-extrabold text-[#4A0B13]">
              {lang === 'hi' ? 'सदस्यता आवेदन की स्थिति जांचें' : 'Check Membership Application Status'}
            </h2>
            <form onSubmit={doLookup} className="flex flex-wrap gap-3">
              <input
                required
                placeholder="Enter Mobile Number or Membership ID (e.g. 9800000001)"
                className="srs-input-3d max-w-md"
                value={lookupQ}
                onChange={(e) => setLookupQ(e.target.value)}
              />
              <button type="submit" className="btn-navy px-6 py-2.5 text-sm">
                <Search className="h-4 w-4" /> Check Status
              </button>
            </form>
            {lookupRes?.found && (
              <div className="srs-3d-subcard mt-6 p-5 text-sm">
                <div className="flex items-center gap-2">
                  <span className={`badge ${lookupRes.tier === 'FINAL' ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'}`}>{lookupRes.tier}</span>
                  <span className="font-extrabold text-[#4A0B13]">{lookupRes.record.full_name}</span>
                </div>
                <div className="mt-3 space-y-1 text-xs text-[#5E3A30]">
                  <div><strong>Member No:</strong> {lookupRes.record.permanent_member_no || lookupRes.record.temp_member_no}</div>
                  <div><strong>Status:</strong> {lookupRes.record.status}</div>
                  <div><strong>District:</strong> {lookupRes.record.district_hi}, {lookupRes.record.state_hi}</div>
                  {lookupRes.record.qr_token && (
                    <a href={`/verify/${lookupRes.record.qr_token}`} className="mt-3 inline-flex items-center gap-1 font-bold text-[#C24B00] hover:underline">
                      Open QR Verification Record <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
