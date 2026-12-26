import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Bath,
  BedDouble,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Cog,
  Flag,
  Flame,
  Fuel,
  Gauge,
  Heart,
  Home,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  Share2,
  ShieldAlert,
  Tag,
  User,
  X,
} from 'lucide-react';
import { fetchAllPublicProfiles, fetchApprovedListings, fetchListingById, submitInquiry } from '../lib/firestoreApi';
import { ListingItem, PublicProfile } from '../types/marketplace';
import { useApp } from '../contexts/AppContext';
import {
  buildTelUrl,
  buildWhatsappUrl,
  formatBDT,
  formatTimestamp,
  parseFirestoreError,
} from '../lib/validation';
import { ListingCard } from '../components/ListingCard';
import { ProductImageGallery } from '../components/ProductImageGallery';

const REPORT_REASONS = [
  'Wrong or misleading price',
  'Fake or suspicious / scam ad',
  'Item already sold',
  'Wrong contact details',
  'Duplicate listing',
  'Inappropriate content',
  'Other',
];

export const ListingDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const { navigate, isWishlisted, toggleWishlistListing, settings, notify, user, profile } = useApp();
  const [listing, setListing] = useState<ListingItem | null>(null);
  const [sellerProfile, setSellerProfile] = useState<PublicProfile | null>(null);
  const [related, setRelated] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportName, setReportName] = useState('');
  const [reportPhone, setReportPhone] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);

  const openReportModal = () => {
    setReportName(profile?.displayName || user?.displayName || '');
    setReportPhone(profile?.phone || '');
    setReportReason(REPORT_REASONS[0]);
    setReportDetails('');
    setReportOpen(true);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    if (!reportName.trim()) {
      notify('Please enter your name.', 'error');
      return;
    }
    setReporting(true);
    try {
      const fullMessage = `[AD REPORT]\nReason: ${reportReason}\nAd ID: CNH-${listing.id.slice(-6).toUpperCase()}\nListing: ${listing.title}\n${
        reportDetails.trim() ? `Details: ${reportDetails.trim()}` : 'No additional details provided.'
      }`;
      await submitInquiry({
        senderId: user?.uid,
        recipientId: 'admin',
        listingId: listing.id,
        listingTitle: `[REPORT] ${listing.title}`,
        name: reportName.trim(),
        phone: reportPhone.trim() || undefined,
        email: user?.email || undefined,
        message: fullMessage,
      });
      notify('Report submitted. Our admin team will review this ad shortly.', 'success');
      setReportOpen(false);
      setReportDetails('');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setReporting(false);
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchListingById(id);
        if (!active) return;
        setListing(data);
        if (data) {
          fetchAllPublicProfiles()
            .then((map) => {
              if (active && map[data.ownerId]) setSellerProfile(map[data.ownerId]);
            })
            .catch(() => {});
          const sameCat = await fetchApprovedListings(data.category, 8);
          if (active) {
            setRelated(sameCat.filter((item) => item.id !== data.id).slice(0, 6));
          }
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
          <div className="lg:col-span-7 aspect-[4/3] bg-slate-200 rounded-2xl" />
          <div className="lg:col-span-5 h-[420px] bg-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Listing Not Found</h1>
        <p className="text-sm text-slate-500 mt-2 mb-6">
          This ad may have been removed or is waiting for admin approval.
        </p>
        <button
          onClick={() => navigate('/')}
          className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const saved = isWishlisted(listing.id);
  const isSold = listing.status === 'sold';
  const waUrl =
    buildWhatsappUrl(
      listing.sellerWhatsapp || settings.whatsappNumber,
      `হ্যালো, আমি CarNhomes-এর "${listing.title}" (${formatBDT(listing.price)}) সম্পর্কে জানতে চাই।`
    ) ||
    `https://wa.me/?text=${encodeURIComponent(
      `হ্যালো, আমি CarNhomes-এ "${listing.title}" (${formatBDT(listing.price)}) বিজ্ঞাপনটি সম্পর্কে জানতে চাই।`
    )}`;
  const telUrl = buildTelUrl(listing.sellerPhone || listing.sellerWhatsapp || settings.contactPhone);

  const catName =
    listing.category === 'cars' ? 'Cars' : listing.category === 'bikes' ? 'Bikes' : 'Properties';
  const adCode = `CNH-${listing.id.slice(-6).toUpperCase()}`;

  const highlightSpecs =
    listing.category === 'properties'
      ? [
          { icon: Home, label: 'Type', value: listing.specs.propertyType || listing.subCategory || 'Property' },
          { icon: BedDouble, label: 'Bedrooms', value: listing.specs.bedrooms || '—' },
          { icon: Bath, label: 'Bathrooms', value: listing.specs.bathrooms || '—' },
          { icon: Maximize2, label: 'Area', value: listing.specs.areaSqft || '—' },
        ]
      : listing.category === 'bikes'
        ? [
            { icon: Calendar, label: 'Model', value: listing.year ? String(listing.year) : '—' },
            { icon: Cog, label: 'Engine', value: listing.specs.engine || '—' },
            { icon: Gauge, label: 'Mileage', value: listing.specs.mileage || '—' },
            { icon: Fuel, label: 'Fuel Tank', value: listing.specs.fuelCapacity || '—' },
          ]
        : [
            { icon: Calendar, label: 'Model', value: listing.year ? String(listing.year) : '—' },
            { icon: Cog, label: 'Engine', value: listing.specs.engine || listing.specs.fuelType || '—' },
            { icon: Gauge, label: 'Transmission', value: listing.specs.transmission || '—' },
            { icon: Fuel, label: 'Mileage', value: listing.specs.mileage || '—' },
          ];

  const fullSpecs = [
    ['Brand', listing.brand],
    ['Model', listing.model],
    ['Year', listing.year ? String(listing.year) : undefined],
    ['Condition', listing.specs.condition],
    ['Category', listing.subCategory],
    ['Engine', listing.specs.engine],
    ['Transmission', listing.specs.transmission],
    ['Fuel Type', listing.specs.fuelType],
    ['Mileage', listing.specs.mileage],
    ['Seating Capacity', listing.specs.seats],
    ['Fuel Tank', listing.specs.fuelCapacity],
    ['Brake System', listing.specs.brakeSystem],
    ['Property Type', listing.specs.propertyType],
    ['Bedrooms', listing.specs.bedrooms],
    ['Bathrooms', listing.specs.bathrooms],
    ['Area', listing.specs.areaSqft],
    ['Location', listing.location],
  ].filter(([, val]) => Boolean(val)) as [string, string][];

  const keyFeatures = [
    listing.sellerVerified ? 'Verified Seller Listing' : null,
    listing.specs.transmission ? `${listing.specs.transmission} Transmission` : null,
    listing.specs.fuelType ? `${listing.specs.fuelType} Engine` : null,
    listing.specs.brakeSystem ? `${listing.specs.brakeSystem} Brakes` : null,
    listing.specs.seats ? `${listing.specs.seats} Seating Capacity` : null,
    listing.specs.bedrooms ? `${listing.specs.bedrooms} Spacious Bedrooms` : null,
    listing.specs.bathrooms ? `${listing.specs.bathrooms} Bathrooms` : null,
    listing.specs.areaSqft ? `${listing.specs.areaSqft} Total Area` : null,
    listing.specs.condition ? `Condition: ${listing.specs.condition}` : null,
    listing.negotiable ? 'Price Negotiable' : 'Fixed Transparent Price',
  ].filter(Boolean) as string[];

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      notify('বিজ্ঞাপনের লিংক কপি হয়েছে।', 'success');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-500 mb-5">
        <button onClick={() => navigate('/')} className="hover:text-[#0f7640] cursor-pointer">
          Home
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <button onClick={() => navigate(`/${listing.category}`)} className="hover:text-[#0f7640] cursor-pointer">
          {catName}
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-slate-900 font-medium truncate max-w-[240px] sm:max-w-md">
          {listing.title}
        </span>
      </nav>

      {isSold && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          এই পণ্যটি ইতিমধ্যে বিক্রি হয়ে গেছে। নিচে একই ক্যাটাগরির আরও বিজ্ঞাপন দেখুন।
        </div>
      )}

      {/* Top 2-Column Section: Gallery (Left) + Summary Card (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <ProductImageGallery
            images={listing.images}
            alt={listing.title}
            category={listing.category}
            dimmed={isSold}
            badge={
              isSold ? (
                <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-red-600 text-white text-xs font-bold shadow">
                  Sold Out
                </span>
              ) : listing.featured ? (
                <span className="inline-flex items-center gap-1 absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/95 text-slate-900 text-xs font-semibold shadow-sm">
                  <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  Popular
                </span>
              ) : undefined
            }
          />
        </div>

        {/* Right Sticky Summary Card */}
        <aside className="lg:col-span-5 lg:sticky lg:top-[92px]">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {listing.sellerVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#e8f5ee] text-[#0f7640] text-xs font-semibold">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Verified Seller
                </span>
              )}
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-medium tabular-nums">
                Ad ID: {adCode}
              </span>
            </div>

            <h1 className="text-2xl sm:text-[26px] font-bold text-slate-900 leading-snug">
              {listing.title}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {listing.location}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Posted {formatTimestamp(listing.createdAt)}
              </span>
            </div>

            {/* Asking Price Box */}
            <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-xs font-medium text-slate-500">Asking price</p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl sm:text-3xl font-bold text-[#e58524] tabular-nums">
                  {formatBDT(listing.price)}
                </span>
              </div>
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                <Tag className="w-3.5 h-3.5 text-slate-400" />
                {isSold ? 'Sold Out' : listing.negotiable ? 'Negotiable' : 'Fixed Price'}
              </p>
            </div>

            {/* 2x2 Highlight Specs Grid */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {highlightSpecs.map((spec) => {
                const Icon = spec.icon;
                return (
                  <div
                    key={spec.label}
                    className="rounded-xl border border-slate-200/80 px-3.5 py-2.5 bg-white"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Icon className="w-3.5 h-3.5 text-[#e58524] shrink-0" />
                      <span>{spec.label}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-slate-900 truncate">
                      {spec.value}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Action Buttons Row */}
            <div className="mt-5 flex items-center gap-1.5 sm:gap-2 min-w-0">
              {!isSold ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 sm:px-4 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Contact Seller</span>
                  <span className="sm:hidden">Contact</span>
                </a>
              ) : (
                <button
                  disabled
                  className="flex-1 min-w-0 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-slate-200 text-slate-500 text-xs sm:text-sm font-semibold cursor-not-allowed whitespace-nowrap"
                >
                  Sold Out
                </button>
              )}

              {!isSold && telUrl && (
                <a
                  href={telUrl}
                  className="inline-flex items-center justify-center gap-1 py-2.5 px-2.5 sm:px-4 rounded-lg border border-[#e58524] text-[#e58524] hover:bg-amber-50 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Phone className="w-4 h-4 shrink-0" />
                  Call
                </a>
              )}

              <button
                onClick={() => void toggleWishlistListing(listing)}
                aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  saved
                    ? 'border-red-200 bg-red-50 text-red-500'
                    : 'border-slate-200 text-slate-600 hover:border-[#0f7640]/40 hover:bg-[#e8f5ee] hover:text-[#0f7640]'
                }`}
              >
                <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
              </button>

              <button
                onClick={handleShare}
                aria-label="Share listing"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-slate-200 text-slate-600 hover:border-[#0f7640]/40 hover:bg-[#e8f5ee] hover:text-[#0f7640] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

            {/* Seller Mini Strip */}
            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-3">
              {sellerProfile?.photoURL ? (
                <img
                  src={sellerProfile.photoURL}
                  alt={listing.sellerName}
                  className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#edf8f1] text-[#0f7640] border border-[#cce7d7] flex items-center justify-center shrink-0 font-bold text-sm">
                  {(listing.sellerName || 'S').trim().charAt(0).toUpperCase() || <User className="w-5 h-5" />}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{listing.sellerName}</p>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  {listing.sellerVerified ? (
                    <>
                      <BadgeCheck className="w-3.5 h-3.5 text-[#0f7640] shrink-0" />
                      <span className="text-[#0f7640] font-medium">Verified seller</span>
                      <span>·</span>
                    </>
                  ) : null}
                  <span className="truncate">{listing.location}</span>
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom 2-Column Section: Details (Left) + Safety/Report (Right) */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Description */}
          <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-slate-900 mb-3">Description</h2>
            <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
              {listing.description}
            </p>
          </section>

          {/* Key Features */}
          {keyFeatures.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-4">Key Features</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                {keyFeatures.map((feat) => (
                  <div key={feat} className="flex items-center gap-2 text-sm text-slate-700">
                    <Check className="w-4 h-4 text-[#0f7640] shrink-0" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Full Specifications */}
          {fullSpecs.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
              <h2 className="text-lg font-bold text-slate-900 mb-3">Full Specifications</h2>
              <div className="divide-y divide-slate-100">
                {fullSpecs.map(([label, value]) => (
                  <div
                    key={label}
                    className="grid grid-cols-2 gap-4 py-2.5 text-sm"
                  >
                    <span className="text-slate-500">{label}</span>
                    <span className="font-semibold text-slate-900">{value}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Stack: Safety Tips + Report Ad */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
              <ShieldAlert className="w-4.5 h-4.5 text-[#e58524]" />
              Safety tips
            </h3>
            <ul className="space-y-2 text-sm text-slate-600 list-disc list-inside">
              <li>Meet the seller in a public place.</li>
              <li>Check all papers before paying.</li>
              <li>Inspect or test drive the item first.</li>
              <li>Never pay in advance.</li>
            </ul>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-1.5">
              <Flag className="w-4.5 h-4.5 text-[#e58524]" />
              Found a problem?
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mb-4">
              Report this ad if the information looks wrong or suspicious.
            </p>
            <button
              onClick={openReportModal}
              className="w-full py-2.5 px-4 rounded-lg border border-[#e58524] text-[#e58524] hover:bg-amber-50 text-sm font-semibold transition-colors cursor-pointer"
            >
              Report this ad
            </button>
          </div>
        </aside>
      </div>

      {/* Related Listings Section */}
      {related.length > 0 && (
        <section className="mt-14 pt-10 border-t border-slate-200">
          <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-4 mb-6">
            <div className="min-w-0">
              <h2 className="text-xl sm:text-3xl font-bold text-slate-900">
                Related {catName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                More {catName.toLowerCase()} you may like
              </p>
            </div>
            <button
              onClick={() => navigate(`/${listing.category}`)}
              className="mt-1 sm:mt-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All {catName}
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {related.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
          <div className="mt-7 flex justify-center">
            <button
              onClick={() => navigate(`/${listing.category}`)}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap cursor-pointer"
            >
              View All {catName}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Report Ad Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => !reporting && setReportOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flag className="w-4.5 h-4.5 text-[#e58524]" />
                <div>
                  <h2 id="report-modal-title" className="text-base font-bold text-slate-900">
                    Report this ad
                  </h2>
                  <p className="text-xs text-slate-500 truncate max-w-[260px]">
                    {listing.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => !reporting && setReportOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReportSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Reason for reporting *
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#e58524]/30"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Your name *
                  </label>
                  <input
                    type="text"
                    required
                    value={reportName}
                    onChange={(e) => setReportName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#e58524]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone (optional)
                  </label>
                  <input
                    type="tel"
                    value={reportPhone}
                    onChange={(e) => setReportPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#e58524]/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Additional details
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Tell us what looks wrong or suspicious about this listing..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#e58524]/30"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  disabled={reporting}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reporting}
                  className="flex-1 py-2.5 rounded-lg bg-[#e58524] hover:bg-[#cf7215] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  {reporting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
