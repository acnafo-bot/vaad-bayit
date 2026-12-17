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
      className={`tile-3d border border-gold-400/90 bg-gradient-to-l from-gold-100 via-[#fbf6ea] to-white ${
        compact ? "p-3.5" : "p-4"
      } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-obsidian-900 text-gold-200 shadow-sm">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-extrabold text-obsidian-900">
            הודעת חובת דיווח קבועה לבעלי נכסים
          </p>
          <p className="text-xs sm:text-sm text-[#425861] mt-0.5 leading-relaxed">
            <strong className="text-obsidian-900">בעל הנכס מחויב לעדכן את נציגות ועד הבית מראש</strong> על כל
            שינוי בפרטי השוכר, הארכת או סיום חוזה שכירות, או כניסת שוכר חדש —
            על מנת להבטיח שיוך תקין של דמי הוועד והפרדת חובות עבר.
          </p>
        </div>
      </div>
      {onUpdateTenantClick && (
        <button
          type="button"
          onClick={onUpdateTenantClick}
          className="btn-primary shrink-0 text-xs"
        >
          עדכון / החלפת שוכר
        </button>
      )}
    </div>
  );
}
