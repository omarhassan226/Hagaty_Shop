import { describe, expect, it } from 'vitest';
import type { PublicProductDto } from '@hagaty/shared-types';
import {
  adminAiAdvisorSchema,
  adminAiAutofillSchema,
  aiConciergeChatSchema,
} from '@hagaty/validation';
import {
  buildVerifiedCuratedBox,
  detectOccasionFromText,
  extractBudgetFromText,
  scoreProductsLocally,
} from './ai-grounding.utils';
import {
  buildGeminiModelChain,
  DEFAULT_GEMINI_MODEL_CHAIN,
  resetCachedGeminiModel,
} from './gemini-client';

const MOCK_PRODUCTS: PublicProductDto[] = [
  {
    id: 'p1',
    sku: 'HGT-HAIR-01',
    name: { ar: 'طقم توك شعر ستان فاخر', en: 'Luxury Satin Hair Scrunchies Set' },
    slug: 'satin-hair-set',
    shortDescription: { ar: 'توك شعر ناعمة لا تسبب تقصف', en: 'Gentle satin scrunchies' },
    categoryIds: ['cat-beauty'],
    benefitsAr: ['ناعم على الشعر'],
    benefitsEn: ['Gentle on hair'],
    specs: [],
    images: [],
    hasVariants: false,
    variants: [],
    basePrice: 140,
    compareAtPrice: 180,
    inStock: true,
    tags: ['شعر', 'تجميل', 'بنات'],
    isFeatured: true,
  },
  {
    id: 'p2',
    sku: 'HGT-KITCH-01',
    name: { ar: 'منظم توابل دوار للمطبخ', en: 'Rotating Kitchen Spice Organizer' },
    slug: 'spice-organizer',
    shortDescription: { ar: 'يوفر مساحة في المطبخ', en: 'Space saving kitchen organizer' },
    categoryIds: ['cat-home'],
    benefitsAr: ['تنظيم عملي للمطبخ'],
    benefitsEn: ['Practical kitchen storage'],
    specs: [],
    images: [],
    hasVariants: false,
    variants: [],
    basePrice: 220,
    inStock: true,
    tags: ['مطبخ', 'تنظيم', 'بيت'],
    isFeatured: false,
  },
  {
    id: 'p3',
    sku: 'HGT-FASH-01',
    name: { ar: 'سلسلة ذهبية ناعمة ستانلس', en: 'Stainless Gold Minimal Necklace' },
    slug: 'gold-necklace',
    shortDescription: { ar: 'لا يتغير لونها ومناسبة للهدايا', en: 'Tarnish-free gift necklace' },
    categoryIds: ['cat-fashion'],
    benefitsAr: ['ضد الصدأ'],
    benefitsEn: ['Anti-tarnish'],
    specs: [],
    images: [],
    hasVariants: false,
    variants: [],
    basePrice: 190,
    inStock: true,
    tags: ['إكسسوار', 'هدية', 'شيك'],
    isFeatured: true,
  },
];

describe('AI Concierge Grounding & Anti-Hallucination Utilities', () => {
  it('extracts EGP budgets from Egyptian Arabic, Arabic-Indic digits, and English', () => {
    expect(extractBudgetFromText('عايز هدية في حدود 400 جنيه')).toBe(400);
    expect(extractBudgetFromText('ميزانية ٤٥٠ ج.م')).toBe(450);
    expect(extractBudgetFromText('Gift ideas under 350 EGP')).toBe(350);
    expect(extractBudgetFromText('رشحلي منتج حلو')).toBeUndefined();
  });

  it('detects customer occasions accurately in Arabic and English', () => {
    expect(detectOccasionFromText('هدية لعيد ميلاد أختي')).toBe('birthday');
    expect(detectOccasionFromText('حاجات لتنظيم المطبخ للبيت الجديد')).toBe('housewarming');
    expect(detectOccasionFromText('Graduation gift for my friend')).toBe('graduation');
  });

  it('scores real in-stock catalog products accurately based on intent and budget', () => {
    const catMap = new Map([
      ['cat-beauty', 'تجميل وشعر Beauty Hair'],
      ['cat-home', 'البيت والمطبخ Home Kitchen'],
      ['cat-fashion', 'إكسسوارات Fashion'],
    ]);
    const kitchenMatches = scoreProductsLocally(
      MOCK_PRODUCTS,
      catMap,
      'عايز منظم للمطبخ في حدود 250 جنيه',
      250,
      'ar',
    );
    expect(kitchenMatches[0]?.product.id).toBe('p2');
    expect(kitchenMatches[0]?.matchScore).toBeGreaterThanOrEqual(80);
  });

  it('builds a verified curated gift box with authoritative 10% discount and free shipping check', () => {
    const box = buildVerifiedCuratedBox(MOCK_PRODUCTS, 450, 'birthday', 'ar');
    expect(box).toBeDefined();
    expect(box?.items).toHaveLength(3);
    expect(box?.rawSubtotal).toBe(550);
    expect(box?.bundleDiscountTierPct).toBe(10);
    expect(box?.bundleDiscount).toBe(55);
    expect(box?.finalTotal).toBe(495);
    expect(box?.freeShippingUnlocked).toBe(true);
    expect(box?.suggestedGiftCardMessage).toContain('كل سنة');
  });

  it('validates concierge request payloads (text or image required)', () => {
    expect(aiConciergeChatSchema.safeParse({ message: '', locale: 'ar' }).success).toBe(false);
    expect(
      aiConciergeChatSchema.safeParse({ message: 'عايز هدية', locale: 'ar' }).success,
    ).toBe(true);
    expect(
      aiConciergeChatSchema.safeParse({
        message: '',
        locale: 'ar',
        imageBase64: 'data:image/jpeg;base64,AAAA',
        imageMimeType: 'image/jpeg',
      }).success,
    ).toBe(true);
  });

  it('validates admin AI autofill & advisor schemas across all entity types', () => {
    expect(
      adminAiAutofillSchema.safeParse({
        entityType: 'product',
        prompt: 'منظم مكياج أكريليك',
        locale: 'ar',
        context: { costPrice: 80 },
      }).success,
    ).toBe(true);
    expect(
      adminAiAutofillSchema.safeParse({
        entityType: 'invalid_type',
        prompt: 'test',
      }).success,
    ).toBe(false);
    expect(
      adminAiAdvisorSchema.safeParse({
        question: 'إزاي أزود صافي الربح؟',
        locale: 'ar',
      }).success,
    ).toBe(true);
  });

  it('builds a deduplicated Gemini multi-model fallback chain', () => {
    resetCachedGeminiModel();
    const chain = buildGeminiModelChain('models/gemini-3.5-flash-lite', 'gemini-3.5-flash,gemini-2.0-flash');
    expect(chain[0]).toBe('gemini-3.5-flash-lite');
    expect(chain).toContain('gemini-3.5-flash');
    expect(chain).toContain('gemini-flash-latest');
    expect(new Set(chain).size).toBe(chain.length);
    expect(chain.length).toBeGreaterThanOrEqual(DEFAULT_GEMINI_MODEL_CHAIN.length);
  });
});
