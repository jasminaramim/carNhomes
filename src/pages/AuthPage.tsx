import React, { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useApp } from '../contexts/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { Eye, EyeOff, KeyRound, Mail } from 'lucide-react';

export const AuthPage: React.FC = () => {
  const { user, isAdmin, signInWithGoogle, loginWithEmail, registerWithEmail, navigate, notify } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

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

  const handleAuthError = (err: unknown) => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/operation-not-allowed') {
      notify(
        'ফায়ারবেস কনসোলে ইমেইল/পাসওয়ার্ড লগইন এখনো চালু করা হয়নি। এখন Google দিয়ে লগইন করুন অথবা Firebase Auth Sign-in methods থেকে Email/Password চালু করুন।',
        'error'
      );
      return;
    }
    notify((err as Error)?.message || 'লগইন ব্যর্থ হয়েছে।', 'error');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        notify('পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে। আপনার ইনবক্স চেক করুন।', 'success');
        setMode('login');
      } else if (mode === 'register') {
        await registerWithEmail(name.trim(), email.trim(), password);
        notify('অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।', 'success');
        navigate('/dashboard');
      } else {
        const signedInUser = await loginWithEmail(email.trim(), password);
        notify('কারএনহোমস-এ আবার স্বাগতম!', 'success');
        navigate(signedInUser.role === 'admin' ? '/admin' : '/dashboard');
      }
    } catch (err) {
      handleAuthError(err);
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
              : 'পাসওয়ার্ড রিসেট করুন'}
        </h1>
        <p className="text-sm text-slate-500 text-center mt-1 mb-6">
          বিজ্ঞাপন, অর্ডার, উইশলিস্ট এবং ক্রেতার বার্তা পরিচালনা করুন।
        </p>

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

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">পূর্ণ নাম</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ইমেইল ঠিকানা</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                placeholder="you@example.com"
              />
            </div>
          </div>
          {mode !== 'reset' && (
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
                  title={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:opacity-60 cursor-pointer"
          >
            {busy
              ? 'অনুগ্রহ করে অপেক্ষা করুন...'
              : mode === 'login'
                ? 'ইমেইল দিয়ে লগইন করুন'
                : mode === 'register'
                  ? 'অ্যাকাউন্ট তৈরি করুন'
                  : 'রিসেট ইমেইল পাঠান'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {mode === 'login' ? (
            <>
              <button onClick={() => setMode('register')} className="text-[#0f7640] font-medium hover:underline cursor-pointer">
                নতুন অ্যাকাউন্ট তৈরি করুন
              </button>
              <button onClick={() => setMode('reset')} className="text-slate-500 hover:underline cursor-pointer">
                পাসওয়ার্ড ভুলে গেছেন?
              </button>
            </>
          ) : (
            <button onClick={() => setMode('login')} className="text-[#0f7640] font-medium hover:underline cursor-pointer">
              লগইনে ফিরে যান
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
