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

### 3. طبقة البيانات: PostgreSQL 16 + Drizzle ORM + RLS وتجهيز خادم Acer
- مخطط PostgreSQL 16 كامل (`database/schema.sql` — 12 جدولاً و 9 سياسات `Row Level Security`) متطابق 1-to-1 مع **Drizzle ORM** (`server/schema.pg.mjs` + `server/pg-store.mjs`).
- حزمة تشغيلية جاهزة لخادم Acer (`8GB RAM / 128GB SSD`): `Dockerfile` خفيف (~95MB)، `docker-compose.yml` بحدود ذاكرة آمنة، `Caddyfile` (`*.elgoleacloud.dz` + Tailscale)، `scripts/backup-offsite.sh`، و `scripts/acer-health-monitor.sh` (مع تعطيل Ollama المحلي افتراضياً لحماية 8GB RAM).

## 👥 حسابات الاختبار التجريبية (كلمة المرور للجميع: `vip2026`)

| البريد الإلكتروني | المؤسسة / الدور | الميزة التجريبية |
|---|---|---|
| `consultant@bizflow.dz` | الميزان (`accountant`) + الأصيل (`viewer`) | تجربة تعدد الشركات و RBAC متباين بين شركتين |
| `founder@nokhba.vip` | EL GOLEA CLOUD HQ (`founder`) | لوحة الإدارة المركزية والمنصة |
| `school@nokhba.vip` | مدرسة النور الخاصة (`owner`) | School SaaS وكشوف النقاط A4 |
| `retail@nokhba.vip` | مجموعة الأصيل التجارية (`owner`) | POS SaaS وفواتير 80mm/A4 |
| `cpa@nokhba.vip` | مكتب الميزان للمحاسبة (`owner`) | BizFlow المحاسبة والميزانية والاهتلاكات |
| `clinic@nokhba.vip` | عيادة الشفاء (`owner` — `trial` 14 يوم) | Booking SaaS ودورة الاشتراك |

## 🚀 التشغيل والاختبار الوظيفي

```bash
npm install
npm run dev                # تشغيل المنصة على http://0.0.0.0:3000
node scripts/verify-phase1.mjs   # تشغيل حزمة الاختبارات الوظيفية الشاملة
```
