import { Timestamp } from 'firebase/firestore';

export type UserRole = 'customer' | 'seller' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type MarketplaceSection = 'cars' | 'bikes' | 'properties' | 'accessories';
export type ListingCategory = 'cars' | 'bikes' | 'properties';
export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'sold';
export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'rocket' | 'card';
export type PaymentStatus = 'awaiting_cod' | 'pending_gateway' | 'pending_verification' | 'paid' | 'failed';
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface UserPrivate {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  businessName?: string;
  photoURL?: string;
  role: UserRole;
  status: AccountStatus;
  sellerApplicationStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  sellerAge?: number;
  sellerPhoto?: string;
  sellerAppliedAt?: Timestamp;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicProfile {
  uid: string;
  displayName: string;
  businessName?: string;
  location?: string;
  photoURL?: string;
  verifiedSeller: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  section: MarketplaceSection;
  description?: string;
  image?: string;
  active: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ListingSpecs {
  engine?: string;
  transmission?: string;
  mileage?: string;
  seats?: string;
  fuelType?: string;
  condition?: string;
  propertyType?: string;
  bedrooms?: string;
  bathrooms?: string;
  areaSqft?: string;
  fuelCapacity?: string;
  brakeSystem?: string;
}

export interface ListingItem {
  id: string;
  ownerId: string;
  sellerName: string;
  sellerVerified: boolean;
  sellerWhatsapp?: string;
  sellerPhone?: string;
  category: ListingCategory;
  subCategory?: string;
  title: string;
  brand?: string;
  model?: string;
  year?: number;
  price: number;
  negotiable: boolean;
  location: string;
  description: string;
  images: string[];
  specs: ListingSpecs;
  status: ListingStatus;
  featured: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AccessoryItem {
  id: string;
  sku: string;
  title: string;
  category: string;
  brand?: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  description: string;
  images: string[];
  rating: number;
  featured: boolean;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CartItem {
  productId: string;
  title: string;
  price: number;
  image: string;
  quantity: number;
  stock: number;
  category: string;
}

export interface OrderItem {
  id?: string;
  productId: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface OrderRecord {
  id: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  senderNumber?: string;
  transactionId?: string;
  paymentScreenshot?: string;
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  items?: OrderItem[];
}

export interface WishlistRecord {
  id: string;
  userId: string;
  itemId: string;
  itemType: 'listing' | 'accessory';
  title: string;
  price: number;
  image?: string;
  location?: string;
  createdAt?: Timestamp;
}

export interface ReviewRecord {
  id: string;
  userId: string;
  authorName: string;
  rating: number;
  itemContext?: string;
  location?: string;
  comment: string;
  photoUrl?: string;
  authorPhoto?: string;
  verified: boolean;
  status: 'published' | 'hidden';
  createdAt?: Timestamp;
}

export interface InquiryRecord {
  id: string;
  senderId?: string;
  recipientId: string;
  listingId?: string;
  listingTitle?: string;
  name: string;
  phone?: string;
  email?: string;
  message: string;
  status: 'new' | 'read' | 'resolved';
  createdAt?: Timestamp;
}

export interface MarketplaceSettings {
  whatsappNumber?: string;
  contactEmail?: string;
  contactPhone?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  rocketNumber?: string;
  officeAddress: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  linkedinUrl?: string;
  tiktokUrl?: string;
  heroAnnouncement?: string;
  updatedAt?: Timestamp;
}

export interface PaymentGatewayConfig {
  cod: boolean;
  bkash: boolean;
  nagad: boolean;
  rocket: boolean;
  card: boolean;
  currency: string;
  deliveryFeeDhaka: number;
  deliveryFeeOutside: number;
  freeDeliveryThreshold: number;
}

export interface VideoRecord {
  id: string;
  category: MarketplaceSection;
  title: string;
  summary: string;
  videoUrl?: string;
  thumbnail: string;
  duration?: string;
  viewsLabel?: string;
  highlights?: string[];
  featured: boolean;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FaqRecord {
  id: string;
  questionBn: string;
  answerBn: string;
  questionEn: string;
  answerEn: string;
  category?: string;
  sortOrder: number;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
