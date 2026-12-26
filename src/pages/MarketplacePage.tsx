import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Handshake, MapPin, Maximize2, MessageCircle, Phone, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { ListingCategory, ListingItem, CategoryItem } from '../types/marketplace';
import { fetchApprovedListings, fetchCategories } from '../lib/firestoreApi';
import { BANGLADESH_LOCATIONS, parseFirestoreError } from '../lib/validation';
import { ListingCard } from '../components/ListingCard';
import { SafeImage } from '../components/SafeImage';
import { buildTelUrl, buildWhatsappUrl } from '../lib/validation';
import { useApp } from '../contexts/AppContext';

interface MarketplacePageProps {
  category: ListingCategory;
  initialQuery?: string;
  initialLocation?: string;
}

const META = {
  cars: {
    title: 'গাড়ি মার্কেটপ্লেস',
    subtitle: 'বাংলাদেশ জুড়ে অ্যাডমিন অনুমোদিত এসইউভি, সেডান, হাইব্রিড ও ফ্যামিলি গাড়ি দেখুন।',
    attrLabel: 'ট্রান্সমিশন / ফুয়েল',
    attrOptions: ['Auto', 'Manual', 'CVT Auto', 'Hybrid', 'Octane', 'Diesel'],
  },
  bikes: {
    title: 'বাইক মার্কেটপ্লেস',
    subtitle: 'যাচাইকৃত স্পোর্ট, স্ট্রিট ও কমিউটার মোটরসাইকেল খুঁজুন।',
    attrLabel: 'ব্রেক / কন্ডিশন',
    attrOptions: ['Dual ABS', 'Dual Disc', 'Single Disc', 'Like New', 'Used'],
  },
  properties: {
    title: 'প্রপার্টি মার্কেটপ্লেস',
    subtitle: 'রেডি ফ্ল্যাট, বাড়ি, জমি এবং কমার্শিয়াল স্পেস খুঁজুন।',
    attrLabel: 'প্রপার্টির ধরন',
    attrOptions: ['Apartment', 'House', 'Land', 'Commercial Property', 'Ready Flat'],
  },
};

