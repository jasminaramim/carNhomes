import React from 'react';
import { Heart, ShoppingCart, Star } from 'lucide-react';
import { AccessoryItem } from '../types/marketplace';
import { useApp } from '../contexts/AppContext';
import { formatBDT } from '../lib/validation';
import { SafeImage } from './SafeImage';

interface AccessoryCardProps {
  product: AccessoryItem;
}

export const AccessoryCard: React.FC<AccessoryCardProps> = ({ product }) => {
  const { navigate, addToCart, buyNow, isWishlisted, toggleWishlistAccessory } = useApp();
  const saved = isWishlisted(product.id);
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <article
      onClick={() => navigate(`/accessory/${product.id}`)}
      className="group bg-white rounded-xl border border-slate-200/80 hover:border-slate-300 hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col cursor-pointer"
    >
      <div className="relative aspect-[4/3] bg-white border-b border-slate-100 overflow-hidden">
        <SafeImage
          src={product.images[0]}
          alt={product.title}
          category="accessories"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            void toggleWishlistAccessory(product);
          }}
          aria-label={saved ? 'উইশলিস্ট থেকে সরান' : 'সংরক্ষণ করুন'}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 shadow-sm border border-slate-200/80 flex items-center justify-center transition-colors cursor-pointer ${
            saved ? 'text-red-500' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
        </button>
        {discountPct > 0 && (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded bg-[#e58524] text-white text-[11px] font-semibold tabular-nums">
            -{discountPct}% ছাড়
          </span>
        )}
      </div>

      <div className="p-2.5 sm:p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs text-slate-500 mb-1 sm:mb-1.5">
          <span className="truncate">{product.brand || product.category}</span>
          <span className="inline-flex items-center gap-1 text-slate-700 font-medium shrink-0 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-[#e58524] text-[#e58524]" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <h3 className="text-[13px] sm:text-[15px] font-semibold text-slate-900 group-hover:text-[#0f7640] transition-colors line-clamp-2 min-h-[2.3rem] sm:min-h-[2.6rem]">
          {product.title}
        </h3>

        <div className="mt-2 sm:mt-2.5 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
          <span className="text-sm sm:text-base font-bold text-slate-900 tabular-nums">
            {formatBDT(product.price)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs text-slate-400 line-through tabular-nums">
              {formatBDT(product.compareAtPrice)}
            </span>
          )}
        </div>

        <p className={`mt-1 text-xs font-medium ${product.stock > 0 ? 'text-[#0f7640]' : 'text-red-600'}`}>
          {product.stock > 0 ? `স্টকে আছে: ${product.stock} টি` : 'স্টক শেষ'}
        </p>

        <div className="mt-3 sm:mt-4 grid grid-cols-2 gap-1.5 sm:gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              addToCart(product, 1);
            }}
            disabled={product.stock <= 0}
            className="inline-flex items-center justify-center gap-1 py-1.5 sm:py-2 px-1.5 sm:px-2.5 rounded-lg border border-[#0c2317] text-[#0c2317] text-[11px] sm:text-xs font-semibold hover:bg-slate-50 disabled:border-slate-200 disabled:text-slate-400 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <ShoppingCart className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            Cart
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              buyNow(product, 1);
            }}
            disabled={product.stock <= 0}
            className="inline-flex items-center justify-center py-1.5 sm:py-2 px-1.5 sm:px-2.5 rounded-lg bg-[#0f7640] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#0c5e33] disabled:bg-slate-200 disabled:text-slate-500 transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            {product.stock > 0 ? 'Buy Now' : 'Out of Stock'}
          </button>
        </div>
      </div>
    </article>
  );
};
