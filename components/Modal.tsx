"use client";

import React from "react";
import Cookies from "js-cookie";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId: string;
  baseUrl: string;
}

const EXPORT_OPTIONS = [
  { type: "download", label: "Download CSV" },
  { type: "manual1", label: "Download Manual Upload" },
  { type: "manual2", label: "Download Manual Flag" },
  { type: "manual3", label: "Download Manual Reject" },
];

export default function ExportModal({
  isOpen,
  onClose,
  jobId,
  baseUrl,
}: ExportModalProps) {
  if (!isOpen) return null;

  const downloadFile = async (type: string) => {
    try {
      const token = Cookies.get("auth_token");
      const res = await fetch(`${baseUrl}/jobs/${jobId}/${type}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || `Gagal download (${res.status})`);
      }

      const disposition = res.headers.get("Content-Disposition") || "";
      const filename =
        disposition.match(/filename="?([^";]+)"?/)?.[1] ||
        `${type}_${jobId}.csv`;

      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onClose();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal download.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="font-bold text-slate-900 text-sm">
            Export Refund Data
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 text-center">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto">
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Choose an export option
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Job ID: <span className="font-mono text-slate-700">{jobId}</span>
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="px-6 pb-6 space-y-2">
          {EXPORT_OPTIONS.map((option) => (
            <button
              key={option.type}
              onClick={() => downloadFile(option.type)}
              className="w-full px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-indigo-700 hover:text-white rounded-xl shadow-sm transition cursor-pointer"
            >
              {option.label}
            </button>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-100">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200/60 rounded-xl transition cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
