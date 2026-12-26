import React, { useEffect, useState, useCallback } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Bike,
  Building2,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Headphones,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  adminDeleteReview,
  fetchAccessories,
  fetchApprovedListings,
  fetchCategories,
  fetchPublishedReviews,
  seedStarterCatalog,
} from '../lib/firestoreApi';
import { AccessoryItem, CategoryItem, ListingItem, ReviewRecord } from '../types/marketplace';
import {
  BANGLADESH_LOCATIONS,
  parseFirestoreError,
  POPULAR_BRANDS,
  STUDIO_IMAGES,
} from '../lib/validation';
import { ListingCard } from '../components/ListingCard';
import { AccessoryCard } from '../components/AccessoryCard';
import { ReviewModal } from '../components/ReviewModal';
import { FaqSection } from '../components/FaqSection';
import { SafeImage } from '../components/SafeImage';

export const HomePage: React.FC = () => {
  const { navigate, isAdmin, user, profile, notify, selectedLocation, setSelectedLocation } = useApp();
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [carCategories, setCarCategories] = useState<CategoryItem[]>([]);
  const [selectedCarCat, setSelectedCarCat] = useState<string>('All');
  const [accessories, setAccessories] = useState<AccessoryItem[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<ReviewRecord | null>(null);
  const [reviewSlide, setReviewSlide] = useState(0);
  const [reviewPaused, setReviewPaused] = useState(false);

  const [heroCategory, setHeroCategory] = useState<'cars' | 'bikes' | 'properties' | 'accessories'>('cars');
  const [heroQuery, setHeroQuery] = useState('');
  const [heroLocation, setHeroLocation] = useState(selectedLocation);

  useEffect(() => {
    setHeroLocation(selectedLocation);
  }, [selectedLocation]);

  const loadStorefront = useCallback(async () => {
    setLoading(true);
    try {
      const [lst, cats, acc, rev] = await Promise.all([
        fetchApprovedListings(undefined, 60),
        fetchCategories(false, 'cars'),
        fetchAccessories(false),
        fetchPublishedReviews(false),
      ]);
      setListings(lst);
      setCarCategories(cats);
      setAccessories(acc);
      setReviews(rev);
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  useEffect(() => {
    if (reviewPaused || reviews.length <= 1) return;
    const timer = window.setInterval(() => {
      setReviewSlide((prev) => (prev + 1) % reviews.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [reviewPaused, reviews.length]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.set('q', heroQuery.trim());
    if (heroLocation.trim()) params.set('loc', heroLocation.trim());
    const qs = params.toString();
    navigate(`/${heroCategory}${qs ? `?${qs}` : ''}`);
  };

  const handleSeed = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      const count = await seedStarterCatalog(
        user.uid,
        profile?.displayName || user.displayName || 'CarNhomes Official'
      );
      notify(`সফলভাবে ${count}টি ডেটা (১২টি গাড়ি, ইউজার, মেসেজ, অর্ডার ও রিভিউ) ডেটাবেসে পুশ হয়েছে!`, 'success');
      await loadStorefront();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const locFilter = selectedLocation.trim().toLowerCase();
  const matchesLoc = (item: ListingItem) =>
    !locFilter || item.location.toLowerCase().includes(locFilter);

  const allCars = listings.filter((l) => l.category === 'cars' && matchesLoc(l));
  const cars = (
    selectedCarCat === 'All'
      ? allCars
      : allCars.filter((c) => (c.subCategory || '').toLowerCase() === selectedCarCat.toLowerCase())
  ).slice(0, 12);
  const bikes = listings.filter((l) => l.category === 'bikes' && matchesLoc(l)).slice(0, 6);
  const properties = listings.filter((l) => l.category === 'properties' && matchesLoc(l)).slice(0, 6);
  const popularAccessories = accessories.slice(0, 6);

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '—';

  const ratingCounts = [5, 4, 3, 2, 1].map((star) => {
    const count = reviews.filter((r) => Math.round(r.rating) === star).length;
    const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
    return { star, count, pct };
  });

  const isEmpty = !loading && listings.length === 0 && accessories.length === 0;

  return (
    <div className="space-y-14 sm:space-y-16">
      {/* Hero Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7">
        <div className="relative rounded-2xl overflow-hidden border border-[#0f7640]/15 shadow-sm bg-[#0c2317] md:min-h-[540px] lg:min-h-[600px] xl:min-h-[640px] md:flex md:items-center">
          {/* Mobile: clean uncropped full banner showing right-side Bengali slogan, house, bike & car */}
          <div className="relative aspect-[16/9] w-full md:hidden overflow-hidden bg-[#dff1ff]">
            <SafeImage
              src={STUDIO_IMAGES.heroBanner}
              alt="CarNhomes গাড়ি, বাইক ও আধুনিক ফ্ল্যাট"
              loading="eager"
              className="w-full h-full object-cover object-right"
            />
          </div>

          {/* Tablet / Desktop: full-bleed background with left-only scrim */}
          <div className="hidden md:block absolute inset-0">
            <SafeImage
              src={STUDIO_IMAGES.heroBanner}
              alt="CarNhomes গাড়ি, বাইক ও আধুনিক ফ্ল্যাট"
              loading="eager"
              className="w-full h-full object-cover object-right-bottom"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#071f14]/84 via-[#071f14]/50 via-48% to-transparent" />
          </div>

          <div className="relative z-10 w-full px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-14 lg:px-12 lg:py-16 md:max-w-[540px] lg:max-w-[600px]">
            <p className="text-xs sm:text-sm font-medium text-[#86efac] tracking-wide mb-2.5">
              CarNhomes বাংলাদেশ · বিশ্বস্ত মার্কেটপ্লেস
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold text-white leading-[1.2] tracking-tight">
              আপনার স্বপ্নের যানবাহন ও বাড়ি এখন এক প্ল্যাটফর্মে!
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
              বাইক, গাড়ি, প্রপার্টি ও এক্সেসরিজ কেনা-বেচা করুন সহজে—নির্ভরযোগ্য তথ্য, অ্যাডমিন অনুমোদন ও নিরাপদ লেনদেনের মাধ্যমে।
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-100">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#43b878]" />
                বিশ্বস্ত তথ্য
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#43b878]" />
                অ্যাডমিন অনুমোদিত
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="w-4 h-4 text-[#43b878]" />
                যাচাইকৃত বিক্রেতা
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-[#43b878]" />
                সরাসরি সাপোর্ট
              </span>
            </div>

            <form onSubmit={handleHeroSearch} className="mt-7 bg-white p-2 rounded-xl shadow-lg grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={heroCategory}
                onChange={(e) => setHeroCategory(e.target.value as typeof heroCategory)}
                aria-label="ক্যাটাগরি নির্বাচন করুন"
                className="sm:col-span-3 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              >
                <option value="cars">গাড়ি</option>
                <option value="bikes">বাইক</option>
                <option value="properties">প্রপার্টি</option>
                <option value="accessories">এক্সেসরিজ</option>
              </select>
              <input
                type="text"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder="ব্র্যান্ড, মডেল বা নাম লিখুন..."
                className="sm:col-span-4 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
              <select
                value={heroLocation}
                onChange={(e) => setHeroLocation(e.target.value)}
                aria-label="এলাকা নির্বাচন করুন"
                className="sm:col-span-3 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              >
                <option value="">সকল এলাকা</option>
                {BANGLADESH_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#e58524] hover:bg-[#cf7215] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                খুঁজুন
              </button>
            </form>
          </div>
        </div>

        {/* 4 Category Shortcut Banner Cards */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { title: 'গাড়ি — Find Your Perfect Ride', path: '/cars', image: '/assets/categories/cars.jpg' },
            { title: 'বাইক — Find Your Perfect Ride', path: '/bikes', image: '/assets/categories/bikes.jpg' },
            { title: 'প্রপার্টি — Your Dream Home Awaits', path: '/properties', image: '/assets/categories/properties.jpg' },
            { title: 'এক্সেসরিজ — Explore What We Offer', path: '/accessories', image: '/assets/categories/accessories.jpg' },
          ].map((cat) => (
            <button
              key={cat.path}
              onClick={() => navigate(cat.path)}
              aria-label={cat.title}
              className="group relative w-full aspect-[16/10] rounded-xl sm:rounded-2xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer bg-white"
            >
              <SafeImage
                src={cat.image}
                alt={cat.title}
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Empty State / Admin Seed Prompt */}
      {isEmpty && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-2xl border border-[#0f7640]/20 p-8 sm:p-10 text-center shadow-sm">
            <div className="w-12 h-12 mx-auto rounded-xl bg-[#edf8f1] text-[#0f7640] flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">ডাটাবেস প্রস্তুত রয়েছে</h2>
            <p className="mt-2 text-sm text-slate-600 max-w-lg mx-auto">
              {isAdmin
                ? 'এখনই ১২টি গাড়ি, সকল ক্যাটাগরি, বাইক, প্রপার্টি, এক্সেসরিজ ও ডেমো রিভিউ ডাটাবেসে যোগ করতে নিচের বাটনে ক্লিক করুন।'
                : 'অ্যাডমিন হিসেবে লগইন করে প্রাথমিক ক্যাটালগ (১২টি গাড়ি ও ক্যাটাগরি সহ) চালু করুন, অথবা বিক্রেতা ড্যাশবোর্ড থেকে প্রথম বিজ্ঞাপন দিন।'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {isAdmin ? (
                <button
                  onClick={() => void handleSeed()}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:opacity-60 cursor-pointer"
                >
                  {seeding ? 'ডাটা যোগ হচ্ছে...' : '১২টি গাড়ি ও ক্যাটাগরি লোড করুন'}
                </button>
              ) : (
                <button
                  onClick={() => navigate(user ? '/seller' : '/auth')}
                  className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] cursor-pointer"
                >
                  {user ? 'বিজ্ঞাপন দিন' : 'লগইন করুন'}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {selectedLocation && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#edf8f1] border border-[#0f7640]/20 text-xs sm:text-sm text-[#0c5e33]">
            <MapPin className="w-4 h-4 text-[#0f7640]" />
            <span>
              এলাকা ফিল্টার সক্রিয়: <strong>{selectedLocation}</strong>
            </span>
            <button
              onClick={() => setSelectedLocation('')}
              aria-label="এলাকা ফিল্টার মুছুন"
              className="ml-1 inline-flex items-center gap-0.5 text-slate-600 hover:text-red-600 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {loading && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-slate-200 rounded w-2/3" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
                <div className="h-10 bg-slate-100 rounded" />
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Cars Section with Category Tabs & 12 Cars */}
      {!loading && allCars.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-4 mb-5">
            <div className="space-y-1 sm:space-y-1.5 min-w-0">
              <p className="text-xs sm:text-base font-bold tracking-wide text-[#0f7640]">
                আমাদের কালেকশন
              </p>
              <h2 className="text-xl sm:text-3xl lg:text-[34px] font-bold text-slate-900 leading-snug">
                সর্বাধিক খোঁজা গাড়ি সমূহ
              </h2>
              <p className="text-xs sm:text-base text-slate-600 leading-relaxed">
                সেরা দামে আপনার স্বপ্নের গাড়ি খুঁজে নিন।
              </p>
            </div>
            <button
              onClick={() => navigate('/cars')}
              className="mt-1 sm:mt-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              সব গাড়ি দেখুন
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>
          </div>
          {carCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-6">
              <button
                onClick={() => setSelectedCarCat('All')}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedCarCat === 'All'
                    ? 'bg-[#0f7640] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0f7640]/40'
                }`}
              >
                সকল গাড়ি ({allCars.length})
              </button>
              {carCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCarCat(cat.name)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedCarCat === cat.name
                      ? 'bg-[#0f7640] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0f7640]/40'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
          {cars.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              “{selectedCarCat}” ক্যাটাগরিতে এখনো কোনো গাড়ি নেই।
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
              {cars.map((car) => (
                <ListingCard key={car.id} listing={car} />
              ))}
            </div>
          )}
          <div className="mt-7 flex justify-center">
            <button
              onClick={() => navigate('/cars')}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              সব গাড়ি দেখুন
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Bikes Section */}
      {!loading && bikes.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-4 mb-6">
            <div className="space-y-1 sm:space-y-1.5 min-w-0">
              <p className="text-xs sm:text-base font-bold tracking-wide text-[#0f7640]">
                আমাদের কালেকশন
              </p>
              <h2 className="text-xl sm:text-3xl lg:text-[34px] font-bold text-slate-900 leading-snug">
                সর্বাধিক খোঁজা বাইক সমূহ
              </h2>
              <p className="text-xs sm:text-base text-slate-600 leading-relaxed">
                যাচাইকৃত বিক্রেতাদের থেকে পছন্দের বাইক কিনুন।
              </p>
            </div>
            <button
              onClick={() => navigate('/bikes')}
              className="mt-1 sm:mt-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              সব বাইক দেখুন
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {bikes.map((bike) => (
              <ListingCard key={bike.id} listing={bike} />
            ))}
          </div>
          <div className="mt-7 flex justify-center">
            <button
              onClick={() => navigate('/bikes')}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              সব বাইক দেখুন
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Properties Section */}
      {!loading && properties.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-4 mb-6">
            <div className="space-y-1 sm:space-y-1.5 min-w-0">
              <p className="text-xs sm:text-base font-bold tracking-wide text-[#0f7640]">
                আমাদের কালেকশন
              </p>
              <h2 className="text-xl sm:text-3xl lg:text-[34px] font-bold text-slate-900 leading-snug">
                সর্বাধিক খোঁজা প্রপার্টি সমূহ
              </h2>
              <p className="text-xs sm:text-base text-slate-600 leading-relaxed">
                ফ্ল্যাট, বাড়ি, জমি ও কমার্শিয়াল স্পেস।
              </p>
            </div>
            <button
              onClick={() => navigate('/properties')}
              className="mt-1 sm:mt-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              সব প্রপার্টি দেখুন
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {properties.map((prop) => (
              <ListingCard key={prop.id} listing={prop} />
            ))}
          </div>
          <div className="mt-7 flex justify-center">
            <button
              onClick={() => navigate('/properties')}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              সব প্রপার্টি দেখুন
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Modern E-Commerce Accessories Section */}
      {!loading && popularAccessories.length > 0 && (
        <section className="bg-white border-y border-slate-200/80 py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex items-start sm:items-end justify-between gap-2 sm:gap-4 mb-7">
              <div className="space-y-1 sm:space-y-1.5 min-w-0">
                <p className="text-xs sm:text-base font-bold tracking-wide text-[#e58524]">
                  CARNHOMES স্টোর
                </p>
                <h2 className="text-xl sm:text-3xl lg:text-[34px] font-bold text-slate-900 leading-snug">
                  জনপ্রিয় এক্সেসরিজ
                </h2>
                <p className="text-xs sm:text-base text-slate-600 leading-relaxed">
                  হেলমেট, কার কেয়ার কিট ও রাইডিং এক্সেসরিজ — ক্যাশ অন ডেলিভারিতে।
                </p>
              </div>
              <button
                onClick={() => navigate('/accessories')}
                className="mt-1 sm:mt-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                সব পণ্য দেখুন
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              </button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
              {popularAccessories.map((product) => (
                <AccessoryCard key={product.id} product={product} />
              ))}
            </div>
            <div className="mt-7 flex justify-center">
              <button
                onClick={() => navigate('/accessories')}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm sm:text-[15px] font-semibold border border-[#cce7d7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                সব পণ্য দেখুন
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Why Choose CarNhomes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-9">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">কেন CarNhomes বেছে নেবেন?</h2>
          <p className="text-sm text-slate-500 mt-2">
            বাংলাদেশে স্বচ্ছ ও নিরাপদ গাড়ি, বাইক, প্রপার্টি এবং এক্সেসরিজ লেনদেনের নির্ভরযোগ্য প্ল্যাটফর্ম।
          </p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {[
            {
              icon: ShieldCheck,
              title: 'অ্যাডমিন অনুমোদিত বিজ্ঞাপন',
              desc: 'প্রতিটি নতুন বিজ্ঞাপন প্রথমে পেন্ডিং থাকে এবং অ্যাডমিন যাচাইয়ের পর প্রকাশিত হয়।',
            },
            {
              icon: BadgeCheck,
              title: 'যাচাইকৃত বিক্রেতা প্রোফাইল',
              desc: 'ব্যক্তিগত তথ্য সুরক্ষিত রেখে নিরাপদে বিক্রেতার সাথে যোগাযোগের সুযোগ।',
            },
            {
              icon: Clock,
              title: 'সরাসরি হোয়াটসঅ্যাপ ও মেসেজ',
              desc: 'এক ক্লিকে বিক্রেতাকে মেসেজ বা হোয়াটসঅ্যাপে যোগাযোগ করুন।',
            },
            {
              icon: Package,
              title: 'এক্সেসরিজ ই-কমার্স',
              desc: 'কার্ট, উইশলিস্ট ও ক্যাশ অন ডেলিভারিতে সহজ অর্ডার ব্যবস্থা।',
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="bg-white rounded-xl border border-slate-200/80 p-6 hover:border-[#0f7640]/40 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-[#edf8f1] text-[#0f7640] flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 mb-1.5">{feat.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Popular Brands */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-5">বাংলাদেশে জনপ্রিয় ব্র্যান্ড</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {POPULAR_BRANDS.map((brand) => (
            <button
              key={brand.name}
              onClick={() => navigate(`/cars?q=${encodeURIComponent(brand.name)}`)}
              aria-label={brand.name}
              title={brand.name}
              className="group h-20 sm:h-24 bg-white rounded-lg border border-slate-200 hover:border-[#0f7640] shadow-xs hover:shadow-md flex items-center justify-center p-3 transition-all cursor-pointer"
            >
              <img
                src={brand.logo}
                alt={brand.name}
                loading="lazy"
                className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-200"
              />
            </button>
          ))}
        </div>
      </section>

      {/* Customer Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="mb-6">
          <p className="text-xs font-semibold tracking-wider text-[#e58524]">গ্রাহক মতামত</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">আমাদের গ্রাহকরা কী বলেন</h2>
          <p className="text-sm text-slate-500 mt-1">বাংলাদেশের ক্রেতা ও বিক্রেতাদের বাস্তব অভিজ্ঞতা।</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-4 bg-[#1c2320] text-white rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="text-5xl font-bold tabular-nums">{avgRating}</div>
              <div className="flex items-center gap-1 mt-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-4 h-4 ${reviews.length > 0 && s <= Math.round(Number(avgRating)) ? 'fill-[#e58524] text-[#e58524]' : 'text-slate-600'}`}
                  />
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-2 tabular-nums">মোট {reviews.length} টি প্রকাশিত রিভিউ</p>

              <div className="mt-5 space-y-2">
                {ratingCounts.map((row) => (
                  <div key={row.star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-3 tabular-nums text-slate-300">{row.star}</span>
                    <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-[#e58524] rounded-full" style={{ width: `${row.pct}%` }} />
                    </div>
                    <span className="w-9 text-right tabular-nums text-slate-400">{row.pct}%</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                setEditingReview(null);
                setReviewOpen(true);
              }}
              className="mt-6 w-full py-2.5 rounded-lg bg-[#e58524] hover:bg-[#cf7215] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              রিভিউ লিখুন
            </button>
          </div>

          <div
            className="lg:col-span-8 flex flex-col justify-between gap-4"
            onMouseEnter={() => setReviewPaused(true)}
            onMouseLeave={() => setReviewPaused(false)}
          >
            {reviews.length === 0 ? (
              <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center justify-center text-center">
                <p className="text-sm text-slate-600 mb-4">এখনো কোনো রিভিউ নেই। প্রথম রিভিউটি আপনিই দিন!</p>
                <button onClick={() => { setEditingReview(null); setReviewOpen(true); }} className="px-4 py-2 rounded-lg border border-[#0f7640] text-[#0f7640] text-sm font-medium hover:bg-[#edf8f1] cursor-pointer">
                  প্রথম রিভিউ লিখুন
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
                  {(reviews.length === 1
                    ? [reviews[0]]
                    : [
                        reviews[reviewSlide % reviews.length],
                        reviews[(reviewSlide + 1) % reviews.length],
                      ]
                  ).map((rev, cardIdx) => {
                    const isOwn = Boolean(user && rev.userId === user.uid);
                    return (
                      <article
                        key={`${rev.id}-${cardIdx}`}
                        className={`bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col justify-between shadow-xs transition-all ${cardIdx === 1 ? 'hidden md:flex' : 'flex'}`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star key={s} className={`w-4 h-4 ${s <= rev.rating ? 'fill-[#e58524] text-[#e58524]' : 'text-slate-200'}`} />
                              ))}
                            </div>
                            {isOwn && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingReview(rev);
                                    setReviewOpen(true);
                                  }}
                                  aria-label="রিভিউ সম্পাদনা"
                                  className="p-1 text-slate-400 hover:text-[#0f7640] cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={async () => {
                                    try {
                                      await adminDeleteReview(rev.id);
                                      notify('আপনার রিভিউটি মুছে ফেলা হয়েছে।', 'info');
                                      await loadStorefront();
                                    } catch (err) {
                                      notify(parseFirestoreError(err), 'error');
                                    }
                                  }}
                                  aria-label="রিভিউ মুছুন"
                                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                          <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                          {rev.photoUrl && (
                            <div className="mt-3 rounded-lg overflow-hidden border border-slate-100 h-28 bg-slate-50">
                              <img src={rev.photoUrl} alt="গ্রাহকের ছবি" className="w-full h-full object-cover" loading="lazy" />
                            </div>
                          )}
                        </div>
                        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {rev.authorPhoto ? (
                              <img src={rev.authorPhoto} alt={rev.authorName} className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#edf8f1] text-[#0f7640] text-xs font-bold flex items-center justify-center shrink-0">
                                {(rev.authorName || 'C').slice(0, 1)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">{rev.authorName}</p>
                              <p className="text-xs text-slate-500 truncate">
                                {[rev.itemContext, rev.location].filter(Boolean).join(' · ') || 'CarNhomes সদস্য'}
                              </p>
                            </div>
                          </div>
                          {rev.verified && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0f7640] shrink-0">
                              <BadgeCheck className="w-3.5 h-3.5" />
                              ভেরিফায়েড
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {reviews.length > 1 && (
                  <div className="flex items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-1.5">
                      {reviews.map((rev, idx) => (
                        <button
                          key={`dot-${rev.id}`}
                          type="button"
                          onClick={() => setReviewSlide(idx)}
                          aria-label={`রিভিউ ${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === reviewSlide % reviews.length
                              ? 'w-6 bg-[#0f7640]'
                              : 'w-2 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewSlide((prev) => (prev - 1 + reviews.length) % reviews.length)}
                        aria-label="আগের রিভিউ"
                        className="w-9 h-9 rounded-full bg-white border border-slate-200 hover:border-[#0f7640] hover:text-[#0f7640] text-slate-700 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewSlide((prev) => (prev + 1) % reviews.length)}
                        aria-label="পরের রিভিউ"
                        className="w-9 h-9 rounded-full bg-white border border-slate-200 hover:border-[#0f7640] hover:text-[#0f7640] text-slate-700 flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Bilingual Editorial FAQ Section */}
      <FaqSection />

      {/* Bottom CTA Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-[#0f7640] text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold">আপনার গাড়ি, বাইক বা প্রপার্টি বিক্রি করতে চান?</h2>
            <p className="mt-2 text-sm text-emerald-50 leading-relaxed">
              বিক্রেতা ড্যাশবোর্ড থেকে কয়েক মিনিটেই বিজ্ঞাপন দিন। প্রতিটি বিজ্ঞাপন অ্যাডমিন অনুমোদনের পর ক্রেতাদের সামনে প্রকাশিত হয়।
            </p>
          </div>
          <button
            onClick={() => navigate(user ? '/seller' : '/auth')}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white text-[#0f7640] text-sm font-semibold hover:bg-emerald-50 transition-colors shrink-0 cursor-pointer"
          >
            বিজ্ঞাপন দিন
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <ReviewModal
        open={reviewOpen}
        editingReview={editingReview}
        onClose={() => {
          setReviewOpen(false);
          setEditingReview(null);
        }}
        onSubmitted={() => void loadStorefront()}
      />
    </div>
  );
};
