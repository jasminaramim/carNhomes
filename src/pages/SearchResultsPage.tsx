import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { fetchAccessories, fetchApprovedListings } from '../lib/firestoreApi';
import { AccessoryItem, ListingItem } from '../types/marketplace';
import { ListingCard } from '../components/ListingCard';
import { AccessoryCard } from '../components/AccessoryCard';
import { useApp } from '../contexts/AppContext';

export const SearchResultsPage: React.FC<{ initialQuery?: string }> = ({ initialQuery = '' }) => {
  const { navigate } = useApp();
  const [query, setQuery] = useState(initialQuery);
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [accessories, setAccessories] = useState<AccessoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [lst, acc] = await Promise.all([
          fetchApprovedListings(undefined, 200),
          fetchAccessories(false),
        ]);
        if (!active) return;
        setListings(lst);
        setAccessories(acc);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const q = query.trim().toLowerCase();

  const matchedListings = useMemo(() => {
    if (!q) return listings;
    const words = q.split(/\s+/).filter(Boolean);
    return listings.filter((item) => {
      const hay = `${item.title} ${item.brand || ''} ${item.model || ''} ${item.subCategory || ''} ${item.category} ${item.location} ${item.description}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [listings, q]);

  const matchedAccessories = useMemo(() => {
    if (!q) return accessories;
    const words = q.split(/\s+/).filter(Boolean);
    return accessories.filter((item) => {
      const hay = `${item.title} ${item.brand || ''} ${item.category} ${item.sku || ''} ${item.description}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [accessories, q]);

  const totalCount = matchedListings.length + matchedAccessories.length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wider text-[#0f7640]">GLOBAL SEARCH</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
          {q ? `Search results for “${query.trim()}”` : 'Search All Listings & Accessories'}
        </h1>
        <p className="text-sm text-slate-500 mt-1 tabular-nums">
          {loading ? 'Searching...' : `${totalCount} matching items found across Cars, Bikes, Properties & Accessories`}
        </p>
      </div>

      {/* Inline refine search bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = query.trim();
          navigate(`/search${trimmed ? `?q=${encodeURIComponent(trimmed)}` : ''}`);
        }}
        className="mb-8 max-w-xl relative flex items-center"
      >
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search cars, bikes, properties, accessories..."
          className="w-full pl-10 pr-24 py-2.5 rounded-xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
        />
        <button
          type="submit"
          className="absolute right-1.5 px-4 py-1.5 rounded-lg bg-[#0f7640] text-white text-xs font-semibold cursor-pointer hover:bg-[#0c5e33]"
        >
          Search
        </button>
      </form>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-4 space-y-3"><div className="h-4 bg-slate-200 rounded w-2/3" /><div className="h-8 bg-slate-100 rounded" /></div>
            </div>
          ))}
        </div>
      ) : totalCount === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <p className="text-base font-bold text-slate-900">No items found for “{query.trim()}”</p>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            Try a different keyword or browse our categories below.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button onClick={() => navigate('/cars')} className="px-4 py-2 rounded-lg bg-[#e8f5ee] text-[#0f7640] text-sm font-semibold cursor-pointer">Browse Cars</button>
            <button onClick={() => navigate('/bikes')} className="px-4 py-2 rounded-lg bg-[#e8f5ee] text-[#0f7640] text-sm font-semibold cursor-pointer">Browse Bikes</button>
            <button onClick={() => navigate('/properties')} className="px-4 py-2 rounded-lg bg-[#e8f5ee] text-[#0f7640] text-sm font-semibold cursor-pointer">Browse Properties</button>
            <button onClick={() => navigate('/accessories')} className="px-4 py-2 rounded-lg bg-[#e8f5ee] text-[#0f7640] text-sm font-semibold cursor-pointer">Browse Accessories</button>
          </div>
        </div>
      ) : (
        <div className="space-y-12">
          {matchedListings.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  Cars, Bikes & Properties ({matchedListings.length})
                </h2>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                {matchedListings.map((item) => (
                  <ListingCard key={item.id} listing={item} />
                ))}
              </div>
            </section>
          )}

          {matchedAccessories.length > 0 && (
            <section className={matchedListings.length > 0 ? 'pt-8 border-t border-slate-200' : ''}>
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                  Accessories ({matchedAccessories.length})
                </h2>
                <button
                  onClick={() => navigate('/accessories')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#e8f5ee] text-[#0f7640] text-xs sm:text-sm font-semibold border border-[#cce7d7] cursor-pointer whitespace-nowrap"
                >
                  View All
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                {matchedAccessories.map((product) => (
                  <AccessoryCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
