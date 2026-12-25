# EL GOLEA DEV — Legacy Portfolio Engineering Audit & Phase 6 Integration Blueprint

> **Date**: 2026-12-25
> **Audited Repositories**: `LibrairiePro`, `PhonePro`, `ClinicPro`, `QuincailleriePro`, `wassalni`, `layali-tv-source` (+ earlier security audit of legacy `wassalni` v1).
> **Remaining to Audit**: `fashion-store`, `ElectroMeublePro`, `elnajah-school-platform` (kept private pending Drive/direct export or safe review).

---

## 1. Security & Hygiene Audit Summary

| Repository | Stack | Secrets / Sensitive Files Found | Cleanup Status |
|---|---|---|---|
| `LibrairiePro` | Spring Boot 3.4 + PostgreSQL 18 + Flyway + WebView2 Desktop + HTML5/JS | ✅ **Clean** (`.env.example` only, `secrets_or_junk: []`) | Ready to archive safely as reference |
| `PhonePro` | Spring Boot + SQLite/PostgreSQL + Android Companion + Desktop | ✅ **Clean** (`secrets_or_junk: []`, `AesGcmEncryptionService`) | Ready to archive safely as reference |
| `ClinicPro` | Spring Boot + SQLite + Electron Desktop | ✅ **Clean** (`CLINICPRO_JWT_SECRET` runtime env, `secrets_or_junk: []`) | Ready to archive safely as reference |
| `QuincailleriePro` | Electron + React + TypeScript + SQLite | ✅ **Clean** (`secrets_or_junk: []`, Almarai Arabic fonts, clean migrations `V001..V007`) | Ready to archive safely as reference |
| `wassalni` | Flutter (Admin + Rider/Driver App Release) | ✅ **Clean in new push** (`secrets_or_junk: []` — `.dart_tool/` & secrets removed!) | Ready to archive safely as reference |
| `layali-tv-source` | Java 17 Android / Android TV | ✅ **Clean** (`SECURITY.md`, `.gitignore`, Supabase RLS) | Optional: remove `.kotlin/errors/*.log` locally |

---

## 2. Hidden Gems Extracted Per Application

### A. `LibrairiePro` (المكتبات ومراكز الخدمات المتعددة — Spring Boot + PG18 + Flyway)
1. **Algerian SCF Centralized Accounting Posting Engine (`CentralizedPostingEngine.java`)**: Automatic double-entry SCF journal posting on every sale, purchase, return, expense, and cash transaction.
2. **Algerian Zakat Calculator (`ZakatService.java`, `V20__zakat.sql`)**: Computes Nisab & Zakat on trade goods/cash/inventory and archives yearly `ZakatRecord`s.
3. **Tamper-Proof Returns & Customer Payments (`ReturnsService.java`, `V12__returns_and_customer_payments.sql`)**: Protected sale returns, supplier purchase returns, and standalone customer debt repayments.
4. **Cash Sessions & Daily Register Closing (`CashSession.java`, `CashService.java`)**: Open/close cashier shifts with expected vs counted cash reconciliation.
5. **Custom Invoice Templates & Multi-Barcode Products (`InvoiceTemplateService.java`, `ProductBarcodeRepository.java`)**: Multiple barcodes per SKU + customizable A4/80mm invoice layouts.
6. **POS Services Beyond Books (`PosServiceController.java`)**: Multi-service counter (photocopying, printing, paperwork services) alongside retail items — huge for Algerian bookstores!
7. **Google Drive Automated Backups (`GoogleDriveBackupService.java`)**: Offsite scheduled backup sync directly to Google Drive.
8. **RSA-Signed Device Licensing (`LicenseSigningVerifier.java`, `HandshakeService.java`)**: Cryptographic offline/online licensing with device binding.

