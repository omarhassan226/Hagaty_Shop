# دليل رفع وتشغيل منصة حاجاتي (HAGATY) على سيرفر Contabo VPS

هذه الحزمة تجهّز لك رفع التطبيقات الثلاثة (`API` + `Storefront` + `Admin`) من نفس الـ Monorepo على سيرفر Contabo واحد بأعلى احترافية وأقل مجهود.

---

## 1. إعداد الدومين (DNS Records)
من لوحة تحكم الدومين (Cloudflare / Namecheap / GoDaddy)، أضف 4 سجلات من نوع `A` تشير إلى **IP سيرفر Contabo**:

| Type | Name | Value |
|---|---|---|
| `A` | `@` | `<CONTABO_IP>` |
| `A` | `www` | `<CONTABO_IP>` |
| `A` | `admin` | `<CONTABO_IP>` |
| `A` | `api` | `<CONTABO_IP>` |

> وأضف `<CONTABO_IP>` في **MongoDB Atlas → Network Access → Add IP Address**.

---

## 2. تجهيز السيرفر لأول مرة (مرة واحدة فقط)
ادخل SSH على السيرفر ونفّذ:

```bash
git clone https://github.com/omarhassan226/Hagaty_Shop.git /var/www/hagaty
cd /var/www/hagaty
git checkout feat/phase-4-realtime-chat-notifications
sudo bash deploy/setup-vps.sh
```

---

## 3. إنشاء ملف `.env` للـ Production
```bash
cp .env.example .env
nano .env
```
أهم القيم المطلوب تعديلها (استبدل `hagaty.shop` بدومينك):

```env
NODE_ENV=production
API_PORT=4000
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/hagaty_prod?retryWrites=true&w=majority

CORS_ORIGINS=https://hagaty.shop,https://www.hagaty.shop,https://admin.hagaty.shop
COOKIE_SECURE=true
COOKIE_DOMAIN=.hagaty.shop

# ولّد 6 مفاتيح عشوائية عبر: openssl rand -hex 32
JWT_ADMIN_ACCESS_SECRET=...
JWT_ADMIN_REFRESH_SECRET=...
JWT_CUSTOMER_ACCESS_SECRET=...
JWT_CUSTOMER_REFRESH_SECRET=...
ORDER_TRACKING_HMAC_SECRET=...
CHAT_TOKEN_SECRET=...

# Gemini AI
GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-3.5-flash-lite

# روابط الـ Frontend (مطلوبة قبل البناء)
NEXT_PUBLIC_API_URL=https://api.hagaty.shop/api/v1
NEXT_PUBLIC_SOCKET_URL=https://api.hagaty.shop
NEXT_PUBLIC_SITE_URL=https://hagaty.shop
NEXT_PUBLIC_ADMIN_URL=https://admin.hagaty.shop
```

---

## 4. تشغيل البناء والـ 3 تطبيقات بأمر واحد
```bash
bash deploy/deploy.sh
pm2 startup
```
*(نفّذ الأمر الذي يطبعه `pm2 startup` لكي تعمل التطبيقات تلقائيًا لو السيرفر عمل Restart).*

لإنشاء حساب المالك الأول والبيانات الأساسية على قاعدة البيانات الجديدة (مرة واحدة):
```bash
npm --workspace=@hagaty/api run seed:dev
```

---

## 5. تفعيل Nginx + شهادة HTTPS المجانية (SSL)
عدّل اسم الدومين داخل `deploy/nginx-hagaty.conf` لو مختلف عن `hagaty.shop` ثم نفّذ:

```bash
sudo cp deploy/nginx-hagaty.conf /etc/nginx/sites-available/hagaty
sudo ln -sf /etc/nginx/sites-available/hagaty /etc/nginx/sites-enabled/hagaty
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

sudo certbot --nginx -d hagaty.shop -d www.hagaty.shop -d admin.hagaty.shop -d api.hagaty.shop
```

---

## 6. كيف تحدّث الموقع مستقبلاً؟ (أمر واحد فقط!)
بعد أي `git push` جديد، ادخل السيرفر ونفّذ:
```bash
cd /var/www/hagaty
bash deploy/deploy.sh
```
سيقوم تلقائيًا بسحب التحديثات، بناء الـ 3 تطبيقات، إعادة تشغيل PM2 بدون مشاكل، والتحقق من الـ Health Check!

## أوامر متابعة سريعة
- حالة التطبيقات: `pm2 status`
- متابعة اللوجز المباشرة: `pm2 logs`
- إعادة تشغيل الـ API فقط: `pm2 restart hagaty-api`
