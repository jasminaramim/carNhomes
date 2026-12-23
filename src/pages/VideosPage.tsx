import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, ExternalLink, Eye, Play, Video, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { fetchVideos } from '../lib/firestoreApi';
import { getYouTubeEmbedUrl, isValidHttpOrAssetUrl } from '../lib/validation';
import { VideoRecord } from '../types/marketplace';
import { SafeImage } from '../components/SafeImage';

const CATEGORY_BN: Record<VideoRecord['category'], string> = {
  cars: 'গাড়ি রিভিউ',
  bikes: 'বাইক রিভিউ',
  properties: 'প্রপার্টি ট্যুর',
  accessories: 'এক্সেসরিজ গাইড',
};

const RELATED_PATH: Record<VideoRecord['category'], string> = {
  cars: '/cars',
  bikes: '/bikes',
  properties: '/properties',
  accessories: '/accessories',
};

export const VideosPage: React.FC = () => {
  const { navigate, settings } = useApp();
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | VideoRecord['category']>('all');
  const [activeVideo, setActiveVideo] = useState<VideoRecord | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const list = await fetchVideos(false);
        if (active) setVideos(list);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () => (filter === 'all' ? videos : videos.filter((v) => v.category === filter)),
    [filter, videos]
  );

  const activeEmbedUrl = activeVideo ? getYouTubeEmbedUrl(activeVideo.videoUrl) : null;
  const activeSafeExternalUrl =
    activeVideo?.videoUrl && isValidHttpOrAssetUrl(activeVideo.videoUrl) ? activeVideo.videoUrl : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#0f7640] flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5" />
            CARNHOMES ভিডিও গ্যালারি
          </p>
          <h1 className="text-3xl font-bold text-slate-900 mt-1">রিভিউ ও ওয়াকঅ্যারাউন্ড ভিডিও</h1>
          <p className="text-sm text-slate-500 mt-1">
            গাড়ি, বাইক, প্রপার্টি এবং এক্সেসরিজ কেনার আগে বিস্তারিত রিভিউ ও গাইড দেখুন।
          </p>
        </div>
        {settings.youtubeUrl && (
          <a
            href={settings.youtubeUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-medium hover:bg-[#0c5e33] self-start sm:self-auto"
          >
            YouTube চ্যানেল দেখুন
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2 mb-7">
        {[
          { id: 'all', label: `সব ভিডিও (${videos.length})` },
          { id: 'cars', label: 'গাড়ি রিভিউ' },
          { id: 'bikes', label: 'বাইক রিভিউ' },
          { id: 'properties', label: 'প্রপার্টি ট্যুর' },
          { id: 'accessories', label: 'এক্সেসরিজ গাইড' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setFilter(item.id as typeof filter)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              filter === item.id
                ? 'bg-[#0f7640] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-[#0f7640]/40'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse">
              <div className="aspect-video bg-slate-200" />
              <div className="p-4 space-y-2">
                <div className="h-4 bg-slate-200 rounded w-4/5" />
                <div className="h-3 bg-slate-100 rounded w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          এই ক্যাটাগরিতে এখনো কোনো ভিডিও প্রকাশ করা হয়নি।
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {filtered.map((vid) => (
            <article
              key={vid.id}
              onClick={() => setActiveVideo(vid)}
              className="group bg-white rounded-xl border border-slate-200/90 hover:border-[#0f7640]/50 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col cursor-pointer"
            >
              <div className="relative aspect-video bg-slate-900 overflow-hidden">
                <SafeImage
                  src={vid.thumbnail}
                  alt={vid.title}
                  category={vid.category}
                  className="w-full h-full object-cover opacity-90 group-hover:scale-105 group-hover:opacity-100 transition-all duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-[#0f7640]/95 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                    <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current ml-0.5" />
                  </span>
                </div>
                <span className="absolute top-1.5 left-1.5 sm:top-3 sm:left-3 px-1.5 sm:px-2.5 py-0.5 rounded bg-[#0c2317]/85 text-white text-[9.5px] sm:text-[11px] font-medium max-w-[65%] truncate">
                  {CATEGORY_BN[vid.category]}
                </span>
                {!getYouTubeEmbedUrl(vid.videoUrl) && !isValidHttpOrAssetUrl(vid.videoUrl || '') && (
                  <span className="hidden sm:inline-block absolute top-3 right-3 px-2 py-0.5 rounded bg-amber-500/95 text-white text-[10px] font-semibold">
                    রিভিউ গাইড
                  </span>
                )}
                {vid.duration && (
                  <span className="absolute bottom-1.5 right-1.5 sm:bottom-2.5 sm:right-2.5 inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded bg-black/80 text-white text-[9.5px] sm:text-[11px] font-medium tabular-nums">
                    <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                    {vid.duration}
                  </span>
                )}
              </div>

              <div className="p-2.5 sm:p-4 flex flex-col flex-1 min-w-0">
                <h2 className="text-[12.5px] sm:text-[15px] font-semibold text-slate-900 group-hover:text-[#0f7640] transition-colors line-clamp-2 leading-snug">
                  {vid.title}
                </h2>
                <p className="hidden sm:block mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {vid.summary}
                </p>
                <div className="mt-auto pt-2.5 sm:pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 text-[11px] sm:text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap truncate">
                    <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0f7640] shrink-0" />
                    {vid.viewsLabel ? `${vid.viewsLabel} ভিউ` : 'নতুন ভিডিও'}
                  </span>
                  <span className="font-semibold text-[#0f7640] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                    বিস্তারিত দেখুন
                    <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Preview / Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setActiveVideo(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="relative aspect-video bg-slate-900">
              {activeEmbedUrl ? (
                <iframe
                  src={activeEmbedUrl}
                  title={activeVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <>
                  <SafeImage
                    src={activeVideo.thumbnail}
                    alt={activeVideo.title}
                    category={activeVideo.category}
                    loading="eager"
                    className="w-full h-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white">
                    <span className="inline-block px-2.5 py-0.5 rounded bg-[#0f7640] text-xs font-medium mb-2">
                      {CATEGORY_BN[activeVideo.category]}
                      {activeVideo.duration ? ` · ${activeVideo.duration}` : ''}
                    </span>
                    <h2 className="text-lg sm:text-xl font-bold leading-snug">{activeVideo.title}</h2>
                  </div>
                </>
              )}
              <button
                onClick={() => setActiveVideo(null)}
                aria-label="বন্ধ করুন"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center cursor-pointer z-20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {activeEmbedUrl && (
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded bg-[#edf8f1] text-[#0f7640] text-xs font-medium mb-1.5">
                    {CATEGORY_BN[activeVideo.category]}
                    {activeVideo.duration ? ` · ${activeVideo.duration}` : ''}
                  </span>
                  <h2 className="text-lg font-bold text-slate-900">{activeVideo.title}</h2>
                </div>
              )}
              <p className="text-sm text-slate-700 leading-relaxed">{activeVideo.summary}</p>
              {activeVideo.highlights && activeVideo.highlights.length > 0 && (
                <div className="bg-[#f6f9f7] border border-slate-200/80 rounded-xl p-4">
                  <h3 className="text-xs font-semibold text-[#0f7640] mb-2">
                    এই রিভিউর মূল বিষয়গুলো
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700">
                    {activeVideo.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0f7640] mt-2 shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  onClick={() => {
                    const dest = RELATED_PATH[activeVideo.category];
                    setActiveVideo(null);
                    navigate(dest);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] cursor-pointer"
                >
                  সংশ্লিষ্ট পণ্য দেখুন
                  <ArrowRight className="w-4 h-4" />
                </button>
                {activeSafeExternalUrl || settings.youtubeUrl ? (
                  <a
                    href={activeSafeExternalUrl || settings.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ভিডিও লিংক খুলুন
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : (
                  <a
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(activeVideo.title)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-red-200 bg-red-50 text-red-600 text-sm font-semibold hover:bg-red-100"
                  >
                    YouTube-এ খুঁজুন
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
              {!activeEmbedUrl && !activeSafeExternalUrl && (
                <p className="text-xs text-slate-500">
                  এই ভিডিওটিতে এখনো সরাসরি YouTube লিংক যুক্ত করা হয়নি। অ্যাডমিন প্যানেলের <strong>ভিডিও</strong> ট্যাব থেকে YouTube লিংক দিলে এখানে সরাসরি প্লে হবে।
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
