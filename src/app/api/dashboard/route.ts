import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  getApartmentsWithDetails,
  getBuildingProfile,
  getFundSummary,
} from "@/lib/finance";
import { daysUntil } from "@/lib/format";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const user = await requireUser();
    const db = await getDb();
    const [building, fund, apartments] = await Promise.all([
      getBuildingProfile(db),
      getFundSummary(db),
      getApartmentsWithDetails(db, user),
    ]);

    const expiringLeases = apartments
      .filter((a) => {
        if (!a.activeTenant) return false;
        if (user.role !== "ADMIN" && a.id !== user.apartmentId) return false;
        const days = daysUntil(a.activeTenant.leaseEnd);
        return days !== null && days <= 35;
      })
      .map((a) => ({
        apartmentId: a.id,
        apartmentNumber: a.number,
        tenantName: a.activeTenant!.fullName,
        ownerName: a.owner.fullName,
        leaseEnd: a.activeTenant!.leaseEnd,
        daysRemaining: daysUntil(a.activeTenant!.leaseEnd) ?? 0,
      }));

    const noticeFilter =
      user.role === "TENANT" ? "WHERE n.audience = 'ALL'" : "";

    const [openTickets, vendors, pendingReports, unreadNoticesRow] =
      await Promise.all([
        db.queryAll<Record<string, unknown>>(
          `SELECT t.id, t.title, t.location, t.urgency, t.status, t.created_at, a.number as apartment_number
           FROM tickets t
           LEFT JOIN apartments a ON a.id = t.apartment_id
           WHERE t.status != 'RESOLVED'
           ORDER BY CASE t.urgency WHEN 'URGENT' THEN 1 WHEN 'HIGH' THEN 2 WHEN 'MEDIUM' THEN 3 ELSE 4 END, t.created_at DESC
           LIMIT 6`
        ),
        db.queryAll<Record<string, unknown>>(
          "SELECT * FROM vendors WHERE is_active = 1 ORDER BY billing_day ASC"
        ),
        user.role === "ADMIN"
          ? db.queryAll<Record<string, unknown>>(
              `SELECT pr.id, pr.amount, pr.payer_name, pr.payer_role, pr.payment_method, pr.payment_date, a.number as apartment_number
               FROM payment_reports pr
               JOIN apartments a ON a.id = pr.apartment_id
               WHERE pr.status = 'PENDING'
               ORDER BY pr.created_at DESC`
            )
          : db.queryAll<Record<string, unknown>>(
              `SELECT pr.id, pr.amount, pr.payer_name, pr.payer_role, pr.payment_method, pr.payment_date, a.number as apartment_number
               FROM payment_reports pr
               JOIN apartments a ON a.id = pr.apartment_id
               WHERE pr.status = 'PENDING' AND pr.submitted_by_user_id = ?
               ORDER BY pr.created_at DESC`,
              [user.id]
            ),
        db.queryOne<{ c: number }>(
          `SELECT COUNT(*) as c FROM notices n
           ${noticeFilter}
           ${noticeFilter ? "AND" : "WHERE"} NOT EXISTS (
             SELECT 1 FROM notice_reads nr WHERE nr.notice_id = n.id AND nr.user_id = ?
           )`,
          [user.id]
        ),
      ]);

    const vendorReminders = vendors.map((v) => ({
      id: Number(v.id),
      name: String(v.name),
      category: String(v.category),
      monthlyCost: Number(v.monthly_cost),
      billingDay: Number(v.billing_day),
      contractEnd: v.contract_end ? String(v.contract_end) : null,
      contractDaysLeft: daysUntil(v.contract_end ? String(v.contract_end) : null),
    }));

    const myApartment =
      user.apartmentId !== null
        ? apartments.find((a) => a.id === user.apartmentId) || null
        : null;

    return NextResponse.json({
      user,
      building,
      fund,
      apartments:
        user.role === "ADMIN"
          ? apartments
          : apartments.map((a) => ({
              ...a,
              regularDebt: a.id === user.apartmentId ? a.regularDebt : undefined,
              capitalDebt:
                a.id === user.apartmentId && user.role === "OWNER"
                  ? a.capitalDebt
                  : undefined,
              totalDebt: a.id === user.apartmentId ? a.totalDebt : undefined,
            })),
      myApartment,
      alerts: {
        expiringLeases,
        openTickets: openTickets.map((t) => ({
          id: Number(t.id),
          title: String(t.title),
          location: String(t.location),
          urgency: String(t.urgency),
          status: String(t.status),
          apartmentNumber: t.apartment_number ? String(t.apartment_number) : null,
          createdAt: String(t.created_at),
        })),
        vendorReminders:
          user.role === "ADMIN" ? vendorReminders : vendorReminders.slice(0, 4),
        pendingReports: pendingReports.map((r) => ({
          id: Number(r.id),
          amount: Number(r.amount),
          payerName: String(r.payer_name),
          payerRole: String(r.payer_role),
          paymentMethod: String(r.payment_method),
          paymentDate: String(r.payment_date),
          apartmentNumber: String(r.apartment_number),
        })),
        unreadNoticesCount: Number(unreadNoticesRow?.c || 0),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
