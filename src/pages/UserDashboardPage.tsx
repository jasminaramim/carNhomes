import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Heart,
  LogOut,
  Mail,
  Package,
  Phone,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  applyAsSeller,
  cancelOwnOrder,
  fetchOrderItems,
  fetchUserOrders,
  removeFromWishlist,
  sendSellerEmailOtpApi,
  sendSellerPhoneOtpApi,
  updateUserProfile,
  uploadLocalImage,
  verifySellerEmailOtpApi,
  verifySellerPhoneOtpApi,
} from '../lib/firestoreApi';
import { OrderItem, OrderRecord } from '../types/marketplace';
import { formatBDT, formatTimestamp, parseFirestoreError } from '../lib/validation';
import { SafeImage } from '../components/SafeImage';

const ORDER_STATUS_BN: Record<string, string> = {
  pending: 'পেন্ডিং',
  confirmed: 'নিশ্চিত',
  shipped: 'শিপড',
  delivered: 'ডেলিভার্ড',
  cancelled: 'বাতিল',
};

const ENABLE_PHONE_VERIFICATION = false;

export const UserDashboardPage: React.FC = () => {
  const {
    user,
    profile,
    isAdmin,
    refreshProfile,
    wishlist,
    refreshWishlist,
    navigate,
    notify,
    logout,
  } = useApp();

  const [tab, setTab] = useState<'profile' | 'orders' | 'wishlist'>('profile');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [saving, setSaving] = useState(false);
  const [applyingSeller, setApplyingSeller] = useState(false);
  const [sellerModalOpen, setSellerModalOpen] = useState(false);
  const [appAge, setAppAge] = useState('');
  const [appPhoto, setAppPhoto] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Seller modal Email & Phone verification states
  const [emailVerifiedLocal, setEmailVerifiedLocal] = useState(false);
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [emailSending, setEmailSending] = useState(false);
  const [emailVerifying, setEmailVerifying] = useState(false);

  const [phoneVerifiedLocal, setPhoneVerifiedLocal] = useState(false);
  const [verifiedPhoneNum, setVerifiedPhoneNum] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneCooldown, setPhoneCooldown] = useState(0);
  const [phoneSending, setPhoneSending] = useState(false);
  const [phoneVerifying, setPhoneVerifying] = useState(false);
  const [smsNotice, setSmsNotice] = useState('');

  useEffect(() => {
    if (emailCooldown <= 0) return;
    const t = window.setInterval(() => setEmailCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [emailCooldown]);

  useEffect(() => {
    if (phoneCooldown <= 0) return;
    const t = window.setInterval(() => setPhoneCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [phoneCooldown]);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, OrderItem[]>>({});
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setCity(profile.city || '');
      setBusinessName(profile.businessName || '');
      if (profile.sellerAge) setAppAge(String(profile.sellerAge));
      setAppPhoto(profile.photoURL || profile.sellerPhoto || '');
      if (profile.emailVerified || user?.emailVerified) setEmailVerifiedLocal(true);
      if (profile.phoneVerified && profile.phone) {
        setPhoneVerifiedLocal(true);
        setVerifiedPhoneNum(profile.phone);
      }
    }
  }, [profile, user?.emailVerified]);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      const list = await fetchUserOrders(user.uid);
      setOrders(list);
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setLoadingOrders(false);
    }
  }, [notify, user]);

  useEffect(() => {
    if (tab === 'orders' && user) {
      void loadOrders();
    }
  }, [loadOrders, tab, user]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">লগইন প্রয়োজন</h1>
        <p className="text-sm text-slate-500 mt-2 mb-6">
          আপনার প্রোফাইল, অর্ডার এবং উইশলিস্ট পরিচালনা করতে অনুগ্রহ করে লগইন করুন।
        </p>
        <button
          onClick={() => navigate('/auth')}
          className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
        >
          লগইন করুন
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile(user.uid, {
        displayName: displayName || user.displayName || 'কারএনহোমস ব্যবহারকারী',
        phone,
        address,
        city,
        businessName,
        photoURL: appPhoto || undefined,
      });
      await refreshProfile();
      notify('প্রোফাইল সফলভাবে আপডেট হয়েছে।', 'success');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExpandOrder = async (orderId: string) => {
    if (orderItemsMap[orderId]) return;
    try {
      const items = await fetchOrderItems(orderId);
      setOrderItemsMap((prev) => ({ ...prev, [orderId]: items }));
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await cancelOwnOrder(orderId);
      notify('অর্ডার বাতিল করা হয়েছে।', 'info');
      await loadOrders();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const currentRoleLabel = isAdmin ? 'অ্যাডমিন' : profile?.role === 'seller' ? 'বিক্রেতা' : 'ক্রেতা';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5 min-w-0">
          {profile?.photoURL || profile?.sellerPhoto || appPhoto ? (
            <img
              src={profile?.photoURL || profile?.sellerPhoto || appPhoto}
              alt={profile?.displayName || 'Profile'}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-[#cce7d7] shadow-xs shrink-0"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#edf8f1] border border-[#cce7d7] text-[#0f7640] flex items-center justify-center shrink-0">
              <User className="w-7 h-7" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-[#0f7640]">আমার অ্যাকাউন্ট</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5 truncate">
              {profile?.displayName || user.displayName || 'অ্যাকাউন্ট ড্যাশবোর্ড'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
              {user.email} · বর্তমান ভূমিকা: <span className="font-semibold text-[#0f7640]">{currentRoleLabel}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate('/seller')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-medium hover:bg-[#0c5e33] cursor-pointer"
          >
            <Store className="w-4 h-4" />
            বিক্রেতা ড্যাশবোর্ড
          </button>
          {isAdmin && (
            <button
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0c2317] text-white text-sm font-medium hover:bg-[#0f7640] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              অ্যাডমিন ড্যাশবোর্ড
            </button>
          )}
          <button
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 text-red-600 text-sm font-medium hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            লগআউট
          </button>
        </div>
      </div>

      {/* Customer-Only Seller Verification Callout Banner */}
      {!isAdmin && profile?.role === 'customer' && (
        <div
          className={`mb-6 rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs ${
            profile.sellerApplicationStatus === 'pending'
              ? 'bg-amber-50 border-amber-200'
              : 'bg-gradient-to-r from-[#0c2317] via-[#0f3823] to-[#0f7640] border-emerald-900/40 text-white'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                profile.sellerApplicationStatus === 'pending'
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-white/15 text-amber-300'
              }`}
            >
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                className={`text-sm sm:text-base font-bold ${
                  profile.sellerApplicationStatus === 'pending' ? 'text-amber-900' : 'text-white'
                }`}
              >
                {profile.sellerApplicationStatus === 'pending'
                  ? 'আপনার বিক্রেতা আবেদন যাচাই চলছে'
                  : 'আপনি কি বিক্রেতা (Seller) হতে চান?'}
              </h2>
              <p
                className={`text-xs mt-0.5 leading-relaxed ${
                  profile.sellerApplicationStatus === 'pending' ? 'text-amber-800' : 'text-emerald-100/90'
                }`}
              >
                {profile.sellerApplicationStatus === 'pending'
                  ? 'অ্যাডমিন আপনার নাম, বয়স, দোকান, ঠিকানা ও ছবি যাচাই করে অনুমোদন দিলেই আপনি বিক্রেতা হয়ে যাবেন।'
                  : profile.sellerApplicationStatus === 'rejected'
                    ? 'আগের আবেদনটি বাতিল হয়েছে। সঠিক তথ্য ও ছবি দিয়ে আবার আবেদন করুন।'
                    : 'নাম, বয়স, দোকানের নাম, লোকেশন, ফোন, ঠিকানা ও ছবি দিয়ে আবেদন করুন—অ্যাডমিন যাচাই করে অনুমোদন দেবেন।'}
              </p>
            </div>
          </div>

          {profile.sellerApplicationStatus === 'pending' ? (
            <span className="self-start sm:self-center px-3.5 py-1.5 rounded-full bg-amber-200 text-amber-900 text-xs font-bold whitespace-nowrap shrink-0">
              অপেক্ষমাণ
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setSellerModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#e58524] hover:bg-[#cf7215] text-white text-xs sm:text-sm font-bold shadow cursor-pointer whitespace-nowrap shrink-0"
            >
              <Store className="w-4 h-4" />
              বিক্রেতা হতে আবেদন করুন
            </button>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 mb-6 pb-3">
        {[
          { id: 'profile', label: 'প্রোফাইল সেটিংস', icon: User },
          { id: 'orders', label: 'আমার অর্ডারসমূহ', icon: Package },
          { id: 'wishlist', label: `উইশলিস্ট (${wishlist.length})`, icon: Heart },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#edf8f1] text-[#0f7640]'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 max-w-2xl space-y-5"
        >
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-slate-100">
            {appPhoto ? (
              <img
                src={appPhoto}
                alt="Profile / Company Logo"
                className="w-16 h-16 rounded-2xl object-cover border-2 border-[#cce7d7] shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#edf8f1] border border-dashed border-[#0f7640]/40 text-[#0f7640] flex items-center justify-center shrink-0">
                <User className="w-7 h-7" />
              </div>
            )}
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-slate-900">প্রোফাইল ছবি / কোম্পানির লোগো</p>
              <p className="text-xs text-slate-500">আপনার ছবি বা শপের লোগো আপলোড করুন—এটি ড্যাশবোর্ড ও বিজ্ঞাপনে দেখাবে।</p>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-[#0f7640] text-[#0f7640] hover:bg-[#edf8f1] text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingPhoto ? 'আপলোড হচ্ছে...' : appPhoto ? 'ছবি পরিবর্তন করুন' : 'ছবি / লোগো আপলোড'}
                <input
                  type="file"
                  accept="image/*,.avif,.heic,.heif,.webp,.jpg,.jpeg,.jfif,.png,.gif,.bmp,.tif,.tiff"
                  className="hidden"
                  disabled={uploadingPhoto}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploadingPhoto(true);
                    try {
                      const url = await uploadLocalImage(file);
                      setAppPhoto(url);
                      await updateUserProfile(user.uid, {
                        displayName: displayName || user.displayName || 'Member',
                        phone,
                        address,
                        city,
                        businessName,
                        photoURL: url,
                      });
                      await refreshProfile();
                      notify('প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে!', 'success');
                    } catch (err) {
                      notify(parseFirestoreError(err), 'error');
                    } finally {
                      setUploadingPhoto(false);
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">প্রদর্শনী নাম</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">মোবাইল নম্বর</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">শহর / জেলা</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="ঢাকা"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ব্যবসা / শোরুমের নাম
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="ঐচ্ছিক বিক্রেতা নাম"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">স্থায়ী ঠিকানা</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="বাসা, রোড, এলাকা"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>
          {!isAdmin && profile?.role === 'customer' && (
            <div className="rounded-xl border border-[#cce7d7] bg-[#f2faf5] p-4 space-y-2.5">
              {profile.sellerApplicationStatus === 'pending' ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-amber-800">বিক্রেতা হওয়ার আবেদন যাচাই চলছে</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      অ্যাডমিন আপনার আবেদন যাচাই করে অনুমোদন দিলেই আপনার বিক্রেতা ড্যাশবোর্ড চালু হয়ে যাবে।
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                    অপেক্ষমাণ
                  </span>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">বিক্রেতা হিসেবে বিক্রি করতে চান?</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {profile.sellerApplicationStatus === 'rejected'
                        ? 'আপনার আগের আবেদনটি বাতিল হয়েছিল। তথ্য আপডেট করে আবার আবেদন করুন।'
                        : 'উপরে দোকান/ব্যবসার নাম, ফোন ও শহর দিয়ে আবেদন করুন—অ্যাডমিন যাচাই করে অনুমোদন দেবেন।'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSellerModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#e58524] hover:bg-[#cf7215] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Store className="w-3.5 h-3.5" />
                    বিক্রেতা হিসেবে আবেদন করুন
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingOrders ? (
            <p className="text-sm text-slate-500">আপনার অর্ডারগুলো লোড হচ্ছে...</p>
          ) : orders.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
              <p className="text-base font-semibold text-slate-900">এখনো কোনো অর্ডার নেই</p>
              <p className="text-sm text-slate-500 mt-1 mb-5">
                আপনার প্রথম অর্ডার দিতে কারএনহোমস এক্সেসরিজ স্টোর ঘুরে দেখুন।
              </p>
              <button
                onClick={() => navigate('/accessories')}
                className="px-5 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-medium cursor-pointer"
              >
                এক্সেসরিজ কিনুন
              </button>
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-slate-500">{order.id}</p>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {formatBDT(order.total)} · {order.itemCount} টি পণ্য ·{' '}
                      <span className="uppercase">{order.paymentMethod}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      তারিখ: {formatTimestamp(order.createdAt)} · {order.shippingAddress}, {order.city}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-800">
                      {ORDER_STATUS_BN[order.orderStatus] || order.orderStatus}
                    </span>
                    <button
                      onClick={() => void handleExpandOrder(order.id)}
                      className="text-xs font-medium text-[#0f7640] hover:underline cursor-pointer"
                    >
                      পণ্য দেখুন
                    </button>
                    {order.orderStatus === 'pending' && (
                      <button
                        onClick={() => void handleCancelOrder(order.id)}
                        className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                      >
                        বাতিল করুন
                      </button>
                    )}
                  </div>
                </div>
                {orderItemsMap[order.id] && (
                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                    {orderItemsMap[order.id].map((item, idx) => (
                      <div key={item.id || idx} className="flex items-center justify-between text-xs text-slate-700">
                        <span>
                          {item.title} × {item.quantity}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatBDT(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {wishlist.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 bg-white rounded-xl border border-slate-200 p-10 text-center">
              <p className="text-base font-semibold text-slate-900">আপনার উইশলিস্ট খালি</p>
              <p className="text-sm text-slate-500 mt-1">
                পছন্দের গাড়ি, বাইক, প্রপার্টি বা এক্সেসরিজ সেভ করতে হার্ট আইকনে ট্যাপ করুন।
              </p>
            </div>
          ) : (
            wishlist.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
              >
                <button
                  onClick={() =>
                    navigate(item.itemType === 'accessory' ? `/accessory/${item.itemId}` : `/listing/${item.itemId}`)
                  }
                  className="aspect-[4/3] bg-slate-100 cursor-pointer"
                >
                  <SafeImage
                    src={item.image}
                    alt={item.title}
                    category={item.itemType === 'accessory' ? 'accessories' : 'cars'}
                  />
                </button>
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">
                      {item.itemType === 'accessory' ? 'এক্সেসরিজ' : 'বিজ্ঞাপন'}
                    </p>
                    <button
                      onClick={() =>
                        navigate(item.itemType === 'accessory' ? `/accessory/${item.itemId}` : `/listing/${item.itemId}`)
                      }
                      className="text-sm font-semibold text-slate-900 hover:text-[#0f7640] text-left line-clamp-1 cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <p className="text-sm font-bold text-[#0f7640] mt-1 tabular-nums">
                      {formatBDT(item.price)}
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await removeFromWishlist(item.id);
                      await refreshWishlist();
                      notify('উইশলিস্ট থেকে সরানো হয়েছে।', 'info');
                    }}
                    aria-label="সেভ করা পণ্য সরান"
                    className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {/* Seller Verification Application Modal */}
      {sellerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => !applyingSeller && setSellerModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl">
            <div className="sticky top-0 bg-gradient-to-r from-[#0c2317] to-[#0f7640] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">বিক্রেতা (Seller) হওয়ার আবেদন</h3>
                <p className="text-[11px] text-emerald-100 mt-0.5">
                  সঠিক তথ্য ও ছবি দিন—অ্যাডমিন যাচাই করে অনুমোদন দেবেন।
                </p>
              </div>
              <button
                type="button"
                disabled={applyingSeller}
                onClick={() => setSellerModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!emailVerifiedLocal) {
                  notify('আবেদন জমা দেওয়ার আগে ইমেইল ভেরিফাই করুন।', 'error');
                  return;
                }
                if (ENABLE_PHONE_VERIFICATION && !phoneVerifiedLocal) {
                  notify('আবেদন জমা দেওয়ার আগে মোবাইল নম্বর ভেরিফাই করুন।', 'error');
                  return;
                }
                setApplyingSeller(true);
                try {
                  await applyAsSeller({
                    displayName: displayName.trim(),
                    age: Number(appAge),
                    businessName: businessName.trim(),
                    city: city.trim() || 'Dhaka',
                    phone: phone.trim(),
                    address: address.trim(),
                    photo: appPhoto || undefined,
                  });
                  await refreshProfile();
                  setSellerModalOpen(false);
                  notify('আপনার আবেদন সফলভাবে অ্যাডমিনের কাছে পাঠানো হয়েছে!', 'success');
                } catch (err) {
                  notify(parseFirestoreError(err), 'error');
                } finally {
                  setApplyingSeller(false);
                }
              }}
              className="p-5 space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">পূর্ণ নাম *</label>
                  <input
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="আপনার পূর্ণ নাম"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">বয়স *</label>
                  <input
                    required
                    type="number"
                    min={18}
                    max={100}
                    value={appAge}
                    onChange={(e) => setAppAge(e.target.value)}
                    placeholder="যেমন: ২৫"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">দোকান / ব্যবসার নাম *</label>
                <input
                  required
                  minLength={2}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="যেমন: Rahim Motors"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">লোকেশন / শহর *</label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="যেমন: Dhaka, Mirpur"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর *</label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    value={phone}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPhone(val);
                      const cleaned = val.replace(/[^\d]/g, '').replace(/^8801/, '01');
                      if (verifiedPhoneNum && cleaned !== verifiedPhoneNum) {
                        setPhoneVerifiedLocal(false);
                        setPhoneOtpSent(false);
                        setPhoneOtp('');
                      }
                    }}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                </div>
              </div>

              {/* Email Verification Row */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Mail className="w-4 h-4 text-[#0f7640] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-700">ইমেইল ভেরিফিকেশন</p>
                      <p className="text-[11px] text-slate-500 truncate">{user?.email || profile?.email}</p>
                    </div>
                  </div>
                  {emailVerifiedLocal ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      ভেরিফায়েড
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={emailSending || emailCooldown > 0}
                      onClick={async () => {
                        setEmailSending(true);
                        try {
                          const res = await sendSellerEmailOtpApi();
                          if (res.alreadyVerified || res.emailVerified) {
                            setEmailVerifiedLocal(true);
                            await refreshProfile();
                            notify('আপনার ইমেইল ইতিমধ্যেই ভেরিফায়েড!', 'success');
                          } else {
                            setEmailOtpSent(true);
                            setEmailCooldown(res.resendCooldownSeconds || 60);
                            notify(
                              res.devOtp
                                ? `Dev OTP: ${res.devOtp}`
                                : 'আপনার ইমেইলে ৬ সংখ্যার OTP পাঠানো হয়েছে!',
                              'success'
                            );
                          }
                        } catch (err) {
                          notify(parseFirestoreError(err), 'error');
                        } finally {
                          setEmailSending(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[11px] font-bold cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {emailSending
                        ? 'পাঠানো হচ্ছে...'
                        : emailCooldown > 0
                          ? `পুনরায় (${emailCooldown}s)`
                          : emailOtpSent
                            ? 'পুনরায় OTP পাঠান'
                            : 'Verify Email'}
                    </button>
                  )}
                </div>

                {!emailVerifiedLocal && emailOtpSent && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={emailOtp}
                      onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="৬ সংখ্যার OTP লিখুন"
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                    />
                    <button
                      type="button"
                      disabled={emailVerifying || emailOtp.length !== 6}
                      onClick={async () => {
                        setEmailVerifying(true);
                        try {
                          await verifySellerEmailOtpApi(emailOtp);
                          setEmailVerifiedLocal(true);
                          setEmailOtpSent(false);
                          setEmailOtp('');
                          await refreshProfile();
                          notify('ইমেইল সফলভাবে ভেরিফায়েড হয়েছে!', 'success');
                        } catch (err) {
                          notify(parseFirestoreError(err), 'error');
                        } finally {
                          setEmailVerifying(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0c2317] hover:bg-[#0f7640] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {emailVerifying ? 'যাচাই...' : 'Verify OTP'}
                    </button>
                  </div>
                )}
              </div>

              {/* Phone Number Verification Row (hidden until SMS gateway is configured) */}
              {ENABLE_PHONE_VERIFICATION && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Phone className="w-4 h-4 text-[#0f7640] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-700">মোবাইল নম্বর ভেরিফিকেশন</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {phone.trim() || '১১ সংখ্যার নম্বর দিন (01XXXXXXXXX)'}
                      </p>
                    </div>
                  </div>
                  {phoneVerifiedLocal ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      ভেরিফায়েড
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={phoneSending || phoneCooldown > 0}
                      onClick={async () => {
                        const normalized = phone.replace(/[^\d]/g, '').replace(/^8801/, '01');
                        if (!/^01[3-9]\d{8}$/.test(normalized)) {
                          notify('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 'error');
                          return;
                        }
                        setPhoneSending(true);
                        setSmsNotice('');
                        try {
                          const res = await sendSellerPhoneOtpApi(normalized);
                          setPhone(res.phone);
                          setPhoneCooldown(res.resendCooldownSeconds || 60);
                          if (res.smsSent) {
                            setPhoneOtpSent(true);
                            notify('আপনার মোবাইলে ৬ সংখ্যার OTP পাঠানো হয়েছে!', 'success');
                          } else if (res.devOtp) {
                            setPhoneOtpSent(true);
                            setSmsNotice(`SMS গেটওয়ে সেট না থাকায় ডেভ কোড: ${res.devOtp}`);
                            notify(`SMS গেটওয়ে সেট নেই (Dev OTP: ${res.devOtp})`, 'info');
                          } else {
                            setPhoneOtpSent(false);
                            setSmsNotice(
                              res.smsError ||
                                'SMS গেটওয়ে এখনো কনফিগার করা হয়নি। তবে সঠিক ১১ সংখ্যার নম্বর দিয়ে আবেদন করতে পারবেন।'
                            );
                            notify('SMS গেটওয়ে এখনো সেট করা হয়নি।', 'info');
                          }
                        } catch (err) {
                          notify(parseFirestoreError(err), 'error');
                        } finally {
                          setPhoneSending(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[11px] font-bold cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {phoneSending
                        ? 'পাঠানো হচ্ছে...'
                        : phoneCooldown > 0
                          ? `পুনরায় (${phoneCooldown}s)`
                          : phoneOtpSent
                            ? 'পুনরায় OTP পাঠান'
                            : 'Verify Number'}
                    </button>
                  )}
                </div>

                {smsNotice && !phoneVerifiedLocal && (
                  <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    {smsNotice}
                  </p>
                )}

                {!phoneVerifiedLocal && phoneOtpSent && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={phoneOtp}
                      onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="৬ সংখ্যার OTP লিখুন"
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                    />
                    <button
                      type="button"
                      disabled={phoneVerifying || phoneOtp.length !== 6}
                      onClick={async () => {
                        setPhoneVerifying(true);
                        try {
                          const res = await verifySellerPhoneOtpApi(phone, phoneOtp);
                          setPhone(res.phone);
                          setVerifiedPhoneNum(res.phone);
                          setPhoneVerifiedLocal(true);
                          setPhoneOtpSent(false);
                          setPhoneOtp('');
                          setSmsNotice('');
                          await refreshProfile();
                          notify('মোবাইল নম্বর সফলভাবে ভেরিফায়েড হয়েছে!', 'success');
                        } catch (err) {
                          notify(parseFirestoreError(err), 'error');
                        } finally {
                          setPhoneVerifying(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0c2317] hover:bg-[#0f7640] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {phoneVerifying ? 'যাচাই...' : 'Verify OTP'}
                    </button>
                  </div>
                )}
              </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পূর্ণ ঠিকানা *</label>
                <input
                  required
                  minLength={5}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="বাসা, রোড, ব্লক / বাজার"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">আপনার বা দোকানের ছবি</label>
                <div className="flex items-center gap-3">
                  {appPhoto ? (
                    <img
                      src={appPhoto}
                      alt="Applicant"
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
                      <User className="w-6 h-6" />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#0f7640] text-[#0f7640] hover:bg-[#edf8f1] text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingPhoto ? 'আপলোড হচ্ছে...' : appPhoto ? 'ছবি পরিবর্তন করুন' : 'ছবি আপলোড করুন'}
                    <input
                      type="file"
                      accept="image/*,.avif,.heic,.heif,.webp,.jpg,.jpeg,.jfif,.png,.gif,.bmp,.tif,.tiff"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploadingPhoto(true);
                        try {
                          const url = await uploadLocalImage(file);
                          setAppPhoto(url);
                          notify('ছবি আপলোড হয়েছে!', 'success');
                        } catch (err) {
                          notify(parseFirestoreError(err), 'error');
                        } finally {
                          setUploadingPhoto(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              {(!emailVerifiedLocal || (ENABLE_PHONE_VERIFICATION && !phoneVerifiedLocal)) && (
                <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-center">
                  আবেদন জমা দিতে{' '}
                  {ENABLE_PHONE_VERIFICATION && !emailVerifiedLocal && !phoneVerifiedLocal
                    ? 'ইমেইল ও মোবাইল নম্বর দুটোই'
                    : !emailVerifiedLocal
                      ? 'ইমেইল'
                      : 'মোবাইল নম্বর'}{' '}
                  ভেরিফাই করা বাধ্যতামূলক।
                </p>
              )}

              <button
                type="submit"
                disabled={
                  applyingSeller ||
                  uploadingPhoto ||
                  !emailVerifiedLocal ||
                  (ENABLE_PHONE_VERIFICATION && !phoneVerifiedLocal)
                }
                className="w-full py-2.5 rounded-xl bg-[#0f7640] hover:bg-[#0c5e33] text-white text-sm font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {applyingSeller ? 'আবেদন পাঠানো হচ্ছে...' : 'আবেদন জমা দিন'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
