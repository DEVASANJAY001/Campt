# Admin User Guide — FrameBill Studio

Welcome to the internal admin operations and INR billing portal for your video editing and YouTube channel management studio.

---

## First-Time Setup
1. Sign in with your Firebase admin email/password (or use **Create Account**, then ask the project owner to set `users/{uid}.role = "admin"` in Firestore Console).
2. Confirm the topbar badge reads **`Live · Real-time`**.
3. Open **Settings**:
   - Fill in your real business name, email, phone, address, logo URL, and payment instructions (UPI / Bank details).
   - Review default pricing (`₹300/video`, `₹1,500/mo` management, `₹200` thumbnail, `₹300` Shorts, `₹500+` motion graphics).
   - Toggle **Light** or **Dark** theme anytime from the topbar.
4. Open **Services & Pricing** and click **Initialize Default Services** if starting on an empty database.

---

## Daily Workflows

### 1. Managing Clients (**Clients**)
- Click **Add Client** to set contact details, YouTube channel URL, billing cycle day (`1–28`), monthly video target, editing rate, management fee, advance `%` (default `50%`), and optional add-on overrides.
- Click any row to open the **Client Workspace** (Overview, Pricing History, Videos, Content Calendar, Invoices, Payments, Additional Services, Activity).
- Updating a client's pricing automatically creates a **new package version** — older rates and invoices stay preserved.

### 2. Tracking Video Editing (**Video Management**)
- Switch between **Kanban Board** (8 draggable columns: `Received → Published`) and **Table View**.
- Click any video to manage links (`Raw`, `Reference`, `Final`, `YouTube`), editor assignment, editing dates, **Revision History**, **Billable Eligibility**, and the immutable **Activity Log**.
- **Revisions:** Each video includes **2 revisions**. Beyond 2, the app warns you and never auto-charges — explicitly check **"Approve custom additional revision charge"** when completing an extra revision if billable.
- **Billable Eligibility:** Changing editing status **never** auto-bills a video. Explicitly click **Review Eligibility** / **Override** (`Billable`, `Non-Billable`, `On Hold`) and enter a reason.

### 3. Scheduling Uploads (**Content Calendar**)
- Switch between **Month**, **Week**, **Day**, and **Agenda** views (use Agenda on mobile).
- Only **Approved** videos can be newly scheduled (`Asia/Kolkata` default).
- Drag scheduled upload cards between dates to reschedule — conflict warnings (`same time`, `too close`, `missing final link/metadata`) prompt for confirmation before saving.
- **Cancel Schedule** safely returns a video to `Approved` without deleting it.

### 4. Monthly Billing & Invoices (**Invoices**)
- Click **Generate Monthly Draft** to pull strictly **Billable**, non-invoiced videos for the client's actual billing cycle, plus management fee, approved extra revisions, and optional add-ons.
- Automatic generation **always creates a `Draft`** — review it, then click **Approve Draft** (locks business/client snapshot) and **Mark Sent**.
- Click **Download PDF** or **Print** on any invoice for a clean INR invoice PDF.
- Use **Credit / Debit** adjustments for corrections to issued invoices, or **Cancel** (with a reason) to void an invoice and unlock its attached videos.

### 5. Recording & Verifying Payments (**Payments**)
- Click **Record Payment** to log partial, advance (`50%` milestone), final, or full settlements via UPI, Bank Transfer, Cash, Cheque, or Other.
- Payments default to **`Pending Verification`** — only clicking **Verify** reduces the invoice balance and generates a sequential **PDF Payment Receipt** (`RCP-YYYY-1001`).
- Use **Reject** (requires a reason) for failed/reversed transfers.
- Open **Unpaid & Reminders** to copy a reminder message or launch **WhatsApp** with a prefilled message (tracked automatically when opened).

### 6. Reports & Exports (**Reports**)
- Filter by **Client** and **Date Range** — KPIs, charts, tables, and **Export PDF / CSV** buttons all honor the active filters.
- Press **`Ctrl K`** anywhere in the app for instant search across clients, videos, and invoices.
