import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { fetchAccessories, fetchAccessoryById } from '../lib/firestoreApi';
import { AccessoryItem } from '../types/marketplace';
import { useApp } from '../contexts/AppContext';
import {
  buildTelUrl,
  buildWhatsappUrl,
  formatBDT,
  parseFirestoreError,
} from '../lib/validation';
import { SafeImage } from '../components/SafeImage';
import { AccessoryCard } from '../components/AccessoryCard';

export const AccessoryDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const { navigate, addToCart, buyNow, isWishlisted, toggleWishlistAccessory, notify, settings } =
    useApp();
  const [product, setProduct] = useState<AccessoryItem | null>(null);
  const [related, setRelated] = useState<AccessoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [data, allAcc] = await Promise.all([
          fetchAccessoryById(id),
          fetchAccessories(false),
        ]);
        if (!active) return;
        setProduct(data);
        setQty(1);
        setActiveIdx(0);
        if (data) {
          const sameCat = allAcc.filter(
            (item) => item.id !== data.id && item.category === data.category
          );
          const others = allAcc.filter(
            (item) => item.id !== data.id && item.category !== data.category
          );
          setRelated([...sameCat, ...others].slice(0, 6));
        } else {
          setRelated([]);
        }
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 animate-pulse space-y-6">
        <div className="h-4 bg-slate-200 rounded w-56" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 aspect-square bg-slate-200 rounded-2xl" />
          <div className="lg:col-span-6 h-[400px] bg-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Product Not Found</h1>
        <p className="text-sm text-slate-500 mt-2 mb-6">
          This accessory may have been removed or is waiting for admin approval.
        </p>
        <button
          onClick={() => navigate('/accessories')}
          className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Accessories Store
        </button>
      </div>
    );
  }

  const images =
    product.images && product.images.length > 0 ? product.images : [''];
  const currentImg = images[Math.min(activeIdx, images.length - 1)];
  const saved = isWishlisted(product.id);

  const discountAmount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? product.compareAtPrice - product.price
      : 0;
  const discountPct =
    discountAmount > 0 && product.compareAtPrice
      ? Math.round((discountAmount / product.compareAtPrice) * 100)
      : 0;

  const waMessage = `হ্যালো, আমি CarNhomes থেকে "${product.title}" (${formatBDT(product.price)}, পরিমাণ: ${qty}) অর্ডার করতে চাই।`;
  const waUrl =
    buildWhatsappUrl(settings.whatsappNumber || '01915996145', waMessage) ||
    `https://wa.me/?text=${encodeURIComponent(waMessage)}`;
  const telUrl =
    buildTelUrl(settings.contactPhone || settings.whatsappNumber || '01915996145') ||
    'tel:01915996145';

  const handlePrev = () => {
    setActiveIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };
  const handleNext = () => {
    setActiveIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      notify('পণ্যের লিংক কপি হয়েছে।', 'success');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-500 mb-4 sm:mb-6"
      >
        <button onClick={() => navigate('/')} className="hover:text-[#0f7640] cursor-pointer">
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <button onClick={() => navigate('/accessories')} className="hover:text-[#0f7640] cursor-pointer">
          Accessories
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-slate-900 font-medium truncate max-w-[220px] sm:max-w-md">
          {product.title}
        </span>
      </nav>

      {/* Main Product Section (Left Vertical Thumbs + Image, Right Info & 2x2 Action Buttons) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* Gallery: Vertical Thumbnails on Left + Large Main Image */}
        <div className="lg:col-span-6 flex gap-2.5 sm:gap-3 items-start">
          {/* Vertical Thumbnails */}
          {images.length > 0 && (
            <div className="flex flex-col gap-2 w-[62px] sm:w-[76px] shrink-0">
              {images.slice(0, 5).map((img, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`relative aspect-square rounded-lg overflow-hidden bg-white border-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0f7640] shadow-xs'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <SafeImage
                      src={img}
                      alt={`${product.title} thumbnail ${idx + 1}`}
                      category="accessories"
                      className="w-full h-full object-cover"
                    />
                    {isSelected && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/15">
                        <span className="w-5 h-5 rounded-full bg-[#e58524] text-white flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Main Image Box */}
          <div className="relative flex-1 aspect-square bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <SafeImage
              src={currentImg}
              alt={product.title}
              category="accessories"
              loading="eager"
              className="w-full h-full object-contain p-2 sm:p-4 bg-white"
            />

            {/* Circular Discount Badge */}
            {discountAmount > 0 && (
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#e58524] text-white flex flex-col items-center justify-center leading-tight shadow-md">
                <span className="text-xs sm:text-sm font-extrabold tabular-nums">
                  {discountPct}%
                </span>
                <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-wider">
                  OFF
                </span>
              </div>
            )}

            {/* Prev / Next Arrows */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous image"
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next image"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-slate-200 text-slate-700 flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right: Title, Price, Quantity, 2x2 Action Buttons & Brand Meta */}
        <div className="lg:col-span-6 space-y-5">
          {/* Title & Price */}
          <div className="pb-4 border-b border-slate-200">
            <h1 className="text-2xl sm:text-[28px] font-bold text-slate-900 leading-snug">
              {product.title}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
              <span className="text-2xl sm:text-3xl font-bold text-[#e58524] tabular-nums">
                {formatBDT(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-base text-slate-400 line-through tabular-nums">
                  {formatBDT(product.compareAtPrice)}
                </span>
              )}
              {discountPct > 0 && (
                <span className="px-2.5 py-0.5 rounded-md bg-[#0f7640] text-white text-xs font-bold tabular-nums">
                  Save {discountPct}%
                </span>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800 tabular-nums">
                <Star className="w-4 h-4 fill-[#e58524] text-[#e58524]" />
                {product.rating.toFixed(1)}
              </span>
              <span
                className={`font-semibold ${
                  product.stock > 0 ? 'text-[#0f7640]' : 'text-red-600'
                }`}
              >
                {product.stock > 0
                  ? `In Stock (${product.stock} available)`
                  : 'Out of Stock'}
              </span>
            </div>
          </div>

          {/* Quantity Row */}
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-slate-800">Quantity:</span>
            <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-11 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-14 text-center text-sm font-bold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQty((q) => Math.min(Math.max(1, product.stock), q + 1))
                }
                aria-label="Increase quantity"
                className="w-11 h-10 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2x2 Action Buttons Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => addToCart(product, qty)}
              disabled={product.stock <= 0}
              className="inline-flex items-center justify-center gap-2 py-3 px-3 rounded-lg bg-[#e58524] hover:bg-[#cf7215] text-white text-xs sm:text-sm font-bold uppercase tracking-wide disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              ADD TO CART
            </button>

            <button
              type="button"
              onClick={() => buyNow(product, qty)}
              disabled={product.stock <= 0}
              className="inline-flex items-center justify-center gap-2 py-3 px-3 rounded-lg bg-[#0c2317] hover:bg-[#0f7640] text-white text-xs sm:text-sm font-bold uppercase tracking-wide disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              {product.stock > 0 ? 'BUY NOW' : 'OUT OF STOCK'}
            </button>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 py-3 px-2.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shadow-xs"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">Order On WhatsApp</span>
            </a>

            <a
              href={telUrl}
              className="inline-flex items-center justify-center gap-1.5 py-3 px-2.5 rounded-lg bg-[#1e3a5f] hover:bg-[#162d4b] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shadow-xs"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span className="truncate">Call For Order</span>
            </a>
          </div>

          {/* Brand, SKU, Wishlist & Share Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {product.brand && (
                <span className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium">
                  Brand: <strong className="text-slate-900">{product.brand}</strong>
                </span>
              )}
              <span className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 font-mono">
                SKU: {product.sku}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleWishlistAccessory(product)}
                aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                  saved
                    ? 'border-red-200 bg-red-50 text-red-500'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-[#e8f5ee] hover:text-[#0f7640] hover:border-[#cce7d7]'
                }`}
              >
                <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share product"
                className="w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-[#e8f5ee] hover:text-[#0f7640] hover:border-[#cce7d7] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Trust Bar */}
          <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-600 pt-2">
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#edf8f1] border border-[#cce7d7]/70 text-[#0c5e33] font-medium">
              <Truck className="w-4 h-4 text-[#0f7640] shrink-0" />
              Free delivery on ৳5,000+
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#edf8f1] border border-[#cce7d7]/70 text-[#0c5e33] font-medium">
              <ShieldCheck className="w-4 h-4 text-[#0f7640] shrink-0" />
              Cash on Delivery / bKash
            </div>
          </div>
        </div>
      </div>

      {/* Product Details Card (Clean Underline Style) */}
      <section className="mt-8 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-8 shadow-xs">
        <div className="mb-5">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            Product Details
          </h2>
          <div className="mt-1.5 h-[3px] w-28 rounded-full bg-[#0f7640]" />
        </div>

        <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
          {product.description}
        </p>

        <div className="mt-6 pt-5 border-t border-slate-100">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-3">
            Key Features
          </h3>
          <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside">
            <li>
              <strong>Category:</strong> {product.category}
            </li>
            {product.brand && (
              <li>
                <strong>Brand:</strong> {product.brand}
              </li>
            )}
            <li>
              <strong>Quality Assured:</strong> Checked and verified before dispatch.
            </li>
            <li>
              <strong>Fast Delivery:</strong> Delivery inside Dhaka & nationwide Cash on Delivery.
            </li>
            <li>
              <strong>Easy Payment:</strong> Pay via Cash on Delivery, bKash, Nagad, or Rocket.
            </li>
          </ul>
        </div>
      </section>

      {/* Related Accessories Section */}
      {related.length > 0 && (
        <section className="mt-14 pt-10 border-t border-slate-200">
          <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-4 mb-6">
            <div className="min-w-0">
              <h2 className="text-xl sm:text-3xl font-bold text-slate-900">
                Related Products
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                More accessories you may like
              </p>
            </div>
            <button
              onClick={() => navigate('/accessories')}
              className="mt-1 sm:mt-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All Accessories
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {related.map((item) => (
              <AccessoryCard key={item.id} product={item} />
            ))}
          </div>
          <div className="mt-7 flex justify-center">
            <button
              onClick={() => navigate('/accessories')}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap cursor-pointer"
            >
              View All Accessories
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
