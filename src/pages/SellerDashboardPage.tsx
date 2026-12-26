import React, { useEffect, useState, useCallback } from 'react';
import {
  Bike,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Edit3,
  Inbox,
  Loader2,
  LogOut,
  Package,
  Plus,
  Store,
  Tag,
  Trash2,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  applyAsSeller,
  createListing,
  deleteAccessory,
  deleteListing,
  fetchMyInquiries,
  fetchSellerAccessories,
  fetchSellerListings,
  saveAccessory,
  toggleSellerListingSold,
  updateInquiryStatus,
  updateSellerAccessory,
  updateSellerListing,
  uploadLocalImage,
} from '../lib/firestoreApi';
import { AccessoryItem, InquiryRecord, ListingCategory, ListingItem, ListingStatus } from '../types/marketplace';
import {
  BANGLADESH_LOCATIONS,
  formatBDT,
  formatTimestamp,
  isValidHttpOrAssetUrl,
  listingSchema,
  parseFirestoreError,
  STUDIO_IMAGES,
} from '../lib/validation';
import { SafeImage } from '../components/SafeImage';

const PRESET_IMAGES = [
  { label: 'লাল SUV', url: STUDIO_IMAGES.carSuvRed },
  { label: 'সাদা সেডান', url: STUDIO_IMAGES.carSedanWhite },
  { label: 'স্পোর্ট বাইক', url: STUDIO_IMAGES.bikeSport },
  { label: 'অ্যাপার্টমেন্ট', url: STUDIO_IMAGES.propertyApartment },
];

const STATUS_BN: Record<string, string> = {
  approved: 'অনুমোদিত',
  pending: 'অপেক্ষমাণ',
  rejected: 'বাতিল',
  sold: 'বিক্রি হয়ে গেছে',
  new: 'নতুন',
  read: 'পঠিত',
  resolved: 'সমাধান হয়েছে',
};

const CAT_BN: Record<string, string> = {
  cars: 'গাড়ি',
  bikes: 'বাইক',
  properties: 'প্রপার্টি',
};

