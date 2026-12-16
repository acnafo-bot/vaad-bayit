import { DbClient } from "./db";
import { daysUntil, getCurrentYearMonth } from "./format";
import {
  ApartmentSummary,
  BuildingProfile,
  FeeCalculationMode,
  OccupancyType,
  OwnerInfo,
  PaymentMethod,
  SessionUser,
  TenantInfo,
} from "./types";

export async function getBuildingProfile(
  db: DbClient
): Promise<BuildingProfile> {
  const row = (await db.queryOne<Record<string, unknown>>(
    "SELECT * FROM building WHERE id = 1"
  ))!;
  return {
    id: Number(row.id),
    name: String(row.name),
    street: String(row.street),
    streetNumber: String(row.street_number),
    entrance: String(row.entrance || ""),
    city: String(row.city),
    zipCode: String(row.zip_code || ""),
    gush: String(row.gush || ""),
    helka: String(row.helka || ""),
    emergencyPhone: String(row.emergency_phone || ""),
    sharedPropertyNotes: String(row.shared_property_notes || ""),
    floorsCount: Number(row.floors_count),
    apartmentsCount: Number(row.apartments_count),
    bankName: String(row.bank_name || ""),
    bankBranch: String(row.bank_branch || ""),
    bankAccount: String(row.bank_account || ""),
    bankBeneficiary: String(row.bank_beneficiary || ""),
    bitLink: String(row.bit_link || ""),
    payboxLink: String(row.paybox_link || ""),
    creditCardPaymentLink: String(row.credit_card_payment_link || ""),
    creditCardProvider: String(row.credit_card_provider || ""),
    creditCardLast4: String(row.credit_card_last4 || ""),
    creditCardHolder: String(row.credit_card_holder || ""),
    creditCardExpiry: String(row.credit_card_expiry || ""),
    whatsappResidentsGroupName: String(
      row.whatsapp_residents_group_name || "קבוצת דיירים גרים / שוכרים"
    ),
    whatsappResidentsGroupLink: String(row.whatsapp_residents_group_link || ""),
    whatsappOwnersGroupName: String(
      row.whatsapp_owners_group_name || "קבוצת בעלי דירות"
    ),
    whatsappOwnersGroupLink: String(row.whatsapp_owners_group_link || ""),
    inviteCode: String(row.invite_code || "VAAD-37"),
    logoDataUrl: row.logo_data_url ? String(row.logo_data_url) : null,
    signatureDataUrl: row.signature_data_url
      ? String(row.signature_data_url)
      : null,
    feeMode: String(row.fee_mode) as FeeCalculationMode,
    baseMonthlyFee: Number(row.base_monthly_fee),
    ratePerSqm: Number(row.rate_per_sqm),
    openingBalance: Number(row.opening_balance),
    actualBankBalance:
      row.actual_bank_balance !== null && row.actual_bank_balance !== undefined
        ? Number(row.actual_bank_balance)
        : null,
    bankReconciledAt: row.bank_reconciled_at
      ? String(row.bank_reconciled_at)
      : null,
    bankReconciliationNotes: String(row.bank_reconciliation_notes || ""),
    nextReceiptNumber: Number(row.next_receipt_number),
  };
}

export function computeMonthlyFee(
  building: BuildingProfile,
  apt: {
    sqm: number;
    rooms: number;
    floor: number;
    custom_monthly_fee: number | null;
  }
): number {
  if (apt.custom_monthly_fee !== null && apt.custom_monthly_fee !== undefined) {
    return Number(apt.custom_monthly_fee);
  }
  switch (building.feeMode) {
    case "BY_SQM":
      return Math.round(apt.sqm * building.ratePerSqm);
    case "BY_ROOMS":
      return Math.round(building.baseMonthlyFee + (apt.rooms - 3) * 40);
    case "BY_FLOOR":
      return Math.round(building.baseMonthlyFee + (apt.floor - 1) * 20);
    case "UNIFORM":
    default:
      return Math.round(building.baseMonthlyFee);
  }
}

