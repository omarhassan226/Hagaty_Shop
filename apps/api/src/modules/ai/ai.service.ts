import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type {
  AiConciergeResponseDto,
  AiProductMatchDto,
  AiStatusDto,
  GiftCardTheme,
  Locale,
  PublicProductDto,
} from '@hagaty/shared-types';
import { getEnv } from '../../config/env';
import { Category, CategoryDocument } from '../../schemas/category.schema';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { StoreSettings, StoreSettingsDocument } from '../../schemas/store-settings.schema';
import { toPublicProduct } from '../catalog/catalog.mapper';
import {
  buildVerifiedCuratedBox,
  detectOccasionFromText,
  extractBudgetFromText,
  scoreProductsLocally,
} from './ai-grounding.utils';

interface GeminiStructuredOutput {
  reply?: string;
  visualAnalysis?: string;
  detectedBudgetEgp?: number;
  detectedOccasion?: string;
  recommendations?: Array<{
    productId: string;
    matchScore?: number;
    reason?: string;
  }>;
  suggestedGiftCardMessage?: string;
  suggestedGiftTheme?: GiftCardTheme;
  followUpSuggestions?: string[];
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    @InjectModel(Product.name) private readonly productModel: Model<ProductDocument>,
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(StoreSettings.name) private readonly settingsModel: Model<StoreSettingsDocument>,
  ) {}

  getStatus(): AiStatusDto {
    const env = getEnv();
    const geminiEnabled = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 10);
    return {
      geminiEnabled,
      visionSupported: geminiEnabled,
      model: env.GEMINI_MODEL || 'gemini-2.5-flash',
      engineLabelAr: geminiEnabled
        ? 'مدعوم بذكاء Google Gemini الفوري + كتالوج حاجاتي الحقيقي'
        : 'محرك حاجاتي الذكي المربوط مباشرة بالمخزون الحقيقي',
      engineLabelEn: geminiEnabled
        ? 'Powered by Google Gemini AI + Live HAGATY Catalog'
        : 'HAGATY Smart Catalog Engine (Live Inventory Grounded)',
    };
  }

  async chatConcierge(input: {
    message: string;
    locale: Locale;
    budgetEgp?: number;
    imageBase64?: string;
    imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }): Promise<AiConciergeResponseDto> {
    const [productDocs, categoryDocs, settings] = await Promise.all([
      this.productModel.find({ status: 'published' }).limit(80).exec(),
      this.categoryModel.find({ isActive: true }).exec(),
      this.settingsModel.findOne({ singletonKey: 'default' }).exec(),
    ]);

    const publicProducts = productDocs.map(toPublicProduct);
    const productById = new Map<string, PublicProductDto>(
      publicProducts.map((p) => [p.id, p]),
    );
    const categoryNamesById = new Map<string, string>(
      categoryDocs.map((c) => [c._id.toString(), `${c.name.ar} ${c.name.en ?? ''}`]),
    );
    const freeThreshold = settings?.freeShippingThresholdEgp ?? 450;

    const detectedBudget = input.budgetEgp ?? extractBudgetFromText(input.message);
    const detectedOccasion = detectOccasionFromText(input.message);

    const env = getEnv();
    const geminiKey = env.GEMINI_API_KEY;

    // 1. Try Google Gemini (with Vision if image uploaded) when API key is configured
    if (geminiKey && geminiKey.length > 10) {
      try {
        const geminiResult = await this.callGeminiGrounded({
          apiKey: geminiKey,
          model: env.GEMINI_MODEL || 'gemini-2.5-flash',
          products: publicProducts,
          categoryNamesById,
          freeThreshold,
          input,
          detectedBudget,
        });

        if (geminiResult) {
          // Strict Anti-Hallucination Verification: only allow real product IDs from MongoDB
          const verifiedMatches: AiProductMatchDto[] = [];
          const seenIds = new Set<string>();
          for (const rec of geminiResult.recommendations ?? []) {
            const real = productById.get(rec.productId);
            if (!real || seenIds.has(real.id)) continue;
            seenIds.add(real.id);
            verifiedMatches.push({
              product: real,
              matchScore: Math.min(99, Math.max(60, Math.round(rec.matchScore ?? 92))),
              reason:
                rec.reason?.trim() ||
                (input.locale === 'ar'
                  ? 'اختيار دقيق مطابق لطلبك ومتوفر الآن'
                  : 'Verified in-stock match for your request'),
            });
          }

          // Supplement if Gemini returned fewer than 2 valid IDs
          const finalRecs =
            verifiedMatches.length >= 2
              ? verifiedMatches.slice(0, 4)
              : scoreProductsLocally(
                  publicProducts,
                  categoryNamesById,
                  input.message || geminiResult.visualAnalysis || '',
                  geminiResult.detectedBudgetEgp ?? detectedBudget,
                  input.locale,
                );

          const boxCandidates = [
            ...finalRecs.map((r) => r.product),
            ...publicProducts.filter((p) => p.inStock && !finalRecs.some((r) => r.product.id === p.id)),
          ];

          const curatedBox = buildVerifiedCuratedBox(
            boxCandidates,
            freeThreshold,
            detectedOccasion,
            input.locale,
            geminiResult.detectedBudgetEgp ?? detectedBudget,
            geminiResult.suggestedGiftCardMessage,
            geminiResult.suggestedGiftTheme,
          );

          return {
            reply:
              geminiResult.reply?.trim() ||
              this.buildLocalReply(input.locale, finalRecs, detectedBudget, Boolean(input.imageBase64)),
            engine: 'gemini',
            detectedBudgetEgp: geminiResult.detectedBudgetEgp ?? detectedBudget,
            detectedOccasion: geminiResult.detectedOccasion ?? detectedOccasion,
            visualAnalysis: geminiResult.visualAnalysis?.trim() || undefined,
            recommendations: finalRecs,
            curatedBox,
            followUpSuggestions:
              Array.isArray(geminiResult.followUpSuggestions) &&
              geminiResult.followUpSuggestions.length > 0
                ? geminiResult.followUpSuggestions.slice(0, 3)
                : this.defaultFollowUps(input.locale),
          };
        }
      } catch (err) {
        this.logger.warn(
          `Gemini concierge call failed, seamlessly falling back to Smart Catalog Engine: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
    }

    // 2. Grounded Smart Catalog Engine (zero-config, 100% real inventory)
    const localRecs = scoreProductsLocally(
      publicProducts,
      categoryNamesById,
      input.message,
      detectedBudget,
      input.locale,
    );

    const boxCandidates = [
      ...localRecs.map((r) => r.product),
      ...publicProducts.filter((p) => p.inStock && !localRecs.some((r) => r.product.id === p.id)),
    ];

    const curatedBox = buildVerifiedCuratedBox(
      boxCandidates,
      freeThreshold,
      detectedOccasion,
      input.locale,
      detectedBudget,
    );

    return {
      reply: this.buildLocalReply(
        input.locale,
        localRecs,
        detectedBudget,
        Boolean(input.imageBase64),
      ),
      engine: 'smart_catalog',
      detectedBudgetEgp: detectedBudget,
      detectedOccasion,
      visualAnalysis: input.imageBase64
        ? input.locale === 'ar'
          ? 'تم استلام صورتك! فعّل مفتاح GEMINI_API_KEY لتحليل الألوان والستايل بالرؤية الذكية، ودي أقرب اختيارات متاحة في مخزون حاجاتي حاليًا.'
          : 'Photo received! Add GEMINI_API_KEY for live multimodal Vision styling — meanwhile here are our top in-stock curated matches.'
        : undefined,
      recommendations: localRecs,
      curatedBox,
      followUpSuggestions: this.defaultFollowUps(input.locale),
    };
  }

  private async callGeminiGrounded(args: {
    apiKey: string;
    model: string;
    products: PublicProductDto[];
    categoryNamesById: Map<string, string>;
    freeThreshold: number;
    input: {
      message: string;
      locale: Locale;
      budgetEgp?: number;
      imageBase64?: string;
      imageMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
      history: Array<{ role: 'user' | 'assistant'; text: string }>;
    };
    detectedBudget?: number;
  }): Promise<GeminiStructuredOutput | null> {
    const catalogCompact = args.products.map((p) => ({
      id: p.id,
      sku: p.sku,
      nameAr: p.name.ar,
      nameEn: p.name.en,
      priceEgp: p.basePrice,
      compareAtPrice: p.compareAtPrice,
      inStock: p.inStock,
      categories: p.categoryIds.map((id) => args.categoryNamesById.get(id)).filter(Boolean),
      benefits: p.benefitsAr.slice(0, 3),
      tags: p.tags.slice(0, 5),
    }));

    const systemInstruction = `You are HAGATY's Luxury Personal Shopping Concierge & Visual Stylist in Egypt (serving Ismailia, Suez, Port Said with Cash on Delivery).
STRICT ACCURACY RULES:
1. You MUST ONLY recommend products from the exact JSON catalog provided below, using their exact "id" field. NEVER invent products, prices, or reviews.
2. Prefer inStock: true products. Respect the user's budget in EGP if mentioned.
3. HAGATY offers automatic Mix & Match Box discounts: 3 items = 10% OFF, 4+ items = 15% OFF, and FREE shipping on orders >= ${args.freeThreshold} EGP.
4. Reply in warm, concise, natural ${args.input.locale === 'ar' ? 'Egyptian Arabic (عامية مصرية راقية)' : 'English'}.
5. If an image is attached, analyze its style/colors/vibe in "visualAnalysis" and match it to the closest real HAGATY products.
6. Return ONLY valid JSON matching this exact shape:
{
  "reply": "string (2-4 concise sentences)",
  "visualAnalysis": "string (optional, only if image provided)",
  "detectedBudgetEgp": number or null,
  "detectedOccasion": "string or null",
  "recommendations": [{ "productId": "exact_id_from_catalog", "matchScore": 80-99, "reason": "short specific reason in user's language" }],
  "suggestedGiftCardMessage": "warm personalized gift card message if gifting",
  "suggestedGiftTheme": "rose_gold" | "emerald" | "midnight",
  "followUpSuggestions": ["3 short follow-up prompts in user's language"]
}

LIVE HAGATY CATALOG:
${JSON.stringify(catalogCompact)}`;

    const userParts: Array<Record<string, unknown>> = [];
    if (args.input.imageBase64 && args.input.imageMimeType) {
      const cleanBase64 = args.input.imageBase64.replace(/^data:[^;]+;base64,/, '');
      userParts.push({
        inlineData: {
          mimeType: args.input.imageMimeType,
          data: cleanBase64,
        },
      });
    }

    const historyText =
      args.input.history.length > 0
        ? `Previous turns:\n${args.input.history
            .map((h) => `${h.role === 'user' ? 'Customer' : 'Concierge'}: ${h.text}`)
            .join('\n')}\n\n`
        : '';

    userParts.push({
      text: `${historyText}Customer request: ${args.input.message || 'Analyze this photo and recommend the best matching HAGATY products.'}${
        args.detectedBudget ? `\nTarget budget: ${args.detectedBudget} EGP` : ''
      }`,
    });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      args.model,
    )}:generateContent?key=${encodeURIComponent(args.apiKey)}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 14_000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: userParts }],
          generationConfig: {
            temperature: 0.35,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        this.logger.warn(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
        return null;
      }

      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return null;

      const parsed = JSON.parse(rawText) as GeminiStructuredOutput;
      return parsed;
    } finally {
      clearTimeout(timeout);
    }
  }

  private buildLocalReply(
    locale: Locale,
    recs: AiProductMatchDto[],
    budgetEgp: number | undefined,
    hasImage: boolean,
  ): string {
    if (locale === 'en') {
      if (recs.length === 0) {
        return 'Our curated catalog is being restocked right now — check back soon or message support for custom requests!';
      }
      return `I scanned HAGATY's live inventory${
        budgetEgp ? ` around ${budgetEgp} EGP` : ''
      } and picked the top ${recs.length} real in-stock matches for you${
        hasImage ? ' based on your visual inspiration' : ''
      }. You can add any item individually or grab the auto-discounted Gift Box below!`;
    }

    if (recs.length === 0) {
      return 'المنتجات بيتعمل لها تحديث حاليًا في المخزون، تقدر تتواصل معانا في الشات المباشر وهنساعدك فورًا!';
    }
    return `راجعتلك مخزون حاجاتي الحقيقي الآن${
      budgetEgp ? ` في حدود ${budgetEgp} ج.م` : ''
    } واخترتلك أدق ${recs.length} ترشيحات متوفرة للشحن الفوري في مدن القناة. تقدر تضيف أي منتج منفرد أو تختار البوكس الجاهز تحت بخصم تلقائي وكارت إهداء مطبوع!`;
  }

  private defaultFollowUps(locale: Locale): string[] {
    return locale === 'ar'
      ? [
          'عايز هدية لعيد ميلاد في حدود 400 جنيه',
          'رشحلي حاجات عملية لتنظيم المطبخ',
          'عايز بوكس هدية شيك بخصم 15%',
        ]
      : [
          'Birthday gift ideas under 400 EGP',
          'Practical kitchen & home organizers',
          'Build a luxury gift box with 15% OFF',
        ];
  }
}
