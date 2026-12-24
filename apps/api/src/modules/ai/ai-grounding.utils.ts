import type {
  AiCuratedBoxDto,
  AiProductMatchDto,
  GiftCardTheme,
  Locale,
  PublicProductDto,
} from '@hagaty/shared-types';
import { computeMixAndMatchDiscount } from '../orders/orders.utils';

const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function normalizeArabicDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => ARABIC_DIGITS[d] ?? d);
}

export function extractBudgetFromText(text: string): number | undefined {
  const normalized = normalizeArabicDigits(text);
  // Look for explicit currency or budget phrasing first
  const patterns = [
    /(?:ميزاني[ةه]|حدود|بحد|أقصى|اقصى|تحت|أقل من|اقل من|حوالي|budget|under|max|around)\s*(\d{2,5})/i,
    /(\d{2,5})\s*(?:جنيه|ج\.م|ج|egp|le)/i,
  ];
  for (const rx of patterns) {
    const match = normalized.match(rx);
    if (match?.[1]) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n >= 50 && n <= 50000) return n;
    }
  }
  return undefined;
}

export type DetectedOccasion =
  | 'birthday'
  | 'anniversary'
  | 'graduation'
  | 'mothers_day'
  | 'housewarming'
  | 'self_care'
  | 'gift';

export function detectOccasionFromText(text: string): DetectedOccasion | undefined {
  const t = text.toLowerCase();
  if (/(عيد ميلاد|birthday|ميلاد)/i.test(t)) return 'birthday';
  if (/(زواج|خطوبة|ذكرى|anniversary|عيد جواز|زوجت|خطيبت)/i.test(t)) return 'anniversary';
  if (/(تخرج|نجاح|graduation)/i.test(t)) return 'graduation';
  if (/(ماما|أمي|امي|عيد الأم|mother|mom)/i.test(t)) return 'mothers_day';
  if (/(بيت جديد|مطبخ|شقة|عروسة|housewarming|kitchen|home)/i.test(t)) return 'housewarming';
  if (/(لنفسي|عناية|بشرة|شعر|تجميل|self|beauty|hair)/i.test(t)) return 'self_care';
  if (/(هدية|هديه|بوكس|مفاجأة|gift|box|present)/i.test(t)) return 'gift';
  return undefined;
}

const DOMAIN_SYNONYMS: Array<{ triggers: RegExp; boostTokens: string[] }> = [
  {
    triggers: /(شعر|توك|توكة|مشط|تجميل|ميكب|بشرة|بنات|أخت|اخت|صديقت|بنت|beauty|hair|makeup|skin)/i,
    boostTokens: ['شعر', 'تجميل', 'عناية', 'beauty', 'hair', 'بشرة', 'بنات'],
  },
  {
    triggers: /(مطبخ|بيت|منزل|تنظيم|منظم|ديكور|شقة|home|kitchen|organizer)/i,
    boostTokens: ['مطبخ', 'بيت', 'تنظيم', 'منزل', 'home', 'kitchen'],
  },
  {
    triggers: /(إكسسوار|اكسسوار|سلسلة|خاتم|حلق|شنطة|موضة|شيك|fashion|accessories|jewelry)/i,
    boostTokens: ['إكسسوار', 'اكسسوار', 'fashion', 'accessories', 'شيك', 'موضة'],
  },
  {
    triggers: /(موبايل|شاحن|سماعة|كابل|تكنولوجيا|تقنية|mobile|tech|phone|cable|charger)/i,
    boostTokens: ['موبايل', 'تقنية', 'mobile', 'tech', 'شاحن', 'سماعة'],
  },
  {
    triggers: /(هدية|هديه|بوكس|باقة|مفاجأة|gift|bundle|box)/i,
    boostTokens: ['هدية', 'بوكس', 'باقة', 'gift', 'bundle'],
  },
];