export async function getFundSummary(db: DbClient) {
  const building = await getBuildingProfile(db);
  const currentMonth = getCurrentYearMonth();

  const totals = (await db.queryOne<Record<string, number>>(
    `SELECT
      COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0) AS total_income,
      COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0) AS total_expense,
      COALESCE(SUM(CASE WHEN type = 'INCOME' AND strftime('%Y-%m', transaction_date) = ? THEN amount ELSE 0 END), 0) AS month_income,
      COALESCE(SUM(CASE WHEN type = 'EXPENSE' AND strftime('%Y-%m', transaction_date) = ? THEN amount ELSE 0 END), 0) AS month_expense
     FROM ledger_transactions`,
    [currentMonth, currentMonth]
  )) || {
    total_income: 0,
    total_expense: 0,
    month_income: 0,
    month_expense: 0,
  };

  const regularMonth = (await db.queryOne<Record<string, number>>(
    `SELECT
      COALESCE(SUM(amount), 0) AS expected_regular,
      COALESCE(SUM(paid_amount), 0) AS collected_regular
     FROM charges
     WHERE charge_type = 'REGULAR' AND billing_month = ?`,
    [currentMonth]
  )) || { expected_regular: 0, collected_regular: 0 };

  const systemBalance =
    building.openingBalance +
    Number(totals.total_income) -
    Number(totals.total_expense);

  const bankGap =
    building.actualBankBalance !== null
      ? Math.round((building.actualBankBalance - systemBalance) * 100) / 100
      : null;

  const expectedMonthly = Number(regularMonth.expected_regular);
  const collectedMonthly = Number(regularMonth.collected_regular);
  const collectionPercent =
    expectedMonthly > 0
      ? Math.round((collectedMonthly / expectedMonthly) * 100)
      : 100;

  return {
    openingBalance: building.openingBalance,
    totalIncome: Number(totals.total_income),
    totalExpense: Number(totals.total_expense),
    systemBalance: Math.round(systemBalance * 100) / 100,
    monthIncome: Number(totals.month_income),
    monthExpense: Number(totals.month_expense),
    expectedMonthly,
    collectedMonthly,
    collectionPercent,
    actualBankBalance: building.actualBankBalance,
    bankGap,
    currentMonth,
  };
}

