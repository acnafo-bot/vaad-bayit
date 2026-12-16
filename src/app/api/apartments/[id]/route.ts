import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getApartmentsWithDetails } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const apartmentId = Number(id);

    if (user.role !== "ADMIN" && user.apartmentId !== apartmentId) {
      return NextResponse.json(
        { error: "אין לך הרשאה לצפות בכרטיס דירה זו" },
        { status: 403 }
      );
    }

    const db = await getDb();
    const list = await getApartmentsWithDetails(db, user, apartmentId);
    const apartment = list[0];
    if (!apartment) {
      return NextResponse.json({ error: "הדירה לא נמצאה" }, { status: 404 });
    }

    const [rawCharges, rawReceipts] = await Promise.all([
      db.queryAll<Record<string, unknown>>(
        `SELECT c.*, a.number as apartment_number
         FROM charges c
         JOIN apartments a ON a.id = c.apartment_id
         WHERE c.apartment_id = ?
         ORDER BY c.due_date DESC, c.id DESC`,
        [apartmentId]
      ),
      db.queryAll<Record<string, unknown>>(
        `SELECT r.*, a.number as apartment_number
         FROM receipts r
         JOIN apartments a ON a.id = r.apartment_id
         WHERE r.apartment_id = ?
         ORDER BY r.payment_date DESC, r.id DESC`,
        [apartmentId]
      ),
    ]);

    const filteredCharges = rawCharges.filter((c) => {
      if (user.role === "TENANT") {
        if (String(c.charge_type) !== "REGULAR") return false;
        if (String(c.payer_role) !== "TENANT") return false;
        if (
          c.tenant_id &&
          apartment.activeTenant &&
          Number(c.tenant_id) !== apartment.activeTenant.id
        ) {
          return false;
        }
      }
      return true;
    });

    const filteredReceipts = rawReceipts.filter((r) => {
      if (user.role === "TENANT") {
        return (
          String(r.payer_role) === "TENANT" &&
          String(r.payer_name) === user.fullName
        );
      }
      return true;
    });

    return NextResponse.json({
      apartment,
      charges: filteredCharges.map((c) => ({
        id: Number(c.id),
        apartmentId: Number(c.apartment_id),
        apartmentNumber: String(c.apartment_number),
        chargeType: String(c.charge_type),
        payerRole: String(c.payer_role),
        tenantId: c.tenant_id ? Number(c.tenant_id) : null,
        payerName: String(c.payer_name),
        title: String(c.title),
        billingMonth: c.billing_month ? String(c.billing_month) : null,
        projectId: c.project_id ? Number(c.project_id) : null,
        amount: Number(c.amount),
        paidAmount: Number(c.paid_amount),
        status: String(c.status),
        dueDate: String(c.due_date),
        createdAt: String(c.created_at),
      })),
      receipts: filteredReceipts.map((r) => ({
        id: Number(r.id),
        receiptNumber: Number(r.receipt_number),
        apartmentId: Number(r.apartment_id),
        apartmentNumber: String(r.apartment_number),
        payerRole: String(r.payer_role),
        payerName: String(r.payer_name),
        payerPhone: String(r.payer_phone || ""),
        payerEmail: String(r.payer_email || ""),
        amount: Number(r.amount),
        paymentMethod: String(r.payment_method),
        referenceNumber: String(r.reference_number || ""),
        description: String(r.description),
        monthsCovered: String(r.months_covered || ""),
        paymentDate: String(r.payment_date),
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(["ADMIN", "OWNER"]);
    const { id } = await context.params;
    const apartmentId = Number(id);

    if (user.role === "OWNER" && user.apartmentId !== apartmentId) {
      return NextResponse.json(
        { error: "אין לך הרשאה לערוך דירה זו" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const db = await getDb();

    if (user.role === "ADMIN") {
      await db.execute(
        `UPDATE apartments SET
          floor = COALESCE(?, floor),
          sqm = COALESCE(?, sqm),
          rooms = COALESCE(?, rooms),
          occupancy_type = COALESCE(?, occupancy_type),
          custom_monthly_fee = ?,
          credit_balance = COALESCE(?, credit_balance),
          opening_debt = COALESCE(?, opening_debt)
         WHERE id = ?`,
        [
          body.floor !== undefined ? Number(body.floor) : null,
          body.sqm !== undefined ? Number(body.sqm) : null,
          body.rooms !== undefined ? Number(body.rooms) : null,
          body.occupancyType !== undefined ? String(body.occupancyType) : null,
          body.customMonthlyFee !== undefined &&
          body.customMonthlyFee !== "" &&
          body.customMonthlyFee !== null
            ? Number(body.customMonthlyFee)
            : null,
          body.creditBalance !== undefined ? Number(body.creditBalance) : null,
          body.openingDebt !== undefined ? Number(body.openingDebt) : null,
          apartmentId,
        ]
      );
    }

    if (body.owner) {
      await db.execute(
        `UPDATE owners SET
          full_name = COALESCE(?, full_name),
          phone = COALESCE(?, phone),
          email = COALESCE(?, email),
          alternative_address = COALESCE(?, alternative_address),
          lives_in_building = COALESCE(?, lives_in_building)
         WHERE apartment_id = ?`,
        [
          body.owner.fullName ?? null,
          body.owner.phone ?? null,
          body.owner.email ?? null,
          body.owner.alternativeAddress ?? null,
          body.owner.livesInBuilding !== undefined
            ? body.owner.livesInBuilding
              ? 1
              : 0
            : null,
          apartmentId,
        ]
      );
    }

    if (body.activeTenantUpdate && body.activeTenantUpdate.id) {
      await db.execute(
        `UPDATE tenants SET
          full_name = COALESCE(?, full_name),
          phone = COALESCE(?, phone),
          email = COALESCE(?, email),
          lease_start = COALESCE(?, lease_start),
          lease_end = COALESCE(?, lease_end)
         WHERE id = ? AND apartment_id = ?`,
        [
          body.activeTenantUpdate.fullName ?? null,
          body.activeTenantUpdate.phone ?? null,
          body.activeTenantUpdate.email ?? null,
          body.activeTenantUpdate.leaseStart ?? null,
          body.activeTenantUpdate.leaseEnd ?? null,
          Number(body.activeTenantUpdate.id),
          apartmentId,
        ]
      );
    }

    const updated = (await getApartmentsWithDetails(db, user, apartmentId))[0];
    return NextResponse.json({ apartment: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
