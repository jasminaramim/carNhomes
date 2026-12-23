import React, { useEffect, useState, useCallback } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Check,
  Copy,
  Database,
  Eye,
  Layers,
  MessageSquare,
  Package,
  Plus,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Star,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  adminDeleteReview,
  adminUpdateListingStatus,
  adminUpdateOrderStatus,
  adminUpdateReview,
  adminUpdateUser,
  checkDbStatus,
  DbStatusInfo,
  deleteAccessory,
  deleteCategory,
  deleteListing,
  deleteVideo,
  fetchAccessories,
  fetchAllInquiriesAdmin,
  fetchAllListingsAdmin,
  fetchAllOrdersAdmin,
  fetchAllPublicProfiles,
  fetchAllUsersAdmin,
  fetchCategories,
  fetchPublishedReviews,
  fetchVideos,
  reconnectMongoAdmin,
  saveAccessory,
  saveCategory,
  saveMarketplaceSettings,
  uploadLocalImage,
  saveVideo,
  seedStarterCatalog,
  updateInquiryStatus,
} from '../lib/firestoreApi';
import {
  AccessoryItem,
  CategoryItem,
  InquiryRecord,
  ListingItem,
  OrderRecord,
  OrderStatus,
  PublicProfile,
  ReviewRecord,
  UserPrivate,
  VideoRecord,
} from '../types/marketplace';
import {
  ADMIN_EMAIL,
  DEFAULT_OFFICE_ADDRESS,
  formatBDT,
  formatTimestamp,
  parseFirestoreError,
  STUDIO_IMAGES,
} from '../lib/validation';

type AdminTab =
  | 'overview'
  | 'listings'
  | 'accessories'
  | 'orders'
  | 'users'
  | 'categories'
  | 'reviews'
  | 'videos'
  | 'inquiries'
  | 'reports'
  | 'settings';

const LISTING_STATUS_BN: Record<string, string> = {
  approved: 'অনুমোদিত',
  pending: 'অপেক্ষমাণ',
  rejected: 'বাতিল',
  sold: 'বিক্রি হয়ে গেছে',
};

const SECTION_BN: Record<string, string> = {
  cars: 'গাড়ি',
  bikes: 'বাইক',
  properties: 'প্রপার্টি',
  accessories: 'এক্সেসরিজ',
};

const ROLE_BN: Record<string, string> = {
  admin: 'অ্যাডমিন',
  seller: 'বিক্রেতা',
  customer: 'ক্রেতা',
};

