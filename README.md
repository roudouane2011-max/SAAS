<p align="center">
  <img src="public/icons/icon-512.png" alt="EL GOLEA CLOUD" width="120" />
</p>

<h1 align="center">EL GOLEA CLOUD</h1>

<p align="center">
  <strong>Multi-Application SaaS Platform · BizFlow VIP</strong><br/>
  منصة سحابية متعددة التطبيقات والمستأجرين — الجزائر أولًا، جاهزية عالمية
</p>

<p align="center">
  <a href="https://github.com/roudouane2011-max/SAAS/actions/workflows/verify.yml"><img src="https://github.com/roudouane2011-max/SAAS/actions/workflows/verify.yml/badge.svg" alt="CI — Verify" /></a>
  <img src="https://img.shields.io/badge/release-v1.1.0-2ea44f?style=flat-square" alt="Release v1.1.0" />
  <img src="https://img.shields.io/badge/Node.js-%E2%89%A520-5FA04E?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 20" />
  <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18.3" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/verification-51%20suites-8250df?style=flat-square" alt="51 verification suites" />
  <img src="https://img.shields.io/badge/license-private-lightgrey?style=flat-square" alt="Private repository" />
</p>

<p align="center">
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-demo-accounts">Demo Accounts</a> ·
  <a href="#docs/README.md">Documentation</a> ·
  <a href="ROADMAP.md">Roadmap</a>
</p>

---

## 📖 Overview

**EL GOLEA CLOUD** is a multi-tenant SaaS platform built around a central control plane and an application marketplace. Organizations (tenants) subscribe to apps, trial them in isolation, and run daily operations — point of sale, schools, clinics, accounting, delivery, auto parts, video game lounges, and more — from one trilingual (Arabic RTL / French / English), multi-currency (DZD / EUR / USD) workspace with a premium VIP identity.

> قاعدة البيانات المرآة PostgreSQL 16 تضم 41 جدولاً و38 سياسة RLS، بينما يبقى مخزن JSON هو قاعدة التشغيل الافتراضية.

The platform ships as a **web app (PWA)**, an optional **Windows desktop shell (Tauri)**, and a self-contained **local-server ZIP** for field deployment on a shop PC or a small on-premise server.

---

## ✨ Features

### 🏛️ Platform Core

- Strict **multi-tenant isolation** enforced server-side on every route (`403` on cross-tenant access), multi-organization membership, and multi-branch support
- **RBAC** — 7 roles × 13 permissions, an append-only **audit log**, and a full subscription lifecycle (`trial → active → suspended (402 read-only)`)
- **Entitlement engine** — paid/trial derivation, permanent trial registry (account + phone + device), and HQ grant/enforce controls
- **Dual interface** — animated public storefront on the apex domain (cinematic program showcase, real screenshots, trials) and the private control plane on `cloud.*`, from one deployment (Waves 14A/14D)
- Country-ready legal identity (`NIF / RC / NIS / AI / TVA`), timezone and tax configuration for `DZ / MA / TN / FR / AE / US`

### 🛒 App Marketplace & Licensing

- Catalog of installable apps (**BizFlow**, School SaaS, POS SaaS, Booking SaaS, **AI Builder**) with one-click **14-day isolated trials**
- Server-side license enforcement, device linking/transfer, offline license files, and owner licensing console
- Storefront programs, public catalog, plan pricing, promos, and checkout intents (Chargily / Stripe ready)
- **Two annual activation tiers per program (Base / Premium)** — Base is the full daily program on one device (local database/backup, invoices/stock/customers, basic reports, updates + standard support); Premium adds unlimited devices with sync, zakat, instant AI support, WhatsApp customer alerts, remote owner dashboard, advanced staff permissions, data import/export (CSV today), installments, advanced reports, supplier-invoice OCR and priority support. Premium features not built yet (companion phone app download/link, phone barcode inventory, profitability reports, cloud backup one-click restore, automatic debt reminders) are labelled «قيد التطوير» (in development) in the store, never sold as available. The store shows both final annual prices per program; tier is carried through checkout, manual/founder activation, the licence record, entitlement and invoices, and existing licences default to Base. The free trial keeps full feature access on one device; the chosen tier applies at annual activation. (`scripts/verify-activation-tiers-31.mjs`)
- **One licence, no dual activation** — the cloud licence is the basis; for programs with local activation (PhonePro, SMART STORE PRO, QuincailleriePro, ClinicPro, ElectroMeublePro, EL GOLEA Fashion) the local key (`ELG-…`) is issued automatically with the cloud licence (trial, manual issue, purchase, backfill), shown in the customer account, kept across conversion/renewal, and verified by the installed program via `POST /api/storefront/licenses/verify-local-key` against the cloud licence (incl. 7-day grace). Keys are HMAC-derived — never stored in plaintext. Cloud-only modules get no local key. (Wave 25, `scripts/verify-local-key-autoissue-25.mjs`)

### 💼 Commerce Suite (BizFlow)

