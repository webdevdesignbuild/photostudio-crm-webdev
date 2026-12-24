# 🚀 PhotoStudio OS — Multi-Tenant SaaS Platform Guide & Quickstart

PhotoStudio OS is an enterprise-grade, multi-tenant SaaS operating system designed for photography studios, wedding filmmakers, and creative agencies.

The platform is centrally hosted by the **Platform Super Admin**, who can sell configurable yearly or monthly subscriptions to independent photography studios. Each studio operates in complete tenant isolation with its own staff, clients, shoots, invoices, assets, and reminders.

---

## ⚡ 1. Quick Setup (Run Locally)

### Prerequisites
- **Node.js** v18+ & **npm**
- **MySQL 8.0** running locally on port `3306` (or run `docker compose up -d`)

### Step-by-Step Commands (Single Unified Workflow)

```bash
# 1. Clone repository
git clone https://github.com/girishPungaonkar/photostudio-crm.git
cd photostudio-crm

# 2. Install all dependencies across root, server, and client
npm install
copy .env.example .env          # (On macOS/Linux use: cp .env.example .env)

# 3. Setup Database (Prisma Schema & Seeds)
npm run prisma:push             # Synchronizes multi-tenant database schema
npm run seed                    # Seeds SaaS plans, platform settings, demo studios & users
npm run seed:all                # Seeds realistic leads across all 10 workflow statuses

# 4. Run Development (Starts both backend & frontend with live hot-reloading)
npm run dev

# OR 5. Run Unified Production Server (Serves React UI + API together on http://localhost:5000)
npm run build                   # Compiles React production bundle
npm start                       # Starts unified app on http://localhost:5000
```

---

## 🔑 2. Demo User Accounts & Passwords

All demo accounts share the password: **`Password@123`**

| Role | Name | Email | Password | Access & Responsibilities |
|---|---|---|---|---|
| **SaaS Super Admin** | Platform Admin | `admin@photostudiocrm.com` | `Password@123` | **Platform Command Center**: Provision studios, configure plans & pricing, verify UPI/bank payments, manage platform settings, inspect tenant usage and audit logs (`/saas-admin`) |
| **Studio Owner** | Vikramaditya Roy | `owner@auralumina.com` | `Password@123` | **Studio Management**: Full access to studio operations, shoots, gear, financials, reminder automations, and studio subscription renewal (`/settings`) |
| **Studio Manager** | Pooja Sharma | `manager@auralumina.com` | `Password@123` | **Operations & Crew**: Shoot scheduling, client quotes, staff assignments, reminder triggers |
| **Photographer** | Arjun Nair | `photo@auralumina.com` | `Password@123` | **Field Crew**: Assigned shoots, call-time countdowns, gallery links, gear check-in/return |
| **Editor** | Rhea Sen | `editor@auralumina.com` | `Password@123` | **Post-Production**: Delivery galleries, editing pipeline, proofing & client photo selections |

> [!TIP]
> On the login screen (`http://localhost:5173/login`), click any demo pill at the bottom to auto-fill credentials instantly!

---

## 💎 3. SaaS Business Model & Multi-Tenant Features

### 3.1 Public Experience & Onboarding
- **Public Pricing Page (`/pricing`)**: Dynamically reads active subscription plans from the backend database (no hardcoded prices). Supports Monthly vs Yearly billing toggles.
- **Studio Self-Registration (`/register`)**: Allows new studios to register with a 14-day free trial. Creates tenant studio, owner account, trial subscription, and pending invoice transactionally.
- **Configurable Tiers**:
  - **Starter Studio**: ₹19,999/yr (3 team members, 25 projects, 50 gallery links).
  - **Pro Studio**: ₹49,999/yr (10 team members, 150 projects, 500 gallery links).
  - **Enterprise Agency**: ₹99,999/yr (Unlimited capacity, custom branding, priority support).

### 3.2 Super Admin Platform (`/saas-admin`)
- **Dashboard Overview**: Total studios, active subscriptions, total platform users, verified revenue (INR), pending payment verifications queue, and upcoming expiration warnings (7, 15, and 30 days).
- **Studio Management**: Search, filter, inspect full studio usage meters, owner details, invoice history, and audit timeline.
- **Administrative Overrides**:
  - Change studio plans with price snapshot preservation.
  - Extend/shorten subscription dates with mandatory audit compliance reason.
  - Suspend or activate studio accounts with mandatory reason.
  - Record manual subscription payments.
- **Plans Catalog CRUD**: Create, edit, activate, or archive subscription plans without code deployment.
- **Platform Settings**: Toggle public self-registration on/off, set default trial days, grace period days, and customize UPI QR & bank transfer instructions.

### 3.3 Subscription Lifecycle & Enforcement
Subscriptions follow a strict state machine:
- `trialing` ➔ Studio operates with full access during trial period.
- `active` ➔ Studio has a verified, paid active subscription.
- `past_due` ➔ Subscription date has passed, but studio is operating within the configurable **7-day grace period**. Alert banner displayed in navbar.
- `expired` ➔ Grace period ended. Backend middleware locks operations into **read-only mode** (`POST`, `PUT`, `DELETE` blocked), preserving all existing data while permitting renewal.
- `suspended` ➔ Platform administrator explicitly suspended tenant. All access blocked until reactivated.

### 3.4 Manual Payment & Verification Workflow
- Studio Owner views platform UPI ID (`photostudio@icici`) and Bank Transfer details in **Studio Settings ➔ Subscription & Billing**.
- Studio Owner submits their transaction reference / UTR number.
- Payment appears in Super Admin's **Pending Verification Queue**.
- Upon 1-click Super Admin verification, the studio subscription is automatically renewed and extended by 1 year (or 1 month), generating an official receipt.

---

## 🧪 4. Running Automated Tests

```bash
cd server
npm test
```
The test suite runs with **Vitest**:
- `crm.test.js`: Financial balance calculations, payment reversals, idempotency keys, asset conflict detection.
- `saas.test.js`: Multi-tenant database isolation, price snapshot preservation, subscription lifecycle states, quota limits enforcement, manual payment verification, and RBAC authorization boundaries.

---

## 🌐 5. Port Configuration

| Service | URL | Notes |
|---|---|---|
| **Public Pricing Page** | `http://localhost:5173/pricing` | Dynamic catalog from DB |
| **Studio Registration** | `http://localhost:5173/register` | 14-day free trial signup |
| **Login Screen** | `http://localhost:5173/login` | Role switcher demo pills |
| **SaaS Super Admin** | `http://localhost:5173/saas-admin` | Platform Command Center |
| **Studio Settings & Billing** | `http://localhost:5173/settings` | Quotas & renewal payment |
| **API Backend** | `http://localhost:5000` | Node.js native ESM (`node --watch`) |
| **MySQL Database** | `localhost:3306` | Database: `photostudio_crm` |