export const AdminDashboardPage: React.FC = () => {
  const { user, profile, isAdmin, settings, refreshSettings, navigate, notify } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [dbStatus, setDbStatus] = useState<DbStatusInfo | null>(null);

  const [users, setUsers] = useState<UserPrivate[]>([]);
  const [pubProfiles, setPubProfiles] = useState<Record<string, PublicProfile>>({});
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [accessories, setAccessories] = useState<AccessoryItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);

  // Video Form
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [vidTitle, setVidTitle] = useState('');
  const [vidCategory, setVidCategory] = useState<VideoRecord['category']>('cars');
  const [vidSummary, setVidSummary] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidThumb, setVidThumb] = useState(STUDIO_IMAGES.carSuvRed);
  const [vidDuration, setVidDuration] = useState('০৮:০০');
  const [vidViews, setVidViews] = useState('');
  const [vidHighlights, setVidHighlights] = useState('');
  const [vidFeatured, setVidFeatured] = useState(true);

  // Accessory Form
  const [accTitle, setAccTitle] = useState('');
  const [accSku, setAccSku] = useState('');
  const [accCategory, setAccCategory] = useState('Helmets & Safety');
  const [accPrice, setAccPrice] = useState('');
  const [accCompare, setAccCompare] = useState('');
  const [accStock, setAccStock] = useState('10');
  const [accDesc, setAccDesc] = useState('');
  const [accImg, setAccImg] = useState(STUDIO_IMAGES.accessoryHelmetKit);

  // Category Form
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catSection, setCatSection] = useState<CategoryItem['section']>('cars');
  const [catOrder, setCatOrder] = useState('1');
  const [catDesc, setCatDesc] = useState('');
  const [catImg, setCatImg] = useState('');
  const [catActive, setCatActive] = useState(true);
  const [uploadingField, setUploadingField] = useState<'category' | 'accessory' | 'video' | null>(null);

  const handleLocalUpload = async (
    file: File | undefined,
    field: 'category' | 'accessory' | 'video',
    onSuccess: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const url = await uploadLocalImage(file);
      onSuccess(url);
      notify('ছবি সফলভাবে আপলোড হয়েছে।', 'success');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setUploadingField(null);
    }
  };

  // Settings Form
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [officeAddress, setOfficeAddress] = useState(DEFAULT_OFFICE_ADDRESS);
  const [facebookUrl, setFacebookUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [listingFilter, setListingFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'sold'>('all');

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [status, u, pub, lst, acc, ord, cat, rev, vid, inq] = await Promise.all([
        checkDbStatus(true),
        fetchAllUsersAdmin(),
        fetchAllPublicProfiles(),
        fetchAllListingsAdmin(),
        fetchAccessories(true),
        fetchAllOrdersAdmin(),
        fetchCategories(true),
        fetchPublishedReviews(true),
        fetchVideos(true),
        fetchAllInquiriesAdmin(),
      ]);
      setDbStatus(status);
      setUsers(u);
      setPubProfiles(pub);
      setListings(lst);
      setAccessories(acc);
      setOrders(ord);
      setCategories(cat);
      setReviews(rev);
      setVideos(vid);
      setInquiries(inq);
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    setWhatsappNumber(settings.whatsappNumber || '');
    setContactEmail(settings.contactEmail || '');
    setContactPhone(settings.contactPhone || '');
    setOfficeAddress(settings.officeAddress || DEFAULT_OFFICE_ADDRESS);
    setFacebookUrl(settings.facebookUrl || '');
    setInstagramUrl(settings.instagramUrl || '');
    setYoutubeUrl(settings.youtubeUrl || '');
    setLinkedinUrl(settings.linkedinUrl || '');
    setTiktokUrl(settings.tiktokUrl || '');
  }, [settings]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <div className="w-12 h-12 mx-auto rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">অ্যাডমিন অ্যাক্সেস প্রয়োজন</h1>
        <p className="text-sm text-slate-500 mt-2 mb-6 leading-relaxed">
          এই প্যানেলটি শুধুমাত্র যাচাইকৃত কারএনহোমস অ্যাডমিনের জন্য সংরক্ষিত। অ্যাডমিন হিসেবে প্রবেশ করতে Google দিয়ে{' '}
          <span className="font-mono text-[#0f7640]">{ADMIN_EMAIL}</span> অ্যাকাউন্টে লগইন করুন।
        </p>
        <button
          onClick={() => navigate(user ? '/' : '/auth')}
          className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
        >
          {user ? 'হোমে ফিরে যান' : 'লগইন করুন'}
        </button>
      </div>
    );
  }

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const count = await seedStarterCatalog(
        user.uid,
        profile?.displayName || user.displayName || 'CarNhomes Official'
      );
      notify(`সফলভাবে ${count}টি নতুন ডেটা (গাড়ি, প্রপার্টি, এক্সেসরিজ, ভিডিও, ইউজার ও অর্ডার) ডেটাবেসে পুশ হয়েছে!`, 'success');
      await refreshSettings();
      await loadAll();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateAccessory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveAccessory({
        sku: accSku || `CNH-${Date.now().toString().slice(-4)}`,
        title: accTitle,
        category: accCategory,
        price: Number(accPrice),
        compareAtPrice: accCompare ? Number(accCompare) : undefined,
        stock: Number(accStock),
        description: accDesc,
        images: [accImg || STUDIO_IMAGES.accessoryHelmetKit],
        featured: true,
        active: true,
      });
      setAccTitle('');
      setAccSku('');
      setAccPrice('');
      setAccCompare('');
      setAccDesc('');
      notify('এক্সেসরিজ স্টোরে যুক্ত হয়েছে।', 'success');
      await loadAll();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setCatName('');
    setCatSection('cars');
    setCatOrder('1');
    setCatDesc('');
    setCatImg('');
    setCatActive(true);
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveCategory({
        id: editingCatId || undefined,
        name: catName,
        section: catSection,
        description: catDesc.trim() || undefined,
        image: catImg.trim() || undefined,
        active: catActive,
        sortOrder: Number(catOrder) || 1,
      });
      notify(editingCatId ? 'ক্যাটাগরি আপডেট হয়েছে।' : 'ক্যাটাগরি সংরক্ষিত হয়েছে।', 'success');
      resetCategoryForm();
      await loadAll();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const resetVideoForm = () => {
    setEditingVideoId(null);
    setVidTitle('');
    setVidCategory('cars');
    setVidSummary('');
    setVidUrl('');
    setVidThumb(STUDIO_IMAGES.carSuvRed);
    setVidDuration('০৮:০০');
    setVidViews('');
    setVidHighlights('');
    setVidFeatured(true);
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveVideo({
        id: editingVideoId || undefined,
        category: vidCategory,
        title: vidTitle,
        summary: vidSummary,
        videoUrl: vidUrl,
        thumbnail: vidThumb || STUDIO_IMAGES.carSuvRed,
        duration: vidDuration,
        viewsLabel: vidViews,
        highlights: vidHighlights
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 6),
        featured: vidFeatured,
        active: true,
      });
      notify(editingVideoId ? 'ভিডিও আপডেট হয়েছে।' : 'নতুন ভিডিও যুক্ত হয়েছে।', 'success');
      resetVideoForm();
      await loadAll();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const startEditVideo = (vid: VideoRecord) => {
    setEditingVideoId(vid.id);
    setVidTitle(vid.title);
    setVidCategory(vid.category);
    setVidSummary(vid.summary);
    setVidUrl(vid.videoUrl || '');
    setVidThumb(vid.thumbnail);
    setVidDuration(vid.duration || '');
    setVidViews(vid.viewsLabel || '');
    setVidHighlights((vid.highlights || []).join('\n'));
    setVidFeatured(vid.featured);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveMarketplaceSettings({
        whatsappNumber,
        contactEmail,
        contactPhone,
        officeAddress,
        facebookUrl,
        instagramUrl,
        youtubeUrl,
        linkedinUrl,
        tiktokUrl,
      });
      await refreshSettings();
      notify('মার্কেটপ্লেস সেটিংস আপডেট হয়েছে।', 'success');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const pendingCount = listings.filter((l) => l.status === 'pending').length;
  const approvedCount = listings.filter((l) => l.status === 'approved').length;
  const rejectedCount = listings.filter((l) => l.status === 'rejected').length;
  const soldCount = listings.filter((l) => l.status === 'sold').length;
  const sellersCount = users.filter((u) => u.role === 'seller').length;
  const totalOrderValue = orders.reduce((sum, o) => sum + (o.orderStatus === 'cancelled' ? 0 : o.total), 0);
  const deliveredRevenue = orders
    .filter((o) => o.orderStatus === 'delivered')
    .reduce((sum, o) => sum + o.total, 0);

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'সারসংক্ষেপ', icon: Layers },
    { id: 'listings', label: `বিজ্ঞাপন (${pendingCount} অপেক্ষমাণ)`, icon: BadgeCheck },
    { id: 'accessories', label: 'এক্সেসরিজ', icon: Package },
    { id: 'orders', label: 'অর্ডারসমূহ', icon: ShoppingCart },
    { id: 'users', label: 'ব্যবহারকারী ও বিক্রেতা', icon: Users },
    { id: 'categories', label: 'ক্যাটাগরি', icon: Database },
    { id: 'videos', label: `ভিডিও (${videos.length})`, icon: Video },
    { id: 'reviews', label: 'রিভিউ', icon: Star },
    { id: 'inquiries', label: 'বার্তাসমূহ', icon: MessageSquare },
    { id: 'reports', label: 'রিপোর্ট', icon: BarChart3 },
    { id: 'settings', label: 'সেটিংস', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#0f7640]">প্রশাসন</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-1">কারএনহোমস অ্যাডমিন ড্যাশবোর্ড</h1>
          <p className="text-sm text-slate-500 mt-1">
            বিজ্ঞাপন অনুমোদন, এক্সেসরিজ ও অর্ডার পরিচালনা, রিভিউ মডারেশন এবং যোগাযোগ সেটিংস নিয়ন্ত্রণ করুন।
          </p>
        </div>
      </div>

      {/* Horizontal scrollable tab strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-3 mb-6 border-b border-slate-200">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[#0f7640] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading && <p className="text-sm text-slate-500 mb-4">মার্কেটপ্লেসের তথ্য সিঙ্ক হচ্ছে...</p>}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'মোট ব্যবহারকারী', value: users.length },
              { label: 'মোট বিক্রেতা', value: sellersCount },
              { label: 'মোট বিজ্ঞাপন', value: listings.length },
              { label: 'অনুমোদনের অপেক্ষায়', value: pendingCount },
              { label: 'অনুমোদিত লাইভ', value: approvedCount },
              { label: 'বাতিলকৃত', value: rejectedCount },
              { label: 'বিক্রি হয়ে গেছে', value: soldCount },
              { label: 'মোট অর্ডার', value: orders.length },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white rounded-xl border border-slate-200 p-4">
                <p className="text-xs text-slate-500">{kpi.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{kpi.value}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-3">অনুমোদনের অপেক্ষায় থাকা বিজ্ঞাপন</h2>
            {listings.filter((l) => l.status === 'pending').length === 0 ? (
              <p className="text-sm text-slate-500">সকল বিজ্ঞাপন যাচাই করা হয়েছে।</p>
            ) : (
              <div className="space-y-3">
                {listings
                  .filter((l) => l.status === 'pending')
                  .slice(0, 5)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-b-0"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-500">
                          {SECTION_BN[item.category] || item.category} · {item.sellerName} · {formatBDT(item.price)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            await adminUpdateListingStatus(item.id, { status: 'approved' });
                            notify('বিজ্ঞাপন অনুমোদিত হয়েছে!', 'success');
                            await loadAll();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f7640] text-white text-xs font-medium cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          অনুমোদন
                        </button>
                        <button
                          onClick={async () => {
                            await adminUpdateListingStatus(item.id, { status: 'rejected' });
                            notify('বিজ্ঞাপন বাতিল করা হয়েছে।', 'info');
                            await loadAll();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-medium cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          বাতিল
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'listings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'all', label: `সব (${listings.length})` },
              { id: 'pending', label: `অপেক্ষমাণ (${pendingCount})` },
              { id: 'approved', label: `অনুমোদিত (${approvedCount})` },
              { id: 'sold', label: `বিক্রিত (${soldCount})` },
              { id: 'rejected', label: `বাতিল (${rejectedCount})` },
            ] as const).map((f) => (
              <button
                key={f.id}
                onClick={() => setListingFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  listingFilter === f.id
                    ? 'bg-[#0f7640] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">বিজ্ঞাপন</th>
                  <th className="px-4 py-3 font-medium">ক্যাটাগরি</th>
                  <th className="px-4 py-3 font-medium">দাম</th>
                  <th className="px-4 py-3 font-medium">অবস্থা</th>
                  <th className="px-4 py-3 font-medium text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {listings
                  .filter((l) => listingFilter === 'all' || l.status === listingFilter)
                  .map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500">{item.sellerName} · {item.location}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{SECTION_BN[item.category] || item.category}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{formatBDT(item.price)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded ${
                          item.status === 'approved'
                            ? 'bg-[#edf8f1] text-[#0f7640]'
                            : item.status === 'sold'
                              ? 'bg-slate-200 text-slate-700'
                              : item.status === 'rejected'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {LISTING_STATUS_BN[item.status] || item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={async () => {
                          await adminUpdateListingStatus(item.id, { status: 'approved', sellerVerified: true });
                          await loadAll();
                        }}
                        className="text-xs font-medium text-[#0f7640] hover:underline cursor-pointer"
                      >
                        অনুমোদন
                      </button>
                      <button
                        onClick={async () => {
                          await adminUpdateListingStatus(item.id, { status: 'sold' });
                          await loadAll();
                        }}
                        className="text-xs font-medium text-slate-700 hover:underline cursor-pointer"
                      >
                        বিক্রিত
                      </button>
                      <button
                        onClick={async () => {
                          await adminUpdateListingStatus(item.id, { status: 'rejected' });
                          await loadAll();
                        }}
                        className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                      >
                        বাতিল
                      </button>
                      <button
                        onClick={async () => {
                          await deleteListing(item.id);
                          await loadAll();
                        }}
                        className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                      >
                        মুছুন
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'accessories' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateAccessory} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0f7640]" />
              নতুন এক্সেসরিজ পণ্য যুক্ত করুন
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required placeholder="পণ্যের নাম" value={accTitle} onChange={(e) => setAccTitle(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required placeholder="SKU (যেমন CNH-09)" value={accSku} onChange={(e) => setAccSku(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required placeholder="ক্যাটাগরি" value={accCategory} onChange={(e) => setAccCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input required type="number" min={0} placeholder="দাম (৳)" value={accPrice} onChange={(e) => setAccPrice(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums" />
              <input type="number" min={0} placeholder="পূর্বের দাম (৳)" value={accCompare} onChange={(e) => setAccCompare(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums" />
              <input required type="number" min={0} placeholder="স্টক পরিমাণ" value={accStock} onChange={(e) => setAccStock(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="text" placeholder="ছবির URL অথবা লোকাল থেকে আপলোড করুন" value={accImg} onChange={(e) => setAccImg(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0f7640] text-[#0f7640] hover:bg-[#edf8f1] text-xs font-semibold cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                {uploadingField === 'accessory' ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingField === 'accessory'}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleLocalUpload(f, 'accessory', setAccImg);
                  }}
                />
              </label>
              {accImg && (
                <img src={accImg} alt="প্রিভিউ" className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
              )}
            </div>
            <textarea required rows={2} placeholder="পণ্যের বিবরণ..." value={accDesc} onChange={(e) => setAccDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer">
              এক্সেসরিজ যোগ করুন
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">পণ্য</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">দাম</th>
                  <th className="px-4 py-3 font-medium">স্টক</th>
                  <th className="px-4 py-3 font-medium text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accessories.map((acc) => (
                  <tr key={acc.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{acc.title}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{acc.sku}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{formatBDT(acc.price)}</td>
                    <td className="px-4 py-3 tabular-nums">{acc.stock}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={async () => {
                          await deleteAccessory(acc.id);
                          await loadAll();
                        }}
                        className="text-red-600 hover:underline text-xs font-medium cursor-pointer"
                      >
                        মুছুন
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">অর্ডার</th>
                <th className="px-4 py-3 font-medium">ক্রেতা</th>
                <th className="px-4 py-3 font-medium">মোট</th>
                <th className="px-4 py-3 font-medium">পেমেন্ট</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
                <th className="px-4 py-3 font-medium text-right">বিস্তারিত</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((ord) => (
                <tr
                  key={ord.id}
                  onClick={() => setSelectedOrder(ord)}
                  className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs text-slate-700">{ord.id}</p>
                    <p className="text-xs text-slate-400">{formatTimestamp(ord.createdAt)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{ord.customerName}</p>
                    <p className="text-xs text-slate-500">{ord.customerPhone} · {ord.city}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{formatBDT(ord.total)}</td>
                  <td className="px-4 py-3 text-xs space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full uppercase text-[10px] font-bold text-white ${
                          ord.paymentMethod === 'bkash'
                            ? 'bg-[#e2136e]'
                            : ord.paymentMethod === 'nagad'
                              ? 'bg-[#f15a24]'
                              : ord.paymentMethod === 'rocket'
                                ? 'bg-[#8c3494]'
                                : 'bg-[#0f7640]'
                        }`}
                      >
                        {ord.paymentMethod}
                      </span>
                      {['bkash', 'nagad', 'rocket'].includes(ord.paymentMethod) && (
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            ord.paymentStatus === 'paid'
                              ? 'bg-[#e8f5ee] text-[#0f7640]'
                              : ord.paymentStatus === 'failed'
                                ? 'bg-red-50 text-red-600'
                                : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {ord.paymentStatus === 'paid'
                            ? 'Verified'
                            : ord.paymentStatus === 'failed'
                              ? 'Rejected'
                              : 'Pending'}
                        </span>
                      )}
                    </div>
                    {ord.transactionId && (
                      <div className="font-mono text-[11px] text-slate-600">
                        TrxID: {ord.transactionId}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={ord.orderStatus}
                      onChange={async (e) => {
                        await adminUpdateOrderStatus(ord.id, e.target.value as OrderStatus);
                        notify('অর্ডারের অবস্থা আপডেট হয়েছে।', 'success');
                        await loadAll();
                      }}
                      className="px-2.5 py-1.5 rounded border border-slate-300 text-xs bg-white cursor-pointer"
                    >
                      <option value="pending">পেন্ডিং</option>
                      <option value="confirmed">নিশ্চিত</option>
                      <option value="shipped">শিপড</option>
                      <option value="delivered">ডেলিভার্ড</option>
                      <option value="cancelled">বাতিল</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOrder(ord);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#e8f5ee] text-[#0f7640] hover:bg-[#d5ecdf] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Order Details Popup Modal */}
          {selectedOrder && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
            >
              <div
                className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
                onClick={() => setSelectedOrder(null)}
                aria-hidden="true"
              />
              <div className="relative z-10 w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      Order Details
                      <span
                        className={`px-2 py-0.5 rounded-full uppercase text-[10px] font-bold text-white ${
                          selectedOrder.paymentMethod === 'bkash'
                            ? 'bg-[#e2136e]'
                            : selectedOrder.paymentMethod === 'nagad'
                              ? 'bg-[#f15a24]'
                              : selectedOrder.paymentMethod === 'rocket'
                                ? 'bg-[#8c3494]'
                                : 'bg-[#0f7640]'
                        }`}
                      >
                        {selectedOrder.paymentMethod}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      {selectedOrder.id} · {formatTimestamp(selectedOrder.createdAt)}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedOrder(null)}
                    aria-label="Close"
                    className="w-8 h-8 rounded-lg hover:bg-slate-200/70 flex items-center justify-center text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-5 overflow-y-auto text-sm">
                  {/* Payment Verification Box */}
                  <div
                    className={`rounded-xl border p-4 space-y-3 ${
                      selectedOrder.paymentMethod === 'bkash'
                        ? 'bg-[#fdf2f7] border-[#f7c6db]'
                        : selectedOrder.paymentMethod === 'nagad'
                          ? 'bg-[#fff5f0] border-[#ffd4bf]'
                          : selectedOrder.paymentMethod === 'rocket'
                            ? 'bg-[#faf2fb] border-[#e6c2eb]'
                            : 'bg-[#edf8f1] border-[#cce7d7]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        Payment: <span className="uppercase">{selectedOrder.paymentMethod}</span>
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          selectedOrder.paymentStatus === 'paid'
                            ? 'bg-[#0f7640] text-white'
                            : selectedOrder.paymentStatus === 'failed'
                              ? 'bg-red-600 text-white'
                              : 'bg-amber-500 text-white'
                        }`}
                      >
                        {selectedOrder.paymentStatus === 'paid'
                          ? 'Payment Verified (Paid)'
                          : selectedOrder.paymentStatus === 'failed'
                            ? 'Payment Rejected'
                            : selectedOrder.paymentStatus === 'pending_verification'
                              ? 'Pending Verification'
                              : 'Cash on Delivery'}
                      </span>
                    </div>

                    {selectedOrder.senderNumber && (
                      <div className="flex items-center justify-between text-xs bg-white/80 rounded-lg px-3 py-2 border border-white">
                        <span className="text-slate-600">Sender Number:</span>
                        <span className="font-bold font-mono text-slate-900">{selectedOrder.senderNumber}</span>
                      </div>
                    )}

                    {selectedOrder.transactionId && (
                      <div className="flex items-center justify-between gap-2 text-xs bg-white/80 rounded-lg px-3 py-2 border border-white">
                        <span className="text-slate-600">Transaction ID (TrxID):</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold font-mono text-slate-900">{selectedOrder.transactionId}</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (navigator.clipboard && selectedOrder.transactionId) {
                                void navigator.clipboard.writeText(selectedOrder.transactionId);
                                notify('TrxID copied!', 'success');
                              }
                            }}
                            className="p-1 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                            aria-label="Copy TrxID"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {selectedOrder.paymentScreenshot && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-700">Payment Screenshot:</p>
                        <a
                          href={selectedOrder.paymentScreenshot}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-lg overflow-hidden border border-slate-200 bg-white hover:opacity-95"
                        >
                          <img
                            src={selectedOrder.paymentScreenshot}
                            alt="Payment Screenshot"
                            className="w-full max-h-56 object-contain bg-slate-100"
                          />
                        </a>
                      </div>
                    )}

                    {['bkash', 'nagad', 'rocket'].includes(selectedOrder.paymentMethod) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {selectedOrder.paymentStatus !== 'paid' && (
                          <button
                            onClick={async () => {
                              await adminUpdateOrderStatus(selectedOrder.id, 'confirmed', 'paid');
                              setSelectedOrder({ ...selectedOrder, paymentStatus: 'paid', orderStatus: 'confirmed' });
                              notify('পেমেন্ট যাচাই সম্পন্ন (Paid & Confirmed)!', 'success');
                              await loadAll();
                            }}
                            className="flex-1 py-2 px-3 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-xs font-bold cursor-pointer"
                          >
                            ✓ Confirm Payment (Paid)
                          </button>
                        )}
                        {selectedOrder.paymentStatus !== 'failed' && (
                          <button
                            onClick={async () => {
                              await adminUpdateOrderStatus(selectedOrder.id, 'cancelled', 'failed');
                              setSelectedOrder({ ...selectedOrder, paymentStatus: 'failed', orderStatus: 'cancelled' });
                              notify('পেমেন্ট বাতিল করা হয়েছে।', 'info');
                              await loadAll();
                            }}
                            className="py-2 px-3 rounded-lg border border-red-300 bg-white text-red-600 hover:bg-red-50 text-xs font-bold cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Customer Info */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
                    <h4 className="font-bold text-slate-900 text-sm mb-2">Customer & Delivery</h4>
                    <p><span className="text-slate-500">Name:</span> <strong className="text-slate-900">{selectedOrder.customerName}</strong></p>
                    <p><span className="text-slate-500">Phone:</span> <strong className="text-slate-900 font-mono">{selectedOrder.customerPhone}</strong></p>
                    <p><span className="text-slate-500">Address:</span> <strong className="text-slate-900">{selectedOrder.shippingAddress}, {selectedOrder.city}</strong></p>
                    {selectedOrder.notes && (
                      <p><span className="text-slate-500">Notes:</span> <span className="text-slate-700">{selectedOrder.notes}</span></p>
                    )}
                  </div>

                  {/* Items */}
                  {selectedOrder.items && selectedOrder.items.length > 0 && (
                    <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                      <h4 className="font-bold text-slate-900 text-sm">Ordered Items ({selectedOrder.itemCount})</h4>
                      {selectedOrder.items.map((it, idx) => (
                        <div key={`${it.productId}-${idx}`} className="flex items-center justify-between gap-3 text-xs border-b border-slate-100 last:border-0 pb-2 last:pb-0">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{it.title}</p>
                            <p className="text-slate-500 tabular-nums">{it.quantity} × {formatBDT(it.price)}</p>
                          </div>
                          <span className="font-bold text-slate-900 tabular-nums shrink-0">
                            {formatBDT(it.price * it.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Totals */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-medium">{formatBDT(selectedOrder.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Delivery Fee</span>
                      <span className="tabular-nums font-medium">{selectedOrder.deliveryFee === 0 ? 'Free' : formatBDT(selectedOrder.deliveryFee)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                      <span>Total</span>
                      <span className="tabular-nums text-[#0f7640]">{formatBDT(selectedOrder.total)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-medium">ব্যবহারকারী</th>
                <th className="px-4 py-3 font-medium">ভূমিকা</th>
                <th className="px-4 py-3 font-medium">অ্যাকাউন্ট অবস্থা</th>
                <th className="px-4 py-3 font-medium">যাচাইকৃত বিক্রেতা</th>
                <th className="px-4 py-3 font-medium text-right">পদক্ষেপ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isVerified = Boolean(pubProfiles[u.uid]?.verifiedSeller);
                return (
                  <tr key={u.uid}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.displayName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">{ROLE_BN[u.role] || u.role}</td>
                    <td className="px-4 py-3">{u.status === 'active' ? 'সক্রিয়' : 'স্থগিত'}</td>
                    <td className="px-4 py-3">{isVerified ? 'হ্যাঁ' : 'না'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={async () => {
                          await adminUpdateUser(u.uid, { verifiedSeller: !isVerified });
                          await loadAll();
                        }}
                        className="text-xs font-medium text-[#0f7640] hover:underline cursor-pointer"
                      >
                        {isVerified ? 'ভেরিফিকেশন সরান' : 'বিক্রেতা যাচাই করুন'}
                      </button>
                      <button
                        onClick={async () => {
                          await adminUpdateUser(u.uid, {
                            status: u.status === 'active' ? 'suspended' : 'active',
                          });
                          await loadAll();
                        }}
                        className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                      >
                        {u.status === 'active' ? 'স্থগিত করুন' : 'সক্রিয় করুন'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'categories' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateCategory} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {editingCatId ? 'ক্যাটাগরি সম্পাদনা করুন' : 'নতুন ক্যাটাগরি যোগ করুন'}
              </h2>
              {editingCatId && (
                <button
                  type="button"
                  onClick={resetCategoryForm}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  বাতিল করুন
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-3 items-end">
              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-medium text-slate-700 mb-1">ক্যাটাগরির নাম *</label>
                <input required value={catName} onChange={(e) => setCatName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">বিভাগ</label>
                <select value={catSection} onChange={(e) => setCatSection(e.target.value as CategoryItem['section'])} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                  <option value="cars">গাড়ি</option>
                  <option value="bikes">বাইক</option>
                  <option value="properties">প্রপার্টি</option>
                  <option value="accessories">এক্সেসরিজ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">ক্রম</label>
                <input type="number" min={0} value={catOrder} onChange={(e) => setCatOrder(e.target.value)} className="w-20 px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums" />
              </div>
            </div>
            <input
              type="text"
              placeholder="সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="ক্যাটাগরি ছবির URL (ঐচ্ছিক)"
                value={catImg}
                onChange={(e) => setCatImg(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0f7640] text-[#0f7640] hover:bg-[#edf8f1] text-xs font-semibold cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                {uploadingField === 'category' ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingField === 'category'}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleLocalUpload(f, 'category', setCatImg);
                  }}
                />
              </label>
              {catImg && (
                <div className="relative shrink-0">
                  <img src={catImg} alt="ক্যাটাগরি প্রিভিউ" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                  <button
                    type="button"
                    onClick={() => setCatImg('')}
                    aria-label="ছবি সরান"
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-600 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catActive}
                  onChange={(e) => setCatActive(e.target.checked)}
                />
                সক্রিয় ক্যাটাগরি (সাইটে দেখাবে)
              </label>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer">
                {editingCatId ? 'আপডেট করুন' : 'ক্যাটাগরি যোগ করুন'}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 font-medium">ছবি</th>
                  <th className="px-4 py-3 font-medium">নাম</th>
                  <th className="px-4 py-3 font-medium">বিভাগ</th>
                  <th className="px-4 py-3 font-medium">অবস্থা</th>
                  <th className="px-4 py-3 font-medium">ক্রম</th>
                  <th className="px-4 py-3 font-medium text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="px-4 py-2.5">
                      {cat.image ? (
                        <img src={cat.image} alt={cat.name} className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-[10px] text-slate-400">
                          নেই
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{cat.name}</p>
                      {cat.description && (
                        <p className="text-xs text-slate-500 line-clamp-1">{cat.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">{SECTION_BN[cat.section] || cat.section}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${cat.active ? 'bg-[#edf8f1] text-[#0f7640]' : 'bg-slate-100 text-slate-500'}`}>
                        {cat.active ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{cat.sortOrder}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                      <button
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setCatName(cat.name);
                          setCatSection(cat.section);
                          setCatOrder(String(cat.sortOrder ?? 1));
                          setCatDesc(cat.description || '');
                          setCatImg(cat.image || '');
                          setCatActive(cat.active);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-[#0f7640] text-xs font-medium hover:underline cursor-pointer"
                      >
                        সম্পাদনা
                      </button>
                      <button
                        onClick={async () => {
                          await deleteCategory(cat.id);
                          if (editingCatId === cat.id) resetCategoryForm();
                          await loadAll();
                        }}
                        className="text-red-600 text-xs font-medium hover:underline cursor-pointer"
                      >
                        মুছুন
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div key={rev.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {rev.authorName} · {rev.rating}/5 ·{' '}
                  <span className="text-slate-500 font-normal">
                    {rev.status === 'published' ? 'প্রকাশিত' : 'লুকানো'}
                  </span>
                </p>
                <p className="text-sm text-slate-700 mt-1">{rev.comment}</p>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <button
                  onClick={async () => {
                    await adminUpdateReview(rev.id, { verified: !rev.verified });
                    await loadAll();
                  }}
                  className="text-[#0f7640] hover:underline cursor-pointer"
                >
                  {rev.verified ? 'ভেরিফায়েড সরান' : 'ভেরিফায়েড চিহ্নিত করুন'}
                </button>
                <button
                  onClick={async () => {
                    await adminUpdateReview(rev.id, { status: rev.status === 'published' ? 'hidden' : 'published' });
                    await loadAll();
                  }}
                  className="text-slate-600 hover:underline cursor-pointer"
                >
                  {rev.status === 'published' ? 'লুকান' : 'প্রকাশ করুন'}
                </button>
                <button
                  onClick={async () => {
                    await adminDeleteReview(rev.id);
                    await loadAll();
                  }}
                  className="text-red-600 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'videos' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveVideo} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {editingVideoId ? 'ভিডিও সম্পাদনা করুন' : 'নতুন রিভিউ / ওয়াকঅ্যারাউন্ড ভিডিও যোগ করুন'}
              </h2>
              {editingVideoId && (
                <button
                  type="button"
                  onClick={resetVideoForm}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  বাতিল করুন
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                required
                placeholder="ভিডিওর শিরোনাম *"
                value={vidTitle}
                onChange={(e) => setVidTitle(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm md:col-span-2"
              />
              <select
                value={vidCategory}
                onChange={(e) => setVidCategory(e.target.value as VideoRecord['category'])}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="cars">গাড়ি রিভিউ</option>
                <option value="bikes">বাইক রিভিউ</option>
                <option value="properties">প্রপার্টি ট্যুর</option>
                <option value="accessories">এক্সেসরিজ গাইড</option>
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                placeholder="YouTube ভিডিও URL (ঐচ্ছিক)"
                value={vidUrl}
                onChange={(e) => setVidUrl(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm md:col-span-2"
              />
              <input
                placeholder="সময়কাল (যেমন: ০৮:৪৫)"
                value={vidDuration}
                onChange={(e) => setVidDuration(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 flex flex-wrap items-center gap-2">
                <input
                  required
                  placeholder="থাম্বনেইল ছবির URL *"
                  value={vidThumb}
                  onChange={(e) => setVidThumb(e.target.value)}
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0f7640] text-[#0f7640] hover:bg-[#edf8f1] text-xs font-semibold cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingField === 'video' ? 'আপলোড...' : 'আপলোড'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={uploadingField === 'video'}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handleLocalUpload(f, 'video', setVidThumb);
                    }}
                  />
                </label>
              </div>
              <input
                placeholder="ভিউ সংখ্যা (যেমন: ১২.৪ হাজার)"
                value={vidViews}
                onChange={(e) => setVidViews(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="ভিডিওর সংক্ষিপ্ত বিবরণ *"
              value={vidSummary}
              onChange={(e) => setVidSummary(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <textarea
              rows={2}
              placeholder="মূল পয়েন্টগুলো (প্রতি লাইনে একটি করে, সর্বোচ্চ ৬টি)"
              value={vidHighlights}
              onChange={(e) => setVidHighlights(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={vidFeatured}
                  onChange={(e) => setVidFeatured(e.target.checked)}
                />
                ফিচার্ড ভিডিও হিসেবে দেখান
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editingVideoId ? 'আপডেট করুন' : 'ভিডিও যোগ করুন'}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {videos.map((vid) => (
              <div
                key={vid.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {vid.title}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      · {SECTION_BN[vid.category] || vid.category}
                      {vid.duration ? ` · ${vid.duration}` : ''}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-1">{vid.summary}</p>
                  <div className="flex flex-wrap gap-2 mt-1.5 text-[11px]">
                    <span className={`px-2 py-0.5 rounded font-medium ${vid.active ? 'bg-[#edf8f1] text-[#0f7640]' : 'bg-slate-100 text-slate-600'}`}>
                      {vid.active ? 'প্রকাশিত' : 'লুকানো'}
                    </span>
                    {vid.featured && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                        ফিচার্ড
                      </span>
                    )}
                    {vid.videoUrl && (
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-medium">
                        ভিডিও লিংক যুক্ত
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-medium shrink-0">
                  <button
                    onClick={() => startEditVideo(vid)}
                    className="text-[#0f7640] hover:underline cursor-pointer"
                  >
                    এডিট
                  </button>
                  <button
                    onClick={async () => {
                      await saveVideo({
                        ...vid,
                        active: !vid.active,
                      });
                      await loadAll();
                    }}
                    className="text-slate-600 hover:underline cursor-pointer"
                  >
                    {vid.active ? 'লুকান' : 'প্রকাশ করুন'}
                  </button>
                  <button
                    onClick={async () => {
                      await deleteVideo(vid.id);
                      notify('ভিডিও মুছে ফেলা হয়েছে।', 'info');
                      await loadAll();
                    }}
                    className="text-red-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'inquiries' && (
        <div className="space-y-3">
          {inquiries.map((inq) => (
            <div key={inq.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {inq.name} {inq.email && <span className="text-slate-500 font-normal">· {inq.email}</span>}{' '}
                  {inq.phone && <span className="text-slate-500 font-normal">· {inq.phone}</span>}
                </p>
                <p className="text-sm text-slate-700 mt-1">{inq.message}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100">
                  {inq.status === 'resolved' ? 'সমাধান হয়েছে' : inq.status === 'read' ? 'পঠিত' : 'নতুন'}
                </span>
                {inq.status !== 'resolved' && (
                  <button
                    onClick={async () => {
                      await updateInquiryStatus(inq.id, 'resolved');
                      await loadAll();
                    }}
                    className="text-xs font-medium text-[#0f7640] hover:underline cursor-pointer"
                  >
                    সমাধান করুন
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">মোট সক্রিয় অর্ডার মূল্য</p>
              <p className="text-2xl font-bold text-[#0c2317] mt-1 tabular-nums">{formatBDT(totalOrderValue)}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">ডেলিভার্ড অর্ডার রাজস্ব</p>
              <p className="text-2xl font-bold text-[#0f7640] mt-1 tabular-nums">{formatBDT(deliveredRevenue)}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs text-slate-500">মোট প্রকাশিত রিভিউ</p>
              <p className="text-2xl font-bold text-[#e58524] mt-1 tabular-nums">
                {reviews.filter((r) => r.status === 'published').length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">ক্যাটাগরি অনুযায়ী পণ্যের হিসাব</h2>
              <div className="space-y-3 text-sm">
                {[
                  { label: 'গাড়ি', count: listings.filter((l) => l.category === 'cars').length },
                  { label: 'বাইক', count: listings.filter((l) => l.category === 'bikes').length },
                  { label: 'প্রপার্টি', count: listings.filter((l) => l.category === 'properties').length },
                  { label: 'এক্সেসরিজ', count: accessories.length },
                  { label: 'রিভিউ ও ওয়াকঅ্যারাউন্ড ভিডিও', count: videos.length },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-b-0">
                    <span className="text-slate-600">{row.label}</span>
                    <span className="font-bold text-slate-900 tabular-nums">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">বিজ্ঞাপনের অবস্থা সারাংশ</h2>
              <div className="space-y-3 text-sm">
                {[
                  { label: 'অনুমোদিত লাইভ', count: approvedCount, color: 'text-[#0f7640]' },
                  { label: 'অনুমোদনের অপেক্ষায়', count: pendingCount, color: 'text-amber-700' },
                  { label: 'বিক্রি হয়ে গেছে', count: soldCount, color: 'text-slate-700' },
                  { label: 'বাতিলকৃত', count: rejectedCount, color: 'text-red-600' },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-b-0">
                    <span className="text-slate-600">{row.label}</span>
                    <span className={`font-bold tabular-nums ${row.color}`}>{row.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-6 max-w-2xl space-y-4">
          <h2 className="text-base font-semibold text-slate-900">মার্কেটপ্লেস যোগাযোগ সেটিংস</h2>
          <p className="text-xs text-slate-500">
            আপনার আসল হোয়াটসঅ্যাপ নম্বর, ইমেইল, ফোন এবং সোশ্যাল লিংক সেট করুন। ফাঁকা রাখলে সেগুলো লুকানো থাকবে।
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">হোয়াটসঅ্যাপ নম্বর</label>
              <input value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="8801XXXXXXXXX" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">সাপোর্ট ফোন</label>
              <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+880..." className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">সাপোর্ট ইমেইল</label>
            <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="contact@yourdomain.com" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">অফিসের ঠিকানা *</label>
            <input required value={officeAddress} onChange={(e) => setOfficeAddress(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input placeholder="Facebook URL" value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input placeholder="Instagram URL" value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input placeholder="YouTube URL" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input placeholder="TikTok URL" value={tiktokUrl} onChange={(e) => setTiktokUrl(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            <input placeholder="LinkedIn URL" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm sm:col-span-2" />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer">
            সেটিংস সংরক্ষণ করুন
          </button>
        </form>
      )}
    </div>
  );
};
