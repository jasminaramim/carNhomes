import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Building2, Handshake, MapPin, Maximize2, MessageCircle, Phone, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { ListingCategory, ListingItem, CategoryItem } from '../types/marketplace';
import { fetchApprovedListings, fetchCategories } from '../lib/firestoreApi';
import { BANGLADESH_LOCATIONS, parseFirestoreError } from '../lib/validation';
import { ListingCard } from '../components/ListingCard';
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
      const ta = a.createdAt?.toMillis?.() ?? 0;
      const tb = b.createdAt?.toMillis?.() ?? 0;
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
            {/* First: All Products Grid */}
            <section>
              <div className="flex items-start sm:items-end justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    {selectedSubCat === 'All' ? `All ${category === 'cars' ? 'Cars' : category === 'bikes' ? 'Bikes' : 'Properties'}` : selectedSubCat}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
                    Showing {filtered.length} verified listings
                  </p>
                </div>
                {selectedSubCat !== 'All' && (
                  <button
                    onClick={() => setSelectedSubCat('All')}
                    className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                  >
                    View All
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                {filtered.map((item) => <ListingCard key={item.id} listing={item} />)}
              </div>
            </section>

            {/* Below: Structured Category Sections (when viewing All) */}
            {selectedSubCat === 'All' &&
              (() => {
                const hay = (item: ListingItem) =>
                  `${item.subCategory || ''} ${item.title} ${item.brand || ''} ${item.model || ''} ${item.specs?.propertyType || ''} ${item.specs?.fuelType || ''} ${item.description}`.toLowerCase();

                const sections =
                  category === 'cars'
                    ? [
                        {
                          key: 'electric-cars',
                          title: 'Electric Cars',
                          subtitle: 'Eco-friendly electric & hybrid cars in Bangladesh',
                          items: filtered.filter((i) => /\belectric\b|\bev\b|hybrid|tesla|byd|plug-in/.test(hay(i))),
                        },
                        {
                          key: 'sedan-convertible',
                          title: 'Sedan & Convertible',
                          subtitle: 'Comfortable city sedans, convertibles & executive rides',
                          items: filtered.filter((i) => /sedan|convertible|coupe|luxury|executive|premio|allion|camry|corolla|c200|320i|civic|accord/.test(hay(i))),
                        },
                        {
                          key: 'suv-jeep-hatchback-mpv',
                          title: 'SUV, Jeep, Hatchback & MPV',
                          subtitle: 'Family SUVs, 4x4 Jeeps, compact hatchbacks & MPVs',
                          items: filtered.filter((i) => /suv|jeep|4x4|crossover|hatchback|mpv|noah|voxy|hiace|prado|harrier|4runner|swift|vitara|x-trail|cr-v|rav4/.test(hay(i))),
                        },
                        {
                          key: 'cng-pickup-truck',
                          title: 'CNG, Pickup & Truck',
                          subtitle: 'Utility pickups, commercial trucks & CNG vehicles',
                          items: filtered.filter((i) => /\bcng\b|pickup|truck|utility|hilux|l200|lorry|cargo|covered van/.test(hay(i))),
                        },
                      ]
                    : category === 'bikes'
                      ? [
                          {
                            key: 'electric-bikes-scooty',
                            title: 'Electric Bikes & Scooty',
                            subtitle: 'Low-cost electric bikes & modern urban scooties',
                            items: filtered.filter((i) => /electric|\bev\b|scooty|scooter|charge|battery/.test(hay(i))),
                          },
                          {
                            key: 'scooty',
                            title: 'Scooty',
                            subtitle: 'Easy-ride gearless scooties for daily commuting',
                            items: filtered.filter((i) => /scooty|scooter|dio|vespa|ntorq|ray/.test(hay(i))),
                          },
                        ]
                      : [
                          {
                            key: 'apartment',
                            title: 'Apartment',
                            subtitle: 'Ready & ongoing flats, duplexes and family residences',
                            items: filtered.filter((i) => /apartment|flat|duplex|residence|villa|penthouse/.test(hay(i))),
                          },
                          {
                            key: 'land-share',
                            title: 'Land & Share Land',
                            subtitle: 'Residential plots, freehold land & land share projects',
                            items: filtered.filter((i) => /land|plot|share/.test(hay(i))),
                          },
                          {
                            key: 'commercial-shop',
                            title: 'Commercial Space & Shop',
                            subtitle: 'Offices, showrooms, shops & commercial floors',
                            items: filtered.filter((i) => /commercial|shop|office|showroom|floor|market|warehouse/.test(hay(i))),
                          },
                        ];

                const jvListings =
                  category === 'properties'
                    ? filtered.filter((i) => /joint venture|\bjv\b|developer|landowner|ডেভেলপার|যৌথ উদ্যোগ/.test(hay(i)))
                    : [];

                return (
                  <>
                    {sections.map((sec) => (
                      <section key={sec.key} className="pt-8 border-t border-slate-200/80">
                        <div className="flex items-start sm:items-end justify-between gap-2 mb-5">
                          <div className="min-w-0">
                            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{sec.title}</h2>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{sec.subtitle}</p>
                          </div>
                          <span className="shrink-0 inline-flex items-center px-3 py-1.5 rounded-lg bg-[#e8f5ee] text-[#0f7640] text-xs font-semibold border border-[#cce7d7] tabular-nums whitespace-nowrap">
                            {sec.items.length} Listings
                          </span>
                        </div>
                        {sec.items.length === 0 ? (
                          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 text-center flex flex-col sm:flex-row items-center justify-between gap-3">
                            <p className="text-sm text-slate-500">
                              No listings in <strong>{sec.title}</strong> yet. Be the first to post!
                            </p>
                            <button
                              onClick={() => navigate('/seller')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add Your Item
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                            {sec.items.slice(0, 6).map((item) => (
                              <ListingCard key={`${sec.key}-${item.id}`} listing={item} />
                            ))}
                          </div>
                        )}
                      </section>
                    ))}

                    {/* Special Property Section #5: Landowner & Developer Connect (Joint Venture) */}
                    {category === 'properties' && (
                      <section className="pt-10 border-t border-slate-200/80">
                        <div className="rounded-2xl bg-gradient-to-br from-[#0c2317] via-[#0f3823] to-[#0f7640] p-6 sm:p-8 text-white shadow-md">
                          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                            <div>
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-amber-300 text-xs font-bold mb-3">
                                <Handshake className="w-3.5 h-3.5" />
                                Special Partnership Zone · JV
                              </span>
                              <h2 className="text-2xl sm:text-3xl font-bold leading-snug">
                                Landowner & Developer Connect
                              </h2>
                              <p className="text-sm text-emerald-100 mt-1.5 max-w-2xl">
                                জমির মালিক এবং ডেভেলপার কোম্পানির সরাসরি সংযোগ। আপনার জমিতে বিল্ডিং নির্মাণের জন্য নির্ভরযোগ্য ডেভেলপার খুঁজুন বা সরাসরি মালিকের সাথে যোগাযোগ করুন।
                              </p>
                            </div>
                            <button
                              onClick={() => navigate('/seller')}
                              className="self-start md:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#e58524] hover:bg-[#cf7215] text-white text-sm font-bold shadow cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-4 h-4" />
                              Post Land for Developer
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {(jvListings.length > 0
                              ? jvListings.map((jv) => ({
                                  id: jv.id,
                                  title: jv.title,
                                  location: jv.location,
                                  landSize: jv.specs.areaSqft || 'See details',
                                  ratio: jv.specs.condition || 'Negotiable Ratio',
                                  owner: jv.sellerName,
                                  whatsapp: jv.sellerWhatsapp,
                                  phone: jv.sellerPhone,
                                  desc: jv.description,
                                  isReal: true,
                                }))
                              : [
                                  {
                                    id: 'jv-sample-1',
                                    title: 'Looking for Developer — 5 Katha Prime Plot',
                                    location: 'Bashundhara R/A, Dhaka',
                                    landSize: '5 Katha (3,600 sqft)',
                                    ratio: '50% : 50% (Negotiable)',
                                    owner: 'Verified Landowner',
                                    whatsapp: '01915996145',
                                    phone: '01915996145',
                                    desc: 'East-facing corner plot with 30ft wide front road. Ready mutation & updated papers for G+8 building.',
                                    isReal: false,
                                  },
                                  {
                                    id: 'jv-sample-2',
                                    title: 'Joint Venture Land — 7.5 Katha Residential',
                                    location: 'Uttara Sector-11, Dhaka',
                                    landSize: '7.5 Katha (5,400 sqft)',
                                    ratio: '45% : 55% + Signing Money',
                                    owner: 'Verified Landowner',
                                    whatsapp: '01915996145',
                                    phone: '01915996145',
                                    desc: 'Single-owner clear title land near main road. Seeking reputed REHAB-member developer company.',
                                    isReal: false,
                                  },
                                ]
                            ).map((jv) => {
                              const jvWa =
                                buildWhatsappUrl(
                                  jv.whatsapp,
                                  `হ্যালো, আমি CarNhomes-এর Landowner & Developer Connect সেকশনে "${jv.title}" (${jv.location}) সম্পর্কে ডেভেলপার পার্টনারশিপের জন্য যোগাযোগ করছি।`
                                ) || 'https://wa.me/8801915996145';
                              const jvTel = buildTelUrl(jv.phone) || 'tel:01915996145';
                              return (
                                <div
                                  key={jv.id}
                                  className="bg-white text-slate-900 rounded-2xl p-5 flex flex-col justify-between shadow-sm border border-white/20"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e8f5ee] text-[#0f7640] text-[11px] font-bold">
                                        <Building2 className="w-3 h-3" />
                                        Developer Needed
                                      </span>
                                      {!jv.isReal && (
                                        <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                                          Sample Proposal
                                        </span>
                                      )}
                                    </div>
                                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                                      {jv.title}
                                    </h3>
                                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                                      <MapPin className="w-3.5 h-3.5 text-[#0f7640] shrink-0" />
                                      {jv.location}
                                    </p>
                                    <p className="mt-2.5 text-xs text-slate-600 leading-relaxed line-clamp-3">
                                      {jv.desc}
                                    </p>
                                    <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
                                      <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
                                        <span className="flex items-center gap-1 text-[10px] text-slate-500">
                                          <Maximize2 className="w-3 h-3 text-[#0f7640]" />
                                          Land Size
                                        </span>
                                        <p className="font-bold text-slate-900 mt-0.5 truncate">{jv.landSize}</p>
                                      </div>
                                      <div className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
                                        <span className="flex items-center gap-1 text-[10px] text-slate-500">
                                          <Handshake className="w-3 h-3 text-[#e58524]" />
                                          Expectation
                                        </span>
                                        <p className="font-bold text-slate-900 mt-0.5 truncate">{jv.ratio}</p>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                                    <a
                                      href={jvWa}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-xs font-bold transition-colors whitespace-nowrap"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                      Contact Owner
                                    </a>
                                    <a
                                      href={jvTel}
                                      className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg border border-[#e58524] text-[#e58524] hover:bg-amber-50 text-xs font-bold transition-colors whitespace-nowrap"
                                    >
                                      <Phone className="w-3.5 h-3.5 shrink-0" />
                                      Call
                                    </a>
                                  </div>
                                </div>
                              );
                            })}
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
