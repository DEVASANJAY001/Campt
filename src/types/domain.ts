export type UserRole = 'admin' | 'client' | 'pending';
export type UserAccountStatus = 'invited' | 'registered' | 'active' | 'deactivated';
export type ClientMappingStatus = 'unmapped' | 'invited' | 'registered' | 'active';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  clientId?: string;
  /** All YouTube channel client records linked to this login (supports multi-channel creators). */
  clientIds?: string[];
  isActive?: boolean;
  isPrimaryAdmin?: boolean;
  accountStatus?: UserAccountStatus;
  emailVerified?: boolean;
  invitedAt?: string;
  invitedBy?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInvitation {
  id: string;
  name: string;
  email: string;
  status: 'invited' | 'accepted' | 'revoked' | 'expired';
  invitedByUid: string;
  invitedByEmail: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string;
  revokedAt?: string;
}

export interface ClientNotification {
  id: string;
  clientId: string;
  type:
    | 'video_submitted'
    | 'editing_completed'
    | 'awaiting_approval'
    | 'revision_completed'
    | 'video_scheduled'
    | 'video_published'
    | 'invoice_available'
    | 'payment_verified'
    | 'invoice_due_soon';
  title: string;
  message: string;
  linkPath: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface ScheduleChangeRequest {
  id: string;
  videoId: string;
  clientId: string;
  requestedByUid: string;
  currentDate?: string;
  requestedDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'declined';
  adminNote?: string;
  createdAt: string;
  reviewedAt?: string;
}

export type AccountStatus = 'active' | 'paused' | 'archived';

export type VideoStatus =
  | 'received'
  | 'editing'
  | 'editing_completed'
  | 'awaiting_approval'
  | 'revision_requested'
  | 'approved'
  | 'scheduled'
  | 'published';

export type VideoBillingStatus = 'unbilled' | 'eligible' | 'invoiced' | 'waived';

export type BillableEligibility = 'not_reviewed' | 'billable' | 'non_billable' | 'on_hold';

export type InvoiceStatus =
  | 'draft'
  | 'approved'
  | 'sent'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'cancelled';

export type PaymentMethod = 'upi' | 'bank_transfer' | 'cash' | 'cheque' | 'razorpay' | 'other';
export type PaymentKind = 'advance' | 'partial' | 'final' | 'full';
export type PaymentStatus = 'pending' | 'verified' | 'rejected';

export type ServiceCategory = 'editing' | 'management' | 'addon';
export type PricingMode = 'fixed' | 'starting_at' | 'custom';

export interface Client {
  id: string;
  name: string;
  channelName: string;
  email: string;
  phone: string;
  youtubeChannelUrl: string;
  serviceStartDate: string; // YYYY-MM-DD
  billingCycleStartDay: number; // 1..28
  paymentDueDays: number;
  accountStatus: AccountStatus;
  mappedEmail?: string;
  linkedUid?: string;
  mappingStatus?: ClientMappingStatus;
  mappedAt?: string;
  notes: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientPackage {
  id: string;
  clientId: string;
  monthlyVideoTarget: number;
  editingRatePaise: number;
  channelManagementFeePaise: number;
  advancePaymentPercent: number;
  serviceRateOverrides: Record<string, number>;
  effectiveFrom: string;
  effectiveTo?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceItem {
  id: string;
  code: string;
  name: string;
  category: ServiceCategory;
  defaultPricePaise: number;
  unitLabel: string;
  pricingMode: PricingMode;
  isActive: boolean;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleHistoryEntry {
  id: string;
  action: 'scheduled' | 'rescheduled' | 'cancelled' | 'published' | 'conflict_resolved';
  previousDate?: string;
  previousTime?: string;
  newDate?: string;
  newTime?: string;
  performedBy: string;
  timestamp: string;
  reason?: string;
}

export interface Video {
  id: string;
  clientId: string;
  title: string;
  description: string;
  receivedDate: string; // YYYY-MM-DD
  assignedEditor: string;
  deadline: string; // YYYY-MM-DD
  durationMinutes: number;
  editingRatePaise: number; // Snapshot at creation or override
  status: VideoStatus;
  billableEligibility?: BillableEligibility;
  billableReason?: string;
  billingNotes?: string;
  billingStatus: VideoBillingStatus;
  billingOverrideReason?: string;
  invoicedInvoiceId?: string;
  revisionCount: number;
  maxRevisions: number;
  rawFootageUrl?: string;
  referenceUrl?: string;
  finalVideoUrl?: string;
  youtubeUrl?: string;
  editingStartedAt?: string; // YYYY-MM-DD
  editingCompletedAt?: string; // YYYY-MM-DD
  approvedAt?: string; // ISO timestamp
  approvedBy?: string; // Client UID or email
  submittedByClient?: boolean;
  scheduledPublishDate?: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm
  timezone?: string; // e.g. Asia/Kolkata
  publishingNotes?: string;
  youtubeTitle?: string;
  youtubeDescription?: string;
  thumbnailUrl?: string;
  scheduleHistory?: ScheduleHistoryEntry[];
  publishedDate?: string; // YYYY-MM-DD
  internalNotes: string;
  archivedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RevisionRecord {
  id: string;
  videoId: string;
  clientId: string;
  revisionNumber: number;
  summary: string;
  isBillableExtra: boolean;
  extraChargePaise: number;
  invoicedInvoiceId?: string;
  requestedByUid?: string;
  status: 'open' | 'resolved';
  resolutionNotes?: string;
  requestedAt: string;
  resolvedAt?: string;
}

export interface VideoActivityLog {
  id: string;
  videoId: string;
  action:
    | 'video_created'
    | 'video_edited'
    | 'status_changed'
    | 'editor_assigned'
    | 'revision_requested'
    | 'revision_completed'
    | 'eligibility_changed'
    | 'billing_override'
    | 'video_archived'
    | 'video_restored'
    | 'schedule_created'
    | 'schedule_changed'
    | 'schedule_cancelled'
    | 'video_published'
    | 'conflict_resolved';
  previousValue: string;
  newValue: string;
  performedBy: string;
  timestamp: string;
  reason?: string;
}

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  clientId?: string;
  serviceId?: string;
  videoId?: string;
  videoIds?: string[];
  revisionId?: string;
  description: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  createdAt: string;
}

export interface InvoicePartySnapshot {
  businessName: string;
  email: string;
  phone: string;
  address: string;
  paymentInstructions: string;
  clientName: string;
  channelName: string;
  clientEmail: string;
  clientPhone: string;
}

export interface InvoiceAdjustment {
  id: string;
  invoiceId: string;
  clientId: string;
  type: 'credit' | 'debit';
  amountPaise: number;
  reason: string;
  performedBy: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  billingPeriodStart: string; // YYYY-MM-DD
  billingPeriodEnd: string; // YYYY-MM-DD
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: InvoiceStatus;
  subtotalPaise: number;
  discountPaise: number;
  taxRatePercent: number;
  taxPaise: number;
  grandTotalPaise: number;
  creditsPaise?: number;
  amountPaidPaise: number;
  balancePaise: number;
  advancePercent?: number;
  advanceRequiredPaise: number;
  notes: string;
  cancellationReason?: string;
  cancelledAt?: string;
  snapshot?: InvoicePartySnapshot;
  generationKey?: string; // Duplicate-request idempotency key (clientId:start:end)
  approvedAt?: string;
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentVerificationEvent {
  id: string;
  action: 'recorded' | 'verified' | 'rejected';
  performedBy: string;
  timestamp: string;
  reason?: string;
}

export interface Payment {
  id: string;
  invoiceId: string;
  clientId: string;
  amountPaise: number;
  method: PaymentMethod;
  kind: PaymentKind;
  status: PaymentStatus;
  paymentDate: string; // YYYY-MM-DD
  transactionRef: string;
  notes: string;
  receiptNumber?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  verificationHistory?: PaymentVerificationEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentReminder {
  id: string;
  invoiceId: string;
  clientId: string;
  channel: 'whatsapp' | 'copy';
  message: string;
  sentBy: string;
  sentAt: string;
}

export interface ActivityLog {
  id: string;
  actorName: string;
  action: string;
  entityType: 'client' | 'video' | 'invoice' | 'payment' | 'service' | 'settings';
  entityId: string;
  entityLabel: string;
  details: string;
  createdAt: string;
}

export interface StudioSettings {
  businessName: string;
  tagline: string;
  logoUrl?: string;
  website?: string;
  email: string;
  phone: string;
  address: string;
  invoicePrefix: string;
  nextInvoiceSequence: number;
  nextReceiptSequence?: number;
  defaultTaxRatePercent: number;
  defaultPaymentTermsDays: number;
  defaultAdvancePercent?: number;
  defaultPaymentTermsText?: string;
  currency: 'INR';
  timezone?: string;
  adminName: string;
  adminEmail: string;
  paymentInstructions: string;
}

export interface StudioState {
  isDemoMode: boolean;
  clients: Client[];
  clientPackages: ClientPackage[];
  services: ServiceItem[];
  videos: Video[];
  revisions: RevisionRecord[];
  videoActivityLogs?: VideoActivityLog[];
  invoices: Invoice[];
  invoiceItems: InvoiceItem[];
  invoiceAdjustments?: InvoiceAdjustment[];
  payments: Payment[];
  paymentReminders?: PaymentReminder[];
  portalAccounts?: UserAccount[];
  adminInvitations?: AdminInvitation[];
  notifications?: ClientNotification[];
  scheduleChangeRequests?: ScheduleChangeRequest[];
  activityLogs: ActivityLog[];
  settings: StudioSettings;
}

export const VIDEO_STATUS_META: Record<
  VideoStatus,
  { label: string; shortLabel: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger'; order: number }
> = {
  received: { label: 'Received', shortLabel: 'Received', tone: 'neutral', order: 1 },
  editing: { label: 'Editing', shortLabel: 'Editing', tone: 'info', order: 2 },
  editing_completed: { label: 'Editing Completed', shortLabel: 'Edit Done', tone: 'info', order: 3 },
  awaiting_approval: { label: 'Awaiting Approval', shortLabel: 'Approval', tone: 'warning', order: 4 },
  revision_requested: { label: 'Revision Requested', shortLabel: 'Revision', tone: 'danger', order: 5 },
  approved: { label: 'Approved', shortLabel: 'Approved', tone: 'success', order: 6 },
  scheduled: { label: 'Scheduled', shortLabel: 'Scheduled', tone: 'info', order: 7 },
  published: { label: 'Published', shortLabel: 'Published', tone: 'success', order: 8 },
};

export const BILLABLE_ELIGIBILITY_META: Record<
  BillableEligibility,
  { label: string; shortLabel: string; tone: 'neutral' | 'success' | 'danger' | 'warning' }
> = {
  not_reviewed: { label: 'Not Reviewed', shortLabel: 'Unreviewed', tone: 'neutral' },
  billable: { label: 'Billable', shortLabel: 'Billable', tone: 'success' },
  non_billable: { label: 'Non-Billable', shortLabel: 'Non-Billable', tone: 'danger' },
  on_hold: { label: 'On Hold', shortLabel: 'On Hold', tone: 'warning' },
};

export const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; tone: 'neutral' | 'info' | 'warning' | 'success' | 'danger' }
> = {
  draft: { label: 'Draft', tone: 'neutral' },
  approved: { label: 'Approved', tone: 'info' },
  sent: { label: 'Sent', tone: 'info' },
  partially_paid: { label: 'Partially Paid', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
  cash: 'Cash',
  cheque: 'Cheque',
  razorpay: 'Razorpay',
  other: 'Other',
};

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  advance: 'Advance',
  partial: 'Partial',
  final: 'Final',
  full: 'Full',
};
