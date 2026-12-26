import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  ShoppingBag,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { createOrderWithItems, uploadLocalImage } from '../lib/firestoreApi';
import { PaymentGatewayConfig, PaymentMethod } from '../types/marketplace';
import { checkoutSchema, formatBDT, parseFirestoreError } from '../lib/validation';
import { SafeImage } from '../components/SafeImage';

const WALLET_META: Record<
  'bkash' | 'nagad' | 'rocket',
  { name: string; color: string; bg: string; border: string; badge: string }
> = {
  bkash: {
    name: 'bKash',
    color: 'text-[#e2136e]',
    bg: 'bg-[#fdf2f7]',
    border: 'border-[#f7c6db]',
    badge: 'bg-[#e2136e]',
  },
  nagad: {
    name: 'Nagad',
    color: 'text-[#f15a24]',
    bg: 'bg-[#fff5f0]',
    border: 'border-[#ffd4bf]',
    badge: 'bg-[#f15a24]',
  },
  rocket: {
    name: 'Rocket',
    color: 'text-[#8c3494]',
    bg: 'bg-[#faf2fb]',
    border: 'border-[#e6c2eb]',
    badge: 'bg-[#8c3494]',
  },
};

export const CheckoutPage: React.FC = () => {
  const { user, profile, cart, cartSubtotal, clearCart, navigate, notify, settings } = useApp();
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig>({
    cod: true,
    bkash: true,
    nagad: true,
    rocket: true,
    card: false,
    currency: 'BDT',
    deliveryFeeDhaka: 100,
    deliveryFeeOutside: 180,
    freeDeliveryThreshold: 5000,
  });

  const [customerName, setCustomerName] = useState(profile?.displayName || user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(profile?.address || '');
  const [city, setCity] = useState(profile?.city || 'ঢাকা');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [notes, setNotes] = useState('');

  // Manual wallet payment fields (bKash / Nagad / Rocket)
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentScreenshot, setPaymentScreenshot] = useState('');
  const [uploadingShot, setUploadingShot] = useState(false);
  const [copiedNum, setCopiedNum] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);
  const [placedMethod, setPlacedMethod] = useState<PaymentMethod>('cod');

  useEffect(() => {
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PaymentGatewayConfig | null) => {
        if (data) {
          setGatewayConfig({
            ...data,
            cod: true,
            bkash: true,
            nagad: true,
            rocket: true,
          });
        }
      })
      .catch(() => {
        // Keep manual wallet + COD active
      });
  }, []);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.displayName);
      setCustomerPhone((prev) => prev || profile.phone || '');
      setShippingAddress((prev) => prev || profile.address || '');
      setCity((prev) => prev || profile.city || 'ঢাকা');
    }
  }, [profile]);

  const fallbackWalletNumber =
    (settings.whatsappNumber || settings.contactPhone || '01915996145').replace(/[^\d+]/g, '') ||
    '01915996145';
  const walletNumbers: Record<'bkash' | 'nagad' | 'rocket', string> = {
    bkash: (settings.bkashNumber || '').replace(/[^\d+]/g, '') || fallbackWalletNumber,
    nagad: (settings.nagadNumber || '').replace(/[^\d+]/g, '') || fallbackWalletNumber,
    rocket: (settings.rocketNumber || '').replace(/[^\d+]/g, '') || fallbackWalletNumber,
  };
  const merchantNumber =
    paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'rocket'
      ? walletNumbers[paymentMethod]
      : fallbackWalletNumber;

  const normalizedCity = city.trim().toLowerCase();
  const isDhaka = normalizedCity.includes('dhaka') || normalizedCity.includes('ঢাকা');
  const deliveryFee =
    cartSubtotal >= gatewayConfig.freeDeliveryThreshold
      ? 0
      : isDhaka
        ? gatewayConfig.deliveryFeeDhaka
        : gatewayConfig.deliveryFeeOutside;
  const total = cartSubtotal + deliveryFee;

  const isManualWallet =
    paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'rocket';
  const isSelectedMethodActive = paymentMethod !== 'card' || gatewayConfig.card;

  const handleCopyNumber = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(merchantNumber);
      setCopiedNum(true);
      notify(`নম্বর কপি হয়েছে: ${merchantNumber}`, 'success');
      window.setTimeout(() => setCopiedNum(false), 2000);
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      notify('ছবি আপলোড করতে অনুগ্রহ করে আগে লগইন করুন।', 'info');
      return;
    }
    setUploadingShot(true);
    try {
      const url = await uploadLocalImage(file);
      setPaymentScreenshot(url);
      notify('পেমেন্ট স্ক্রিনশট আপলোড হয়েছে।', 'success');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setUploadingShot(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('অর্ডার সম্পন্ন করতে অনুগ্রহ করে লগইন করুন।', 'info');
      navigate('/auth');
      return;
    }
    if (cart.length === 0) {
      notify('আপনার কার্ট খালি।', 'error');
      return;
    }
    if (!isSelectedMethodActive) {
      notify('কার্ড পেমেন্ট গেটওয়ে এখনো সক্রিয় নয়। অনুগ্রহ করে COD, bKash, Nagad অথবা Rocket ব্যবহার করুন।', 'error');
      return;
    }
    if (isManualWallet && transactionId.trim().length < 4) {
      notify(`অনুগ্রহ করে ${paymentMethod.toUpperCase()} Transaction ID (TrxID) লিখুন।`, 'error');
      return;
    }
    const parsed = checkoutSchema.safeParse({
      customerName,
      customerPhone,
      shippingAddress,
      city,
      paymentMethod,
      notes,
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'অনুগ্রহ করে ডেলিভারি তথ্য সঠিকভাবে পূরণ করুন।', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const orderId = await createOrderWithItems({
        userId: user.uid,
        customerName: parsed.data.customerName,
        customerPhone: parsed.data.customerPhone,
        shippingAddress: parsed.data.shippingAddress,
        city: parsed.data.city,
        paymentMethod: parsed.data.paymentMethod,
        senderNumber: isManualWallet ? senderNumber.trim() : undefined,
        transactionId: isManualWallet ? transactionId.trim() : undefined,
        paymentScreenshot: isManualWallet ? paymentScreenshot : undefined,
        subtotal: cartSubtotal,
        deliveryFee,
        total,
        notes: parsed.data.notes,
        items: cart.map((i) => ({
          productId: i.productId,
          title: i.title,
          price: i.price,
          quantity: i.quantity,
          image: i.image,
        })),
      });
      setPlacedMethod(parsed.data.paymentMethod);
      clearCart();
      setPlacedOrderId(orderId);
      notify(
        isManualWallet
          ? 'অর্ডার জমা হয়েছে! অ্যাডমিন আপনার পেমেন্ট যাচাই করে নিশ্চিত করবেন।'
          : 'ক্যাশ অন ডেলিভারিতে আপনার অর্ডার সফলভাবে সম্পন্ন হয়েছে।',
        'success'
      );
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrderId) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#edf8f1] text-[#0f7640] flex items-center justify-center mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">অর্ডার নিশ্চিত হয়েছে</h1>
          <p className="text-sm text-slate-600 mt-2">
            {placedMethod === 'cod'
              ? 'কারএনহোমস থেকে অর্ডার করার জন্য ধন্যবাদ। আপনার ক্যাশ অন ডেলিভারি অর্ডারটি সংরক্ষিত হয়েছে।'
              : `আপনার ${placedMethod.toUpperCase()} পেমেন্ট তথ্য (TrxID) গ্রহণ করা হয়েছে। অ্যাডমিন যাচাই করে অর্ডারটি কনফার্ম করবেন।`}
          </p>
          <p className="mt-4 text-xs text-slate-500 font-mono bg-slate-50 border border-slate-200 rounded-lg py-2 px-3 inline-block">
            অর্ডার আইডি: {placedOrderId}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] cursor-pointer"
            >
              আমার অর্ডারসমূহ দেখুন
            </button>
            <button
              onClick={() => navigate('/accessories')}
              className="px-5 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              আরও কেনাকাটা করুন
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">আপনার কার্ট খালি</h1>
        <p className="text-sm text-slate-500 mt-1 mb-6">চেকআউট করার আগে কিছু এক্সেসরিজ কার্টে যোগ করুন।</p>
        <button
          onClick={() => navigate('/accessories')}
          className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-medium cursor-pointer"
        >
          এক্সেসরিজ দেখুন
        </button>
      </div>
    );
  }

  const paymentOptions: { id: PaymentMethod; label: string; desc: string; active: boolean; badge?: string }[] = [
    { id: 'cod', label: 'ক্যাশ অন ডেলিভারি (COD)', desc: 'পণ্য হাতে পেয়ে নগদ টাকা পরিশোধ করুন', active: true, badge: 'Active' },
    { id: 'bkash', label: 'বিকাশ (bKash)', desc: 'ম্যানুয়াল Send Money — TrxID ও স্ক্রিনশট দিয়ে পেমেন্ট করুন', active: true, badge: 'Manual Pay' },
    { id: 'nagad', label: 'নগদ (Nagad)', desc: 'ম্যানুয়াল Send Money — TrxID ও স্ক্রিনশট দিয়ে পেমেন্ট করুন', active: true, badge: 'Manual Pay' },
    { id: 'rocket', label: 'রকেট (Rocket)', desc: 'ম্যানুয়াল Send Money — TrxID ও স্ক্রিনশট দিয়ে পেমেন্ট করুন', active: true, badge: 'Manual Pay' },
    { id: 'card', label: 'ডেবিট / ক্রেডিট কার্ড', desc: 'কার্ড পেমেন্ট গেটওয়ে (মার্চেন্ট ক্রেডেনশিয়াল প্রয়োজন)', active: gatewayConfig.card },
  ];

  const activeWallet = isManualWallet ? WALLET_META[paymentMethod] : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <h1 className="text-3xl font-bold text-slate-900 mb-2">চেকআউট</h1>
      <p className="text-sm text-slate-500 mb-7">
        আপনার ডেলিভারি ঠিকানা পূরণ করুন এবং পছন্দের পেমেন্ট মাধ্যম নির্বাচন করুন।
      </p>

      {!user && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0" />
            অর্ডার সাবমিট ও ট্র্যাক করতে অনুগ্রহ করে লগইন করুন।
          </div>
          <button
            onClick={() => navigate('/auth')}
            className="px-4 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            লগইন
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#0f7640]" />
              ডেলিভারি তথ্য
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">পূর্ণ নাম *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">মোবাইল নম্বর *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ডেলিভারি ঠিকানা *</label>
              <input
                type="text"
                required
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="বাসা, রোড, ব্লক / এলাকা"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">শহর / জেলা *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">ডেলিভারি নোট</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ঐচ্ছিক নির্দেশনা"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
              </div>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#0f7640]" />
              পেমেন্ট মাধ্যম
            </h2>
            <div className="space-y-2.5 pt-1">
              {paymentOptions.map((opt) => {
                const isSelected = paymentMethod === opt.id;
                const showWalletAccordion = isSelected && activeWallet && opt.id === paymentMethod;
                return (
                  <div
                    key={opt.id}
                    className={`rounded-xl border transition-all overflow-hidden ${
                      isSelected
                        ? 'border-[#0f7640] bg-[#edf8f1]/40 shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    } ${!opt.active ? 'opacity-70' : ''}`}
                  >
                    <label className="flex items-start gap-3 p-3.5 cursor-pointer">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={isSelected}
                        onChange={() => setPaymentMethod(opt.id)}
                        className="mt-1 accent-[#0f7640]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">{opt.label}</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              opt.active
                                ? 'bg-[#e8f5ee] text-[#0f7640]'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {opt.active ? opt.badge || 'সক্রিয়' : 'সেটআপ প্রয়োজন'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                      </div>
                    </label>

                    {/* Accordion Panel for Selected Payment Option */}
                    {isSelected && opt.id === 'cod' && (
                      <div className="px-4 pb-3.5 pt-0">
                        <div className="rounded-lg bg-white border border-[#cce7d7] px-3 py-2 text-xs text-slate-700">
                          পণ্য ডেলিভারির সময় ডেলিভারি ম্যানের কাছে <strong>{formatBDT(total)}</strong> টাকা নগদ পরিশোধ করুন।
                        </div>
                      </div>
                    )}

                    {showWalletAccordion && (
                      <div className={`mx-3 mb-3 p-4 rounded-xl border ${activeWallet.border} ${activeWallet.bg} space-y-4`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-white text-xs font-bold ${activeWallet.badge}`}>
                              {activeWallet.name} Manual Payment
                            </span>
                            <p className="text-xs text-slate-600 mt-1">
                              নিচের নম্বরে <strong>{formatBDT(total)}</strong> টাকা <strong>Send Money</strong> করুন:
                            </p>
                          </div>
                          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-xs">
                            <span className={`text-base font-bold font-mono tabular-nums ${activeWallet.color}`}>
                              {merchantNumber}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyNumber}
                              className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                              aria-label="Copy payment number"
                            >
                              {copiedNum ? <Check className="w-4 h-4 text-[#0f7640]" /> : <Copy className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside bg-white/80 rounded-lg p-3 border border-white">
                          <li>আপনার <strong>{activeWallet.name}</strong> অ্যাপ খুলুন এবং <strong>Send Money</strong> সিলেক্ট করুন।</li>
                          <li>প্রাপক নম্বর হিসেবে <strong>{merchantNumber}</strong> দিন।</li>
                          <li>টাকার পরিমাণ দিন <strong>{formatBDT(total)}</strong> এবং পিন দিয়ে নিশ্চিত করুন।</li>
                          <li>পেমেন্ট সফল হলে <strong>Transaction ID (TrxID)</strong> কপি করে নিচে বসান ও স্ক্রিনশট আপলোড করুন।</li>
                        </ol>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              আপনার {activeWallet.name} নম্বর
                            </label>
                            <input
                              type="tel"
                              value={senderNumber}
                              onChange={(e) => setSenderNumber(e.target.value)}
                              placeholder="01XXXXXXXXX"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Transaction ID (TrxID) *
                            </label>
                            <input
                              type="text"
                              required
                              value={transactionId}
                              onChange={(e) => setTransactionId(e.target.value)}
                              placeholder="যেমন: BL84K2P9Q1"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            পেমেন্ট স্ক্রিনশট আপলোড করুন (ঐচ্ছিক তবে যাচাই দ্রুত হয়)
                          </label>
                          {paymentScreenshot ? (
                            <div className="flex items-center gap-3 bg-white p-2.5 rounded-lg border border-slate-200">
                              <img
                                src={paymentScreenshot}
                                alt="Payment screenshot"
                                className="w-16 h-16 rounded-md object-cover border border-slate-200"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-[#0f7640]">স্ক্রিনশট আপলোড হয়েছে</p>
                                <p className="text-[11px] text-slate-500 truncate">{paymentScreenshot}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setPaymentScreenshot('')}
                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                                aria-label="Remove screenshot"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 border-dashed border-slate-300 bg-white hover:border-[#0f7640] text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                              <Upload className="w-4 h-4 text-[#0f7640]" />
                              {uploadingShot ? 'আপলোড হচ্ছে...' : 'স্ক্রিনশট ছবি নির্বাচন করুন'}
                              <input
                                type="file"
                                accept="image/*,.avif,.heic,.heif,.webp,.jpg,.jpeg,.jfif,.png,.gif,.bmp,.tif,.tiff"
                                className="hidden"
                                disabled={uploadingShot}
                                onChange={handleScreenshotUpload}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 lg:sticky lg:top-[92px] space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">অর্ডার সারাংশ</h2>
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.productId} className="flex items-center gap-3 text-sm">
                <div className="w-14 h-14 rounded-lg border border-slate-200 overflow-hidden shrink-0">
                  <SafeImage src={item.image} alt={item.title} category="accessories" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900 line-clamp-1">{item.title}</p>
                  <p className="text-xs text-slate-500 tabular-nums">পরিমাণ {item.quantity}</p>
                </div>
                <p className="font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatBDT(item.price * item.quantity)}
                </p>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>সাবটোটাল</span>
              <span className="tabular-nums">{formatBDT(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>ডেলিভারি চার্জ</span>
              <span className="tabular-nums">{deliveryFee === 0 ? 'ফ্রি' : formatBDT(deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-100">
              <span>সর্বমোট</span>
              <span className="tabular-nums text-[#0f7640]">{formatBDT(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !isSelectedMethodActive || !user || uploadingShot}
            className="w-full py-3 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting
              ? 'অর্ডার সম্পন্ন হচ্ছে...'
              : !isSelectedMethodActive
                ? 'কার্ড গেটওয়ের জন্য মার্চেন্ট সেটআপ প্রয়োজন'
                : isManualWallet
                  ? `${paymentMethod.toUpperCase()} পেমেন্ট তথ্যসহ অর্ডার করুন`
                  : 'ক্যাশ অন ডেলিভারিতে অর্ডার করুন'}
          </button>
        </aside>
      </form>
    </div>
  );
};
