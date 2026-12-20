import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, ShoppingBag, Truck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { createOrderWithItems } from '../lib/firestoreApi';
import { PaymentGatewayConfig, PaymentMethod } from '../types/marketplace';
import { checkoutSchema, formatBDT, parseFirestoreError } from '../lib/validation';
import { SafeImage } from '../components/SafeImage';

export const CheckoutPage: React.FC = () => {
  const { user, profile, cart, cartSubtotal, clearCart, navigate, notify } = useApp();
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig>({
    cod: true,
    bkash: false,
    nagad: false,
    rocket: false,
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
  const [submitting, setSubmitting] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PaymentGatewayConfig | null) => {
        if (data) setGatewayConfig(data);
      })
      .catch(() => {
        // default COD-only stays active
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

  const normalizedCity = city.trim().toLowerCase();
  const isDhaka = normalizedCity.includes('dhaka') || normalizedCity.includes('ঢাকা');

  const deliveryFee =
    cartSubtotal >= gatewayConfig.freeDeliveryThreshold
      ? 0
      : isDhaka
        ? gatewayConfig.deliveryFeeDhaka
        : gatewayConfig.deliveryFeeOutside;
  const total = cartSubtotal + deliveryFee;

  const isSelectedMethodActive =
    paymentMethod === 'cod'
      ? gatewayConfig.cod
      : Boolean(gatewayConfig[paymentMethod]);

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
      notify(
        `${paymentMethod.toUpperCase()} পেমেন্ট গেটওয়ে এখনো সক্রিয় করা হয়নি। অনুগ্রহ করে ক্যাশ অন ডেলিভারি নির্বাচন করুন অথবা মার্চেন্ট সেটআপ সম্পন্ন করুন।`,
        'error'
      );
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
      clearCart();
      setPlacedOrderId(orderId);
      notify('ক্যাশ অন ডেলিভারিতে আপনার অর্ডার সফলভাবে সম্পন্ন হয়েছে।', 'success');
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
            কারএনহোমস থেকে অর্ডার করার জন্য ধন্যবাদ। আপনার ক্যাশ অন ডেলিভারি অর্ডারটি সংরক্ষিত হয়েছে এবং যাচাইয়ের অপেক্ষায় রয়েছে।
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

  const paymentOptions: { id: PaymentMethod; label: string; desc: string; active: boolean }[] = [
    { id: 'cod', label: 'ক্যাশ অন ডেলিভারি (COD)', desc: 'পণ্য হাতে পেয়ে নগদ টাকা পরিশোধ করুন', active: gatewayConfig.cod },
    { id: 'bkash', label: 'বিকাশ (bKash)', desc: 'মোবাইল ওয়ালেট গেটওয়ে (মার্চেন্ট ক্রেডেনশিয়াল প্রয়োজন)', active: gatewayConfig.bkash },
    { id: 'nagad', label: 'নগদ (Nagad)', desc: 'মোবাইল ওয়ালেট গেটওয়ে (মার্চেন্ট ক্রেডেনশিয়াল প্রয়োজন)', active: gatewayConfig.nagad },
    { id: 'rocket', label: 'রকেট (Rocket)', desc: 'মোবাইল ব্যাংকিং গেটওয়ে (মার্চেন্ট ক্রেডেনশিয়াল প্রয়োজন)', active: gatewayConfig.rocket },
    { id: 'card', label: 'ডেবিট / ক্রেডিট কার্ড', desc: 'কার্ড পেমেন্ট গেটওয়ে (মার্চেন্ট ক্রেডেনশিয়াল প্রয়োজন)', active: gatewayConfig.card },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <h1 className="text-3xl font-bold text-slate-900 mb-2">চেকআউট</h1>
      <p className="text-sm text-slate-500 mb-7">
        আপনার ডেলিভারি ঠিকানা পূরণ করুন এবং সক্রিয় পেমেন্ট মাধ্যম নির্বাচন করুন।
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
            <p className="text-xs text-slate-500">
              বৈধ মার্চেন্ট ক্রেডেনশিয়াল সার্ভারে সেট না হওয়া পর্যন্ত অনলাইন গেটওয়ে বন্ধ থাকবে। কোনো ভুয়া অনলাইন পেমেন্ট সম্পন্ন দেখানো হয় না।
            </p>
            <div className="space-y-2.5 pt-1">
              {paymentOptions.map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    paymentMethod === opt.id
                      ? 'border-[#0f7640] bg-[#edf8f1]/60'
                      : 'border-slate-200 hover:bg-slate-50'
                  } ${!opt.active ? 'opacity-70' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === opt.id}
                    onChange={() => setPaymentMethod(opt.id)}
                    className="mt-1 accent-[#0f7640]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{opt.label}</span>
                      <span
                        className={`text-[11px] font-medium ${
                          opt.active ? 'text-[#0f7640]' : 'text-amber-700'
                        }`}
                      >
                        {opt.active ? 'সক্রিয়' : 'সেটআপ প্রয়োজন'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </section>
        </div>

        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 lg:sticky lg:top-20 space-y-4">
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
            disabled={submitting || !isSelectedMethodActive || !user}
            className="w-full py-3 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting
              ? 'অর্ডার সম্পন্ন হচ্ছে...'
              : !isSelectedMethodActive
                ? 'গেটওয়ের জন্য মার্চেন্ট সেটআপ প্রয়োজন'
                : 'ক্যাশ অন ডেলিভারিতে অর্ডার করুন'}
          </button>
        </aside>
      </form>
    </div>
  );
};
