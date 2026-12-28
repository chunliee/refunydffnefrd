"use client";

import React, { useEffect, useState } from "react";
import Cookies from "js-cookie";

export interface StatsData {
  last_uploaded_at: string | null;
  last_uploaded_by: string;
  last_file_name: string;
  last_data_date?: string;
  total_data: number;
  updated_at: string | null;
  missing_year?: number | null;
  missing_dates?: string[];
}

interface StatsResponse {
  stats: StatsData;
}

interface UnifiedStatsCardProps {
  title: string; // e.g. "Flight List", "Waiver Fee", "Corporate ID"
  endpoint: string; // e.g. "/chart/fl", "/chart/wf", "/chart/tc"
}

// ==== AUTH HELPERS ====
const getAuthToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return Cookies.get("auth_token") || null;
};

const authFetch = (url: string, options: RequestInit = {}) => {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(url, {
    credentials: "include",
    ...options,
    headers,
  });
};

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    });
  } catch {
    return "-";
  }
}

function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "-";
  return n.toLocaleString("id-ID");
}

function formatDayMonth(iso: string): string {
  try {
    const d = new Date(`${iso}T00:00:00`);
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
    });
  } catch {
    return iso;
  }
}

export default function UnifiedStatsCard({
  title,
  endpoint,
}: UnifiedStatsCardProps) {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const baseUrl =
    typeof window !== "undefined"
      ? `http://${window.location.hostname}:8084`
      : "";

  const fetchStats = async () => {
    try {
      const res = await authFetch(`${baseUrl}${endpoint}`);

      if (res.status === 401) {
        throw new Error("Unauthorized — silakan login ulang.");
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json: StatsResponse = await res.json();
      setStats(json.stats ?? null);
      setError(null);
    } catch (err: any) {
      console.error(`UnifiedStatsCard fetch error (${endpoint}):`, err);
      setError(err?.message ?? `Gagal memuat stats ${title}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, [endpoint]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-6 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <div className="w-3 h-3 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          Loading {title} stats...
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="bg-white border border-red-200 rounded-xl px-4 py-6 shadow-sm">
        <div className="text-xs text-red-600 font-semibold">{error}</div>
      </div>
    );
  }

  const missingDates = stats?.missing_dates ?? [];
  const hasMissing = missingDates.length > 0;

  // Susun array data dinamis berdasarkan field yang ada
  const items: { label: string; value: React.ReactNode; mono?: boolean }[] = [
    {
      label: "Last Uploaded At",
      value: formatDate(stats?.last_uploaded_at),
      mono: true,
    },
    {
      label: "Last Uploaded By",
      value: stats?.last_uploaded_by || "-",
    },
    {
      label: "Last File Name",
      value: stats?.last_file_name || "-",
      mono: true,
    },
  ];

  if (stats?.last_data_date) {
    items.push({
      label: "Last Data Date",
      value: stats.last_data_date,
      mono: true,
    });
  }

  items.push(
    {
      label: "Total Data",
      value: formatNumber(stats?.total_data),
      mono: true,
    },
    {
      label: "Updated At",
      value: formatDate(stats?.updated_at),
      mono: true,
    },
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
          <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
            {title} — Upload Stats
          </span>
        </div>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 whitespace-nowrap">
          {formatNumber(stats?.total_data)} ROWS
        </span>
      </div>

      {/* Grid stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 divide-slate-100">
        {items.map(({ label, value, mono }) => (
          <div key={label} className="px-4 py-3">
            <div className="text-[10px] text-slate-500 uppercase tracking-wide mb-1">
              {label}
            </div>
            <div
              className={`text-[12px] font-semibold text-slate-800 break-all ${
                mono ? "font-mono" : ""
              }`}
              title={typeof value === "string" ? value : undefined}
            >
              {value}
            </div>
          </div>
        ))}
      </div>

      {/* Missing dates section (hanya muncul jika ada field missing_year / missing_dates) */}
      {(stats?.missing_year || stats?.missing_dates) && (
        <div className="px-4 py-3 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  hasMissing ? "bg-amber-500" : "bg-emerald-500"
                }`}
              ></span>
              <span className="text-[10px] text-slate-500 uppercase tracking-wide">
                Missing Dates
                {stats?.missing_year ? ` (${stats.missing_year})` : ""}
              </span>
            </div>
            <span
              className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                hasMissing
                  ? "bg-amber-100 text-amber-700"
                  : "bg-emerald-100 text-emerald-700"
              }`}
            >
              {hasMissing ? `${missingDates.length} MISSING` : "COMPLETE"}
            </span>
          </div>

          {hasMissing ? (
            <div className="flex flex-wrap gap-1.5">
              {missingDates.map((d) => (
                <span
                  key={d}
                  title={d}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200"
                >
                  {formatDayMonth(d)}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 italic">
              Tidak ada tanggal yang hilang.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
