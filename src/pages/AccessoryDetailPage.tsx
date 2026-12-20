import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Heart, Minus, Plus, ShieldCheck, ShoppingCart, Star, Truck } from 'lucide-react';
import { fetchAccessoryById } from '../lib/firestoreApi';
import { AccessoryItem } from '../types/marketplace';
import { useApp } from '../contexts/AppContext';
import { formatBDT, parseFirestoreError } from '../lib/validation';
import { ProductImageGallery } from '../components/ProductImageGallery';

export const AccessoryDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const { navigate, addToCart, isWishlisted, toggleWishlistAccessory, notify } = useApp();
  const [product, setProduct] = useState<AccessoryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchAccessoryById(id);
        if (active) setProduct(data);
      } catch (err) {
        notify(parseFirestoreError(err), 'error');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [id, notify]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 aspect-[4/3] bg-slate-200 rounded-2xl" />
          <div className="lg:col-span-6 h-80 bg-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">পণ্যটি পাওয়া যায়নি</h1>
        <button
          onClick={() => navigate('/accessories')}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-medium cursor-pointer"
        >
          এক্সেসরিজ স্টোরে ফিরে যান
        </button>
      </div>
    );
  }

  const saved = isWishlisted(product.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <button
        onClick={() => navigate('/accessories')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0f7640] mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        এক্সেসরিজ স্টোরে ফিরে যান
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6">
          <ProductImageGallery
            images={product.images}
            alt={product.title}
            category="accessories"
          />
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {product.category} · SKU <span className="font-mono">{product.sku}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">{product.title}</h1>
            <div className="mt-2 flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800 tabular-nums">
                <Star className="w-4 h-4 fill-[#e58524] text-[#e58524]" />
                {product.rating.toFixed(1)}
              </span>
              {product.brand && <span className="text-slate-500">ব্র্যান্ড: {product.brand}</span>}
            </div>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-[#0c2317] tabular-nums">
              {formatBDT(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="text-base text-slate-400 line-through tabular-nums">
                {formatBDT(product.compareAtPrice)}
              </span>
            )}
          </div>

          <p className={`text-sm font-medium inline-flex items-center gap-1.5 ${product.stock > 0 ? 'text-[#0f7640]' : 'text-red-600'}`}>
            <CheckCircle2 className="w-4 h-4" />
            {product.stock > 0 ? `স্টকে আছে (${product.stock} টি অবশিষ্ট)` : 'বর্তমানে স্টক শেষ'}
          </p>

          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {product.description}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="পরিমাণ কমান"
                className="w-10 h-11 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-l-lg cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-12 text-center text-sm font-semibold tabular-nums">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                aria-label="পরিমাণ বাড়ান"
                className="w-10 h-11 flex items-center justify-center text-slate-700 hover:bg-slate-200 rounded-r-lg cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={() => addToCart(product, qty)}
              disabled={product.stock <= 0}
              className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 py-3 px-6 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              কার্টে যোগ করুন
            </button>
            <button
              onClick={() => void toggleWishlistAccessory(product)}
              aria-label="উইশলিস্টে সেভ করুন"
              className={`w-11 h-11 rounded-lg border flex items-center justify-center cursor-pointer ${
                saved ? 'border-red-200 bg-red-50 text-red-500' : 'border-slate-300 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#0f7640]" />
              ৳ ৫,০০০+ অর্ডারে ফ্রি ডেলিভারি
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0f7640]" />
              ক্যাশ অন ডেলিভারি সুবিধা
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
