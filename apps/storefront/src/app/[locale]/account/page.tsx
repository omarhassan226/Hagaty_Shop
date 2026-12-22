'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type {
  CanalGovernorate,
  CustomerAddressDto,
  Locale,
} from '@hagaty/shared-types';
import { useCustomerAuth } from '../../../components/CustomerAuthProvider';
import { StoreImageUploader } from '../../../components/ImageUploader';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

interface MyOrderSummary {
  id: string;
  orderNumber: string;
  orderStatus: string;
  governorate: string;
  area: string;
  itemsCount: number;
  thumbnailUrl?: string;
  grandTotal: number;
  createdAt: string;
}

export default function CustomerAccountPage() {
  const params = useParams<{ locale: string }>();
  const router = useRouter();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { user, loading: authLoading, logout, refreshAuth } = useCustomerAuth();

  const [orders, setOrders] = useState<MyOrderSummary[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddressDto[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [savingAddr, setSavingAddr] = useState(false);

  const [gov, setGov] = useState<CanalGovernorate>('Ismailia');
  const [area, setArea] = useState('');
  const [street, setStreet] = useState('');

  async function loadAccountData() {
    setLoadingData(true);
    try {
      const [oRes, aRes] = await Promise.all([
        fetch(`${API_URL}/me/orders`, { credentials: 'include' }).then((r) => r.json()),
        fetch(`${API_URL}/me/addresses`, { credentials: 'include' }).then((r) => r.json()),
      ]);
      if (oRes?.success) setOrders(oRes.data ?? []);
      if (aRes?.success) setAddresses(aRes.data ?? []);
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/${locale}/login`);
      return;
    }
    if (user) loadAccountData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  async function handleAddAddress(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingAddr(true);
    try {
      const res = await fetch(`${API_URL}/me/addresses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          recipientName: user.name,
          phone: user.phone,
          governorate: gov,
          area,
          street,
          isDefault: addresses.length === 0,
        }),
      });
      if (res.ok) {
        setArea('');
        setStreet('');
        await loadAccountData();
      }
    } finally {
      setSavingAddr(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    await fetch(`${API_URL}/me/addresses/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    await loadAccountData();
  }

  if (authLoading || !user) {
    return (
      <main className="min-h-[60vh] flex items-center justify-center gap-2 text-brand-primary">
        <Spinner size="md" />
        <span className="text-sm text-slate-600">
          {locale === 'ar' ? 'جاري تحميل الحساب...' : 'Loading account...'}
        </span>
      </main>
    );
  }

  return (
    <div className="flex-1 flex flex-col">
      <header className="bg-surface border-b border-slate-200 px-4 h-16 flex items-center justify-between">
        <Link href={`/${locale}`} className="text-xl font-bold text-brand-primary">
          {locale === 'ar' ? 'حاجاتي HAGATY' : 'HAGATY'}
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href={`/${locale}/notifications`} className="font-semibold text-slate-700 hover:text-brand-primary">
            🔔 {locale === 'ar' ? 'الإشعارات' : 'Notifications'}
          </Link>
          <button
            onClick={async () => {
              await logout();
              router.push(`/${locale}`);
            }}
            className="text-red-600 font-semibold hover:underline"
          >
            {locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 space-y-8">
        <div className="bg-surface border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <StoreImageUploader
              folder="avatars"
              rounded
              value={user.avatarUrl ?? ''}
              buttonText={locale === 'ar' ? 'تغيير الصورة' : 'Change Photo'}
              onChange={async (url) => {
                await fetch(`${API_URL}/me`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  credentials: 'include',
                  body: JSON.stringify({ avatarUrl: url }),
                });
                await refreshAuth();
              }}
            />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{user.name}</h1>
              <p className="text-sm text-slate-500 font-mono mt-0.5">{user.phone}</p>
            </div>
          </div>
          <Link
            href={`/${locale}`}
            className="bg-brand-primary text-white font-semibold px-4 py-2 rounded-xl text-sm"
          >
            {locale === 'ar' ? 'تصفح المنتجات' : 'Shop Now'}
          </Link>
        </div>

        {/* Order History */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            {locale === 'ar' ? 'سجل طلباتي' : 'My Order History'}
          </h2>
          {loadingData ? (
            <div className="p-6 text-center text-brand-primary"><Spinner size="md" /></div>
          ) : orders.length === 0 ? (
            <div className="bg-surface border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">
              {locale === 'ar' ? 'لا توجد طلبات مسجلة بعد.' : 'No orders yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="bg-surface border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    {o.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={o.thumbnailUrl}
                        alt={o.orderNumber}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-100 shrink-0" />
                    )}
                    <div>
                      <div className="font-mono font-bold text-sm text-brand-primary">
                        {o.orderNumber}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {o.governorate} - {o.area} • {o.itemsCount}{' '}
                        {locale === 'ar' ? 'قطعة' : 'items'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-sm">{o.grandTotal} EGP</span>
                    <span className="text-xs bg-slate-100 px-2.5 py-1 rounded-full font-semibold">
                      {o.orderStatus}
                    </span>
                    <Link
                      href={`/${locale}/track?order=${encodeURIComponent(o.orderNumber)}`}
                      className="text-xs text-brand-primary font-bold hover:underline"
                    >
                      {locale === 'ar' ? 'تتبع' : 'Track'}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Saved Addresses */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            {locale === 'ar' ? 'العناوين المحفوظة (مدن القناة)' : 'Saved Canal-City Addresses'}
          </h2>
          <form
            onSubmit={handleAddAddress}
            className="bg-surface border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <select
              value={gov}
              onChange={(e) => setGov(e.target.value as CanalGovernorate)}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            >
              <option value="Ismailia">الإسماعيلية / Ismailia</option>
              <option value="Suez">السويس / Suez</option>
              <option value="Port Said">بورسعيد / Port Said</option>
            </select>
            <input
              required
              placeholder={locale === 'ar' ? 'الحي / المنطقة *' : 'Area *'}
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              placeholder={locale === 'ar' ? 'الشارع بالتفصيل *' : 'Street Address *'}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingAddr}
              className="bg-brand-primary hover:bg-brand-dark text-white font-bold rounded-xl px-4 py-2 text-sm flex items-center justify-center gap-2"
            >
              {savingAddr && <Spinner size="sm" />}
              <span>+ {locale === 'ar' ? 'حفظ العنوان' : 'Save Address'}</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {addresses.map((a) => (
              <div
                key={a.id}
                className="bg-surface border border-slate-200 rounded-2xl p-4 flex items-start justify-between gap-3 text-sm"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    {a.governorate} — {a.area}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">{a.street}</div>
                </div>
                <button
                  onClick={() => handleDeleteAddress(a.id)}
                  className="text-xs text-red-600 hover:underline font-semibold"
                >
                  {locale === 'ar' ? 'حذف' : 'Delete'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
