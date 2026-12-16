"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";

interface Props {
  compact?: boolean;
  onUpdateTenantClick?: () => void;
}

export function OwnerObligationBanner({ compact, onUpdateTenantClick }: Props) {
  return (
    <div
      className={`rounded-2xl border border-amber-200 bg-amber-50/90 ${
        compact ? "p-3.5" : "p-4"
      } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold text-amber-900">
            הודעת חובת דיווח קבועה לבעלי נכסים
          </p>
          <p className="text-xs sm:text-sm text-amber-800 mt-0.5 leading-relaxed">
            <strong>בעל הנכס מחויב לעדכן את נציגות ועד הבית מראש</strong> על כל
            שינוי בפרטי השוכר, הארכת או סיום חוזה שכירות, או כניסת שוכר חדש —
            על מנת להבטיח שיוך תקין של דמי הוועד והפרדת חובות עבר.
          </p>
        </div>
      </div>
      {onUpdateTenantClick && (
        <button
          type="button"
          onClick={onUpdateTenantClick}
          className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition"
        >
          עדכון / החלפת שוכר
        </button>
      )}
    </div>
  );
}
