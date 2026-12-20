# Cloud Firestore Database Schema

All monetary fields end with `Paise` and are stored as **integers** (`₹300.00 = 30000`).
All timestamps use ISO-8601 UTC strings in Demo Mode / Firestore `Timestamp` in production.

## Collections (13)

1. **`users`** — Admin & Client Portal accounts/roles (single source of truth for Firestore & Storage rules).
   - `uid`, `email`, `displayName`, `role: 'admin' | 'client' | 'pending'`, `clientId?` (linked existing client ID for clients), `isActive?` (real-time lockout toggle), `invitedAt?`, `createdAt`, `updatedAt`
2. **`clients`** — Client profile & billing cycle metadata.
   - `id`, `name`, `channelName`, `email`, `phone`, `youtubeChannelUrl`, `serviceStartDate`, `billingCycleStartDay` (1–28), `paymentDueDays`, `accountStatus: 'active' | 'paused' | 'archived'`, `archivedAt?`, `notes`, `createdAt`, `updatedAt`
3. **`services`** — Configurable global service catalog.
   - `id`, `code`, `name`, `category: 'editing' | 'management' | 'addon'`, `defaultPricePaise`, `unitLabel`, `pricingMode: 'fixed' | 'starting_at' | 'custom'`, `isActive`, `description`, `createdAt`, `updatedAt`
4. **`clientPackages`** — Per-client pricing overrides (never hardcoded).
   - `id`, `clientId`, `monthlyVideoTarget`, `editingRatePaise`, `channelManagementFeePaise`, `advancePaymentPercent`, `serviceRateOverrides: Record<string, number>`, `effectiveFrom`, `effectiveTo?`, `isActive`, `createdAt`, `updatedAt`
5. **`videos`** — Video production items with separate billing status.
   - `id`, `clientId`, `title`, `description`, `receivedDate`, `assignedEditor`, `deadline`, `durationMinutes`, `editingRatePaise` (snapshot), `status: 'received' | 'editing' | 'editing_completed' | 'awaiting_approval' | 'revision_requested' | 'approved' | 'scheduled' | 'published'`, `billableEligibility: 'not_reviewed' | 'billable' | 'non_billable' | 'on_hold'`, `billableReason?`, `billingNotes?`, `billingStatus: 'unbilled' | 'eligible' | 'invoiced' | 'waived'`, `billingOverrideReason?`, `invoicedInvoiceId?`, `revisionCount`, `maxRevisions`, `rawFootageUrl?`, `referenceUrl?`, `finalVideoUrl?`, `youtubeUrl?`, `editingStartedAt?`, `editingCompletedAt?`, `scheduledPublishDate?`, `scheduledTime?`, `timezone?`, `publishingNotes?`, `youtubeTitle?`, `youtubeDescription?`, `thumbnailUrl?`, `scheduleHistory?`, `publishedDate?`, `approvedAt?`, `approvedBy?`, `submittedByClient?`, `internalNotes`, `archivedAt?`, `createdAt`, `updatedAt`
6. **`revisions`** — Revision request history per video (preserved, never deleted).
   - `id`, `videoId`, `clientId`, `revisionNumber`, `summary`, `isBillableExtra`, `extraChargePaise`, `status: 'open' | 'resolved'`, `resolutionNotes?`, `requestedAt`, `resolvedAt?`
6b. **`videoActivityLogs`** — Immutable append-only audit trail per video.
   - `id`, `videoId`, `action`, `previousValue`, `newValue`, `performedBy`, `timestamp`, `reason?`
7. **`contentCalendar`** — Scheduled upload slots & deadlines.
   - `id`, `clientId`, `videoId`, `title`, `scheduledDate`, `type: 'upload' | 'deadline' | 'approval'`, `status`, `hasConflict`, `notes`, `createdAt`, `updatedAt`
