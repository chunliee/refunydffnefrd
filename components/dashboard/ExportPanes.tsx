// components/dashboard/ExportPanel.tsx
"use client";

import { useState } from "react";
import Cookies from "js-cookie";

type Row = Record<string, unknown>;

// ==== AUTH HELPERS ====
// ==== AUTH HELPERS ====
const getAuthToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return Cookies.get("auth_token") || null;
};

const authFetch = (url: string, options: RequestInit = {}) => {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(url, { ...options, headers, credentials: "include" });
};

// ==== KONFIGURASI KOLOM (sumber tunggal: CSV + tabel View) ====
const EXPORT_COLUMNS: { header: string; key: string }[] = [
  { header: "ID", key: "_id" },
  { header: "JOB ID", key: "job_id" },
  { header: "TICKET NUMBER", key: "ticket_number" },
  { header: "PAX NAME", key: "pax_name" },
  { header: "PNR", key: "pnr" },
  { header: "TICKET FARE", key: "ticket_fare" },
  { header: "USED PORT", key: "used_port" },
  { header: "ADMIN FEE", key: "admin_fee" },
  { header: "COINS BOOKCABIN", key: "coins_bookcabin" },
  { header: "CANCELLATION FEE", key: "cancellation_fee" },
  { header: "CURRENCY REFUND", key: "currency_refund" },
  { header: "TOTAL REFUND", key: "total_refund" },
  { header: "ACCOUNT CODE", key: "account_code" },
  { header: "BANK NAME", key: "bank_name" },
  { header: "ACCOUNT NUMBER", key: "account_number" },
  { header: "ACCOUNT NAME", key: "account_name" },
  { header: "REMARKS", key: "remarks" },
  { header: "STATION OPEN DATE", key: "station_open_date" },
  { header: "BENEFICIARY IC NO", key: "beneficiary_ic_no" },
  { header: "Submit VCR", key: "submit_vcr" },
  { header: "ACTION", key: "action" },
  { header: "CF RATE", key: "cf_rate" },
  { header: "PAYMENT DATE", key: "payment_date" },
];

const csvEscape = (v: unknown): string => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const toCsv = (rows: Row[]): string => {
  const header = EXPORT_COLUMNS.map((c) => csvEscape(c.header)).join(",");
  const body = rows
    .map((r) => EXPORT_COLUMNS.map((c) => csvEscape(r[c.key])).join(","))
    .join("\r\n");
  return `${header}\r\n${body}`;
};

