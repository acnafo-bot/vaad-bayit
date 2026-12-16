"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  Lock,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { NoticeRecord, SessionUser } from "@/lib/types";
import { formatDate } from "@/lib/format";

function NoticesContent({ user }: { user: SessionUser }) {
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    title: "",
    content: "",
    audience: "ALL" as "ALL" | "OWNERS_ONLY",
    isPinned: false,
  });

  const load = () => {
    setLoading(true);
    fetch("/api/notices")
      .then((r) => r.json())
      .then((d) => setNotices(d.notices || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: number) => {
    await fetch(`/api/notices/${id}/read`, { method: "POST" });
    setNotices((prev) =>
      prev.map((n) =>
        n.id === id && !n.isReadByMe
          ? { ...n, isReadByMe: true, readCount: n.readCount + 1 }
          : n
      )
    );
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowModal(false);
      setForm({ title: "", content: "", audience: "ALL", isPinned: false });
      load();
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("למחוק מודעה זו מהלוח?")) return;
    await fetch(`/api/notices?id=${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            לוח מודעות דיגיטלי
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            הודעות ועד הבית לכלל הדיירים או לבעלי נכסים בלבד, כולל מעקב קריאה בזמן אמת
          </p>
        </div>
        {user.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="btn-primary text-xs"
          >
            <Plus className="h-4 w-4" />
            פרסם הודעה חדשה
          </button>
        )}
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">
          טוען מודעות הבניין...
        </div>
      ) : notices.length === 0 ? (
        <div className="card p-10 text-center text-sm text-slate-400">
          אין הודעות בלוח המודעות כרגע.
        </div>
      ) : (
        <div className="space-y-4">
          {notices.map((n) => (
            <div
              key={n.id}
              className={`card p-5 space-y-3 transition ${
                n.isPinned ? "border-brand-300 bg-brand-50/20" : ""
              } ${!n.isReadByMe ? "ring-2 ring-brand-500/30" : ""}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.isPinned && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-brand-100 text-brand-800 px-2 py-0.5 text-[10px] font-bold">
                        <Pin className="h-3 w-3" />
                        נעוץ
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        n.audience === "OWNERS_ONLY"
                          ? "bg-indigo-100 text-indigo-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {n.audience === "OWNERS_ONLY" ? (
                        <>
                          <Lock className="h-3 w-3" /> לבעלי נכסים בלבד
                        </>
                      ) : (
                        <>
                          <Users className="h-3 w-3" /> לכלל הדיירים
                        </>
                      )}
                    </span>
                    {!n.isReadByMe && (
                      <span className="rounded-full bg-brand-600 text-white px-2 py-0.5 text-[10px] font-bold">
                        חדש
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {n.title}
                  </h2>
                </div>

                {user.role === "ADMIN" && (
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {n.content}
              </p>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-slate-500">
                  <span>
                    פורסם ע״י <strong>{n.authorName}</strong> •{" "}
                    {formatDate(n.createdAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                    <Eye className="h-3.5 w-3.5 text-brand-600" />
                    נקרא על ידי {n.readCount} מתוך {n.totalAudienceCount} דיירים
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {user.role === "ADMIN" && (
                    <a
                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                        `*${n.title}*\n\n${n.content}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      שתף לקבוצת{" "}
                      {n.audience === "OWNERS_ONLY" ? "בעלי הדירות" : "הדיירים"}
                    </a>
                  )}
                  {!n.isReadByMe ? (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="btn-primary py-1.5 px-3 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      סמן כנקרא
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      נקרא
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Publish Notice */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-slate-50">
              <div className="font-bold text-slate-900 flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-brand-600" />
                פרסום הודעה בלוח המודעות
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePublish} className="p-5 space-y-3.5">
              <div>
                <label className="label-text">כותרת ההודעה *</label>
                <input
                  required
                  className="input-field"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">קהל יעד</label>
                <select
                  className="input-field"
                  value={form.audience}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      audience: e.target.value as "ALL" | "OWNERS_ONLY",
                    })
                  }
                >
                  <option value="ALL">כלל דיירי הבניין (בעלי נכסים ושוכרים)</option>
                  <option value="OWNERS_ONLY">בעלי נכסים בלבד (מוסתר משוכרים)</option>
                </select>
              </div>
              <div>
                <label className="label-text">תוכן ההודעה *</label>
                <textarea
                  required
                  rows={4}
                  className="input-field"
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPinned}
                  onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                />
                נעץ הודעה בראש הלוח
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button type="submit" className="btn-primary">
                  פרסם מודעה
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NoticesPage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <NoticesContent user={user} />}
    </AuthenticatedPage>
  );
}
