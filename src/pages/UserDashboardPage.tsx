import React, { useEffect, useState, useCallback } from 'react';
import {
  Heart,
  LogOut,
  Package,
  ShieldCheck,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  cancelOwnOrder,
  fetchOrderItems,
  fetchUserOrders,
  removeFromWishlist,
  updateUserProfile,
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
  const [role, setRole] = useState<'customer' | 'seller'>('customer');
  const [saving, setSaving] = useState(false);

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
      setRole(profile.role === 'seller' ? 'seller' : 'customer');
    }
  }, [profile]);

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
        role: isAdmin ? undefined : role,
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
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#0f7640]">আমার অ্যাকাউন্ট</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-1">
            {profile?.displayName || user.displayName || 'অ্যাকাউন্ট ড্যাশবোর্ড'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {user.email} · বর্তমান ভূমিকা: <span className="font-semibold text-[#0f7640]">{currentRoleLabel}</span>
          </p>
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
          {!isAdmin && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">অ্যাকাউন্টের ধরন (মোড)</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'customer' | 'seller')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="customer">ক্রেতা (দেখুন, কিনুন ও সেভ করুন)</option>
                <option value="seller">বিক্রেতা (বিজ্ঞাপন দিন ও ক্রেতার বার্তা দেখুন)</option>
              </select>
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
    </div>
  );
};