- **14 vertical presets + custom shops** — phones & repair (IMEI, warranties), bookstores (ISBN), fashion, grocery, hardware, electronics, furniture, pharmacy, auto parts…
- Multi-item **POS cart** (cash, CIB, Edahabia, card, credit, installments), wholesale pricing, **80mm thermal + A4 tax invoice printing**
- Installments & contracts, phone-repair workshop with parts deduction, quotes (`Devis`), supplier purchases, stock movements, and branch transfers
- Commerce Pro: Arabic **tafqeet**, parked sales, cash-register sessions, tamper-proof returns & manager approvals, prepaid telecom (Flexy), used phones/IMEI blacklist, fashion variants & pre-orders, CCP installment verification, supermarket loyalty, and Algerian **Zakat 2.5%** calculator

### 🎓🏥 Sector Suites

- **Schools** — students, classes, tuition fees, GPA/report cards (A4), safe CSV import, AI supplier-invoice scanning
- **Clinics** — appointments, dental charts & lab orders, prescriptions, public booking page
- **Accounting** — journal entries, accountant filings, budgets, fixed assets & depreciation
- **Delivery (Wassalni)** — drivers, fare quotes, order dispatch, promos
- **Bookstore/Market Pro** — batches, seasonal school lists, smart reorders, promotions

### 🤖 AI & Automation

- **AI Builder (No-Code)** — Arabic/French/English blueprint assistant, 14 one-click vertical templates, custom reports over 8 isolated datasets (CSV export + A4 print), and 6-trigger automated workflows
- **Track-2 Sandbox governance** — AI change proposals reviewed in an isolated queue with automated safety checks and a mandatory human approval gate (audited)
- **AI company ops room** — agents & findings, cloud/Notify provider configuration (email / SMS / WhatsApp) with encrypted secrets, support-AI widget and ticket escalation

### 🔄 Offline & Sync

- Installable **PWA** with offline queue, idempotent exactly-once sync (`tenantId + clientOpId`), and offline license files for disconnected shops

### 🚀 Operations

- VIP notifications hub, official **A4 SaaS invoices**, live server diagnostics, field-launch readiness checklist, SHA-256 backups
- Docker-ready (Alpine ~95 MB), Caddy wildcard domains (`*.elgoleacloud.dz`), Acer 8GB server profile

---

## 🌐 Architecture

```mermaid
flowchart TB
    subgraph Client["Client — React 18 + Vite (PWA / Tauri desktop)"]
        UI["Views: shell · organization · commerce · verticals · platform · portal"]
        API["api facade → 17 domain partials"] --> UI
    end

    subgraph Server["Server — Express (Node ≥ 20)"]
        IDX["index.mjs — middleware · composition · boot"]
        RT["24 route modules (register*(app, ctx))"]
        CORE["core/ — db · auth · rbac · entitlement · pg-store · seed"]
        SVC["services/ — billing · pricing · storefront · AI · notify · launch"]
        DOM["domain/ — commerce · clinic · school · delivery · auto…"]
        SEC["security/ — AES-256-GCM secrets · SSRF guard"]
        SYN["sync/ — offline sync · offline license"]
        IDX --> RT --> CORE & SVC & DOM & SEC & SYN
    end

    DATA[("data/ — JSON store (runtime)\naudit-log.jsonl")]
    PG[("PostgreSQL 16 (optional mirror)\n41 tables · 38 RLS policies")]

    Client -->|"HTTP / JSON · Bearer token"| Server
    CORE --> DATA
    CORE -.-> PG
```

| Layer | Highlights |
|---|---|
| **Backend** | Express modular monolith — 24 route modules mounted in original order; grouped `core / services / domain / security / sync`; JSON store with optional PostgreSQL 16 mirror (Drizzle schema, RLS-ready) |
| **Frontend** | React 18 + TypeScript + Tailwind; 38 grouped components; typed domain slices behind barrels (`src/types.ts`, `src/lib/api.ts`) |
| **Security** | Tenant isolation, RBAC, login throttling, CORS allowlist, webhook HMAC (raw-body), SSRF guard, TLS-verified PG, AES-256-GCM provider secrets, token-versioned sessions |
| **Offline** | PWA service worker, license-guarded operation queue, idempotent sync with first-write-wins dedupe |

---

## 🚀 Quick Start

**Prerequisites:** Node.js ≥ 20 · npm

```bash
git clone https://github.com/roudouane2011-max/SAAS.git
cd SAAS
npm install
npm run build          # production frontend into dist/
npm start              # http://0.0.0.0:3000
```

Development mode (hot reload): `npm run dev`

