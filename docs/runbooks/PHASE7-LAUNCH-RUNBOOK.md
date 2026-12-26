# Phase 7 — دليل الإطلاق الميداني على خادم Acer (Launch Runbook)

> الهدف: نشر EL GOLEA CLOUD على خادم **Acer (8GB RAM / 128GB SSD)** بـ Docker + Caddy + PostgreSQL 16،
> مع إبقاء خادم **EL NAJAH SCHOOL** القديم معزولاً تماماً وعدم تشغيل Ollama محلياً أبداً.

## 1) التحضير (على جهازك)
```bash
git clone https://github.com/roudouane2011-max/SAAS.git
cd SAAS
cp .env.example .env
```
عدّل `.env` بقيم حقيقية قوية (لا تلتزم أبداً — `.env` غير مرفوع على Git):
- `POSTGRES_PASSWORD` — كلمة قوية فريدة (ليست `change-me-...`)
- `SESSION_SECRET` — سلسلة عشوائية طويلة ≥ 32 حرفاً
- `CHARGILY_SECRET_KEY` + `CHARGILY_WEBHOOK_SECRET` — من لوحة Chargily Pay (CIB/الذهبية)
- `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` — للإطلاق الدولي (اختياري للمرحلة الجزائرية)
- `APP_DOMAIN=portal.elgoleacloud.dz` · `BASE_DOMAIN=elgoleacloud.dz` · `ACME_EMAIL=...`
- تأكد: `OLLAMA_ENABLED=false`

## 2) النشر على Acer
```bash
docker compose up -d --build
docker compose ps            # db=(healthy) → app → caddy
curl -s http://127.0.0.1:3000/api/health
./scripts/acer-health-monitor.sh
```
- PostgreSQL يبادر تلقائياً بـ `database/schema.sql` (سكيما v11: 41 جدولاً / 38 سياسة RLS).
- Caddy يصدر شهادات TLS تلقائياً للنطاق وعناوين المستأجرين `*.elgoleacloud.dz`.
- افتح `https://portal.elgoleacloud.dz` ثم تبويب **«مركز الإطلاق الميداني Phase 7»** وتحقق أن الحكم `GO` أو `GO_WITH_WARNINGS` قبل دعوة المؤسسات.

## 3) سجلّ ويب هوك الدفع في اللوحات
- Chargily: `https://portal.elgoleacloud.dz/api/billing/webhooks/chargily`
- Stripe: `https://portal.elgoleacloud.dz/api/billing/webhooks/stripe`
ثم شغّل **«فحص ما قبل الإطلاق»** من مركز الإطلاق (يتحقق من توقيع HMAC ورفض التزوير).

## 4) برنامج المؤسسات التجريبية الـ15
من مركز الإطلاق (صلاحية HQ فقط): أضف مؤسسة (اسم، مسؤول، بريد، هاتف جزائري 05/06/07، قطاع، ولاية) →
**دعوة → تهيئة → تجريبية نشيطة → عميلة دائمة**. الحد الأقصى 15 مقعداً نشطاً؛ التكرار يُرفض بـ 409.

## 5) النسخ الاحتياطي (Cron يومي)
```bash
mkdir -p /var/backups/elgoleacloud
echo "30 3 * * * BACKUP_RETENTION_DAYS=14 /path/to/SAAS/scripts/backup-offsite.sh /var/backups/elgoleacloud >> /var/log/elgolea-backup.log 2>&1" | crontab -
# ودائماً: نسخة خارجية (قرص USB / مضيف بعيد) — لا تعتمد على قرص واحد أبداً
```
السكربت ينشئ `pg_dump -Fc` + أرشيف بيانات التطبيق + مانيفست `SHA256SUMS.txt` ويحذف القديم بعد 14 يوماً.

## 5ب) النسخ الاحتياطي الخارجي عبر Google Drive (مفعّل الآن — Wave 7B)
حوكمة «لا تعتمد على قرص واحد» مطبّقة فعلياً عبر موصّل Google Drive:
- المجلد: **«EL GOLEA CLOUD — Offsite Backups»** (`drive.google.com/drive/folders/1IiBGppSDL3GwWIFk9K3IZz-T302pIaI4`)
- أول لقطة HQ موثّقة ومرفوعة: `elgolea-backup-tnt-founder-2026-12-25.json` ‏(72,606 بايت، Schema v11، نطاق `platform_full_hq`، مُعقّمة: لا مستخدمين/لا كلمات مرور) مع بصمتَي SHA-256 في وصف الملف.
- دورياً: أنشئ لقطة من تبويب مركز الإطلاق/العمليات (`POST /api/platform/backup-snapshot` كـ Founder) وارفع الناتج إلى نفس المجلد؛ تحقق من البصمة (`sha256sum`) قبل/بعد الرفع.
- على خادم Acer لاحقاً: سكربت `backup-offsite.sh` اليومي + مزامنة مجلد النسخ إلى نفس مجلد Drive هذا.

## 6) التراجع الآمن (Rollback)
```bash
docker compose down        # البيانات محفوظة في volumes (pg_data / app_data)
docker compose up -d       # إعادة التشغيل دون فقدان
# استرجاع قاعدة البيانات من نسخة:
docker exec -i elgolea-postgres pg_restore -U elgolea -d elgolea_cloud --clean < /var/backups/elgoleacloud/<stamp>/postgres.dump
```

## 7) قواعد لا تُكسر
1. `OLLAMA_ENABLED=false` دائماً على 8GB RAM (الاستدلال سحابي).
2. خادم EL NAJAH SCHOOL لا يُمسّ ولا يُدمج.
3. الأسرار في `.env` فقط — لا تُعرض في الواجهة ولا تُرفع على Git.
4. أي تحذير `blocked` في مركز الإطلاق = أوقف الإطلاق وأصلحه أولاً.
