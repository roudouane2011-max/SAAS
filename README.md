# نُخبة الشاملة VIP — منظومة SaaS المتكاملة متعددة المستأجرين (NOKHBA ALL-IN-ONE VIP SaaS)

منظومة SaaS سحابية متكاملة متعددة القطاعات بواجهة **VIP فاخرة** تدعم **العربية (RTL)** و **الإنجليزية (LTR)**، مبنية بتقنيات **React + TypeScript + Tailwind CSS + Node.js / Express + PostgreSQL/Supabase Schema + JWT Multi-Tenant Auth + Chargily Pay (CIB / الذهبية) & Stripe**.

## ✨ المزايا الجديدة المفعّلة

### 1. البنية السحابية — تعدد المستأجرين والدفع الإلكتروني الحقيقي
- **نظام مصادقة حقيقي وتعدد مستأجرين معزول (`Multi-Tenant Auth & Isolation`)**:
  - تشفير كلمات المرور عبر `scryptSync` وتوقيع رموز الدخول `Bearer JWT (HMAC-SHA256)` عبر `server/auth.mjs`.
  - إنشاء مؤسسة جديدة معزولة تماماً عبر `POST /api/auth/register` وتسجيل الدخول عبر `POST /api/auth/login` والتبديل عبر `POST /api/auth/switch-tenant`.
  - 5 مؤسسات تجريبية جاهزة للدخول الفوري (كلمة المرور للجميع: `vip2026`):
    - `founder@nokhba.vip` (المؤسس العام VIP — يشرف على جميع المؤسسات)
    - `school@nokhba.vip` (مدرسة النور الخاصة — معزولة)
    - `retail@nokhba.vip` (مجموعة الأصيل للمحلات — معزولة)
    - `cpa@nokhba.vip` (مكتب الميزان للمحاسبة والجباية — معزول)
    - `clinic@nokhba.vip` (عيادة الشفاء الطبية — معزولة)
- **جاهزية كاملة لقاعدة بيانات PostgreSQL / Supabase**:
  - ملف المخطط العلائقي الكامل مع سياسات أمان الصفوف `Row Level Security (RLS)` جاهز للصق المباشر في **Supabase SQL Editor** في `database/schema.sql` (ومتاح للنسخ مباشرة من داخل تبويب **المؤسسات والدفع السحابي**).
- **ربط جاهز لـ Chargily Pay v2 (الجزائر — CIB & الذهبية) و Stripe Global**:
  - `POST /api/billing/checkout` ينشئ جلسات دفع حقيقية عبر Chargily Pay v2 (`https://pay.chargily.net/api/v2/checkouts`) أو Stripe Checkout (`https://api.stripe.com/v1/checkout/sessions`) بمجرد إضافة المفاتيح في `.env` (انظر `.env.example`)، ويعمل تلقائياً في وضع Sandbox عند غياب المفاتيح.
  - نقاط Webhooks جاهزة ومؤمّنة بتوقيع HMAC-SHA256:
    - `POST /api/billing/webhooks/chargily`
    - `POST /api/billing/webhooks/stripe`

### 2. البرامج التشغيلية العميقة والطباعة الرسمية A4 و 80mm
1. **المدارس الخاصة VIP (`Private Schools Suite`)**:
   - رصد وتعديل نقاط 6 مواد أساسية (/20) مع المعاملات وحساب المعدل الفصلي والتقدير تلقائياً.
   - **طباعة كشف النقاط الرسمي A4** (`Report Card`) و **طباعة شهادة التفوق والامتياز VIP A4** (`Honor Certificate`) جاهزة للطباعة وحفظ PDF.
2. **المحلات التجارية و POS VIP (`Retail Stores & POS Suite`)**:
   - نقطة بيع تدعم **الخصم %** و **الرسم على القيمة المضافة TVA %** وحفظ **الرقم الجبائي NIF** و **السجل التجاري RC**.
   - **طباعة فاتورة حرارية حقيقية 80mm** (`Thermal POS Receipt`) و **فاتورة تجارية رسمية A4** (`Official Tax Invoice`) جاهزة للطباعة وحفظ PDF.
3. **المحاسبين والمالية VIP (`Accountants, Budgets & Depreciation Suite`)**:
   - **الميزانية التقديرية (`Budget vs Actual`)** مع حساب الانحرافات ونسب الاستهلاك وإضافة/حذف البنود وطباعة تقرير الميزانية A4.
   - **جدول اهتلاك الأصول الثابتة (`Fixed Assets Depreciation`)** بالطريقتين **الخطي الثابت (Linéaire)** و **المتناقص (Dégressif)** مع زر **"ترحيل قسط الاهتلاك مباشرة إلى دفتر اليومية"** وطباعة جدول الاهتلاكات الرسمي A4.

## 🚀 التشغيل المحلي والإنتاج

```bash
npm install
npm run dev
```

تعمل المنصة على `http://0.0.0.0:3000`. للإنتاج، انسخ `.env.example` إلى `.env` وضع مفاتيح `DATABASE_URL` / `SUPABASE_URL` و `CHARGILY_SECRET_KEY` و `STRIPE_SECRET_KEY`.
