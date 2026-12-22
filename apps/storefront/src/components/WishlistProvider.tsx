'use client';

import { createContext, useContext, useEffect, useState } from 'react';

export interface SavedProductPreview {
  id: string;
  slug: string;
  nameAr: string;
  nameEn?: string;
  basePrice: number;
  compareAtPrice?: number;
  imageUrl?: string;
  inStock: boolean;
}

interface WishlistContextValue {
  wishlist: SavedProductPreview[];
  recentlyViewed: SavedProductPreview[];
  isWishlisted: (id: string) => boolean;
  toggleWishlist: (product: SavedProductPreview) => void;
  recordViewed: (product: SavedProductPreview) => void;
}

const WishlistContext = createContext<WishlistContextValue>({
  wishlist: [],
  recentlyViewed: [],
  isWishlisted: () => false,
  toggleWishlist: () => {},
  recordViewed: () => {},
});

const WISHLIST_KEY = 'hagaty_wishlist_v1';
const RECENT_KEY = 'hagaty_recent_v1';

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlist, setWishlist] = useState<SavedProductPreview[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<SavedProductPreview[]>([]);

  useEffect(() => {
    try {
      const w = window.localStorage.getItem(WISHLIST_KEY);
      if (w) setWishlist(JSON.parse(w));
      const r = window.localStorage.getItem(RECENT_KEY);
      if (r) setRecentlyViewed(JSON.parse(r));
    } catch {
      // ignore
    }
  }, []);

  function isWishlisted(id: string) {
    return wishlist.some((p) => p.id === id);
  }

  function toggleWishlist(product: SavedProductPreview) {
    setWishlist((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      const next = exists
        ? prev.filter((p) => p.id !== product.id)
        : [product, ...prev];
      try {
        window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function recordViewed(product: SavedProductPreview) {
    setRecentlyViewed((prev) => {
      const next = [product, ...prev.filter((p) => p.id !== product.id)].slice(0, 6);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        recentlyViewed,
        isWishlisted,
        toggleWishlist,
        recordViewed,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  return useContext(WishlistContext);
}
