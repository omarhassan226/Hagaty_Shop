export function isValidEgyptPhone(input: string): boolean {
  const cleaned = input.replace(/[\s\-()]/g, '');
  return /^(?:01[0125]\d{8}|(?:\+?20)1[0125]\d{8})$/.test(cleaned);
}

export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}

export function isValidHttpUrl(input: string): boolean {
  if (!input.trim()) return true;
  try {
    const u = new URL(input.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateVendorRegisterFields(form: {
  name: string;
  email: string;
  phone: string;
  password: string;
  storeNameAr: string;
  whatsappNumber: string;
  address: string;
  customShippingFee: string;
  estimatedDeliveryTextAr: string;
  docUrl: string;
  acceptedTerms: boolean;
}) {
  const errors: Partial<Record<keyof typeof form, string>> = {};
  if (form.name.trim().length < 2) {
    errors.name = 'يرجى إدخال اسم صاحب المتجر (حرفان على الأقل)';
  }
  if (!isValidEmail(form.email)) {
    errors.email = 'يرجى إدخال بريد إلكتروني صحيح (مثال: name@example.com)';
  }
  if (!isValidEgyptPhone(form.phone)) {
    errors.phone = 'أدخل رقم موبايل مصري صحيح (11 رقم يبدأ بـ 010/011/012/015)';
  }
  if (form.password.length < 8) {
    errors.password = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل';
  }
  if (form.storeNameAr.trim().length < 2) {
    errors.storeNameAr = 'يرجى إدخال اسم المتجر بالعربية (حرفان على الأقل)';
  }
  if (!isValidEgyptPhone(form.whatsappNumber)) {
    errors.whatsappNumber = 'أدخل رقم واتساب مصري صحيح (مثال: 01012345678)';
  }
  if (form.address.trim().length < 4) {
    errors.address = 'يرجى كتابة عنوان النشاط أو المخزن (4 أحرف على الأقل)';
  }
  const fee = Number(form.customShippingFee);
  if (form.customShippingFee.trim() === '' || Number.isNaN(fee) || fee < 0 || fee > 2000) {
    errors.customShippingFee = 'أدخل سعر شحن صحيح (من 0 إلى 2000 ج.م)';
  }
  if (form.estimatedDeliveryTextAr.trim().length < 2) {
    errors.estimatedDeliveryTextAr = 'يرجى كتابة مدة التوصيل المتوقعة';
  }
  if (form.docUrl.trim() && !isValidHttpUrl(form.docUrl)) {
    errors.docUrl = 'الرابط غير صالح (يجب أن يبدأ بـ https://)';
  }
  if (!form.acceptedTerms) {
    errors.acceptedTerms = 'يجب الموافقة على شروط الاستخدام وسياسة البيع';
  }
  return errors;
}

export function validateVendorReviewFields(form: {
  reviewerName: string;
  reviewerPhone: string;
  comment: string;
}) {
  const errors: Partial<Record<keyof typeof form, string>> = {};
  if (form.reviewerName.trim().length < 2) {
    errors.reviewerName = 'يرجى كتابة اسمك (حرفان على الأقل)';
  }
  if (!isValidEgyptPhone(form.reviewerPhone)) {
    errors.reviewerPhone = 'أدخل رقم موبايل مصري صحيح (11 رقم)';
  }
  if (form.comment.trim().length < 5) {
    errors.comment = 'يرجى كتابة تقييم لا يقل عن 5 أحرف';
  }
  return errors;
}

export function validateCheckoutFields(form: {
  name: string;
  phone: string;
  area: string;
  street: string;
}) {
  const errors: Partial<Record<'name' | 'phone' | 'area' | 'street', string>> = {};
  if (form.name.trim().length < 2) {
    errors.name = 'يرجى إدخال الاسم بالكامل (حرفان على الأقل)';
  }
  if (!isValidEgyptPhone(form.phone)) {
    errors.phone = 'أدخل رقم موبايل مصري صحيح يبدأ بـ 010 أو 011 أو 012 أو 015 (11 رقم)';
  }
  if (form.area.trim().length < 2) {
    errors.area = 'يرجى تحديد الحي أو المنطقة';
  }
  if (form.street.trim().length < 4) {
    errors.street = 'يرجى كتابة العنوان بالتفصيل (4 أحرف على الأقل)';
  }
  return errors;
}

export function validateRegisterFields(form: {
  name: string;
  phone: string;
  email: string;
  password: string;
}) {
  const errors: Partial<Record<'name' | 'phone' | 'email' | 'password', string>> = {};
  if (form.name.trim().length < 2) {
    errors.name = 'الاسم مطلوب (حرفان على الأقل)';
  }
  if (!isValidEgyptPhone(form.phone)) {
    errors.phone = 'أدخل رقم موبايل مصري صحيح (مثال: 01012345678)';
  }
  if (form.email.trim() !== '' && !isValidEmail(form.email)) {
    errors.email = 'صيغة البريد الإلكتروني غير صحيحة';
  }
  if (form.password.length < 6) {
    errors.password = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
  }
  return errors;
}

export function validateLoginFields(form: { identifier: string; password: string }) {
  const errors: Partial<Record<'identifier' | 'password', string>> = {};
  const id = form.identifier.trim();
  if (!id) {
    errors.identifier = 'أدخل رقم الموبايل أو البريد الإلكتروني';
  } else if (id.includes('@')) {
    if (!isValidEmail(id)) errors.identifier = 'صيغة البريد الإلكتروني غير صحيحة';
  } else if (!isValidEgyptPhone(id)) {
    errors.identifier = 'رقم الموبايل المصري غير صحيح';
  }
  if (form.password.length < 6) {
    errors.password = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
  }
  return errors;
}

export function fieldBorderClass(
  hasError: boolean,
  showValidation: boolean,
  base = 'w-full border rounded-xl px-3.5 py-2.5 text-sm focus:outline-none transition-colors',
): string {
  if (!showValidation) return `${base} border-slate-300 focus:ring-2 focus:ring-brand-primary`;
  if (hasError) {
    return `${base} border-red-500 bg-red-50/40 text-red-900 focus:ring-2 focus:ring-red-400`;
  }
  return `${base} border-emerald-500 focus:ring-2 focus:ring-emerald-400`;
}