const downloadCsv = (rows: Row[]) => {
  if (rows.length === 0) {
    throw new Error("Tidak ada data untuk di-export.");
  }
  const csv = toCsv(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const blobUrl = window.URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = `export_refund_${Date.now()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(blobUrl);
};

export default function ExportPanel() {
  const [form, setForm] = useState({
    ids: "",
    job_ids: "",
    tickets: "",
    pnrs: "",
    from: "",
    to: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    ids: string[];
    job_ids: string[];
    tickets: string[];
    pnrs: string[];
  }>({ ids: [], job_ids: [], tickets: [], pnrs: [] });

  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState<string | null>(null);
  const [viewRows, setViewRows] = useState<Row[]>([]);
  const [viewQuery, setViewQuery] = useState("");

  const baseUrl =
    process.env.NEXT_PUBLIC_API_URL || "http://192.168.197.254:8084";

  const parseLines = (raw: string): string[] => {
    const arr = raw
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return Array.from(new Set(arr));
  };

  const update = (k: keyof typeof form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (k === "ids") setPreview((p) => ({ ...p, ids: parseLines(v) }));
    if (k === "job_ids") setPreview((p) => ({ ...p, job_ids: parseLines(v) }));
    if (k === "tickets") setPreview((p) => ({ ...p, tickets: parseLines(v) }));
    if (k === "pnrs")
      setPreview((p) => ({
        ...p,
        pnrs: parseLines(v).map((u) => u.toUpperCase()),
      }));
  };

  const buildQuery = (): string => {
    const ids = parseLines(form.ids);
    const jobIds = parseLines(form.job_ids);
    const tickets = parseLines(form.tickets);
    const pnrs = parseLines(form.pnrs).map((s) => s.toUpperCase());

    if (
      ids.length === 0 &&
      jobIds.length === 0 &&
      tickets.length === 0 &&
      pnrs.length === 0 &&
      !form.from &&
      !form.to
    ) {
      throw new Error(
        "Isi minimal salah satu filter (_id / Job ID / Ticket / PNR / Tanggal).",
      );
    }

    const isHex24 = (s: string) => /^[a-fA-F0-9]{24}$/.test(s);

    const invalidIds = ids.filter((id) => !isHex24(id));
    if (invalidIds.length > 0) {
      throw new Error(
        `Format _id tidak valid (harus 24 hex): ${invalidIds
          .slice(0, 3)
          .join(", ")}${invalidIds.length > 3 ? ", ..." : ""}`,
      );
    }

    const invalidJobIds = jobIds.filter((id) => !isHex24(id));
    if (invalidJobIds.length > 0) {
      throw new Error(
        `Format job_id tidak valid (harus 24 hex): ${invalidJobIds
          .slice(0, 3)
          .join(", ")}${invalidJobIds.length > 3 ? ", ..." : ""}`,
      );
    }

    if (
      ids.length > 1000 ||
      jobIds.length > 1000 ||
      tickets.length > 1000 ||
      pnrs.length > 1000
    ) {
      throw new Error("Maksimal 1000 item per filter.");
    }

    const params = new URLSearchParams();
    if (ids.length) params.append("id", ids.join(","));
    if (jobIds.length) params.append("job_id", jobIds.join(","));
    if (tickets.length) params.append("ticket_no", tickets.join(","));
    if (pnrs.length) params.append("pnr_code", pnrs.join(","));
    if (form.from) params.append("start_date", form.from);
    if (form.to) params.append("to_date", form.to);
    return params.toString();
  };

  // ==== FETCH DENGAN TOKEN ====
  const fetchRows = async (qs: string): Promise<Row[]> => {
    const url = `${baseUrl}/refunds/exportmanualfilter?${qs}`;
    const res = await authFetch(url, { method: "GET" });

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

    if (!res.ok || json?.success === false) {
      throw new Error(json?.message ?? `Gagal memuat (${res.status})`);
    }
    return Array.isArray(json?.data) ? json.data : [];
  };

  const handleView = async () => {
    setError(null);
    setViewError(null);

    let qs = "";
    try {
      qs = buildQuery();
    } catch (err: any) {
      setError(err?.message ?? "Filter belum lengkap.");
      return;
    }

    setViewQuery(qs);
    setViewRows([]);
    setViewOpen(true);
    setViewLoading(true);

    try {
      const rows = await fetchRows(qs);
      setViewRows(rows);
    } catch (err: any) {
      setViewError(err?.message ?? "Terjadi kesalahan saat memuat data.");
    } finally {
      setViewLoading(false);
    }
  };

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      let rows = viewRows;
      const qs = buildQuery();
      if (rows.length === 0 || qs !== viewQuery) {
        rows = await fetchRows(qs);
        setViewRows(rows);
        setViewQuery(qs);
      }
      downloadCsv(rows);
    } catch (err: any) {
      setError(err?.message ?? "Terjadi kesalahan saat export.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportFromModal = () => {
    try {
      downloadCsv(viewRows);
    } catch (err: any) {
      setViewError(err?.message ?? "Gagal export.");
    }
  };

  const reset = () => {
    setForm({
      ids: "",
      job_ids: "",
      tickets: "",
      pnrs: "",
      from: "",
      to: "",
    });
    setPreview({ ids: [], job_ids: [], tickets: [], pnrs: [] });
    setError(null);
    setViewRows([]);
    setViewQuery("");
  };

  return (
    <>
      <aside className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h3 className="mb-1 text-sm font-semibold text-gray-700">
          Export Data
        </h3>
        <p className="mb-4 text-xs text-gray-500"></p>

        <form onSubmit={handleExport} className="space-y-4">
          {/* _ID */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-medium text-gray-600">
                _id (ObjectID)
              </label>
              {preview.ids.length > 0 && (
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                  {preview.ids.length} item
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={form.ids}
              onChange={(e) => update("ids", e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* JOB ID */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-medium text-gray-600">
                Job ID (ObjectID)
              </label>
              {preview.job_ids.length > 0 && (
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                  {preview.job_ids.length} item
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={form.job_ids}
              onChange={(e) => update("job_ids", e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* TICKETS */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-medium text-gray-600">
                No. Ticket
              </label>
              {preview.tickets.length > 0 && (
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                  {preview.tickets.length} item
                </span>
              )}
            </div>
            <textarea
              rows={4}
              value={form.tickets}
              onChange={(e) => update("tickets", e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* PNRS */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-medium text-gray-600">
                PNR Code
              </label>
              {preview.pnrs.length > 0 && (
                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                  {preview.pnrs.length} item
                </span>
              )}
            </div>
            <textarea
              rows={4}
              value={form.pnrs}
              onChange={(e) => update("pnrs", e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-xs uppercase outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
            />
          </div>

          {/* DATE RANGE */}
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                Start Date
              </label>
              <input
                type="date"
                value={form.from}
                onChange={(e) => update("from", e.target.value)}
                className="block w-full min-w-0 appearance-none box-border rounded-md border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">
                To Date
              </label>
              <input
                type="date"
                value={form.to}
                onChange={(e) => update("to", e.target.value)}
                className="block w-full min-w-0 appearance-none box-border rounded-md border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleView}
              disabled={loading}
              className="rounded-md border border-orange-300 bg-orange-50 px-4 py-2 text-sm font-medium text-orange-700 transition hover:bg-orange-100 disabled:opacity-60"
            >
              View
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-md bg-orange-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Exporting..." : "Export"}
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

      {/* MODAL VIEW */}
      {viewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setViewOpen(false)}
        >
          <div
            className="flex h-[85vh] w-full max-w-7xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Manual Filter Result
                </h3>
                <div className="truncate text-[11px] text-slate-500">
                  {viewLoading ? "Memuat…" : `${viewRows.length} rows`} &middot;
                  query:{" "}
                  <span className="font-mono text-indigo-700">
                    {viewQuery || "-"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportFromModal}
                  disabled={viewLoading || viewRows.length === 0}
                  className="rounded-md bg-orange-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => setViewOpen(false)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-50">
              {viewLoading && (
                <div className="flex items-center gap-2 p-4 text-xs text-slate-500">
                  <div className="h-3 w-3 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"></div>
                  Memuat data…
                </div>
              )}

              {viewError && !viewLoading && (
                <div className="m-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                  {viewError}
                </div>
              )}

              {!viewLoading && !viewError && viewRows.length === 0 && (
                <div className="p-6 text-center text-xs italic text-slate-500">
                  Tidak ada data.
                </div>
              )}

              {!viewLoading && !viewError && viewRows.length > 0 && (
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead className="sticky top-0 z-10 bg-slate-100">
                    <tr>
                      {EXPORT_COLUMNS.map((c) => (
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
                    {viewRows.map((r, i) => (
                      <tr
                        key={i}
                        className={i % 2 ? "bg-white" : "bg-slate-50/50"}
                      >
                        {EXPORT_COLUMNS.map((c) => (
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
