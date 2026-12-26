import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Headphones,
  MessageCircleQuestion,
  Minus,
  Plus,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { fetchFaqs } from '../lib/api';
import { FaqRecord } from '../types/marketplace';

const CATEGORY_BN: Record<string, string> = {
  Buying: 'কেনাকাটা',
  Selling: 'বিক্রি',
  Delivery: 'ডেলিভারি',
  Payment: 'পেমেন্ট',
  'Trust & Safety': 'নিরাপত্তা',
  General: 'সাধারণ',
};

const CATEGORY_DOT: Record<string, string> = {
  Buying: 'bg-emerald-500',
  Selling: 'bg-amber-500',
  Delivery: 'bg-sky-500',
  Payment: 'bg-pink-500',
  'Trust & Safety': 'bg-indigo-500',
  General: 'bg-slate-400',
};

const INITIAL_VISIBLE = 6;

export const FaqSection: React.FC = () => {
  const { navigate } = useApp();
  const [faqs, setFaqs] = useState<FaqRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [openId, setOpenId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchFaqs(false);
        if (!active) return;
        setFaqs(list);
        if (list.length > 0) setOpenId(list[0].id);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!loading && faqs.length === 0) return null;

  const visibleFaqs = showAll ? faqs : faqs.slice(0, INITIAL_VISIBLE);
  const hiddenCount = Math.max(0, faqs.length - INITIAL_VISIBLE);

  return (
    <section
      aria-labelledby="faq-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left Branded Editorial Panel */}
        <div className="lg:col-span-4 rounded-2xl bg-[#0c2317] text-white p-6 sm:p-8 flex flex-col justify-between gap-8 relative overflow-hidden">
          {/* Subtle architectural corner geometry (no loud AI blobs) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full border border-emerald-400/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 -right-6 w-28 h-28 rounded-full border border-emerald-400/10"
          />

          <div className="relative space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[11px] font-semibold tracking-wide text-emerald-200">
                <MessageCircleQuestion className="w-3.5 h-3.5" />
                {lang === 'bn' ? 'সহায়তা কেন্দ্র' : 'Help Center'}
              </span>

              {/* Sleek Language Toggle */}
              <div
                role="tablist"
                aria-label="FAQ Language"
                className="inline-flex items-center p-0.5 rounded-full bg-black/25 border border-white/10"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={lang === 'bn'}
                  onClick={() => setLang('bn')}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    lang === 'bn'
                      ? 'bg-white text-[#0c2317] shadow-xs'
                      : 'text-emerald-100/75 hover:text-white'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={lang === 'en'}
                  onClick={() => setLang('en')}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    lang === 'en'
                      ? 'bg-white text-[#0c2317] shadow-xs'
                      : 'text-emerald-100/75 hover:text-white'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h2
                id="faq-heading"
                className="text-2xl sm:text-[28px] font-bold tracking-tight leading-[1.22] text-white"
              >
                {lang === 'bn'
                  ? 'সচরাচর জিজ্ঞাসিত প্রশ্ন ও উত্তর'
                  : 'Answers before you buy or sell'}
              </h2>
              <p className="text-[13.5px] text-emerald-100/80 leading-relaxed">
                {lang === 'bn'
                  ? 'গাড়ি, বাইক, প্রপার্টি কেনাবেচা, ভেরিফিকেশন, পেমেন্ট ও ৬০ মিনিটের ডেলিভারি সম্পর্কে প্রয়োজনীয় সব উত্তর।'
                  : 'Clear answers on listings, verified sellers, payment options, and 60-minute Dhaka delivery.'}
              </p>
            </div>

            {/* Quiet key stat strip */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5">
                <p className="text-lg font-bold tabular-nums text-white">{faqs.length}</p>
                <p className="text-[11px] text-emerald-200/80">
                  {lang === 'bn' ? 'মোট প্রশ্নোত্তর' : 'Topics covered'}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5">
                <p className="text-lg font-bold text-[#f5b041]">60 min</p>
                <p className="text-[11px] text-emerald-200/80">
                  {lang === 'bn' ? 'এক্সপ্রেস ডেলিভারি' : 'Express delivery'}
                </p>
              </div>
            </div>
          </div>

          {/* Direct Support Card */}
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="relative group w-full text-left flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-[#0f7640] hover:bg-[#138a4c] border border-emerald-400/20 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4 text-white" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {lang === 'bn' ? 'উত্তর খুঁজে পাননি?' : 'Need personal help?'}
                </p>
                <p className="text-[11px] text-emerald-100/90 truncate">
                  {lang === 'bn'
                    ? 'আমাদের সাপোর্ট টিমে মেসেজ দিন'
                    : 'Talk to our Dhaka support team'}
                </p>
              </div>
            </div>
            <span className="w-8 h-8 rounded-full bg-white text-[#0c2317] flex items-center justify-center shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </button>
        </div>

        {/* Right Crisp Accordion Sheet */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between overflow-hidden">
          {loading ? (
            <div className="divide-y divide-slate-100 p-5 sm:p-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="py-4 space-y-2 animate-pulse">
                  <div className="h-4 w-3/4 bg-slate-100 rounded" />
                  <div className="h-3 w-1/2 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80">
              {visibleFaqs.map((faq, idx) => {
                const isOpen = openId === faq.id;
                const question =
                  lang === 'bn'
                    ? faq.questionBn || faq.questionEn
                    : faq.questionEn || faq.questionBn;
                const answer =
                  lang === 'bn'
                    ? faq.answerBn || faq.answerEn
                    : faq.answerEn || faq.answerBn;
                const catLabel = faq.category
                  ? lang === 'bn'
                    ? CATEGORY_BN[faq.category] || faq.category
                    : faq.category
                  : '';
                const dotColor = (faq.category && CATEGORY_DOT[faq.category]) || 'bg-slate-400';

                return (
                  <div
                    key={faq.id}
                    className={`relative transition-colors duration-200 ${
                      isOpen ? 'bg-[#f4fbf7]' : 'bg-white hover:bg-slate-50/80'
                    }`}
                  >
                    {/* Crisp active indicator bar */}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-0 bottom-0 w-1 bg-[#0f7640] transition-opacity duration-200 ${
                        isOpen ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenId(isOpen ? null : faq.id)}
                      className="w-full py-4 sm:py-5 px-4 sm:px-6 flex items-start justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="flex items-start gap-3.5 sm:gap-4 min-w-0">
                        <span
                          className={`mt-0.5 w-7 h-7 rounded-lg text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 transition-colors ${
                            isOpen
                              ? 'bg-[#0f7640] text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 space-y-1">
                          {catLabel && (
                            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-500">
                              <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
                              {catLabel}
                            </span>
                          )}
                          <h3
                            className={`text-[14.5px] sm:text-[15.5px] font-semibold leading-snug transition-colors ${
                              isOpen ? 'text-[#0c2317]' : 'text-slate-900'
                            }`}
                          >
                            {question}
                          </h3>
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 mt-1 transition-all duration-200 ${
                          isOpen
                            ? 'border-[#0f7640] bg-[#0f7640] text-white rotate-180'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {isOpen ? <Minus className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>

                    {/* Smooth CSS Grid accordion reveal */}
                    <div
                      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="pl-[58px] sm:pl-[68px] pr-5 sm:pr-12 pb-5 text-[13.5px] sm:text-sm text-slate-600 leading-[1.78] whitespace-pre-line">
                          {answer}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Show More / Show Less footer bar (when > 6 FAQs exist) */}
          {hiddenCount > 0 && (
            <div className="border-t border-slate-200/80 bg-slate-50/60 px-5 py-3 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-slate-200 hover:border-[#0f7640] text-xs font-semibold text-slate-700 hover:text-[#0f7640] transition-colors cursor-pointer shadow-2xs"
              >
                {showAll ? (
                  <>
                    {lang === 'bn' ? 'কম প্রশ্ন দেখান' : 'Show fewer questions'}
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    {lang === 'bn'
                      ? `আরও ${hiddenCount}টি প্রশ্ন দেখুন`
                      : `View ${hiddenCount} more questions`}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