### B. `PhonePro` (محلات بيع الهواتف وتصليحها — Spring Boot + SQLite + Android)
1. **Algerian Flexy / Airtime Telecom Register (`FlexyService.java`, `FlexyOperator`, `FlexyTransaction`)**: Dedicated prepaid airtime balance ledger for Algerian operators (Mobilis, Djezzy, Ooredoo, Idoom) with stock top-ups, instant customer sales, and commission tracking — **must-have in Algeria!**
2. **Used Phones Buy/Sell Trade-In Flow (`UsedPhoneService.java`, `UsedPhonePurchase`, `StockPhone`)**: Full trade-in / used phone acquisition, grading, resale, and stock flow.
3. **IMEI Blacklist & Spare-Part Compatibility Matrix (`ImeiBlacklist`, `PartCompatibility`, `DeviceBrand`, `DeviceModel`)**: Prevent blacklisted IMEI sales + link spare parts to compatible phone models.
4. **Repair Ticket Photos & Full Status Audit Trail (`RepairTicketPhoto`, `RepairTicketStatusHistory`, `RepairPayment`)**: Before/after device condition photos, partial repair payments, and status transition log.
5. **Arabic Tafqeet — Amount in Arabic Words (`ArabicAmountWords.java`)**: Pure Arabic DZD numerals-to-words converter (`0 .. 999,999,999`) for official Algerian commercial invoices and receipts.
6. **AES-GCM Field-Level Encryption (`AesGcmEncryptionService.java`)**: Encrypted sensitive settings and customer identifiers at rest.

### C. `ClinicPro` (إدارة العيادات والطب — Spring Boot + SQLite + Electron)
1. **Public Online Patient Self-Booking Portal (`PublicBookingService.java`, `BookingLinkController`)**: Secure public booking link with strict Algerian mobile normalization (`0[567]XXXXXXXX` / `+213`), 14-day booking window, patient deduplication by last 9 phone digits, and anti-abuse honeypot/rate-limiting.
2. **Dental Specialty Suite (`DentalController`, `DentalPlanService`, `DentalLabService`, `ToothCondition`)**: Interactive odontogram/tooth condition chart, multi-session treatment plans, dental photos, and dental prosthesis lab orders.
3. **Dynamic Specialty Consultation Sheets (`SpecialtySheet`, `ConsultationSheetController`)**: Configurable medical questionnaires per specialty (dental, general medicine, pediatrics, ophthalmology, cardiology).
4. **WhatsApp & SMS Automated Appointment Reminders (`WhatsAppSender`, `SmsSender`, `ReminderService`, `TriggerService`)**: Appointment confirmation & reminder triggers via WhatsApp/SMS.
5. **Granular Medical Record Access Grants & Audit (`MedicalAccessService`, `MedicalAccessGrant`, `AccessLog`)**: Explicit doctor/patient consent grants and immutable access log for medical confidentiality.
6. **Drug Catalog & Printable Prescriptions (`DrugCatalog`, `Prescription`, `PrescriptionItem`)**: Structured Algerian prescription builder.

### D. `QuincailleriePro` (الخردوات والتجزئة — Electron + React + TypeScript + SQLite)
1. **Parked Sales / Hold & Recall POS Engine (`parked-sales-service.ts`)**: Suspend an active customer cart (`parked_sales`) with **ZERO stock deductions** until final checkout — critical for busy hardware stores and supermarkets.
2. **Retail Master Law Compliance (`docs/RETAIL_MASTER_LAW.md`)**: Unified Algerian retail accounting & stock integrity standard.
3. **Cash Drawer Open/Close Session Closing (`CashView.tsx`, `CloseSessionModal.tsx`) & Local LAN Server (`lan-server.ts`)**: Offline multi-terminal LAN operation + Arabic Almarai typography + thermal receipt rendering (`render-receipt.js`).

