"use client";

import React, { useEffect, useState } from "react";

interface FlStats {
  last_uploaded_at: string | null;
  last_uploaded_by: string;
  last_file_name: string;
  last_data_date: string;
  total_data: number;
  updated_at: string | null;
}

interface FlStatsResponse {
  stats: FlStats;
}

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

export default function FlStatsCard() {
  const [stats, setStats] = useState<FlStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const baseUrl =
    typeof window !== "undefined"
      ? `http://${window.location.hostname}:8084`
      : "";

  const fetchStats = async () => {
    try {
      const res = await fetch(`${baseUrl}/chart/fl`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: FlStatsResponse = await res.json();
      setStats(json.stats ?? null);
      setError(null);
    } catch (err) {
      console.error("FlStatsCard fetch error:", err);
      setError("Gagal memuat stats Flight List");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-6 shadow-sm">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <div className="w-3 h-3 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          Loading flight list stats...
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
    {
      label: "Last Data Date",
      value: stats?.last_data_date || "-",
      mono: true,
    },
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
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
          <span className="text-[11px] font-bold text-slate-900 uppercase tracking-wider">
            Flight List — Upload Stats
          </span>
        </div>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
          {formatNumber(stats?.total_data)} ROWS
        </span>
      </div>

      {/* Grid stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 divide-slate-100">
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
    </div>
  );
}
