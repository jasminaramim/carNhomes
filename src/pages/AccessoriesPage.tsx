import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Search, ShoppingBag } from 'lucide-react';
import { fetchAccessories } from '../lib/firestoreApi';
import { AccessoryItem } from '../types/marketplace';
import { AccessoryCard } from '../components/AccessoryCard';
import { useApp } from '../contexts/AppContext';
import { parseFirestoreError } from '../lib/validation';

export const AccessoriesPage: React.FC<{ initialQuery?: string }> = ({ initialQuery = '' }) => {
  const { notify, cartCount, setCartOpen, navigate } = useApp();
  const [products, setProducts] = useState<AccessoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('সব');
  const [activeSectionKey, setActiveSectionKey] = useState<string | null>(null);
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
      if (fromBottom) scrollToSection('sec-all-accessories');
    } else {
      const hadOtherOpen = activeSectionKey !== null;
      setActiveSectionKey(null);
      setShowAllItems(true);
      if (hadOtherOpen) scrollToSection('sec-all-accessories');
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
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'featured' | 'price_asc' | 'price_desc'>('newest');

  useEffect(() => {
    setKeyword(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchAccessories(false);
        if (active) setProducts(data);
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
  }, [notify]);

  const categories = useMemo(() => {
    const set = new Set<string>(['সব']);
    products.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [products]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const max = maxPrice ? Number(maxPrice) : Infinity;

    return products
      .filter((p) => {
        if (selectedCategory !== 'সব' && p.category !== selectedCategory) return false;
        if (p.price > max) return false;
        if (q) {
          const hay = [p.title, p.category, p.brand, p.sku, p.description]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'featured') {
          const fDiff = Number(b.featured) - Number(a.featured);
          if (fDiff !== 0) return fDiff;
        }
        const getTs = (v: unknown) => {
          if (!v) return 0;
          if (typeof v === 'string' || typeof v === 'number') return new Date(v).getTime() || 0;
          const m = v as { toMillis?: () => number; seconds?: number };
          return typeof m.toMillis === 'function' ? m.toMillis() : typeof m.seconds === 'number' ? m.seconds * 1000 : 0;
        };
        return getTs(b.createdAt) - getTs(a.createdAt);
      });
  }, [products, keyword, selectedCategory, maxPrice, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#e58524]">কারএনহোমস ই-কমার্স স্টোর</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-1">এক্সেসরিজ স্টোর</h1>
          <p className="text-sm text-slate-500 mt-1">
            হেলমেট, কার কেয়ার কিট ও রাইডিং সামগ্রী — সারা বাংলাদেশে দ্রুত ডেলিভারি এবং ক্যাশ অন ডেলিভারি সুবিধা।
          </p>
        </div>
        <button
          onClick={() => setCartOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0c2317] text-white text-sm font-medium hover:bg-[#0f7640] transition-colors self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <ShoppingBag className="w-4 h-4" />
          কার্ট ({cartCount})
        </button>
      </div>

      {/* Category tabs & search bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-7 space-y-4">
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#0f7640] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="হেলমেট, কার কেয়ার বা যেকোনো এক্সেসরিজ খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="সর্বোচ্চ দাম (৳)"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="পণ্য সাজান"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            >
              <option value="newest">সাজান: নতুন আগে</option>
              <option value="featured">সাজান: জনপ্রিয়</option>
              <option value="price_asc">দাম: কম থেকে বেশি</option>
              <option value="price_desc">দাম: বেশি থেকে কম</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-9 bg-slate-100 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <p className="text-base font-semibold text-slate-900">আপনার ফিল্টারের সাথে কোনো পণ্য মেলেনি</p>
          <p className="text-sm text-slate-500 mt-1">
            সার্চ মুছে আবার চেষ্টা করুন অথবা অ্যাডমিন নতুন পণ্য যুক্ত করা পর্যন্ত অপেক্ষা করুন।
          </p>
        </div>
      ) : (
        <div className="space-y-14">
          {/* First: All Accessories Grid (10 initially with View All / Show Less on top & bottom) */}
          <section id="sec-all-accessories" className="scroll-mt-28">
            {(() => {
              const hasMore = filtered.length > 10;
              const displayed = showAllItems || !hasMore ? filtered : filtered.slice(0, 10);
              return (
                <>
                  <div className="flex items-start sm:items-end justify-between gap-2 mb-5">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                        {selectedCategory === 'সব' ? 'All Accessories' : selectedCategory}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
                        Showing {displayed.length} of {filtered.length} products
                      </p>
                    </div>
                    {selectedCategory !== 'সব' ? (
                      <button
                        onClick={() => {
                          setSelectedCategory('সব');
                          setShowAllItems(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                      >
                        View All Accessories
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleToggleAll(hasMore, false)}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                      >
                        {hasMore && showAllItems ? 'Show Less' : 'View All Accessories'}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                    {displayed.map((product) => (
                      <AccessoryCard key={product.id} product={product} />
                    ))}
                  </div>
                  <div className="mt-7 flex justify-center">
                    <button
                      onClick={() => handleToggleAll(hasMore, true)}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#e8f5ee] hover:bg-[#d5ecdf] text-[#0f7640] text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                    >
                      {hasMore && showAllItems ? 'Show Less' : `View All Accessories (${filtered.length})`}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </>
              );
            })()}
          </section>

          {/* Below: Structured Accessory Sections (when viewing All) */}
          {selectedCategory === 'সব' &&
            (() => {
              // Strict, mutually-exclusive classification: each product appears in EXACTLY ONE section
              const classifyAccessory = (p: AccessoryItem): 'car-accessories' | 'bike-accessories' | 'property-accessories' | null => {
                const cat = (p.category || '').toLowerCase();
                const title = (p.title || '').toLowerCase();

                // 1. Trust explicit category FIRST
                if (/\bbike\b|\bhelmet|\briding\b|\bglove|\bjacket|\brider\b|\bmotorcycle\b|\bscooty\b/.test(cat)) {
                  return 'bike-accessories';
                }
                if (/\bproperty\b|\bcctv\b|\bintercom\b|\bsolar\b|\bhome security\b|\bsmart home\b|\bsmart lock\b/.test(cat)) {
                  return 'property-accessories';
                }
                if (/\bcar\b|\bdetailing\b|\binterior\b|\bdash\s*cam\b|\btyre\b|\btire\b|\bautomotive\b/.test(cat)) {
                  return 'car-accessories';
                }

                // 2. Fallback: strict word-boundary match on TITLE only (never loose description substring)
                if (/\b(bike|helmet|helmets|riding|rider|glove|gloves|jacket|motorcycle|scooty|visor)\b/.test(title)) {
                  return 'bike-accessories';
                }
                if (/\b(property|cctv|intercom|solar|doorbell|home\s+security|smart\s+lock|smart\s+door)\b/.test(title)) {
                  return 'property-accessories';
                }
                if (/\b(car|dash\s*cam|vacuum|perfume|detailing|snow\s*foam|microfiber|tyre|tire|inflator|floor\s*mat|seat\s*cover|polish|wash|wiper)\b/.test(title)) {
                  return 'car-accessories';
                }

                return null;
              };

              const bucketed = {
                'car-accessories': [] as AccessoryItem[],
                'bike-accessories': [] as AccessoryItem[],
                'property-accessories': [] as AccessoryItem[],
              };
              for (const p of filtered) {
                const b = classifyAccessory(p);
                if (b) bucketed[b].push(p);
              }

              const accSections = [
                {
                  key: 'car-accessories',
                  title: 'Car Accessories',
                  subtitle: 'Dash cams, car care kits, detailing, mats & interior essentials',
                  items: bucketed['car-accessories'],
                },
                {
                  key: 'bike-accessories',
                  title: 'Bike Accessories',
                  subtitle: 'Helmets, riding gloves, jackets, locks & bike care gear',
                  items: bucketed['bike-accessories'],
                },
                {
                  key: 'property-accessories',
                  title: 'Property Accessories',
                  subtitle: 'Smart locks, CCTV cameras, home security, solar & utility items',
                  items: bucketed['property-accessories'],
                },
              ];

              return accSections.map((sec) => {
                const isExpanded = activeSectionKey === sec.key;
                const hasMoreSec = sec.items.length > 8;
                const visibleItems = isExpanded ? sec.items : sec.items.slice(0, 8);
                return (
                  <section key={sec.key} id={`sec-${sec.key}`} className="pt-8 border-t border-slate-200/80 scroll-mt-28">
                    <div className="flex items-start sm:items-end justify-between gap-2 mb-5">
                      <div className="min-w-0">
                        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{sec.title}</h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{sec.subtitle}</p>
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
                      <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 text-center flex flex-col sm:flex-row items-center justify-between gap-3">
                        <p className="text-sm text-slate-500">
                          No products in <strong>{sec.title}</strong> yet. Add your first accessory!
                        </p>
                        <button
                          onClick={() => navigate('/seller')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Accessory
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                          {visibleItems.map((product) => (
                            <AccessoryCard key={`${sec.key}-${product.id}`} product={product} />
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
              });
            })()}
        </div>
      )}
    </div>
  );
};
