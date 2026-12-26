export const ADMIN_EMAIL = 'masumranaakash1@gmail.com';
export const DEFAULT_OFFICE_ADDRESS = '37 No. Bagichartek, Rampura, Dhaka, Bangladesh';

export const SEED_STUDIO_IMAGES = {
  heroBanner: '/assets/herosectionImage.png',
  carSuvRed: '/src/assets/images/car_suv_red_1797679998900.jpg',
  carSedanWhite: '/src/assets/images/car_sedan_white_1797680000326.jpg',
  bikeSport: '/src/assets/images/bike_sport_showcase_1797679999193.jpg',
  propertyApartment: '/src/assets/images/property_modern_apartment_1797679999915.jpg',
  accessoryHelmetKit: '/src/assets/images/accessory_helmet_kit_1797679999231.jpg',
};

export interface SeedCategory {
  slug: string;
  name: string;
  section: 'cars' | 'bikes' | 'properties' | 'accessories';
  description: string;
  sortOrder: number;
}

// Demo data cleared — all marketplace data is managed dynamically in MongoDB.
export const SEED_CATEGORIES: SeedCategory[] = [];

export const SEED_CARS: Array<{
  id: string;
  category: string;
  subCategory: string;
  title: string;
  brand: string;
  model: string;
  year: number;
  price: number;
  negotiable: boolean;
  location: string;
  description: string;
  images: string[];
  specs: Record<string, string>;
  featured: boolean;
}> = [];

export const SEED_BIKES: typeof SEED_CARS = [];

export const SEED_PROPERTIES: typeof SEED_CARS = [];

export const SEED_ACCESSORIES: Array<Record<string, unknown>> = [];

export const SEED_REVIEWS: Array<Record<string, unknown>> = [];

export const SEED_USERS: Array<{
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  businessName: string;
  photoURL: string;
  role: string;
  status: string;
  verifiedSeller: boolean;
}> = [];

export const SEED_INQUIRIES: Array<Record<string, unknown>> = [];

export const SEED_ORDERS: Array<Record<string, unknown>> = [];

export const SEED_VIDEOS: Array<Record<string, unknown>> = [];
