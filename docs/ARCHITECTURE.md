# FrameBill Studio — Architecture & First Principles Analysis

## 1. First Principles Analysis

### Axioms
1. **Integer currency is irreducible** — IEEE 754 floats cannot exactly represent decimal rupees (e.g., `0.1 + 0.2 !== 0.3`). All monetary amounts MUST be stored and computed in integer **paise** (`1 INR = 100 paise`). Violating this causes invoice/balance drift.
2. **Production workflow ≠ Billing eligibility** — A video reaching `Approved` or `Published` does not prove it is chargeable (it may be a complimentary edit, bundled correction, waived item, or already invoiced). Billing status MUST be tracked separately with an explicit rule, admin override, and audit record.
3. **Financial history is append-only & human-gated** — Issued invoices cannot be silently deleted; unreviewed draft invoices cannot be auto-sent; only verified payments update invoice balances atomically.

### Problem Essence
**Core problem:** Replace fragmented spreadsheets, WhatsApp approvals, and manual INR invoicing with a single admin control panel connecting clients, video production, upload scheduling, and accurate monthly billing.
**Success criteria:** Every dashboard metric, chart, deadline, and invoice figure is derived live from normalized relational data; zero floating-point rounding drift; every visible button performs a real persisted action.

### Assumptions Challenged
| Assumption | Challenge | Axiom(s) | Verdict |
|------------|-----------|----------|---------|
| "Hardcode ₹300/video and ₹1,500/month packages" | Client rates change and custom deals exist | A2, A3 | Discard — store rates per client (`clientPackages`) and snapshot rates onto videos/invoice items |
| "Auto-bill every video when status becomes Published" | Waived/test/promo edits and already-invoiced items would be double-billed | A2 | Discard — explicit `billingStatus` (`unbilled \| eligible \| invoiced \| waived`) with admin override & audit log |
| "Block the app until Firebase credentials are entered" | Repository is greenfield with no `.env` yet; admin needs to evaluate/use workflows immediately | A1, A3 | Modify — build Repository abstraction supporting real Firebase Firestore when configured + clearly labelled `Demo Mode` backed by `localStorage` |
| "Auto-send monthly invoices on cycle close" | Unreviewed billing errors erode client trust | A3 | Discard — auto-generation always produces `Draft` requiring explicit admin approval |
| "Build client portal in v1" | Multi-tenant auth/UI doubles scope before core internal operations are validated | A3 | Discard — strictly admin-only for v1 |
| "Build all 8 modules in one giant dump" | Unverified complexity causes silent calculation bugs | A1–A3 | Discard — deliver in 8 focused, verified phases starting with Phase 1 |

### Ground Truths
1. Pricing is INR (`₹7,500.00` format, `en-IN` locale), configurable per client via `clientPackages`, never hardcoded in business logic.
2. Repository currently has no existing source code and no Firebase config; `Node v26.15.0` and `npm 11.21.3` are available.
3. Initial release is strictly **Admin Dashboard** only — no client portal, no YouTube API sync, no live Razorpay charges.
4. Video workflow has 8 explicit statuses (`received`, `editing`, `editing_completed`, `awaiting_approval`, `revision_requested`, `approved`, `scheduled`, `published`) distinct from `billingStatus`.

### Reasoning Chain
- GT#1 + A1 → `src/lib/money.ts` integer-paise module with unit tests (`vitest`).
- GT#2 + A3 → Repository abstraction (`src/services/dataStore.tsx`) switching cleanly between Firebase Firestore (when `VITE_FIREBASE_*` is set) and clearly badged `Demo Mode` (`localStorage`).
- GT#3 + GT#4 → Single admin app shell with 9 routes, Phase 1 delivering the full live dashboard + 4 working quick-action modals (Add Client, Add Video, Create Invoice, Record Payment) + clean functional preview views for Phases 2–8.

## 2. Application Structure

```
src/
├── main.tsx                  # App entry
├── index.css                 # Design tokens (light + dark), Tailwind v4 theme
├── App.tsx                   # Router + providers
├── types/
│   └── domain.ts             # Canonical Firestore-aligned TypeScript types
├── lib/
│   ├── cn.ts                 # Tailwind class merging helper
│   ├── money.ts              # Integer-paise math, INR formatting, invoice calculator
│   ├── dates.ts              # en-IN date formatting, billing cycle helpers
│   └── firebase.ts           # Conditional Firebase Auth/Firestore/Storage init
├── data/
│   └── seedData.ts           # Realistic INR sample data (Demo Mode ONLY)
├── store/
│   ├── dataStore.tsx         # Stateful repository + localStorage persistence + audit logging
│   ├── selectors.ts          # Pure derived KPIs, charts, deadlines, search
│   └── themeStore.tsx        # Light default / Dark toggle + prefers-reduced-motion safe
├── components/
│   ├── ui/                   # Reusable design-system primitives (Button, Card, Badge, Modal, Input, Select, EmptyState, Toast)
│   ├── layout/               # AppShell, Sidebar, Topbar, GlobalSearch
│   ├── dashboard/            # KpiCard, RevenueChart, ProductionChart, UpcomingDeadlines, RecentInvoices, ActivityFeed
│   └── modals/               # QuickAction modals (AddClient, AddVideo, CreateInvoice, RecordPayment)
└── pages/
    ├── DashboardPage.tsx     # Phase 1 complete deliverable
    ├── ClientsPage.tsx       # Live client directory (full CRUD detail view in Phase 2)
    ├── VideosPage.tsx        # Live production list (Kanban + full workflow in Phase 3)
    ├── CalendarPage.tsx      # Live upcoming upload schedule (full M/W/D calendar in Phase 4)
    ├── ServicesPage.tsx      # Structured INR services & pricing catalog (Phase 5 editing)
    ├── InvoicesPage.tsx      # Live invoice list + status badges (full PDF engine in Phase 6)
    ├── PaymentsPage.tsx      # Live payment ledger (full reconciliation in Phase 7)
    ├── ReportsPage.tsx       # Live business summary (PDF reports in Phase 8)
    └── SettingsPage.tsx      # Theme, business profile, Demo Mode reset, Firebase status
```

## 3. Stress-Test (Pre-Mortem)
- **Failure Mode 1: Floating-point drift on discounts/GST/advance.** → Mitigated by `money.ts` operating strictly in integer paise with `Math.round` only at percentage boundaries and comprehensive unit tests.
- **Failure Mode 2: Demo data mistaken for real business revenue.** → Mitigated by persistent high-visibility `Demo Mode` pill in the topbar + explicit option to reset or switch to an empty workspace.
- **Failure Mode 3: Duplicate payment recording.** → Mitigated by payment idempotency reference checking (`transactionRef` uniqueness warning/guard) and transactional balance recomputation from verified payments only.