### E. `wassalni` (وصلني 58 ولاية — Flutter Admin + Rider/Driver App)
1. **58-Wilaya Local & Intercity Ride/Delivery Engine (`intercity_screen.dart`, `gazetteer.dart`, `route_math.dart`)**: Pricing per km + minimum fare + pickup fee across Algerian wilayas & intercity routes.
2. **Live WebSocket Tracking, Ride Chat & Driver Wallet (`live_ws.dart`, `ride_chat_screen.dart`, `driver_wallet_screen.dart`, `topups_screen.dart`)**: Real-time driver GPS dispatch, in-app chat, driver prepaid wallet & top-ups.
3. **Scheduled Bookings, Promo Codes, Subscriptions & Points (`bookings_screen.dart`, `promos_screen.dart`, `subscription_offers_screen.dart`, `points_screen.dart`, `admin_champion_screen.dart`)**: Scheduled rides/deliveries, promo codes, driver subscription packages, loyalty points, and driver gamification.
4. **Local Services Directory, Partners, Radio & Prayer Times (`directory_screen.dart`, `partners_screen.dart`, `prayer_times.dart`)**: Community & commercial partner ecosystem tailored for Algeria.

---

## 3. Unified Phase 6 Integration Plan inside EL GOLEA CLOUD / BizFlow VIP

1. **Wave 6A — Universal Algerian Commercial Power-Ups (`BizFlow & POS`)**:
   - **Arabic Tafqeet (`المبلغ بالحروف العربية`)** on ALL A4 & 80mm invoices/receipts (from `PhonePro`).
   - **Parked Sales / Hold & Recall (`تعليق واسترجاع الفواتير`)** in POS with zero stock mutation until checkout (from `QuincailleriePro`).
   - **Cash Register Sessions (`فتح وإغلاق صندوق الكاشير`)** with expected vs actual reconciliation (from `LibrairiePro` & `QuincailleriePro`).
   - **Tamper-Proof Returns (`مرتجعات المبيعات والمشتريات`)** with automatic stock & accounting reversal (from `LibrairiePro`).
   - **Algerian Flexy / Airtime Telecom Ledger (`سجل الفليكسي — موبيليس، جيزي، أوريدو`)** integrated into Phone & Retail POS (from `PhonePro`).
   - **Used Phones Trade-In & IMEI Blacklist + Spare Part Compatibility** in Mobile Phones Vertical (from `PhonePro`).
2. **Wave 6B — Advanced Bookstore, Supermarket & SCF/Zakat Suite**:
   - **Bookstore Counter Services (`خدمات المكتبة: نسخ، طباعة، تصوير`) + Multi-Barcode SKUs** (from `LibrairiePro`).
   - **Supermarket Pro**: Fast Barcode POS, Weight Units (`kg/g/pack`), DLC Expiry Radar, Loyalty Points & Promos (from `LibrairiePro` & `QuincailleriePro`).
   - **Algerian Zakat Calculator (`حاسبة الزكاة التجارية والسيولة`)** inside `AccountingSuiteView` (from `LibrairiePro`).
   - **1-Click Google Drive Backup Export / Integration** alongside local SHA-256 snapshots (from `LibrairiePro`).
3. **Wave 6C — Clinic SaaS Pro Upgrades (`Booking / Clinics`)**:
   - **Public Patient Self-Booking Link (`حجز المواعيد أونلاين`)** with Algerian phone validation (from `ClinicPro`).
   - **Dental Odontogram & Lab Orders (`عيادات الأسنان ومخبر الأسنان`)** (from `ClinicPro`).
   - **Drug Prescription Builder & WhatsApp/SMS Appointment Reminders** (from `ClinicPro`).
4. **Wave 6D — Delivery & Dispatch Engine (`وحدة التوصيل — وصلني 58`)**:
   - **Local Delivery Dispatch & Driver Tracking (`توصيل الطلبات والمناديب`)** for Restaurants, Bakeries, Supermarkets, Bookstores & Pharmacies inside EL GOLEA CLOUD (from `wassalni`).
5. **Wave 6E — School SaaS Safe Import (`استيراد بيانات المدارس Excel/CSV`)**:
   - Safe dry-run Excel/CSV student & grade importer keeping legacy `EL NAJAH SCHOOL` 100% isolated.
