import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { computeMonthlyFee, getBuildingProfile } from "@/lib/finance";
import { formatMonthHebrew } from "@/lib/format";
import { handleApiError } from "@/lib/api-helpers";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const db = await getDb();
    const url = new URL(req.url);
    const typeFilter = url.searchParams.get("type");
    const apartmentIdParam = url.searchParams.get("apartmentId");

    let sql = `
      SELECT c.*, a.number as apartment_number
      FROM charges c
      JOIN apartments a ON a.id = c.apartment_id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (user.role === "ADMIN") {
      if (apartmentIdParam) {
        sql += " AND c.apartment_id = ?";
        params.push(Number(apartmentIdParam));
      }
    } else if (user.role === "OWNER") {
      sql += " AND c.apartment_id = ?";
      params.push(user.apartmentId || -1);
    } else {
      const activeTenant = await db.queryOne<{ id: number }>(
        "SELECT id FROM tenants WHERE user_id = ? AND is_active = 1 LIMIT 1",
        [user.id]
      );
      sql +=
        " AND c.apartment_id = ? AND c.charge_type = 'REGULAR' AND c.payer_role = 'TENANT'";
      params.push(user.apartmentId || -1);
      if (activeTenant) {
        sql += " AND (c.tenant_id = ? OR c.tenant_id IS NULL)";
        params.push(Number(activeTenant.id));
      }
    }

    if (typeFilter) {
      sql += " AND c.charge_type = ?";
      params.push(typeFilter);
    }

    sql += " ORDER BY c.due_date DESC, CAST(a.number AS INTEGER) ASC";
    const rows = await db.queryAll<Record<string, unknown>>(sql, params);

    let projects: Array<Record<string, unknown>> = [];
    if (user.role !== "TENANT") {
      const pRows = await db.queryAll<Record<string, unknown>>(
        `SELECT p.*,
          (SELECT COALESCE(SUM(paid_amount), 0) FROM charges WHERE project_id = p.id) as collected_amount,
          (SELECT COUNT(*) FROM charges WHERE project_id = p.id) as apartments_count
         FROM capital_projects p
         ORDER BY p.created_at DESC`
      );
      projects = pRows.map((p) => ({
        id: Number(p.id),
        title: String(p.title),
        description: String(p.description || ""),
        totalAmount: Number(p.total_amount),
        splitMode: String(p.split_mode),
        dueDate: String(p.due_date),
        createdAt: String(p.created_at),
        collectedAmount: Number(p.collected_amount || 0),
        apartmentsCount: Number(p.apartments_count || 0),
      }));
    }

    return NextResponse.json({
      charges: rows.map((c) => ({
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
      projects,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const body = await req.json();
    const action = String(body.action || "");
    const db = await getDb();
    const building = await getBuildingProfile(db);

    if (action === "GENERATE_MONTHLY") {
      const billingMonth = String(body.billingMonth || "").trim();
      if (!/^\d{4}-\d{2}$/.test(billingMonth)) {
        return NextResponse.json(
          { error: "יש לבחור חודש תקין (YYYY-MM)" },
          { status: 400 }
        );
      }

      const apartments = await db.queryAll<Record<string, unknown>>(
        "SELECT * FROM apartments"
      );
      let createdCount = 0;

      for (const a of apartments) {
        const aptId = Number(a.id);
        const exists = await db.queryOne(
          "SELECT id FROM charges WHERE apartment_id = ? AND charge_type = 'REGULAR' AND billing_month = ?",
          [aptId, billingMonth]
        );
        if (exists) continue;

        const fee = computeMonthlyFee(building, {
          sqm: Number(a.sqm),
          rooms: Number(a.rooms),
          floor: Number(a.floor),
          custom_monthly_fee:
            a.custom_monthly_fee !== null && a.custom_monthly_fee !== undefined
              ? Number(a.custom_monthly_fee)
              : null,
        });

        const activeTenant = await db.queryOne<{ id: number; full_name: string }>(
          "SELECT id, full_name FROM tenants WHERE apartment_id = ? AND is_active = 1 LIMIT 1",
          [aptId]
        );
        const owner = await db.queryOne<{ full_name: string }>(
          "SELECT full_name FROM owners WHERE apartment_id = ? LIMIT 1",
          [aptId]
        );

        const payerRole = activeTenant ? "TENANT" : "OWNER";
        const payerName = activeTenant
          ? String(activeTenant.full_name)
          : String(owner?.full_name || "בעל נכס");
        const tenantId = activeTenant ? Number(activeTenant.id) : null;

        const credit = Number(a.credit_balance || 0);
        const creditUsed = Math.min(credit, fee);
        const status =
          creditUsed >= fee ? "PAID" : creditUsed > 0 ? "PARTIAL" : "UNPAID";

        if (creditUsed > 0) {
          await db.execute(
            "UPDATE apartments SET credit_balance = credit_balance - ? WHERE id = ?",
            [creditUsed, aptId]
          );
        }

        await db.execute(
          `INSERT INTO charges (
            apartment_id, charge_type, payer_role, tenant_id, payer_name, title,
            billing_month, amount, paid_amount, status, due_date
          ) VALUES (?, 'REGULAR', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            aptId,
            payerRole,
            tenantId,
            payerName,
            `דמי ועד שוטפים — ${formatMonthHebrew(billingMonth)}`,
            billingMonth,
            fee,
            creditUsed,
            status,
            `${billingMonth}-10`,
          ]
        );
        createdCount++;
      }

      return NextResponse.json({
        createdCount,
        message:
          createdCount > 0
            ? `נוצרו ${createdCount} חיובים חודשיים עבור ${formatMonthHebrew(billingMonth)} (כולל קיזוז אוטומטי מיתרות זכות מראש).`
            : `כל החיובים לחודש ${formatMonthHebrew(billingMonth)} כבר קיימים במערכת.`,
      });
    }

    if (action === "CREATE_CAPITAL_PROJECT") {
      const title = String(body.title || "").trim();
      const description = String(body.description || "").trim();
      const totalAmount = Number(body.totalAmount || 0);
      const splitMode = body.splitMode === "BY_SQM" ? "BY_SQM" : "EQUAL";
      const dueDate = String(
        body.dueDate || new Date().toISOString().slice(0, 10)
      );

      if (!title || totalAmount <= 0) {
        return NextResponse.json(
          { error: "יש להזין שם פרויקט וסכום גבייה כולל חיובי" },
          { status: 400 }
        );
      }

      const pRes = await db.execute(
        `INSERT INTO capital_projects (title, description, total_amount, split_mode, due_date)
         VALUES (?, ?, ?, ?, ?)`,
        [title, description, totalAmount, splitMode, dueDate]
      );
      const projectId = pRes.lastInsertRowid;

      const apartments = await db.queryAll<{ id: number; sqm: number }>(
        "SELECT id, sqm FROM apartments"
      );
      const totalSqm = apartments.reduce((s, a) => s + Number(a.sqm), 0) || 1;

      for (const a of apartments) {
        const owner = await db.queryOne<{ full_name: string }>(
          "SELECT full_name FROM owners WHERE apartment_id = ? LIMIT 1",
          [Number(a.id)]
        );

        const share =
          splitMode === "BY_SQM"
            ? Math.round((totalAmount * Number(a.sqm)) / totalSqm)
            : Math.round((totalAmount / apartments.length) * 100) / 100;

        await db.execute(
          `INSERT INTO charges (
            apartment_id, charge_type, payer_role, tenant_id, payer_name, title,
            project_id, amount, paid_amount, status, due_date
          ) VALUES (?, 'CAPITAL', 'OWNER', NULL, ?, ?, ?, ?, 0, 'UNPAID', ?)`,
          [
            Number(a.id),
            String(owner?.full_name || "בעל נכס"),
            title,
            projectId,
            share,
            dueDate,
          ]
        );
      }

      return NextResponse.json(
        {
          projectId,
          message: `פרויקט "${title}" נוצר בהצלחה וחולק אוטומטית בין ${apartments.length} בעלי הנכסים.`,
        },
        { status: 201 }
      );
    }

    if (action === "ADD_OPENING_DEBT") {
      const apartmentId = Number(body.apartmentId);
      const payerRole = body.payerRole === "TENANT" ? "TENANT" : "OWNER";
      const amount = Number(body.amount || 0);
      const title = String(body.title || "יתרת חוב פתיחה / חוב עבר").trim();
      if (!apartmentId || amount <= 0) {
        return NextResponse.json(
          { error: "יש לבחור דירה וסכום תקין" },
          { status: 400 }
        );
      }
      const owner = await db.queryOne<{ full_name: string }>(
        "SELECT full_name FROM owners WHERE apartment_id = ?",
        [apartmentId]
      );
      const tenant = await db.queryOne<{ id: number; full_name: string }>(
        "SELECT id, full_name FROM tenants WHERE apartment_id = ? AND is_active = 1",
        [apartmentId]
      );

      const payerName =
        payerRole === "TENANT" && tenant
          ? String(tenant.full_name)
          : String(owner?.full_name || "בעל נכס");

      await db.execute(
        `INSERT INTO charges (
          apartment_id, charge_type, payer_role, tenant_id, payer_name, title,
          amount, paid_amount, status, due_date
        ) VALUES (?, 'OPENING_DEBT', ?, ?, ?, ?, ?, 0, 'UNPAID', date('now'))`,
        [
          apartmentId,
          payerRole,
          payerRole === "TENANT" && tenant ? Number(tenant.id) : null,
          payerName,
          title,
          amount,
        ]
      );
      await db.execute(
        "UPDATE apartments SET opening_debt = opening_debt + ? WHERE id = ?",
        [amount, apartmentId]
      );

      return NextResponse.json(
        { ok: true, message: "יתרת החוב נרשמה בהצלחה." },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: "פעולה לא מזוהה" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const body = await req.json();
    const action = String(body.action || "");
    const db = await getDb();

    if (action === "UPDATE_CAPITAL_PROJECT") {
      const projectId = Number(body.projectId);
      const title = String(body.title || "").trim();
      const description = String(body.description || "").trim();
      const totalAmount = Number(body.totalAmount || 0);
      const splitMode = body.splitMode === "BY_SQM" ? "BY_SQM" : "EQUAL";
      const dueDate = String(
        body.dueDate || new Date().toISOString().slice(0, 10)
      );

      if (!projectId || !title || totalAmount <= 0) {
        return NextResponse.json(
          { error: "יש להזין שם פרויקט וסכום כולל חיובי" },
          { status: 400 }
        );
      }

      await db.execute(
        `UPDATE capital_projects
         SET title = ?, description = ?, total_amount = ?, split_mode = ?, due_date = ?
         WHERE id = ?`,
        [title, description, totalAmount, splitMode, dueDate, projectId]
      );

      const projectCharges = await db.queryAll<{
        id: number;
        apartment_id: number;
        paid_amount: number;
        sqm: number;
      }>(
        `SELECT c.id, c.apartment_id, c.paid_amount, a.sqm
         FROM charges c
         JOIN apartments a ON a.id = c.apartment_id
         WHERE c.project_id = ?`,
        [projectId]
      );

      const totalSqm =
        projectCharges.reduce((s, r) => s + Number(r.sqm || 90), 0) || 1;
      const count = projectCharges.length || 1;

      for (const ch of projectCharges) {
        const share =
          splitMode === "BY_SQM"
            ? Math.round((totalAmount * Number(ch.sqm || 90)) / totalSqm)
            : Math.round((totalAmount / count) * 100) / 100;
        const paid = Number(ch.paid_amount || 0);
        const status =
          paid >= share ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID";

        await db.execute(
          `UPDATE charges
           SET title = ?, amount = ?, status = ?, due_date = ?
           WHERE id = ?`,
          [title, share, status, dueDate, Number(ch.id)]
        );
      }

      return NextResponse.json({
        ok: true,
        message: `פרויקט "${title}" עודכן בהצלחה וכל חלקי בעלי הנכסים חושבו מחדש.`,
      });
    }

    if (action === "UPDATE_CHARGE") {
      const chargeId = Number(body.chargeId);
      const amount = Number(body.amount || 0);
      const title = String(body.title || "").trim();
      const dueDate = String(body.dueDate || "");

      if (!chargeId || amount <= 0 || !title) {
        return NextResponse.json(
          { error: "יש להזין תיאור וסכום חיובי לחיוב" },
          { status: 400 }
        );
      }

      const existing = await db.queryOne<{ paid_amount: number }>(
        "SELECT paid_amount FROM charges WHERE id = ?",
        [chargeId]
      );
      if (!existing) {
        return NextResponse.json({ error: "החיוב לא נמצא" }, { status: 404 });
      }
      const paid = Number(existing.paid_amount || 0);
      const status = paid >= amount ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID";

      await db.execute(
        `UPDATE charges
         SET title = ?, amount = ?, status = ?, due_date = COALESCE(NULLIF(?, ''), due_date)
         WHERE id = ?`,
        [title, amount, status, dueDate, chargeId]
      );

      return NextResponse.json({ ok: true, message: "החיוב עודכן בהצלחה." });
    }

    return NextResponse.json({ error: "פעולה לא מזוהה" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireUser(["ADMIN"]);
    const url = new URL(req.url);
    const projectId = url.searchParams.get("projectId");
    const chargeId = url.searchParams.get("chargeId");
    const db = await getDb();

    if (projectId) {
      const pid = Number(projectId);
      await db.execute("DELETE FROM charges WHERE project_id = ?", [pid]);
      await db.execute("DELETE FROM capital_projects WHERE id = ?", [pid]);
      return NextResponse.json({
        ok: true,
        message: "פרויקט הגבייה ההונית וכל חיוביו בוטלו בהצלחה.",
      });
    }

    if (chargeId) {
      const cid = Number(chargeId);
      await db.execute("DELETE FROM charges WHERE id = ?", [cid]);
      return NextResponse.json({
        ok: true,
        message: "החיוב בוטל ונמחק בהצלחה.",
      });
    }

    return NextResponse.json({ error: "מזהה חסר" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
