import React from 'react';
import {
  BadgeCheck,
  Bath,
  BedDouble,
  Calendar,
  Camera,
  Cog,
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
            { icon: Cog, label: 'ইঞ্জিন', value: listing.specs.engine || listing.specs.fuelType || '—' },
            { icon: Gauge, label: 'গিয়ার', value: listing.specs.transmission || '—' },
            { icon: Fuel, label: 'মাইলেজ', value: listing.specs.mileage || '—' },
            { icon: Users, label: 'সিট', value: listing.specs.seats || '—' },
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
      className="group bg-white rounded-xl border border-slate-200/90 hover:border-[#0f7640]/50 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col cursor-pointer"
    >
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <SafeImage
          src={listing.images[0]}
          alt={listing.title}
          category={listing.category}
          className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 ${isSold ? 'opacity-70 grayscale-[35%]' : ''}`}
        />
        <div className="absolute inset-x-0 top-0 p-2 flex items-center justify-between gap-1.5 pointer-events-none">
          <span
            className={`text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded backdrop-blur-sm ${
              isSold
                ? 'bg-red-600 text-white'
                : 'bg-[#0c2317]/80 text-white'
            }`}
          >
            {isSold
              ? 'বিক্রি হয়ে গেছে'
              : listing.featured
                ? 'জনপ্রিয়'
                : listing.category === 'cars'
                  ? 'গাড়ি'
                  : listing.category === 'bikes'
                    ? 'বাইক'
                    : 'প্রপার্টি'}
          </span>
          {listing.sellerVerified && !isSold && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/95 text-[#0f7640] shadow-sm">
              <BadgeCheck className="w-3 h-3" />
              ভেরিফায়েড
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
        <div className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-medium tabular-nums">
          <Camera className="w-3 h-3" />
          1/{Math.max(1, listing.images.length)}
        </div>
      </div>

      <div className="p-2.5 sm:p-3.5 flex flex-col flex-1">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-2 mb-2 sm:mb-2.5">
          <div className="min-w-0">
            <h3 className="text-[13px] sm:text-[14px] font-semibold text-slate-900 group-hover:text-[#0f7640] transition-colors truncate">
              {listing.title}
            </h3>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 truncate">
              <MapPin className="w-3 h-3 text-[#0f7640] shrink-0" />
              <span className="truncate">{listing.location}</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 truncate">
              {listing.category === 'properties' ? (
                <>
                  <Tag className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="truncate">{listing.specs.condition || listing.subCategory || 'রেডি'}</span>
                </>
              ) : (
                <>
                  <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                  <span className="tabular-nums truncate">
                    {listing.brand ? `${listing.brand} · ` : ''}
                    {listing.year ? listing.year : '—'}
                  </span>
                </>
              )}
            </p>
          </div>
          <div className="shrink-0 sm:text-right flex sm:block items-center justify-between gap-1">
            <div className="inline-block px-1.5 sm:px-2 py-0.5 rounded bg-[#0f7640] text-white text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap">
              {formatBDT(listing.price)}
            </div>
            <p className="sm:mt-0.5 text-[10px] font-medium text-[#0f7640] truncate">
              {isSold ? 'বিক্রিত' : listing.negotiable ? 'আলোচনা সাপেক্ষে' : 'একদাম'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 py-1.5 sm:py-2 px-1 sm:px-1.5 rounded-lg bg-[#f6f9f7] border border-slate-100 mb-2.5 sm:mb-3 text-center">
          {specs.map((spec) => {
            const SpecIcon = spec.icon;
            return (
              <div key={spec.label} className="min-w-0">
                <SpecIcon className="w-3.5 h-3.5 mx-auto text-[#0f7640] mb-0.5" />
                <p className="text-[9px] text-slate-500 leading-tight">{spec.label}</p>
                <p className="text-[10px] font-semibold text-slate-800 truncate leading-tight mt-0.5">
                  {spec.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-auto flex items-center gap-1.5">
          {!isSold ? (
            <a
              href={directWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[#0f7640] text-white text-[11px] sm:text-xs font-medium hover:bg-[#0c5e33] transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              যোগাযোগ করুন
            </a>
          ) : (
            <button
              disabled
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-slate-200 text-slate-500 text-[11px] sm:text-xs font-medium cursor-not-allowed whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              বিক্রি হয়েছে
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              void toggleWishlistListing(listing);
            }}
            aria-label={saved ? 'উইশলিস্ট থেকে সরান' : 'উইশলিস্টে রাখুন'}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              saved
                ? 'border-red-200 bg-red-50 text-red-500'
                : 'border-slate-200 text-slate-500 hover:text-[#0f7640] hover:border-[#0f7640]/40 hover:bg-[#edf8f1]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
          </button>
          <button
            onClick={handleShare}
            aria-label="শেয়ার করুন"
            className="w-8 h-8 rounded-lg border border-slate-200 text-slate-500 hover:text-[#0f7640] hover:border-[#0f7640]/40 hover:bg-[#edf8f1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