export async function getApartmentsWithDetails(
  db: DbClient,
  viewer: SessionUser,
  onlyApartmentId?: number
): Promise<ApartmentSummary[]> {
  const building = await getBuildingProfile(db);
  const currentMonth = getCurrentYearMonth();

  const [aptRows, ownerRows, tenantRows, chargeRows] = await Promise.all([
    onlyApartmentId
      ? db.queryAll<Record<string, unknown>>(
          "SELECT a.* FROM apartments a WHERE a.id = ? ORDER BY CAST(a.number AS INTEGER), a.number",
          [onlyApartmentId]
        )
      : db.queryAll<Record<string, unknown>>(
          "SELECT a.* FROM apartments a ORDER BY CAST(a.number AS INTEGER), a.number"
        ),
    db.queryAll<Record<string, unknown>>("SELECT * FROM owners"),
    db.queryAll<Record<string, unknown>>(
      "SELECT * FROM tenants ORDER BY is_active DESC, lease_end DESC"
    ),
    db.queryAll<Record<string, unknown>>("SELECT * FROM charges"),
  ]);

  const ownerByApt = new Map<number, OwnerInfo>();
  for (const o of ownerRows) {
    ownerByApt.set(Number(o.apartment_id), {
      id: Number(o.id),
      userId: o.user_id ? Number(o.user_id) : null,
      apartmentId: Number(o.apartment_id),
      fullName: String(o.full_name),
      phone: String(o.phone || ""),
      email: String(o.email || ""),
      alternativeAddress: String(o.alternative_address || ""),
      livesInBuilding: Boolean(o.lives_in_building),
    });
  }

  const tenantsByApt = new Map<number, TenantInfo[]>();
  for (const t of tenantRows) {
    const aptId = Number(t.apartment_id);
    const list = tenantsByApt.get(aptId) || [];
    list.push({
      id: Number(t.id),
      userId: t.user_id ? Number(t.user_id) : null,
      apartmentId: aptId,
      fullName: String(t.full_name),
      phone: String(t.phone || ""),
      email: String(t.email || ""),
      leaseStart: String(t.lease_start),
      leaseEnd: String(t.lease_end),
      isActive: Boolean(t.is_active),
      archivedAt: t.archived_at ? String(t.archived_at) : null,
      archiveReason: t.archive_reason ? String(t.archive_reason) : null,
      openDebt: Number(t.open_debt || 0),
    });
    tenantsByApt.set(aptId, list);
  }

  const chargesByApt = new Map<number, Array<Record<string, unknown>>>();
  for (const c of chargeRows) {
    const aptId = Number(c.apartment_id);
    const list = chargesByApt.get(aptId) || [];
    list.push(c);
    chargesByApt.set(aptId, list);
  }

  return aptRows.map((a) => {
    const aptId = Number(a.id);
    const isAdmin = viewer.role === "ADMIN";
    const isOwnApt = viewer.apartmentId === aptId;
    const isOwnerOfApt = viewer.role === "OWNER" && isOwnApt;
    const isTenantOfApt = viewer.role === "TENANT" && isOwnApt;

    const owner = ownerByApt.get(aptId) || {
      id: 0,
      userId: null,
      apartmentId: aptId,
      fullName: "לא הוזן בעל נכס",
      phone: "",
      email: "",
      alternativeAddress: "",
      livesInBuilding: false,
    };

    const allTenants = tenantsByApt.get(aptId) || [];
    const activeTenant = allTenants.find((t) => t.isActive) || null;
    const archivedTenants = allTenants.filter((t) => !t.isActive);

    const aptCharges = chargesByApt.get(aptId) || [];

    const activeRegularCharges = aptCharges.filter((c) => {
      if (c.charge_type !== "REGULAR") return false;
      if (c.tenant_id && activeTenant && Number(c.tenant_id) !== activeTenant.id) {
        return false;
      }
      return true;
    });

    const regularUnpaid = activeRegularCharges.filter(
      (c) => String(c.status) !== "PAID"
    );
    const regularDebt = regularUnpaid.reduce(
      (sum, c) => sum + (Number(c.amount) - Number(c.paid_amount)),
      0
    );

    const openMonths = regularUnpaid
      .map((c) => (c.billing_month ? String(c.billing_month) : ""))
      .filter(Boolean)
      .sort();

    const capitalCharges = aptCharges.filter(
      (c) => c.charge_type === "CAPITAL" && String(c.status) !== "PAID"
    );
    const capitalDebt = capitalCharges.reduce(
      (sum, c) => sum + (Number(c.amount) - Number(c.paid_amount)),
      0
    );

    const currentMonthCharge = activeRegularCharges.find(
      (c) => String(c.billing_month) === currentMonth
    );
    const hasPastRegularDebt = regularUnpaid.some(
      (c) => c.billing_month && String(c.billing_month) < currentMonth
    );
    const creditBalance = Number(a.credit_balance || 0);

    let currentMonthStatus: "PAID" | "UNPAID" | "PREPAID" | "PAST_DEBT" =
      "PAID";
    if (hasPastRegularDebt) {
      currentMonthStatus = "PAST_DEBT";
    } else if (
      currentMonthCharge &&
      String(currentMonthCharge.status) !== "PAID"
    ) {
      currentMonthStatus = "UNPAID";
    } else if (creditBalance > 0) {
      currentMonthStatus = "PREPAID";
    } else {
      currentMonthStatus = "PAID";
    }

    const computedFee = computeMonthlyFee(building, {
      sqm: Number(a.sqm),
      rooms: Number(a.rooms),
      floor: Number(a.floor),
      custom_monthly_fee:
        a.custom_monthly_fee !== null && a.custom_monthly_fee !== undefined
          ? Number(a.custom_monthly_fee)
          : null,
    });

    const canSeeFullFinancials = isAdmin || isOwnerOfApt;
    const canSeeRegularFinancials = isAdmin || isOwnerOfApt || isTenantOfApt;

    return {
      id: aptId,
      number: String(a.number),
      floor: Number(a.floor),
      sqm: Number(a.sqm),
      rooms: Number(a.rooms),
      occupancyType: String(a.occupancy_type) as OccupancyType,
      customMonthlyFee:
        a.custom_monthly_fee !== null && a.custom_monthly_fee !== undefined
          ? Number(a.custom_monthly_fee)
          : null,
      computedMonthlyFee: computedFee,
      creditBalance: canSeeRegularFinancials ? creditBalance : 0,
      openingDebt: canSeeFullFinancials ? Number(a.opening_debt || 0) : 0,
      owner:
        isAdmin || isOwnApt
          ? owner
          : {
              ...owner,
              email: "",
              alternativeAddress: "",
            },
      activeTenant:
        isAdmin || isOwnApt
          ? activeTenant
          : activeTenant
          ? {
              ...activeTenant,
              email: "",
              openDebt: 0,
            }
          : null,
      archivedTenants: canSeeFullFinancials ? archivedTenants : [],
      currentMonthStatus,
      currentMonthDue: canSeeRegularFinancials
        ? currentMonthCharge
          ? Number(currentMonthCharge.amount) -
            Number(currentMonthCharge.paid_amount)
          : 0
        : undefined,
      regularDebt: canSeeRegularFinancials ? regularDebt : undefined,
      capitalDebt: canSeeFullFinancials ? capitalDebt : undefined,
      totalDebt: canSeeFullFinancials
        ? regularDebt + capitalDebt
        : canSeeRegularFinancials
        ? regularDebt
        : undefined,
      openMonths: canSeeRegularFinancials ? openMonths : undefined,
      leaseDaysRemaining:
        (isAdmin || isOwnApt) && activeTenant
          ? daysUntil(activeTenant.leaseEnd)
          : null,
    };
  });
}

