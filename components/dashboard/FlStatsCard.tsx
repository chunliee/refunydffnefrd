"use client";

import React, { useEffect, useState } from "react";
import Cookies from "js-cookie";

interface StatsData {
  last_uploaded_at: string | null;
  last_uploaded_by: string;
  last_file_name: string;
  last_data_date?: string;
  total_data: number;
  updated_at: string | null;
  missing_year?: number | null;
  missing_dates?: string[];
  available_years?: number[];
}

interface StatsResponse {
  stats: StatsData;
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

const TARGETS = [
  { key: "fl", title: "Flight List", endpoint: "/chart/fl" },
  { key: "wf", title: "Waiver Fee", endpoint: "/chart/wf" },
  { key: "tc", title: "Corporate ID", endpoint: "/chart/tc" },
];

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

export default function FlStatsCard() {
  const [data, setData] = useState<Record<string, StatsData | null>>({
    fl: null,
    wf: null,
    tc: null,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const baseUrl =
    typeof window !== "undefined"
      ? `http://${window.location.hostname}:8084`
      : "";

  const fetchOne = async (url: string): Promise<StatsData | null> => {
    const res = await authFetch(url);

    if (res.status === 401) {
      throw new Error("Unauthorized — silakan login ulang.");
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json: StatsResponse = await res.json();
    return json.stats ?? null;
  };

  const fetchAllStats = async () => {
    try {
      // allSettled: kalau 1 endpoint gagal, yang lain tetap dipakai
      const results = await Promise.allSettled(
        TARGETS.map(async (t) => {
          const stats = await fetchOne(`${baseUrl}${t.endpoint}`);
          return { key: t.key, stats };
        }),
      );

      const newData: Record<string, StatsData | null> = {
        fl: null,
        wf: null,
        tc: null,
      };
      const errors: string[] = [];

      results.forEach((r, idx) => {
        const t = TARGETS[idx];
        if (r.status === "fulfilled") {
          newData[r.value.key] = r.value.stats;
        } else {
          errors.push(`${t.title}: ${r.reason?.message ?? "Gagal memuat"}`);
        }
      });

      setData(newData);
      setError(errors.length > 0 ? errors.join(" | ") : null);
    } catch (err: any) {
      console.error("FlStatsCard fetch error:", err);
      setError(err?.message ?? "Gagal memuat stats dari beberapa endpoint.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllStats();
    const interval = setInterval(fetchAllStats, 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-6 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <div className="w-3 h-3 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          Loading all upload stats...
        </div>
      </div>
    );
  }

  if (error && !data.fl && !data.wf && !data.tc) {
    return (
      <div className="bg-white border border-red-200 rounded-xl px-4 py-6 shadow-sm">
        <div className="text-xs text-red-600 font-semibold">{error}</div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      {error && (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-[11px] text-red-700 font-semibold">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
        {TARGETS.map(({ key, title }) => {
          const stats = data[key];
          const missingDates = stats?.missing_dates ?? [];
          const hasMissing = missingDates.length > 0;
          const availableYears = stats?.available_years ?? [];

          // Susun array data dinamis berdasarkan field yang ada
          const items: {
            label: string;
            value: React.ReactNode;
            mono?: boolean;
          }[] = [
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

          if (availableYears.length > 0) {
            items.push({
              label: "Available Years",
              value: (
                <div className="flex flex-wrap gap-1">
                  {availableYears.map((y) => (
                    <span
                      key={y}
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200"
                    >
                      {y}
                    </span>
                  ))}
                </div>
              ),
            });
          }

          return (
            <div key={key} className="flex flex-col">
              {/* Title + Total Rows */}
              <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-50">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                  <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
                    {title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {availableYears.length > 0 && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 whitespace-nowrap">
                      {availableYears.join(", ")}
                    </span>
                  )}
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 whitespace-nowrap">
                    {formatNumber(stats?.total_data)} ROWS
                  </span>
                </div>
              </div>

              {/* Grid stats */}
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-1 divide-y divide-slate-100 flex-1">
                {items.map(({ label, value, mono }) => (
                  <div key={label} className="px-4 py-2.5">
                    <div className="text-[10px] text-slate-500 uppercase tracking-wide mb-0.5">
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

              {/* Missing dates section (hanya jika ada data) */}
              {(stats?.missing_year || stats?.missing_dates) && (
                <div className="px-4 py-3 border-t border-slate-100 bg-amber-50/20 mt-auto">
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
                      {hasMissing
                        ? `${missingDates.length} MISSING`
                        : "COMPLETE"}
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
        })}
      </div>
    </div>
  );
}
