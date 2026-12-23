import React, { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Inbox,
  LogOut,
  Package,
  Plus,
  Tag,
  Trash2,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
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
  const { user, profile, navigate, notify, logout } = useApp();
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
        ? { propertyType, bedrooms, bathrooms, areaSqft, condition }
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
          বিক্রেতা হিসেবে লগইন করুন
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#0f7640]">বিক্রেতা স্টুডিও</p>
          <h1 className="text-3xl font-bold text-slate-900 mt-1">বিক্রেতা ড্যাশবোর্ড</h1>
          <p className="text-sm text-slate-500 mt-1">
            নতুন সব বিজ্ঞাপন অ্যাডমিন যাচাই ও অনুমোদন না করা পর্যন্ত অপেক্ষমাণ অবস্থায় থাকবে।
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            onClick={() => navigate('/dashboard')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <User className="w-4 h-4" />
            প্রোফাইল
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন বিজ্ঞাপন দিন
          </button>
          <button
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-red-200 text-red-600 text-sm font-medium hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            লগআউট
          </button>
        </div>
      </div>

      {/* Status summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'মোট জমা দেওয়া বিজ্ঞাপন', value: listings.length },
          { label: 'অনুমোদনের অপেক্ষায়', value: listings.filter((l) => l.status === 'pending').length },
          { label: 'অনুমোদিত লাইভ', value: listings.filter((l) => l.status === 'approved').length },
          { label: 'বিক্রি হয়ে গেছে', value: listings.filter((l) => l.status === 'sold').length },
          { label: 'ক্রেতার বার্তা', value: inquiries.length },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-xs text-slate-500">{stat.label}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 mb-6">
        <button
          onClick={() => setTab('listings')}
          className={`px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'listings' ? 'bg-[#edf8f1] text-[#0f7640]' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          আমার বিজ্ঞাপন ({listings.length})
        </button>
        <button
          onClick={() => setTab('accessories')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'accessories' ? 'bg-[#edf8f1] text-[#0f7640]' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Package className="w-4 h-4" />
          আমার এক্সেসরিজ ({myAccessories.length})
        </button>
        <button
          onClick={() => setTab('inquiries')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium cursor-pointer ${
            tab === 'inquiries' ? 'bg-[#edf8f1] text-[#0f7640]' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Inbox className="w-4 h-4" />
          বার্তাসমূহ ({inquiries.length})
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
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-4 items-start sm:items-center"
                >
                  <div className="w-full sm:w-28 aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 shrink-0">
                    <SafeImage src={item.images[0]} alt={item.title} category={item.category} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${statusStyle}`}>
                        <StatusIcon className="w-3.5 h-3.5" />
                        {STATUS_BN[item.status] || item.status}
                      </span>
                      <span className="text-xs text-slate-500">{CAT_BN[item.category] || item.category}</span>
                      <span className="text-xs text-slate-400">· {formatTimestamp(item.createdAt)}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 truncate">{item.title}</h3>
                    <p className="text-sm font-bold text-[#0f7640] mt-0.5 tabular-nums">
                      {formatBDT(item.price)} <span className="text-xs font-normal text-slate-500">· {item.location}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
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
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0f7640]/30 text-xs font-medium text-[#0f7640] hover:bg-[#edf8f1] cursor-pointer"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        {item.status === 'sold' ? 'পুনরায় চালু' : 'বিক্রি হয়েছে'}
                      </button>
                    )}
                    <button
                      onClick={() => openEdit(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      সম্পাদনা
                    </button>
                    <button
                      onClick={() => void handleDelete(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      মুছুন
                    </button>
                  </div>
                </div>
              );
            })}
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

      {/* Create/Edit Listing Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-black/50" onClick={() => setFormOpen(false)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between z-10">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingAccId
                  ? 'এক্সেসরিজ সম্পাদনা'
                  : editingId
                    ? 'বিজ্ঞাপন সম্পাদনা (পুনঃঅনুমোদনের জন্য যাবে)'
                    : 'নতুন বিজ্ঞাপন তৈরি করুন'}
              </h2>
              <button
                onClick={() => setFormOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">ক্যাটাগরি *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ListingCategory | 'accessories')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  >
                    <option value="cars">গাড়ি</option>
                    <option value="bikes">বাইক</option>
                    <option value="properties">প্রপার্টি</option>
                    <option value="accessories">এক্সেসরিজ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">সাব-ক্যাটাগরি</label>
                  <input
                    type="text"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    placeholder={
                      category === 'accessories'
                        ? 'Helmets / Car Care / Bike Gear'
                        : category === 'properties'
                          ? 'অ্যাপার্টমেন্ট / বাড়ি / জমি'
                          : 'SUV & 4x4 / Sedan & Hybrid / Sport'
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
                  placeholder="যেমন: টয়োটা প্রিমিও এফ-প্যাকেজ ২০২১"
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
                  <input type="text" placeholder="বেডরুম" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input type="text" placeholder="বাথরুম" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
                  <input type="text" placeholder="আয়তন (বর্গফুট)" value={areaSqft} onChange={(e) => setAreaSqft(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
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
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    ছবিসমূহ ({imageUrls.length}/8)
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0f7640] text-[#0f7640] hover:bg-[#edf8f1] text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    লোকাল থেকে ছবি আপলোড
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        e.target.value = '';
                        const remaining = 8 - imageUrls.length;
                        if (remaining <= 0) {
                          notify('সর্বোচ্চ ৮টি ছবি যোগ করা যাবে।', 'info');
                          return;
                        }
                        for (const f of files.slice(0, remaining)) {
                          try {
                            const url = await uploadLocalImage(f);
                            setImageUrls((prev) => (prev.length < 8 ? [...prev, url] : prev));
                          } catch (err) {
                            notify(parseFirestoreError(err), 'error');
                          }
                        }
                        if (files.length > 0) notify('ছবি আপলোড সম্পন্ন হয়েছে।', 'success');
                      }}
                    />
                  </label>
                </div>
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
                        if (!imageUrls.includes(p.url) && imageUrls.length < 8) {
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
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'জমা হচ্ছে...' : editingId ? 'সংরক্ষণ ও পুনঃজমা দিন' : 'অনুমোদনের জন্য জমা দিন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
