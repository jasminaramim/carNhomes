import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { formatBDT } from '../lib/validation';
import { SafeImage } from './SafeImage';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    navigate,
  } = useApp();

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="শপিং কার্ট">
      <div className="fixed inset-0 bg-black/45 backdrop-blur-[1px]" onClick={() => setCartOpen(false)} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0f7640]" />
            <h2 className="text-lg font-semibold text-slate-900">আপনার কার্ট</h2>
            <span className="text-xs text-slate-500 tabular-nums">({cart.reduce((s, i) => s + i.quantity, 0)} টি পণ্য)</span>
          </div>
          <button
            onClick={() => setCartOpen(false)}
            aria-label="কার্ট বন্ধ করুন"
            className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-2xl bg-[#edf8f1] text-[#0f7640] flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="text-base font-semibold text-slate-900 mb-1">আপনার কার্ট খালি</p>
              <p className="text-sm text-slate-500 mb-6">
                হেলমেট, ডিটেইলিং কিট এবং গাড়ি-বাইকের এক্সেসরিজ দেখুন।
              </p>
              <button
                onClick={() => {
                  setCartOpen(false);
                  navigate('/accessories');
                }}
                className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-medium hover:bg-[#0c5e33] cursor-pointer"
              >
                এক্সেসরিজ কিনুন
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.productId} className="flex gap-3.5 pb-4 border-b border-slate-100 last:border-b-0">
                <div className="w-20 h-20 rounded-lg border border-slate-200 overflow-hidden shrink-0 bg-slate-50">
                  <SafeImage src={item.image} alt={item.title} category="accessories" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500 truncate">{item.category}</p>
                  <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">{item.title}</h3>
                  <p className="text-sm font-semibold text-[#0f7640] mt-1 tabular-nums">{formatBDT(item.price)}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-lg border border-slate-200">
                      <button
                        onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                        aria-label="পরিমাণ কমান"
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                        aria-label="পরিমাণ বাড়ান"
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.productId)}
                      aria-label="পণ্য সরান"
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-slate-200 p-6 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>মোট মূল্য (সাবটোটাল)</span>
              <span className="font-semibold text-slate-900 tabular-nums">{formatBDT(cartSubtotal)}</span>
            </div>
            <p className="text-xs text-slate-500">
              ডেলিভারি চার্জ চেকআউটে হিসাব করা হবে (৳ ৫,০০০ এর বেশি অর্ডারে সারাদেশে ফ্রি ডেলিভারি)।
            </p>
            <button
              onClick={() => {
                setCartOpen(false);
                navigate('/checkout');
              }}
              className="w-full py-3 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] transition-colors cursor-pointer"
            >
              চেকআউটে এগিয়ে যান
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