export function scoreProductsLocally(
  products: PublicProductDto[],
  categoryNamesById: Map<string, string>,
  message: string,
  budgetEgp: number | undefined,
  locale: Locale,
): AiProductMatchDto[] {
  const inStock = products.filter((p) => p.inStock);
  const pool = inStock.length > 0 ? inStock : products;

  const queryLower = normalizeArabicDigits(message).toLowerCase();
  const queryWords = queryLower
    .split(/[\s،,.;:!?؟/\\-]+/)
    .filter((w) => w.length >= 2);

  const boostedTokens = new Set<string>();
  for (const group of DOMAIN_SYNONYMS) {
    if (group.triggers.test(queryLower)) {
      for (const tok of group.boostTokens) boostedTokens.add(tok.toLowerCase());
    }
  }

  const scored = pool.map((product) => {
    let score = 55;
    const reasonsAr: string[] = [];
    const reasonsEn: string[] = [];

    const catText = product.categoryIds
      .map((id) => categoryNamesById.get(id) ?? '')
      .join(' ');
    const haystack = [
      product.name.ar,
      product.name.en ?? '',
      product.shortDescription?.ar ?? '',
      product.shortDescription?.en ?? '',
      product.tags.join(' '),
      product.benefitsAr.join(' '),
      product.benefitsEn.join(' '),
      catText,
    ]
      .join(' ')
      .toLowerCase();

    let wordHits = 0;
    for (const w of queryWords) {
      if (haystack.includes(w)) wordHits += 1;
    }
    if (wordHits > 0) {
      score += Math.min(30, wordHits * 12);
      reasonsAr.push('مطابق مباشرة لطلبك');
      reasonsEn.push('Directly matches your request');
    }

    let synonymHits = 0;
    for (const tok of boostedTokens) {
      if (haystack.includes(tok)) synonymHits += 1;
    }
    if (synonymHits > 0) {
      score += Math.min(22, synonymHits * 8);
      if (reasonsAr.length === 0) {
        reasonsAr.push('مناسب جدًا للاهتمام والقسم المطلوب');
        reasonsEn.push('Great fit for your category & vibe');
      }
    }

    if (budgetEgp) {
      if (product.basePrice <= budgetEgp) {
        score += 18;
        reasonsAr.push(`داخل ميزانيتك (${product.basePrice} ج.م)`);
        reasonsEn.push(`Within your ${budgetEgp} EGP budget`);
      } else if (product.basePrice <= budgetEgp * 1.15) {
        score += 4;
      } else {
        score -= 22;
      }
    }

    if (product.isFeatured) {
      score += 6;
    }
    if (product.compareAtPrice && product.compareAtPrice > product.basePrice) {
      const savePct = Math.round(
        ((product.compareAtPrice - product.basePrice) / product.compareAtPrice) * 100,
      );
      score += 7;
      reasonsAr.push(`عليه خصم حالي ${savePct}%`);
      reasonsEn.push(`Currently ${savePct}% off`);
    }

    const finalScore = Math.min(99, Math.max(45, score));
    const reason =
      locale === 'ar'
        ? reasonsAr.slice(0, 2).join(' • ') || 'اختيار مميز ومتوفر للشحن الفوري'
        : reasonsEn.slice(0, 2).join(' • ') || 'Curated in-stock HAGATY pick';

    return { product, matchScore: finalScore, reason };
  });

  return scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, 4);
}

