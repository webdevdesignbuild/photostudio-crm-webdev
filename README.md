# PhotoStudio OS — Photography Studio Management & Operations SaaS

A modern, multi-tenant SaaS CRM and studio operations platform designed specifically for professional photography studios. Manage the entire studio lifecycle from client enquiries and wedding shoot scheduling to team rosters, gear allocation, photo delivery links, invoice ledgers, and automated payment reminders.

---

## 📸 Core Capabilities

- **Multi-Tenant SaaS Architecture**: Strict tenant isolation across studios (`studio_id`), with RBAC for:
  - SaaS Super Admin
  - Studio Owner / Admin
  - Studio Manager
  - Photographer / Crew
  - Editor / Retoucher
- **Client CRM**: Profiles, contact channels, lead notes, and soft-delete/archiving.
- **Projects & Multi-Event Shoots**: Track wedding packages with multiple dated events (e.g. Engagement, Sangeet, Wedding Ceremony, Reception).
- **Interactive Calendar & Conflict Detection**: Month/week/day views with double-booking alerts for crew members and gear allocations.
- **Photo Workflow & Delivery**: Raw photo stash URLs, client selection galleries with deadlines, and final edited download links.
- **Invoices & Immutable Payment Ledger**: Line items, discounts, taxes, advance/partial payments, receipts, and computed balances (never manually editable balance columns). Supports payment reversals with audit logging.
- **Automated Scheduled Payment Reminders**: Server-side cron worker with rule configuration (days before/on/after due date), deterministic idempotency keys (`invoiceId_ruleId_date`), and duplicate prevention.
- **Staff & Crew Management**: Skills register, shoot assignments, and workload analytics.
- **Equipment & Asset Register**: Serialized gear inventory, shoot reservation, and return condition inspections.
- **SaaS Super Admin & Reporting**: Platform-wide metrics, studio subscription management, revenue tracking, and aging receivables.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Architecture** | Unified Full-Stack Node.js Monolith (Single Port 5000) |
| **Frontend** | React 18 (JSX), Tailwind CSS, Lucide Icons, Date-fns, Vite |
| **Backend** | Node.js (v22 ESM), Express.js |
| **Persistence** | MySQL 8.0, Prisma ORM 5.x |
| **Validation & Auth** | Zod, JSON Web Tokens (JWT), BcryptJS |
| **Background Scheduler** | Node-cron with server-side evaluation |
| **Notification Engine** | Modular Email Adapter (Console/Mock development + SMTP ready) |

---

## 📊 Database Schema & ERD

```mermaid
erDiagram
    STUDIO ||--o{ STUDIO_USER : "has members"
    STUDIO ||--o{ CLIENT : "owns"
    STUDIO ||--o{ PROJECT : "manages"
    STUDIO ||--o{ ASSET : "owns gear"
    STUDIO ||--o{ STAFF_PROFILE : "employs"
    STUDIO ||--o{ REMINDER_RULE : "configures"
    STUDIO ||--o{ INVOICE : "bills"
    STUDIO ||--o{ SUBSCRIPTION : "subscribes"

    USER ||--o{ STUDIO_USER : "belongs to"
    USER ||--o{ AUDIT_LOG : "triggers"

    CLIENT ||--o{ PROJECT : "books"
    PROJECT ||--o{ PROJECT_EVENT : "contains shoots"
    PROJECT ||--o{ INVOICE : "billed via"
    PROJECT ||--o{ CLIENT_PAYMENT : "receives"

    PROJECT_EVENT ||--o{ PROJECT_LINK : "galleries"
    PROJECT_EVENT ||--o{ PROJECT_TEAM : "staff assigned"
    PROJECT_EVENT ||--o{ ASSET_ALLOCATION : "gear reserved"

    STAFF_PROFILE ||--o{ PROJECT_TEAM : "assigned to"
    ASSET ||--o{ ASSET_ALLOCATION : "allocated"

    INVOICE ||--o{ INVOICE_ITEM : "line items"
    INVOICE ||--o{ CLIENT_PAYMENT : "reconciled with"
    INVOICE ||--o{ REMINDER_LOG : "reminder history"
    REMINDER_RULE ||--o{ REMINDER_LOG : "executes"
```

---

## 🚀 Quick Start & Development Setup

### 1. Prerequisites
- **Node.js**: v18+ (verified on Node.js v22.14.0)
- **MySQL 8.0**: Running locally or via Docker Compose

