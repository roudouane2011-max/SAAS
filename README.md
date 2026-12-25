# BizFlow VIP — منصة إدارة الأعمال متعددة الشركات (Multi-Tenant Business Management Platform)

منظومة SaaS متكاملة متعددة الشركات والقطاعات بهوية **VIP فاخرة** تجمع بين جميع قطاعات الأعمال (المدارس الخاصة، المحلات التجارية و POS، المحاسبة والضرائب، العيادات، والشركات) ونواة **BizFlow SaaS Foundation (Phase 1)**، بدعم **3 لغات** (`العربية RTL` / `Français LTR` / `English LTR`) و **3 عملات** (`DZD` / `EUR` / `USD`)، ومبنية بتقنيات **React + TypeScript + Tailwind CSS + Node.js / Express + PostgreSQL 16 RLS + JWT + Chargily Pay (CIB / الذهبية) & Stripe**.

## ✨ المزايا المنجزة — Phase 1: BizFlow SaaS Foundation

1. **عزل صارم متعدد المستأجرين (`Strict Multi-Tenant Isolation — 403 Forbidden`)**:
   - كل طلب API يتحقق من رمز `Bearer JWT` وترويسة `X-Organization-Id` على الخادم؛ أي محاولة لانتحال معرّف مؤسسة أخرى أو تعديل سجل يخص مؤسسة أخرى تُرفض فوراً برمز `403 Forbidden`.
   - مخطط PostgreSQL 16 كامل مع سياسات `Row Level Security (RLS)` في `database/schema.sql` وقرار معماري موثّق في `docs/ADR-001-architecture-and-multitenancy.md`.
2. **تعدد الشركات للمستخدم الواحد + إنشاء شركات جديدة (`Multi-Org Membership`)**:
   - حساب استشاري متعدد العضويات: `consultant@bizflow.dz` (`vip2026`) يملك صلاحية `accountant` في *مكتب الميزان للمحاسبة* وصلاحية `viewer` في *مجموعة الأصيل للمحلات* للتبديل الفوري بين الشركات مع تفعيل صلاحيات كل شركة.
   - إنشاء مؤسسة جديدة معزولة عبر `POST /api/organizations/create` أو `POST /api/auth/register`.
3. **نظام صلاحيات دقيق `RBAC` (7 أدوار × 13 صلاحية)**:
   - أدوار: `founder`, `owner`, `admin`, `accountant`, `sales`, `stock_mgr`, `viewer` مع مصفوفة صلاحيات واضحة وإدارة الفريق والدعوات (`GET/POST/PATCH/DELETE /api/org/members`).
4. **إدارة الفروع وسجل التدقيق غير القابل للتلاعب (`Branches & Audit Log`)**:
   - إدارة غير محدودة للفروع والوكالات (`GET/POST/PATCH/DELETE /api/org/branches`) لكل مؤسسة.
   - سجل تدقيق تلقائي لكل عمليات التعديل والدخول والدعوات (`GET /api/org/audit-logs`) معزول تماماً حسب `organization_id`.
5. **الملف القانوني الجزائري ومراقب الاشتراك (`Legal IDs NIF/RC/NIS/AI & Subscription Lifecycle`)**:
   - حفظ وتعديل `NIF`, `RC`, `NIS`, `AI`, `TVA Rate` لكل مؤسسة مع حدود الباقة (`maxBranches`, `maxUsers`) وحالات الاشتراك (`trial`, `active`, `grace`, `expired`, `suspended` — الوضع المقروء فقط `402` عند التعليق).
6. **البرامج التخصصية VIP المحفوظة بالكامل**:
   - **المدارس الخاصة VIP**: كشوف النقاط الرسمية A4 وشهادات التفوق A4.
   - **المحلات التجارية و POS VIP**: فواتير حرارية 80mm وفواتير ضريبية رسمية A4.
   - **المحاسبين VIP**: الميزانية التقديرية (`Budget vs Actual`) وجدول اهتلاك الأصول الثابتة (`Linéaire / Dégressif`) مع الترحيل لدفتر اليومية.
   - **العيادات والكونسيرج VIP** و **القطاعات الإضافية ("وغيرها")**.
   - **الدفع السحابي**: Chargily Pay v2 (CIB / الذهبية) و Stripe Checkout مع Webhooks موقّعة بـ HMAC-SHA256.

## 👥 حسابات الاختبار التجريبية (كلمة المرور للجميع: `vip2026`)

| البريد الإلكتروني | المؤسسة / الدور | الميزة التجريبية |
|---|---|---|
| `consultant@bizflow.dz` | الميزان (`accountant`) + الأصيل (`viewer`) | تجربة تعدد الشركات و RBAC متباين بين شركتين |
| `founder@nokhba.vip` | BizFlow HQ (`founder`) | إشراف عام وإنشاء مؤسسات |
| `school@nokhba.vip` | مدرسة النور الخاصة (`owner`) | المدارس وكشوف النقاط A4 |
| `retail@nokhba.vip` | مجموعة الأصيل التجارية (`owner`) | نقاط البيع POS وفواتير 80mm/A4 |
| `cpa@nokhba.vip` | مكتب الميزان للمحاسبة (`owner`) | المحاسبة والميزانية والاهتلاكات |
| `clinic@nokhba.vip` | عيادة الشفاء (`owner` — `trial` 14 يوم) | العيادات وتجربة دورة الاشتراك |

## 🚀 التشغيل المحلي والإنتاج

```bash
npm install
npm run dev
```

تعمل المنصة على `http://0.0.0.0:3000`. للتشغيل الإنتاجي الكامل مع PostgreSQL 16 و Caddy، راجع `docker-compose.yml` و `.env.example`.
