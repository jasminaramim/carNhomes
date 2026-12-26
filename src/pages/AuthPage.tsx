import React, { useEffect, useState } from 'react';
import { auth } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { CheckCircle2, Clock, Eye, EyeOff, KeyRound, Mail, RefreshCw, ShieldCheck } from 'lucide-react';

type AuthMode = 'login' | 'register' | 'reset' | 'reset-otp';

interface ApiJson {
  error?: string;
  message?: string;
  retryAfterSeconds?: number;
  resendCooldownSeconds?: number;
  devOtp?: string;
  verified?: boolean;
  reset?: boolean;
  token?: string;
  user?: {
    uid: string;
    email: string;
    displayName: string;
    emailVerified: boolean;
    photoURL: string;
    role: 'admin' | 'seller' | 'customer';
  };
}

export const AuthPage: React.FC = () => {
  const { user, isAdmin, signInWithGoogle, loginWithEmail, navigate, notify } = useApp();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  // Inline signup email verification state
  const [signupOtpSent, setSignupOtpSent] = useState(false);
  const [signupEmailVerified, setSignupEmailVerified] = useState(false);
  const [sendingSignupOtp, setSendingSignupOtp] = useState(false);
  const [verifyingSignupOtp, setVerifyingSignupOtp] = useState(false);

  // Live 1-second resend OTP countdown timer
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  if (user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">আপনি সফলভাবে লগইন করেছেন</h1>
          <p className="text-sm text-slate-500 mt-2 mb-6">{user.email}</p>
          <div className="flex flex-col gap-2.5">
            {isAdmin && (
              <button
                onClick={() => navigate('/admin')}
                className="w-full py-2.5 rounded-lg bg-[#0c2317] text-white text-sm font-medium cursor-pointer"
              >
                অ্যাডমিন ড্যাশবোর্ডে যান
              </button>
            )}
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-medium cursor-pointer"
            >
              আমার অ্যাকাউন্টে যান
            </button>
            <button
              onClick={() => navigate('/seller')}
              className="w-full py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
            >
              বিক্রেতা ড্যাশবোর্ডে যান
            </button>
          </div>
        </div>
      </div>
    );
  }

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
  };

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const postAuthJson = async (url: string, body: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: ApiJson }> => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as ApiJson;
    if (res.status === 429 && data.retryAfterSeconds) {
      setResendSeconds(data.retryAfterSeconds);
    }
    return { ok: res.ok, status: res.status, data };
  };

  const handleSendSignupOtp = async () => {
    if (!isValidEmail(email)) {
      notify('অনুগ্রহ করে আগে সঠিক ইমেইল ঠিকানা লিখুন।', 'error');
      return;
    }
    if (resendSeconds > 0 || sendingSignupOtp) return;
    setSendingSignupOtp(true);
    try {
      const endpoint = signupOtpSent ? '/api/auth/resend-otp' : '/api/auth/send-signup-otp';
      const { ok, data } = await postAuthJson(endpoint, {
        email: email.trim(),
        purpose: 'signup',
      });
      if (!ok) {
        notify(data.error || 'OTP পাঠানো যায়নি।', 'error');
        return;
      }
      setSignupOtpSent(true);
      setSignupEmailVerified(false);
      setOtp('');
      setResendSeconds(data.resendCooldownSeconds || 60);
      setDevOtpHint(data.devOtp || '');
      notify(data.message || 'আপনার ইমেইলে OTP পাঠানো হয়েছে।', 'success');
    } catch {
      notify('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    } finally {
      setSendingSignupOtp(false);
    }
  };

  const handleVerifySignupOtp = async () => {
    if (otp.trim().length !== 6) {
      notify('৬ সংখ্যার সঠিক OTP কোড লিখুন।', 'error');
      return;
    }
    setVerifyingSignupOtp(true);
    try {
      const { ok, data } = await postAuthJson('/api/auth/verify-otp', {
        email: email.trim(),
        purpose: 'signup',
        otp: otp.trim(),
      });
      if (!ok) {
        notify(data.error || 'OTP যাচাই ব্যর্থ হয়েছে।', 'error');
        return;
      }
      setSignupEmailVerified(true);
      setDevOtpHint('');
      notify('ইমেইল সফলভাবে যাচাই হয়েছে! এখন অ্যাকাউন্ট তৈরি করুন।', 'success');
    } catch {
      notify('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    } finally {
      setVerifyingSignupOtp(false);
    }
  };

  const handleResendResetOtp = async () => {
    if (resendSeconds > 0 || !email.trim()) return;
    setResending(true);
    try {
      const { ok, data } = await postAuthJson('/api/auth/resend-otp', {
        email: email.trim(),
        purpose: 'reset',
      });
      if (!ok) {
        notify(data.error || 'OTP পাঠানো যায়নি।', 'error');
        return;
      }
      setResendSeconds(data.resendCooldownSeconds || 60);
      setDevOtpHint(data.devOtp || '');
      notify(data.message || 'নতুন OTP পাঠানো হয়েছে।', 'success');
    } catch {
      notify('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    } finally {
      setResending(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setOtp('');
    setDevOtpHint('');
    setSignupOtpSent(false);
    setSignupEmailVerified(false);
    setResendSeconds(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') {
        if (!signupEmailVerified) {
          notify('অ্যাকাউন্ট তৈরি করার আগে ইমেইল OTP দিয়ে যাচাই করুন।', 'error');
          return;
        }
        const { ok, data } = await postAuthJson('/api/auth/register', {
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (!ok) {
          notify(data.error || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।', 'error');
          return;
        }
        notify('অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে! স্বাগতম।', 'success');
        const signedInUser = await loginWithEmail(email.trim(), password);
        switchMode('login');
        navigate(signedInUser.role === 'admin' ? '/admin' : '/dashboard');
        return;
      }

      if (mode === 'reset') {
        const { ok, data } = await postAuthJson('/api/auth/forgot-password', {
          email: email.trim(),
          purpose: 'reset',
        });
        if (!ok) {
          notify(data.error || 'OTP পাঠানো যায়নি।', 'error');
          return;
        }
        setResendSeconds(data.resendCooldownSeconds || 60);
        setDevOtpHint(data.devOtp || '');
        setOtp('');
        setNewPassword('');
        setMode('reset-otp');
        notify(data.message || 'পাসওয়ার্ড রিসেট OTP পাঠানো হয়েছে।', 'success');
        return;
      }

      if (mode === 'reset-otp') {
        const { ok, data } = await postAuthJson('/api/auth/reset-password', {
          email: email.trim(),
          otp: otp.trim(),
          newPassword,
        });
        if (!ok) {
          notify(data.error || 'পাসওয়ার্ড রিসেট ব্যর্থ হয়েছে।', 'error');
          return;
        }
        notify(data.message || 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!', 'success');
        setPassword('');
        setNewPassword('');
        switchMode('login');
        return;
      }

      // Login
      const signedInUser = await loginWithEmail(email.trim(), password);
      notify('কারএনহোমস-এ আবার স্বাগতম!', 'success');
      navigate(signedInUser.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      notify((err as Error)?.message || 'লগইন ব্যর্থ হয়েছে।', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12 sm:py-16 space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-7 sm:p-8">
        <div className="flex justify-center mb-5">
          <BrandLogo />
        </div>
        <h1 className="text-2xl font-bold text-slate-900 text-center">
          {mode === 'login'
            ? 'কারএনহোমস-এ লগইন করুন'
            : mode === 'register'
              ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
              : mode === 'reset'
                ? 'পাসওয়ার্ড রিসেট করুন'
                : 'নতুন পাসওয়ার্ড সেট করুন'}
        </h1>
        <p className="text-sm text-slate-500 text-center mt-1 mb-6">
          {mode === 'reset-otp'
            ? `${email} ঠিকানায় পাঠানো ৬ সংখ্যার OTP কোডটি লিখুন (মেয়াদ ৫ মিনিট)।`
            : mode === 'reset'
              ? 'আপনার নিবন্ধিত ইমেইল ঠিকানা লিখুন — পাসওয়ার্ড রিসেট করার জন্য ৬ সংখ্যার OTP পাঠানো হবে।'
              : mode === 'register'
                ? 'প্রথমে ইমেইল OTP দিয়ে যাচাই করুন, তারপর আপনার অ্যাকাউন্ট তৈরি করুন।'
                : 'বিজ্ঞাপন, অর্ডার, উইশলিস্ট এবং ক্রেতার বার্তা পরিচালনা করুন।'}
        </p>

        {mode !== 'reset' && mode !== 'reset-otp' && (
          <>
            <button
              type="button"
              onClick={async () => {
                await signInWithGoogle();
                if (auth.currentUser) navigate('/dashboard');
              }}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition-colors cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Google দিয়ে লগইন করুন
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">অথবা ইমেইল</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
          </>
        )}

        {devOtpHint && (mode === 'reset-otp' || (mode === 'register' && signupOtpSent && !signupEmailVerified)) && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
            <span>Dev Mode OTP কোড:</span>
            <span className="font-mono font-bold text-sm tracking-widest">{devOtpHint}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete={mode === 'login' ? 'on' : 'off'} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">পূর্ণ নাম</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="আপনার পূর্ণ নাম"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
          )}

          {mode !== 'reset-otp' && (
            <div className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-700">ইমেইল ঠিকানা</label>
              <div className="flex items-stretch gap-2">
                <div className="relative flex-1 min-w-0">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (mode === 'register' && (signupOtpSent || signupEmailVerified)) {
                        setSignupOtpSent(false);
                        setSignupEmailVerified(false);
                        setOtp('');
                        setDevOtpHint('');
                        setResendSeconds(0);
                      }
                    }}
                    className={`w-full pl-9 pr-3 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30 ${
                      mode === 'register' && signupEmailVerified
                        ? 'border-[#0f7640] bg-[#edf8f1]/50'
                        : 'border-slate-300'
                    }`}
                    placeholder="you@example.com"
                  />
                </div>

                {mode === 'register' && (
                  signupEmailVerified ? (
                    <span className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#e8f5ee] text-[#0f7640] border border-[#b7e2c7] text-xs font-bold whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!isValidEmail(email) || sendingSignupOtp || resendSeconds > 0}
                      onClick={() => void handleSendSignupOtp()}
                      className="px-3.5 py-2 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-xs font-bold whitespace-nowrap shrink-0 disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      {sendingSignupOtp
                        ? 'পাঠানো হচ্ছে...'
                        : resendSeconds > 0
                          ? `Resend (${formatCountdown(resendSeconds)})`
                          : signupOtpSent
                            ? 'Resend OTP'
                            : 'Verify Email'}
                    </button>
                  )
                )}
              </div>

              {/* Inline OTP Input Field after clicking Verify Email */}
              {mode === 'register' && signupOtpSent && !signupEmailVerified && (
                <div className="p-3.5 rounded-xl bg-[#f2faf5] border border-[#cce7d7] space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>ইমেইলে পাঠানো ৬ সংখ্যার OTP লিখুন (মেয়াদ ৫ মিনিট):</span>
                    {resendSeconds > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0f7640] whitespace-nowrap">
                        <Clock className="w-3 h-3" />
                        {formatCountdown(resendSeconds)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-stretch gap-2">
                    <div className="relative flex-1 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-[#0f7640] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        key="signup-otp-input"
                        id="signup-otp-code"
                        name="signup_otp_code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#b7e2c7] bg-white text-sm font-mono tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={otp.length !== 6 || verifyingSignupOtp}
                      onClick={() => void handleVerifySignupOtp()}
                      className="px-4 py-2 rounded-lg bg-[#e58524] hover:bg-[#cf7215] text-white text-xs font-bold whitespace-nowrap shrink-0 disabled:bg-slate-300 disabled:text-slate-500 cursor-pointer disabled:cursor-not-allowed transition-colors"
                    >
                      {verifyingSignupOtp ? 'যাচাই...' : 'Verify OTP'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">পাসওয়ার্ড</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'reset-otp' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">৬ সংখ্যার OTP কোড</label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    key="reset-otp-input"
                    id="reset-otp-code"
                    name="reset_otp_code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">নতুন পাসওয়ার্ড</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    key="reset-new-password"
                    id="reset-new-password"
                    name="reset_new_password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড"
                    className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <Clock className="w-3.5 h-3.5 text-[#0f7640]" />
                  {resendSeconds > 0
                    ? `পুনরায় পাঠানো যাবে ${formatCountdown(resendSeconds)} পরে`
                    : 'নতুন OTP পাঠানোর জন্য প্রস্তুত'}
                </span>
                <button
                  type="button"
                  disabled={resendSeconds > 0 || resending}
                  onClick={() => void handleResendResetOtp()}
                  className="inline-flex items-center gap-1 font-semibold text-[#0f7640] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                  {resending ? 'পাঠানো হচ্ছে...' : 'Resend OTP'}
                </button>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy || (mode === 'register' && !signupEmailVerified)}
            className="w-full py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            {busy
              ? 'অনুগ্রহ করে অপেক্ষা করুন...'
              : mode === 'login'
                ? 'ইমেইল দিয়ে লগইন করুন'
                : mode === 'register'
                  ? signupEmailVerified
                    ? 'অ্যাকাউন্ট তৈরি করুন'
                    : 'আগে ইমেইল যাচাই করুন'
                  : mode === 'reset'
                    ? 'OTP পাঠান'
                    : 'পাসওয়ার্ড পরিবর্তন করুন'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {mode === 'login' ? (
            <>
              <button onClick={() => switchMode('register')} className="text-[#0f7640] font-medium hover:underline cursor-pointer">
                নতুন অ্যাকাউন্ট তৈরি করুন
              </button>
              <button onClick={() => switchMode('reset')} className="text-slate-500 hover:underline cursor-pointer">
                পাসওয়ার্ড ভুলে গেছেন?
              </button>
            </>
          ) : (
            <button
              onClick={() => switchMode('login')}
              className="text-[#0f7640] font-medium hover:underline cursor-pointer"
            >
              লগইনে ফিরে যান
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
