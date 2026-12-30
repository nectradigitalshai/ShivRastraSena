'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KeyRound, Smartphone, ShieldCheck, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/context';

export default function LoginPage() {
  const router = useRouter();
  const { lang, loginSuccess, unlockAdmin, cmsPages } = useApp();
  const isHi = lang === 'hi';
  const pageMeta = cmsPages?.PAGE_LOGIN;

  const [mode, setMode] = useState('password');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const doPasswordLogin = async (e) => {
    e.preventDefault();
    setErr('');
    if (!identifier.trim() || !password) {
      setErr(isHi ? 'कृपया ID और पासवर्ड दोनों दर्ज करें।' : 'Please enter both ID and Password.');
      return;
    }
    setLoading(true);
    try {
      const d = await apiFetch('/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password },
      });
      loginSuccess(d.token, d.user);
      const isAdm = Boolean(d.user.has_cms_access || d.user.roles?.some((r) => r !== 'MEMBER'));
      if (isAdm) unlockAdmin();
      router.push(isAdm ? '/admin' : '/member');
    } catch (e2) {
      setErr(e2.message || (isHi ? 'गलत ID या पासवर्ड।' : 'Invalid ID or Password.'));
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async () => {
    setErr('');
    setMsg('');
    if (mobile.length !== 10) {
      setErr(isHi ? 'कृपया 10 अंकों का वैध मोबाइल नंबर दर्ज करें।' : 'Please enter a valid 10-digit mobile number.');
      return;
    }
    try {
      await apiFetch('/auth/otp/send', { method: 'POST', body: { mobile, purpose: 'LOGIN' } });
      setOtpSent(true);
      setMsg(isHi ? 'OTP भेजा गया। कृपया अपना 6 अंकों का OTP दर्ज करें।' : 'OTP sent. Please enter your 6-digit OTP.');
    } catch (e2) {
      setErr(e2.message);
    }
  };

  const verifyOtpLogin = async (e) => {
    e.preventDefault();
    setErr('');
    if (!otp.trim()) {
      setErr(isHi ? 'कृपया OTP दर्ज करें।' : 'Please enter the OTP.');
      return;
    }
    setLoading(true);
    try {
      const d = await apiFetch('/auth/otp/verify', { method: 'POST', body: { mobile, otp: otp.trim(), purpose: 'LOGIN' } });
      loginSuccess(d.token, d.user);
      // OTP login is strictly for Members — never unlocks Admin Panel
      router.push('/member');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="srs-3d-form-shell overflow-hidden">
        <div className="srs-3d-form-crown" />
        <div className="bg-gradient-to-br from-[#4A0B13] via-[#5E111B] to-[#31050A] px-6 py-7 text-center text-[#FFF4DC]">
          <img src="/logo.webp" alt="Shiv Rashtra Sena" className="mx-auto mb-3 h-14 w-14 object-contain drop-shadow" />
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-[#C8A15A]/60 bg-black/25 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5D696]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {isHi ? 'सुरक्षित पोर्टल प्रवेश' : 'Secure Portal Access'}
          </div>
          <h1 suppressHydrationWarning className="mt-1 text-2xl font-extrabold">
            {isHi
              ? (pageMeta?.title_hi || 'पोर्टल लॉगिन')
              : (pageMeta?.title_en || 'Portal Sign In')}
          </h1>
          <p className="mt-1 text-xs text-[#E2CFAF]">
            {isHi
              ? 'लॉगिन करने के लिए अपनी ID एवं पासवर्ड दर्ज करें।'
              : 'Enter your ID and Password to sign in securely.'}
          </p>
        </div>

        <div className="p-6 md:p-7">
          <div className="mb-5 flex gap-2">
            <button
              type="button"
              onClick={() => { setMode('password'); setErr(''); setMsg(''); }}
              className={mode === 'password' ? 'btn-navy flex-1 !py-2 text-xs' : 'btn-outline flex-1 !py-2 text-xs'}
            >
              <KeyRound className="h-3.5 w-3.5" /> {isHi ? 'ID व पासवर्ड' : 'ID & Password'}
            </button>
            <button
              type="button"
              onClick={() => { setMode('otp'); setErr(''); setMsg(''); }}
              className={mode === 'otp' ? 'btn-navy flex-1 !py-2 text-xs' : 'btn-outline flex-1 !py-2 text-xs'}
            >
              <Smartphone className="h-3.5 w-3.5" /> {isHi ? 'सदस्य OTP' : 'Member OTP'}
            </button>
          </div>

          {err && (
            <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700">
              {err}
            </div>
          )}
          {msg && (
            <div className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800">
              {msg}
            </div>
          )}

          {mode === 'password' ? (
            <form onSubmit={doPasswordLogin} autoComplete="off" className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A0B13]">
                  {isHi ? 'मोबाइल नंबर या ईमेल ID *' : 'Mobile Number or Email ID *'}
                </label>
                <input
                  required
                  autoComplete="off"
                  className="srs-input-3d notranslate"
                  translate="no"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={isHi ? 'अपना मोबाइल या ईमेल दर्ज करें' : 'Enter mobile number or email'}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#4A0B13]">
                  {isHi ? 'पासवर्ड *' : 'Password *'}
                </label>
                <div className="relative">
                  <input
                    required
                    type={showPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    className="srs-input-3d pr-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isHi ? 'अपना पासवर्ड दर्ज करें' : 'Enter your password'}
                  />
                  <button
                    type="button"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#7E4D37] hover:text-[#4A0B13]"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-sm">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {loading ? (isHi ? 'सत्यापित हो रहा है...' : 'Signing In...') : (isHi ? 'लॉगिन करें' : 'Sign In')}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtpLogin} autoComplete="off" className="space-y-4">
              <div className="rounded-lg border border-[#E2BB80] bg-[#FFF8E6] px-3 py-2 text-[11px] font-medium text-[#6E4938]">
                {isHi
                  ? 'OTP लॉगिन केवल सदस्यों के लिए है। एडमिन कृपया ID एवं पासवर्ड से लॉगिन करें।'
                  : 'OTP login is strictly for Members. Admins must sign in with ID & Password.'}
              </div>
              <div className="flex gap-2">
                <input
                  required
                  maxLength={10}
                  autoComplete="off"
                  placeholder={isHi ? '10 अंकों का मोबाइल नंबर' : '10-digit Mobile Number'}
                  className="srs-input-3d font-mono"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                />
                <button type="button" onClick={sendOtp} className="btn-outline shrink-0 text-xs">
                  {isHi ? 'OTP भेजें' : 'Send OTP'}
                </button>
              </div>
              {otpSent && (
                <>
                  <input
                    required
                    maxLength={6}
                    autoComplete="off"
                    placeholder={isHi ? '6 अंकों का OTP दर्ज करें' : 'Enter 6-digit OTP'}
                    className="srs-input-3d font-mono tracking-widest"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  />
                  <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-sm">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {isHi ? 'सत्यापित कर लॉगिन करें' : 'Verify & Login'}
                  </button>
                </>
              )}
            </form>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-[#E2BB80]/45 pt-3 text-[11px] text-[#7E4D37]">
            <Link href="/" className="font-semibold hover:text-[#EE6600]">
              {isHi ? '← होमपेज पर जाएँ' : '← Back to Website'}
            </Link>
            <Link href="/admin" className="font-semibold text-[#C24B00] hover:underline">
              {isHi ? 'एडमिन लॉगिन →' : 'Admin Login →'}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
