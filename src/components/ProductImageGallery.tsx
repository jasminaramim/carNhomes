import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { SafeImage } from './SafeImage';

interface ProductImageGalleryProps {
  images: string[];
  alt: string;
  category?: 'cars' | 'bikes' | 'properties' | 'accessories';
  dimmed?: boolean;
  badge?: React.ReactNode;
}

export const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({
  images,
  alt,
  category,
  dimmed = false,
  badge,
}) => {
  const validImages = images.length > 0 ? images : [''];
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIdx(0);
  }, [alt, images.length]);

  const hasMultiple = validImages.length > 1;
  const goPrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setActiveIdx((i) => (i - 1 + validImages.length) % validImages.length);
  };
  const goNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setActiveIdx((i) => (i + 1) % validImages.length);
  };

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (hasMultiple && e.key === 'ArrowLeft') setActiveIdx((i) => (i - 1 + validImages.length) % validImages.length);
      if (hasMultiple && e.key === 'ArrowRight') setActiveIdx((i) => (i + 1) % validImages.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxOpen, hasMultiple, validImages.length]);

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div
          onClick={() => setLightboxOpen(true)}
          className="group relative aspect-[4/3] bg-slate-100 cursor-zoom-in overflow-hidden"
        >
          <SafeImage
            src={validImages[activeIdx] || validImages[0]}
            alt={`${alt} ছবি ${activeIdx + 1}`}
            category={category}
            loading="eager"
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${dimmed ? 'opacity-80 grayscale-[25%]' : ''}`}
          />

          {badge}

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="আগের ছবি"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="পরের ছবি"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between pointer-events-none">
            <span className="px-2.5 py-1 rounded-full bg-black/65 text-white text-xs font-medium tabular-nums">
              {activeIdx + 1} / {validImages.length}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/65 text-white text-xs font-medium">
              <Maximize2 className="w-3.5 h-3.5" />
              জুম
            </span>
          </div>
        </div>

        {hasMultiple && (
          <div className="p-3 flex gap-2.5 overflow-x-auto border-t border-slate-100 bg-slate-50/50">
            {validImages.map((img, idx) => (
              <button
                key={`${img}-${idx}`}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`relative w-20 h-16 sm:w-24 sm:h-[72px] rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                  idx === activeIdx
                    ? 'border-[#0f7640] ring-2 ring-[#0f7640]/20 opacity-100'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <SafeImage src={img} alt={`${alt} থাম্বনেইল ${idx + 1}`} category={category} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {lightboxOpen && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="বন্ধ করুন"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl max-h-[75vh] flex items-center justify-center"
          >
            <SafeImage
              src={validImages[activeIdx] || validImages[0]}
              alt={`${alt} ছবি ${activeIdx + 1}`}
              category={category}
              loading="eager"
              className="max-w-full max-h-[75vh] w-auto h-auto object-contain rounded-lg"
            />
            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="আগের ছবি"
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="পরের ছবি"
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          <p className="mt-3 text-xs text-white/80 tabular-nums">
            {activeIdx + 1} / {validImages.length}
          </p>

          {hasMultiple && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-3 flex gap-2 overflow-x-auto max-w-full px-2"
            >
              {validImages.map((img, idx) => (
                <button
                  key={`${img}-lb-${idx}`}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                    idx === activeIdx ? 'border-[#43b878] opacity-100' : 'border-transparent opacity-55 hover:opacity-100'
                  }`}
                >
                  <SafeImage src={img} alt={`${alt} ${idx + 1}`} category={category} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
};
