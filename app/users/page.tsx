"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Cookies from "js-cookie";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://192.168.197.254:8084";

interface UserData {
  id: string;
  name: string;
  agent_name?: string;
  role: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface UsersResponse {
  data?: UserData[];
  success?: boolean;
  total?: number;
  message?: string;
}

interface MutationResponse {
  success?: boolean;
  message?: string;
  id?: string;
}

const ROLES = ["SUPER ADMIN", "ADMIN", "USER", "VIEW"] as const;

export default function UsersPage() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ===== FILTER STATE =====
  const [filterId, setFilterId] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterAgent, setFilterAgent] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Add modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addError, setAddError] = useState("");
  const [addForm, setAddForm] = useState({
    id: "",
    name: "",
    agent_name: "",
    password: "",
    role: "USER",
  });

  // Edit modal
  const [editTarget, setEditTarget] = useState<UserData | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState("");
  const [editForm, setEditForm] = useState({
    name: "",
    agent_name: "",
    role: "USER",
    password: "",
    is_active: true,
  });

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<UserData | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const authHeaders = () => {
    const token = Cookies.get("auth_token");
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  // ===== FETCH USERS (dengan filter) =====
  const fetchUsers = useCallback(
    async (opts?: { id?: string; role?: string; agent?: string }) => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        const idVal = (opts?.id ?? filterId).trim();
        const roleVal = (opts?.role ?? filterRole).trim();
        const agentVal = (opts?.agent ?? filterAgent).trim();

        if (idVal) params.set("user_id", idVal);
        if (roleVal) params.set("role", roleVal);
        if (agentVal) params.set("agent_name", agentVal);

        const qs = params.toString();
        const url = `${API_BASE_URL}/api/auth/users${qs ? `?${qs}` : ""}`;

        const res = await fetch(url, {
          method: "GET",
          headers: authHeaders(),
          credentials: "include",
        });

        const data: UsersResponse = await res.json().catch(() => ({}));

        if (!res.ok || !data.success) {
          setError(data.message || "Gagal memuat daftar user.");
          setUsers([]);
        } else {
          setUsers(data.data || []);
        }
      } catch {
        setError("Gagal terhubung ke server.");
        setUsers([]);
      } finally {
        setLoading(false);
      }
    },
    [filterId, filterRole, filterAgent],
  );

  // Initial load
  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced fetch saat filter ID/Agent berubah (ketikan)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchUsers();
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterId, filterAgent]);

  // Fetch langsung saat role berubah (select)
  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterRole]);

  // ===== ADD =====
  const openAddModal = () => {
    setAddForm({
      id: "",
      name: "",
      agent_name: "",
      password: "",
      role: "USER",
    });
    setAddError("");
    setShowAddModal(true);
  };

  const closeAddModal = () => {
    if (addSubmitting) return;
    setShowAddModal(false);
    setAddError("");
  };

  const handleAddSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAddError("");

    if (!addForm.id.trim() || !addForm.name.trim() || !addForm.password) {
      setAddError("ID, Nama, dan Password wajib diisi.");
      return;
    }

    setAddSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: authHeaders(),
        credentials: "include",
        body: JSON.stringify({
          id: addForm.id.trim(),
          name: addForm.name.trim(),
          agent_name: addForm.agent_name.trim(),
          password: addForm.password,
          role: addForm.role,
        }),
      });

      const data: MutationResponse = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        setAddError(data.message || "Gagal menambahkan user.");
        setAddSubmitting(false);
        return;
      }

      setAddSubmitting(false);
      setShowAddModal(false);
      await fetchUsers();
    } catch {
      setAddError("Gagal terhubung ke server.");
      setAddSubmitting(false);
    }
  };

  // ===== EDIT =====
  const openEditModal = (u: UserData) => {
    setEditTarget(u);
    setEditForm({
      name: u.name || "",
      agent_name: u.agent_name || "",
      role: u.role || "USER",
      password: "",
      is_active: u.is_active ?? true,
    });
    setEditError("");
  };

  const closeEditModal = () => {
    if (editSubmitting) return;
    setEditTarget(null);
    setEditError("");
  };

  const handleEditSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditError("");

    const payload: Record<string, unknown> = {};
    if (editForm.name.trim()) payload.name = editForm.name.trim();
    if (editForm.agent_name.trim())
      payload.agent_name = editForm.agent_name.trim();
    if (editForm.role) payload.role = editForm.role;
    if (editForm.password.trim()) payload.password = editForm.password;
    payload.is_active = editForm.is_active;

    setEditSubmitting(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/auth/users/${encodeURIComponent(editTarget.id)}`,
        {
          method: "PATCH",
          headers: authHeaders(),
          credentials: "include",
          body: JSON.stringify(payload),
        },
      );

      const data: MutationResponse = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        setEditError(data.message || "Gagal mengupdate user.");
        setEditSubmitting(false);
        return;
      }

      setEditSubmitting(false);
      setEditTarget(null);
      await fetchUsers();
    } catch {
      setEditError("Gagal terhubung ke server.");
      setEditSubmitting(false);
    }
  };

  // ===== DELETE =====
  const openDeleteModal = (u: UserData) => {
    setDeleteTarget(u);
    setDeleteError("");
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError("");
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/auth/users/${encodeURIComponent(deleteTarget.id)}`,
        {
          method: "DELETE",
          headers: authHeaders(),
          credentials: "include",
        },
      );

      const data: MutationResponse = await res.json().catch(() => ({}));

      if (!res.ok || data.success === false) {
        setDeleteError(data.message || "Gagal menghapus user.");
        setDeleting(false);
        return;
      }

      setDeleting(false);
      setDeleteTarget(null);
      await fetchUsers();
    } catch {
      setDeleteError("Gagal terhubung ke server.");
      setDeleting(false);
    }
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "-";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const resetFilters = () => {
    setFilterId("");
    setFilterRole("");
    setFilterAgent("");
    // fetch akan otomatis ter-trigger oleh useEffect
  };

  const hasActiveFilter =
    filterId.trim() !== "" || filterRole !== "" || filterAgent.trim() !== "";

  return (
    <div className="min-h-screen bg-slate-50 font-poppins px-6 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-wide text-slate-800">
              User Management
            </h1>
          </div>
          <button
            onClick={openAddModal}
            className="rounded-xl bg-orange-200 px-5 py-3 text-sm font-black uppercase tracking-wide text-white transition-all hover:bg-red-600 hover:active:scale-[0.98] cursor-pointer"
          >
            + Add User
          </button>
        </div>

        {/* ===== FILTER BAR ===== */}
        <div className="mb-4 bg-white border-2 border-orange-200 rounded-xl p-4 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {/* Search ID */}
            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Search ID
              </label>
              <input
                type="text"
                value={filterId}
                onChange={(e) => setFilterId(e.target.value)}
                className="mt-1.5 block w-full rounded-xl px-4 py-2.5 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-300 transition-all"
              />
            </div>

            {/* Role */}
            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Role
              </label>
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="mt-1.5 block w-full rounded-xl px-4 py-2.5 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-300 transition-all cursor-pointer"
              >
                <option value="">All Roles</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            {/* Agent Name */}
            <div>
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Agent Name
              </label>
              <input
                type="text"
                value={filterAgent}
                onChange={(e) => setFilterAgent(e.target.value)}
                className="mt-1.5 block w-full rounded-xl px-4 py-2.5 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-300 transition-all"
              />
            </div>

            {/* Reset */}
            <div className="flex items-end">
              <button
                type="button"
                onClick={resetFilters}
                disabled={!hasActiveFilter}
                className="w-full rounded-xl border-2 border-slate-200 py-2.5 text-xs font-black uppercase tracking-wide text-slate-500 hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Reset Filter
              </button>
            </div>
          </div>

          {hasActiveFilter && (
            <p className="mt-2 text-[11px] font-bold text-slate-400">
              Filter aktif — menampilkan {users.length} user
            </p>
          )}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border-2 border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-600">
            {error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white border-4 border-orange-200 rounded-xl shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-orange-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Create at</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-slate-400 font-bold"
                    >
                      Memuat data...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-slate-400 font-bold"
                    >
                      {hasActiveFilter
                        ? "Tidak ada user yang cocok dengan filter."
                        : "Belum ada user."}
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr
                      key={u.id}
                      className="border-t border-slate-100 hover:bg-orange-50/40 transition-colors"
                    >
                      <td className="px-4 py-3 font-black text-slate-800">
                        {u.id}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-700">
                        {u.name}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {u.agent_name || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wide ${
                            u.role === "SUPER ADMIN"
                              ? "bg-red-100 text-red-700"
                              : u.role === "ADMIN"
                                ? "bg-orange-100 text-orange-700"
                                : u.role === "USER"
                                  ? "bg-blue-100 text-blue-700"
                                  : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                            u.is_active ? "text-green-600" : "text-slate-400"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              u.is_active ? "bg-green-500" : "bg-slate-300"
                            }`}
                          />
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400 font-bold">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEditModal(u)}
                            className="rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-slate-600 hover:bg-slate-200 transition cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => openDeleteModal(u)}
                            className="rounded-lg bg-red-50 px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-red-600 hover:bg-red-100 transition cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ================= ADD MODAL ================= */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={closeAddModal}
        >
          <div
            className="w-full max-w-md bg-white border-4 border-orange-200 rounded-xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black uppercase tracking-wide text-slate-800">
                Add User
              </h2>
              <button
                onClick={closeAddModal}
                disabled={addSubmitting}
                className="text-slate-400 hover:text-red-600 font-black text-xl leading-none cursor-pointer disabled:opacity-40"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  User ID
                </label>
                <input
                  type="number"
                  required
                  value={addForm.id}
                  onChange={(e) => {
                    setAddForm({ ...addForm, id: e.target.value });
                    setAddError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Nama
                </label>
                <input
                  type="text"
                  required
                  value={addForm.name}
                  onChange={(e) => {
                    setAddForm({ ...addForm, name: e.target.value });
                    setAddError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Agent Name
                </label>
                <input
                  type="text"
                  value={addForm.agent_name}
                  onChange={(e) => {
                    setAddForm({ ...addForm, agent_name: e.target.value });
                    setAddError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={addForm.password}
                  onChange={(e) => {
                    setAddForm({ ...addForm, password: e.target.value });
                    setAddError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Role
                </label>
                <select
                  value={addForm.role}
                  onChange={(e) => {
                    setAddForm({ ...addForm, role: e.target.value });
                    setAddError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all cursor-pointer"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {addError && (
                <p className="text-xs font-bold text-red-600 text-center">
                  {addError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={addSubmitting}
                  className="flex-1 rounded-xl border-2 border-slate-200 py-3 text-sm font-black uppercase tracking-wide text-slate-500 hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addSubmitting}
                  className="flex-1 rounded-xl bg-orange-200 py-3 text-sm font-black uppercase tracking-wide text-white transition-all hover:bg-red-600 hover:active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  {addSubmitting ? "Saving..." : "Save User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= EDIT MODAL ================= */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={closeEditModal}
        >
          <div
            className="w-full max-w-md bg-white border-4 border-orange-200 rounded-xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black uppercase tracking-wide text-slate-800">
                Edit User
              </h2>
              <button
                onClick={closeEditModal}
                disabled={editSubmitting}
                className="text-slate-400 hover:text-red-600 font-black text-xl leading-none cursor-pointer disabled:opacity-40"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="mb-4 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2 text-xs font-bold text-slate-500">
              User ID: <span className="text-slate-800">{editTarget.id}</span>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Nama
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => {
                    setEditForm({ ...editForm, name: e.target.value });
                    setEditError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Agent Name
                </label>
                <input
                  type="text"
                  value={editForm.agent_name}
                  onChange={(e) => {
                    setEditForm({ ...editForm, agent_name: e.target.value });
                    setEditError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Role
                </label>
                <select
                  value={editForm.role}
                  onChange={(e) => {
                    setEditForm({ ...editForm, role: e.target.value });
                    setEditError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all cursor-pointer"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  New Password{" "}
                  <span className="text-slate-300">(optional)</span>
                </label>
                <input
                  type="password"
                  value={editForm.password}
                  onChange={(e) => {
                    setEditForm({ ...editForm, password: e.target.value });
                    setEditError("");
                  }}
                  className="mt-1.5 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 border-slate-200 bg-slate-50 focus:bg-white transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Status
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm({ ...editForm, is_active: true })
                    }
                    className={`flex-1 rounded-xl py-2.5 text-xs font-black uppercase tracking-wide transition cursor-pointer ${
                      editForm.is_active
                        ? "bg-green-500 text-white"
                        : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                    }`}
                  >
                    Active
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm({ ...editForm, is_active: false })
                    }
                    className={`flex-1 rounded-xl py-2.5 text-xs font-black uppercase tracking-wide transition cursor-pointer ${
                      !editForm.is_active
                        ? "bg-red-500 text-white"
                        : "bg-slate-100 text-slate-400 hover:bg-slate-200"
                    }`}
                  >
                    Inactive
                  </button>
                </div>
              </div>

              {editError && (
                <p className="text-xs font-bold text-red-600 text-center">
                  {editError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={editSubmitting}
                  className="flex-1 rounded-xl border-2 border-slate-200 py-3 text-sm font-black uppercase tracking-wide text-slate-500 hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="flex-1 rounded-xl bg-orange-200 py-3 text-sm font-black uppercase tracking-wide text-white transition-all hover:bg-red-600 hover:active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  {editSubmitting ? "Saving..." : "Update User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= DELETE MODAL ================= */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={closeDeleteModal}
        >
          <div
            className="w-full max-w-sm bg-white border-4 border-red-200 rounded-xl p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-black uppercase tracking-wide text-slate-800">
                Delete User
              </h2>
              <button
                onClick={closeDeleteModal}
                disabled={deleting}
                className="text-slate-400 hover:text-red-600 font-black text-xl leading-none cursor-pointer disabled:opacity-40"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="flex justify-center mb-4">
              <div className="h-12 w-12 rounded-full bg-red-50 flex items-center justify-center">
                <svg
                  className="h-6 w-6 text-red-600"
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

            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">ID</span>
                <span className="font-mono font-bold text-slate-800">
                  {deleteTarget.id}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Nama</span>
                <span className="font-bold text-slate-800">
                  {deleteTarget.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Role</span>
                <span className="font-bold text-slate-800">
                  {deleteTarget.role}
                </span>
              </div>
            </div>

            {deleteError && (
              <p className="mt-3 text-xs font-bold text-red-600 text-center">
                {deleteError}
              </p>
            )}

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="flex-1 rounded-xl border-2 border-slate-200 py-3 text-sm font-black uppercase tracking-wide text-slate-500 hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-black uppercase tracking-wide text-white transition-all hover:bg-red-700 hover:active:scale-[0.98] disabled:opacity-60 cursor-pointer"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
