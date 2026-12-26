import React, { useEffect, useState, useCallback } from 'react';
import {
  BadgeCheck,
  BarChart3,
  Bell,
  Check,
  Copy,
  Database,
  Eye,
  HelpCircle,
  Layers,
  MessageSquare,
  Package,
  Plus,
  Search,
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
  createVideoUploadSession,
  DbStatusInfo,
  deleteAccessory,
  deleteCategory,
  deleteListing,
  deleteVideo,
  disconnectYouTubeChannel,
  fetchAccessories,
  updateSellerAccessory,
  fetchAllInquiriesAdmin,
  fetchAllListingsAdmin,
  fetchAllOrdersAdmin,
  fetchAllPublicProfiles,
  fetchAllUsersAdmin,
  fetchCategories,
  fetchMediaStatus,
  fetchPublishedReviews,
  fetchVideos,
  getYouTubeConnectUrl,
  MediaStatusInfo,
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
import { AdminFaqManager } from '../components/AdminFaqManager';

type AdminTab =
  | 'overview'
  | 'listings'
  | 'accessories'
  | 'orders'
  | 'users'
  | 'categories'
  | 'reviews'
  | 'videos'
  | 'faqs'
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
  const [vidPrivacy, setVidPrivacy] = useState<'unlisted' | 'public' | 'private'>('unlisted');
  const [mediaStatus, setMediaStatus] = useState<MediaStatusInfo | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoUploadPct, setVideoUploadPct] = useState(0);
  const [ytBusy, setYtBusy] = useState(false);
  const [videoToDelete, setVideoToDelete] = useState<VideoRecord | null>(null);
  const [deletingVideo, setDeletingVideo] = useState(false);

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
  const [bkashNumber, setBkashNumber] = useState('');
  const [nagadNumber, setNagadNumber] = useState('');
  const [rocketNumber, setRocketNumber] = useState('');
  const [officeAddress, setOfficeAddress] = useState(DEFAULT_OFFICE_ADDRESS);
  const [facebookUrl, setFacebookUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [listingFilter, setListingFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'sold'>('all');
  const [userFilter, setUserFilter] = useState<'all' | 'applicants' | 'seller' | 'customer' | 'admin'>('all');
  const [adminQuery, setAdminQuery] = useState('');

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
      fetchMediaStatus()
        .then((ms) => setMediaStatus(ms))
        .catch(() => setMediaStatus(null));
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
    setBkashNumber(settings.bkashNumber || '');
    setNagadNumber(settings.nagadNumber || '');
    setRocketNumber(settings.rocketNumber || '');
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
    const cleanVideoUrl = vidUrl.trim();
    if (!cleanVideoUrl || !/^https?:\/\//i.test(cleanVideoUrl)) {
      notify('আগে YouTube ভিডিও আপলোড করুন অথবা একটি সঠিক YouTube ভিডিও লিংক দিন।', 'error');
      return;
    }
    try {
      await saveVideo({
        id: editingVideoId || undefined,
        category: vidCategory,
        title: vidTitle,
        summary: vidSummary,
        videoUrl: cleanVideoUrl,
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
        bkashNumber,
        nagadNumber,
        rocketNumber,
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
  const applicantsCount = users.filter((u) => u.sellerApplicationStatus === 'pending').length;
  const pendingPaymentsCount = orders.filter((o) => o.paymentStatus === 'pending_verification').length;
  const pendingAccessoriesCount = accessories.filter((a) => !a.active).length;
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const totalPendingUpdates =
    applicantsCount + pendingCount + pendingPaymentsCount + pendingAccessoriesCount + newInquiriesCount;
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
    { id: 'faqs', label: 'FAQ', icon: HelpCircle },
    { id: 'reviews', label: 'রিভিউ', icon: Star },
    { id: 'inquiries', label: 'বার্তাসমূহ', icon: MessageSquare },
    { id: 'reports', label: 'রিপোর্ট', icon: BarChart3 },
    { id: 'settings', label: 'সেটিংস', icon: Settings },
  ];

  const handleConnectYouTube = async () => {
    setYtBusy(true);
    try {
      const { authUrl } = await getYouTubeConnectUrl();
      window.location.href = authUrl;
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setYtBusy(false);
    }
  };

  const handleDisconnectYouTube = async () => {
    setYtBusy(true);
    try {
      await disconnectYouTubeChannel();
      notify('YouTube চ্যানেল ডিসকানেক্ট করা হয়েছে।', 'info');
      const ms = await fetchMediaStatus().catch(() => null);
      setMediaStatus(ms);
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setYtBusy(false);
    }
  };

  const handleDirectVideoUpload = async (file: File | undefined) => {
    if (!file) return;
    const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'];
    if (!allowed.includes(file.type)) {
      notify('শুধুমাত্র MP4, WebM, MOV বা MKV ভিডিও আপলোড করা যাবে।', 'error');
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      notify('ভিডিওর সাইজ সর্বোচ্চ ৫০০ MB হতে পারবে।', 'error');
      return;
    }
    let effectiveTitle = vidTitle.trim();
    if (effectiveTitle.length < 3) {
      effectiveTitle = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 100);
      if (effectiveTitle.length < 3) {
        effectiveTitle = 'CarNhomes Video';
      }
      setVidTitle(effectiveTitle);
    }

    setUploadingVideo(true);
    setVideoUploadPct(5);
    try {
      const session = await createVideoUploadSession({
        title: effectiveTitle,
        description: vidSummary.trim() || undefined,
        filename: file.name,
        mimeType: file.type,
        fileSize: file.size,
        privacyStatus: vidPrivacy,
      });

      const uploadedUrl = await new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(session.method, session.uploadUrl, true);
        Object.entries(session.headers || {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setVideoUploadPct(Math.max(5, Math.min(99, Math.round((ev.loaded / ev.total) * 100))));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            if (session.provider === 'youtube') {
              try {
                const parsed = JSON.parse(xhr.responseText || '{}') as { id?: string };
                if (parsed.id) {
                  resolve(`https://www.youtube.com/watch?v=${parsed.id}`);
                  return;
                }
              } catch {
                // fallback below
              }
              resolve('');
            } else {
              resolve(session.publicUrl || '');
            }
          } else {
            reject(new Error(`Upload failed (${xhr.status}).`));
          }
        };
        xhr.onerror = () => reject(new Error('Network error during video upload.'));
        xhr.send(file);
      });

      if (uploadedUrl) {
        setVidUrl(uploadedUrl);
        // Auto-set YouTube thumbnail when uploading to YouTube
        let thumbUrl = vidThumb;
        const ytMatch = uploadedUrl.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
        if (ytMatch?.[1]) {
          thumbUrl = `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
          setVidThumb(thumbUrl);
        }

        // Auto-save to MongoDB so it shows immediately on the website!
        if (!editingVideoId) {
          const savedId = await saveVideo({
            category: vidCategory,
            title: effectiveTitle,
            summary: vidSummary.trim() || `${effectiveTitle} — Uploaded via CarNhomes Admin Dashboard.`,
            videoUrl: uploadedUrl,
            thumbnail: thumbUrl || STUDIO_IMAGES.carSuvRed,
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
          setEditingVideoId(savedId);
          await loadAll();
        }
      }
      setVideoUploadPct(100);
      notify(
        session.provider === 'youtube'
          ? 'ভিডিও YouTube-এ আপলোড হয়ে ওয়েবসাইটে লাইভ যুক্ত হয়েছে!'
          : 'ভিডিও AWS S3-তে আপলোড হয়ে ওয়েবসাইটে লাইভ যুক্ত হয়েছে!',
        'success'
      );
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setUploadingVideo(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Modern Dark Forest Admin Header Banner — Full Image Visible (Top on Mobile, Right on Desktop) */}
      <div className="overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#04170d] via-[#072616] to-[#0b3a22] text-white shadow-lg border border-emerald-900/60">
        <div className="flex flex-col-reverse lg:grid lg:grid-cols-12 lg:items-center">
          {/* Text & Stats Panel (Bottom on Mobile, Left on Desktop) */}
          <div className="lg:col-span-5 p-4 sm:p-6 lg:p-8 flex flex-col justify-center gap-4 min-w-0">
            <div className="flex items-start gap-3 min-w-0">
              {profile?.photoURL || profile?.sellerPhoto ? (
                <img
                  src={profile.photoURL || profile.sellerPhoto}
                  alt={profile.displayName || 'Admin'}
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl object-cover border-2 border-emerald-300/40 shrink-0 bg-white"
                />
              ) : (
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-emerald-500/20 border border-emerald-300/30 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5 sm:w-5.5 sm:h-5.5 text-amber-300" />
                </div>
              )}
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-100 text-[10.5px] sm:text-[11px] font-semibold mb-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
                  প্রশাসন · Admin Control Center
                </span>
                <h1 className="text-xl sm:text-2xl xl:text-3xl font-bold leading-tight">
                  কারএনহোমস অ্যাডমিন ড্যাশবোর্ড
                </h1>
                <p className="text-xs sm:text-sm text-emerald-50/85 mt-1.5 leading-relaxed">
                  বিজ্ঞাপন ও এক্সেসরিজ অনুমোদন, পেমেন্ট ভেরিফিকেশন, অর্ডার পরিচালনা, রিভিউ মডারেশন ও সেটিংস নিয়ন্ত্রণ করুন।
                </p>
              </div>
            </div>

            {/* Quick glass stat pills */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] sm:text-xs font-semibold text-white">
                <Check className="w-3 h-3 text-emerald-300" />
                {approvedCount} লাইভ
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] sm:text-xs font-semibold text-white">
                <ShoppingCart className="w-3 h-3 text-amber-300" />
                {orders.length} অর্ডার
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10.5px] sm:text-xs font-semibold text-white">
                <Users className="w-3 h-3 text-sky-300" />
                {sellersCount} বিক্রেতা
              </span>
            </div>

            {pendingCount > 0 && (
              <div>
                <button
                  onClick={() => {
                    setListingFilter('pending');
                    setTab('listings');
                  }}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#e58524] hover:bg-[#cf7215] text-white text-xs sm:text-sm font-bold shadow-md cursor-pointer whitespace-nowrap transition-colors"
                >
                  <BadgeCheck className="w-4 h-4 shrink-0" />
                  {pendingCount} টি অনুমোদনের অপেক্ষায়
                </button>
              </div>
            )}
          </div>

          {/* Full Uncropped Illustration (Top on Mobile, Right on Desktop) */}
          <div className="lg:col-span-7 bg-[#021208] flex items-center justify-center p-2 sm:p-3 lg:p-4">
            <img
              src="/admin-banner.jpg"
              alt="CarNhomes Admin Control Center"
              className="w-full h-auto rounded-xl lg:rounded-2xl object-contain block"
            />
          </div>
        </div>
      </div>

      {/* Live Pending Updates & Notifications Bar */}
      <div
        className={`rounded-2xl border p-3.5 sm:p-4 shadow-xs ${
          totalPendingUpdates > 0
            ? 'bg-gradient-to-r from-amber-50 via-orange-50/70 to-white border-amber-200'
            : 'bg-[#edf8f1] border-[#cce7d7]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                totalPendingUpdates > 0
                  ? 'bg-[#e58524] text-white shadow-xs'
                  : 'bg-[#0f7640] text-white'
              }`}
            >
              {totalPendingUpdates > 0 ? <Bell className="w-4 h-4" /> : <Check className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                {totalPendingUpdates > 0 ? (
                  <>
                    <span>নতুন আপডেট ও পেন্ডিং কাজ</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#e58524] text-white text-[10.5px] font-bold tabular-nums">
                      {totalPendingUpdates} টি
                    </span>
                  </>
                ) : (
                  <span className="text-[#0c5e33]">সব কাজ আপ-টু-ডেট — কোনো পেন্ডিং আপডেট নেই</span>
                )}
              </p>
              {totalPendingUpdates > 0 && (
                <p className="text-[11px] text-slate-600 mt-0.5">
                  যেকোনো নোটিফিকেশনে ক্লিক করলে সরাসরি সেই সেকশনে চলে যাবেন।
                </p>
              )}
            </div>
          </div>

          {totalPendingUpdates > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {applicantsCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setUserFilter('applicants');
                    setTab('users');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <Users className="w-3.5 h-3.5 text-[#e58524]" />
                  বিক্রেতা আবেদন ({applicantsCount})
                </button>
              )}
              {pendingCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setListingFilter('pending');
                    setTab('listings');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-emerald-300 text-[#0c5e33] hover:bg-[#edf8f1] text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <BadgeCheck className="w-3.5 h-3.5 text-[#0f7640]" />
                  পেন্ডিং বিজ্ঞাপন ({pendingCount})
                </button>
              )}
              {pendingPaymentsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-pink-300 text-[#b30f57] hover:bg-pink-50 text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-[#e2136e]" />
                  পেমেন্ট যাচাই ({pendingPaymentsCount})
                </button>
              )}
              {pendingAccessoriesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('accessories')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-purple-300 text-purple-800 hover:bg-purple-50 text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <Package className="w-3.5 h-3.5 text-purple-600" />
                  এক্সেসরিজ ({pendingAccessoriesCount})
                </button>
              )}
              {newInquiriesCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTab('inquiries')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-sky-300 text-sky-800 hover:bg-sky-50 text-[11px] font-bold cursor-pointer whitespace-nowrap shadow-2xs"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
                  নতুন বার্তা ({newInquiriesCount})
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Always-Visible Clickable 3x3 KPI Stat Cards (With Active Highlight) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {[
          { label: 'মোট ব্যবহারকারী', value: users.length, icon: Users, tone: 'bg-blue-50 text-blue-600', active: tab === 'users' && userFilter === 'all', onClick: () => { setUserFilter('all'); setTab('users'); } },
          { label: 'মোট বিক্রেতা', value: sellersCount, icon: BadgeCheck, tone: 'bg-indigo-50 text-indigo-600', active: tab === 'users' && userFilter === 'seller', onClick: () => { setUserFilter('seller'); setTab('users'); } },
          { label: 'মোট বিজ্ঞাপন', value: listings.length, icon: Layers, tone: 'bg-slate-100 text-slate-700', active: tab === 'listings' && listingFilter === 'all', onClick: () => { setListingFilter('all'); setTab('listings'); } },
          { label: 'অপেক্ষমাণ', value: pendingCount, icon: ShieldAlert, tone: 'bg-amber-50 text-amber-600', active: tab === 'listings' && listingFilter === 'pending', onClick: () => { setListingFilter('pending'); setTab('listings'); } },
          { label: 'অনুমোদিত লাইভ', value: approvedCount, icon: Check, tone: 'bg-[#e8f5ee] text-[#0f7640]', active: tab === 'listings' && listingFilter === 'approved', onClick: () => { setListingFilter('approved'); setTab('listings'); } },
          { label: 'বাতিলকৃত', value: rejectedCount, icon: X, tone: 'bg-red-50 text-red-600', active: tab === 'listings' && listingFilter === 'rejected', onClick: () => { setListingFilter('rejected'); setTab('listings'); } },
          { label: 'বিক্রি হয়ে গেছে', value: soldCount, icon: BarChart3, tone: 'bg-emerald-50 text-emerald-700', active: tab === 'listings' && listingFilter === 'sold', onClick: () => { setListingFilter('sold'); setTab('listings'); } },
          { label: 'মোট অর্ডার', value: orders.length, icon: ShoppingCart, tone: 'bg-orange-50 text-[#e58524]', active: tab === 'orders', onClick: () => setTab('orders') },
          { label: 'মোট এক্সেসরিজ', value: accessories.length, icon: Package, tone: 'bg-purple-50 text-purple-600', active: tab === 'accessories', onClick: () => setTab('accessories') },
        ].map((kpi) => {
          const Icon = kpi.icon;
  return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className={`relative text-left rounded-2xl border-2 p-3 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0f7640] ${
                kpi.active
                  ? 'bg-gradient-to-br from-[#edf8f1] to-white border-[#0f7640] shadow-md ring-2 ring-[#0f7640]/15 -translate-y-0.5'
                  : 'bg-white border-slate-200/90 hover:border-[#0f7640]/40 shadow-xs hover:shadow-md hover:-translate-y-0.5'
              }`}
            >
              {kpi.active && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#0f7640]" aria-hidden="true" />
              )}
              <span
                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  kpi.active ? 'bg-[#0f7640] text-white shadow-sm' : kpi.tone
                }`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </span>
              <div className="min-w-0">
                <p
                  className={`text-xl sm:text-2xl font-bold tabular-nums leading-none ${
                    kpi.active ? 'text-[#0c5e33]' : 'text-slate-900'
                  }`}
                >
                  {kpi.value}
                </p>
                <p
                  className={`text-[10.5px] sm:text-xs mt-1 truncate ${
                    kpi.active ? 'text-[#0f7640] font-bold' : 'text-slate-500 font-medium'
                  }`}
                >
                  {kpi.label}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Modern Wrapped Pill Tab Strip (Zero clipping on mobile & desktop) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-1.5 flex flex-wrap gap-1.5 shadow-xs">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
  return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                active
                  ? 'bg-[#0f7640] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading && <p className="text-sm text-slate-500 mb-4">মার্কেটপ্লেসের তথ্য সিঙ্ক হচ্ছে...</p>}

      {/* Global Search Bar for Admin Lists */}
      {['overview', 'listings', 'accessories', 'orders', 'users', 'videos'].includes(tab) && (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={adminQuery}
            onChange={(e) => setAdminQuery(e.target.value)}
            placeholder={
              tab === 'users'
                ? 'ব্যবহারকারী খুঁজুন (নাম, ইমেইল, ফোন, দোকান, শহর)...'
                : tab === 'orders'
                  ? 'অর্ডার খুঁজুন (অর্ডার আইডি, নাম, ফোন, TrxID, শহর)...'
                  : tab === 'videos'
                    ? 'ভিডিও খুঁজুন (শিরোনাম, বিবরণ, ক্যাটাগরি)...'
                    : tab === 'accessories'
                      ? 'এক্সেসরিজ খুঁজুন (নাম, SKU, ক্যাটাগরি)...'
                      : 'বিজ্ঞাপন খুঁজুন (শিরোনাম, বিক্রেতা, এলাকা, ক্যাটাগরি)...'
            }
            className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-white border border-slate-200 shadow-xs text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30 focus:border-[#0f7640]"
          />
          {adminQuery && (
            <button
              type="button"
              onClick={() => setAdminQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {tab === 'overview' && (() => {
        const q = adminQuery.trim().toLowerCase();
        const pendingOverview = listings.filter((l) => {
          if (l.status !== 'pending') return false;
          if (!q) return true;
          return `${l.title} ${l.sellerName} ${l.location} ${l.category} ${l.subCategory || ''}`.toLowerCase().includes(q);
        });
        return (
        <div className="space-y-6">
          <div className="space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              অনুমোদনের অপেক্ষায় থাকা বিজ্ঞাপন
            </h2>
            {pendingOverview.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">
                {q ? 'সার্চের সাথে কোনো অপেক্ষমাণ বিজ্ঞাপন মেলেনি।' : 'সকল বিজ্ঞাপন যাচাই করা হয়েছে।'}
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
                {pendingOverview
                  .slice(0, 6)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col justify-between gap-3 shadow-xs hover:shadow-md transition-shadow min-w-0"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="inline-block text-[9.5px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 whitespace-nowrap">
                            অপেক্ষমাণ
                          </span>
                          <span className="text-[11px] sm:text-xs font-bold text-[#0f7640] tabular-nums whitespace-nowrap">
                            {formatBDT(item.price)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug truncate">
                            {item.title}
                          </h3>
                          <p className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 truncate">
                            {item.sellerName} · {item.location}
                          </p>
                          <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                            {SECTION_BN[item.category] || item.category}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1 sm:gap-1.5 pt-2.5 border-t border-slate-100">
                        <button
                          onClick={async () => {
                            await adminUpdateListingStatus(item.id, { status: 'approved', sellerVerified: true });
                            notify('বিজ্ঞাপন অনুমোদন করে লাইভ করা হয়েছে!', 'success');
                            await loadAll();
                          }}
                          className="col-span-3 sm:col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[10.5px] sm:text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          ✓ অনুমোদন
                        </button>
                        <button
                          onClick={async () => {
                            await adminUpdateListingStatus(item.id, { status: 'rejected' });
                            notify('বিজ্ঞাপন বাতিল করা হয়েছে।', 'info');
                            await loadAll();
                          }}
                          className="col-span-2 sm:col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          বাতিল
                        </button>
                        <button
                          onClick={async () => {
                            await deleteListing(item.id);
                            notify('বিজ্ঞাপন মুছে ফেলা হয়েছে।', 'info');
                            await loadAll();
                          }}
                          className="col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          মুছুন
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
        );
      })()}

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
          {/* Unified Responsive Card Grid (2 per row mobile, 3 per row desktop) */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {listings
              .filter((l) => {
                if (listingFilter !== 'all' && l.status !== listingFilter) return false;
                const q = adminQuery.trim().toLowerCase();
                if (!q) return true;
                return `${l.title} ${l.sellerName} ${l.location} ${l.category} ${l.subCategory || ''}`.toLowerCase().includes(q);
              })
              .map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col justify-between gap-3 shadow-xs hover:shadow-md transition-shadow min-w-0"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <span
                        className={`inline-block text-[9.5px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full whitespace-nowrap ${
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
                      <span className="text-[11px] sm:text-xs font-bold text-[#0f7640] tabular-nums whitespace-nowrap">
                        {formatBDT(item.price)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug truncate">
                        {item.title}
                      </h3>
                      <p className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 truncate">
                        {item.sellerName} · {item.location}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5">
                        {SECTION_BN[item.category] || item.category}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1 sm:gap-1.5 pt-2.5 border-t border-slate-100">
                    {item.status === 'approved' ? (
                      <button
                        onClick={async () => {
                          await adminUpdateListingStatus(item.id, { status: 'sold' });
                          notify('বিজ্ঞাপনটি বিক্রি হয়ে গেছে হিসেবে চিহ্নিত হয়েছে।', 'success');
                          await loadAll();
                        }}
                        className="col-span-3 sm:col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] sm:text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        বিক্রিত করুন
                      </button>
                    ) : (
                      <button
                        onClick={async () => {
                          await adminUpdateListingStatus(item.id, { status: 'approved', sellerVerified: true });
                          notify('বিজ্ঞাপন অনুমোদন করে লাইভ করা হয়েছে!', 'success');
                          await loadAll();
                        }}
                        className="col-span-3 sm:col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[10.5px] sm:text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        ✓ অনুমোদন
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        await adminUpdateListingStatus(item.id, { status: 'rejected' });
                        notify('বিজ্ঞাপন বাতিল করা হয়েছে।', 'info');
                        await loadAll();
                      }}
                      className="col-span-2 sm:col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      বাতিল
                    </button>
                    <button
                      onClick={async () => {
                        await deleteListing(item.id);
                        notify('বিজ্ঞাপন মুছে ফেলা হয়েছে।', 'info');
                        await loadAll();
                      }}
                      className="col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      মুছুন
                    </button>
                  </div>
                </div>
              ))}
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
                  accept="image/*,.avif,.heic,.heif,.webp,.jpg,.jpeg,.jfif,.png,.gif,.bmp,.tif,.tiff"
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

          {/* Unified Responsive Card Grid for Accessories (2 per row mobile, 3 per row desktop) */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {accessories
              .filter((acc) => {
                const q = adminQuery.trim().toLowerCase();
                if (!q) return true;
                return `${acc.title} ${acc.sku} ${acc.category} ${acc.brand || ''}`.toLowerCase().includes(q);
              })
              .map((acc) => (
              <div
                key={acc.id}
                className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col justify-between gap-3 shadow-xs hover:shadow-md transition-shadow min-w-0"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-start justify-between gap-1.5">
                    <span
                      className={`inline-block px-1.5 sm:px-2 py-0.5 rounded-full text-[9.5px] sm:text-[11px] font-bold whitespace-nowrap ${
                        acc.active
                          ? 'bg-[#e8f5ee] text-[#0f7640]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {acc.active ? 'লাইভ' : 'অপেক্ষমাণ'}
                    </span>
                    <span className="text-[11px] sm:text-xs font-bold text-[#0f7640] tabular-nums whitespace-nowrap">
                      {formatBDT(acc.price)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 leading-snug truncate">
                      {acc.title}
                    </h3>
                    <p className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 font-mono truncate">
                      SKU: {acc.sku}
                    </p>
                    <p className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 tabular-nums">
                      Stock: <strong>{acc.stock}</strong>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1 sm:gap-1.5 pt-2.5 border-t border-slate-100">
                  <button
                    onClick={async () => {
                      await updateSellerAccessory(acc.id, { active: !acc.active });
                      notify(
                        acc.active
                          ? 'পণ্যটি স্টোর থেকে হাইড করা হয়েছে।'
                          : 'পণ্যটি অনুমোদন করে লাইভ করা হয়েছে!',
                        'success'
                      );
                      await loadAll();
                    }}
                    className={`col-span-2 py-1.5 sm:py-2 px-1.5 rounded-lg text-[10.5px] sm:text-xs font-bold cursor-pointer whitespace-nowrap ${
                      acc.active
                        ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-[#0f7640] text-white hover:bg-[#0c5e33]'
                    }`}
                  >
                    {acc.active ? 'হাইড' : '✓ অনুমোদন'}
                  </button>
                  <button
                    onClick={async () => {
                      await deleteAccessory(acc.id);
                      notify('পণ্যটি মুছে ফেলা হয়েছে।', 'info');
                      await loadAll();
                    }}
                    className="col-span-1 py-1.5 sm:py-2 px-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    মুছুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              এখনো কোনো অর্ডার পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
              {orders
                .filter((ord) => {
                  const q = adminQuery.trim().toLowerCase();
                  if (!q) return true;
                  return `${ord.id} ${ord.customerName} ${ord.customerPhone} ${ord.city} ${ord.transactionId || ''} ${ord.senderNumber || ''} ${ord.paymentMethod}`.toLowerCase().includes(q);
                })
                .map((ord) => {
                const methodClass =
                  ord.paymentMethod === 'bkash'
                    ? 'bg-[#e2136e] text-white'
                    : ord.paymentMethod === 'nagad'
                      ? 'bg-[#f15a24] text-white'
                      : ord.paymentMethod === 'rocket'
                        ? 'bg-[#8c3494] text-white'
                        : 'bg-[#0f7640] text-white';
                const statusSelectClass =
                  ord.orderStatus === 'delivered'
                    ? 'bg-[#edf8f1] border-[#b7e2c7] text-[#0c5e33]'
                    : ord.orderStatus === 'confirmed'
                      ? 'bg-blue-50 border-blue-200 text-blue-700'
                      : ord.orderStatus === 'shipped'
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        : ord.orderStatus === 'cancelled'
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : 'bg-amber-50 border-amber-200 text-amber-800';
  return (
                  <div
                    key={ord.id}
                    onClick={() => setSelectedOrder(ord)}
                    className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3.5 shadow-xs hover:shadow-md hover:border-[#0f7640]/35 transition-all cursor-pointer min-w-0"
                  >
                    <div className="space-y-2 sm:space-y-3 min-w-0">
                      {/* Top row: payment badges + total */}
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className={`px-1.5 sm:px-2.5 py-0.5 rounded-full uppercase text-[9.5px] sm:text-[10px] font-bold ${methodClass}`}>
                            {ord.paymentMethod}
                          </span>
                          {['bkash', 'nagad', 'rocket'].includes(ord.paymentMethod) && (
                            <span
                              className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                                ord.paymentStatus === 'paid'
                                  ? 'bg-[#e8f5ee] text-[#0f7640]'
                                  : ord.paymentStatus === 'failed'
                                    ? 'bg-red-50 text-red-600'
                                    : 'bg-amber-50 text-amber-700 border border-amber-200'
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
                        <div className="text-left sm:text-right shrink-0">
                          <p className="text-sm sm:text-base font-bold text-[#0f7640] tabular-nums leading-none">
                            {formatBDT(ord.total)}
                          </p>
                          <p className="text-[10px] sm:text-[10.5px] text-slate-400 mt-0.5 sm:mt-1">
                            {ord.itemCount || ord.items?.length || 1} টি পণ্য
                          </p>
                        </div>
                      </div>

                      {/* Customer info */}
                      <div className="bg-slate-50/80 rounded-xl border border-slate-100 p-2 sm:p-3 space-y-1 min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{ord.customerName}</p>
                        <p className="text-[10.5px] sm:text-xs text-slate-500 truncate">
                          {ord.customerPhone} · {ord.city}
                        </p>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 pt-1 sm:pt-1.5 border-t border-slate-200/70 text-[9.5px] sm:text-[10.5px] text-slate-400">
                          <span className="font-mono truncate">{ord.id}</span>
                          <span className="whitespace-nowrap shrink-0">{formatTimestamp(ord.createdAt)}</span>
                        </div>
                      </div>

                      {ord.transactionId && (
                        <div className="inline-flex max-w-full items-center gap-1 px-2 py-0.5 sm:py-1 rounded-lg bg-[#fdf2f7] border border-[#f7c6db] text-[9.5px] sm:text-[11px] font-mono font-semibold text-[#b30f57] truncate">
                          TrxID: {ord.transactionId}
                        </div>
                      )}
                    </div>

                    {/* Footer controls */}
                    <div
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2 pt-2 border-t border-slate-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        value={ord.orderStatus}
                        onChange={async (e) => {
                          await adminUpdateOrderStatus(ord.id, e.target.value as OrderStatus);
                          notify('অর্ডারের অবস্থা আপডেট হয়েছে।', 'success');
                          await loadAll();
                        }}
                        className={`w-full sm:flex-1 min-w-0 px-2 sm:px-2.5 py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold cursor-pointer focus:outline-none ${statusSelectClass}`}
                      >
                        <option value="pending">পেন্ডিং</option>
                        <option value="confirmed">নিশ্চিত</option>
                        <option value="shipped">শিপড</option>
                        <option value="delivered">ডেলিভার্ড</option>
                        <option value="cancelled">বাতিল</option>
                      </select>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrder(ord);
                        }}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[11px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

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

      {tab === 'users' && (() => {
        const getTs = (val: unknown): number => {
          if (!val) return 0;
          if (typeof val === 'string' || typeof val === 'number') return new Date(val).getTime() || 0;
          const maybe = val as { toMillis?: () => number; seconds?: number };
          if (typeof maybe.toMillis === 'function') return maybe.toMillis();
          if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
          return 0;
        };
        const qUser = adminQuery.trim().toLowerCase();
        const baseUsers = (
          userFilter === 'all'
            ? users
            : userFilter === 'applicants'
              ? users.filter((u) => u.sellerApplicationStatus === 'pending')
              : users.filter((u) => u.role === userFilter)
        ).filter((u) => {
          if (!qUser) return true;
          return `${u.displayName} ${u.email} ${u.phone || ''} ${u.businessName || ''} ${u.city || ''}`.toLowerCase().includes(qUser);
        });
        // Always pin pending seller applicants at the very top, then sort strictly newest createdAt first
        const filteredUsers = [...baseUsers].sort((a, b) => {
          const aPend = a.sellerApplicationStatus === 'pending' ? 1 : 0;
          const bPend = b.sellerApplicationStatus === 'pending' ? 1 : 0;
          if (aPend !== bPend) return bPend - aPend;
          if (aPend && bPend) {
            return getTs(b.sellerAppliedAt || b.createdAt) - getTs(a.sellerAppliedAt || a.createdAt);
          }
          return getTs(b.createdAt) - getTs(a.createdAt);
        });
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `সকল (${users.length})` },
                  { id: 'applicants', label: `আবেদনকারী (${applicantsCount})` },
                  { id: 'seller', label: `বিক্রেতা (${sellersCount})` },
                  { id: 'customer', label: `ক্রেতা (${users.filter((u) => u.role === 'customer').length})` },
                  { id: 'admin', label: `অ্যাডমিন (${users.filter((u) => u.role === 'admin').length})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    userFilter === f.id
                      ? f.id === 'applicants'
                        ? 'bg-[#e58524] text-white shadow-xs'
                        : 'bg-[#0f7640] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredUsers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                এই ফিল্টারে কোনো ব্যবহারকারী পাওয়া যায়নি।
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
                {filteredUsers.map((u) => {
                  const isVerified = Boolean(pubProfiles[u.uid]?.verifiedSeller);
                  const isPendingSeller = u.sellerApplicationStatus === 'pending';
                  const initials = (u.displayName || u.email || 'U').trim().charAt(0).toUpperCase();
                  return (
                    <div
                      key={u.uid}
                      className={`rounded-2xl border p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 shadow-xs hover:shadow-md transition-all min-w-0 ${
                        isPendingSeller
                          ? 'bg-amber-50/50 border-amber-300'
                          : 'bg-white border-slate-200 hover:border-[#0f7640]/35'
                      }`}
                    >
                      <div className="space-y-2 min-w-0">
                        {/* Avatar & Status */}
                        <div className="flex items-start justify-between gap-1.5">
                          {u.photoURL || u.sellerPhoto ? (
                            <a
                              href={u.photoURL || u.sellerPhoto}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0"
                              title="ছবি বড় করে দেখুন"
                            >
                              <img
                                src={u.photoURL || u.sellerPhoto}
                                alt={u.displayName}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200"
                              />
                            </a>
                          ) : (
                            <div
                              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                                u.role === 'admin'
                                  ? 'bg-[#0c2317] text-amber-300'
                                  : u.role === 'seller'
                                    ? 'bg-[#e8f5ee] text-[#0f7640]'
                                    : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {initials}
                            </div>
                          )}

                          <div className="flex flex-col items-end gap-1 min-w-0">
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-bold whitespace-nowrap ${
                                u.status === 'active'
                                  ? 'bg-[#edf8f1] text-[#0f7640]'
                                  : 'bg-red-50 text-red-600'
                              }`}
                            >
                              {u.status === 'active' ? 'সক্রিয়' : 'স্থগিত'}
                            </span>
                            {isVerified && (
                              <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-[#0f7640] whitespace-nowrap">
                                <BadgeCheck className="w-3 h-3" />
                                যাচাইকৃত
                              </span>
                            )}
                          </div>
                        </div>

                        {/* User Info */}
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 truncate">
                            {u.displayName}
                            {u.sellerAge ? (
                              <span className="text-[10px] font-normal text-slate-500 ml-1">
                                ({u.sellerAge})
                              </span>
                            ) : null}
                          </h3>
                          <p className="text-[10.5px] text-slate-500 truncate">{u.email}</p>
                          {u.businessName && (
                            <p className="text-[10.5px] font-medium text-slate-700 mt-1 truncate">
                              {u.businessName}
                            </p>
                          )}
                          {(u.phone || u.city) && (
                            <p className="text-[10px] text-slate-500 truncate">
                              {u.phone || ''}
                              {u.phone && u.city ? ' · ' : ''}
                              {u.city || ''}
                            </p>
                          )}
                          {(u.emailVerified || u.phoneVerified) && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {u.emailVerified && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9px] font-bold">
                                  Email ✓
                                </span>
                              )}
                              {u.phoneVerified && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-[9px] font-bold">
                                  Phone ✓
                                </span>
                              )}
                            </div>
                          )}
                          {isPendingSeller && (
                            <span className="inline-block mt-1 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9.5px] font-bold">
                              আবেদন অপেক্ষমাণ
                            </span>
                          )}
                          {u.address && isPendingSeller && (
                            <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-2">
                              ঠিকানা: {u.address}
                            </p>
                          )}
                        </div>

                        {/* Role Dropdown */}
                        <select
                          value={u.role}
                          onChange={async (e) => {
                            const nextRole = e.target.value as 'customer' | 'seller' | 'admin';
                            await adminUpdateUser(u.uid, {
                              role: nextRole,
                              ...(nextRole === 'seller'
                                ? { sellerApplicationStatus: 'approved', verifiedSeller: true }
                                : {}),
                            });
                            notify(`${u.displayName}-এর রোল আপডেট হয়েছে: ${ROLE_BN[nextRole]}`, 'success');
                            await loadAll();
                          }}
                          className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold cursor-pointer"
                        >
                          <option value="customer">ক্রেতা</option>
                          <option value="seller">বিক্রেতা</option>
                          <option value="admin">অ্যাডমিন</option>
                        </select>
                      </div>

                      {/* Actions */}
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        {isPendingSeller && (
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateUser(u.uid, {
                                  role: 'seller',
                                  verifiedSeller: true,
                                  sellerApplicationStatus: 'approved',
                                });
                                notify(`${u.displayName} এখন যাচাইকৃত বিক্রেতা!`, 'success');
                                await loadAll();
                              }}
                              className="py-1.5 px-1.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              ✓ অনুমোদন
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateUser(u.uid, { sellerApplicationStatus: 'rejected' });
                                notify('বিক্রেতা আবেদন বাতিল করা হয়েছে।', 'info');
                                await loadAll();
                              }}
                              className="py-1.5 px-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              বাতিল
                            </button>
                          </div>
                        )}

                        {!isPendingSeller && u.role === 'customer' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateUser(u.uid, {
                                role: 'seller',
                                verifiedSeller: true,
                                sellerApplicationStatus: 'approved',
                              });
                              notify(`${u.displayName}-কে বিক্রেতা বানানো হয়েছে!`, 'success');
                              await loadAll();
                            }}
                            className="w-full py-1.5 px-2 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-[10.5px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            বিক্রেতা বানান
                          </button>
                        )}

                        <div className="grid grid-cols-2 gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateUser(u.uid, { verifiedSeller: !isVerified });
                              await loadAll();
                            }}
                            className="py-1 px-1 rounded-lg bg-[#edf8f1] hover:bg-[#daf0e2] text-[#0f7640] text-[10px] font-semibold cursor-pointer truncate"
                          >
                            {isVerified ? 'আনভেরিফাই' : 'যাচাই'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await adminUpdateUser(u.uid, {
                                status: u.status === 'active' ? 'suspended' : 'active',
                              });
                              await loadAll();
                            }}
                            className="py-1 px-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-semibold cursor-pointer truncate"
                          >
                            {u.status === 'active' ? 'স্থগিত' : 'সক্রিয়'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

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
                  accept="image/*,.avif,.heic,.heif,.webp,.jpg,.jpeg,.jfif,.png,.gif,.bmp,.tif,.tiff"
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
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col justify-between gap-3 shadow-xs hover:shadow-md transition-shadow min-w-0"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10.5px] sm:text-xs font-bold whitespace-nowrap">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {rev.rating}/5
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10.5px] font-bold whitespace-nowrap ${
                      rev.status === 'published'
                        ? 'bg-[#edf8f1] text-[#0f7640]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {rev.status === 'published' ? 'প্রকাশিত' : 'লুকানো'}
                  </span>
                </div>

                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {rev.authorName}
                  </p>
                  {rev.verified && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0f7640] mt-0.5">
                      <BadgeCheck className="w-3 h-3" />
                      ভেরিফায়েড
                    </span>
                  )}
                  <p className="text-[11px] sm:text-xs text-slate-600 mt-1.5 leading-relaxed line-clamp-4">
                    {rev.comment}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2.5 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-1 min-w-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await adminUpdateReview(rev.id, { verified: !rev.verified });
                      await loadAll();
                    }}
                    className="px-2 py-1 rounded-lg bg-[#edf8f1] hover:bg-[#daf0e2] text-[#0f7640] text-[10px] sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {rev.verified ? 'আনভেরিফাই' : 'ভেরিফাই'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminUpdateReview(rev.id, { status: rev.status === 'published' ? 'hidden' : 'published' });
                      await loadAll();
                    }}
                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {rev.status === 'published' ? 'লুকান' : 'প্রকাশ'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminDeleteReview(rev.id);
                    await loadAll();
                  }}
                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer shrink-0"
                  aria-label="মুছুন"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'videos' && (
        <div className="space-y-6">
          {/* Media Storage & YouTube Channel Connection Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1.5 min-w-0">
              <h3 className="text-sm font-bold text-slate-900">মিডিয়া স্টোরেজ ও YouTube চ্যানেল কানেকশন</h3>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  Image: {mediaStatus?.image.activeProvider?.toUpperCase() || 'MONGO'}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                  Video: {mediaStatus?.video.activeProvider?.toUpperCase() || 'YOUTUBE'}
                </span>
                {mediaStatus?.video.providers.youtube.connected ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e8f5ee] text-[#0f7640] border border-[#b7e2c7]">
                    <Check className="w-3 h-3" />
                    Connected: {mediaStatus.video.providers.youtube.channelTitle}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    YouTube কানেক্ট করা নেই
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                <code>server/.env</code>-এ <code>IMAGE_STORAGE_PROVIDER</code> (imgbb/s3/mongo) এবং <code>VIDEO_STORAGE_PROVIDER</code> (youtube/s3) বদলালেই সিস্টেম অটোমেটিক পরিবর্তিত হবে।
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {mediaStatus?.video.providers.youtube.connected ? (
                <button
                  type="button"
                  disabled={ytBusy}
                  onClick={() => void handleDisconnectYouTube()}
                  className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  Disconnect YouTube
                </button>
              ) : (
                <button
                  type="button"
                  disabled={ytBusy}
                  onClick={() => void handleConnectYouTube()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  {ytBusy ? 'সংযোগ হচ্ছে...' : 'Connect YouTube Channel'}
                </button>
              )}
            </div>
          </div>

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
            <div className="flex flex-wrap items-center gap-2">
              <input
                required
                type="url"
                placeholder="YouTube ভিডিও URL * (সরাসরি আপলোড করলে অটো বসবে)"
                value={vidUrl}
                onChange={(e) => setVidUrl(e.target.value)}
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <select
                value={vidPrivacy}
                onChange={(e) => setVidPrivacy(e.target.value as 'unlisted' | 'public' | 'private')}
                className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                title="YouTube Privacy"
              >
                <option value="unlisted">Unlisted</option>
                <option value="public">Public</option>
                <option value="private">Private</option>
              </select>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                {uploadingVideo ? `${videoUploadPct}%` : 'Upload Video'}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/x-matroska"
                  className="hidden"
                  disabled={uploadingVideo}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleDirectVideoUpload(f);
                  }}
                />
              </label>
            </div>
            {uploadingVideo && (
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#0f7640] h-full transition-all duration-300"
                  style={{ width: `${videoUploadPct}%` }}
                />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                placeholder="সময়কাল (যেমন: ০৮:৪৫)"
                value={vidDuration}
                onChange={(e) => setVidDuration(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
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
                disabled={uploadingVideo || !vidUrl.trim()}
                title={!vidUrl.trim() ? 'আগে ভিডিও আপলোড করুন বা YouTube লিংক দিন' : undefined}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                {editingVideoId ? 'আপডেট করুন' : 'ভিডিও যোগ করুন'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {videos
              .filter((vid) => {
                const q = adminQuery.trim().toLowerCase();
                if (!q) return true;
                return `${vid.title} ${vid.summary} ${vid.category}`.toLowerCase().includes(q);
              })
              .map((vid) => (
              <div
                key={vid.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-shadow min-w-0"
              >
                <div className="relative aspect-video bg-slate-100 overflow-hidden">
                  {vid.thumbnail ? (
                    <img
                      src={vid.thumbnail}
                      alt={vid.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Video className="w-7 h-7" />
                    </div>
                  )}
                  {vid.duration && (
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-semibold">
                      {vid.duration}
                    </span>
                  )}
                  <span
                    className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[9.5px] sm:text-[10.5px] font-bold ${
                      vid.active ? 'bg-[#0f7640] text-white' : 'bg-slate-700 text-white'
                    }`}
                  >
                    {vid.active ? 'প্রকাশিত' : 'লুকানো'}
                  </span>
                </div>

                <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5 min-w-0">
                  <div className="min-w-0">
                    <p className="text-[10.5px] text-slate-500 font-medium truncate">
                      {SECTION_BN[vid.category] || vid.category}
                      {vid.viewsLabel ? ` · ${vid.viewsLabel}` : ''}
                    </p>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 leading-snug line-clamp-2">
                      {vid.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                      {vid.summary}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2 text-[10px]">
                      {vid.featured && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                          ফিচার্ড
                        </span>
                      )}
                      {vid.videoUrl && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-medium">
                          ভিডিও লিংক
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => startEditVideo(vid)}
                        className="px-2 py-1 rounded-lg bg-[#edf8f1] hover:bg-[#daf0e2] text-[#0f7640] text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        এডিট
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await saveVideo({
                            ...vid,
                            active: !vid.active,
                          });
                          await loadAll();
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {vid.active ? 'লুকান' : 'প্রকাশ'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVideoToDelete(vid)}
                      className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer shrink-0"
                      aria-label="মুছুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Delete Video Confirmation Modal (Website only vs Website + YouTube) */}
          {videoToDelete && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
              <div
                className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
                onClick={() => !deletingVideo && setVideoToDelete(null)}
                aria-hidden="true"
              />
              <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">ভিডিও মুছে ফেলবেন?</h3>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{videoToDelete.title}</p>
                  </div>
                  <button
                    type="button"
                    disabled={deletingVideo}
                    onClick={() => setVideoToDelete(null)}
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {videoToDelete.videoUrl && /youtu\.?be/.test(videoToDelete.videoUrl)
                    ? 'আপনি কি শুধু ওয়েবসাইট থেকে মুছবেন, নাকি আপনার YouTube চ্যানেল থেকেও স্থায়ীভাবে মুছে ফেলতে চান?'
                    : 'এই ভিডিওটি আপনার ওয়েবসাইট থেকে মুছে ফেলা হবে।'}
                </p>

                <div className="flex flex-col gap-2 pt-1">
                  {videoToDelete.videoUrl && /youtu\.?be/.test(videoToDelete.videoUrl) && (
                    <button
                      type="button"
                      disabled={deletingVideo}
                      onClick={async () => {
                        setDeletingVideo(true);
                        try {
                          const res = await deleteVideo(videoToDelete.id, true);
                          if (res.youtubeDeleted) {
                            notify('ভিডিও ওয়েবসাইট ও YouTube চ্যানেল দুজায়গা থেকেই মুছে ফেলা হয়েছে!', 'success');
                          } else {
                            notify(
                              `ওয়েবসাইট থেকে মুছে ফেলা হয়েছে, কিন্তু YouTube থেকে ডিলিট হয়নি (${res.youtubeError || 'অনুমতি প্রয়োজন — Disconnect করে আবার Connect YouTube করুন'})।`,
                              'info'
                            );
                          }
                          setVideoToDelete(null);
                          await loadAll();
                        } catch (err) {
                          notify(parseFirestoreError(err), 'error');
                        } finally {
                          setDeletingVideo(false);
                        }
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                    >
                      {deletingVideo ? 'মুছে ফেলা হচ্ছে...' : 'ওয়েবসাইট ও YouTube থেকে মুছুন'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={deletingVideo}
                    onClick={async () => {
                      setDeletingVideo(true);
                      try {
                        await deleteVideo(videoToDelete.id, false);
                        notify('ভিডিও শুধু ওয়েবসাইট থেকে মুছে ফেলা হয়েছে (YouTube-এ থেকে যাবে)।', 'info');
                        setVideoToDelete(null);
                        await loadAll();
                      } catch (err) {
                        notify(parseFirestoreError(err), 'error');
                      } finally {
                        setDeletingVideo(false);
                      }
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    শুধু ওয়েবসাইট থেকে মুছুন
                  </button>

                  <button
                    type="button"
                    disabled={deletingVideo}
                    onClick={() => setVideoToDelete(null)}
                    className="w-full py-2 px-4 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-50 cursor-pointer"
                  >
                    বাতিল করুন
                  </button>
                </div>
              </div>
            </div>
          )}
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

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">পেমেন্ট নম্বর সেটিংস (bKash / Nagad / Rocket)</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                এখানে যে নম্বরগুলো দেবেন, চেকআউট পেজে ক্রেতারা সরাসরি সেই নম্বরগুলোই দেখতে ও কপি করতে পারবে।
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#e2136e] mb-1">বিকাশ (bKash) নম্বর</label>
                <input
                  type="tel"
                  value={bkashNumber}
                  onChange={(e) => setBkashNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-[#f7c6db] bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#e2136e]/25"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#f15a24] mb-1">নগদ (Nagad) নম্বর</label>
                <input
                  type="tel"
                  value={nagadNumber}
                  onChange={(e) => setNagadNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-[#ffd4bf] bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#f15a24]/25"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#8c3494] mb-1">রকেট (Rocket) নম্বর</label>
                <input
                  type="tel"
                  value={rocketNumber}
                  onChange={(e) => setRocketNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 rounded-lg border border-[#e6c2eb] bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#8c3494]/25"
                />
              </div>
            </div>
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

      {tab === 'faqs' && <AdminFaqManager notify={notify} />}
    </div>
  );
};
