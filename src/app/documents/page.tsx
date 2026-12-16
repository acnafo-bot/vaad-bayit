"use client";

import React, { useEffect, useState } from "react";
import {
  Download,
  FileText,
  Lock,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { DocumentRecord, SessionUser } from "@/lib/types";
import { DOCUMENT_CATEGORIES, formatDate } from "@/lib/format";

function DocumentsContent({ user }: { user: SessionUser }) {
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState("ALL");
  const [showUpload, setShowUpload] = useState(false);

  const [form, setForm] = useState({
    title: "",
    category: DOCUMENT_CATEGORIES[0],
    visibility: "ALL",
    documentDate: new Date().toISOString().slice(0, 10),
    notes: "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = () => {
    setLoading(true);
    fetch("/api/documents")
      .then((r) => r.json())
      .then((d) => setDocs(d.documents || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      alert("יש לבחור קובץ להעלאה");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("category", form.category);
      fd.append("visibility", form.visibility);
      fd.append("documentDate", form.documentDate);
      fd.append("notes", form.notes);
      fd.append("file", file);

      const res = await fetch("/api/documents", { method: "POST", body: fd });
      if (res.ok) {
        setShowUpload(false);
        setForm({
          title: "",
          category: DOCUMENT_CATEGORIES[0],
          visibility: "ALL",
          documentDate: new Date().toISOString().slice(0, 10),
          notes: "",
        });
        setFile(null);
        load();
      } else {
        const d = await res.json();
        alert(d.error || "שגיאה בהעלאת המסמך");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("למחוק מסמך זה מהארכיון?")) return;
    await fetch(`/api/documents?id=${id}`, { method: "DELETE" });
    load();
  };

  const visibleDocs = docs.filter(
    (d) => filterCat === "ALL" || d.category === filterCat
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            ארכיון מסמכים ופרוטוקולים
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            פרוטוקולים, תקנון הבית המשותף, פוליסות ביטוח, אישורי תקינות ודוחות כספיים — מופרדים לפי הרשאות צפייה
          </p>
        </div>
        {user.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="btn-primary text-xs"
          >
            <Plus className="h-4 w-4" />
            העלה מסמך לארכיון
          </button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterCat("ALL")}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
            filterCat === "ALL"
              ? "bg-brand-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          הכול ({docs.length})
        </button>
        {DOCUMENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              filterCat === cat
                ? "bg-brand-600 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">טוען מסמכים...</div>
      ) : visibleDocs.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-400">
          אין מסמכים בקטגוריה זו.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleDocs.map((d) => (
            <div
              key={d.id}
              className="card p-5 flex flex-col justify-between gap-3 hover:border-brand-300 transition"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-brand-700">
                        {d.category}
                      </div>
                      <h3 className="font-bold text-slate-900 text-sm">{d.title}</h3>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold shrink-0 ${
                      d.visibility === "OWNERS_ONLY"
                        ? "bg-indigo-100 text-indigo-800"
                        : d.visibility === "ADMIN_ONLY"
                        ? "bg-slate-200 text-slate-700"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {d.visibility === "ALL" ? (
                      <>
                        <Users className="h-3 w-3" /> כלל הדיירים
                      </>
                    ) : d.visibility === "OWNERS_ONLY" ? (
                      <>
                        <Lock className="h-3 w-3" /> בעלי נכסים בלבד
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" /> ועד בלבד
                      </>
                    )}
                  </span>
                </div>

                {d.notes && <p className="text-xs text-slate-500">{d.notes}</p>}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  תאריך מסמך: {formatDate(d.documentDate)} • הועלה ע״י {d.uploadedByName}
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={d.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 px-3 py-1.5 font-bold hover:bg-brand-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    צפה / הורד
                  </a>
                  {user.role === "ADMIN" && (
                    <button
                      type="button"
                      onClick={() => handleDelete(d.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Document Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900">העלאת מסמך חדש לארכיון</div>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleUpload} className="p-5 space-y-3.5">
              <div>
                <label className="label-text">שם המסמך *</label>
                <input
                  required
                  className="input-field"
                  placeholder="למשל: אישור ביקורת כיבוי אש 2026"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">קטגוריה</label>
                  <select
                    className="input-field"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {DOCUMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-text">הרשאת צפייה</label>
                  <select
                    className="input-field"
                    value={form.visibility}
                    onChange={(e) => setForm({ ...form, visibility: e.target.value })}
                  >
                    <option value="ALL">כלל הדיירים (בעלים ושוכרים)</option>
                    <option value="OWNERS_ONLY">בעלי נכסים ומנהל ועד בלבד</option>
                    <option value="ADMIN_ONLY">מנהל הוועד בלבד</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="label-text">תאריך המסמך</label>
                <input
                  type="date"
                  className="input-field"
                  value={form.documentDate}
                  onChange={(e) => setForm({ ...form, documentDate: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">קובץ להעלאה *</label>
                <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 cursor-pointer">
                  <Upload className="h-4 w-4 text-brand-600" />
                  {file ? file.name : "בחר PDF, תמונה או מסמך"}
                  <input
                    type="file"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <label className="label-text">הערות</label>
                <input
                  className="input-field"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" disabled={uploading} className="btn-primary">
                  {uploading ? "מעלה..." : "שמור בארכיון"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DocumentsPage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <DocumentsContent user={user} />}
    </AuthenticatedPage>
  );
}
