const SLUG_RX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export function validateProductFields(form: {
  nameAr: string;
  slug: string;
  sku: string;
  costPrice: string;
  basePrice: string;
  compareAtPrice: string;
  stockQuantity: string;
}): FieldErrors<
  'nameAr' | 'slug' | 'sku' | 'costPrice' | 'basePrice' | 'compareAtPrice' | 'stockQuantity'
> {
  const errors: FieldErrors<
    'nameAr' | 'slug' | 'sku' | 'costPrice' | 'basePrice' | 'compareAtPrice' | 'stockQuantity'
  > = {};

  if (!form.nameAr.trim() || form.nameAr.trim().length < 2) {
    errors.nameAr = 'الاسم بالعربية مطلوب (حرفان على الأقل)';
  }
  if (!form.slug.trim()) {
    errors.slug = 'الرابط (slug) مطلوب';
  } else if (!SLUG_RX.test(form.slug.trim().toLowerCase())) {
    errors.slug = 'استخدم حروف إنجليزية صغيرة وأرقام وشرطات فقط (مثال: satin-bonnet)';
  }
  if (!form.sku.trim() || form.sku.trim().length < 2) {
    errors.sku = 'كود المنتج SKU مطلوب (حرفان على الأقل)';
  }
  const cost = Number(form.costPrice);
  if (form.costPrice === '' || Number.isNaN(cost) || cost < 0) {
    errors.costPrice = 'سعر التكلفة يجب أن يكون 0 أو أكبر';
  }
  const price = Number(form.basePrice);
  if (form.basePrice === '' || Number.isNaN(price) || price < 1) {
    errors.basePrice = 'سعر البيع يجب أن يكون أكبر من 0';
  }
  if (form.compareAtPrice.trim() !== '') {
    const cmp = Number(form.compareAtPrice);
    if (Number.isNaN(cmp) || cmp <= price) {
      errors.compareAtPrice = 'السعر قبل الخصم يجب أن يكون أكبر من سعر البيع';
    }
  }
  const stock = Number(form.stockQuantity);
  if (form.stockQuantity === '' || Number.isNaN(stock) || stock < 0 || !Number.isInteger(stock)) {
    errors.stockQuantity = 'المخزون يجب أن يكون رقمًا صحيحًا (0 أو أكثر)';
  }
  return errors;
}

export function validateCategoryFields(form: {
  nameAr: string;
  slug: string;
  sortOrder: string;
}): FieldErrors<'nameAr' | 'slug' | 'sortOrder'> {
  const errors: FieldErrors<'nameAr' | 'slug' | 'sortOrder'> = {};
  if (!form.nameAr.trim() || form.nameAr.trim().length < 2) {
    errors.nameAr = 'الاسم بالعربية مطلوب (حرفان على الأقل)';
  }
  if (!form.slug.trim()) {
    errors.slug = 'الرابط (slug) مطلوب';
  } else if (!SLUG_RX.test(form.slug.trim().toLowerCase())) {
    errors.slug = 'حروف إنجليزية صغيرة وأرقام وشرطات فقط (مثال: beauty-hair)';
  }
  const order = Number(form.sortOrder);
  if (form.sortOrder === '' || Number.isNaN(order) || order < 0) {
    errors.sortOrder = 'الترتيب يجب أن يكون 0 أو أكبر';
  }
  return errors;
}

export function inputBorderClass(
  hasError: boolean,
  showValidation: boolean,
  base = 'w-full border rounded-xl px-3 py-2 text-sm focus:outline-none transition-colors',
): string {
  if (!showValidation) return `${base} border-slate-300 focus:ring-2 focus:ring-teal-600`;
  if (hasError) {
    return `${base} border-red-500 bg-red-50/40 text-red-900 focus:ring-2 focus:ring-red-400`;
  }
  return `${base} border-emerald-500 focus:ring-2 focus:ring-emerald-400`;
}
