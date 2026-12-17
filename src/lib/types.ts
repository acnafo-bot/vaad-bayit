export type UserRole = "ADMIN" | "OWNER" | "TENANT";

export type OccupancyType = "TENANT" | "OWNER_OCCUPIED" | "VACANT";

export type FeeCalculationMode = "UNIFORM" | "BY_SQM" | "BY_ROOMS" | "BY_FLOOR";

export type ChargeType = "REGULAR" | "CAPITAL" | "OPENING_DEBT";

export type ChargeStatus = "UNPAID" | "PARTIAL" | "PAID";

export type PaymentMethod =
  | "BANK_TRANSFER"
  | "BIT"
  | "PAYBOX"
  | "CHECK"
  | "CASH"
  | "CREDIT_CARD";

export type PaymentReportStatus = "PENDING" | "APPROVED" | "REJECTED";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export type TicketUrgency = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type VisibilityScope = "ALL" | "OWNERS_ONLY" | "ADMIN_ONLY";

export interface SessionUser {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  apartmentId: number | null;
  apartmentNumber: string | null;
}

export interface BuildingProfile {
  id: number;
  name: string;
  street: string;
  streetNumber: string;
  entrance: string;
  city: string;
  zipCode: string;
  gush: string;
  helka: string;
  emergencyPhone: string;
  sharedPropertyNotes: string;
  floorsCount: number;
  apartmentsCount: number;
  bankName: string;
  bankBranch: string;
  bankAccount: string;
  bankBeneficiary: string;
  bitLink: string;
  payboxLink: string;
  creditCardPaymentLink: string;
  creditCardProvider: string;
  creditCardLast4: string;
  creditCardHolder: string;
  creditCardExpiry: string;
  whatsappResidentsGroupName: string;
  whatsappResidentsGroupLink: string;
  whatsappOwnersGroupName: string;
  whatsappOwnersGroupLink: string;
  inviteCode: string;
  logoDataUrl: string | null;
  signatureDataUrl: string | null;
  feeMode: FeeCalculationMode;
  baseMonthlyFee: number;
  ratePerSqm: number;
  openingBalance: number;
  actualBankBalance: number | null;
  bankReconciledAt: string | null;
  bankReconciliationNotes: string;
  nextReceiptNumber: number;
}

export interface CommitteeRotation {
  id: number;
  fromUserId: number | null;
  fromUserName: string;
  toUserId: number;
  toUserName: string;
  notes: string;
  rotatedAt: string;
}

export interface OwnerInfo {
  id: number;
  userId: number | null;
  apartmentId: number;
  fullName: string;
  phone: string;
  email: string;
  alternativeAddress: string;
  livesInBuilding: boolean;
}

export interface TenantInfo {
  id: number;
  userId: number | null;
  apartmentId: number;
  fullName: string;
  phone: string;
  email: string;
  leaseStart: string;
  leaseEnd: string;
  isActive: boolean;
  archivedAt: string | null;
  archiveReason: string | null;
  openDebt: number;
}

export interface ApartmentSummary {
  id: number;
  number: string;
  floor: number;
  sqm: number;
  rooms: number;
  occupancyType: OccupancyType;
  customMonthlyFee: number | null;
  computedMonthlyFee: number;
  creditBalance: number;
  openingDebt: number;
  owner: OwnerInfo;
  activeTenant: TenantInfo | null;
  archivedTenants: TenantInfo[];
  // Status fields (redacted for unauthorized roles)
  currentMonthStatus?: "PAID" | "UNPAID" | "PREPAID" | "PAST_DEBT";
  currentMonthDue?: number;
  regularDebt?: number;
  capitalDebt?: number;
  totalDebt?: number;
  openMonths?: string[];
  leaseDaysRemaining?: number | null;
}

