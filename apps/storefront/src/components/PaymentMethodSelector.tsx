'use client';

import { useState } from 'react';
import {
  Banknote,
  Check,
  Copy,
  ExternalLink,
  PhoneCall,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import type { Locale, PaymentMethod } from '@hagaty/shared-types';
import { StoreImageUploader } from './ImageUploader';

export interface PublicPaymentConfig {
  vodafoneCashNumber: string;
  instapayNumber: string;
  instapayHandle?: string;
  instapayPaymentLink?: string;
  instapayQrImageUrl?: string;
}

function VodafoneCashLogo() {
  return (
    <div className="inline-flex items-center gap-1.5 bg-[#E60000] text-white px-2.5 py-1 rounded-xl shadow-sm">
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="#ffffff" />
        <path
          d="M13.6 5.2c-2.6.5-4.5 2.7-4.5 5.4 0 1.3.4 2.3 1.1 3.1.2-.8.8-1.4 1.7-1.4 1.2 0 2.2 1 2.2 2.3 0 1.4-1.1 2.6-2.7 2.6-2.5 0-4.4-2.1-4.4-5.1 0-3.7 2.8-6.6 6.6-6.9z"
          fill="#E60000"
        />
      </svg>
      <span className="text-[11px] font-extrabold tracking-tight">Vodafone Cash</span>
    </div>
  );
}

function InstaPayLogo() {
  return (
    <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#4B1D77] to-[#7B2CBF] text-white px-2.5 py-1 rounded-xl shadow-sm">
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="6" fill="#F37021" />
        <path d="M8 15.5L13 8.5H16L11 15.5H8Z" fill="#ffffff" />
        <circle cx="15.5" cy="14.5" r="2" fill="#ffffff" />
      </svg>
      <span className="text-[11px] font-extrabold tracking-tight">InstaPay</span>
    </div>
  );
}

export function PaymentMethodSelector({
  locale,
  paymentMethod,
  onChangeMethod,
  paymentProofUrl,
  onChangeProofUrl,
  paymentReference,
  onChangeReference,
  grandTotal,
  paymentConfig,
}: {
  locale: Locale;
  paymentMethod: PaymentMethod;
  onChangeMethod: (m: PaymentMethod) => void;
  paymentProofUrl: string;
  onChangeProofUrl: (url: string) => void;
  paymentReference: string;
  onChangeReference: (val: string) => void;
  grandTotal?: number;
  paymentConfig: PublicPaymentConfig;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  function copyValue(key: string, val: string) {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(val);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    }
  }

  const vfNumber = paymentConfig.vodafoneCashNumber || '01066035716';
  const ipNumber = paymentConfig.instapayNumber || '01066035716';
  const amountParam = grandTotal && grandTotal > 0 ? Math.round(grandTotal) : '';
  const vfUssdHref = `tel:*9*7*${vfNumber}${amountParam ? `*${amountParam}` : ''}%23`;

  const qrTarget = paymentConfig.instapayPaymentLink?.trim() || '';
  const generatedQrSrc = qrTarget
    ? `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(qrTarget)}`
    : '';

  return (
    <div className="space-y-3 pt-2 border-t border-slate-100">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-brand-primary" />
          <span>{locale === 'ar' ? 'اختر طريقة الدفع المناسبة لك' : 'Choose Payment Method'}</span>
        </h3>
      </div>

      {/* 3 Payment Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* COD */}
        <button
          type="button"
          onClick={() => onChangeMethod('cod')}
          className={`p-3.5 rounded-2xl border text-start transition-all space-y-2 ${
            paymentMethod === 'cod'
              ? 'border-brand-primary bg-brand-soft/70 ring-2 ring-brand-primary/20'
              : 'border-slate-200 bg-surface hover:border-brand-primary/50'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 bg-emerald-600 text-white px-2.5 py-1 rounded-xl text-[11px] font-bold">
            <Banknote className="w-3.5 h-3.5" />
            <span>{locale === 'ar' ? 'كاش عند الاستلام' : 'Cash (COD)'}</span>
          </div>
          <div className="text-xs font-bold text-ink">
            {locale === 'ar' ? 'الدفع عند الاستلام' : 'Cash on Delivery'}
          </div>
          <div className="text-[11px] text-ink-muted">
            {locale === 'ar' ? 'ادفع للمندوب بعد معاينة طلبك' : 'Pay courier upon delivery'}
          </div>
        </button>

        {/* Vodafone Cash */}
        <button
          type="button"
          onClick={() => onChangeMethod('vodafone_cash')}
          className={`p-3.5 rounded-2xl border text-start transition-all space-y-2 ${
            paymentMethod === 'vodafone_cash'
              ? 'border-[#E60000] bg-red-50/70 ring-2 ring-red-500/20'
              : 'border-slate-200 bg-surface hover:border-red-300'
          }`}
        >
          <VodafoneCashLogo />
          <div className="text-xs font-bold text-ink">
            {locale === 'ar' ? 'فودافون كاش' : 'Vodafone Cash'}
          </div>
          <div className="text-[11px] font-mono text-ink-muted">{vfNumber}</div>
        </button>

        {/* InstaPay */}
        <button
          type="button"
          onClick={() => onChangeMethod('instapay')}
          className={`p-3.5 rounded-2xl border text-start transition-all space-y-2 ${
            paymentMethod === 'instapay'
              ? 'border-[#5B2C8D] bg-purple-50/70 ring-2 ring-purple-500/20'
              : 'border-slate-200 bg-surface hover:border-purple-300'
          }`}
        >
          <InstaPayLogo />
          <div className="text-xs font-bold text-ink">
            {locale === 'ar' ? 'إنستاباي (InstaPay)' : 'InstaPay Egypt'}
          </div>
          <div className="text-[11px] font-mono text-ink-muted">{ipNumber}</div>
        </button>
      </div>

      {/* Vodafone Cash Instructions */}
      {paymentMethod === 'vodafone_cash' && (
        <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <VodafoneCashLogo />
            {grandTotal ? (
              <span className="text-xs font-bold text-red-900 bg-white border border-red-200 px-3 py-1 rounded-full">
                {locale === 'ar' ? `المبلغ المطلوب: ${grandTotal} ج.م` : `Amount: ${grandTotal} EGP`}
              </span>
            ) : null}
          </div>

          <div className="bg-white border border-red-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] text-slate-500">
                {locale === 'ar' ? 'حوّل على رقم فودافون كاش:' : 'Transfer to Vodafone Cash:'}
              </div>
              <div dir="ltr" className="text-lg font-mono font-bold text-slate-900">
                {vfNumber}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyValue('vf', vfNumber)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                {copiedKey === 'vf' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'vf' ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : (locale === 'ar' ? 'نسخ الرقم' : 'Copy')}</span>
              </button>
              <a
                href={vfUssdHref}
                className="px-3 py-1.5 rounded-xl bg-[#E60000] hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>{locale === 'ar' ? 'تحويل سريع *9*' : 'Quick Dial *9*'}</span>
              </a>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'ar'
                ? 'رقم المحفظة المحوّل منها (اختياري للتأكيد السريع)'
                : 'Sender Wallet Number (Optional)'}
            </label>
            <input
              dir="ltr"
              value={paymentReference}
              onChange={(e) => onChangeReference(e.target.value)}
              placeholder="010XXXXXXXX"
              className="w-full border border-red-200 bg-white rounded-xl px-3 py-2 text-xs font-mono"
            />
          </div>

          <StoreImageUploader
            folder="orders"
            value={paymentProofUrl}
            onChange={onChangeProofUrl}
            label={
              locale === 'ar'
                ? 'ارفع صورة (سكرين شوت) إيصال تحويل فودافون كاش لتأكيد الطلب فورًا'
                : 'Upload Vodafone Cash transfer screenshot'
            }
            buttonText={locale === 'ar' ? 'رفع صورة التحويل' : 'Upload Receipt'}
          />
        </div>
      )}

      {/* InstaPay Instructions + QR Code */}
      {paymentMethod === 'instapay' && (
        <div className="rounded-2xl border border-purple-200 bg-purple-50/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <InstaPayLogo />
            {grandTotal ? (
              <span className="text-xs font-bold text-purple-950 bg-white border border-purple-200 px-3 py-1 rounded-full">
                {locale === 'ar' ? `المبلغ المطلوب: ${grandTotal} ج.م` : `Amount: ${grandTotal} EGP`}
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center bg-white border border-purple-200 rounded-xl p-3.5">
            <div className="space-y-2">
              <div>
                <div className="text-[11px] text-slate-500">
                  {locale === 'ar' ? 'التحويل على رقم إنستاباي:' : 'Transfer via InstaPay Mobile:'}
                </div>
                <div dir="ltr" className="text-lg font-mono font-bold text-slate-900">
                  {ipNumber}
                </div>
              </div>
              {paymentConfig.instapayHandle && (
                <div>
                  <div className="text-[11px] text-slate-500">IPA Address:</div>
                  <div dir="ltr" className="text-xs font-mono font-bold text-purple-800">
                    {paymentConfig.instapayHandle}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => copyValue('ip', paymentConfig.instapayHandle || ipNumber)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {copiedKey === 'ip' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'ip' ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : (locale === 'ar' ? 'نسخ' : 'Copy')}</span>
                </button>
                {qrTarget && (
                  <a
                    href={qrTarget}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#4B1D77] to-[#7B2CBF] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'افتح رابط الدفع إنستاباي' : 'Open InstaPay Link'}</span>
                  </a>
                )}
              </div>
            </div>

            {/* Scannable InstaPay QR Code */}
            <div className="flex flex-col items-center justify-center text-center gap-1.5 border-t sm:border-t-0 sm:border-s border-purple-100 pt-3 sm:pt-0 sm:ps-3">
              {paymentConfig.instapayQrImageUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={paymentConfig.instapayQrImageUrl}
                    alt="InstaPay QR Code"
                    className="w-36 h-36 rounded-xl object-contain border border-purple-200 bg-white p-1"
                  />
                  <span className="text-[11px] font-bold text-purple-900 inline-flex items-center gap-1">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'امسح الباركود بكاميرا إنستاباي' : 'Scan with InstaPay App'}</span>
                  </span>
                </>
              ) : generatedQrSrc ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={generatedQrSrc}
                    alt="InstaPay Payment Link QR"
                    className="w-36 h-36 rounded-xl border border-purple-200 bg-white p-1"
                  />
                  <span className="text-[11px] font-bold text-purple-900 inline-flex items-center gap-1">
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{locale === 'ar' ? 'صوّر الباركود لفتح رابط الدفع' : 'Scan QR to open InstaPay'}</span>
                  </span>
                </>
              ) : (
                <div className="p-3 rounded-xl bg-purple-50 text-[11px] text-purple-900 space-y-1">
                  <QrCode className="w-7 h-7 mx-auto text-purple-600" />
                  <div className="font-bold">
                    {locale === 'ar'
                      ? `افتح تطبيق InstaPay وحوّل على رقم ${ipNumber}`
                      : `Open InstaPay app and send to ${ipNumber}`}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'ar'
                ? 'اسم حسابك أو رقم مرجع التحويل على إنستاباي (اختياري)'
                : 'Your InstaPay Handle / Reference (Optional)'}
            </label>
            <input
              dir="ltr"
              value={paymentReference}
              onChange={(e) => onChangeReference(e.target.value)}
              placeholder="name@instapay"
              className="w-full border border-purple-200 bg-white rounded-xl px-3 py-2 text-xs font-mono"
            />
          </div>

          <StoreImageUploader
            folder="orders"
            value={paymentProofUrl}
            onChange={onChangeProofUrl}
            label={
              locale === 'ar'
                ? 'ارفع صورة (سكرين شوت) إيصال تحويل إنستاباي لتأكيد الطلب فورًا'
                : 'Upload InstaPay transfer screenshot'
            }
            buttonText={locale === 'ar' ? 'رفع صورة التحويل' : 'Upload Receipt'}
          />
        </div>
      )}
    </div>
  );
}
