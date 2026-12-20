import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  addToWishlist,
  ensureUserProfile,
  fetchLocalMeApi,
  fetchMarketplaceSettings,
  fetchUserWishlist,
  LocalAuthUser,
  loginWithEmailApi,
  registerWithEmailApi,
  removeFromWishlist,
  setLocalAuthToken,
} from '../lib/firestoreApi';
import {
  AccessoryItem,
  CartItem,
  ListingItem,
  MarketplaceSettings,
  UserPrivate,
  WishlistRecord,
} from '../types/marketplace';
import { ADMIN_EMAIL, DEFAULT_OFFICE_ADDRESS, parseFirestoreError } from '../lib/validation';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  route: string;
  navigate: (path: string) => void;
  authReady: boolean;
  user: User | LocalAuthUser | null;
  profile: UserPrivate | null;
  isAdmin: boolean;
  refreshProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<LocalAuthUser>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<LocalAuthUser>;
  logout: () => Promise<void>;
  settings: MarketplaceSettings;
  refreshSettings: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: AccessoryItem, quantity?: number) => void;
  buyNow: (product: AccessoryItem, quantity?: number) => void;
  updateCartQty: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  selectedLocation: string;
  setSelectedLocation: (loc: string) => void;
  detectLocation: () => void;
  detectingLocation: boolean;
  wishlist: WishlistRecord[];
  isWishlisted: (itemId: string) => boolean;
  toggleWishlistListing: (listing: ListingItem) => Promise<void>;
  toggleWishlistAccessory: (accessory: AccessoryItem) => Promise<void>;
  refreshWishlist: () => Promise<void>;
  inquiryTarget: { listing?: ListingItem; recipientId?: string; title?: string } | null;
  openInquiryModal: (target: { listing?: ListingItem; recipientId?: string; title?: string }) => void;
  closeInquiryModal: () => void;
  notify: (text: string, type?: ToastMessage['type']) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const CART_STORAGE_KEY = 'carnhomes_cart_v1';
const LOCATION_STORAGE_KEY = 'carnhomes_location_v1';

