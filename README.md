# EL GOLEA CLOUD — Multi-Application SaaS Platform (BizFlow VIP)

منصة SaaS متعددة التطبيقات والمستأجرين بهوية **VIP فاخرة** مطابقة لوثيقة **EL GOLEA CLOUD — Project Charter V1.0**، تجمع بين **البوابة المركزية ومتجر البرامج (Marketplace)** و **BizFlow** كأول منتج تجاري قابل للبيع + **School SaaS** (مع إبقاء خادم `EL NAJAH SCHOOL` الحالي مستقلاً تماماً) + **POS SaaS** + **Booking SaaS** + **AI Builder (No-Code)**، بدعم **3 لغات** (`العربية RTL` / `Français LTR` / `English LTR`) و **3 عملات** (`DZD` / `EUR` / `USD`) — **الجزائر أولاً، جاهزية عالمية**.

## ✨ المزايا المنجزة والمختبرة

### 1. النواة المركزية EL GOLEA CLOUD (`Central Control Plane` + Phase 1 Foundation)
- **عزل صارم متعدد المستأجرين (`403 Forbidden`)** على الخادم في كل مسار وتعديل `:id` وتبديل الشركات.
- **تعدد الشركات للمستخدم الواحد** (`consultant@bizflow.dz`) + إنشاء شركات ومساحات معزولة جديدة.
- **RBAC دقيق (7 أدوار × 13 صلاحية)** + **فروع متعددة** + **سجل تدقيق غير قابل للتلاعب** + **دورة حياة الاشتراك (`trial / active / suspended 402 Read-Only`)**.
- **جاهزية عالمية**: معرّفات قانونية جزائرية (`NIF / RC / NIS / AI / TVA`) + إعدادات مرنة لأي دولة (`DZ / MA / TN / FR / AE / US`) والمنطقة الزمنية واسم الضريبة.

### 2. متجر البرامج وتفعيل التجربة التلقائي (`App Marketplace & Automated Provisioning`)
- كتالوج تطبيقات: **BizFlow** (المنتج التجاري الأول)، **School SaaS**، **POS SaaS**، **Booking SaaS**، و **AI Builder (No-Code)**.
- **تفعيل فوري بضغطة زر (`POST /api/marketplace/provision`)** لتجربة معزولة 14 يوماً داخل المؤسسة أو إنشاء مساحة معزولة مخصصة للتطبيق.
- **فرض تراخيص التطبيقات على الخادم (`assertAppProvisioned` -> `403`)** عند تعطيل تطبيق غير مفعّل.
- **محرك التخصيص بدون كود (`AI Builder — Track 1 No-Code`)**: تشغيل/إيقاف الوحدات وإضافة حقول مخصصة (`Custom Fields`) لكل تطبيق ومؤسسة مع حوكمة Sandbox صارمة للمسار 2.

### 3. النواة التجارية BizFlow ومنظومة التجارة والمحلات الشاملة (`Phase 3 Commercial Core & Universal Shops`)
- **دعم جميع أنواع التجارة والمحلات تلقائياً**: المطاعم والمقاهي (طاولات، تيك أواي، توصيل، ملاحظات مطبخ)، محلات الملابس والأزياء (مقاس ولون)، محلات الحلويات والمخابز (كسر كغ وعلب وصلاحية)، الخردوات والبقالة، مواد البناء، الإلكترونيات، العطور والتجميل، الجملة والتوزيع، و**أي نشاط تجاري مخصص (`custom_shop`)** مع تحضير كتالوج نموذجي تلقائي عند التسجيل أو التبديل.
- **نقطة بيع متعددة الأصناف (Multi-Item POS Cart)** تدعم النقدي، **CIB**، **الذهبية (Edahabia)**، البطاقة، و**البيع الآجل (Crédit)** مع مزامفة تلقائية لرصيد العميل في CRM وزر تسديد فوري، وطباعة **حرارية 80mm** وفاتورة تجارية رسمية **A4 (NIF/RC)**.
- **دورة BizFlow التجارية الكاملة**: عروض الأسعار (`Devis`) مع **تحويل بضغطة زر إلى فاتورة رسمية** وخصم المخزون، فواتير مشتريات الموردين مع **تزويد تلقائي للمخزون**، وتحليلات التجارة والأكثر مبيعاً.
- **طبقة البيانات PostgreSQL 16 + Drizzle ORM + RLS الموسّعة**: **14 جدولاً** و **11 سياسة `Row Level Security`** (`bizflow_quotes` و `bizflow_purchases` معزولتان على مستوى الصف) مع ترحيل إضافي غير متلف للبيانات، وبقاء خادم `EL NAJAH SCHOOL` القديم مستقلاً تماماً.
- **جاهزية خادم Acer (`8GB RAM / 128GB SSD`)**: `Dockerfile` خفيف (~95MB)، `docker-compose.yml` بحدود ذاكرة آمنة، `Caddyfile` (`*.elgoleacloud.dz` + Tailscale)، `scripts/backup-offsite.sh`، و `scripts/acer-health-monitor.sh`.

## 👥 حسابات الاختبار التجريبية (كلمة المرور للجميع: `vip2026`)

| البريد الإلكتروني | المؤسسة / الدور | الميزة التجريبية |
|---|---|---|
| `consultant@bizflow.dz` | الميزان (`accountant`) + الأصيل (`viewer`) | تجربة تعدد الشركات و RBAC متباين بين شركتين |
| `founder@nokhba.vip` | EL GOLEA CLOUD HQ (`founder`) | لوحة الإدارة المركزية والمنصة |
| `school@nokhba.vip` | مدرسة النور الخاصة (`owner`) | School SaaS وكشوف النقاط A4 |
| `retail@nokhba.vip` | مجموعة الأصيل التجارية (`owner`) | التجارة والمحلات الشاملة (مطاعم/ملابس/حلويات/خردوات) + POS + عروض + مشتريات |
| `cpa@nokhba.vip` | مكتب الميزان للمحاسبة (`owner`) | BizFlow المحاسبة والميزانية والاهتلاكات |
| `clinic@nokhba.vip` | عيادة الشفاء (`owner` — `trial` 14 يوم) | Booking SaaS ودورة الاشتراك |

## 🚀 التشغيل والاختبار الوظيفي (79 اختباراً مؤتمتاً)

```bash
npm install
npm run dev                          # تشغيل المنصة على http://0.0.0.0:3000
node scripts/verify-phase1.mjs       # المرحلة 1: 32 اختباراً
node scripts/verify-elgolea-cloud.mjs # المرحلة 2: 18 اختباراً
node scripts/verify-bizflow-commerce.mjs # المرحلة 3: 29 اختباراً (مطاعم، ملابس، حلويات، خردوات، عروض، مشتريات، عزل)
```
