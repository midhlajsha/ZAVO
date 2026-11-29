import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { CartItem, Category, Product, SiteSettings } from '../types';
import { apiRequest } from '../lib/api';
import { SAMPLE_CATEGORIES, SAMPLE_PRODUCTS, SAMPLE_SETTINGS } from '../data/sampleCatalog';
import { useAuth } from './AuthContext';

interface StoreContextValue {
  products: Product[];
  categories: Category[];
  settings: SiteSettings;
  usingSampleData: boolean;
  catalogLoading: boolean;
  cart: CartItem[];
  wishlist: string[];
  cartCount: number;
  addToCart: (item: CartItem) => void;
  updateCartQuantity: (productId: string, variantId: string | undefined, quantity: number) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  refreshCatalog: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_KEY = 'zavo_cart_v1';
const WISHLIST_KEY = 'zavo_wishlist_v1';

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>(SAMPLE_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(SAMPLE_CATEGORIES);
  const [settings, setSettings] = useState<SiteSettings>(SAMPLE_SETTINGS);
  const [usingSampleData, setUsingSampleData] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refreshCatalog = async () => {
    if (isMountedRef.current) setCatalogLoading(true);
    try {
      const [prodRes, catRes, setRes] = await Promise.all([
        apiRequest<{ items: Product[] }>('/catalog/products?limit=48'),
        apiRequest<{ items: Category[] }>('/catalog/categories'),
        apiRequest<{ settings: SiteSettings | null }>('/catalog/settings'),
      ]);
      if (!isMountedRef.current) return;
      if (prodRes.items.length > 0) {
        setProducts(prodRes.items);
        setUsingSampleData(false);
      }
      if (catRes.items.length > 0) {
        setCategories(catRes.items);
      }
      if (setRes.settings) {
        setSettings(setRes.settings);
      }
    } catch {
      // Keep clearly labeled sample fallback when backend/Firestore isn't configured yet
      if (isMountedRef.current) setUsingSampleData(true);
    } finally {
      if (isMountedRef.current) setCatalogLoading(false);
    }
  };

  useEffect(() => {
    refreshCatalog();
  }, []);

  // Persist locally
  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    if (user) {
      apiRequest('/customer/cart', {
        method: 'PUT',
        body: JSON.stringify({
          items: cart.map(({ productId, variantId, size, color, quantity }) => ({
            productId,
            variantId,
            size,
            color,
            quantity,
          })),
        }),
      }).catch(() => {});
    }
  }, [cart, user]);

  useEffect(() => {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    if (user) {
      apiRequest('/customer/wishlist', {
        method: 'PUT',
        body: JSON.stringify({ productIds: wishlist }),
      }).catch(() => {});
    }
  }, [wishlist, user]);

  const addToCart = (newItem: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === newItem.productId && i.variantId === newItem.variantId
      );
      if (idx > -1) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(20, next[idx].quantity + newItem.quantity),
        };
        return next;
      }
      return [...prev, newItem];
    });
  };

  const updateCartQuantity = (productId: string, variantId: string | undefined, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId && i.variantId === variantId
          ? { ...i, quantity: Math.min(20, quantity) }
          : i
      )
    );
  };

  const removeFromCart = (productId: string, variantId?: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
    );
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const isInWishlist = (productId: string) => wishlist.includes(productId);

  const hydratedCart = cart.map((item) => ({
    ...item,
    product: item.product || products.find((p) => p.id === item.productId),
  }));

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        settings,
        usingSampleData,
        catalogLoading,
        cart: hydratedCart,
        wishlist,
        cartCount,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        toggleWishlist,
        isInWishlist,
        refreshCatalog,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
