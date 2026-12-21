'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { AdminProductDto, PublicBundleDto, PublicCategoryDto } from '@hagaty/shared-types';
import { AdminShell } from '../components/AdminShell';
import { adminFetch } from '../lib/api';
import { useAdminLocale } from '../lib/i18n';

export default function AdminDashboardHome() {
  const { locale, t } = useAdminLocale();
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [categories, setCategories] = useState<PublicCategoryDto[]>([]);
  const [bundles, setBundles] = useState<PublicBundleDto[]>([]);

  useEffect(() => {
    adminFetch<{ items: AdminProductDto[] }>('/admin/products?limit=100').then((r) => {
      if (r.ok && r.data) setProducts(r.data.items);
    });
    adminFetch<PublicCategoryDto[]>('/admin/categories').then((r) => {
      if (r.ok && r.data) setCategories(r.data);
    });
    adminFetch<PublicBundleDto[]>('/admin/bundles').then((r) => {
      if (r.ok && r.data) setBundles(r.data);
    });
  }, []);

  const stockCapital = products.reduce(
    (sum, p) => sum + p.stockQuantity * p.costPrice,
    0,
  );
  const lowStockCount = products.filter(
    (p) => p.stockQuantity <= p.lowStockThreshold,
  ).length;

  return (
    <AdminShell>
      {(user) => (
        <div className="space-y-6 max-w-6xl">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {locale === 'ar'
                ? `مرحبًا ${user.name}`
                : `Welcome, ${user.name}`}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {locale === 'ar'
                ? 'ملخص الكتالوج ورأس المال المستثمر في المخزون حاليًا'
                : 'Live catalog summary and capital currently tied in inventory'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">
                {locale === 'ar' ? 'إجمالي المنتجات' : 'Total Products'}
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2">
                {products.length}
              </div>
              <Link href="/products" className="text-xs text-teal-700 font-semibold mt-2 inline-block">
                {locale === 'ar' ? 'إدارة المنتجات ←' : 'Manage Products →'}
              </Link>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">
                {locale === 'ar' ? 'الأقسام والباقات' : 'Categories & Bundles'}
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-2">
                {categories.length} / {bundles.length}
              </div>
              <Link href="/categories" className="text-xs text-teal-700 font-semibold mt-2 inline-block">
                {locale === 'ar' ? 'إدارة الأقسام ←' : 'Manage Categories →'}
              </Link>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">
                {locale === 'ar' ? 'رأس المال في المخزون (من 8,000)' : 'Stock Capital (vs 8,000 Cap)'}
              </div>
              <div className="text-3xl font-bold text-teal-700 mt-2">
                {stockCapital.toLocaleString()} <span className="text-base">{t.egp}</span>
              </div>
              <div className="text-xs text-slate-500 mt-2">
                {Math.round((stockCapital / 8000) * 100)}% {locale === 'ar' ? 'من سقف المخزون الأول' : 'of initial stock cap'}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">
                {locale === 'ar' ? 'منتجات قاربت على النفاد' : 'Low Stock Alerts'}
              </div>
              <div className={`text-3xl font-bold mt-2 ${lowStockCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                {lowStockCount}
              </div>
              <div className="text-xs text-slate-500 mt-2">
                {locale === 'ar' ? 'بناءً على حد التنبيه لكل منتج' : 'Based on per-SKU threshold'}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
