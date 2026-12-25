# EL GOLEA DEV — Legacy Portfolio Engineering Audit & Phase 6 Integration Blueprint

> **Date**: 2026-12-25
> **Audited Repositories (8/9)**: `LibrairiePro`, `PhonePro`, `ClinicPro`, `QuincailleriePro`, `fashion-store`, `ElectroMeublePro`, `wassalni`, `layali-tv-source` (+ earlier security audit of legacy `wassalni` v1).
> **Remaining Private**: `elnajah-school-platform` (kept private for student data safety — audit via Drive export when ready).

---

## 1. Security & Hygiene Audit Summary

| Repository | Stack | Secrets / Sensitive Files Found | Cleanup Status |
|---|---|---|---|
| `LibrairiePro` | Spring Boot 3.4 + PostgreSQL 18 + Flyway + WebView2 Desktop + HTML5/JS | ✅ **Clean** (`.env.example` only, `secrets_or_junk: []`) | Ready to archive safely as reference |
| `PhonePro` | Spring Boot + SQLite/PostgreSQL + Android Companion + Desktop | ✅ **Clean** (`secrets_or_junk: []`, `AesGcmEncryptionService`) | Ready to archive safely as reference |
| `ClinicPro` | Spring Boot + SQLite + Electron Desktop | ✅ **Clean** (`CLINICPRO_JWT_SECRET` runtime env, `secrets_or_junk: []`) | Ready to archive safely as reference |
| `QuincailleriePro` | Electron + React + TypeScript + SQLite | ✅ **Clean** (`secrets_or_junk: []`, Almarai Arabic fonts, clean migrations `V001..V007`) | Ready to archive safely as reference |
| `fashion-store` | Electron + React + TypeScript + SQLite FTS5 + Flutter Mobile Companion | ✅ **Clean** (only app icons `build/icon.*`, zero secrets) | Ready to archive safely as reference |
| `ElectroMeublePro` | Java 25 + Spring Boot 3.5 + PostgreSQL + JavaFX + Kotlin Compose Android | ✅ **Clean** (`secrets_or_junk: []`, runtime env secrets, Flyway `V1..V17`) | Ready to archive safely as reference |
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

### F. `fashion-store` (EL GOLEA FASHION v2 — Electron + React + TypeScript + SQLite FTS5 + Flutter Mobile)
1. **True Multi-Variant Fashion Matrix (`products` + `product_variants`)**: Model code, gender, color swatch (`color_hex`), size, unique variant SKU & barcode, per-variant stock quantity & reorder level, plus SQLite `FTS5` instant Arabic full-text search.
2. **Pre-Orders & Wholesale Orders Pipeline (`OrdersScreen.tsx`, `orders.service.ts`, `WholesaleScreen.tsx`)**: Dedicated order booking that **reserves variant stock atomically** (preventing overselling), manages order fulfillment statuses, and generates **`BordereauPreviewModal` (بون / وصل تسليم رسمي)**.
3. **Studio White Product Photo Enhancer (`studioWhiteBackdrop.ts`)**: Automatic clean white studio backdrop processing for apparel product photos.
4. **Algeria 58-Wilaya Delivery Directory (`algeriaWilayas.ts`, `wilayas_and_templates.dart`)**: Built-in Algerian wilaya list & delivery templates for fashion orders.
5. **Customer Store Credit & Loyalty Points (`store_credit`, `loyalty_points`, `total_credit`)** + **Offline Mobile POS & LAN WebView Companion (`offline_sales_service.dart`, `lanServer.ts`, `pwaHtml.ts`)**.

