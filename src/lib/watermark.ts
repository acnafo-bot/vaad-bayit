/**
 * Digital Watermarking & Provenance Fingerprint — Shchenim IP Protection
 * Embeds verifiable ownership and tenant/edition markers across headers, HTML metadata, and PDF receipts.
 */

export const SHCHENIM_WATERMARK = {
  owner: "SHCHENIM-IP-2026",
  edition: "ARBA-ARATZOT-37",
  buildChannel: "PROD-PRIMARY",
  // Zero-width invisible marker pattern used in provenance checks
  fingerprintId: "SHCH-WM-AA37-9F4C2A8E",
} as const;

export function getWatermarkHeaderValue(host?: string): string {
  const cleanHost = (host || "local").replace(/[^a-zA-Z0-9.-]/g, "").slice(0, 48);
  return `${SHCHENIM_WATERMARK.fingerprintId};ed=${SHCHENIM_WATERMARK.edition};h=${cleanHost}`;
}

export function getReceiptWatermarkText(receiptNumber: number | string): string {
  return `אימות מקוריות שכנים · ${SHCHENIM_WATERMARK.fingerprintId}-${receiptNumber}`;
}