8. **`invoices`** — Invoice headers (immutable once issued; void via `cancelled`).
   - `id`, `invoiceNumber` (unique transactional e.g. `INV-2026-1001`), `clientId`, `billingPeriodStart`, `billingPeriodEnd`, `issueDate`, `dueDate`, `status: 'draft' | 'approved' | 'sent' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled'`, `subtotalPaise`, `discountPaise`, `taxRatePercent`, `taxPaise`, `grandTotalPaise`, `creditsPaise?`, `amountPaidPaise`, `balancePaise`, `advancePercent?`, `advanceRequiredPaise`, `notes`, `cancellationReason?`, `cancelledAt?`, `snapshot?`, `generationKey?`, `approvedAt?`, `sentAt?`, `createdAt`, `updatedAt`
9. **`invoiceItems`** — Line items tied to an invoice (links billed `videoIds[]`, `revisionId`, and `clientId` for rule isolation).
   - `id`, `invoiceId`, `clientId?`, `serviceId?`, `videoId?`, `videoIds[]?`, `revisionId?`, `description`, `quantity`, `unitPricePaise`, `lineTotalPaise`, `createdAt`
9b. **`invoiceAdjustments`** — Immutable append-only credit/debit notes for issued invoices.
   - `id`, `invoiceId`, `clientId`, `type: 'credit' | 'debit'`, `amountPaise`, `reason`, `performedBy`, `createdAt`
10. **`payments`** — Manual/verified payment records (idempotent by `transactionRef`, never deleted).
    - `id`, `invoiceId`, `clientId`, `amountPaise`, `method: 'upi' | 'bank_transfer' | 'cash' | 'cheque' | 'razorpay' | 'other'`, `kind: 'advance' | 'partial' | 'final' | 'full'`, `status: 'pending' | 'verified' | 'rejected'`, `paymentDate`, `transactionRef`, `notes`, `receiptNumber?`, `verifiedAt?`, `verifiedBy?`, `rejectedAt?`, `rejectedBy?`, `rejectionReason?`, `verificationHistory[]?`, `createdAt`, `updatedAt`
10b. **`receipts`** — Immutable append-only payment receipt snapshots generated on verification.
10c. **`paymentReminders`** — Append-only log of manual WhatsApp/copied reminders sent.
11. **`notifications`** — Client-scoped in-app alerts (submissions, completions, approvals, schedules, invoices, verified payments).
    - `id`, `clientId`, `type`, `title`, `message`, `linkPath`, `isRead`, `readAt?`, `createdAt`
11b. **`scheduleChangeRequests`** — Client requests to reschedule uploads (admin approves/declines; never directly mutates `videos`).
    - `id`, `videoId`, `clientId`, `requestedByUid`, `currentDate?`, `requestedDate`, `reason`, `status: 'pending' | 'approved' | 'declined'`, `adminNote?`, `createdAt`, `reviewedAt?`
12. **`monthlyReports`** — Snapshot reports generated per client/month.
    - `id`, `clientId`, `monthKey` (`YYYY-MM`), `videosReceived`, `videosEdited`, `videosApproved`, `videosPublished`, `videosPending`, `revisionsCount`, `addonChargesPaise`, `totalChargesPaise`, `paymentsReceivedPaise`, `outstandingBalancePaise`, `generatedAt`
13. **`activityLogs`** — Append-only audit trail.
    - `id`, `actorName`, `action`, `entityType`, `entityId`, `entityLabel`, `details`, `createdAt`

## Billing Eligibility Rule
- A video defaults to `billingStatus = 'unbilled'`.
- Explicit rule: a video becomes `eligible` for invoicing only when **admin marks it eligible** OR it passes the studio's billable rule (in Phases 3/6: `approved`, `scheduled`, or `published` videos can be promoted to `eligible` with confirmation — never silently auto-charged!).
- An admin can override `eligible` ↔ `waived` with a required reason, recorded in `activityLogs`.
- Once attached to a non-cancelled invoice, `billingStatus` moves to `invoiced` with `invoicedInvoiceId` preventing double-billing.
