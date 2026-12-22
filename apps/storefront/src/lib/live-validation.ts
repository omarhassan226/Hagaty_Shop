export function isValidEgyptPhone(input: string): boolean {
  const cleaned = input.replace(/[\s\-()]/g, '');
  return /^(?:01[0125]\d{8}|(?:\+?20)1[0125]\d{8})$/.test(cleaned);
}

export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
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
