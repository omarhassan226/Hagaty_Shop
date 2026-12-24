'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  PhoneCall,
  Send,
} from 'lucide-react';
import type { Locale } from '@hagaty/shared-types';
import { ClientPageShell } from '../../../components/ClientPageShell';
import { useCustomerAuth } from '../../../components/CustomerAuthProvider';
import { Spinner } from '../../../components/Spinner';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function ContactUsPage() {
  const params = useParams<{ locale: string }>();
  const locale: Locale = params?.locale === 'en' ? 'en' : 'ar';
  const { user } = useCustomerAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [emailUpdatesOptIn, setEmailUpdatesOptIn] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      if (!name) setName(user.name);
      if (!phone) setPhone(user.phone);
      if (!email && user.email) setEmail(user.email);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone: phone || undefined,
          email: email || undefined,
          subject,
          message,
          emailUpdatesOptIn,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message || 'تعذر إرسال الرسالة، يرجى مراجعة الحقول');
        return;
      }
      setSent(true);
      setSubject('');
      setMessage('');
    } catch {
      setError(locale === 'ar' ? 'تعذر الاتصال بالخادم' : 'Network error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ClientPageShell locale={locale}>
      <div className="hagaty-container hagaty-page max-w-5xl space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink inline-flex items-center gap-2.5">
            <PhoneCall className="w-7 h-7 text-brand-primary" />
            <span>{locale === 'ar' ? 'تواصل معنا — Contact Us' : 'Contact Us'}</span>
          </h1>
          <p className="text-sm text-ink-muted max-w-2xl">
            {locale === 'ar'
              ? 'فريق حاجاتي موجود لمساعدتك في أي استفسار عن المنتجات، الطلبات، أو التوصيل لجميع محافظات مصر.'
              : 'The HAGATY team is here to help with products, orders, and delivery across all of Egypt.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Contact Info Cards */}
          <div className="space-y-4">
            <div className="bg-surface border border-line rounded-2xl p-5 space-y-2">
              <div className="inline-flex items-center gap-2 font-bold text-sm text-ink">
                <MapPin className="w-4 h-4 text-brand-primary" />
                <span>{locale === 'ar' ? 'مناطق التغطية والتوصيل' : 'Delivery Coverage'}</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                {locale === 'ar'
                  ? 'توصيل سريع لجميع الـ 27 محافظة في مصر — الدفع عند الاستلام أو عبر فودافون كاش وإنستاباي.'
                  : 'Ismailia, Suez, and Port Said — Cash on Delivery within 24–48 hours.'}
              </p>
            </div>

            <div className="bg-surface border border-line rounded-2xl p-5 space-y-2">
              <div className="inline-flex items-center gap-2 font-bold text-sm text-ink">
                <Clock className="w-4 h-4 text-amber-500" />
                <span>{locale === 'ar' ? 'مواعيد خدمة العملاء' : 'Support Hours'}</span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed">
                {locale === 'ar'
                  ? 'يوميًا من 10 صباحًا حتى 10 مساءً — الرد عبر الشات المباشر والواتساب.'
                  : 'Daily 10:00 AM – 10:00 PM via Live Support Chat & WhatsApp.'}
              </p>
            </div>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                locale === 'ar' ? 'مرحبًا فريق حاجاتي، عندي استفسار' : 'Hi HAGATY team, I have a question',
              )}`}
              target="_blank"
              rel="noreferrer"
              className="block bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-2xl p-5 transition-colors space-y-1.5"
            >
              <div className="inline-flex items-center gap-2 font-bold text-sm text-emerald-900">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>{locale === 'ar' ? 'تواصل مباشر عبر واتساب' : 'Direct WhatsApp Chat'}</span>
              </div>
              <p className="text-xs text-emerald-800">
                {locale === 'ar'
                  ? 'اضغط هنا لفتح محادثة فورية مع خدمة عملاء حاجاتي.'
                  : 'Click here to start an instant WhatsApp conversation.'}
              </p>
            </a>
          </div>

          {/* Interactive Contact Form */}
          <div className="lg:col-span-2 bg-surface border border-line rounded-3xl p-6 shadow-sm">
            {sent ? (
              <div className="py-10 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h2 className="text-xl font-bold text-ink">
                  {locale === 'ar' ? 'تم استلام رسالتك بنجاح!' : 'Message Received!'}
                </h2>
                <p className="text-sm text-ink-muted">
                  {locale === 'ar'
                    ? 'شكرًا لتواصلك مع حاجاتي، هنتواصل معاك في أقرب وقت.'
                    : 'Thank you for reaching out — our team will reply shortly.'}
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="bg-brand-primary text-white text-xs font-bold px-5 py-2.5 rounded-xl"
                >
                  {locale === 'ar' ? 'إرسال رسالة أخرى' : 'Send Another Message'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="font-bold text-lg text-ink inline-flex items-center gap-2">
                  <Mail className="w-5 h-5 text-brand-primary" />
                  <span>{locale === 'ar' ? 'ابعتلنا رسالتك مباشرة' : 'Send Us a Message'}</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                    </label>
                    <input
                      required
                      minLength={2}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full border border-line bg-surface rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar' ? 'رقم الموبايل (اختياري)' : 'Mobile Phone (Optional)'}
                    </label>
                    <input
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01012345678"
                      className="w-full border border-line bg-surface rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar' ? 'البريد الإلكتروني / Gmail' : 'Gmail / Email'}
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full border border-line bg-surface rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {locale === 'ar' ? 'الموضوع *' : 'Subject *'}
                    </label>
                    <input
                      required
                      minLength={2}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder={
                        locale === 'ar'
                          ? 'استفسار عن طلب / منتج / اقتراح'
                          : 'Order inquiry / Product question'
                      }
                      className="w-full border border-line bg-surface rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {locale === 'ar' ? 'تفاصيل الرسالة *' : 'Message *'}
                  </label>
                  <textarea
                    required
                    minLength={5}
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full border border-line bg-surface rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailUpdatesOptIn}
                    onChange={(e) => setEmailUpdatesOptIn(e.target.checked)}
                  />
                  <span>
                    {locale === 'ar'
                      ? 'أرسل لي التحديثات والعروض الجديدة على Gmail (Send updates to my Gmail)'
                      : 'Send updates and exclusive offers to my Gmail'}
                  </span>
                </label>

                {error && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-brand-primary hover:bg-brand-dark disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl text-sm inline-flex items-center gap-2"
                >
                  {submitting ? <Spinner className="w-4 h-4 text-white" /> : <Send className="w-4 h-4" />}
                  <span>{locale === 'ar' ? 'إرسال الرسالة' : 'Send Message'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </ClientPageShell>
  );
}
