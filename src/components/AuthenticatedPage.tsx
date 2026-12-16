"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "./AppShell";
import { BuildingProfile, SessionUser } from "@/lib/types";

interface AuthenticatedPageProps {
  children: (ctx: {
    user: SessionUser;
    building: BuildingProfile;
    refreshAuth: () => void;
  }) => React.ReactNode;
}

export function AuthenticatedPage({ children }: AuthenticatedPageProps) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [building, setBuilding] = useState<BuildingProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAuth = () => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.user) {
          router.replace("/login");
          return;
        }
        setUser(data.user);
        setBuilding(data.building);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading || !user || !building) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-4 border-brand-200 border-t-brand-600 animate-spin" />
          <p className="text-sm text-slate-500 font-medium">טוען את מערכת ועד הבית...</p>
        </div>
      </div>
    );
  }

  return (
    <AppShell user={user} building={building}>
      {children({ user, building, refreshAuth: loadAuth })}
    </AppShell>
  );
}
