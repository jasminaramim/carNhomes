import React, { useState } from 'react';
import {
  ChevronDown,
  LayoutDashboard,
  LocateFixed,
  LogOut,
  MapPin,
  Menu,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Store,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BrandLogo } from './BrandLogo';
import { BANGLADESH_LOCATIONS } from '../lib/validation';

const NAV_LINKS = [
  { label: 'হোম', path: '/' },
  { label: 'গাড়ি', path: '/cars' },
  { label: 'বাইক', path: '/bikes' },
  { label: 'প্রপার্টি', path: '/properties' },
  { label: 'এক্সেসরিজ', path: '/accessories' },
  { label: 'ভিডিও', path: '/videos' },
  { label: 'যোগাযোগ', path: '/contact' },
];

export const Header: React.FC = () => {
  const {
    route,
    navigate,
    user,
    profile,
    isAdmin,
    logout,
    cartCount,
    setCartOpen,
    selectedLocation,
    setSelectedLocation,
    detectLocation,
    detectingLocation,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === '/') return route === '/' || route === '';
    return route.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[70px] sm:h-[78px] flex items-center justify-between gap-6">
        <button
          onClick={() => {
            navigate('/');
            setMobileOpen(false);
          }}
          className="cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0f7640] rounded"
          aria-label="CarNhomes হোম"
        >
          <BrandLogo />
        </button>

        <nav className="hidden lg:flex items-center gap-6" aria-label="প্রধান নেভিগেশন">
          {NAV_LINKS.map((link) => (
            <button
              key={link.path}
              onClick={() => navigate(link.path)}
              className={`relative py-1 text-[15px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive(link.path)
                  ? 'text-[#0f7640]'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {link.label}
              {isActive(link.path) && (
                <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-[#0f7640] rounded-full" />
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Location Selector */}
          <div className="relative hidden md:block">
            <button
              onClick={() => setLocOpen((o) => !o)}
              aria-label="এলাকা নির্বাচন করুন"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-slate-200/80"
            >
              <MapPin className="w-3.5 h-3.5 text-[#0f7640] shrink-0" />
              <span className="max-w-[90px] truncate">{selectedLocation || 'সকল এলাকা'}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>
            {locOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setLocOpen(false)} aria-hidden="true" />
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-lg p-2 z-20 max-h-80 overflow-y-auto">
                  <button
                    onClick={() => {
                      detectLocation();
                      setLocOpen(false);
                    }}
                    disabled={detectingLocation}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-[#0f7640] bg-[#edf8f1] hover:bg-[#dbf3e4] mb-1.5 cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    {detectingLocation ? 'লোকেশন খুঁজছে...' : 'আমার বর্তমান লোকেশন'}
                  </button>
                  <button
                    onClick={() => {
                      setSelectedLocation('');
                      setLocOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                      !selectedLocation ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    সকল এলাকা (বাংলাদেশ)
                  </button>
                  {BANGLADESH_LOCATIONS.map((loc) => (
                    <button
                      key={loc}
                      onClick={() => {
                        setSelectedLocation(loc);
                        setLocOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                        selectedLocation === loc
                          ? 'bg-[#edf8f1] font-semibold text-[#0f7640]'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            onClick={() => setCartOpen(true)}
            aria-label="শপিং কার্ট খুলুন"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e58524] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          {user ? (
            <div className="relative hidden sm:block">
              <button
                onClick={() => setAccountOpen((o) => !o)}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4 text-[#0f7640]" />
                <span className="max-w-[110px] truncate">
                  {profile?.displayName || user.displayName || 'অ্যাকাউন্ট'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
              {accountOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setAccountOpen(false)} aria-hidden="true" />
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-20">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {profile?.displayName || user.displayName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{user.email}</p>
                    </div>
                    <button
                      onClick={() => {
                        setAccountOpen(false);
                        navigate('/dashboard');
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <LayoutDashboard className="w-4 h-4 text-slate-400" />
                      আমার অ্যাকাউন্ট
                    </button>
                    <button
                      onClick={() => {
                        setAccountOpen(false);
                        navigate('/seller');
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Store className="w-4 h-4 text-slate-400" />
                      বিক্রেতা ড্যাশবোর্ড
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => {
                          setAccountOpen(false);
                          navigate('/admin');
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-[#0f7640] font-semibold hover:bg-[#edf8f1] cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        অ্যাডমিন ড্যাশবোর্ড
                      </button>
                    )}
                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        onClick={() => {
                          setAccountOpen(false);
                          void logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        লগআউট
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <button
              onClick={() => navigate('/auth')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-4 h-4" />
              লগইন / সাইন আপ
            </button>
          )}

          <button
            onClick={() => navigate(user ? '/seller' : '/auth')}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-medium hover:bg-[#0c5e33] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            বিজ্ঞাপন দিন
          </button>

          <button
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'মেনু বন্ধ করুন' : 'মেনু খুলুন'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1 shadow-lg">
          {NAV_LINKS.map((link) => (
            <button
              key={link.path}
              onClick={() => {
                navigate(link.path);
                setMobileOpen(false);
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                isActive(link.path) ? 'bg-[#edf8f1] text-[#0f7640]' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {link.label}
            </button>
          ))}
          <button
            onClick={() => {
              navigate('/privacy');
              setMobileOpen(false);
            }}
            className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            প্রাইভেসি পলিসি
          </button>
          <div className="border-t border-slate-100 pt-3 mt-2 space-y-2">
            {/* Mobile Location Selector */}
            <div className="px-1 flex items-center gap-2">
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                aria-label="এলাকা নির্বাচন করুন"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white text-slate-700"
              >
                <option value="">সকল এলাকা (বাংলাদেশ)</option>
                {BANGLADESH_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
              <button
                onClick={() => detectLocation()}
                disabled={detectingLocation}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#edf8f1] text-[#0f7640] text-xs font-semibold shrink-0"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {detectingLocation ? '...' : 'GPS'}
              </button>
            </div>
            {user ? (
              <>
                <button
                  onClick={() => {
                    navigate('/dashboard');
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <LayoutDashboard className="w-4 h-4 text-[#0f7640]" />
                  আমার অ্যাকাউন্ট
                </button>
                <button
                  onClick={() => {
                    navigate('/seller');
                    setMobileOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Store className="w-4 h-4 text-[#0f7640]" />
                  বিক্রেতা ড্যাশবোর্ড
                </button>
                {isAdmin && (
                  <button
                    onClick={() => {
                      navigate('/admin');
                      setMobileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0f7640] bg-[#edf8f1]"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    অ্যাডমিন ড্যাশবোর্ড
                  </button>
                )}
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4" />
                  লগআউট
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  navigate('/auth');
                  setMobileOpen(false);
                }}
                className="w-full py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-800"
              >
                লগইন / রেজিস্টার
              </button>
            )}
            <button
              onClick={() => {
                navigate(user ? '/seller' : '/auth');
                setMobileOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              বিজ্ঞাপন দিন
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
