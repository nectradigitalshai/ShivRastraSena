'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Smartphone, ShieldCheck, ArrowRight } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', mobile: '9000000001', pass: 'Admin@123', role: 'All 30 Modules + CMS + DB Isolation' },
  { label: 'National Admin', mobile: '9000000002', pass: 'National@123', role: 'HO Final Approval + AI Call' },
  { label: 'UP State Admin', mobile: '9000000003', pass: 'State@123', role: 'Uttar Pradesh Scope' },
  { label: 'Deoria District Admin', mobile: '9000000004', pass: 'District@123', role: 'Deoria District Scope' },
  { label: 'Media Incharge', mobile: '9000000005', pass: 'Media@123', role: 'Single Upload Gallery' },
  { label: 'Final Member', mobile: '9800000001', pass: 'Member@123', role: 'Member Dashboard + QR ID' },
];

export default function LoginPage() {
  const router = useRouter();
  const { lang, loginSuccess, unlockAdmin, cmsPages } = useApp();
  const pageMeta = cmsPages?.PAGE_LOGIN;
  const [mode, setMode] = useState('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const doPasswordLogin = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const d = await apiFetch('/auth/login', { method: 'POST', body: { identifier, password } });
      loginSuccess(d.token, d.user);
      const isAdm = Boolean(d.user.has_cms_access || d.user.roles?.some((r) => r !== 'MEMBER'));
      if (isAdm) unlockAdmin();
      router.push(isAdm ? '/admin' : '/member');
    } catch (e2) { setErr(e2.message); }
  };

  const sendOtp = async () => {
    setErr(''); setMsg('');
    try {
      const d = await apiFetch('/auth/otp/send', { method: 'POST', body: { mobile, purpose: 'LOGIN' } });
      setOtpSent(true);
      if (d.devOtp) setMsg(`Dev OTP Simulator: ${d.devOtp}`);
    } catch (e2) { setErr(e2.message); }
  };

  const verifyOtpLogin = async (e) => {
    e.preventDefault(); setErr('');
    try {
      const d = await apiFetch('/auth/otp/verify', { method: 'POST', body: { mobile, otp, purpose: 'LOGIN' } });
      loginSuccess(d.token, d.user);
      const isAdm = Boolean(d.user.has_cms_access || d.user.roles?.some((r) => r !== 'MEMBER'));
      if (isAdm) unlockAdmin();
      router.push(isAdm ? '/admin' : '/member');
    } catch (e2) { setErr(e2.message); }
  };

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 lg:grid-cols-12">
      <div className="srs-3d-form-shell overflow-hidden lg:col-span-6">
        <div className="srs-3d-form-crown" />
        <div className="p-6 md:p-8">
          <div className="mb-5 flex items-center gap-3">
            <img src="/logo.webp" alt="Shiv Rashtra Sena" className="h-12 w-12 object-contain drop-shadow" />
            <div>
              <h1 suppressHydrationWarning className="text-2xl font-extrabold text-[#4A0B13]">
                {lang === 'hi'
                  ? (pageMeta?.title_hi || 'पोर्टल लॉगिन')
                  : (pageMeta?.title_en || 'Portal Sign In')}
              </h1>
              <p className="text-[11px] text-[#7E4D37]">
                {lang === 'hi'
                  ? (pageMeta?.content_hi || 'सदस्य डैशबोर्ड या एडमिन पैनल के लिए लॉगिन करें।')
                  : (pageMeta?.content_en || 'Sign in with password or Mobile OTP.')}
              </p>
            </div>
          </div>

          <div className="mb-5 flex gap-2">
            <button onClick={() => setMode('password')} className={mode === 'password' ? 'btn-navy !py-2 text-xs' : 'btn-outline !py-2 text-xs'}>
              <KeyRound className="h-3.5 w-3.5" /> {lang === 'hi' ? 'पासवर्ड' : 'Password'}
            </button>
            <button onClick={() => setMode('otp')} className={mode === 'otp' ? 'btn-navy !py-2 text-xs' : 'btn-outline !py-2 text-xs'}>
              <Smartphone className="h-3.5 w-3.5" /> {lang === 'hi' ? 'मोबाइल OTP' : 'Mobile OTP'}
            </button>
          </div>

          {err && <div className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-xs font-semibold text-red-700">{err}</div>}
          {msg && <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900">{msg}</div>}

          {mode === 'password' ? (
            <form onSubmit={doPasswordLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{lang === 'hi' ? 'मोबाइल नंबर या ईमेल' : 'Mobile or Email'}</label>
                <input required className="srs-input-3d" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="9000000001" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A0B13]">{lang === 'hi' ? 'पासवर्ड' : 'Password'}</label>
                <input required type="password" className="srs-input-3d" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
              <button type="submit" className="btn-primary w-full py-3 text-sm">
                {lang === 'hi' ? 'लॉगिन करें' : 'Sign In'} <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtpLogin} className="space-y-4">
              <div className="flex gap-2">
                <input required maxLength={10} placeholder={lang === 'hi' ? '10 अंकों का मोबाइल' : '10-digit Mobile'} className="srs-input-3d font-mono" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} />
                <button type="button" onClick={sendOtp} className="btn-outline shrink-0 text-xs">{lang === 'hi' ? 'OTP भेजें' : 'Send OTP'}</button>
              </div>
              {otpSent && (
                <>
                  <input required placeholder={lang === 'hi' ? 'OTP दर्ज करें (123456)' : 'Enter OTP (123456)'} className="srs-input-3d font-mono tracking-widest" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} />
                  <button type="submit" className="btn-primary w-full py-3 text-sm">{lang === 'hi' ? 'सत्यापित कर लॉगिन करें' : 'Verify & Login'}</button>
                </>
              )}
            </form>
          )}
        </div>
      </div>

      <div className="card-ornate p-6 lg:col-span-6 md:p-8">
        <h2 suppressHydrationWarning className="flex items-center gap-2 text-base font-extrabold text-[#4A0B13]">
          <ShieldCheck className="h-5 w-5 text-[#C24B00]" />
          {lang === 'hi' ? 'डेमो खाते (स्वतः भरने हेतु क्लिक करें)' : 'Quick Demo Credentials (Click to Fill)'}
        </h2>
        <p className="mb-4 text-xs text-[#6E4938]">
          {lang === 'hi'
            ? 'विभिन्न अधिकार स्तर, मुख्यालय स्वीकृति, CMS पैनल, AI कॉलिंग एवं सदस्य डैशबोर्ड की जाँच करें।'
            : 'Test RBAC scoping, Head Office approval, CMS panel, AI calling & Member Dashboard.'}
        </p>
        <div className="space-y-2.5">
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.mobile}
              type="button"
              onClick={() => { setMode('password'); setIdentifier(a.mobile); setPassword(a.pass); }}
              className="srs-3d-subcard flex w-full items-center justify-between px-4 py-3 text-left text-xs"
            >
              <div>
                <div className="font-extrabold text-[#4A0B13]">{a.label}</div>
                <div className="text-[11px] text-[#7E4D37]">{a.role}</div>
              </div>
              <div className="rounded-md bg-[#FEF4DC] px-2 py-1 font-mono text-[11px] font-bold text-[#9A3412]">{a.mobile} / {a.pass}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