export async function recordPaymentAndGenerateReceipt(
  db: DbClient,
  params: {
    apartmentId: number;
    chargeId?: number | null;
    payerRole: "OWNER" | "TENANT";
    payerName: string;
    payerPhone?: string;
    payerEmail?: string;
    amount: number;
    paymentMethod: PaymentMethod;
    paymentDate: string;
    referenceNumber?: string;
    description: string;
    monthsCovered?: string;
    isPrepayment?: boolean;
    prepaymentMonths?: number;
  }
) {
  const building = await getBuildingProfile(db);
  const receiptNumber = building.nextReceiptNumber;

  let category = "דמי ועד שוטפים";
  if (params.chargeId) {
    const ch = await db.queryOne<{
      charge_type: string;
      amount: number;
      paid_amount: number;
    }>("SELECT charge_type, amount, paid_amount FROM charges WHERE id = ?", [
      params.chargeId,
    ]);
    if (ch) {
      if (ch.charge_type === "CAPITAL") {
        category = "גבייה הונית / פרויקטים";
      }
      const newPaid = Math.min(
        Number(ch.amount),
        Number(ch.paid_amount) + params.amount
      );
      const newStatus =
        newPaid >= Number(ch.amount)
          ? "PAID"
          : newPaid > 0
          ? "PARTIAL"
          : "UNPAID";
      await db.execute(
        "UPDATE charges SET paid_amount = ?, status = ? WHERE id = ?",
        [newPaid, newStatus, params.chargeId]
      );
    }
  } else if (params.isPrepayment) {
    const unpaidRegular = await db.queryAll<{
      id: number;
      amount: number;
      paid_amount: number;
    }>(
      `SELECT id, amount, paid_amount FROM charges
       WHERE apartment_id = ? AND charge_type = 'REGULAR' AND status != 'PAID'
       ORDER BY billing_month ASC`,
      [params.apartmentId]
    );

    let remaining = params.amount;
    for (const ch of unpaidRegular) {
      if (remaining <= 0) break;
      const owed = Number(ch.amount) - Number(ch.paid_amount);
      const applied = Math.min(owed, remaining);
      const newPaid = Number(ch.paid_amount) + applied;
      const newStatus = newPaid >= Number(ch.amount) ? "PAID" : "PARTIAL";
      await db.execute(
        "UPDATE charges SET paid_amount = ?, status = ? WHERE id = ?",
        [newPaid, newStatus, Number(ch.id)]
      );
      remaining -= applied;
    }

    if (remaining > 0) {
      await db.execute(
        "UPDATE apartments SET credit_balance = credit_balance + ? WHERE id = ?",
        [remaining, params.apartmentId]
      );
    }
  } else {
    const unpaid = await db.queryAll<{
      id: number;
      charge_type: string;
      amount: number;
      paid_amount: number;
    }>(
      `SELECT id, charge_type, amount, paid_amount FROM charges
       WHERE apartment_id = ? AND payer_role = ? AND status != 'PAID'
       ORDER BY due_date ASC`,
      [params.apartmentId, params.payerRole]
    );

    let remaining = params.amount;
    for (const ch of unpaid) {
      if (remaining <= 0) break;
      if (ch.charge_type === "CAPITAL") category = "גבייה הונית / פרויקטים";
      const owed = Number(ch.amount) - Number(ch.paid_amount);
      const applied = Math.min(owed, remaining);
      const newPaid = Number(ch.paid_amount) + applied;
      const newStatus = newPaid >= Number(ch.amount) ? "PAID" : "PARTIAL";
      await db.execute(
        "UPDATE charges SET paid_amount = ?, status = ? WHERE id = ?",
        [newPaid, newStatus, Number(ch.id)]
      );
      remaining -= applied;
    }
    if (remaining > 0) {
      await db.execute(
        "UPDATE apartments SET credit_balance = credit_balance + ? WHERE id = ?",
        [remaining, params.apartmentId]
      );
    }
  }

  const receiptRes = await db.execute(
    `INSERT INTO receipts (
      receipt_number, apartment_id, payer_role, payer_name, payer_phone, payer_email,
      amount, payment_method, reference_number, description, months_covered, payment_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      receiptNumber,
      params.apartmentId,
      params.payerRole,
      params.payerName,
      params.payerPhone || "",
      params.payerEmail || "",
      params.amount,
      params.paymentMethod,
      params.referenceNumber || "",
      params.description,
      params.monthsCovered || "",
      params.paymentDate,
    ]
  );
  const receiptId = receiptRes.lastInsertRowid;

  await db.execute(
    "UPDATE building SET next_receipt_number = next_receipt_number + 1 WHERE id = 1"
  );

  const aptRow = await db.queryOne<{ number: string }>(
    "SELECT number FROM apartments WHERE id = ?",
    [params.apartmentId]
  );

  await db.execute(
    `INSERT INTO ledger_transactions (
      type, category, description, amount, transaction_date,
      apartment_id, receipt_id, payment_method
    ) VALUES ('INCOME', ?, ?, ?, ?, ?, ?, ?)`,
    [
      category,
      `${params.description} — דירה ${aptRow?.number || ""} (${params.payerName})`,
      params.amount,
      params.paymentDate,
      params.apartmentId,
      receiptId,
      params.paymentMethod,
    ]
  );

  return { receiptId, receiptNumber };
}