export function defaultGiftCardForOccasion(
  occasion: DetectedOccasion | undefined,
  locale: Locale,
): { message: string; theme: GiftCardTheme } {
  if (locale === 'en') {
    switch (occasion) {
      case 'birthday':
        return {
          message: 'Wishing you a joyful birthday filled with elegance and happy moments!',
          theme: 'rose_gold',
        };
      case 'anniversary':
        return {
          message: 'Celebrating every beautiful moment together — chosen with love.',
          theme: 'midnight',
        };
      case 'graduation':
        return {
          message: 'Congratulations on your well-deserved success! Wishing you endless brilliance.',
          theme: 'emerald',
        };
      case 'mothers_day':
        return {
          message: 'To the warmest heart in our lives — thank you for everything you do.',
          theme: 'rose_gold',
        };
      case 'housewarming':
        return {
          message: 'May your new home always be filled with comfort, beauty, and joy.',
          theme: 'emerald',
        };
      default:
        return {
          message: 'A thoughtfully curated gift selected especially for you from HAGATY.',
          theme: 'rose_gold',
        };
    }
  }

  switch (occasion) {
    case 'birthday':
      return {
        message: 'كل سنة وأنتِ طيبة وبأجمل حال! هدية مختارة بعناية عشان تفرح قلبك في يومك المميز.',
        theme: 'rose_gold',
      };
    case 'anniversary':
      return {
        message: 'لكل لحظة جميلة جمعتنا سوا.. هدية بسيطة تعبّر عن غلاوتك عندي.',
        theme: 'midnight',
      };
    case 'graduation':
      return {
        message: 'ألف مبروك التخرج والنجاح المشرف! ومن نجاح لأكبر دايمًا يا رب.',
        theme: 'emerald',
      };
    case 'mothers_day':
      return {
        message: 'لست الحبايب وأغلى نعمة في حياتي.. ربنا يخليكِ لينا ويديم ضحكتك.',
        theme: 'rose_gold',
      };
    case 'housewarming':
      return {
        message: 'ألف مبروك البيت الجديد! جعله الله بيت سعادة وهنا وبركة دايمًا.',
        theme: 'emerald',
      };
    default:
      return {
        message: 'هدية مختارة بعناية خصيصًا لك من حاجاتي.. أتمنى تعجبك وتفرحك!',
        theme: 'rose_gold',
      };
  }
}

export function buildVerifiedCuratedBox(
  candidates: PublicProductDto[],
  freeShippingThresholdEgp: number,
  occasion: DetectedOccasion | undefined,
  locale: Locale,
  budgetEgp?: number,
  customCardMessage?: string,
  customTheme?: GiftCardTheme,
): AiCuratedBoxDto | undefined {
  const inStock = candidates.filter((p) => p.inStock);
  if (inStock.length < 3) return undefined;

  // Pick 3 (or 4 if fits budget nicely)
  let picked = inStock.slice(0, 3);
  if (inStock.length >= 4 && (!budgetEgp || inStock.slice(0, 4).reduce((s, p) => s + p.basePrice, 0) * 0.85 <= budgetEgp * 1.15)) {
    picked = inStock.slice(0, 4);
  }

  const rawSubtotal = picked.reduce((sum, p) => sum + p.basePrice, 0);
  const { bundleDiscount, bundleDiscountTierPct } = computeMixAndMatchDiscount(
    picked.length,
    rawSubtotal,
  );
  const finalTotal = Math.max(0, rawSubtotal - bundleDiscount);
  const freeShippingUnlocked =
    freeShippingThresholdEgp > 0 && finalTotal >= freeShippingThresholdEgp;

  const fallbackCard = defaultGiftCardForOccasion(occasion, locale);

  return {
    title:
      locale === 'ar'
        ? `بوكس مقترح لك (${picked.length} منتجات بخصم ${bundleDiscountTierPct}%)`
        : `Curated Box for You (${picked.length} items — ${bundleDiscountTierPct}% OFF)`,
    subtitle:
      locale === 'ar'
        ? freeShippingUnlocked
          ? 'يشمل الخصم التلقائي + شحن مجاني لكل محافظات مصر + كارت إهداء مطبوع!'
          : 'يشمل خصم البوكس التلقائي + كارت إهداء مطبوع مجانًا!'
        : freeShippingUnlocked
          ? 'Includes auto box discount + FREE shipping across Egypt + printed gift card!'
          : 'Includes auto box discount + free luxury printed gift card!',
    items: picked,
    rawSubtotal,
    bundleDiscountTierPct,
    bundleDiscount,
    finalTotal,
    freeShippingUnlocked,
    suggestedGiftCardMessage: customCardMessage?.trim() || fallbackCard.message,
    suggestedGiftTheme: customTheme || fallbackCard.theme,
  };
}
