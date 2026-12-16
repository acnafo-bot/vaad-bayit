"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Plus,
  ShieldAlert,
  Vote,
  X,
} from "lucide-react";
import { AuthenticatedPage } from "@/components/AuthenticatedPage";
import { PollRecord, SessionUser } from "@/lib/types";
import { formatDate } from "@/lib/format";

function PollsContent({ user }: { user: SessionUser }) {
  const [polls, setPolls] = useState<PollRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    closesAt: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    option1: "",
    option2: "",
    option3: "",
  });

  const load = () => {
    if (user.role === "TENANT") {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch("/api/polls")
      .then((r) => r.json())
      .then((d) => setPolls(d.polls || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.role]);

  if (user.role === "TENANT") {
    return (
      <div className="card p-10 text-center space-y-2">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">
          אזור הצבעות לבעלי נכסים בלבד
        </h2>
        <p className="text-sm text-slate-500">
          בהתאם לתקנון הבית המשותף והרשאות המערכת, הצבעות וסקרים באסיפות דיירים זמינים
          לבעלי נכסים ולמנהל הוועד בלבד.
        </p>
      </div>
    );
  }

  const handleVote = async (pollId: number, optionId: number) => {
    const res = await fetch(`/api/polls/${pollId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optionId }),
    });
    const data = await res.json();
    if (res.ok) {
      setToast(data.message);
      load();
    } else {
      alert(data.error || "שגיאה בהצבעה");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = [form.option1, form.option2, form.option3].filter((o) =>
      o.trim()
    );
    const res = await fetch("/api/polls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        description: form.description,
        closesAt: form.closesAt,
        options,
      }),
    });
    if (res.ok) {
      setShowCreate(false);
      setForm({
        title: "",
        description: "",
        closesAt: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        option1: "",
        option2: "",
        option3: "",
      });
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            הצבעות וסקרים — אסיפות בעלי דירות
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            קבלת החלטות שקופה ומסודרת לבעלי הנכסים בבניין (קול אחד לכל דירה • מוסתר משוכרים)
          </p>
        </div>
        {user.role === "ADMIN" && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="btn-primary text-xs"
          >
            <Plus className="h-4 w-4" />
            פתח הצבעה חדשה
          </button>
        )}
      </div>

      {toast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-500">טוען הצבעות...</div>
      ) : (
        <div className="space-y-4">
          {polls.map((poll) => (
            <div key={poll.id} className="card p-6 space-y-4 border-indigo-200/80">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="rounded-md bg-indigo-100 text-indigo-800 px-2.5 py-0.5 text-[11px] font-bold">
                    בעלי נכסים בלבד • {poll.totalVotes} קולות עד כה
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900 mt-1.5">
                    {poll.title}
                  </h2>
                  {poll.description && (
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                      {poll.description}
                    </p>
                  )}
                </div>
                <div className="text-xs text-slate-400">
                  פתוח עד {formatDate(poll.closesAt)}
                </div>
              </div>

              <div className="space-y-2.5">
                {poll.options.map((opt) => {
                  const pct =
                    poll.totalVotes > 0
                      ? Math.round((opt.votesCount / poll.totalVotes) * 100)
                      : 0;
                  const isMine = poll.myVoteOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleVote(poll.id, opt.id)}
                      className={`w-full text-right rounded-xl border p-3.5 transition ${
                        isMine
                          ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-400"
                          : "border-slate-200 bg-white hover:border-indigo-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-bold text-slate-800 flex items-center gap-2">
                          <Vote
                            className={`h-4 w-4 ${
                              isMine ? "text-indigo-600" : "text-slate-400"
                            }`}
                          />
                          {opt.label}
                          {isMine && (
                            <span className="rounded bg-indigo-600 text-white px-2 py-0.5 text-[10px]">
                              בחירתך
                            </span>
                          )}
                        </span>
                        <span className="font-bold text-indigo-700 shrink-0">
                          {opt.votesCount} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 mt-2 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Create Poll */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 bg-indigo-50">
              <div className="font-bold text-indigo-950">פתיחת הצבעה לבעלי נכסים</div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-indigo-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3">
              <div>
                <label className="label-text">נושא ההצבעה *</label>
                <input
                  required
                  className="input-field"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">פירוט והסבר</label>
                <textarea
                  rows={2}
                  className="input-field"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">תאריך סגירת הצבעה</label>
                <input
                  type="date"
                  className="input-field"
                  value={form.closesAt}
                  onChange={(e) => setForm({ ...form, closesAt: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">אפשרות 1 *</label>
                <input
                  required
                  className="input-field"
                  value={form.option1}
                  onChange={(e) => setForm({ ...form, option1: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">אפשרות 2 *</label>
                <input
                  required
                  className="input-field"
                  value={form.option2}
                  onChange={(e) => setForm({ ...form, option2: e.target.value })}
                />
              </div>
              <div>
                <label className="label-text">אפשרות 3 (אופציונלי)</label>
                <input
                  className="input-field"
                  value={form.option3}
                  onChange={(e) => setForm({ ...form, option3: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="btn-secondary"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="btn-primary bg-indigo-600 hover:bg-indigo-700"
                >
                  פרסם הצבעה
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PollsPage() {
  return (
    <AuthenticatedPage>
      {({ user }) => <PollsContent user={user} />}
    </AuthenticatedPage>
  );
}
