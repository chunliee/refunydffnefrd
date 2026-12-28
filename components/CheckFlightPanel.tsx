// components/flight/CheckFlightPanel.tsx
"use client";

import { useState } from "react";
import Cookies from "js-cookie";

type FlightRow = {
  al: string;
  date: string;
  dep: string;
  arr: string;
  transit: string;
  flno: string;
  status: string;
  delay: any;
};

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

const COLUMNS: { header: string; key: keyof FlightRow }[] = [
  { header: "AIRLINE", key: "al" },
  { header: "DATE", key: "date" },
  { header: "DEP", key: "dep" },
  { header: "ARR", key: "arr" },
  { header: "TRANSIT", key: "transit" },
  { header: "FLIGHT NO", key: "flno" },
  { header: "STATUS", key: "status" },
  { header: "DELAY", key: "delay" },
];

// format tanggal yang diterima backend: 2-Jan-06 | 2-Jan-2006 | 2006-01-02
// helper konversi dari <input type="date"> (yyyy-mm-dd) -> 2-Jan-06
const toBackendDate = (iso: string): string => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  const dt = new Date(Number(y), Number(m) - 1, Number(d));
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const dd = String(dt.getDate()).padStart(2, "0");
  const mon = months[dt.getMonth()];
  const yy = String(dt.getFullYear()).slice(-2);
  return `${dd}-${mon}-${yy}`;
};

export default function CheckFlightPanel() {
  const [form, setForm] = useState({
    al: "",
    date: "",
    dep: "",
    arr: "",
    transit: "",
    flno: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<FlightRow[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");

  const baseUrl =
    typeof window !== "undefined"
      ? `http://${window.location.hostname}:8084`
      : "";

  const update = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const buildQuery = (): string => {
    const clean: Record<string, string> = {};
    (["al", "dep", "arr", "transit", "flno"] as const).forEach((k) => {
      const v = form[k].trim();
      if (v) clean[k] = v.toUpperCase();
    });

    if (form.date) clean.date = toBackendDate(form.date);

    if (Object.keys(clean).length === 0) {
      throw new Error(
        "Isi minimal satu filter (al / date / dep / arr / transit / flno).",
      );
    }

    const qs = new URLSearchParams();
    Object.entries(clean).forEach(([k, v]) => qs.append(k, v));
    return qs.toString();
  };

  // ==== FETCH DENGAN TOKEN ====
  const fetchRows = async (qs: string) => {
    const res = await authFetch(`${baseUrl}/flightlist/check?${qs}`);

    if (res.status === 401) {
      throw new Error("Unauthorized — silakan login ulang.");
    }

    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`Gagal membaca JSON. Status: ${res.status}`);
    }
    if (!res.ok) throw new Error(json?.error ?? `Gagal memuat (${res.status})`);
    return {
      total: Number(json?.total ?? 0),
      data: Array.isArray(json?.data) ? (json.data as FlightRow[]) : [],
    };
  };

  const handleCheck = async () => {
    setError(null);
    let qs = "";
    try {
      qs = buildQuery();
    } catch (err: any) {
      setError(err?.message ?? "Filter belum lengkap.");
      return;
    }

    setQuery(qs);
    setRows([]);
    setTotal(0);
    setOpen(true);
    setLoading(true);

    try {
      const { total, data } = await fetchRows(qs);
      setRows(data);
      setTotal(total);
    } catch (err: any) {
      setError(err?.message ?? "Terjadi kesalahan saat memuat data.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setForm({ al: "", date: "", dep: "", arr: "", transit: "", flno: "" });
    setError(null);
    setRows([]);
    setTotal(0);
    setQuery("");
  };

  return (
    <>
      <aside className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h3 className="mb-1 text-sm font-semibold text-gray-700">
          Check Flight List
        </h3>
        <p className="mb-4 text-xs text-gray-500">
          {/* Minimal isi salah satu filter. Kode airline/airport otomatis
            uppercase. */}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCheck();
          }}
          className="space-y-4"
        >
          {/* AIRLINE */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Airline (al)
            </label>
            <input
              type="text"
              value={form.al}
              onChange={(e) => update("al", e.target.value)}
              placeholder=""
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs uppercase outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* DATE */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Date
            </label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => update("date", e.target.value)}
              className="block w-full min-w-0 appearance-none box-border rounded-md border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* DEP */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Departure (dep)
            </label>
            <input
              type="text"
              value={form.dep}
              onChange={(e) => update("dep", e.target.value)}
              placeholder=""
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs uppercase outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* ARR */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Arrival (arr)
            </label>
            <input
              type="text"
              value={form.arr}
              onChange={(e) => update("arr", e.target.value)}
              placeholder=""
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs uppercase outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* TRANSIT */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Transit
            </label>
            <input
              type="text"
              value={form.transit}
              onChange={(e) => update("transit", e.target.value)}
              placeholder=""
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs uppercase outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* FLNO */}
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">
              Flight No (flno)
            </label>
            <input
              type="text"
              value={form.flno}
              onChange={(e) => update("flno", e.target.value)}
              placeholder=""
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs uppercase outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-md bg-orange-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Checking..." : "Check"}
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={loading}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-60"
            >
              Reset
            </button>
          </div>
        </form>
      </aside>

      {/* MODAL RESULT */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex h-[85vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Flight List Result
                </h3>
                <div className="truncate text-[11px] text-slate-500">
                  {loading ? "Memuat…" : `${total} rows`} &middot; query:{" "}
                  <span className="font-mono text-indigo-700">
                    {query || "-"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-slate-50">
              {loading && (
                <div className="flex items-center gap-2 p-4 text-xs text-slate-500">
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                  Memuat data…
                </div>
              )}

              {!loading && error && (
                <div className="m-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                  {error}
                </div>
              )}

              {!loading && !error && rows.length === 0 && (
                <div className="p-6 text-center text-xs italic text-slate-500">
                  Tidak ada data.
                </div>
              )}

              {!loading && !error && rows.length > 0 && (
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="sticky top-0 z-10 bg-slate-100">
                    <tr>
                      {COLUMNS.map((c) => (
                        <th
                          key={c.key}
                          className="whitespace-nowrap border-b border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-600"
                        >
                          {c.header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr
                        key={i}
                        className={i % 2 ? "bg-white" : "bg-slate-50/50"}
                      >
                        {COLUMNS.map((c) => (
                          <td
                            key={c.key}
                            className="whitespace-nowrap border-b border-slate-100 px-3 py-1.5 font-mono text-slate-700"
                          >
                            {r[c.key] === null || r[c.key] === undefined
                              ? ""
                              : String(r[c.key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
