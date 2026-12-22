import React, { useState } from 'react';
import {
  Bike,
  Building2,
  Car,
  ChevronDown,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  PlayCircle,
  Plus,
  Search,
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
  { label: 'Home', path: '/' },
  { label: 'Cars', path: '/cars' },
  { label: 'Bikes', path: '/bikes' },
  { label: 'Properties', path: '/properties' },
  { label: 'Accessories', path: '/accessories' },
  { label: 'Videos', path: '/videos' },
  { label: 'Contact', path: '/contact' },
];

const MOBILE_BOTTOM_NAV = [
  { label: 'Home', path: '/', icon: Home },
  { label: 'Cars', path: '/cars', icon: Car },
  { label: 'Bikes', path: '/bikes', icon: Bike },
  { label: 'Property', path: '/properties', icon: Building2 },
  { label: 'Accessories', path: '/accessories', icon: Package },
  { label: 'Videos', path: '/videos', icon: PlayCircle },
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
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');

  const isActive = (path: string) => {
    if (path === '/') return route === '/' || route === '';
    return route.startsWith(path);
  };

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = headerSearch.trim();
    const basePath = route.startsWith('/bikes')
      ? '/bikes'
      : route.startsWith('/properties')
        ? '/properties'
        : route.startsWith('/accessories')
          ? '/accessories'
          : '/cars';
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (selectedLocation && basePath !== '/accessories') params.set('loc', selectedLocation);
    const qs = params.toString();
    navigate(`${basePath}${qs ? `?${qs}` : ''}`);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6">
          {/* Main Top Row */}
          <div className="h-[64px] sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
            {/* Left: Mobile 3-line menu BEFORE logo, then Logo */}
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0 min-w-0">
              <button
                onClick={() => setMobileOpen((o) => !o)}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <button
                onClick={() => {
                  navigate('/');
                  setMobileOpen(false);
                }}
                className="cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0f7640] rounded"
                aria-label="CarNhomes Home"
              >
                <BrandLogo />
              </button>

              {/* Desktop Area Selector */}
              <div className="relative hidden xl:block ml-1">
                <button
                  onClick={() => setLocOpen((o) => !o)}
                  aria-label="Select Area"
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-slate-200/80"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#0f7640] shrink-0" />
                  <span className="max-w-[92px] truncate">{selectedLocation || 'All Areas'}</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
                {locOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setLocOpen(false)} aria-hidden="true" />
                    <div className="absolute left-0 mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-lg p-2 z-20 max-h-80 overflow-y-auto">
                      <button
                        onClick={() => {
                          setSelectedLocation('');
                          setLocOpen(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 rounded-lg text-xs cursor-pointer ${
                          !selectedLocation ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        All Areas (Bangladesh)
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
            </div>

            {/* Center Search Bar (Desktop) */}
            <form
              onSubmit={handleHeaderSearch}
              className="hidden lg:flex flex-1 max-w-[300px] xl:max-w-[360px] items-center relative mx-2"
              role="search"
            >
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Search cars, bikes, properties..."
                aria-label="Search cars, bikes, properties"
                className="w-full pl-4 pr-10 py-2 rounded-full bg-slate-100 border border-slate-200/80 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0f7640]/30 transition-colors"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-2 p-1.5 rounded-full text-slate-500 hover:text-[#0f7640] hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {/* Desktop Nav Links (English) */}
            <nav className="hidden lg:flex items-center gap-4 xl:gap-5 shrink-0" aria-label="Main Navigation">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.path}
                  onClick={() => navigate(link.path)}
                  className={`relative py-1 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive(link.path)
                      ? 'text-[#0f7640] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {link.label}
                  {isActive(link.path) && (
                    <span className="absolute left-0 right-0 -bottom-[22px] h-0.5 bg-[#0f7640] rounded-full" />
                  )}
                </button>
              ))}
            </nav>

            {/* Right: Cart, Account (desktop), + বিজ্ঞাপন দিন */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={() => setCartOpen(true)}
                aria-label="Open shopping cart"
                className="relative inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e58524] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                    {cartCount}
                  </span>
                )}
              </button>

              {user ? (
                <div className="relative hidden lg:block">
                  <button
                    onClick={() => setAccountOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-[#0f7640]" />
                    <span className="max-w-[90px] truncate">
                      {profile?.displayName || user.displayName || 'Account'}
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
                          My Account
                        </button>
                        <button
                          onClick={() => {
                            setAccountOpen(false);
                            navigate('/seller');
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Store className="w-4 h-4 text-slate-400" />
                          Seller Dashboard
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
                            Admin Dashboard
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
                            Logout
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => navigate('/auth')}
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <User className="w-4 h-4" />
                  <span>Login</span>
                </button>
              )}

              {/* + Post Ad button RIGHT after Cart (visible on mobile, tablet & desktop) */}
              <button
                onClick={() => navigate(user ? '/seller' : '/auth')}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-2 rounded-lg bg-[#0f7640] text-white text-xs sm:text-sm font-medium hover:bg-[#0c5e33] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>Post Ad</span>
              </button>
            </div>
          </div>

          {/* Mobile & Tablet Search Bar Row inside Header */}
          <div className="lg:hidden pb-3 pt-0.5">
            <form onSubmit={handleHeaderSearch} className="relative flex items-center" role="search">
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Search cars, bikes, properties..."
                aria-label="Search cars, bikes, properties"
                className="w-full pl-4 pr-11 py-2 rounded-full bg-slate-100 border border-slate-200/80 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0f7640]/30 transition-colors"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-2 p-1.5 rounded-full text-slate-500 hover:text-[#0f7640] cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1 shadow-lg max-h-[75vh] overflow-y-auto">
            {NAV_LINKS.map((link) => (
              <button
                key={link.path}
                onClick={() => {
                  navigate(link.path);
                  setMobileOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive(link.path) ? 'bg-[#edf8f1] text-[#0f7640] font-semibold' : 'text-slate-700 hover:bg-slate-50'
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
              Privacy Policy
            </button>

            <div className="border-t border-slate-100 pt-3 mt-2 space-y-2">
              {/* Mobile Area Selector */}
              <div className="px-1">
                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  aria-label="Select Area"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white text-slate-700"
                >
                  <option value="">All Areas (Bangladesh)</option>
                  {BANGLADESH_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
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
                    My Account
                  </button>
                  <button
                    onClick={() => {
                      navigate('/seller');
                      setMobileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Store className="w-4 h-4 text-[#0f7640]" />
                    Seller Dashboard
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
                      Admin Dashboard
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
                    Logout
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
                  Login / Register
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
                Post Ad
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Fixed Bottom Navigation Bar (Mobile & Tablet — YouTube App Style) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-6 h-[62px] max-w-xl mx-auto px-1">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                onClick={() => {
                  navigate(item.path);
                  setMobileOpen(false);
                }}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1 transition-colors cursor-pointer ${
                  active ? 'text-[#0f7640]' : 'text-slate-500 hover:text-slate-900'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#0f7640]" />
                )}
                <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.4 : 1.9} />
                <span className={`text-[10px] leading-tight truncate max-w-full ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