> **No clone?** Download the self-contained local-server package: [`elgolea-cloud-local.zip`](https://github.com/roudouane2011-max/SAAS/raw/arena/11ebedc7-saas/elgolea-cloud-local.zip) (release v1.1.0) — unzip, `npm install`, `npm run build`, `npm start`. The server binds `0.0.0.0:3000` by default, so other devices on the same LAN can open `http://<server-ip>:3000` (allow TCP 3000 in the firewall).

PowerShell (production env on Windows):

```powershell
$env:NODE_ENV = "production"
node server/index.mjs
```

Verify the server is alive: `GET /api/health` → `200`.

---

## 👥 Demo Accounts

Seeded demo tenants (password for all: `vip2026`) - the server re-seeds on first run. **Development only:** in production the server generates random seed passwords (printed once to the server log) and rotates any published demo password at boot (ADR-028/031).

| Email | Organization / Role | Try |
|---|---|---|
| `founder@nokhba.vip` | EL GOLEA CLOUD HQ · *founder* | Central control plane, licensing, launch center |
| `retail@nokhba.vip` | Al-Asil Commercial Group · *owner* | Commerce (14 verticals), POS, AI Builder |
| `school@nokhba.vip` | Al-Noor Private School · *owner* | School SaaS, A4 report cards |
| `cpa@nokhba.vip` | Al-Mizan Accounting · *owner* | Accounting, budgets, depreciation |
| `clinic@nokhba.vip` | Al-Shifa Clinic · *owner (14-day trial)* | Booking SaaS, subscription lifecycle |
| `consultant@bizflow.dz` | Accountant + Viewer in two orgs | Multi-org switching & RBAC contrast |

---

## ⚙️ Configuration

Defaults work out of the box (`PORT=3000`, `HOST=0.0.0.0`). For production copy [`.env.example`](.env.example) → `.env` and set secrets:

| Variable | Purpose |
|---|---|
| `PORT` / `HOST` | Bind address (default `3000` / `0.0.0.0`) |
| `DATA_DIR` | Runtime data directory (default repo-root `data/`) |
| `APP_BASE_URL` | Public base URL behind proxies (wins over forwarded headers) |
| `TRUST_PROXY_HOPS` | `> 0` trusts `X-Forwarded-*` (set behind Caddy/nginx only) |
| `SESSION_SECRET` | Session token signing secret |
| `SECRETS_ENCRYPTION_KEY` | AES-256-GCM key for stored provider secrets |
| `OFFLINE_LICENSE_SECRET` | Signs offline license files |
| `DATABASE_URL` / `PGSSL` | PostgreSQL 16 mirror (optional; JSON store remains the runtime default) |
| `CHARGILY_*` / `STRIPE_*` | Payment providers (secret keys, webhook secrets, mode) |
| `SMTP_URL` / `EMAIL_FROM` | Outbound email (notifications, invoices) |
| `WHATSAPP_*` / `SMS_GATEWAY_*` | WhatsApp/SMS notification gateways |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` | AI provider keys (BYOK per tenant also supported) |

> Production fails closed: missing secrets, keyless payment checkout, and untrusted proxy headers are rejected rather than silently downgraded.

---

## 🛠️ Tech Stack

| Area | Choices |
|---|---|
| Frontend | React 18.3 · TypeScript 5.7 · Vite 6 · Tailwind CSS 3.4 · lucide-react |
| Backend | Node ≥ 20 · Express 4.21 · Drizzle ORM 0.45 · `pg` 8 |
| Desktop / PWA | Tauri 2 · installable PWA with offline sync |
| Data | JSON store (`data/store.json`) · optional PostgreSQL 16 + RLS mirror |
| Ops | Docker · Caddy · GitHub Actions CI |

---

## 🧪 Verification

The project is guarded by **51 automated verification suites** (source assertions + live HTTP flows against a throwaway server), run locally and in CI:

```bash
npm run verify     # full battery — 51/51 suites
npm test           # alias of the above
npm run check      # tsc + build + verify
```

Every wave ships only when the battery is green; see [`ROADMAP.md`](ROADMAP.md) for the wave log (Phases 1–13) and [`docs/adr/`](docs/adr/) for the 48 architecture decision records.

---

## 📂 Project Structure

```
server/
  index.mjs            entrypoint — middleware, composition, boot
  routes/              24 route modules (mounted in original order)
  core/                db · auth · rbac · entitlement · pg-store · seed(+slices)
  services/            billing · pricing · storefront · AI · notify · launch
  domain/              commerce · clinic · school · delivery · auto parts…
  security/ · sync/    secrets/SSRF guard · offline sync & licenses
src/
  components/          shell · identity · organization · commerce · verticals · platform · portal
  types/               25 domain type slices (barrel: types.ts)
  lib/api/             core plumbing + 17 domain partials (facade: lib/api.ts)
  App.tsx              composition root (lazy views)
scripts/               verify-*.mjs suites · run-verifications · package-local
docs/                  adr/ (48 ADRs) · audits/ · runbooks/ · index
data/                  runtime store (created on first boot, git-ignored)
```

---

## 📚 Documentation

- [`docs/README.md`](docs/README.md) — documentation index (ADRs, audits, runbooks)
- [`ROADMAP.md`](ROADMAP.md) — full build history and upcoming waves
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — branch/PR conventions and guardrails
- [`docs/runbooks/`](docs/runbooks/) — operational runbooks

## 🤝 Contributing

Private repository. Work happens in wave branches (`arena/*`) through pull requests; CI (`verify`) must pass and `npm run verify` stay at **51/51** before merge. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

## 🔒 License

Private repository — all rights reserved © EL GOLEA CLOUD.
