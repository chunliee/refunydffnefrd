"use client";

import React, { useEffect, useState, useRef } from "react";
import Cookies from "js-cookie";
import Link from "next/link";
import ExportModal from "@/components/Modal";
import OverModal from "@/components/OverModal";

interface JobItem {
  id: string;
  refund_type: string;
  file_name: string;
  uploaded_by: string;
  created_at: string;
  total_records: number;
  processed_cnt: number;
  rejected_records: number;
  manual_records: number;
  edited_records: number;
  auto_records: number;
  paid_records: number;
  not_paid_records: number;
  fetched_records: number;
  ctrl_records: number;
  fbnf_records: number;
  usedfbnf_records: number;
  api_status: string;
  vcr_status: string;
  pnr_status: string;
  manual_status: string;
  status: string;
}

// ==== AUTH HELPERS (module scope) ====
const getAuthToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return (
    Cookies.get("auth_token") ||
    Cookies.get("token") ||
    Cookies.get("access_token") ||
    null
  );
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

export default function JobListPage() {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [exportJobId, setExportJobId] = useState<string | null>(null);
  const [overrideJobId, setOverrideJobId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JobItem | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  // === State Filter Lengkap ===
  const [search, setSearch] = useState<string>("");
  const [jobIdFilter, setJobIdFilter] = useState<string>("");
  const [refundType, setRefundType] = useState<string>("");
  const [uploadedBy, setUploadedBy] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");

  // State untuk Pagination
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(5);
  const [totalPages, setTotalPages] = useState<number>(1);

  // State Modals
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);

  const [activeDetailModal, setActiveDetailModal] = useState<{
    type: "VCR" | "PNR" | "Manual";
    job: JobItem;
  } | null>(null);

  const statusColors: Record<string, string> = {
    PENDING: "bg-amber-100 text-amber-800",
    PROCESSING: "bg-yellow-400 text-blue-800",
    PAID: "bg-emerald-100 text-emerald-800",
    "API FETCHED": "bg-cyan-100 text-cyan-800",
    INPROGRESS: "bg-indigo-100 text-indigo-800",
    COMPLETED: "bg-green-100 text-green-800",
    "WAITING PAYMENT": "bg-orange-100 text-orange-800",
    FAILED: "bg-red-100 text-red-800",
    UNKNOWN: "bg-gray-100 text-gray-800",
    DELETED: "bg-red-700 text-white",
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const detailFileInputRef = useRef<HTMLInputElement>(null);

  const baseUrl =
    typeof window !== "undefined"
      ? `http://${window.location.hostname}:8084`
      : "";

  const [userRole, setUserRole] = useState<string>("");
  const [agentName, setAgentName] = useState<string>("");
  const [userId, setUserId] = useState<string>("");

  useEffect(() => {
    const auth = Cookies.get("user_auth");
    if (auth) {
      try {
        const parsed = JSON.parse(auth);
        setUserRole(parsed.role || "");
        setAgentName(parsed.agent_name || "");
        setUserId(String(parsed.id || ""));
      } catch (err) {
        console.error("Gagal parse auth:", err);
      }
    }
  }, []);

  const isAdmin =
    userRole.toUpperCase() === "ADMIN" ||
    userRole.toUpperCase() === "SUPER ADMIN";

  /**
   * Admin: bisa akses semua job.
   * Staff: hanya job miliknya sendiri.
   * Backend filter pakai user_id dari JWT, jadi frontend cukup cek
   * uploaded_by === agentName (asumsi uploaded_by di DB = agent_name).
   */
  const canManageJob = (job: JobItem): boolean => {
    if (isAdmin) return true;
    return job.uploaded_by === agentName;
  };

  // Fetch data jobs dengan semua query parameters filter
  const fetchJobs = () => {
    const params = new URLSearchParams();
    params.append("page", page.toString());
    params.append("limit", limit.toString());

    if (search) params.append("search", search);
    if (jobIdFilter) params.append("_id", jobIdFilter);
    if (refundType) params.append("refund_type", refundType);
    if (fileName) params.append("file_name", fileName);

    // uploaded_by hanya dikirim kalau admin (backend abaikan untuk staff)
    if (isAdmin && uploadedBy) params.append("uploaded_by", uploadedBy);

    const url = `${baseUrl}/jobs?${params.toString()}`;

    authFetch(url)
      .then((res) => {
        if (res.status === 401)
          throw new Error("Unauthorized — silakan login ulang");
        if (!res.ok) throw new Error("Gagal mengambil data dari server");
        return res.json();
      })
      .then((json) => {
        const data = json.data || [];
        setJobs(Array.isArray(data) ? data : []);
        setTotalPages(json.meta?.total_pages ?? 1);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setJobs([]);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 10000);
    return () => clearInterval(interval);
  }, [
    page,
    limit,
    search,
    jobIdFilter,
    refundType,
    uploadedBy,
    fileName,
    isAdmin,
  ]);

  const handleResetFilters = () => {
    setSearch("");
    setJobIdFilter("");
    setRefundType("");
    setUploadedBy("");
    setFileName("");
    setPage(1);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  // Download & Upload helpers
  const downloadVcrhPrint = async (jobId: string | number) => {
    try {
      const response = await authFetch(`${baseUrl}/jobs/${jobId}/vcrhprint`, {
        method: "GET",
      });
      if (response.status === 401)
        throw new Error("Unauthorized — silakan login ulang");
      if (!response.ok) throw new Error("Gagal mengunduh file VCRH Print");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `VCRH_Print_Job_${jobId}.mac`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    }
  };

  const downloadPnrPrint = async (jobId: string | number) => {
    try {
      const response = await authFetch(`${baseUrl}/jobs/${jobId}/pnrprint`, {
        method: "GET",
      });
      if (response.status === 401)
        throw new Error("Unauthorized — silakan login ulang");
      if (!response.ok) throw new Error("Gagal mengunduh file PNR Print");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `PNR_Print_Job_${jobId}.mac`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    }
  };

  const uploadVcrFile = async (jobId: string | number, file: File) => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await authFetch(`${baseUrl}/jobs/${jobId}/vcrhupload`, {
        method: "POST",
        body: formData,
      });
      if (response.status === 401)
        throw new Error("Unauthorized — silakan login ulang");
      if (!response.ok) throw new Error("Gagal mengunggah file VCR");

      alert("VCR Uploaded!");
      fetchJobs();
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    }
  };

  const uploadPnrFile = async (jobId: string | number, file: File) => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await authFetch(`${baseUrl}/jobs/${jobId}/cfupload`, {
        method: "POST",
        body: formData,
      });
      if (response.status === 401)
        throw new Error("Unauthorized — silakan login ulang");
      if (!response.ok) throw new Error("Gagal mengunggah file PNR");

      alert("PNR Uploaded!");
      fetchJobs();
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    }
  };

  const uploadManualFile = async (jobId: string | number, file: File) => {
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await authFetch(
        `${baseUrl}/jobs/${jobId}/manualupload`,
        {
          method: "POST",
          body: formData,
        },
      );
      if (response.status === 401)
        throw new Error("Unauthorized — silakan login ulang");
      if (!response.ok) throw new Error("Gagal mengunggah file Manual");

      alert("Manual Uploaded!");
      fetchJobs();
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    }
  };

  const openDeleteModal = (job: JobItem) => {
    if (!canManageJob(job)) return;
    setDeleteTarget(job);
  };

  const handleDeleteJob = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    try {
      const response = await authFetch(
        `${baseUrl}/jobs/${deleteTarget.id}/deletejob`,
        {
          method: "DELETE",
        },
      );
      if (response.status === 401)
        throw new Error("Unauthorized — silakan login ulang");
      if (!response.ok) throw new Error("Gagal menghapus job");

      setJobs((prev) => prev.filter((j) => j.id !== deleteTarget.id));
      setDeleteTarget(null);
      fetchJobs();
    } catch (error: any) {
      alert(`Error: ${error.message}`);
    } finally {
      setDeleting(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedFiles((prev) => [
        ...prev,
        ...Array.from(e.dataTransfer.files),
      ]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFiles((prev) => [...prev, ...Array.from(e.target.files)]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadSubmit = () => {
    if (selectedFiles.length === 0) return;
    setUploading(true);

    const formData = new FormData();

    selectedFiles.forEach((file) => formData.append("files", file));
    formData.append("uploaded_by", agentName || "Admin/System");
    formData.append("staff_name", userId || "Admin/System");

    authFetch(`${baseUrl}/upload/refund/csv`, {
      method: "POST",
      body: formData,
    })
      .then((res) => {
        if (res.status === 401)
          throw new Error("Unauthorized — silakan login ulang");
        if (!res.ok) throw new Error("Gagal mengunggah file");
        return res.json();
      })
      .then(() => {
        setUploading(false);
        setSelectedFiles([]);
        setIsModalOpen(false);
        fetchJobs();
      })
      .catch((err) => {
        alert(err.message);
        setUploading(false);
      });
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 font-sans">
        <div className="flex items-center space-x-3 bg-white px-5 py-3 rounded-2xl shadow-sm border border-slate-100">
          <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-slate-600 font-medium text-sm">
            Load Refund Data....
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 font-sans">
        <div className="bg-red-50 border border-red-200 px-6 py-4 rounded-2xl shadow-sm text-center">
          <p className="text-red-600 font-semibold text-sm mb-2">
            Error: {error}
          </p>
          <button
            onClick={fetchJobs}
            className="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg shadow-xs hover:bg-red-700 transition"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-800 p-6 md:p-10 font-sans relative"
      style={{ zoom: 0.8 }}
    >
      {/* HEADER */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6 gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs px-4 py-2.5 rounded-xl shadow-sm transition-all cursor-pointer active:scale-95"
          >
            <svg
              className="w-4 h-4 mr-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 4v16m8-8H4"
              />
            </svg>
            Upload File
          </button>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Refund Processing Management
            </h1>
          </div>
        </div>

        <button
          onClick={fetchJobs}
          className="inline-flex items-center justify-center bg-white hover:bg-slate-100 text-slate-700 font-medium text-xs px-4 py-2.5 rounded-xl border border-slate-200 shadow-sm transition-all cursor-pointer active:scale-95"
        >
          <svg
            className="w-3.5 h-3.5 mr-2 text-slate-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Sync Data
        </button>
      </div>

      {/* FILTER BARIS ATAS */}
      <div className="mb-6 bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div
          className={`grid grid-cols-1 gap-3 ${
            isAdmin ? "md:grid-cols-5" : "md:grid-cols-4"
          }`}
        >
          {/* 1. Global Search */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Search
            </label>
            <input
              type="text"
              // placeholder="file / type / id..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* 2. Job ID */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Job ID
            </label>
            <input
              type="text"
              value={jobIdFilter}
              onChange={(e) => {
                setJobIdFilter(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          {/* 3. Refund Type */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Refund Type
            </label>
            <select
              value={refundType}
              onChange={(e) => {
                setRefundType(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="">All Type</option>
              <option value="B2B">B2B</option>
              <option value="B2C">B2C</option>
            </select>
          </div>

          {/* 4. Uploaded By — hanya untuk admin */}
          {isAdmin && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Uploaded By
              </label>
              <input
                type="text"
                value={uploadedBy}
                onChange={(e) => {
                  setUploadedBy(e.target.value);
                  setPage(1);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {/* 5. File Name */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              File Name
            </label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => {
                setFileName(e.target.value);
                setPage(1);
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Tombol Reset Filter */}
        {(search || jobIdFilter || refundType || uploadedBy || fileName) && (
          <div className="flex justify-end pt-1">
            <button
              onClick={handleResetFilters}
              className="text-xs text-red-600 hover:text-red-700 font-semibold cursor-pointer underline"
            >
              Reset All Filter
            </button>
          </div>
        )}
      </div>

      {/* TABLE CONTAINER */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full border-collapse text-left text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-indigo-600 uppercase tracking-wider text-[11px] text-center">
                <th className="py-3.5 px-4 font-semibold">Job ID</th>
                <th className="py-3.5 px-4 font-semibold">Type</th>
                <th className="py-3.5 px-4 font-semibold">File Name</th>
                <th className="py-3.5 px-4 font-semibold">User Name</th>
                <th className="py-3.5 px-4 font-semibold">Date</th>
                <th className="py-3.5 px-4 font-semibold">Stats</th>
                <th className="py-3.5 px-4 font-semibold">API Status</th>
                <th className="py-3.5 px-4 font-semibold">VCR HISTORY</th>
                <th className="py-3.5 px-4 font-semibold">PNR HISTORY</th>
                <th className="py-3.5 px-4 font-semibold">Override</th>
                <th className="py-3.5 px-4 font-semibold">Export</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              {!Array.isArray(jobs) || jobs.length === 0 ? (
                <tr>
                  <td
                    colSpan={13}
                    className="px-4 py-12 text-center text-slate-400 font-medium"
                  >
                    No Job Found
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-slate-500 font-medium">
                      {job.id}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                          job.refund_type === "B2C"
                            ? "bg-yellow-50 text-yellow-700"
                            : "bg-indigo-50 text-indigo-700"
                        }`}
                      >
                        {job.refund_type || "B2B"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-900">
                      {job.file_name ? (
                        <div className="flex flex-col space-y-0.5">
                          {job.file_name.split(",").map((name, idx) => (
                            <span key={idx} className="block">
                              {name.trim()}
                            </span>
                          ))}
                        </div>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {job.uploaded_by || "Admin/System"}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-bold">
                      {job.created_at
                        ? new Date(job.created_at)
                            .toLocaleString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: false,
                              timeZone: "Asia/Jakarta",
                            })
                            .replace(",", "")
                        : "-"}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                      <div className="flex flex-col space-y-0.5">
                        <span>
                          Total:{" "}
                          <strong className="text-slate-900">
                            {job.processed_cnt ?? 0}
                          </strong>
                        </span>
                        <span>
                          Auto:{" "}
                          <strong className="text-green-600">
                            {job.auto_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          Rejected:{" "}
                          <strong className="text-red-600">
                            {job.rejected_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          Manual:{" "}
                          <strong className="text-amber-600">
                            {job.manual_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          Fetched:{" "}
                          <strong className="text-amber-600">
                            {job.fetched_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          Edited:{" "}
                          <strong className="text-blue-600">
                            {job.edited_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          CTRL:{" "}
                          <strong className="text-yellow-600">
                            {job.ctrl_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          PAID:{" "}
                          <strong className="text-green-600">
                            {job.paid_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          Pending Payment:{" "}
                          <strong className="text-red-600">
                            {job.not_paid_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          FB Not Found:{" "}
                          <strong className="text-red-600">
                            {job.fbnf_records ?? 0}
                          </strong>
                        </span>
                        <span>
                          Used FB Not Found:{" "}
                          <strong className="text-red-600">
                            {job.usedfbnf_records ?? 0}
                          </strong>
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          job.api_status?.toLowerCase() === "done"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/50"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {job.api_status || "Fetching"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => {
                          if (canManageJob(job)) {
                            setActiveDetailModal({ type: "VCR", job });
                          }
                        }}
                        disabled={!canManageJob(job)}
                        title={
                          !canManageJob(job) ? "Bukan job Anda" : undefined
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                          canManageJob(job)
                            ? "bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            : "bg-slate-50 text-slate-300 cursor-not-allowed"
                        }`}
                      >
                        {job.vcr_status || "empty"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => {
                          if (canManageJob(job)) {
                            setActiveDetailModal({ type: "PNR", job });
                          }
                        }}
                        disabled={!canManageJob(job)}
                        title={
                          !canManageJob(job) ? "Bukan job Anda" : undefined
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                          canManageJob(job)
                            ? "bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            : "bg-slate-50 text-slate-300 cursor-not-allowed"
                        }`}
                      >
                        {job.pnr_status || "empty"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => {
                          if (canManageJob(job)) {
                            setOverrideJobId(job.id);
                          }
                        }}
                        disabled={!canManageJob(job)}
                        title={
                          !canManageJob(job) ? "Bukan job Anda" : undefined
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                          canManageJob(job)
                            ? "bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            : "bg-slate-50 text-slate-300 cursor-not-allowed"
                        }`}
                      >
                        {job.manual_status || "empty"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => setExportJobId(job.id)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-medium transition cursor-pointer"
                      >
                        Export
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          statusColors[job.status] ?? statusColors.UNKNOWN
                        }`}
                      >
                        {job.status || "UNKNOWN"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => openDeleteModal(job)}
                        title="Hapus job ini"
                        className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-[11px] font-medium transition bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                      >
                        <svg
                          className="w-3.5 h-3.5 mr-1"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION CONTROLS */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50/50 border-t border-slate-200 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-500">
              Page <strong className="text-slate-700">{page}</strong> of{" "}
              <strong className="text-slate-700">{totalPages || 1}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-1.5 text-slate-500">
              <span>Show:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
              <span>Entries per page</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
              disabled={page === 1}
              className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Previous
            </button>
            <button
              onClick={() =>
                setPage((prev) => (page < totalPages ? prev + 1 : prev))
              }
              disabled={page >= totalPages}
              className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg font-medium hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* MODALS */}
      {activeDetailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden border border-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {activeDetailModal.type} (Job: {activeDetailModal.job.id})
              </h3>
              <button
                onClick={() => setActiveDetailModal(null)}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4 text-center">
              <p className="text-xs text-slate-500">
                Download MACRO or Upload{" "}
                <strong className="text-slate-700">
                  {activeDetailModal.type}
                </strong>
                :
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => {
                    if (activeDetailModal.type === "VCR") {
                      downloadVcrhPrint(activeDetailModal.job.id);
                    } else if (activeDetailModal.type === "PNR") {
                      downloadPnrPrint(activeDetailModal.job.id);
                    } else {
                      alert(`Download ${activeDetailModal.type}`);
                    }
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-medium transition cursor-pointer"
                >
                  Download
                </button>
                <button
                  onClick={() => detailFileInputRef.current?.click()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-medium transition cursor-pointer"
                >
                  Upload
                </button>
                <input
                  type="file"
                  ref={detailFileInputRef}
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      const selectedFile = e.target.files[0];
                      if (activeDetailModal.type === "VCR") {
                        uploadVcrFile(activeDetailModal.job.id, selectedFile);
                      } else if (activeDetailModal.type === "PNR") {
                        uploadPnrFile(activeDetailModal.job.id, selectedFile);
                      } else if (activeDetailModal.type === "Manual") {
                        uploadManualFile(
                          activeDetailModal.job.id,
                          selectedFile,
                        );
                      }
                      setActiveDetailModal(null);
                    }
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden border border-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                Confirm delete job
              </h3>
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
                  <svg
                    className="w-6 h-6 text-red-600"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
              </div>

              <div className="text-center space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Are you sure you want to delete this job?
                </p>
                <p className="text-xs text-slate-500">
                  This action cannot be undone
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Job ID</span>
                  <span className="font-mono font-semibold text-slate-800 truncate">
                    {deleteTarget.id}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">File</span>
                  <span className="font-medium text-slate-800 truncate text-right max-w-[60%]">
                    {deleteTarget.file_name || "-"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Uploaded By</span>
                  <span className="font-medium text-slate-800">
                    {deleteTarget.uploaded_by || "Admin/System"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Type</span>
                  <span className="font-medium text-slate-800">
                    {deleteTarget.refund_type || "B2B"}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-100">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteJob}
                disabled={deleting}
                className="inline-flex items-center px-4 py-2 text-xs font-medium bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white rounded-xl transition cursor-pointer"
              >
                {deleting ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    Menghapus...
                  </>
                ) : (
                  <>
                    <svg
                      className="w-3.5 h-3.5 mr-1.5"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                    Delete
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-100">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                Upload Multiple Refund Files (CSV)
              </h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setSelectedFiles([]);
                }}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                  isDragging
                    ? "border-indigo-600 bg-indigo-50/50"
                    : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept=".csv"
                  multiple
                  className="hidden"
                />
                <div className="flex flex-col items-center justify-center space-y-2">
                  <p className="text-xs font-medium text-slate-700">
                    Drag & drop CSV file here, or{" "}
                    <span className="text-indigo-600 font-semibold">
                      Browse
                    </span>
                  </p>
                </div>
              </div>

              {selectedFiles.length > 0 && (
                <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                  <p className="text-[11px] font-semibold text-slate-700">
                    File terpilih ({selectedFiles.length}):
                  </p>
                  {selectedFiles.map((file, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs"
                    >
                      <p className="font-semibold text-slate-800 truncate pr-2">
                        {file.name}
                      </p>
                      <button
                        onClick={() => removeFile(index)}
                        className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-100">
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setSelectedFiles([]);
                }}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleUploadSubmit}
                disabled={selectedFiles.length === 0 || uploading}
                className="px-4 py-2 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-xl transition cursor-pointer"
              >
                {uploading
                  ? "Uploading..."
                  : `Upload (${selectedFiles.length}) File`}
              </button>
            </div>
          </div>
        </div>
      )}

      <ExportModal
        isOpen={!!exportJobId}
        onClose={() => setExportJobId(null)}
        jobId={exportJobId || ""}
        baseUrl={baseUrl}
      />
      <OverModal
        isOpen={!!overrideJobId}
        onClose={() => setOverrideJobId(null)}
        jobId={overrideJobId || ""}
        baseUrl={baseUrl}
        onUploadSuccess={fetchJobs}
      />
    </div>
  );
}
