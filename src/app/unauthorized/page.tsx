import React from "react";
import { ShieldAlert, Lock } from "lucide-react";

export default function UnauthorizedInstancePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f3eee2] p-6">
      <div className="card max-w-md w-full p-8 text-center space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-obsidian-900 text-gold-200 shadow-lg">
          <Lock className="h-8 w-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold text-obsidian-900">
            הפעלת המערכת חסומה בדומיין זה
          </h1>
          <p className="text-sm text-[#546a73] leading-relaxed">
            עותק זה של אפליקציית <strong>&quot;שכנים&quot;</strong> מוגן באמצעות
            נעילת דומיין ורישיון חתום. לא בוצע שום שינוי או מחיקה בנתוני הבניין.
          </p>
        </div>
        <div className="rounded-2xl bg-cream-50 border border-cream-200 p-4 text-xs text-[#425861] flex items-start gap-2.5 text-right">
          <ShieldAlert className="h-4 w-4 text-brand-700 shrink-0 mt-0.5" />
          <div>
            להסדרת רישיון הפעלה או שיוך דומיין מורשה עבור הבניין, יש ליצור קשר עם
            מנהלי המערכת בכתובת{" "}
            <strong dir="ltr">nihul.shchenim@gmail.com</strong>.
          </div>
        </div>
      </div>
    </div>
  );
}
