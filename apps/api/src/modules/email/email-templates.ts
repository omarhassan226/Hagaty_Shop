function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLuxuryLayout(params: {
  title: string;
  preheader: string;
  bodyHtml: string;
  siteUrl: string;
  unsubscribeUrl?: string;
}): string {
  const safeSiteUrl = params.siteUrl.replace(/\/$/, '');
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f0fdfa;font-family:'Segoe UI',Tahoma,Arial,sans-serif;direction:rtl;text-align:right;color:#0f172a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(params.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f0fdfa;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #ccfbf1;box-shadow:0 12px 30px rgba(15,118,110,0.08);">
          <!-- Luxury Brand Header with HAGATY Splash Emblem -->
          <tr>
            <td style="background:linear-gradient(135deg,#115e59 0%,#0f766e 60%,#14b8a6 100%);padding:28px 24px;text-align:center;">
              <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:0 auto 12px;">
                <tr>
                  <td align="center" valign="middle" width="60" height="60" style="width:60px;height:60px;border-radius:18px;background:linear-gradient(135deg,#14b8a6 0%,#0f766e 55%,#115e59 100%);border:2px solid rgba(255,255,255,0.35);box-shadow:0 8px 18px rgba(0,0,0,0.18);text-align:center;vertical-align:middle;">
                    <img src="${safeSiteUrl}/icon.svg" alt="HAGATY" width="46" height="46" style="width:46px;height:46px;display:block;margin:0 auto;border-radius:12px;" />
                  </td>
                </tr>
              </table>
              <div style="font-size:26px;font-weight:800;color:#ffffff;letter-spacing:0.5px;">
                حاجاتي <span style="font-size:14px;font-weight:600;color:#ccfbf1;letter-spacing:3px;">HAGATY</span>
              </div>
              <div style="display:inline-block;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:3px 14px;color:#fde68a;font-size:11px;font-weight:700;letter-spacing:0.5px;margin-top:8px;">
                ✨ منتجات منتقاة لجميع محافظات مصر
              </div>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:28px 24px;">
              ${params.bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 24px;text-align:center;font-size:12px;color:#64748b;line-height:1.8;">
              <div style="font-weight:700;color:#0f766e;margin-bottom:4px;">حاجاتي HAGATY — توصيل سريع لجميع محافظات مصر</div>
              <div>الدفع عند الاستلام أو عبر فودافون كاش وإنستاباي • توصيل سريع لحد باب البيت</div>
              <div style="margin-top:10px;">
                <a href="${safeSiteUrl}/ar" style="color:#0f766e;text-decoration:none;font-weight:700;margin:0 8px;">تصفح المتجر</a>
                •
                <a href="${safeSiteUrl}/ar/build-bundle" style="color:#0f766e;text-decoration:none;font-weight:700;margin:0 8px;">صمّم بوكس هديتك</a>
                ${
                  params.unsubscribeUrl
                    ? `• <a href="${params.unsubscribeUrl}" style="color:#94a3b8;text-decoration:underline;margin:0 8px;">إلغاء الاشتراك</a>`
                    : ''
                }
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderWelcomeEmail(params: { siteUrl: string; unsubscribeUrl?: string }) {
  const safeSiteUrl = params.siteUrl.replace(/\/$/, '');
  const subject = 'أهلاً بيك في عائلة حاجاتي HAGATY ✨';
  const bodyHtml = `
    <h1 style="margin:0 0 12px;font-size:22px;color:#0f172a;">نوّرتنا في حاجاتي! 🎉</h1>
    <p style="margin:0 0 16px;font-size:15px;color:#334155;line-height:1.8;">
      شكرًا لاشتراكك في تنبيهات <strong>حاجاتي</strong>. هتكون أول واحد يعرف بكل منتج جديد ينزل، الباقات الحصرية، وكوبونات الخصم الخاصة لعملائنا في كل محافظات مصر.
    </p>
    <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:16px;padding:16px;margin:18px 0;">
      <div style="font-weight:800;color:#115e59;margin-bottom:6px;">🎁 ميزة حصرية ليك:</div>
      <div style="font-size:14px;color:#334155;line-height:1.7;">
        تقدر تصمّم بوكس هديتك بنفسك من 3 منتجات فأكثر وتاخد خصم تلقائي يوصل لـ <strong>15%</strong> مع كارت إهداء فاخر مجاني!
      </div>
    </div>
    <div style="text-align:center;margin-top:24px;">
      <a href="${safeSiteUrl}/ar" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:14px;">
        اكتشف أحدث المنتجات الآن
      </a>
    </div>
  `;
  return {
    subject,
    html: wrapLuxuryLayout({
      title: subject,
      preheader: 'تم تفعيل اشتراكك بنجاح في تنبيهات منتجات وعروض حاجاتي.',
      bodyHtml,
      siteUrl: params.siteUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
  };
}

export function renderNewProductEmail(params: {
  siteUrl: string;
  unsubscribeUrl?: string;
  product: {
    nameAr: string;
    shortDescriptionAr?: string;
    slug: string;
    basePrice: number;
    compareAtPrice?: number;
    imageUrl?: string;
    badgeAr?: string;
  };
}) {
  const safeSiteUrl = params.siteUrl.replace(/\/$/, '');
  const productUrl = `${safeSiteUrl}/ar/products/${params.product.slug}`;
  const subject = `وصل حديثًا في حاجاتي ✨ ${params.product.nameAr}`;
  const hasDiscount =
    params.product.compareAtPrice && params.product.compareAtPrice > params.product.basePrice;

  const bodyHtml = `
    <div style="text-align:center;margin-bottom:16px;">
      <span style="display:inline-block;background:#fef3c7;color:#92400e;font-size:12px;font-weight:800;padding:5px 14px;border-radius:999px;">
        ✨ منتج جديد نزل دلوقتي في حاجاتي
      </span>
    </div>
    <h1 style="margin:0 0 14px;font-size:22px;color:#0f172a;text-align:center;line-height:1.4;">
      ${escapeHtml(params.product.nameAr)}
    </h1>
    ${
      params.product.imageUrl
        ? `<div style="margin:16px 0;text-align:center;">
            <a href="${productUrl}" style="display:inline-block;text-decoration:none;">
              <img src="${escapeHtml(params.product.imageUrl)}" alt="${escapeHtml(params.product.nameAr)}" style="width:100%;max-width:440px;height:auto;border-radius:18px;border:1px solid #e2e8f0;display:block;margin:0 auto;" />
            </a>
          </div>`
        : ''
    }
    ${
      params.product.shortDescriptionAr
        ? `<p style="margin:14px 0;font-size:15px;color:#475569;line-height:1.8;text-align:center;">
            ${escapeHtml(params.product.shortDescriptionAr)}
          </p>`
        : ''
    }
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:16px;text-align:center;margin:18px 0;">
      <span style="font-size:26px;font-weight:800;color:#0f766e;">${params.product.basePrice} ج.م</span>
      ${
        hasDiscount
          ? `<span style="font-size:15px;color:#94a3b8;text-decoration:line-through;margin-right:10px;">${params.product.compareAtPrice} ج.م</span>`
          : ''
      }
      <div style="font-size:12px;color:#64748b;margin-top:6px;">
        الكمية محدودة • توصيل سريع لجميع محافظات مصر
      </div>
    </div>
    <div style="text-align:center;margin-top:22px;">
      <a href="${productUrl}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 32px;border-radius:14px;">
        شاهد التفاصيل واطلبه الآن
      </a>
    </div>
  `;

  return {
    subject,
    html: wrapLuxuryLayout({
      title: subject,
      preheader: `${params.product.nameAr} بسعر ${params.product.basePrice} ج.م — متوفر الآن في حاجاتي!`,
      bodyHtml,
      siteUrl: params.siteUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
  };
}

export function renderNewBundleEmail(params: {
  siteUrl: string;
  unsubscribeUrl?: string;
  bundle: {
    nameAr: string;
    descriptionAr?: string;
    slug: string;
    bundlePrice: number;
    compareAtPrice?: number;
    imageUrl?: string;
  };
}) {
  const safeSiteUrl = params.siteUrl.replace(/\/$/, '');
  const bundleUrl = `${safeSiteUrl}/ar/gifts/${params.bundle.slug}`;
  const subject = `🎁 باقة هدايا جديدة في حاجاتي: ${params.bundle.nameAr}`;

  const bodyHtml = `
    <div style="text-align:center;margin-bottom:14px;">
      <span style="display:inline-block;background:#fef3c7;color:#92400e;font-size:12px;font-weight:800;padding:5px 14px;border-radius:999px;">
        🎁 باقة جديدة بسعر أوفر
      </span>
    </div>
    <h1 style="margin:0 0 14px;font-size:22px;color:#0f172a;text-align:center;">
      ${escapeHtml(params.bundle.nameAr)}
    </h1>
    ${
      params.bundle.imageUrl
        ? `<div style="margin:16px 0;text-align:center;">
            <img src="${escapeHtml(params.bundle.imageUrl)}" alt="${escapeHtml(params.bundle.nameAr)}" style="width:100%;max-width:440px;height:auto;border-radius:18px;border:1px solid #fde68a;display:block;margin:0 auto;" />
          </div>`
        : ''
    }
    ${
      params.bundle.descriptionAr
        ? `<p style="margin:12px 0;font-size:15px;color:#475569;line-height:1.8;text-align:center;">${escapeHtml(params.bundle.descriptionAr)}</p>`
        : ''
    }
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:16px;padding:16px;text-align:center;margin:18px 0;">
      <span style="font-size:26px;font-weight:800;color:#0f766e;">${params.bundle.bundlePrice} ج.م</span>
      ${
        params.bundle.compareAtPrice && params.bundle.compareAtPrice > params.bundle.bundlePrice
          ? `<span style="font-size:15px;color:#94a3b8;text-decoration:line-through;margin-right:10px;">${params.bundle.compareAtPrice} ج.م</span>`
          : ''
      }
    </div>
    <div style="text-align:center;margin-top:22px;">
      <a href="${bundleUrl}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 32px;border-radius:14px;">
        شاهد محتويات الباقة
      </a>
    </div>
  `;

  return {
    subject,
    html: wrapLuxuryLayout({
      title: subject,
      preheader: `باقة ${params.bundle.nameAr} متوفرة الآن بسعر ${params.bundle.bundlePrice} ج.م`,
      bodyHtml,
      siteUrl: params.siteUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
  };
}

export function renderCustomCampaignEmail(params: {
  siteUrl: string;
  unsubscribeUrl?: string;
  subject: string;
  headline: string;
  message: string;
  couponCode?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  products?: Array<{
    nameAr: string;
    slug: string;
    basePrice: number;
    compareAtPrice?: number;
    imageUrl?: string;
  }>;
}) {
  const safeSiteUrl = params.siteUrl.replace(/\/$/, '');
  const ctaHref = params.ctaUrl?.trim() || `${safeSiteUrl}/ar`;
  const ctaText = params.ctaLabel?.trim() || 'تصفح متجر حاجاتي الآن';

  const productsHtml =
    params.products && params.products.length > 0
      ? `
      <div style="margin:22px 0;">
        <div style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:12px;">✨ منتجات مختارة لك:</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          ${params.products
            .map(
              (p) => `
            <tr>
              <td style="padding:8px 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
                  <tr>
                    ${
                      p.imageUrl
                        ? `<td width="88" style="padding:10px;">
                            <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.nameAr)}" width="76" height="76" style="width:76px;height:76px;object-fit:cover;border-radius:10px;display:block;" />
                          </td>`
                        : ''
                    }
                    <td style="padding:10px 12px;vertical-align:middle;">
                      <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:4px;">${escapeHtml(p.nameAr)}</div>
                      <div style="font-size:15px;font-weight:800;color:#0f766e;">
                        ${p.basePrice} ج.م
                        ${
                          p.compareAtPrice && p.compareAtPrice > p.basePrice
                            ? `<span style="font-size:12px;color:#94a3b8;text-decoration:line-through;margin-right:6px;">${p.compareAtPrice} ج.م</span>`
                            : ''
                        }
                      </div>
                    </td>
                    <td width="90" style="padding:10px;text-align:left;vertical-align:middle;">
                      <a href="${safeSiteUrl}/ar/products/${p.slug}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;padding:8px 12px;border-radius:10px;">
                        عرض
                      </a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          `,
            )
            .join('')}
        </table>
      </div>`
      : '';

  const couponHtml = params.couponCode?.trim()
    ? `<div style="background:#fffbeb;border:2px dashed #f59e0b;border-radius:16px;padding:16px;text-align:center;margin:20px 0;">
        <div style="font-size:12px;font-weight:700;color:#92400e;margin-bottom:6px;">🎟️ كود خصم خاص لك عند إتمام الطلب:</div>
        <div style="font-size:22px;font-weight:900;color:#0f172a;letter-spacing:3px;font-family:monospace;">${escapeHtml(params.couponCode.trim().toUpperCase())}</div>
      </div>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 14px;font-size:22px;color:#0f172a;line-height:1.4;">${escapeHtml(params.headline)}</h1>
    <div style="font-size:15px;color:#334155;line-height:1.85;white-space:pre-line;">${escapeHtml(params.message)}</div>
    ${couponHtml}
    ${productsHtml}
    <div style="text-align:center;margin-top:24px;">
      <a href="${escapeHtml(ctaHref)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 32px;border-radius:14px;">
        ${escapeHtml(ctaText)}
      </a>
    </div>
  `;

  return {
    subject: params.subject,
    html: wrapLuxuryLayout({
      title: params.subject,
      preheader: params.message.slice(0, 110),
      bodyHtml,
      siteUrl: params.siteUrl,
      unsubscribeUrl: params.unsubscribeUrl,
    }),
  };
}

export function renderOrderInvoiceEmail(params: {
  siteUrl: string;
  order: {
    orderNumber: string;
    trackingToken?: string;
    createdAt?: Date;
    customerName: string;
    customerPhone: string;
    governorate: string;
    area: string;
    street: string;
    paymentMethod: string;
    estimatedDeliveryTextAr?: string;
    subtotal: number;
    discountAmount: number;
    shippingFee: number;
    grandTotal: number;
    couponCode?: string;
    giftCardMessage?: string;
    items: Array<{
      nameAr: string;
      variantLabel?: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
    }>;
  };
}) {
  const safeSiteUrl = params.siteUrl.replace(/\/$/, '');
  const o = params.order;
  const trackUrl = o.trackingToken
    ? `${safeSiteUrl}/ar/track?order=${encodeURIComponent(o.orderNumber)}&token=${encodeURIComponent(o.trackingToken)}`
    : `${safeSiteUrl}/ar/track`;

  const paymentLabel =
    o.paymentMethod === 'vodafone_cash'
      ? 'فودافون كاش (Vodafone Cash)'
      : o.paymentMethod === 'instapay'
        ? 'إنستاباي (InstaPay)'
        : 'الدفع عند الاستلام (COD)';

  const dateStr = (o.createdAt ?? new Date()).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const subject = `فاتورة طلبك من حاجاتي #${o.orderNumber} 🧾`;

  const itemsRows = o.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;font-weight:600;">
          ${escapeHtml(item.nameAr)}
          ${item.variantLabel ? `<div style="font-size:11px;color:#64748b;font-weight:400;">${escapeHtml(item.variantLabel)}</div>` : ''}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569;text-align:center;">
          ${item.quantity}
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569;text-align:center;">
          ${item.unitPrice} ج.م
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f766e;font-weight:700;text-align:left;">
          ${item.lineTotal} ج.م
        </td>
      </tr>
    `,
    )
    .join('');

  const bodyHtml = `
    <div style="text-align:center;margin-bottom:18px;">
      <span style="display:inline-block;background:#dcfce7;color:#166534;font-size:12px;font-weight:800;padding:5px 14px;border-radius:999px;">
        ✅ تم استلام طلبك بنجاح
      </span>
      <h1 style="margin:12px 0 4px;font-size:22px;color:#0f172a;">فاتورة إلكترونية</h1>
      <div style="font-size:14px;font-weight:800;color:#0f766e;font-family:monospace;" dir="ltr">
        #${escapeHtml(o.orderNumber)}
      </div>
      <div style="font-size:12px;color:#64748b;margin-top:4px;">${escapeHtml(dateStr)}</div>
    </div>

    <p style="margin:0 0 16px;font-size:14px;color:#334155;line-height:1.8;">
      أهلاً <strong>${escapeHtml(o.customerName)}</strong>، شكرًا لتسوقك من <strong>حاجاتي</strong>! دي تفاصيل فاتورة طلبك وجاري تجهيزه للشحن فورًا:
    </p>

    <!-- Delivery & Payment Info -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-bottom:18px;font-size:13px;color:#334155;">
      <tr>
        <td style="padding:4px 0;"><strong>العنوان:</strong> ${escapeHtml(o.governorate)} — ${escapeHtml(o.area)}، ${escapeHtml(o.street)}</td>
      </tr>
      <tr>
        <td style="padding:4px 0;"><strong>الموبايل:</strong> <span dir="ltr">${escapeHtml(o.customerPhone)}</span></td>
      </tr>
      <tr>
        <td style="padding:4px 0;"><strong>طريقة الدفع:</strong> ${escapeHtml(paymentLabel)}</td>
      </tr>
      ${
        o.estimatedDeliveryTextAr
          ? `<tr><td style="padding:4px 0;"><strong>موعد التوصيل المتوقع:</strong> ${escapeHtml(o.estimatedDeliveryTextAr)}</td></tr>`
          : ''
      }
    </table>

    <!-- Items Table -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:16px;">
      <thead>
        <tr style="background:#f0fdfa;">
          <th style="padding:10px 8px;text-align:right;font-size:12px;color:#115e59;border-bottom:2px solid #99f6e4;">المنتج</th>
          <th style="padding:10px 8px;text-align:center;font-size:12px;color:#115e59;border-bottom:2px solid #99f6e4;">الكمية</th>
          <th style="padding:10px 8px;text-align:center;font-size:12px;color:#115e59;border-bottom:2px solid #99f6e4;">السعر</th>
          <th style="padding:10px 8px;text-align:left;font-size:12px;color:#115e59;border-bottom:2px solid #99f6e4;">الإجمالي</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows}
      </tbody>
    </table>

    <!-- Totals -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-bottom:18px;font-size:13px;">
      <tr>
        <td style="padding:4px 0;color:#475569;">المجموع الفرعي</td>
        <td style="padding:4px 0;text-align:left;font-weight:700;color:#0f172a;">${o.subtotal} ج.م</td>
      </tr>
      ${
        o.discountAmount > 0
          ? `<tr>
              <td style="padding:4px 0;color:#047857;">الخصم ${o.couponCode ? `(${escapeHtml(o.couponCode)})` : ''}</td>
              <td style="padding:4px 0;text-align:left;font-weight:700;color:#047857;">- ${o.discountAmount} ج.م</td>
            </tr>`
          : ''
      }
      <tr>
        <td style="padding:4px 0;color:#475569;">الشحن (${escapeHtml(o.governorate)})</td>
        <td style="padding:4px 0;text-align:left;font-weight:700;color:#0f172a;">${o.shippingFee === 0 ? 'مجاني 🎉' : `${o.shippingFee} ج.م`}</td>
      </tr>
      <tr>
        <td style="padding:10px 0 2px;border-top:1px solid #cbd5e1;font-size:16px;font-weight:800;color:#0f172a;">الإجمالي النهائي</td>
        <td style="padding:10px 0 2px;border-top:1px solid #cbd5e1;text-align:left;font-size:18px;font-weight:900;color:#0f766e;">${o.grandTotal} ج.م</td>
      </tr>
    </table>

    ${
      o.giftCardMessage
        ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:14px;padding:14px;margin-bottom:18px;">
            <div style="font-size:12px;font-weight:800;color:#92400e;margin-bottom:4px;">🎁 رسالة كارت الإهداء المطبوع:</div>
            <div style="font-size:13px;color:#334155;font-style:italic;">"${escapeHtml(o.giftCardMessage)}"</div>
          </div>`
        : ''
    }

    <div style="text-align:center;margin-top:22px;">
      <a href="${trackUrl}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:14px 30px;border-radius:14px;">
        تتبع حالة طلبك الآن
      </a>
    </div>
  `;

  return {
    subject,
    html: wrapLuxuryLayout({
      title: subject,
      preheader: `فاتورة طلبك رقم #${o.orderNumber} بقيمة ${o.grandTotal} ج.م من متجر حاجاتي.`,
      bodyHtml,
      siteUrl: params.siteUrl,
    }),
  };
}
