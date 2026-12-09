// components/dashboard/ExportPanel.tsx
"use client";

import { useState } from "react";

type Row = Record<string, unknown>;

export default function ExportPanel() {
  const [form, setForm] = useState({
    ids: "",
    tickets: "",
    pnrs: "",
    from: "",
    to: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    ids: string[];
    tickets: string[];
    pnrs: string[];
  }>({ ids: [], tickets: [], pnrs: [] });

  // State untuk Modal View
  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState<string | null>(null);
  const [viewRows, setViewRows] = useState<Row[]>([]);
  const [viewQuery, setViewQuery] = useState("");

  const baseUrl =
    typeof window !== "undefined"
      ? `http://${window.location.hostname}:8084`
      : "";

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
    if (k === "tickets") setPreview((p) => ({ ...p, tickets: parseLines(v) }));
    if (k === "pnrs")
      setPreview((p) => ({
        ...p,
        pnrs: parseLines(v).map((u) => u.toUpperCase()),
      }));
  };

  const buildQuery = (): string => {
    const ids = parseLines(form.ids);
    const tickets = parseLines(form.tickets);
    const pnrs = parseLines(form.pnrs).map((s) => s.toUpperCase());

    if (
      ids.length === 0 &&
      tickets.length === 0 &&
      pnrs.length === 0 &&
      !form.from &&
      !form.to
    ) {
      throw new Error(
        "Isi minimal salah satu filter (_id / Ticket / PNR / Tanggal).",
      );
    }

    const invalidIds = ids.filter((id) => !/^[a-fA-F0-9]{24}$/.test(id));
    if (invalidIds.length > 0) {
      throw new Error(
        `Format _id tidak valid (harus 24 hex): ${invalidIds
          .slice(0, 3)
          .join(", ")}${invalidIds.length > 3 ? ", ..." : ""}`,
      );
    }

    if (ids.length > 1000 || tickets.length > 1000 || pnrs.length > 1000) {
      throw new Error("Maksimal 1000 item per filter.");
    }

    const params = new URLSearchParams();
    if (ids.length) params.append("id", ids.join(","));
    if (tickets.length) params.append("ticket_no", tickets.join(","));
    if (pnrs.length) params.append("pnr_code", pnrs.join(","));
    if (form.from) params.append("start_date", form.from);
    if (form.to) params.append("to_date", form.to);
    return params.toString();
  };

  // VIEW — Tampilkan di Modal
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
      const url = `${baseUrl}/refunds/exportmanualfilter?${qs}`;
      const res = await fetch(url, { method: "GET" });

      // Ambil text untuk menghindari error parsing jika response bukan JSON murni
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

      const rows: Row[] = Array.isArray(json?.data) ? json.data : [];
      setViewRows(rows);
    } catch (err: any) {
      setViewError(err?.message ?? "Terjadi kesalahan saat memuat data.");
    } finally {
      setViewLoading(false);
    }
  };

  // EXPORT — Download CSV
  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const qs = buildQuery();
      const url = `${baseUrl}/refunds/export?${qs}`; // Pastikan endpoint export CSV benar
      const res = await fetch(url, { method: "GET" });

      if (!res.ok) {
        let msg = `Gagal export (${res.status})`;
        try {
          const json = await res.json();
          if (json?.message) msg = json.message;
        } catch {}
        throw new Error(msg);
      }

      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename=([^;]+)/i);
      const fileName = match
        ? match[1].replace(/["']/g, "").trim()
        : `export_refund_${Date.now()}.csv`;

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (err: any) {
      setError(err?.message ?? "Terjadi kesalahan saat export.");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setForm({ ids: "", tickets: "", pnrs: "", from: "", to: "" });
    setPreview({ ids: [], tickets: [], pnrs: [] });
    setError(null);
  };

  // Ambil nama-nama kolom dari data yang didapat
  const columns: string[] = (() => {
    const seen = new Set<string>();
    const cols: string[] = [];
    viewRows.forEach((r) => {
      Object.keys(r).forEach((k) => {
        if (!seen.has(k)) {
          seen.add(k);
          cols.push(k);
        }
      });
    });
    return cols;
  })();

  return (
    <>
      <aside className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h3 className="mb-1 text-sm font-semibold text-gray-700">
          Export Data
        </h3>
        <p className="mb-4 text-xs text-gray-500">
          {/* Paste banyak data dari Excel (1 nilai per baris). */}
        </p>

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
            {/* Header modal */}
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
              <button
                type="button"
                onClick={() => setViewOpen(false)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            {/* Body modal */}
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
                      {columns.map((c) => (
                        <th
                          key={c}
                          className="whitespace-nowrap border-b border-slate-300 px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-slate-600"
                        >
                          {c}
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
                        {columns.map((c) => (
                          <td
                            key={c}
                            className="whitespace-nowrap border-b border-slate-100 px-3 py-1.5 font-mono text-slate-700"
                          >
                            {r[c] === null || r[c] === undefined
                              ? ""
                              : String(r[c])}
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
