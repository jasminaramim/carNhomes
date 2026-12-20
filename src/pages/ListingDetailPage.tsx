import React, { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Calendar, Heart, MapPin, MessageCircle, Phone, Send, Share2 } from 'lucide-react';
import { fetchApprovedListings, fetchListingById } from '../lib/firestoreApi';
import { ListingItem } from '../types/marketplace';
import { useApp } from '../contexts/AppContext';
import { buildTelUrl, buildWhatsappUrl, formatBDT, formatTimestamp, parseFirestoreError } from '../lib/validation';
import { SafeImage } from '../components/SafeImage';
import { ListingCard } from '../components/ListingCard';
import { ProductImageGallery } from '../components/ProductImageGallery';

export const ListingDetailPage: React.FC<{ id: string }> = ({ id }) => {
  const { navigate, isWishlisted, toggleWishlistListing, settings, notify } = useApp();
  const [listing, setListing] = useState<ListingItem | null>(null);
  const [related, setRelated] = useState<ListingItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchListingById(id);
        if (!active) return;
        setListing(data);
        if (data) {
          const sameCat = await fetchApprovedListings(data.category, 8);
          if (active) {
            setRelated(sameCat.filter((item) => item.id !== data.id).slice(0, 4));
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
    return () => { active = false; };
  }, [id, notify]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 aspect-[4/3] bg-slate-200 rounded-2xl" />
          <div className="lg:col-span-5 h-80 bg-slate-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">বিজ্ঞাপনটি পাওয়া যায়নি</h1>
        <p className="text-sm text-slate-500 mt-2 mb-6">বিজ্ঞাপনটি মুছে ফেলা হয়ে থাকতে পারে অথবা অ্যাডমিন অনুমোদনের অপেক্ষায় আছে।</p>
        <button onClick={() => navigate('/')} className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-medium cursor-pointer">হোমে ফিরে যান</button>
      </div>
    );
  }

  const saved = isWishlisted(listing.id);
  const isSold = listing.status === 'sold';
  const waUrl = buildWhatsappUrl(
    listing.sellerWhatsapp || settings.whatsappNumber,
    `হ্যালো, আমি CarNhomes-এর "${listing.title}" (${formatBDT(listing.price)}) সম্পর্কে জানতে চাই।`
  );
  const telUrl = buildTelUrl(listing.sellerPhone || listing.sellerWhatsapp || settings.contactPhone);

  const specEntries = [
    ['ব্র্যান্ড', listing.brand],
    ['মডেল', listing.model],
    ['সাল', listing.year ? String(listing.year) : undefined],
    ['ক্যাটাগরি', listing.subCategory],
    ['ইঞ্জিন', listing.specs.engine],
    ['ট্রান্সমিশন', listing.specs.transmission],
    ['জ্বালানি', listing.specs.fuelType],
    ['মাইলেজ', listing.specs.mileage],
    ['সিট সংখ্যা', listing.specs.seats],
    ['ফুয়েল ট্যাংক', listing.specs.fuelCapacity],
    ['ব্রেক সিস্টেম', listing.specs.brakeSystem],
    ['প্রপার্টির ধরন', listing.specs.propertyType],
    ['বেডরুম', listing.specs.bedrooms],
    ['বাথরুম', listing.specs.bathrooms],
    ['আয়তন', listing.specs.areaSqft],
    ['কন্ডিশন', listing.specs.condition],
  ].filter(([, val]) => Boolean(val)) as [string, string][];

  const catLabel = listing.category === 'cars' ? 'গাড়ি' : listing.category === 'bikes' ? 'বাইক' : 'প্রপার্টি';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <button onClick={() => navigate(`/${listing.category}`)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0f7640] mb-5 cursor-pointer">
        <ArrowLeft className="w-4 h-4" />
        {catLabel} তালিকায় ফিরে যান
      </button>

      {isSold && (
        <div className="mb-6 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          এই পণ্যটি ইতিমধ্যে বিক্রি হয়ে গেছে। নিচে একই ক্যাটাগরির আরও বিজ্ঞাপন দেখুন।
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <ProductImageGallery
            images={listing.images}
            alt={listing.title}
            category={listing.category}
            dimmed={isSold}
            badge={
              isSold ? (
                <span className="absolute top-4 left-4 px-3 py-1 rounded-md bg-red-600 text-white text-xs font-bold shadow">
                  বিক্রি হয়ে গেছে
                </span>
              ) : undefined
            }
          />

          <section className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-lg font-semibold text-slate-900 mb-3">বিস্তারিত বিবরণ</h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{listing.description}</p>
          </section>

          {specEntries.length > 0 && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-900 mb-4">স্পেসিফিকেশন</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
                {specEntries.map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between py-2 border-b border-slate-100 text-sm">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="font-semibold text-slate-900 text-right">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>

        <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
              <span className="font-medium text-[#0f7640]">{catLabel}</span>
              {listing.subCategory && (<><span>·</span><span>{listing.subCategory}</span></>)}
            </div>
            <h1 className="text-2xl font-bold text-slate-900 leading-tight">{listing.title}</h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#0f7640]" />{listing.location}</span>
              <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-slate-400" />পোস্ট: {formatTimestamp(listing.createdAt)}</span>
            </div>

            <div className="mt-5 p-4 rounded-xl bg-[#edf8f1] border border-[#0f7640]/15">
              <p className="text-xs font-medium text-[#0f7640]">দাম</p>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="text-3xl font-bold text-[#0c2317] tabular-nums">{formatBDT(listing.price)}</span>
                <span className="text-xs font-semibold text-[#0f7640]">{isSold ? 'বিক্রিত' : listing.negotiable ? 'আলোচনা সাপেক্ষে' : 'একদাম'}</span>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              {!isSold && telUrl && (
                <a href={telUrl} className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#e58524] text-white text-sm font-semibold hover:bg-[#cf7215]">
                  <Phone className="w-4 h-4" />
                  সরাসরি কল করুন
                </a>
              )}
              {!isSold && (
                <a
                  href={
                    waUrl ||
                    `https://wa.me/?text=${encodeURIComponent(
                      `হ্যালো, আমি CarNhomes-এ "${listing.title}" (${formatBDT(listing.price)}) বিজ্ঞাপনটি সম্পর্কে জানতে চাই।`
                    )}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33]"
                >
                  <MessageCircle className="w-4 h-4" />
                  যোগাযোগ করুন
                </a>
              )}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button onClick={() => void toggleWishlistListing(listing)} className={`inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg border text-sm font-medium cursor-pointer ${saved ? 'border-red-200 bg-red-50 text-red-600' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                  <Heart className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                  {saved ? 'সংরক্ষিত' : 'সংরক্ষণ করুন'}
                </button>
                <button onClick={() => { if (navigator.clipboard) { void navigator.clipboard.writeText(window.location.href); notify('লিংক কপি হয়েছে।', 'success'); } }} className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Share2 className="w-4 h-4" />
                  শেয়ার
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-slate-900 mb-3">বিক্রেতার তথ্য</h2>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-slate-900">{listing.sellerName}</p>
                <p className="text-xs text-slate-500 mt-0.5">{listing.location}</p>
              </div>
              {listing.sellerVerified && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0f7640]">
                  <BadgeCheck className="w-4 h-4" />
                  ভেরিফায়েড বিক্রেতা
                </span>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Related Products (Same Category) */}
      {related.length > 0 && (
        <section className="mt-14 pt-10 border-t border-slate-200">
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="text-2xl font-bold text-slate-900">একই ক্যাটাগরির আরও বিজ্ঞাপন</h2>
            <button onClick={() => navigate(`/${listing.category}`)} className="text-sm font-medium text-[#0f7640] hover:underline cursor-pointer">
              সব দেখুন
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {related.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
