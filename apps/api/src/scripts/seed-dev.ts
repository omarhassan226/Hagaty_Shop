import 'reflect-metadata';
import * as argon2 from 'argon2';
import mongoose from 'mongoose';
import { getEnv } from '../config/env';
import { UserSchema } from '../schemas/user.schema';
import { CategorySchema } from '../schemas/category.schema';
import { StoreSettingsSchema } from '../schemas/store-settings.schema';
import { ProductSchema } from '../schemas/product.schema';
import { BundleSchema } from '../schemas/bundle.schema';
import { ContentPageSchema } from '../schemas/content-page.schema';

async function seedDev(): Promise<void> {
  const env = getEnv();
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development seed in production!');
  }

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  console.log('[DEMO SEED] Connected to MongoDB.');

  const UserModel = mongoose.model('User', UserSchema);
  const CategoryModel = mongoose.model('Category', CategorySchema);
  const StoreSettingsModel = mongoose.model('StoreSettings', StoreSettingsSchema);
  const ProductModel = mongoose.model('Product', ProductSchema);
  const BundleModel = mongoose.model('Bundle', BundleSchema);
  const ContentPageModel = mongoose.model('ContentPage', ContentPageSchema);

  // 1. Seed initial Super Admin (Owner)
  const adminEmail = (process.env.DEV_SEED_ADMIN_EMAIL || 'owner@hagaty.shop').toLowerCase();
  const adminPassword = process.env.DEV_SEED_ADMIN_PASSWORD || 'ChangeMeNow!2026';
  const adminName = process.env.DEV_SEED_ADMIN_NAME || 'HAGATY Owner';

  const existingAdmin = await UserModel.findOne({ email: adminEmail }).exec();
  if (!existingAdmin) {
    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
    });
    await UserModel.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'super_admin',
      isActive: true,
      emailVerifiedAt: new Date(),
    });
    console.log(`[DEMO SEED] Created super_admin: ${adminEmail}`);
  }

  // 2. Seed initial 5 curated HAGATY categories
  const initialCategories = [
    {
      slug: 'beauty-hair',
      sortOrder: 1,
      name: { ar: 'العناية بالشعر والجمال', en: 'Beauty & Hair Accessories' },
      description: {
        ar: 'توك ومشابك شعر، بونيه ستان، شنط مكياج وأدوات تجميل عملية ومختارة بعناية.',
        en: 'Curated hair claw clips, satin bonnets, makeup bags, and everyday beauty tools.',
      },
      seoTitle: {
        ar: 'إكسسوارات الشعر والجمال | حاجاتي HAGATY',
        en: 'Beauty & Hair Accessories | HAGATY',
      },
      seoDescription: {
        ar: 'تسوقي أحدث توك الشعر وبونيه الستان وأدوات التجميل بأسعار مناسبة مع توصيل لمدن القناة.',
        en: 'Shop curated hair clips, satin bonnets, and beauty tools with COD delivery across Canal cities.',
      },
    },
    {
      slug: 'home-kitchen',
      sortOrder: 2,
      name: { ar: 'البيت والمطبخ', en: 'Home & Kitchen' },
      description: {
        ar: 'منظمات مطبخ وأدراج وثلاجة، فوط مايكروفايبر وأدوات تنظيم عملية لبيتك.',
        en: 'Practical kitchen, fridge, drawer, and home organization essentials.',
      },
      seoTitle: {
        ar: 'منظمات البيت والمطبخ | حاجاتي HAGATY',
        en: 'Home & Kitchen Organizers | HAGATY',
      },
      seoDescription: {
        ar: 'منظمات عملية للبيت والمطبخ بجودة ممتازة وتوصيل سريع للإسماعيلية والسويس وبورسعيد.',
        en: 'Practical home and kitchen organizers delivered to Ismailia, Suez, and Port Said.',
      },
    },
    {
      slug: 'fashion-accessories',
      sortOrder: 3,
      name: { ar: 'إكسسوارات الموضة', en: 'Fashion Accessories' },
      description: {
        ar: 'إكسسوارات أنيقة، طرح، محافظ صغيرة وشنط عملية تناسب كل يوم.',
        en: 'Everyday jewelry, scarves, compact wallets, and selected small bags.',
      },
      seoTitle: {
        ar: 'إكسسوارات الموضة | حاجاتي HAGATY',
        en: 'Fashion Accessories | HAGATY',
      },
      seoDescription: {
        ar: 'إكسسوارات ومحافظ وطرح مختارة بعناية بأفضل قيمة في حاجاتي.',
        en: 'Curated fashion accessories, wallets, and scarves at fair prices.',
      },
    },
    {
      slug: 'gifts-bundles',
      sortOrder: 4,
      name: { ar: 'الهدايا والباقات', en: 'Gifts & Bundles' },
      description: {
        ar: 'باقات مجمّعة جاهزة للتقديم توفر عليك الاختيار والسعر.',
        en: 'Ready-made gift sets and curated product bundles for better value.',
      },
      seoTitle: {
        ar: 'الهدايا والباقات المجمعة | حاجاتي HAGATY',
        en: 'Gifts & Curated Bundles | HAGATY',
      },
      seoDescription: {
        ar: 'اكتشف باقات حاجاتي المجمعة والهدايا العملية بأسعار مميزة.',
        en: 'Discover HAGATY curated bundles and practical gift sets.',
      },
    },
    {
      slug: 'mobile-tech',
      sortOrder: 5,
      name: { ar: 'الموبايل والتقنية', en: 'Mobile & Tech Accessories' },
      description: {
        ar: 'حوامل موبايل للسيارة والمكتب، منظمات كابلات وإكسسوارات عملية مختارة.',
        en: 'Selected desk/car phone stands and cable organizers.',
      },
      seoTitle: {
        ar: 'إكسسوارات الموبايل والتقنية | حاجاتي HAGATY',
        en: 'Mobile & Tech Accessories | HAGATY',
      },
      seoDescription: {
        ar: 'حوامل موبايل ومنظمات كابلات عملية مختارة بعناية من حاجاتي.',
        en: 'Practical phone stands and cable organizers curated by HAGATY.',
      },
    },
  ];

  const catIds = new Map<string, mongoose.Types.ObjectId>();
  for (const cat of initialCategories) {
    const doc = await CategoryModel.findOneAndUpdate(
      { slug: cat.slug },
      { $setOnInsert: { ...cat, isActive: true, parentId: null } },
      { upsert: true, new: true },
    ).exec();
    catIds.set(cat.slug, doc._id);
  }
  console.log('[DEMO SEED] Verified 5 initial categories.');

  // 3. Seed Demo Curated Bilingual Products (3–5 units each, realistic EGP pricing)
  const demoProducts = [
    {
      slug: 'double-layer-satin-bonnet',
      sku: 'HGT-BH-001',
      categoryIds: [catIds.get('beauty-hair')],
      name: { ar: 'بونيه ستان طبقتين لحماية الشعر', en: 'Double-Layer Satin Hair Bonnet' },
      shortDescription: {
        ar: 'بونيه ستان ناعم برباط مريح يحمي الشعر من الهيشان والتقصف أثناء النوم.',
        en: 'Soft double-layer satin bonnet that reduces frizz and protects hair overnight.',
      },
      description: {
        ar: 'مصنوع من خامة ستان ناعمة عالية الجودة بطبقتين مع استيك مريح لا يضغط على الرأس، مناسب لجميع أنواع الشعر خاصة الكيرلي والويفي.',
        en: 'Crafted from smooth double-layer satin with a comfortable non-slip elastic band. Ideal for curly, wavy, and straight hair.',
      },
      benefitsAr: ['يقلل الهيشان والتشابك صباحًا', 'خامة ناعمة ومريحة أثناء النوم', 'مقاس مرن يناسب الجميع'],
      benefitsEn: ['Reduces morning frizz and tangles', 'Breathable smooth satin', 'Comfortable adjustable fit'],
      specifications: [
        { key: { ar: 'الخامة', en: 'Material' }, value: { ar: 'ستان ناعم طبقتين', en: 'Double-layer Satin' } },
        { key: { ar: 'المقاس', en: 'Size' }, value: { ar: 'قياسي مرن', en: 'One Size Fits Most' } },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80',
          altAr: 'بونيه ستان طبقتين لحماية الشعر',
          altEn: 'Double-layer satin hair bonnet',
          width: 800,
          height: 800,
          sortOrder: 0,
        },
      ],
      hasVariants: true,
      variants: [
        { sku: 'HGT-BH-001-BLK', labelAr: 'أسود كلاسيك', labelEn: 'Classic Black', attributes: { color: 'Black' }, stockQuantity: 4, isActive: true },
        { sku: 'HGT-BH-001-PNK', labelAr: 'كشمير هادئ', labelEn: 'Dusty Rose', attributes: { color: 'Rose' }, stockQuantity: 3, isActive: true },
      ],
      costPrice: 65,
      basePrice: 135,
      compareAtPrice: 165,
      stockQuantity: 7,
      lowStockThreshold: 3,
      tags: ['شعر', 'بونيه', 'ستان', 'satin', 'bonnet', 'hair'],
      status: 'published',
      isFeatured: true,
      badge: { ar: 'الأكثر طلبًا', en: 'Popular' },
    },
    {
      slug: 'matte-large-claw-clip-set',
      sku: 'HGT-BH-002',
      categoryIds: [catIds.get('beauty-hair')],
      name: { ar: 'طقم 3 كلبسات شعر مات مقاس كبير', en: 'Matte Large Hair Claw Clip (Set of 3)' },
      shortDescription: {
        ar: 'طقم 3 مشابك شعر قوية بملمس مات أنيق، تثبيت ممتاز للشعر الكثيف.',
        en: 'Strong matte-finish hair claw clips designed for secure all-day hold.',
      },
      description: {
        ar: 'مجموعة من 3 كلبسات شعر بألوان محايدة تناسب كل الإطلالات اليومية، بسوستة قوية وخامة متينة غير قابلة للكسر بسهولة.',
        en: 'Set of 3 neutral-tone matte claw clips with a durable spring for thick or medium hair.',
      },
      benefitsAr: ['تثبيت قوي للشعر الكثيف', 'ألوان هادئة تناسب كل لبس', 'خامة مات ناعمة لا تشد الشعر'],
      benefitsEn: ['Strong hold for thick hair', 'Neutral everyday colors', 'Gentle matte grip'],
      specifications: [
        { key: { ar: 'العدد', en: 'Quantity' }, value: { ar: '3 قطع', en: '3 Pieces' } },
        { key: { ar: 'الطول', en: 'Length' }, value: { ar: '11 سم', en: '11 cm' } },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80',
          altAr: 'طقم 3 كلبسات شعر مات مقاس كبير',
          altEn: 'Matte large hair claw clip set',
          width: 800,
          height: 800,
          sortOrder: 0,
        },
      ],
      hasVariants: false,
      variants: [],
      costPrice: 55,
      basePrice: 115,
      compareAtPrice: 145,
      stockQuantity: 5,
      lowStockThreshold: 2,
      tags: ['توك', 'كلبس', 'شعر', 'claw clip', 'hair'],
      status: 'published',
      isFeatured: true,
      badge: { ar: 'عرض', en: 'Offer' },
    },
    {
      slug: 'fridge-stackable-organizer-box',
      sku: 'HGT-HK-001',
      categoryIds: [catIds.get('home-kitchen')],
      name: { ar: 'منظم ثلاجة شفاف بغطاء ومصفاة داخلية', en: 'Clear Fridge Organizer with Drain Tray' },
      shortDescription: {
        ar: 'يحافظ على الخضار والفواكه طازجة لفترة أطول وينظم أرفف الثلاجة بذكاء.',
        en: 'Keeps produce fresh longer with a built-in removable drain basket.',
      },
      description: {
        ar: 'علبة تنظيم شفافة عالية الجودة خالية من BPA، مزودة بمصفاة سفلية تفصل الرطوبة عن الخضروات والفواكه وتسمح بتكديس العلب فوق بعضها لتوفير المساحة.',
        en: 'BPA-free stackable refrigerator storage container with inner drain tray to keep fruits and vegetables crisp.',
      },
      benefitsAr: ['يحافظ على نضارة الخضروات', 'قابل للتكديس لتوفير المساحة', 'خامة شفافة صحية BPA-Free'],
      benefitsEn: ['Extends produce freshness', 'Stackable space-saving design', 'Food-safe BPA-free PET'],
      specifications: [
        { key: { ar: 'السعة', en: 'Capacity' }, value: { ar: '2.5 لتر', en: '2.5 Liters' } },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?auto=format&fit=crop&w=800&q=80',
          altAr: 'منظم ثلاجة شفاف بغطاء ومصفاة',
          altEn: 'Clear fridge organizer with drain tray',
          width: 800,
          height: 800,
          sortOrder: 0,
        },
      ],
      hasVariants: false,
      variants: [],
      costPrice: 80,
      basePrice: 165,
      compareAtPrice: 195,
      stockQuantity: 5,
      lowStockThreshold: 2,
      tags: ['مطبخ', 'ثلاجة', 'منظم', 'kitchen', 'fridge', 'organizer'],
      status: 'published',
      isFeatured: true,
      badge: { ar: 'جديد', en: 'New' },
    },
    {
      slug: 'compact-minimal-leather-wallet',
      sku: 'HGT-FA-001',
      categoryIds: [catIds.get('fashion-accessories')],
      name: { ar: 'محفظة كروت ونقود صغيرة أنيقة', en: 'Compact Minimalist Card & Cash Wallet' },
      shortDescription: {
        ar: 'محفظة خفيفة وعملية بحجم مثالي للشنط الصغيرة مع جيوب متعددة للكروت.',
        en: 'Slim everyday wallet tailored for small bags with multiple card slots.',
      },
      description: {
        ar: 'تصميم عصري عملي يسع حتى 8 كروت مع جيب بسوستة للعملات المعدنية، بخامة جلد صناعي متين وملمس ناعم.',
        en: 'Modern slim design holding up to 8 cards plus a zippered coin pocket in durable vegan leather.',
      },
      benefitsAr: ['حجم صغير يناسب كل الشنط', 'سوستة متينة للعملات', 'خياطة نظيفة وخامة عملية'],
      benefitsEn: ['Fits easily in mini bags', 'Smooth coin zipper', 'Durable everyday finish'],
      specifications: [
        { key: { ar: 'الأبعاد', en: 'Dimensions' }, value: { ar: '11 × 9 سم', en: '11 x 9 cm' } },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=800&q=80',
          altAr: 'محفظة كروت ونقود صغيرة',
          altEn: 'Compact minimalist wallet',
          width: 800,
          height: 800,
          sortOrder: 0,
        },
      ],
      hasVariants: false,
      variants: [],
      costPrice: 90,
      basePrice: 185,
      stockQuantity: 4,
      lowStockThreshold: 2,
      tags: ['محفظة', 'إكسسوارات', 'wallet', 'fashion'],
      status: 'published',
      isFeatured: true,
    },
    {
      slug: 'foldable-aluminum-phone-stand',
      sku: 'HGT-MT-001',
      categoryIds: [catIds.get('mobile-tech')],
      name: { ar: 'حامل موبايل مكتبي قابل للطي والثبات العالي', en: 'Foldable Aluminum Desk Phone Stand' },
      shortDescription: {
        ar: 'مثالي للمذاكرة، الاجتماعات ومشاهدة الفيديوهات مع زاوية قابلة للتعديل.',
        en: 'Adjustable desk phone stand with anti-slip base for study and video calls.',
      },
      description: {
        ar: 'حامل موبايل عملي قابل للطي لسهولة وضعه في الشنطة، بقاعدة مانعة للانزلاق وفتحة مخصصة لتمرير كابل الشحن أثناء الاستخدام.',
        en: 'Pocket-friendly foldable stand with silicone anti-slip pads and charging cable cutout.',
      },
      benefitsAr: ['قابل للطي والحمل في الشنطة', 'يدعم الشحن أثناء الاستخدام', 'ثبات ممتاز بدون اهتزاز'],
      benefitsEn: ['Foldable & portable', 'Charging-friendly cutout', 'Sturdy anti-slip base'],
      specifications: [
        { key: { ar: 'التوافق', en: 'Compatibility' }, value: { ar: 'كل الهواتف حتى 7 بوصة', en: 'All phones up to 7"' } },
      ],
      images: [
        {
          url: 'https://images.unsplash.com/photo-1586953208448-b95a79798f07?auto=format&fit=crop&w=800&q=80',
          altAr: 'حامل موبايل مكتبي قابل للطي',
          altEn: 'Foldable desk phone stand',
          width: 800,
          height: 800,
          sortOrder: 0,
        },
      ],
      hasVariants: false,
      variants: [],
      costPrice: 70,
      basePrice: 150,
      stockQuantity: 4,
      lowStockThreshold: 2,
      tags: ['موبايل', 'حامل', 'stand', 'phone', 'tech'],
      status: 'published',
      isFeatured: false,
    },
  ];

  const prodIds = new Map<string, mongoose.Types.ObjectId>();
  for (const prod of demoProducts) {
    const doc = await ProductModel.findOneAndUpdate(
      { slug: prod.slug },
      { $setOnInsert: { ...prod, publishedAt: new Date() } },
      { upsert: true, new: true },
    ).exec();
    prodIds.set(prod.slug, doc._id);
  }
  console.log('[DEMO SEED] Verified 5 demo curated bilingual products.');

  // 4. Seed Demo Curated Bundle (Girls Essentials)
  const bonnetId = prodIds.get('double-layer-satin-bonnet');
  const clipId = prodIds.get('matte-large-claw-clip-set');
  if (bonnetId && clipId) {
    await BundleModel.updateOne(
      { slug: 'girls-hair-essentials-bundle' },
      {
        $setOnInsert: {
          slug: 'girls-hair-essentials-bundle',
          name: {
            ar: 'باقة العناية اليومية بالشعر (بونيه ستان + 3 كلبسات)',
            en: 'Girls Hair Essentials Bundle (Satin Bonnet + 3 Claw Clips)',
          },
          description: {
            ar: 'تجميعة عملية تجمع البونيه الستان الطبقتين مع طقم 3 كلبسات مات بسعر موفّر وتغليف جاهز للهدية.',
            en: 'Value bundle combining our double-layer satin bonnet and 3 matte claw clips in gift-ready packaging.',
          },
          items: [
            { productId: bonnetId, quantity: 1 },
            { productId: clipId, quantity: 1 },
          ],
          bundlePrice: 220,
          compareAtPrice: 250,
          image: {
            url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80',
            altAr: 'باقة العناية اليومية بالشعر',
            altEn: 'Girls Hair Essentials Bundle',
            width: 800,
            height: 800,
            sortOrder: 0,
          },
          status: 'published',
          stockPolicy: 'derived',
          fixedStockQuantity: 0,
        },
      },
      { upsert: true },
    );
    console.log('[DEMO SEED] Verified curated bundle.');
  }

  // 5. Seed Bilingual Policy & Info Content Pages
  const pages = [
    {
      slug: 'about',
      title: { ar: 'عن حاجاتي HAGATY', en: 'About HAGATY' },
      body: {
        ar: 'حاجاتي متجر مصري يقدّم منتجات منتقاة بعناية للجمال، البيت والمطبخ، الإكسسوارات والباقات العملية. نبدأ بخدمة مدن القناة (الإسماعيلية، السويس، بورسعيد) بتصوير حقيقي وأسعار واضحة والدفع عند الاستلام.',
        en: 'HAGATY is a curated Egyptian online store offering practical beauty, home, fashion, and gift bundles. We serve Egypt’s Canal cities (Ismailia, Suez, and Port Said) with honest photos, clear prices, and Cash on Delivery.',
      },
    },
    {
      slug: 'shipping',
      title: { ar: 'الشحن والتوصيل', en: 'Shipping & Delivery' },
      body: {
        ar: 'نوصل حاليًا داخل الإسماعيلية والسويس وبورسعيد خلال 24 إلى 72 ساعة عمل بعد تأكيد الطلب. تكلفة الشحن تظهر بوضوح قبل تأكيد الطلب، والدفع نقدًا عند الاستلام (COD).',
        en: 'We currently deliver across Ismailia, Suez, and Port Said within 24–72 business hours after order confirmation. Delivery fees are shown clearly before checkout, with Cash on Delivery (COD).',
      },
    },
    {
      slug: 'returns',
      title: { ar: 'الاستبدال والاسترجاع', en: 'Returns & Exchange Policy' },
      body: {
        ar: 'يمكنك معاينة الطلب عند الاستلام. في حالة وجود عيب صناعة أو خطأ في المنتج، نضمن الاستبدال أو الاسترجاع خلال 7 أيام من الاستلام بشرط بقاء المنتج في حالته الأصلية. المنتجات الشخصية المفتوحة لا تُستبدل لأسباب صحية.',
        en: 'You may inspect your order upon delivery. Manufacturing defects or wrong items can be exchanged or returned within 7 days in original condition. Opened personal-care items are non-returnable for hygiene reasons.',
      },
    },
    {
      slug: 'privacy',
      title: { ar: 'سياسة الخصوصية', en: 'Privacy Policy' },
      body: {
        ar: 'نجمع فقط البيانات اللازمة لتأكيد وتوصيل طلبك (الاسم، رقم الموبايل، العنوان). لا نبيع بياناتك لأي طرف ثالث، وتحليلات الموقع لدينا مجهولة الهوية بالكامل لتحسين تجربة التسوق فقط.',
        en: 'We collect only the information required to confirm and deliver your order (name, phone, address). We never sell your data, and our storefront analytics are strictly anonymous and privacy-conscious.',
      },
    },
    {
      slug: 'terms',
      title: { ar: 'الشروط والأحكام', en: 'Terms & Conditions' },
      body: {
        ar: 'جميع الأسعار بالجنيه المصري وشاملة تفاصيل الطلب المعلنة. يتم تأكيد كل طلب عبر التواصل مع العميل قبل الشحن لضمان دقة العنوان وموعد التوصيل.',
        en: 'All prices are in Egyptian Pounds (EGP). Every order is confirmed with the customer before dispatch to ensure accurate delivery details.',
      },
    },
    {
      slug: 'faq',
      title: { ar: 'الأسئلة الشائعة', en: 'Frequently Asked Questions' },
      body: {
        ar: 'س: هل أحتاج لإنشاء حساب للطلب؟\nج: لا، يمكنك إتمام الطلب كزائر في ثوانٍ.\n\nس: ما هي طريقة الدفع المتاحة؟\nج: الدفع نقدًا عند الاستلام (COD).\n\nس: ما هي المحافظات المتاحة حاليًا؟\nج: الإسماعيلية، السويس، وبورسعيد.',
        en: 'Q: Do I need an account to order?\nA: No, guest checkout is available.\n\nQ: What payment method is supported?\nA: Cash on Delivery (COD).\n\nQ: Which cities do you deliver to?\nA: Ismailia, Suez, and Port Said.',
      },
    },
    {
      slug: 'contact',
      title: { ar: 'تواصل معنا', en: 'Contact Us' },
      body: {
        ar: 'فريق خدمة عملاء حاجاتي متاح يوميًا من 10 صباحًا حتى 10 مساءً للإجابة على استفساراتكم حول المنتجات والطلبات.',
        en: 'HAGATY customer support is available daily from 10:00 AM to 10:00 PM for product and order inquiries.',
      },
    },
  ];

  for (const page of pages) {
    await ContentPageModel.updateOne(
      { slug: page.slug },
      { $setOnInsert: { ...page, isPublished: true } },
      { upsert: true },
    );
  }
  console.log('[DEMO SEED] Verified 7 bilingual policy/content pages.');

  // 6. Store settings
  await StoreSettingsModel.updateOne(
    { singletonKey: 'default' },
    {
      $setOnInsert: {
        singletonKey: 'default',
        storeName: 'HAGATY | حاجاتي',
        defaultLanguage: 'ar',
        currency: 'EGP',
        defaultPackagingCost: 15,
        inventoryBudgetCapEgp: 8000,
        supportHoursAr: 'يوميًا من 10 صباحًا حتى 10 مساءً',
        deliveryZones: [
          {
            governorate: 'Ismailia',
            areas: ['حي أول', 'حي ثان', 'حي ثالث', 'الشيخ زايد', 'السلطان حسين'],
            customerShippingFee: 45,
            estimatedCourierCost: 55,
            estimatedDeliveryTextAr: 'خلال 24 إلى 48 ساعة',
            isActive: true,
          },
          {
            governorate: 'Suez',
            areas: ['السويس', 'الأربعين', 'فيصل', 'عتاقة', 'بورتوفيق'],
            customerShippingFee: 50,
            estimatedCourierCost: 60,
            estimatedDeliveryTextAr: 'خلال 24 إلى 72 ساعة',
            isActive: true,
          },
          {
            governorate: 'Port Said',
            areas: ['الشرق', 'العرب', 'المناخ', 'الزهور', 'بورفؤاد'],
            customerShippingFee: 50,
            estimatedCourierCost: 60,
            estimatedDeliveryTextAr: 'خلال 24 إلى 72 ساعة',
            isActive: true,
          },
        ],
      },
    },
    { upsert: true },
  );

  await mongoose.disconnect();
  console.log('[DEMO SEED] Done.');
}

seedDev().catch((err) => {
  console.error('[DEMO SEED] Failed:', err);
  process.exit(1);
});