### 2. Database Setup

#### Option A: Native Local MySQL 8.0 (Active Setup)
```bash
# Verify MySQL service is running on port 3306
# Connect and initialize database
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS photostudio_crm CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

#### Option B: Docker Compose
```bash
# Start MySQL 8 container in background
docker compose up -d
```

### 3. Server Setup & Database Migration
```bash
cd server
npm install

# Push Prisma schema to MySQL and generate client
npx prisma generate
npx prisma db push

# Seed demo studio, users, shoots, invoices & reminders
npm run seed

# Run automated tests
npm test

# Start backend dev server (Port 5000)
npm run dev
```

### 4. Client Setup & Launch
```bash
cd client
npm install

# Build production bundle
npm run build

# Start frontend dev server (Port 5173)
npm run dev
```

Open your browser at **`http://localhost:5173`**.

---

## 🔑 Demo Login Credentials

All demo accounts use password: **`Password@123`**

| Role | Email | Permissions / Notes |
| :--- | :--- | :--- |
| **Studio Owner** | `owner@auralumina.com` | Full administrative control of Aura Lumina Studios |
| **Studio Manager** | `manager@auralumina.com` | Manages clients, shoots, crew, assets, and reminders |
| **Photographer** | `photo@auralumina.com` | Views assigned shoots, crew roster, and galleries |
| **SaaS Platform Admin** | `admin@photostudiocrm.com` | Multi-tenant management, subscription tiers, platform stats |

---

## 📡 REST API Endpoints Overview

### Authentication & Tenant Isolation
- `POST /api/auth/login` — Authenticate and receive JWT access token + studio memberships
- `GET /api/auth/me` — Retrieve active user session and studio role
- `POST /api/auth/register-studio` — Onboard a new photography studio tenant

### Clients
- `GET /api/clients` — Search, filter, and paginate client profiles with financial metrics
- `GET /api/clients/:id` — Client detail with historical project timeline & invoices
- `POST /api/clients` — Create new client profile
- `PUT /api/clients/:id` — Update client profile
- `DELETE /api/clients/:id` — Soft-delete / archive client profile

### Projects & Shoots
- `GET /api/projects` — Filter projects by status, client, or search keyword
- `GET /api/projects/:id` — Project details with shoot events, assigned crew & gear
- `POST /api/projects` — Create project with multi-event schedule builder
- `PUT /api/projects/:id` — Update project details or status

### Shoot Events & Calendar
- `GET /api/events/calendar` — Query shoot events within date ranges
- `GET /api/events/conflicts` — Check double-booking conflicts for staff or assets
- `POST /api/events/:id/staff` — Assign crew member with collision detection & audit override
- `POST /api/events/:id/assets` — Allocate gear to shoot with conflict detection

### Photo Galleries
- `GET /api/links/event/:eventId` — Retrieve all gallery links for a shoot
- `POST /api/links` — Add raw photo folder, selection proof gallery, or final download URL
- `POST /api/links/send-email` — Dispatch preview/gallery email to client

### Financial Ledger & Invoices
- `GET /api/finance/invoices` — List invoices with calculated paid & outstanding amounts
- `GET /api/finance/invoices/:id` — Invoice detail with line items & payment receipts
- `POST /api/finance/invoices` — Issue new itemized invoice
- `POST /api/finance/payments` — Record advance/partial/final payment receipt
- `POST /api/finance/payments/reverse` — Reverse payment receipt with required audit reason

### Reminder Engine
- `GET /api/reminders/rules` — List studio reminder rules (before, on, after due date)
- `POST /api/reminders/rules` — Create reminder rule with template variables
- `GET /api/reminders/logs` — Inspect reminder logs, idempotency keys, and delivery statuses
- `POST /api/reminders/run-now` — Trigger server-side reminder evaluation cycle
- `POST /api/reminders/test` — Dispatch preview reminder email

### Equipment & Gear
- `GET /api/assets` — Inventory list with category and availability status filters
- `POST /api/assets` — Register new camera, lens, lighting, drone, or audio unit
- `POST /api/assets/return` — Check in equipment with return condition inspection

### Reports & SaaS Admin
- `GET /api/reports/dashboard` — Aggregated studio revenue, overdue receivables, and crew workload
- `GET /api/saas/overview` — Super admin platform metrics and studio tenant management
- `PATCH /api/saas/studios/:id/status` — Suspend or activate studio tenants