export const MarketplacePage: React.FC<MarketplacePageProps> = ({
  category,
  initialQuery = '',
  initialLocation = '',
}) => {
  const { notify, navigate, selectedLocation } = useApp();
  const [items, setItems] = useState<ListingItem[]>([]);
  const [subCategories, setSubCategories] = useState<CategoryItem[]>([]);
  const [selectedSubCat, setSelectedSubCat] = useState('All');
  const [showAllItems, setShowAllItems] = useState(false);

  const scrollToSection = (id: string) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  };

  const handleToggleAll = (hasMore: boolean, fromBottom = false) => {
    if (!hasMore) return;
    if (showAllItems) {
      setShowAllItems(false);
      if (fromBottom) scrollToSection('sec-all-items');
    } else {
      const hadOtherOpen = activeSectionKey !== null;
      setActiveSectionKey(null);
      setShowAllItems(true);
      if (hadOtherOpen) scrollToSection('sec-all-items');
    }
  };

  const handleToggleSection = (key: string, hasMoreSec: boolean, fromBottom = false) => {
    if (!hasMoreSec) return;
    if (activeSectionKey === key) {
      setActiveSectionKey(null);
      if (fromBottom) scrollToSection(`sec-${key}`);
    } else {
      const hadOtherOpen = showAllItems || activeSectionKey !== null;
      setShowAllItems(false);
      setActiveSectionKey(key);
      if (hadOtherOpen) scrollToSection(`sec-${key}`);
    }
  };
  const [activeSectionKey, setActiveSectionKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation || selectedLocation);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [attribute, setAttribute] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'price_asc' | 'price_desc'>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setKeyword(initialQuery);
    setLocation(initialLocation || selectedLocation);
    setSelectedSubCat('All');
    setShowAllItems(false);
    setActiveSectionKey(null);
  }, [initialQuery, initialLocation, selectedLocation, category]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [data, cats] = await Promise.all([
          fetchApprovedListings(category, 100),
          fetchCategories(false, category),
        ]);
        if (active) {
          setItems(data);
          setSubCategories(cats);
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
  }, [category, notify]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Infinity;

    const list = items.filter((item) => {
      if (q) {
        const haystack = [item.title, item.brand, item.model, item.subCategory, item.location, item.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (location && !item.location.toLowerCase().includes(location.toLowerCase())) return false;
      if (item.price < min || item.price > max) return false;
      if (selectedSubCat !== 'All') {
        const sub = (item.subCategory || item.specs?.propertyType || '').toLowerCase();
        if (sub !== selectedSubCat.toLowerCase()) return false;
      }
      if (attribute) {
        const attrPool = Object.values(item.specs || {}).concat([item.subCategory || '']).join(' ').toLowerCase();
        if (!attrPool.includes(attribute.toLowerCase())) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      const getTs = (v: unknown) => {
        if (!v) return 0;
        if (typeof v === 'string' || typeof v === 'number') return new Date(v).getTime() || 0;
        const m = v as { toMillis?: () => number; seconds?: number };
        return typeof m.toMillis === 'function' ? m.toMillis() : typeof m.seconds === 'number' ? m.seconds * 1000 : 0;
      };
      const ta = getTs(a.createdAt);
      const tb = getTs(b.createdAt);
      return sortBy === 'oldest' ? ta - tb : tb - ta;
    });
  }, [items, keyword, location, minPrice, maxPrice, attribute, sortBy, selectedSubCat]);

  const resetFilters = () => {
    setKeyword('');
    setLocation('');
    setMinPrice('');
    setMaxPrice('');
    setAttribute('');
    setSelectedSubCat('All');
    setShowAllItems(false);
    setActiveSectionKey(null);
    setSortBy('newest');
  };

  const info = META[category];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#0f7640]">CARNHOMES মার্কেটপ্লেস</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-1">{info.title}</h1>
          <p className="text-sm text-slate-500 mt-1">{info.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFiltersOpen((o) => !o)}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700"
          >
            <SlidersHorizontal className="w-4 h-4" />
            ফিল্টার
          </button>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="সাজান"
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700"
          >
            <option value="newest">সর্বশেষ প্রকাশিত</option>
            <option value="oldest">পুরোনো আগে</option>
            <option value="price_asc">দাম: কম থেকে বেশি</option>
            <option value="price_desc">দাম: বেশি থেকে কম</option>
          </select>
        </div>
      </div>

      {subCategories.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setSelectedSubCat('All')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              selectedSubCat === 'All' ? 'bg-[#0f7640] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0f7640]/40'
            }`}
          >
            সকল ({items.length})
          </button>
          {subCategories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedSubCat(cat.name)}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedSubCat === cat.name ? 'bg-[#0f7640] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0f7640]/40'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Clean Horizontal Filter Bar for Spacious 4-Column Desktop Grid */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6">
        <div className={`${filtersOpen ? 'grid' : 'hidden md:grid'} grid-cols-1 md:grid-cols-12 gap-3 items-end`}>
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-700 mb-1">কীওয়ার্ড (নাম, ব্র্যান্ড, মডেল)</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="ব্র্যান্ড, মডেল, এলাকা..." className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm" />
            </div>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">এলাকা</label>
            <select value={location} onChange={(e) => setLocation(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
              <option value="">সকল এলাকা</option>
              {BANGLADESH_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">সর্বনিম্ন দাম (৳)</label>
            <input type="number" min={0} value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="০" className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-sm tabular-nums" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">সর্বোচ্চ দাম (৳)</label>
            <input type="number" min={0} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="যেকোনো" className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-sm tabular-nums" />
          </div>
          <div className="md:col-span-1 flex md:justify-end">
            <button onClick={resetFilters} className="w-full md:w-auto inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-[#0f7640] hover:bg-[#edf8f1] cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" />
              রিসেট
            </button>
          </div>
        </div>

        <div className={`${filtersOpen ? 'flex' : 'hidden md:flex'} flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-100`}>
          <span className="text-xs font-medium text-slate-500">{info.attrLabel}:</span>
          {info.attrOptions.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setAttribute((prev) => (prev === opt ? '' : opt))}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                attribute === opt ? 'bg-[#0f7640] text-white border-[#0f7640]' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {!filtersOpen && (
          <button
            onClick={() => setFiltersOpen(true)}
            className="md:hidden w-full flex items-center justify-center gap-2 text-xs font-medium text-slate-700 py-1"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            ফিল্টার অপশন দেখুন
          </button>
        )}
      </div>

      <div>
        <p className="text-xs text-slate-500 mb-4 tabular-nums">মোট {filtered.length} টি বিজ্ঞাপন পাওয়া গেছে</p>
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-4 space-y-3"><div className="h-4 bg-slate-200 rounded w-2/3" /><div className="h-10 bg-slate-100 rounded" /></div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
            <p className="text-base font-semibold text-slate-900">কোনো বিজ্ঞাপন পাওয়া যায়নি</p>
            <p className="text-sm text-slate-500 mt-1 mb-5">ফিল্টার পরিবর্তন করুন অথবা নতুন বিজ্ঞাপন দিন।</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button onClick={resetFilters} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer">ফিল্টার মুছুন</button>
              <button onClick={() => navigate('/seller')} className="px-4 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-medium cursor-pointer">বিজ্ঞাপন দিন</button>
            </div>
          </div>
        ) : (
          <div className="space-y-14">
            {/* First: All Products Grid (10 initially with View All toggle on top & bottom) */}
            <section id="sec-all-items" className="scroll-mt-28">
              {(() => {
                const catTitle =
                  category === 'cars' ? 'Cars' : category === 'bikes' ? 'Bikes' : 'Properties';
                const hasMore = filtered.length > 10;
                const displayed = showAllItems || !hasMore ? filtered : filtered.slice(0, 10);
                return (
                  <>
                    <div className="flex items-start sm:items-end justify-between gap-2 mb-5">
                      <div className="min-w-0">
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                          {selectedSubCat === 'All' ? `All ${catTitle}` : selectedSubCat}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
                          Showing {displayed.length} of {filtered.length} verified listings
                        </p>
                      </div>
                      {selectedSubCat !== 'All' ? (
                        <button
                          onClick={() => {
                            setSelectedSubCat('All');
                            setShowAllItems(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          View All {catTitle}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleAll(hasMore, false)}
                          className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {hasMore && showAllItems ? 'Show Less' : `View All ${catTitle}`}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                      {displayed.map((item) => <ListingCard key={item.id} listing={item} />)}
                    </div>
                    <div className="mt-7 flex justify-center">
                      <button
                        onClick={() => handleToggleAll(hasMore, true)}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                      >
                        {hasMore && showAllItems ? 'Show Less' : `View All ${catTitle} (${filtered.length})`}
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                );
              })()}
            </section>

            {/* Below: Structured Category Sections (when viewing All) */}
            {selectedSubCat === 'All' &&
              (() => {
                const hay = (item: ListingItem) =>
                  `${item.subCategory || ''} ${item.title} ${item.brand || ''} ${item.model || ''} ${item.specs?.propertyType || ''} ${item.specs?.fuelType || ''} ${item.description}`.toLowerCase();

                // Strict, mutually-exclusive classification: each listing appears in AT MOST ONE section
                const classifyCar = (i: ListingItem): string | null => {
                  const sub = (i.subCategory || '').toLowerCase();
                  const meta = `${i.subCategory || ''} ${i.title} ${i.brand || ''} ${i.model || ''} ${i.specs?.fuelType || ''}`.toLowerCase();
                  if (/\b(electric|ev|hybrid|plug-in)\b/.test(sub)) return 'electric-cars';
                  if (/\b(cng|pickup|truck|lorry|cargo|van)\b/.test(sub)) return 'cng-pickup-truck';
                  if (/\b(sedan|convertible|coupe)\b/.test(sub)) return 'sedan-convertible';
                  if (/\b(suv|jeep|4x4|crossover|hatchback|mpv)\b/.test(sub)) return 'suv-jeep-hatchback-mpv';

                  if (/\b(electric|ev|hybrid|tesla|byd|plug-in)\b/.test(meta)) return 'electric-cars';
                  if (/\b(cng|pickup|truck|hilux|l200|lorry|cargo|covered\s+van)\b/.test(meta)) return 'cng-pickup-truck';
                  if (/\b(sedan|convertible|coupe|premio|allion|camry|corolla|c200|320i|civic|accord)\b/.test(meta)) return 'sedan-convertible';
                  if (/\b(suv|jeep|4x4|crossover|hatchback|mpv|noah|voxy|hiace|prado|harrier|4runner|swift|vitara|x-trail|cr-v|rav4)\b/.test(meta)) return 'suv-jeep-hatchback-mpv';
                  return null;
                };

                const classifyBike = (i: ListingItem): string | null => {
                  const sub = (i.subCategory || '').toLowerCase();
                  const meta = `${i.subCategory || ''} ${i.title} ${i.brand || ''} ${i.model || ''} ${i.specs?.fuelType || ''}`.toLowerCase();
                  if (/\b(electric|ev)\b/.test(sub) || /\b(electric|ev)\b/.test(meta)) return 'electric-bikes-scooty';
                  if (/\b(scooty|scooter|dio|vespa|ntorq|ray)\b/.test(sub) || /\b(scooty|scooter|dio|vespa|ntorq|ray)\b/.test(meta)) return 'scooty';
                  return null;
                };

                const classifyProperty = (i: ListingItem): string | null => {
                  const sub = (i.subCategory || '').toLowerCase();
                  const meta = `${i.subCategory || ''} ${i.title} ${i.specs?.propertyType || ''}`.toLowerCase();
                  if (/joint venture|\bjv\b|developer|landowner|ডেভেলপার|যৌথ উদ্যোগ/.test(meta)) return null; // Shown in dedicated JV section
                  if (/\b(land|plot|share)\b/.test(sub) || /\b(land|plot|share\s+land)\b/.test(meta)) return 'land-share';
                  if (/\b(commercial|shop|office|showroom|market|warehouse)\b/.test(sub) || /\b(commercial|shop|office|showroom|market|warehouse)\b/.test(meta)) return 'commercial-shop';
                  if (/\b(apartment|flat|duplex|residence|villa|penthouse)\b/.test(sub) || /\b(apartment|flat|duplex|residence|villa|penthouse)\b/.test(meta)) return 'apartment';
                  return null;
                };

                const bucket: Record<string, ListingItem[]> = {
                  'electric-cars': [],
                  'sedan-convertible': [],
                  'suv-jeep-hatchback-mpv': [],
                  'cng-pickup-truck': [],
                  'electric-bikes-scooty': [],
                  'scooty': [],
                  'apartment': [],
                  'land-share': [],
                  'commercial-shop': [],
                };
                for (const item of filtered) {
                  const key =
                    category === 'cars'
                      ? classifyCar(item)
                      : category === 'bikes'
                        ? classifyBike(item)
                        : classifyProperty(item);
                  if (key && bucket[key]) bucket[key].push(item);
                }

                const sections =
                  category === 'cars'
                    ? [
                        {
                          key: 'electric-cars',
                          title: 'Electric Cars',
                          subtitle: 'Eco-friendly electric & hybrid cars in Bangladesh',
                          items: bucket['electric-cars'],
                        },
                        {
                          key: 'sedan-convertible',
                          title: 'Sedan & Convertible',
                          subtitle: 'Comfortable city sedans, convertibles & executive rides',
                          items: bucket['sedan-convertible'],
                        },
                        {
                          key: 'suv-jeep-hatchback-mpv',
                          title: 'SUV, Jeep, Hatchback & MPV',
                          subtitle: 'Family SUVs, 4x4 Jeeps, compact hatchbacks & MPVs',
                          items: bucket['suv-jeep-hatchback-mpv'],
                        },
                        {
                          key: 'cng-pickup-truck',
                          title: 'CNG, Pickup & Truck',
                          subtitle: 'Utility pickups, commercial trucks & CNG vehicles',
                          items: bucket['cng-pickup-truck'],
                        },
                      ]
                    : category === 'bikes'
                      ? [
                          {
                            key: 'electric-bikes-scooty',
                            title: 'Electric Bikes & Scooty',
                            subtitle: 'Low-cost electric bikes & modern urban scooties',
                            items: bucket['electric-bikes-scooty'],
                          },
                          {
                            key: 'scooty',
                            title: 'Scooty',
                            subtitle: 'Easy-ride gearless scooties for daily commuting',
                            items: bucket['scooty'],
                          },
                        ]
                      : [
                          {
                            key: 'apartment',
                            title: 'Apartment',
                            subtitle: 'Ready & ongoing flats, duplexes and family residences',
                            items: bucket['apartment'],
                          },
                          {
                            key: 'land-share',
                            title: 'Land & Share Land',
                            subtitle: 'Residential plots, freehold land & land share projects',
                            items: bucket['land-share'],
                          },
                          {
                            key: 'commercial-shop',
                            title: 'Commercial Space & Shop',
                            subtitle: 'Offices, showrooms, shops & commercial floors',
                            items: bucket['commercial-shop'],
                          },
                        ];

                const jvListings =
                  category === 'properties'
                    ? filtered.filter((i) => /joint venture|\bjv\b|developer|landowner|ডেভেলপার|যৌথ উদ্যোগ/.test(hay(i)))
                    : [];

                return (
                  <>
                    {sections.map((sec) => {
                      const isExpanded = activeSectionKey === sec.key;
                      const hasMoreSec = sec.items.length > 8;
                      const visibleItems = isExpanded ? sec.items : sec.items.slice(0, 8);
                      return (
                        <section key={sec.key} id={`sec-${sec.key}`} className="pt-8 border-t border-slate-200/80 scroll-mt-28">
                          <div className="flex items-start sm:items-end justify-between gap-2 mb-5">
                            <div className="min-w-0">
                              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{sec.title}</h2>
                              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                {sec.subtitle}
                              </p>
                            </div>
                            {sec.items.length > 0 && (
                              <button
                                onClick={() => handleToggleSection(sec.key, hasMoreSec, false)}
                                className="shrink-0 inline-flex items-center gap-1 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                              >
                                {hasMoreSec && isExpanded ? 'Show Less' : `View All (${sec.items.length})`}
                                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                              </button>
                            )}
                          </div>
                          {sec.items.length === 0 ? (
                            <div className="relative overflow-hidden rounded-2xl border border-[#cce7d7] bg-gradient-to-br from-[#f2faf5] via-white to-[#fff9f1] p-5 sm:p-7 shadow-xs">
                              <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#0f7640]/8 blur-2xl" aria-hidden="true" />
                              <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0f7640] to-[#1a9a56] text-white flex items-center justify-center shadow-sm shrink-0">
                                    <Plus className="w-6 h-6" />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e8f5ee] text-[#0f7640] text-[10px] font-bold uppercase tracking-wide mb-1">
                                      New Category Open
                                    </span>
                                    <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                                      No listings in {sec.title} yet
                                    </h3>
                                    <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
                                      Be the first seller to post in <strong className="text-slate-700">{sec.title}</strong> and reach verified buyers across Bangladesh.
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => navigate('/seller?new=1')}
                                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0f7640] to-[#138a4b] hover:from-[#0c5e33] hover:to-[#0f7640] text-white text-xs sm:text-sm font-bold shadow-sm hover:shadow transition-all cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  <Plus className="w-4 h-4 shrink-0" />
                                  Add Your Item
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                                {visibleItems.map((item) => (
                                  <ListingCard key={`${sec.key}-${item.id}`} listing={item} />
                                ))}
                              </div>
                              <div className="mt-6 flex justify-center">
                                <button
                                  onClick={() => handleToggleSection(sec.key, hasMoreSec, true)}
                                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                                >
                                  {hasMoreSec && isExpanded ? 'Show Less' : `View All ${sec.title} (${sec.items.length})`}
                                  <ArrowRight className="w-4 h-4" />
                                </button>
                              </div>
                            </>
                          )}
                        </section>
                      );
                    })}

                    {/* Special Property Section #5: Only for Developer Land Here (Joint Venture) */}
                    {category === 'properties' && (
                      <section className="pt-10 border-t border-slate-200/80 space-y-6">
                        {/* Sleek Full-Width Header Banner */}
                        <div className="rounded-2xl bg-gradient-to-br from-[#0c2317] via-[#0f3823] to-[#0f7640] px-5 py-6 sm:px-8 sm:py-8 text-white shadow-md">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                            <div className="max-w-2xl">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/15 text-amber-300 text-xs font-bold mb-3">
                                <Handshake className="w-3.5 h-3.5 shrink-0" />
                                শুধুমাত্র ডেভেলপার জমির জন্য · Only for Developer Land
                              </span>
                              <h2 className="text-2xl sm:text-3xl font-bold leading-snug">
                                Landowner & Developer Connect
                              </h2>
                              <p className="text-xs sm:text-sm text-emerald-100 mt-1.5 leading-relaxed">
                                জমির মালিক এবং ডেভেলপার কোম্পানির সরাসরি সংযোগ। আপনার জমিতে বিল্ডিং নির্মাণের জন্য নির্ভরযোগ্য ডেভেলপার খুঁজুন বা সরাসরি জমির মালিকের সাথে যোগাযোগ করুন।
                              </p>
                              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-emerald-100/95">
                                <span className="inline-flex items-center gap-1">
                                  <Building2 className="w-3.5 h-3.5 text-amber-300" />
                                  Direct Owner Contact
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Maximize2 className="w-3.5 h-3.5 text-amber-300" />
                                  Land Size & Ratio Details
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Handshake className="w-3.5 h-3.5 text-amber-300" />
                                  Joint Venture Proposals
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() => navigate('/seller?new=1&cat=properties&sub=Joint+Venture')}
                              className="self-start md:self-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#e58524] hover:bg-[#cf7215] text-white text-sm font-bold shadow-md cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                            >
                              <Plus className="w-4 h-4 shrink-0" />
                              Post Land for Developer
                            </button>
                          </div>
                        </div>

                        {/* Dedicated Balanced Responsive Grid Below Banner */}
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-4">
                            <div>
                              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                                Available Developer Land Proposals ({jvListings.length})
                              </h3>
                              <p className="text-xs text-slate-500">
                                যেকোনো কার্ডে ক্লিক করে জমির ছবি ও বিস্তারিত তথ্য দেখুন
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                            {jvListings.map((jv) => {
                              const jvWa =
                                buildWhatsappUrl(
                                  jv.sellerWhatsapp,
                                  `হ্যালো, আমি CarNhomes-এর Landowner & Developer Connect সেকশনে "${jv.title}" (${jv.location}) সম্পর্কে ডেভেলপার পার্টনারশিপের জন্য যোগাযোগ করছি।`
                                ) || 'https://wa.me/';
                              const jvTel = buildTelUrl(jv.sellerPhone);
                              return (
                                <article
                                  key={jv.id}
                                  onClick={() => navigate(`/listing/${jv.id}`)}
                                  className="group bg-white text-slate-900 rounded-2xl overflow-hidden flex flex-col border border-slate-200 hover:border-[#0f7640]/50 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer min-w-0"
                                >
                                  <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                                    <SafeImage
                                      src={jv.images[0]}
                                      alt={jv.title}
                                      category="properties"
                                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                                    />
                                    <div className="absolute inset-x-0 top-0 p-1.5 sm:p-2.5 flex items-center justify-between gap-1">
                                      <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-[#0f7640] text-white text-[9px] sm:text-[11px] font-bold shadow-sm whitespace-nowrap">
                                        <Building2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                                        <span className="hidden sm:inline">Developer Needed</span>
                                        <span className="sm:hidden">JV Land</span>
                                      </span>
                                      <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-black/70 text-white text-[9px] sm:text-[10px] font-medium tabular-nums whitespace-nowrap">
                                        {Math.max(1, jv.images.length)} Photos
                                      </span>
                                    </div>
                                  </div>

                                  <div className="p-2.5 sm:p-5 flex flex-col flex-1 min-w-0">
                                    <h3 className="text-[13px] sm:text-base font-bold text-slate-900 group-hover:text-[#0f7640] transition-colors leading-snug line-clamp-2">
                                      {jv.title}
                                    </h3>
                                    <p className="mt-1 flex items-center gap-1 text-[10.5px] sm:text-xs text-slate-500 truncate">
                                      <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0f7640] shrink-0" />
                                      <span className="truncate">{jv.location}</span>
                                    </p>
                                    <p className="hidden sm:line-clamp-2 mt-2 text-xs text-slate-600 leading-relaxed">
                                      {jv.description}
                                    </p>
                                    <div className="mt-2.5 sm:mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2 text-[10.5px] sm:text-xs">
                                      <div className="rounded-lg bg-slate-50 border border-slate-100 p-1.5 sm:p-2.5 min-w-0">
                                        <span className="flex items-center gap-1 text-[9.5px] sm:text-[10px] text-slate-500">
                                          <Maximize2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0f7640] shrink-0" />
                                          Land Size
                                        </span>
                                        <p className="font-bold text-slate-900 mt-0.5 truncate">
                                          {jv.specs.areaSqft || 'See details'}
                                        </p>
                                      </div>
                                      <div className="rounded-lg bg-slate-50 border border-slate-100 p-1.5 sm:p-2.5 min-w-0">
                                        <span className="flex items-center gap-1 text-[9.5px] sm:text-[10px] text-slate-500">
                                          <Handshake className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#e58524] shrink-0" />
                                          Expectation
                                        </span>
                                        <p className="font-bold text-slate-900 mt-0.5 truncate">
                                          {jv.specs.condition || 'Negotiable'}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="mt-auto pt-2.5 sm:pt-4 flex items-center gap-1 sm:gap-2 min-w-0">
                                      <a
                                        href={jvWa}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 sm:gap-1.5 py-2 sm:py-2.5 px-2 sm:px-3 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[10.5px] sm:text-xs font-bold transition-colors whitespace-nowrap overflow-hidden"
                                      >
                                        <MessageCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                                        <span className="hidden sm:inline">Contact Owner</span>
                                        <span className="sm:hidden truncate">Contact</span>
                                      </a>
                                      {jvTel && (
                                        <a
                                          href={jvTel}
                                          onClick={(e) => e.stopPropagation()}
                                          className="inline-flex items-center justify-center gap-1 py-2 sm:py-2.5 px-2 sm:px-3 rounded-lg border border-[#e58524] text-[#e58524] hover:bg-amber-50 text-[10.5px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                                        >
                                          <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                                          <span className="hidden sm:inline">Call</span>
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                </article>
                              );
                            })}

                            {/* Balanced Invite Card for Landowners */}
                            <div className="rounded-2xl border-2 border-dashed border-[#0f7640]/30 bg-[#edf8f1]/55 p-3.5 sm:p-6 flex flex-col items-center justify-center text-center min-h-[210px] sm:min-h-[280px]">
                              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#0f7640] text-white flex items-center justify-center shadow-sm mb-2.5 sm:mb-3.5">
                                <Handshake className="w-5 h-5 sm:w-6 sm:h-6" />
                              </div>
                              <h4 className="text-[13px] sm:text-base font-bold text-slate-900 leading-snug">
                                আপনার জমির জন্য ডেভেলপার চান?
                              </h4>
                              <p className="hidden sm:block text-xs text-slate-600 mt-1.5 max-w-xs leading-relaxed">
                                জমির ছবি, পরিমাণ, ঠিকানা ও প্রত্যাশিত শেয়ার রেশিওসহ বিজ্ঞাপন দিন। শুধুমাত্র আগ্রহী ডেভেলপাররা সরাসরি যোগাযোগ করবে।
                              </p>
                              <button
                                onClick={() => navigate('/seller?new=1&cat=properties&sub=Joint+Venture')}
                                className="mt-3 sm:mt-4 inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[11px] sm:text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                                Post Land
                              </button>
                            </div>
                          </div>
                        </div>
                      </section>
                    )}
                  </>
                );
              })()}
          </div>
        )}
      </div>
    </div>
  );
};