function readInitialHash(): string {
  const hash = window.location.hash.replace(/^#/, '');
  return hash || '/';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<string>(readInitialHash);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | LocalAuthUser | null>(null);
  const [profile, setProfile] = useState<UserPrivate | null>(null);
  const [settings, setSettings] = useState<MarketplaceSettings>({
    officeAddress: DEFAULT_OFFICE_ADDRESS,
    whatsappNumber: '',
    contactEmail: '',
    contactPhone: '',
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as CartItem[];
    } catch {
      // ignore invalid storage
    }
    return [];
  });
  const [wishlist, setWishlist] = useState<WishlistRecord[]>([]);
  const [selectedLocation, setSelectedLocationState] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCATION_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [inquiryTarget, setInquiryTarget] = useState<{
    listing?: ListingItem;
    recipientId?: string;
    title?: string;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, type: ToastMessage['type'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
      window.setTimeout(() => dismissToast(id), 4000);
    },
    [dismissToast]
  );

  const navigate = useCallback((path: string) => {
    const clean = path.startsWith('/') ? path : `/${path}`;
    window.location.hash = `#${clean}`;
    setRoute(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(readInitialHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota errors
    }
  }, [cart]);

  const setSelectedLocation = useCallback((loc: string) => {
    setSelectedLocationState(loc);
    try {
      if (loc) localStorage.setItem(LOCATION_STORAGE_KEY, loc);
      else localStorage.removeItem(LOCATION_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      notify('আপনার ব্রাউজার লোকেশন সাপোর্ট করে না। তালিকা থেকে এলাকা বেছে নিন।', 'info');
      return;
    }
    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        let matched = 'Dhaka';
        if (latitude >= 22.1 && latitude <= 22.6 && longitude >= 91.6 && longitude <= 92.1) {
          matched = 'Chattogram';
        } else if (latitude >= 24.7 && latitude <= 25.1 && longitude >= 91.7 && longitude <= 92.1) {
          matched = 'Sylhet';
        } else if (latitude >= 24.2 && latitude <= 24.5 && longitude >= 88.4 && longitude <= 88.8) {
          matched = 'Rajshahi';
        } else if (latitude >= 22.6 && latitude <= 23.0 && longitude >= 89.4 && longitude <= 89.7) {
          matched = 'Khulna';
        } else if (latitude >= 23.9 && latitude <= 24.2 && longitude >= 90.2 && longitude <= 90.6) {
          matched = 'Gazipur';
        } else if (latitude >= 23.5 && latitude <= 23.72 && longitude >= 90.45 && longitude <= 90.65) {
          matched = 'Narayanganj';
        } else if (latitude >= 23.7 && latitude <= 23.95 && longitude >= 90.3 && longitude <= 90.5) {
          matched = 'Dhaka';
        }
        setSelectedLocation(matched);
        setDetectingLocation(false);
        notify(`আপনার বর্তমান এলাকা শনাক্ত হয়েছে: ${matched}`, 'success');
      },
      () => {
        setDetectingLocation(false);
        notify('লোকেশন অনুমতি পাওয়া যায়নি। তালিকা থেকে আপনার এলাকা নির্বাচন করুন।', 'info');
      },
      { timeout: 8000 }
    );
  }, [notify, setSelectedLocation]);

  const refreshSettings = useCallback(async () => {
    const data = await fetchMarketplaceSettings();
    setSettings(data);
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const loadUserContext = useCallback(async (authUser: User | LocalAuthUser) => {
    try {
      const prof = await ensureUserProfile({
        uid: authUser.uid,
        displayName: authUser.displayName,
        email: authUser.email,
        emailVerified: authUser.emailVerified,
        photoURL: authUser.photoURL,
      });
      setProfile(prof);
      const wl = await fetchUserWishlist(authUser.uid);
      setWishlist(wl);
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  }, [notify]);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const localUser = await fetchLocalMeApi();
        if (active && localUser) {
          setUser(localUser);
          setAuthReady(true);
          void loadUserContext(localUser);
        }
      } catch {
        // ignore local session restore error
      }
    };
    void bootstrap();

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      if (firebaseUser) {
        setUser(firebaseUser);
        setAuthReady(true);
        void loadUserContext(firebaseUser);
      } else {
        setUser((prev) => {
          if (prev && 'role' in prev) return prev;
          setProfile(null);
          setWishlist([]);
          return null;
        });
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [loadUserContext]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadUserContext(user);
    }
  }, [loadUserContext, user]);

  const refreshWishlist = useCallback(async () => {
    if (user) {
      const wl = await fetchUserWishlist(user.uid);
      setWishlist(wl);
    }
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setLocalAuthToken(null);
      notify('সফলভাবে লগইন হয়েছে।', 'success');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  }, [notify]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const { user: localUser } = await loginWithEmailApi(email, password);
      setUser(localUser);
      setAuthReady(true);
      await loadUserContext(localUser);
      return localUser;
    },
    [loadUserContext]
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const { user: localUser } = await registerWithEmailApi(name, email, password);
      setUser(localUser);
      setAuthReady(true);
      await loadUserContext(localUser);
      return localUser;
    },
    [loadUserContext]
  );

  const logout = useCallback(async () => {
    try {
      setLocalAuthToken(null);
      if (auth.currentUser) {
        await signOut(auth);
      }
      setUser(null);
      setProfile(null);
      setWishlist([]);
      notify('কারএনহোমস থেকে লগআউট হয়েছেন।', 'info');
      navigate('/');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  }, [navigate, notify]);

  const isAdmin = Boolean(
    user &&
      ((user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL) ||
        ('role' in user && user.role === 'admin') ||
        profile?.role === 'admin')
  );

  // Cart operations
  const addToCart = useCallback(
    (product: AccessoryItem, quantity = 1) => {
      if (product.stock <= 0) {
        notify('পণ্যটি বর্তমানে স্টকে নেই।', 'error');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            productId: product.id,
            title: product.title,
            price: product.price,
            image: product.images[0] || '',
            quantity: Math.min(product.stock, quantity),
            stock: product.stock,
            category: product.category,
          },
        ];
      });
      notify(`"${product.title}" কার্টে যোগ হয়েছে।`, 'success');
      setCartOpen(true);
    },
    [notify]
  );

  const buyNow = useCallback(
    (product: AccessoryItem, quantity = 1) => {
      if (product.stock <= 0) {
        notify('পণ্যটি বর্তমানে স্টকে নেই।', 'error');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          return prev.map((i) => (i.productId === product.id ? { ...i, quantity: nextQty } : i));
        }
        return [
          ...prev,
          {
            productId: product.id,
            title: product.title,
            price: product.price,
            image: product.images[0] || '',
            quantity: Math.min(product.stock, quantity),
            stock: product.stock,
            category: product.category,
          },
        ];
      });
      setCartOpen(false);
      navigate('/checkout');
    },
    [navigate, notify]
  );

  const updateCartQty = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.min(i.stock, quantity) } : i
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const cartSubtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  // Wishlist operations
  const isWishlisted = useCallback(
    (itemId: string) => wishlist.some((w) => w.itemId === itemId),
    [wishlist]
  );

  const toggleWishlistListing = useCallback(
    async (listing: ListingItem) => {
      if (!user) {
        notify('উইশলিস্টে সেভ করতে অনুগ্রহ করে লগইন করুন।', 'info');
        navigate('/auth');
        return;
      }
      const existing = wishlist.find((w) => w.itemId === listing.id);
      try {
        if (existing) {
          await removeFromWishlist(existing.id);
          setWishlist((prev) => prev.filter((w) => w.id !== existing.id));
          notify('উইশলিস্ট থেকে সরানো হয়েছে।', 'info');
        } else {
          const added = await addToWishlist({
            userId: user.uid,
            itemId: listing.id,
            itemType: 'listing',
            title: listing.title,
            price: listing.price,
            image: listing.images[0] || '',
            location: listing.location,
          });
          setWishlist((prev) => [...prev, added]);
          notify('উইশলিস্টে সেভ করা হয়েছে।', 'success');
        }
      } catch (err) {
        notify(parseFirestoreError(err), 'error');
      }
    },
    [navigate, notify, user, wishlist]
  );

  const toggleWishlistAccessory = useCallback(
    async (accessory: AccessoryItem) => {
      if (!user) {
        notify('উইশলিস্টে সেভ করতে অনুগ্রহ করে লগইন করুন।', 'info');
        navigate('/auth');
        return;
      }
      const existing = wishlist.find((w) => w.itemId === accessory.id);
      try {
        if (existing) {
          await removeFromWishlist(existing.id);
          setWishlist((prev) => prev.filter((w) => w.id !== existing.id));
          notify('উইশলিস্ট থেকে সরানো হয়েছে।', 'info');
        } else {
          const added = await addToWishlist({
            userId: user.uid,
            itemId: accessory.id,
            itemType: 'accessory',
            title: accessory.title,
            price: accessory.price,
            image: accessory.images[0] || '',
          });
          setWishlist((prev) => [...prev, added]);
          notify('এক্সেসরিজ উইশলিস্টে সেভ হয়েছে।', 'success');
        }
      } catch (err) {
        notify(parseFirestoreError(err), 'error');
      }
    },
    [navigate, notify, user, wishlist]
  );

  const openInquiryModal = useCallback(
    (target: { listing?: ListingItem; recipientId?: string; title?: string }) => {
      setInquiryTarget(target);
    },
    []
  );
  const closeInquiryModal = useCallback(() => setInquiryTarget(null), []);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        authReady,
        user,
        profile,
        isAdmin,
        refreshProfile,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        settings,
        refreshSettings,
        cart,
        cartCount,
        cartSubtotal,
        cartOpen,
        setCartOpen,
        addToCart,
        buyNow,
        updateCartQty,
        removeFromCart,
        clearCart,
        selectedLocation,
        setSelectedLocation,
        detectLocation,
        detectingLocation,
        wishlist,
        isWishlisted,
        toggleWishlistListing,
        toggleWishlistAccessory,
        refreshWishlist,
        inquiryTarget,
        openInquiryModal,
        closeInquiryModal,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