export interface ChargeRecord {
  id: number;
  apartmentId: number;
  apartmentNumber: string;
  chargeType: ChargeType;
  payerRole: "OWNER" | "TENANT";
  tenantId: number | null;
  payerName: string;
  title: string;
  billingMonth: string | null; // YYYY-MM
  projectId: number | null;
  amount: number;
  paidAmount: number;
  status: ChargeStatus;
  dueDate: string;
  createdAt: string;
}

export interface CapitalProject {
  id: number;
  title: string;
  description: string;
  totalAmount: number;
  splitMode: "EQUAL" | "BY_SQM";
  dueDate: string;
  createdAt: string;
  collectedAmount: number;
  apartmentsCount: number;
}

export interface ReceiptRecord {
  id: number;
  receiptNumber: number;
  apartmentId: number;
  apartmentNumber: string;
  payerRole: "OWNER" | "TENANT";
  payerName: string;
  payerPhone: string;
  payerEmail: string;
  amount: number;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  description: string;
  monthsCovered: string;
  paymentDate: string;
  createdAt: string;
}

export interface PaymentReportRecord {
  id: number;
  apartmentId: number;
  apartmentNumber: string;
  submittedByUserId: number;
  payerRole: "OWNER" | "TENANT";
  payerName: string;
  chargeId: number | null;
  chargeTitle: string | null;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  referenceNumber: string;
  monthsCovered: string;
  proofFileUrl: string | null;
  notes: string;
  status: PaymentReportStatus;
  reviewedByName: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export interface LedgerTransaction {
  id: number;
  type: "INCOME" | "EXPENSE";
  category: string;
  description: string;
  amount: number;
  transactionDate: string;
  apartmentId: number | null;
  apartmentNumber: string | null;
  vendorId: number | null;
  vendorName: string | null;
  receiptId: number | null;
  receiptNumber: number | null;
  ticketId: number | null;
  paymentMethod: PaymentMethod | null;
  invoiceFileUrl: string | null;
  createdAt: string;
}

export interface VendorPaymentItem {
  id: number;
  transactionDate: string;
  amount: number;
  description: string;
  category: string;
  paymentMethod: PaymentMethod | null;
  invoiceFileUrl: string | null;
}

export interface VendorRecord {
  id: number;
  name: string;
  category: string;
  phone: string;
  email: string;
  monthlyCost: number;
  billingDay: number;
  contractStart: string | null;
  contractEnd: string | null;
  notes: string;
  isActive: boolean;
  ytdPaid?: number;
  totalPaid?: number;
  payments?: VendorPaymentItem[];
}

export interface TicketRecord {
  id: number;
  apartmentId: number | null;
  apartmentNumber: string | null;
  reportedByUserId: number;
  reportedByName: string;
  title: string;
  description: string;
  location: string;
  urgency: TicketUrgency;
  status: TicketStatus;
  photoUrl: string | null;
  vendorId: number | null;
  vendorName: string | null;
  repairCost: number | null;
  invoiceFileUrl: string | null;
  linkedTransactionId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: number;
  title: string;
  category: string;
  visibility: VisibilityScope;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  uploadedByName: string;
  documentDate: string;
  notes: string;
  createdAt: string;
}

export interface NoticeRecord {
  id: number;
  title: string;
  content: string;
  audience: "ALL" | "OWNERS_ONLY";
  isPinned: boolean;
  authorName: string;
  createdAt: string;
  readCount: number;
  totalAudienceCount: number;
  isReadByMe: boolean;
}

export interface PollOption {
  id: number;
  label: string;
  votesCount: number;
}

export interface PollRecord {
  id: number;
  title: string;
  description: string;
  closesAt: string;
  isClosed: boolean;
  createdByName: string;
  createdAt: string;
  options: PollOption[];
  totalVotes: number;
  myVoteOptionId: number | null;
}

export interface WhatsAppLogRecord {
  id: number;
  targetType: "PERSONAL" | "GROUP_RESIDENTS" | "GROUP_OWNERS";
  recipientName: string;
  recipientPhone: string;
  apartmentNumber: string | null;
  message: string;
  sentByName: string;
  createdAt: string;
}