### G. `ElectroMeublePro` (الإلكترونيات والأثاث — Java 25 + Spring Boot 3.5 + PostgreSQL + JavaFX + Compose Android)
1. **AI Supplier Purchase Invoice Scanner & Self-Learning Alias Memory (`AiInvoiceService.java`, `InvoiceScan`, `InvoiceScanCorrection`, `SupplierProductAlias`)**: Scans supplier purchase invoices with SHA-256 deduplication, learns supplier-to-local product aliases from user corrections, and auto-creates stock purchases!
2. **Algerian CCP Installment Verification Workflow & Duration-Based Rates (`V17__installment_rates_and_ccp_workflow.sql`)**: Configurable installment rates by duration (`3m / 6m / 12m / 24m`), CCP account info, CCP transfer slip upload (`slip_path`, `transfer_reference`), and **3-state human verification workflow (`PENDING_VERIFICATION → VERIFIED / REJECTED`)** + seller attribution!
3. **Multi-Stage Delivery Dispatch & History (`DeliveryService.java`, `DeliveryItem`, `DeliveryStatusHistory`)**: Scheduled furniture/appliance delivery linked to sales, partial item delivery, and status history timeline.
4. **Serial Number Tracking & Warranty Claims (`ProductSerialNumberService`, `WarrantyService`, `WarrantyClaim`)**: Per-unit serial number tracking for appliances/furniture, printable warranty certificates (`V15__invoice_templates_and_warranty_printing.sql`), and supplier-backed warranty claims.
5. **Idempotent Manager Approvals (`ApprovalService.java`)**: Manager sign-off workflow (`PENDING / APPROVED / REJECTED`) for discounts, returns, voids, and credit limits with `idempotencyKey` deduplication & audit logging.
6. **Customer KYC Document Vault (`CustomerDocumentService`) & Physical Stock Inventory Count (`InventoryCountService`)** + **Product Promotions (`V12__product_promotions.sql`)** + **Multi-Device Sync (`SyncService`)**.

---

## 3. Unified Phase 6 Integration Plan inside EL GOLEA CLOUD / BizFlow VIP

1. **Wave 6A — Universal Algerian Commercial Power-Ups (`BizFlow & POS`)**:
   - **Arabic Tafqeet (`المبلغ بالحروف العربية`)** on ALL A4 & 80mm invoices/receipts (from `PhonePro`).
   - **Parked Sales / Hold & Recall (`تعليق واسترجاع الفواتير`)** in POS with zero stock mutation until checkout (from `QuincailleriePro`).
   - **Cash Register Sessions (`فتح وإغلاق صندوق الكاشير`)** with expected vs actual reconciliation (from `LibrairiePro` & `QuincailleriePro`).
   - **Tamper-Proof Returns & Manager Approval Gate (`مرتجعات المبيعات والمشتريات وموافقة المدير`)** (from `LibrairiePro` & `ElectroMeublePro`).
   - **Algerian Flexy / Airtime Telecom Ledger (`سجل الفليكسي — موبيليس، جيزي، أوريدو`)** integrated into Phone & Retail POS (from `PhonePro`).
   - **Used Phones Trade-In & IMEI Blacklist + Spare Part Compatibility** in Mobile Phones Vertical (from `PhonePro`).
2. **Wave 6B — Advanced Verticals (Fashion, Electro-Furniture, Bookstore, Supermarket & Zakat)**:
   - **Fashion Variant Matrix (Size/Color Hex/SKU/Barcode) + Stock-Reserved Pre-Orders & Delivery Bordereau (`بون تسليم`)** (from `fashion-store`).
   - **Electro-Furniture Pro**: **Installment CCP Transfer Verification (`PENDING_VERIFICATION / VERIFIED` + duration rates)**, **Serial Numbers & Warranty Claims**, & **Scheduled Furniture Delivery** (from `ElectroMeublePro`).
   - **Bookstore Counter Services (نسخ/طباعة/تصوير) + Multi-Barcode SKUs** (from `LibrairiePro`).
   - **Supermarket Pro**: Fast Barcode POS, Weight Units (`kg/g/pack`), DLC Expiry Radar, Loyalty Points & Promotions (from `LibrairiePro` & `ElectroMeublePro`).
   - **Algerian Zakat Calculator (`حاسبة الزكاة التجارية والسيولة`)** inside `AccountingSuiteView` (from `LibrairiePro`).
3. **Wave 6C — Clinic SaaS Pro Upgrades (`Booking / Clinics`)**:
   - **Public Patient Self-Booking Link (`حجز المواعيد أونلاين`)** with Algerian phone validation (from `ClinicPro`).
   - **Dental Odontogram & Lab Orders (`عيادات الأسنان ومخبر الأسنان`)** (from `ClinicPro`).
   - **Drug Prescription Builder & WhatsApp/SMS Appointment Reminders** (from `ClinicPro`).
4. **Wave 6D — Delivery & Dispatch Engine (`وحدة التوصيل — وصلني 58`)**:
   - **Local Delivery Dispatch & Driver Tracking (`توصيل الطلبات والمناديب`)** with 58-wilaya DZD/km pricing (from `wassalni` & `ElectroMeublePro`).
5. **Wave 6E — School SaaS Safe Import & AI Invoice Ingestion**:
   - Safe dry-run Excel/CSV student & grade importer keeping legacy `EL NAJAH SCHOOL` 100% isolated, plus AI Supplier Invoice Ingestion with Supplier Product Alias Learning (from `ElectroMeublePro`).