export const SellerDashboardPage: React.FC = () => {
  const { user, profile, isAdmin, refreshProfile, navigate, notify, logout, route } = useApp();
  const [applyShopName, setApplyShopName] = useState(profile?.businessName || '');
  const [applyPhone, setApplyPhone] = useState(profile?.phone || '');
  const [applyCity, setApplyCity] = useState(profile?.city || 'Dhaka');
  const [applyBusy, setApplyBusy] = useState(false);
  const [tab, setTab] = useState<'listings' | 'accessories' | 'inquiries'>('listings');
  const [statusFilter, setStatusFilter] = useState<'all' | ListingStatus>('all');
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [myAccessories, setMyAccessories] = useState<AccessoryItem[]>([]);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Listing form fields
  const [category, setCategory] = useState<ListingCategory | 'accessories'>('cars');
  const [subCategory, setSubCategory] = useState('');
  const [accSku, setAccSku] = useState('');
  const [accStock, setAccStock] = useState('10');
  const [accComparePrice, setAccComparePrice] = useState('');
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2024');
  const [price, setPrice] = useState('');
  const [negotiable, setNegotiable] = useState(true);
  const [location, setLocation] = useState(profile?.city || 'Rampura, Dhaka');
  const [description, setDescription] = useState('');
  const [sellerWhatsapp, setSellerWhatsapp] = useState(profile?.phone || '');
  const [sellerPhone, setSellerPhone] = useState(profile?.phone || '');
  const [imageUrls, setImageUrls] = useState<string[]>([STUDIO_IMAGES.carSedanWhite]);
  const [newImgUrl, setNewImgUrl] = useState('');
  const [uploadingPreviews, setUploadingPreviews] = useState<
    Array<{ id: string; previewUrl: string; name: string; progress: number }>
  >([]);

  // Specs
  const [engine, setEngine] = useState('');
  const [transmission, setTransmission] = useState('');
  const [mileage, setMileage] = useState('');
  const [seats, setSeats] = useState('');
  const [fuelType, setFuelType] = useState('');
  const [condition, setCondition] = useState('ব্যবহৃত');
  const [fuelCapacity, setFuelCapacity] = useState('');
  const [brakeSystem, setBrakeSystem] = useState('');
  const [propertyType, setPropertyType] = useState('Apartment');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [areaSqft, setAreaSqft] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [lst, acc, inq] = await Promise.all([
        fetchSellerListings(user.uid),
        fetchSellerAccessories(),
        fetchMyInquiries(user.uid),
      ]);
      setListings(lst);
      setMyAccessories(acc);
      setInquiries(inq);
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [notify, user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (user && route.includes('new=1')) {
      resetForm();
      const qs = route.split('?')[1] || '';
      const params = new URLSearchParams(qs);
      const catParam = params.get('cat');
      const subParam = params.get('sub');
      if (catParam === 'cars' || catParam === 'bikes' || catParam === 'properties' || catParam === 'accessories') {
        setCategory(catParam);
        if (catParam === 'properties') {
          setPropertyType('Land');
          setImageUrls([STUDIO_IMAGES.propertyApartment]);
        } else if (catParam === 'bikes') {
          setImageUrls([STUDIO_IMAGES.bikeSport]);
        } else if (catParam === 'accessories') {
          setImageUrls([STUDIO_IMAGES.accessoryHelmetKit]);
        }
      }
      if (subParam) setSubCategory(subParam);
      setFormOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, user]);

  useEffect(() => {
    const handler = () => {
      resetForm();
      setFormOpen(true);
    };
    window.addEventListener('carnhomes:open-add-item', handler);
    return () => window.removeEventListener('carnhomes:open-add-item', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const closeFormModal = () => {
    setFormOpen(false);
    if (route.includes('new=')) {
      navigate('/seller');
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setEditingAccId(null);
    setCategory('cars');
    setSubCategory('');
    setAccSku('');
    setAccStock('10');
    setAccComparePrice('');
    setTitle('');
    setBrand('');
    setModel('');
    setYear('2024');
    setPrice('');
    setNegotiable(true);
    setLocation(profile?.city || 'Rampura, Dhaka');
    setDescription('');
    setSellerWhatsapp(profile?.phone || '');
    setSellerPhone(profile?.phone || '');
    setImageUrls([STUDIO_IMAGES.carSedanWhite]);
    setNewImgUrl('');
    setEngine('');
    setTransmission('');
    setMileage('');
    setSeats('');
    setFuelType('');
    setCondition('ব্যবহৃত');
    setFuelCapacity('');
    setBrakeSystem('');
    setPropertyType('Apartment');
    setBedrooms('');
    setBathrooms('');
    setAreaSqft('');
  };

  const openCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (item: ListingItem) => {
    setEditingId(item.id);
    setCategory(item.category);
    setSubCategory(item.subCategory || '');
    setTitle(item.title);
    setBrand(item.brand || '');
    setModel(item.model || '');
    setYear(item.year ? String(item.year) : '2024');
    setPrice(String(item.price));
    setNegotiable(item.negotiable);
    setLocation(item.location);
    setDescription(item.description);
    setSellerWhatsapp(item.sellerWhatsapp || '');
    setSellerPhone(item.sellerPhone || item.sellerWhatsapp || '');
    setImageUrls(item.images.length > 0 ? item.images : [STUDIO_IMAGES.carSedanWhite]);
    setEngine(item.specs.engine || '');
    setTransmission(item.specs.transmission || '');
    setMileage(item.specs.mileage || '');
    setSeats(item.specs.seats || '');
    setFuelType(item.specs.fuelType || '');
    setCondition(item.specs.condition || 'ব্যবহৃত');
    setFuelCapacity(item.specs.fuelCapacity || '');
    setBrakeSystem(item.specs.brakeSystem || '');
    setPropertyType(item.specs.propertyType || 'Apartment');
    setBedrooms(item.specs.bedrooms || '');
    setBathrooms(item.specs.bathrooms || '');
    setAreaSqft(item.specs.areaSqft || '');
    setFormOpen(true);
  };

  const addImageUrl = () => {
    const trimmed = newImgUrl.trim();
    if (!isValidHttpOrAssetUrl(trimmed)) {
      notify('একটি বৈধ http(s) ছবির লিংক দিন।', 'error');
      return;
    }
    if (imageUrls.length >= 8) {
      notify('প্রতিটি বিজ্ঞাপনে সর্বোচ্চ ৮টি ছবি যোগ করা যাবে।', 'error');
      return;
    }
    setImageUrls((prev) => [...prev, trimmed]);
    setNewImgUrl('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (category === 'accessories') {
      const numPrice = Number(price);
      const numStock = Math.max(0, parseInt(accStock || '1', 10) || 1);
      if (!title.trim() || title.trim().length < 3) {
        notify('পণ্যের নাম কমপক্ষে ৩ অক্ষরের হতে হবে।', 'error');
        return;
      }
      if (!description.trim() || description.trim().length < 5) {
        notify('বিস্তারিত বিবরণ লিখুন (কমপক্ষে ৫ অক্ষর)।', 'error');
        return;
      }
      if (!Number.isFinite(numPrice) || numPrice <= 0) {
        notify('সঠিক দাম লিখুন।', 'error');
        return;
      }
      setSubmitting(true);
      try {
        if (editingAccId) {
          await updateSellerAccessory(editingAccId, {
            sku: (accSku.trim() || `ACC-${Date.now().toString().slice(-6)}`).toUpperCase(),
            title: title.trim(),
            category: subCategory.trim() || 'Car Accessories',
            brand: brand.trim() || '',
            price: numPrice,
            compareAtPrice: accComparePrice ? Number(accComparePrice) : null,
            stock: numStock,
            description: description.trim(),
            images: imageUrls.length > 0 ? imageUrls : [STUDIO_IMAGES.accessoryHelmetKit],
          });
          notify('এক্সেসরিজ সফলভাবে আপডেট হয়েছে।', 'success');
        } else {
          await saveAccessory({
            sku: (accSku.trim() || `ACC-${Date.now().toString().slice(-6)}`).toUpperCase(),
            title: title.trim(),
            category: subCategory.trim() || 'Car Accessories',
            brand: brand.trim() || undefined,
            price: numPrice,
            compareAtPrice: accComparePrice ? Number(accComparePrice) : undefined,
            stock: numStock,
            description: description.trim(),
            images: imageUrls.length > 0 ? imageUrls : [STUDIO_IMAGES.accessoryHelmetKit],
            featured: false,
            active: false,
          });
          notify('এক্সেসরিজ জমা হয়েছে! অ্যাডমিন অনুমোদন দিলে স্টোরে লাইভ হবে।', 'success');
        }
        setFormOpen(false);
        resetForm();
        await loadData();
      } catch (err) {
        notify(parseFirestoreError(err), 'error');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsed = listingSchema.safeParse({
      category,
      subCategory,
      title,
      brand,
      model,
      year: year ? Number(year) : undefined,
      price: Number(price),
      negotiable,
      location,
      description,
      sellerWhatsapp,
      sellerPhone,
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'অনুগ্রহ করে ফর্মের তথ্য যাচাই করুন।', 'error');
      return;
    }

    const specs =
      category === 'properties'
        ? propertyType === 'Land'
          ? { propertyType, areaSqft, roadWidth: bedrooms, landPapers: bathrooms, condition }
          : propertyType === 'Commercial Property'
            ? { propertyType, areaSqft, floor: bedrooms, parking: bathrooms, condition }
            : { propertyType, bedrooms, bathrooms, areaSqft, condition }
        : category === 'bikes'
          ? { engine, transmission, mileage, fuelCapacity, brakeSystem, condition }
          : { engine, transmission, mileage, seats, fuelType, condition };

    setSubmitting(true);
    try {
      if (editingId) {
        await updateSellerListing(editingId, {
          ...parsed.data,
          sellerName: profile?.businessName || profile?.displayName || user.displayName || 'বিক্রেতা',
          images: imageUrls,
          specs,
        });
        notify('বিজ্ঞাপন আপডেট হয়েছে এবং পুনঃঅনুমোদনের জন্য পাঠানো হয়েছে।', 'success');
      } else {
        await createListing({
          ownerId: user.uid,
          sellerName: profile?.businessName || profile?.displayName || user.displayName || 'বিক্রেতা',
          ...parsed.data,
          images: imageUrls,
          specs,
        });
        notify('বিজ্ঞাপন জমা হয়েছে! অ্যাডমিন অনুমোদন না দেওয়া পর্যন্ত এটি অপেক্ষমাণ থাকবে।', 'success');
      }
      setFormOpen(false);
      resetForm();
      await loadData();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteListing(id);
      notify('বিজ্ঞাপন মুছে ফেলা হয়েছে।', 'info');
      await loadData();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">বিক্রেতা ড্যাশবোর্ড</h1>
        <p className="text-sm text-slate-500 mt-2 mb-6">
          আপনার গাড়ি, বাইক এবং প্রপার্টির বিজ্ঞাপন তৈরি, সম্পাদনা ও ট্র্যাক করতে লগইন করুন।
        </p>
        <button
          onClick={() => navigate('/auth')}
          className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
        >
          লগইন করুন
        </button>
      </div>
    );
  }

  // Require approved seller or admin role
  if (!isAdmin && profile?.role !== 'seller') {
    const isPending = profile?.sellerApplicationStatus === 'pending';
    return (
      <div className="max-w-xl mx-auto px-4 py-14 sm:py-20">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="text-center space-y-2">
            <div className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${isPending ? 'bg-amber-50 text-amber-600' : 'bg-[#e8f5ee] text-[#0f7640]'}`}>
              {isPending ? <Clock className="w-6 h-6" /> : <Store className="w-6 h-6" />}
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              {isPending ? 'আপনার আবেদন যাচাই চলছে' : 'বিক্রেতা হিসেবে আবেদন করুন'}
            </h1>
            <p className="text-sm text-slate-500">
              {isPending
                ? 'অ্যাডমিন আপনার তথ্য যাচাই করে অনুমোদন দিলেই বিক্রেতা ড্যাশবোর্ড চালু হবে এবং আপনি বিজ্ঞাপন দিতে পারবেন।'
                : 'বিজ্ঞাপন পোস্ট করতে হলে আগে বিক্রেতা হিসেবে আবেদন করুন। অ্যাডমিন যাচাই করে আপনাকে বিক্রেতা হিসেবে অনুমোদন দেবেন।'}
            </p>
          </div>

          {!isPending && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setApplyBusy(true);
                try {
                  await applyAsSeller({
                    businessName: applyShopName.trim(),
                    phone: applyPhone.trim(),
                    city: applyCity.trim() || 'Dhaka',
                  });
                  await refreshProfile();
                  notify('বিক্রেতা হওয়ার আবেদন সফলভাবে পাঠানো হয়েছে!', 'success');
                } catch (err) {
                  notify(parseFirestoreError(err), 'error');
                } finally {
                  setApplyBusy(false);
                }
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">দোকান বা ব্যবসার নাম *</label>
                <input
                  required
                  minLength={2}
                  value={applyShopName}
                  onChange={(e) => setApplyShopName(e.target.value)}
                  placeholder="যেমন: Rahim Motors"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর *</label>
                  <input
                    required
                    minLength={7}
                    type="tel"
                    value={applyPhone}
                    onChange={(e) => setApplyPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">শহর / এলাকা *</label>
                  <input
                    required
                    value={applyCity}
                    onChange={(e) => setApplyCity(e.target.value)}
                    placeholder="Dhaka"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={applyBusy}
                className="w-full py-2.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {applyBusy ? 'পাঠানো হচ্ছে...' : 'আবেদন জমা দিন'}
              </button>
            </form>
          )}

          <div className="text-center pt-1">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-xs font-semibold text-[#0f7640] hover:underline cursor-pointer"
            >
              আমার অ্যাকাউন্টে ফিরে যান
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Modern Gradient Hero Studio Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0c2317] via-[#0f3823] to-[#0f7640] p-5 sm:p-7 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-3.5 min-w-0">
            {profile?.photoURL || profile?.sellerPhoto ? (
              <img
                src={profile.photoURL || profile.sellerPhoto}
                alt={profile.businessName || profile.displayName || 'Shop Logo'}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-white/30 shadow-sm shrink-0 bg-white"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Store className="w-6 h-6 text-amber-300" />
              </div>
            )}
            <div className="min-w-0">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-emerald-100 text-[11px] font-semibold mb-1.5">
                বিক্রেতা স্টুডিও · Seller Studio
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold leading-tight truncate">
                {profile?.businessName || profile?.displayName || 'বিক্রেতা ড্যাশবোর্ড'}
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-xl">
                আপনার গাড়ি, বাইক, প্রপার্টি ও এক্সেসরিজ ম্যানেজ করুন। নতুন সব পোস্ট অ্যাডমিন যাচাইয়ের পর ওয়েবসাইটে লাইভ হবে।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl bg-[#e58524] hover:bg-[#cf7215] text-white text-sm font-bold shadow cursor-pointer whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" />
              Add Your Item
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-sm font-medium cursor-pointer whitespace-nowrap transition-colors"
            >
              <User className="w-4 h-4 shrink-0" />
              Profile
            </button>
            <button
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-300/30 text-red-100 text-sm font-medium cursor-pointer whitespace-nowrap transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Modern KPI Stat Cards (Balanced 2 rows × 3 cards, Clickable with Active Highlight) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {[
          { label: 'মোট বিজ্ঞাপন', value: listings.length, icon: Car, tone: 'bg-slate-100 text-slate-700', active: tab === 'listings' && statusFilter === 'all', onClick: () => { setStatusFilter('all'); setTab('listings'); } },
          { label: 'অপেক্ষমাণ (Pending)', value: listings.filter((l) => l.status === 'pending').length, icon: Clock, tone: 'bg-amber-50 text-amber-600', active: tab === 'listings' && statusFilter === 'pending', onClick: () => { setStatusFilter('pending'); setTab('listings'); } },
          { label: 'অনুমোদিত লাইভ', value: listings.filter((l) => l.status === 'approved').length, icon: CheckCircle2, tone: 'bg-[#e8f5ee] text-[#0f7640]', active: tab === 'listings' && statusFilter === 'approved', onClick: () => { setStatusFilter('approved'); setTab('listings'); } },
          { label: 'বিক্রি হয়েছে', value: listings.filter((l) => l.status === 'sold').length, icon: Tag, tone: 'bg-blue-50 text-blue-600', active: tab === 'listings' && statusFilter === 'sold', onClick: () => { setStatusFilter('sold'); setTab('listings'); } },
          { label: 'আমার এক্সেসরিজ', value: myAccessories.length, icon: Package, tone: 'bg-purple-50 text-purple-600', active: tab === 'accessories', onClick: () => setTab('accessories') },
          { label: 'ক্রেতার বার্তা', value: inquiries.length, icon: Inbox, tone: 'bg-emerald-50 text-emerald-700', active: tab === 'inquiries', onClick: () => setTab('inquiries') },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.label}
              type="button"
              onClick={stat.onClick}
              className={`relative text-left rounded-2xl border-2 p-3 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0f7640] ${
                stat.active
                  ? 'bg-gradient-to-br from-[#edf8f1] to-white border-[#0f7640] shadow-md ring-2 ring-[#0f7640]/15 -translate-y-0.5'
                  : 'bg-white border-slate-200/90 hover:border-[#0f7640]/40 shadow-xs hover:shadow-md hover:-translate-y-0.5'
              }`}
            >
              {stat.active && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#0f7640]" aria-hidden="true" />
              )}
              <span
                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  stat.active ? 'bg-[#0f7640] text-white shadow-sm' : stat.tone
                }`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </span>
              <div className="min-w-0">
                <p
                  className={`text-xl sm:text-2xl font-bold tabular-nums leading-none ${
                    stat.active ? 'text-[#0c5e33]' : 'text-slate-900'
                  }`}
                >
                  {stat.value}
                </p>
                <p
                  className={`text-[10.5px] sm:text-xs mt-1 truncate ${
                    stat.active ? 'text-[#0f7640] font-bold' : 'text-slate-500 font-medium'
                  }`}
                >
                  {stat.label}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Modern Pill Navigation Tabs (Fits cleanly on mobile with zero clipping) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-1.5 grid grid-cols-3 sm:flex gap-1 sm:gap-1.5 shadow-xs">
        <button
          onClick={() => setTab('listings')}
          className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors min-w-0 ${
            tab === 'listings'
              ? 'bg-[#0f7640] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Car className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="sm:hidden truncate">বিজ্ঞাপন ({listings.length})</span>
          <span className="hidden sm:inline">আমার বিজ্ঞাপন ({listings.length})</span>
        </button>
        <button
          onClick={() => setTab('accessories')}
          className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors min-w-0 ${
            tab === 'accessories'
              ? 'bg-[#0f7640] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="sm:hidden truncate">এক্সেসরিজ ({myAccessories.length})</span>
          <span className="hidden sm:inline">আমার এক্সেসরিজ ({myAccessories.length})</span>
        </button>
        <button
          onClick={() => setTab('inquiries')}
          className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors min-w-0 ${
            tab === 'inquiries'
              ? 'bg-[#0f7640] text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Inbox className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="sm:hidden truncate">বার্তা ({inquiries.length})</span>
          <span className="hidden sm:inline">বার্তাসমূহ ({inquiries.length})</span>
        </button>
      </div>

      {tab === 'accessories' && (
        loading ? (
          <p className="text-sm text-slate-500">আপনার এক্সেসরিজ লোড হচ্ছে...</p>
        ) : myAccessories.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
            <p className="text-base font-semibold text-slate-900">এখনো কোনো এক্সেসরিজ যোগ করেননি</p>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              “নতুন বিজ্ঞাপন দিন” বাটনে ক্লিক করে ক্যাটাগরি হিসেবে “এক্সেসরিজ” বেছে নিন।
            </p>
            <button
              onClick={() => {
                resetForm();
                setCategory('accessories');
                setImageUrls([STUDIO_IMAGES.accessoryHelmetKit]);
                setFormOpen(true);
              }}
              className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
            >
              প্রথম এক্সেসরিজ যোগ করুন
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {myAccessories.map((acc) => {
              const outOfStock = acc.stock <= 0;
              return (
                <div
                  key={acc.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-4 sm:items-center justify-between"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-20 h-16 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-50">
                      <SafeImage src={acc.images[0]} alt={acc.title} category="accessories" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            acc.active
                              ? 'bg-[#edf8f1] text-[#0f7640]'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {acc.active ? 'অনুমোদিত লাইভ' : 'অনুমোদনের অপেক্ষায়'}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            outOfStock
                              ? 'bg-red-50 text-red-600'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {outOfStock ? 'স্টক শেষ (Out of Stock)' : `স্টক: ${acc.stock} টি`}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {acc.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {acc.category} · <strong className="text-[#0f7640]">{formatBDT(acc.price)}</strong>
                        {acc.sku ? ` · SKU: ${acc.sku}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        const nextStock = outOfStock ? 10 : 0;
                        await updateSellerAccessory(acc.id, { stock: nextStock });
                        notify(
                          nextStock === 0
                            ? 'পণ্যটি স্টক শেষ (Out of Stock) করা হয়েছে।'
                            : 'পণ্যটি পুনরায় স্টকে (10 টি) আনা হয়েছে।',
                          'success'
                        );
                        await loadData();
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        outOfStock
                          ? 'bg-[#e8f5ee] text-[#0f7640] hover:bg-[#d5ecdf]'
                          : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {outOfStock ? 'রিস্টক করুন' : 'স্টক শেষ করুন'}
                    </button>
                    <button
                      onClick={() => {
                        resetForm();
                        setEditingAccId(acc.id);
                        setCategory('accessories');
                        setTitle(acc.title);
                        setSubCategory(acc.category);
                        setBrand(acc.brand || '');
                        setAccSku(acc.sku || '');
                        setAccStock(String(acc.stock));
                        setAccComparePrice(acc.compareAtPrice ? String(acc.compareAtPrice) : '');
                        setPrice(String(acc.price));
                        setDescription(acc.description);
                        setImageUrls(acc.images.length > 0 ? acc.images : [STUDIO_IMAGES.accessoryHelmetKit]);
                        setFormOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      সম্পাদনা
                    </button>
                    <button
                      onClick={async () => {
                        await deleteAccessory(acc.id);
                        notify('এক্সেসরিজ মুছে ফেলা হয়েছে।', 'info');
                        await loadData();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'listings' && (
        loading ? (
          <p className="text-sm text-slate-500">আপনার বিজ্ঞাপনগুলো লোড হচ্ছে...</p>
        ) : listings.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
            <p className="text-base font-semibold text-slate-900">এখনো কোনো বিজ্ঞাপন জমা দেননি</p>
            <p className="text-sm text-slate-500 mt-1 mb-5">
              ক্রেতাদের কাছে পৌঁছাতে গাড়ি, বাইক বা প্রপার্টির বিজ্ঞাপন প্রকাশ করুন।
            </p>
            <button
              onClick={openCreate}
              className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold cursor-pointer"
            >
              প্রথম বিজ্ঞাপন দিন
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'all', label: `সব (${listings.length})` },
                { id: 'pending', label: `অপেক্ষমাণ (${listings.filter((l) => l.status === 'pending').length})` },
                { id: 'approved', label: `অনুমোদিত (${listings.filter((l) => l.status === 'approved').length})` },
                { id: 'sold', label: `বিক্রিত (${listings.filter((l) => l.status === 'sold').length})` },
                { id: 'rejected', label: `বাতিল (${listings.filter((l) => l.status === 'rejected').length})` },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-[#0f7640] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {listings
              .filter((l) => statusFilter === 'all' || l.status === statusFilter)
              .map((item) => {
              const StatusIcon =
                item.status === 'approved'
                  ? CheckCircle2
                  : item.status === 'sold'
                    ? Tag
                    : item.status === 'rejected'
                      ? XCircle
                      : Clock;
              const statusStyle =
                item.status === 'approved'
                  ? 'text-[#0f7640] bg-[#edf8f1]'
                  : item.status === 'sold'
                    ? 'text-slate-700 bg-slate-200'
                    : item.status === 'rejected'
                      ? 'text-red-700 bg-red-50'
                      : 'text-amber-700 bg-amber-50';
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-slate-200 p-2.5 sm:p-3.5 flex flex-col gap-2.5 min-w-0 shadow-xs hover:shadow-md transition-shadow"
                >
                  <div className="w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 shrink-0">
                    <SafeImage src={item.images[0]} alt={item.title} category={item.category} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                      <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${statusStyle}`}>
                        <StatusIcon className="w-3 h-3 shrink-0" />
                        {STATUS_BN[item.status] || item.status}
                      </span>
                      <span className="text-[10px] text-slate-500">{CAT_BN[item.category] || item.category}</span>
                    </div>
                    <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 truncate">{item.title}</h3>
                    <p className="text-xs sm:text-sm font-bold text-[#0f7640] mt-0.5 tabular-nums truncate">
                      {formatBDT(item.price)}
                    </p>
                    <p className="text-[10.5px] text-slate-500 truncate mt-0.5">
                      {item.location}
                    </p>
                  </div>
                  <div className="mt-auto pt-2 border-t border-slate-100 flex items-center gap-1 sm:gap-1.5">
                    {(item.status === 'approved' || item.status === 'sold') && (
                      <button
                        onClick={async () => {
                          const next = item.status === 'sold' ? 'approved' : 'sold';
                          try {
                            await toggleSellerListingSold(item.id, next);
                            notify(
                              next === 'sold' ? 'পণ্যটি বিক্রি হয়ে গেছে হিসেবে চিহ্নিত হয়েছে।' : 'বিজ্ঞাপনটি আবার সক্রিয় করা হয়েছে।',
                              'success'
                            );
                            await loadData();
                          } catch (err) {
                            notify(parseFirestoreError(err), 'error');
                          }
                        }}
                        className="flex-1 min-w-0 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#0f7640]/30 text-[10px] sm:text-[11px] font-semibold text-[#0f7640] hover:bg-[#edf8f1] cursor-pointer whitespace-nowrap"
                      >
                        <Tag className="w-3 h-3 shrink-0" />
                        {item.status === 'sold' ? 'চালু' : 'বিক্রিত'}
                      </button>
                    )}
                    <button
                      onClick={() => openEdit(item)}
                      aria-label="সম্পাদনা"
                      className="inline-flex items-center justify-center p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => void handleDelete(item.id)}
                      aria-label="মুছুন"
                      className="inline-flex items-center justify-center p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )
      )}

      {tab === 'inquiries' && (
        <div className="space-y-3">
          {inquiries.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              এখনো কোনো ক্রেতার বার্তা নেই।
            </div>
          ) : (
            inquiries.map((inq) => (
              <div key={inq.id} className="bg-white rounded-xl border border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {inq.name} {inq.phone && <span className="font-normal text-slate-500">· {inq.phone}</span>}
                    </p>
                    {inq.listingTitle && (
                      <p className="text-xs text-[#0f7640] font-medium mt-0.5">বিষয়: {inq.listingTitle}</p>
                    )}
                    <p className="text-sm text-slate-700 mt-2">{inq.message}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {STATUS_BN[inq.status] || inq.status}
                    </span>
                    {inq.status !== 'resolved' && (
                      <button
                        onClick={async () => {
                          await updateInquiryStatus(inq.id, 'resolved');
                          await loadData();
                        }}
                        className="text-xs font-medium text-[#0f7640] hover:underline cursor-pointer"
                      >
                        সমাধান চিহ্নিত করুন
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modern Create/Edit Listing Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={closeFormModal} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl">
            <div className="sticky top-0 bg-gradient-to-r from-[#0c2317] to-[#0f7640] text-white px-5 sm:px-6 py-4 flex items-center justify-between gap-3 z-10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold">
                    {editingAccId
                      ? 'এক্সেসরিজ সম্পাদনা'
                      : editingId
                        ? 'বিজ্ঞাপন সম্পাদনা (পুনঃঅনুমোদনের জন্য যাবে)'
                        : 'Add Your Item · নতুন বিজ্ঞাপন দিন'}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400 text-[#0c2317] text-[10.5px] sm:text-xs font-extrabold shadow-xs whitespace-nowrap">
                    ⚡ Delivery in 60 minutes
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-emerald-100 mt-1">
                  সাবমিট করার পর অ্যাডমিন যাচাই করে অনুমোদন দিলে ওয়েবসাইটে লাইভ হবে
                </p>
              </div>
              <button
                onClick={closeFormModal}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
              {/* Visual 4-Card Category Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  ক্যাটাগরি নির্বাচন করুন *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {([
                    { id: 'cars', label: 'Car (গাড়ি)', icon: Car },
                    { id: 'bikes', label: 'Bike (বাইক)', icon: Bike },
                    { id: 'properties', label: 'Property (প্রপার্টি)', icon: Building2 },
                    { id: 'accessories', label: 'Accessory (এক্সেসরিজ)', icon: Package },
                  ] as const).map((opt) => {
                    const Icon = opt.icon;
                    const active = category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCategory(opt.id)}
                        className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? 'border-[#0f7640] bg-[#e8f5ee] text-[#0f7640] shadow-xs'
                            : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="text-center leading-tight">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">সাব-ক্যাটাগরি</label>
                  <input
                    type="text"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    placeholder={
                      category === 'accessories'
                        ? 'Car Accessories / Bike Accessories / Property Accessories'
                        : category === 'properties'
                          ? 'Apartment / Land & Share / Commercial / Joint Venture'
                          : category === 'bikes'
                            ? 'Sport / Electric Bike / Scooty / Commuter'
                            : 'Electric Car / Sedan & Convertible / SUV & Jeep / CNG & Pickup'
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">বিজ্ঞাপনের শিরোনাম *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    category === 'bikes'
                      ? 'যেমন: Yamaha R15 V4 / TVS Apache RTR 160'
                      : category === 'properties'
                        ? 'যেমন: ৩ বেডরুমের রেডি ফ্ল্যাট, বসুন্ধরা আবাসিক'
                        : category === 'accessories'
                          ? 'যেমন: Full-Face DOT Helmet / Car Dash Cam'
                          : 'যেমন: টয়োটা প্রিমিও এফ-প্যাকেজ ২০২১'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">দাম (টাকা) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">অবস্থান *</label>
                  <input
                    type="text"
                    required
                    list="bd-locations"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <datalist id="bd-locations">
                    {BANGLADESH_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">হোয়াটসঅ্যাপ নম্বর</label>
                  <input
                    type="tel"
                    value={sellerWhatsapp}
                    onChange={(e) => setSellerWhatsapp(e.target.value)}
                    placeholder="8801XXXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">সরাসরি কল করার ফোন নম্বর</label>
                  <input
                    type="tel"
                    value={sellerPhone}
                    onChange={(e) => setSellerPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              {category === 'accessories' ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#edf8f1]/60 border border-[#cce7d7]">
                  <input type="text" placeholder="ব্র্যান্ড" value={brand} onChange={(e) => setBrand(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm" />
                  <input type="text" placeholder="SKU (ঐচ্ছিক)" value={accSku} onChange={(e) => setAccSku(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono" />
                  <input type="number" min={0} placeholder="স্টক সংখ্যা *" value={accStock} onChange={(e) => setAccStock(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums" />
                  <input type="number" min={0} placeholder="আগের দাম (ঐচ্ছিক)" value={accComparePrice} onChange={(e) => setAccComparePrice(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm tabular-nums" />
                </div>
              ) : category !== 'properties' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <input type="text" placeholder="ব্র্যান্ড" value={brand} onChange={(e) => setBrand(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input type="text" placeholder="মডেল" value={model} onChange={(e) => setModel(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input type="number" placeholder="মডেল বছর" value={year} onChange={(e) => setYear(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm tabular-nums" />
                  <input type="text" placeholder="ইঞ্জিন (যেমন 1.5L / 160cc)" value={engine} onChange={(e) => setEngine(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input type="text" placeholder="মাইলেজ" value={mileage} onChange={(e) => setMileage(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  {category === 'cars' ? (
                    <>
                      <input type="text" placeholder="ট্রান্সমিশন" value={transmission} onChange={(e) => setTransmission(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="জ্বালানির ধরন" value={fuelType} onChange={(e) => setFuelType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="আসন সংখ্যা" value={seats} onChange={(e) => setSeats(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                    </>
                  ) : (
                    <>
                      <input type="text" placeholder="ব্রেক সিস্টেম" value={brakeSystem} onChange={(e) => setBrakeSystem(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="ফুয়েল ট্যাংক" value={fuelCapacity} onChange={(e) => setFuelCapacity(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                    </>
                  )}
                  <input type="text" placeholder="কন্ডিশন" value={condition} onChange={(e) => setCondition(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <select value={propertyType} onChange={(e) => setPropertyType(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white">
                    <option value="Apartment">অ্যাপার্টমেন্ট</option>
                    <option value="House">বাড়ি</option>
                    <option value="Land">জমি</option>
                    <option value="Commercial Property">কমার্শিয়াল প্রপার্টি</option>
                  </select>
                  {propertyType === 'Land' ? (
                    <>
                      <input type="text" placeholder="জমির পরিমাণ (কাঠা/শতাংশ)" value={areaSqft} onChange={(e) => setAreaSqft(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="রাস্তার প্রস্থ (ফুট)" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="কাগজপত্র / ধরন (নামজারি)" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                    </>
                  ) : propertyType === 'Commercial Property' ? (
                    <>
                      <input type="text" placeholder="আয়তন (বর্গফুট)" value={areaSqft} onChange={(e) => setAreaSqft(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="ফ্লোর / তলা" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="পার্কিং / সুবিধা" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                    </>
                  ) : (
                    <>
                      <input type="text" placeholder="বেডরুম" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="বাথরুম" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                      <input type="text" placeholder="আয়তন (বর্গফুট)" value={areaSqft} onChange={(e) => setAreaSqft(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                    </>
                  )}
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={negotiable}
                  onChange={(e) => setNegotiable(e.target.checked)}
                  className="accent-[#0f7640]"
                />
                দাম আলোচনা সাপেক্ষে
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">বিস্তারিত বিবরণ *</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  placeholder="অবস্থা, কাগজপত্র, সার্ভিস হিস্ট্রি এবং বিশেষ বৈশিষ্ট্য লিখুন..."
                />
              </div>

              {/* Images */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    ছবিসমূহ ({imageUrls.length + uploadingPreviews.length}/8)
                  </label>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      uploadingPreviews.length > 0
                        ? 'border-slate-300 text-slate-400 bg-slate-50 cursor-not-allowed'
                        : 'border-[#0f7640] text-[#0f7640] hover:bg-[#edf8f1] cursor-pointer'
                    }`}
                  >
                    {uploadingPreviews.length > 0 ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {uploadingPreviews.length > 0 ? 'আপলোড হচ্ছে...' : 'লোকাল থেকে ছবি আপলোড'}
                    <input
                      type="file"
                      accept="image/*,.avif,.heic,.heif,.webp,.jpg,.jpeg,.jfif,.png,.gif,.bmp,.tif,.tiff"
                      multiple
                      disabled={uploadingPreviews.length > 0}
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        e.target.value = '';
                        const remaining = 8 - imageUrls.length - uploadingPreviews.length;
                        if (remaining <= 0) {
                          notify('সর্বোচ্চ ৮টি ছবি যোগ করা যাবে।', 'info');
                          return;
                        }
                        const batch = files.slice(0, remaining);
                        // Immediately show local previews the instant files are picked
                        const items = batch.map((f, idx) => ({
                          id: `up_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
                          file: f,
                          previewUrl: URL.createObjectURL(f),
                          name: f.name,
                          progress: 5,
                        }));
                        setUploadingPreviews((prev) => [
                          ...prev,
                          ...items.map(({ id, previewUrl, name, progress }) => ({ id, previewUrl, name, progress })),
                        ]);

                        let okCount = 0;
                        for (const item of items) {
                          try {
                            const url = await uploadLocalImage(item.file, (pct) => {
                              setUploadingPreviews((prev) =>
                                prev.map((p) => (p.id === item.id ? { ...p, progress: pct } : p))
                              );
                            });
                            setImageUrls((prev) => (prev.length < 8 ? [...prev, url] : prev));
                            okCount += 1;
                          } catch (err) {
                            notify(parseFirestoreError(err), 'error');
                          } finally {
                            setUploadingPreviews((prev) => prev.filter((p) => p.id !== item.id));
                            URL.revokeObjectURL(item.previewUrl);
                          }
                        }
                        if (okCount > 0) {
                          notify(
                            okCount === 1
                              ? 'ছবি সফলভাবে আপলোড হয়েছে।'
                              : `${okCount}টি ছবি সফলভাবে আপলোড হয়েছে।`,
                            'success'
                          );
                        }
                      }}
                    />
                  </label>
                </div>

                {/* Overall Linear Progress Indicator while uploading */}
                {uploadingPreviews.length > 0 && (() => {
                  const avgPct = Math.round(
                    uploadingPreviews.reduce((sum, p) => sum + p.progress, 0) / uploadingPreviews.length
                  );
                  return (
                    <div className="rounded-xl border border-[#cce7d7] bg-[#f2faf5] px-3 py-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0c5e33]">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span className="truncate">
                            ছবি আপলোড হচ্ছে ({uploadingPreviews.length}টি বাকি)...
                          </span>
                        </span>
                        <span className="tabular-nums shrink-0">{avgPct}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-emerald-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0f7640] via-[#16a34a] to-[#0f7640] transition-all duration-300 ease-out"
                          style={{ width: `${Math.max(8, avgPct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newImgUrl}
                    onChange={(e) => setNewImgUrl(e.target.value)}
                    placeholder="https:// ছবির লিংক পেস্ট করুন"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addImageUrl}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
                  >
                    যোগ করুন
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_IMAGES.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => {
                        if (!imageUrls.includes(p.url) && imageUrls.length + uploadingPreviews.length < 8) {
                          setImageUrls((prev) => [...prev, p.url]);
                        }
                      }}
                      className="text-xs px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      + {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {imageUrls.map((url, i) => (
                    <div key={`${url}-${i}`} className="relative w-16 h-12 rounded-lg overflow-hidden border border-slate-200">
                      <SafeImage src={url} alt={`প্রিভিউ ${i + 1}`} category={category} />
                      <button
                        type="button"
                        onClick={() => setImageUrls((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-0 right-0 bg-black/70 text-white p-0.5 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {/* Instant local previews with spinner + linear progress bar */}
                  {uploadingPreviews.map((item) => (
                    <div
                      key={item.id}
                      className="relative w-16 h-12 rounded-lg overflow-hidden border-2 border-[#0f7640]/60 bg-slate-100"
                      title={item.name}
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.name}
                        className="w-full h-full object-cover opacity-70"
                      />
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <Loader2 className="w-4 h-4 text-white animate-spin drop-shadow" />
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/30">
                        <div
                          className="h-full bg-[#22c55e] transition-all duration-200 ease-out"
                          style={{ width: `${Math.max(10, item.progress)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingPreviews.length > 0}
                  className="px-5 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {uploadingPreviews.length > 0
                    ? 'ছবি আপলোড হচ্ছে...'
                    : submitting
                      ? 'জমা হচ্ছে...'
                      : editingId
                        ? 'সংরক্ষণ ও পুনঃজমা দিন'
                        : 'অনুমোদনের জন্য জমা দিন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
