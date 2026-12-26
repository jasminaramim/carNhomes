import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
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

export const FaqSection: React.FC = () => {
  const { navigate } = useApp();
  const [faqs, setFaqs] = useState<FaqRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [openId, setOpenId] = useState<string | null>(null);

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

  return (
    <section
      aria-labelledby="faq-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6"
    >
      <div className="border-t border-slate-200/80 pt-12 sm:pt-16 pb-2 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left editorial column */}
        <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-5">
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0f7640]">
              {lang === 'bn' ? 'সচরাচর প্রশ্ন' : 'FAQ'}
            </p>
            <h2
              id="faq-heading"
              className="text-2xl sm:text-[30px] font-bold tracking-tight text-slate-900 leading-[1.2]"
            >
              {lang === 'bn'
                ? 'সচরাচর জিজ্ঞাসিত প্রশ্ন ও উত্তর'
                : 'Questions buyers & sellers ask most'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              {lang === 'bn'
                ? 'গাড়ি, বাইক, প্রপার্টি কেনাবেচা এবং এক্সেসরিজ ডেলিভারি নিয়ে জরুরি সব তথ্য এক জায়গায়।'
                : 'Straightforward answers on buying, selling, verification, payments, and 60-minute delivery.'}
            </p>
          </div>

          {/* Minimal segmented language switcher */}
          <div
            role="tablist"
            aria-label="FAQ Language"
            className="inline-flex items-center p-0.5 rounded-full bg-slate-100 border border-slate-200/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={lang === 'bn'}
              onClick={() => setLang('bn')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                lang === 'bn'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={lang === 'en'}
              onClick={() => setLang('en')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                lang === 'en'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              English
            </button>
          </div>

          {/* Quiet contact prompt */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="group w-full sm:w-auto text-left flex items-center justify-between gap-4 px-4 py-3.5 rounded-xl bg-slate-50 hover:bg-[#edf8f1] border border-slate-200/80 hover:border-[#b7dec7] transition-colors cursor-pointer"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  {lang === 'bn' ? 'আপনার প্রশ্নটি খুঁজে পাননি?' : 'Still have a question?'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {lang === 'bn'
                    ? 'আমাদের সাপোর্ট টিমের সাথে কথা বলুন'
                    : 'Reach out to our Dhaka team directly'}
                </p>
              </div>
              <span className="w-8 h-8 rounded-full bg-white border border-slate-200 group-hover:border-[#0f7640] group-hover:bg-[#0f7640] group-hover:text-white text-slate-700 flex items-center justify-center transition-colors shrink-0">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Right hairline-divided editorial accordion */}
        <div className="lg:col-span-8">
          {loading ? (
            <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="py-5 space-y-2 animate-pulse">
                  <div className="h-4 w-3/4 bg-slate-100 rounded" />
                  <div className="h-3 w-1/2 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className="border-t border-slate-200 divide-y divide-slate-200">
              {faqs.map((faq, idx) => {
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

                return (
                  <div
                    key={faq.id}
                    className={`relative transition-colors ${isOpen ? 'bg-slate-50/60' : 'hover:bg-slate-50/40'}`}
                  >
                    {/* Crisp left accent line when open */}
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-0 bottom-0 w-[3px] bg-[#0f7640] transition-opacity duration-200 ${
                        isOpen ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenId(isOpen ? null : faq.id)}
                      className="w-full py-5 px-3 sm:px-5 flex items-start justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="flex items-start gap-3.5 sm:gap-5 min-w-0">
                        <span
                          className={`text-xs font-semibold tabular-nums pt-0.5 shrink-0 transition-colors ${
                            isOpen ? 'text-[#0f7640]' : 'text-slate-400'
                          }`}
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 space-y-1">
                          {catLabel && (
                            <span className="inline-block text-[10.5px] font-medium tracking-wide text-slate-500">
                              {catLabel}
                            </span>
                          )}
                          <h3
                            className={`text-[15px] sm:text-base font-semibold leading-snug transition-colors ${
                              isOpen ? 'text-slate-950' : 'text-slate-800'
                            }`}
                          >
                            {question}
                          </h3>
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isOpen
                            ? 'border-[#0f7640] bg-[#0f7640] text-white'
                            : 'border-slate-300 bg-white text-slate-600'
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
                        <p className="pl-[42px] sm:pl-[56px] pr-6 sm:pr-14 pb-5 text-sm text-slate-600 leading-[1.75] whitespace-pre-line">
                          {answer}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
