import React from 'react';
import {
  BadgeCheck,
  Bath,
  BedDouble,
  Calendar,
  Camera,
  Cog,
  Flame,
  Fuel,
  Gauge,
  Heart,
  Home,
  MapPin,
  Maximize2,
  MessageCircle,
  Share2,
  Tag,
  Users,
} from 'lucide-react';
import { ListingItem } from '../types/marketplace';
import { useApp } from '../contexts/AppContext';
import { buildWhatsappUrl, formatBDT } from '../lib/validation';
import { SafeImage } from './SafeImage';

interface ListingCardProps {
  listing: ListingItem;
}

export const ListingCard: React.FC<ListingCardProps> = ({ listing }) => {
  const { navigate, isWishlisted, toggleWishlistListing, settings, notify } =
    useApp();
  const saved = isWishlisted(listing.id);

  const specs =
    listing.category === 'properties'
      ? [
          { icon: Home, label: 'ধরন', value: listing.specs.propertyType || listing.subCategory || 'প্রপার্টি' },
          { icon: BedDouble, label: 'বেড', value: listing.specs.bedrooms || '—' },
          { icon: Bath, label: 'বাথ', value: listing.specs.bathrooms || '—' },
          { icon: Maximize2, label: 'আয়তন', value: listing.specs.areaSqft || '—' },
        ]
      : listing.category === 'bikes'
        ? [
            { icon: Cog, label: 'ইঞ্জিন', value: listing.specs.engine || '—' },
            { icon: Gauge, label: 'মাইলেজ', value: listing.specs.mileage || '—' },
            { icon: Tag, label: 'ব্রেক', value: listing.specs.brakeSystem || listing.specs.transmission || '—' },
            { icon: Fuel, label: 'ট্যাংক', value: listing.specs.fuelCapacity || '—' },
          ]
        : [
            { icon: Cog, label: 'Engine', value: listing.specs.engine || listing.specs.fuelType || '—' },
            { icon: Gauge, label: 'Transmission', value: listing.specs.transmission || '—' },
            { icon: Fuel, label: 'Mileage', value: listing.specs.mileage || '—' },
            { icon: Users, label: 'Seats', value: listing.specs.seats || '—' },
          ];

  const waMessage = `হ্যালো, আমি CarNhomes-এ "${listing.title}" (${formatBDT(listing.price)}) বিজ্ঞাপনটি সম্পর্কে জানতে চাই।`;
  const directWaUrl =
    buildWhatsappUrl(listing.sellerWhatsapp || settings.whatsappNumber, waMessage) ||
    `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}${window.location.pathname}#/listing/${listing.id}`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url);
      notify('বিজ্ঞাপনের লিংক কপি হয়েছে।', 'success');
    }
  };

  const isSold = listing.status === 'sold';

  return (
    <article
      onClick={() => navigate(`/listing/${listing.id}`)}
      className="group bg-white rounded-2xl border border-slate-200/90 hover:border-[#0f7640]/50 shadow-sm hover:shadow-lg transition-all duration-200 overflow-hidden flex flex-col cursor-pointer"
    >
      {/* Image Section */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <SafeImage
          src={listing.images[0]}
          alt={listing.title}
          category={listing.category}
          className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ${isSold ? 'opacity-70 grayscale-[35%]' : ''}`}
        />

        {/* Top Badges */}
        <div className="absolute inset-x-0 top-0 p-1.5 sm:p-2.5 flex items-center justify-between gap-1 pointer-events-none">
          <span
            className={`inline-flex items-center gap-0.5 sm:gap-1 text-[9px] sm:text-[11px] font-semibold px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-sm whitespace-nowrap ${
              isSold
                ? 'bg-red-600 text-white'
                : 'bg-[#0f7640] text-white'
            }`}
          >
            {!isSold && <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-300 fill-amber-300 shrink-0" />}
            {isSold
              ? 'Sold Out'
              : listing.featured
                ? 'Popular'
                : listing.category === 'cars'
                  ? 'Car'
                  : listing.category === 'bikes'
                    ? 'Bike'
                    : 'Property'}
          </span>

          {listing.sellerVerified && !isSold && (
            <span className="inline-flex items-center gap-0.5 sm:gap-1 text-[9px] sm:text-[11px] font-semibold px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-white text-slate-800 shadow-sm whitespace-nowrap">
              <BadgeCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0f7640] shrink-0" />
              <span className="hidden sm:inline">Verified Seller</span>
              <span className="sm:hidden">Verified</span>
            </span>
          )}
        </div>

        {isSold && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="px-3.5 py-1 rounded-md bg-red-600/90 text-white text-xs font-bold shadow">
              বিক্রি হয়ে গেছে
            </span>
          </div>
        )}

        {/* Photo Counter */}
        <div className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] sm:text-[11px] font-medium tabular-nums">
          <Camera className="w-3 h-3" />
          1/{Math.max(1, listing.images.length)}
        </div>
      </div>

      {/* Content Section */}
      <div className="p-2 sm:p-4 flex flex-col flex-1 min-w-0">
        {/* Title + Price Row */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-3 mb-2 sm:mb-3 min-w-0">
          <div className="min-w-0">
            <h3 className="text-[12.5px] sm:text-[16px] font-bold text-[#0f172a] group-hover:text-[#0f7640] transition-colors truncate leading-snug">
              {listing.title}
            </h3>
            <p className="mt-0.5 sm:mt-1 flex items-center gap-1 text-[10.5px] sm:text-xs text-slate-500 truncate">
              <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{listing.location}</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[10.5px] sm:text-xs text-slate-500 truncate">
              {listing.category === 'properties' ? (
                <>
                  <Tag className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{listing.specs.condition || listing.subCategory || 'Ready'}</span>
                </>
              ) : (
                <>
                  <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-400 shrink-0" />
                  <span className="tabular-nums truncate">
                    Model: {listing.year || '—'}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="shrink-0 flex flex-nowrap sm:flex-col items-center sm:items-end gap-1 sm:gap-1.5 min-w-0">
            <div className="inline-block px-1.5 sm:px-3 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#0f7640] text-white text-[10px] sm:text-[13px] font-bold tabular-nums whitespace-nowrap shadow-xs">
              {formatBDT(listing.price)}
            </div>
            <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg bg-[#e8f5ee] text-[#0f7640] text-[9px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0">
              <Tag className="hidden sm:inline w-3 h-3 shrink-0" />
              {isSold ? 'Sold' : listing.negotiable ? 'Negotiable' : 'Fixed'}
            </span>
          </div>
        </div>

        {/* 4-Column Specs Box */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-1 gap-y-1.5 sm:gap-1.5 py-1.5 sm:py-2.5 px-1 sm:px-2.5 rounded-xl bg-slate-50 border border-slate-100 mb-2 sm:mb-3 text-center">
          {specs.map((spec) => {
            const SpecIcon = spec.icon;
            return (
              <div key={spec.label} className="min-w-0">
                <SpecIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 mx-auto text-[#0f7640] mb-0.5" />
                <p className="text-[8.5px] sm:text-[10px] text-slate-400 leading-tight truncate">{spec.label}</p>
                <p className="text-[9.5px] sm:text-[11px] font-bold text-slate-800 truncate leading-tight mt-0.5">
                  {spec.value}
                </p>
              </div>
            );
          })}
        </div>

        {/* Action Row: Contact Seller + Heart + Share */}
        <div className="mt-auto flex items-center gap-1 sm:gap-2 min-w-0">
          {!isSold ? (
            <a
              href={directWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 sm:py-2.5 px-1.5 sm:px-3 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[10.5px] sm:text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs overflow-hidden"
            >
              <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">Contact Seller</span>
              <span className="sm:hidden truncate">Contact</span>
            </a>
          ) : (
            <button
              disabled
              className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 sm:py-2.5 px-1.5 sm:px-3 rounded-lg bg-slate-200 text-slate-500 text-[10.5px] sm:text-[13px] font-semibold cursor-not-allowed whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              Sold Out
            </button>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              void toggleWishlistListing(listing);
            }}
            aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              saved
                ? 'bg-red-50 text-red-500 border border-red-200'
                : 'bg-[#e8f5ee] text-[#0f7640] hover:bg-[#d5ecdf]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${saved ? 'fill-current' : ''}`} />
          </button>

          <button
            onClick={handleShare}
            aria-label="Share listing"
            className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-[#e8f5ee] text-[#0f7640] hover:bg-[#d5ecdf] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
