'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { CartItemInput, GiftCardTheme } from '@hagaty/shared-types';

export interface GiftCardDraft {
  giftWrap: boolean;
  giftRecipientName: string;
  giftCardMessage: string;
  giftCardTheme: GiftCardTheme;
}

export interface StoredCartItem extends CartItemInput {
  key: string;
  nameAr: string;
  nameEn?: string;
  variantLabel?: string;
  unitPriceHint: number;
  imageUrl?: string;
}

export interface UtmAttribution {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  referrerDomain?: string;
  landingPage?: string;
}

interface CartContextValue {
  items: StoredCartItem[];
  totalCount: number;
  addItem: (item: Omit<StoredCartItem, 'key'>) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  attribution: UtmAttribution;
  giftCard: GiftCardDraft;
  setGiftCard: (next: GiftCardDraft) => void;
}

const DEFAULT_GIFT_CARD: GiftCardDraft = {
  giftWrap: false,
  giftRecipientName: '',
  giftCardMessage: '',
  giftCardTheme: 'rose_gold',
};

const CartContext = createContext<CartContextValue>({
  items: [],
  totalCount: 0,
  addItem: () => {},
  updateQuantity: () => {},
  removeItem: () => {},
  clearCart: () => {},
  attribution: {},
  giftCard: DEFAULT_GIFT_CARD,
  setGiftCard: () => {},
});

const CART_KEY = 'hagaty_cart_v1';
const UTM_KEY = 'hagaty_utm_v1';
const GIFT_KEY = 'hagaty_gift_card_v1';

export function buildCartKey(item: {
  itemType: 'product' | 'bundle';
  productId?: string;
  variantId?: string;
  bundleId?: string;
}): string {
  if (item.itemType === 'bundle') return `bundle:${item.bundleId}`;
  return `product:${item.productId}:${item.variantId || 'base'}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<StoredCartItem[]>([]);
  const [attribution, setAttribution] = useState<UtmAttribution>({});
  const [giftCard, setGiftCardState] = useState<GiftCardDraft>(DEFAULT_GIFT_CARD);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      }
      const rawGift = window.localStorage.getItem(GIFT_KEY);
      if (rawGift) {
        const parsedGift = JSON.parse(rawGift);
        if (parsedGift && typeof parsedGift === 'object') {
          setGiftCardState({ ...DEFAULT_GIFT_CARD, ...parsedGift });
        }
      }
    } catch {
      // ignore corrupted storage
    }

    // Capture UTM & referrer attribution on landing (privacy-conscious, zero PII)
    try {
      const existingRaw = window.sessionStorage.getItem(UTM_KEY);
      const existing: UtmAttribution = existingRaw ? JSON.parse(existingRaw) : {};
      const params = new URLSearchParams(window.location.search);
      const next: UtmAttribution = {
        ...existing,
        landingPage: existing.landingPage || window.location.pathname,
      };
      if (params.get('utm_source')) next.utmSource = params.get('utm_source')!;
      if (params.get('utm_medium')) next.utmMedium = params.get('utm_medium')!;
      if (params.get('utm_campaign')) next.utmCampaign = params.get('utm_campaign')!;
      if (params.get('utm_content')) next.utmContent = params.get('utm_content')!;
      if (params.get('utm_term')) next.utmTerm = params.get('utm_term')!;
      if (!next.referrerDomain && document.referrer) {
        try {
          const refHost = new URL(document.referrer).hostname;
          if (refHost && refHost !== window.location.hostname) {
            next.referrerDomain = refHost;
          }
        } catch {
          // ignore
        }
      }
      window.sessionStorage.setItem(UTM_KEY, JSON.stringify(next));
      setAttribution(next);
    } catch {
      // ignore
    }
  }, []);

  function writeStorage(next: StoredCartItem[]) {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function addItem(input: Omit<StoredCartItem, 'key'>) {
    const key = buildCartKey(input);
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      const next = existing
        ? prev.map((i) =>
            i.key === key
              ? { ...i, quantity: Math.min(50, i.quantity + input.quantity) }
              : i,
          )
        : [...prev, { ...input, key }];
      writeStorage(next);
      return next;
    });
  }

  function updateQuantity(key: string, quantity: number) {
    setItems((prev) => {
      const next =
        quantity <= 0
          ? prev.filter((i) => i.key !== key)
          : prev.map((i) =>
              i.key === key ? { ...i, quantity: Math.min(50, quantity) } : i,
            );
      writeStorage(next);
      return next;
    });
  }

  function removeItem(key: string) {
    setItems((prev) => {
      const next = prev.filter((i) => i.key !== key);
      writeStorage(next);
      return next;
    });
  }

  function setGiftCard(next: GiftCardDraft) {
    setGiftCardState(next);
    try {
      window.localStorage.setItem(GIFT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  function clearCart() {
    setItems([]);
    setGiftCardState(DEFAULT_GIFT_CARD);
    try {
      window.localStorage.removeItem(CART_KEY);
      window.localStorage.removeItem(GIFT_KEY);
    } catch {
      // ignore
    }
  }

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        totalCount,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        attribution,
        giftCard,
        setGiftCard,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
