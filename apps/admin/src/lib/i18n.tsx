'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { Locale } from '@hagaty/shared-types';

const DICT = {
  ar: {
    brand: 'لوحة تحكم حاجاتي',
    overview: 'نظرة عامة',
    products: 'المنتجات',
    categories: 'الأقسام',
    bundles: 'الباقات والهدايا',
    content: 'الصفحات والسياسات',
    settings: 'إعدادات المتجر والشحن',
    logout: 'تسجيل الخروج',
    switchLang: 'English',
    loading: 'جاري التحميل...',
    save: 'حفظ',
    cancel: 'إلغاء',
    add: 'إضافة جديد',
    edit: 'تعديل',
    delete: 'حذف',
    status: 'الحالة',
    published: 'منشور',
    draft: 'مسودة',
    archived: 'مؤرشف',
    active: 'نشط',
    inactive: 'معطل',
    egp: 'ج.م',
    inStock: 'متوفر',
    outOfStock: 'نفد المخزون',
  },
  en: {
    brand: 'HAGATY Owner BI',
    overview: 'Overview',
    products: 'Products',
    categories: 'Categories',
    bundles: 'Gifts & Bundles',
    content: 'Pages & Policies',
    settings: 'Store & Shipping',
    logout: 'Sign Out',
    switchLang: 'عربي',
    loading: 'Loading...',
    save: 'Save',
    cancel: 'Cancel',
    add: 'Add New',
    edit: 'Edit',
    delete: 'Delete',
    status: 'Status',
    published: 'Published',
    draft: 'Draft',
    archived: 'Archived',
    active: 'Active',
    inactive: 'Inactive',
    egp: 'EGP',
    inStock: 'In Stock',
    outOfStock: 'Out of Stock',
  },
} as const;

type DictType = (typeof DICT)['ar'] | (typeof DICT)['en'];

interface AdminLocaleCtx {
  locale: Locale;
  toggleLocale: () => void;
  t: DictType;
}

const LocaleContext = createContext<AdminLocaleCtx>({
  locale: 'ar',
  toggleLocale: () => {},
  t: DICT.ar,
});

export function AdminLocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('ar');

  useEffect(() => {
    const saved = window.localStorage.getItem('hagaty_admin_locale');
    if (saved === 'en' || saved === 'ar') {
      setLocale(saved);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  function toggleLocale() {
    const next: Locale = locale === 'ar' ? 'en' : 'ar';
    setLocale(next);
    window.localStorage.setItem('hagaty_admin_locale', next);
  }

  return (
    <LocaleContext.Provider value={{ locale, toggleLocale, t: DICT[locale] }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useAdminLocale() {
  return useContext(LocaleContext);
}
