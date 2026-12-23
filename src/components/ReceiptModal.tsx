"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Mail,
  MessageCircle,
  Printer,
  X,
  CheckCircle2,
} from "lucide-react";
import { BuildingProfile, ReceiptRecord } from "@/lib/types";
import {
  buildWhatsAppLink,
  formatCurrency,
  formatDate,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";
import { getReceiptWatermarkText } from "@/lib/watermark";

interface ReceiptModalProps {
  receiptId: number | null;
  onClose: () => void;
}

export function ReceiptModal({ receiptId, onClose }: ReceiptModalProps) {
  const [receipt, setReceipt] = useState<ReceiptRecord | null>(null);
  const [building, setBuilding] = useState<BuildingProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const receiptRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!receiptId) return;
    setLoading(true);
    fetch(`/api/receipts/${receiptId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.receipt) {
          setReceipt(data.receipt);
          setBuilding(data.building);
        }
      })
      .finally(() => setLoading(false));
  }, [receiptId]);

  if (!receiptId) return null;

  const handleDownloadPdf = async () => {
    if (!receiptRef.current || !receipt) return;
    setDownloading(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const imgWidth = pdfWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      pdf.addImage(imgData, "PNG", 10, 12, imgWidth, imgHeight);
      pdf.save(`kabala-${receipt.receiptNumber}.pdf`);
    } catch (err) {
      console.error("PDF generation error:", err);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  const whatsappText =
    receipt && building
      ? `שלום ${receipt.payerName},\nמצורפים פרטי קבלה פנימית מס׳ #${receipt.receiptNumber} מוועד הבית ${building.name}:\nדירה: ${receipt.apartmentNumber}\nסכום ששולם: ${formatCurrency(receipt.amount)}\nעבור: ${receipt.description}\nאמצעי תשלום: ${PAYMENT_METHOD_LABELS[receipt.paymentMethod]}\nתאריך תשלום: ${formatDate(receipt.paymentDate)}\nתודה רבה, נציגות ועד הבית.`
      : "";

  const mailtoLink =
    receipt && building
      ? `mailto:${encodeURIComponent(receipt.payerEmail || "")}?subject=${encodeURIComponent(
          `קבלה פנימית מס׳ #${receipt.receiptNumber} — ${building.name}`
        )}&body=${encodeURIComponent(whatsappText)}`
      : "#";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden my-auto">
        {/* Action bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span className="font-bold text-slate-800 text-sm">
              {receipt ? `קבלה פנימית #${receipt.receiptNumber}` : "טוען קבלה..."}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading || !receipt}
              className="btn-primary py-1.5 px-3 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? "מייצא PDF..." : "הורד PDF"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!receipt}
              className="btn-secondary py-1.5 px-3 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              הדפס
            </button>
            {receipt && receipt.payerPhone && (
              <a
                href={buildWhatsAppLink(receipt.payerPhone, whatsappText)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 transition"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                וואטסאפ
              </a>
            )}
            {receipt && (
              <a
                href={mailtoLink}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                <Mail className="h-3.5 w-3.5" />
                מייל
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 transition"
              aria-label="סגור"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Body — explicit hex colors for rock-solid html2canvas PDF rendering */}
        <div className="p-4 sm:p-6 bg-slate-100/70 max-h-[80vh] overflow-y-auto">
          {loading || !receipt || !building ? (
            <div className="py-16 text-center text-sm text-slate-500">
              טוען את נתוני הקבלה...
            </div>
          ) : (
            <div
              id="printable-receipt"
              ref={receiptRef}
              dir="rtl"
              style={{
                backgroundColor: "#ffffff",
                color: "#1e293b",
                border: "1px solid #e2e8f0",
                borderRadius: "16px",
                padding: "32px",
                fontFamily: "Heebo, Assistant, Arial, sans-serif",
              }}
            >
              {/* Header */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  borderBottom: "2px solid #5c7f2e",
                  paddingBottom: "20px",
                  marginBottom: "24px",
                  gap: "16px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      building.logoDataUrl &&
                      !building.logoDataUrl.startsWith("data:image/svg+xml")
                        ? building.logoDataUrl
                        : "/building-logo.jpg"
                    }
                    alt="לוגו הבניין"
                    style={{
                      width: "64px",
                      height: "64px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "2px solid #cee0b0",
                    }}
                  />
                  <div>
                    <div
                      style={{
                        fontSize: "20px",
                        fontWeight: 800,
                        color: "#0f172a",
                      }}
                    >
                      {building.name}
                    </div>
                    <div style={{ fontSize: "13px", color: "#475569", marginTop: "2px" }}>
                      רחוב {building.street} {building.streetNumber}, {building.city}
                    </div>
                    <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
                      מוטב: {building.bankBeneficiary} | {building.bankName} סניף{" "}
                      {building.bankBranch} חשבון {building.bankAccount}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: "left" }}>
                  <div
                    style={{
                      display: "inline-block",
                      backgroundColor: "#e6efd6",
                      color: "#3b5120",
                      fontWeight: 700,
                      fontSize: "13px",
                      padding: "4px 12px",
                      borderRadius: "8px",
                    }}
                  >
                    קבלה פנימית (מקור)
                  </div>
                  <div
                    style={{
                      fontSize: "22px",
                      fontWeight: 800,
                      color: "#5c7f2e",
                      marginTop: "6px",
                    }}
                  >
                    מס׳ #{receipt.receiptNumber}
                  </div>
                  <div style={{ fontSize: "12px", color: "#64748b" }}>
                    תאריך הפקה: {formatDate(receipt.paymentDate)}
                  </div>
                </div>
              </div>

              {/* Payer Details */}
              <div
                style={{
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "12px",
                  padding: "16px",
                  marginBottom: "20px",
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                }}
              >
                <div>
                  <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                    נתקבל מאת (המשלם בפועל):
                  </div>
                  <div style={{ fontSize: "16px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                    {receipt.payerName}
                  </div>
                  <div style={{ fontSize: "12px", color: "#475569", marginTop: "2px" }}>
                    סטטוס משלם:{" "}
                    <strong>
                      {receipt.payerRole === "TENANT" ? "שוכר" : "בעל נכס"}
                    </strong>{" "}
                    | דירה מס׳ {receipt.apartmentNumber}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                    פרטי תשלום:
                  </div>
                  <div style={{ fontSize: "13px", color: "#334155", marginTop: "4px" }}>
                    אמצעי תשלום:{" "}
                    <strong>{PAYMENT_METHOD_LABELS[receipt.paymentMethod]}</strong>
                  </div>
                  {receipt.referenceNumber && (
                    <div style={{ fontSize: "12px", color: "#475569", marginTop: "2px" }}>
                      אסמכתא: {receipt.referenceNumber}
                    </div>
                  )}
                  <div style={{ fontSize: "12px", color: "#475569", marginTop: "2px" }}>
                    תאריך תשלום: {formatDate(receipt.paymentDate)}
                  </div>
                </div>
              </div>

              {/* Breakdown Table */}
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  marginBottom: "24px",
                  fontSize: "13px",
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: "#f1f5f9", color: "#334155" }}>
                    <th style={{ textAlign: "right", padding: "10px 12px", borderBottom: "1px solid #cbd5e1" }}>
                      פירוט החיוב
                    </th>
                    <th style={{ textAlign: "right", padding: "10px 12px", borderBottom: "1px solid #cbd5e1" }}>
                      תקופה / חודשים
                    </th>
                    <th style={{ textAlign: "left", padding: "10px 12px", borderBottom: "1px solid #cbd5e1" }}>
                      סכום
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: "12px", borderBottom: "1px solid #e2e8f0", fontWeight: 500 }}>
                      {receipt.description}
                    </td>
                    <td style={{ padding: "12px", borderBottom: "1px solid #e2e8f0", color: "#475569" }}>
                      {receipt.monthsCovered || "תשלום ועד בית"}
                    </td>
                    <td style={{ padding: "12px", borderBottom: "1px solid #e2e8f0", textAlign: "left", fontWeight: 700 }}>
                      {formatCurrency(receipt.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Total & Signature */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-end",
                  gap: "16px",
                  paddingTop: "12px",
                  borderTop: "1px dashed #cbd5e1",
                }}
              >
                <div>
                  <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px" }}>
                    חתימת נציגות ועד הבית:
                  </div>
                  {building.signatureDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={building.signatureDataUrl}
                      alt="חתימת הוועד"
                      style={{ height: "48px", maxWidth: "170px", objectFit: "contain" }}
                    />
                  ) : (
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#334155" }}>
                      נציגות ועד הבית — {building.name}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    backgroundColor: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "12px",
                    padding: "12px 20px",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontSize: "11px", color: "#15803d", fontWeight: 600 }}>
                    סה״כ שולם:
                  </div>
                  <div style={{ fontSize: "24px", fontWeight: 800, color: "#166534" }}>
                    {formatCurrency(receipt.amount)}
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: "24px",
                  fontSize: "11px",
                  color: "#94a3b8",
                  textAlign: "center",
                }}
              >
                קבלה זו הופקה באופן ממוחשב על ידי מערכת ועדית לניהול הבית המשותף •{" "}
                {building.name}
                <div style={{ fontSize: "9px", color: "#cbd5e1", marginTop: "4px" }}>
                  {getReceiptWatermarkText(receipt.receiptNumber)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
