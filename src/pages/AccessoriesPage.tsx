import React, { useEffect, useMemo, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { fetchAccessories } from '../lib/firestoreApi';
import { AccessoryItem } from '../types/marketplace';
import { AccessoryCard } from '../components/AccessoryCard';
import { useApp } from '../contexts/AppContext';
import { parseFirestoreError } from '../lib/validation';

export const AccessoriesPage: React.FC<{ initialQuery?: string }> = ({ initialQuery = '' }) => {
  const { notify, cartCount, setCartOpen } = useApp();
  const [products, setProducts] = useState<AccessoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('সব');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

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
        return Number(b.featured) - Number(a.featured);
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
              <option value="featured">সাজান: জনপ্রিয়</option>
              <option value="price_asc">দাম: কম থেকে বেশি</option>
              <option value="price_desc">দাম: বেশি থেকে কম</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {[1, 2, 3, 4].map((i) => (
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {filtered.map((product) => (
            <AccessoryCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
