"use client";

import React, { useState } from "react";
import Cookies from "js-cookie";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://192.168.197.254:8084";

interface LoginUserData {
  id: string;
  name: string;
  agent_name?: string;
  role: string;
  is_active?: boolean;
}

interface LoginResponse {
  success?: boolean;
  message?: string;
  token?: string;
  user?: LoginUserData;
}

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const currentID = username.trim();
    const currentPassword = password;

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id: currentID,
          password: currentPassword,
        }),
      });

      const data: LoginResponse = await res.json().catch(() => ({}));

      if (!res.ok || !data.token || !data.user) {
        setError(data.message || "ID atau password salah.");
        setLoading(false);
        return;
      }

      const cookieOptions: Cookies.CookieAttributes = {
        expires: 1,
        path: "/",
        sameSite: "lax",
      };

      const sessionData = {
        id: String(data.user.id),
        username: String(data.user.id),
        name: data.user.name || "",
        agent_name: data.user.agent_name || "",
        role: data.user.role || "",
        is_active: data.user.is_active ?? true,
      };

      Cookies.remove("user_auth", { path: "/" });
      Cookies.remove("auth_token", { path: "/" });
      Cookies.remove("staff_name", { path: "/" });

      Cookies.set("auth_token", data.token, cookieOptions);
      Cookies.set("user_auth", JSON.stringify(sessionData), cookieOptions);

      // Kompatibel dengan UploadRefundCSV yang membaca cookie staff_name
      if (sessionData.name) {
        Cookies.set("staff_name", sessionData.name, cookieOptions);
      }

      window.location.replace("/");
    } catch {
      setError("Gagal terhubung ke server login.");
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen relative flex items-center justify-center px-4 font-poppins bg-cover bg-center"
      style={{ backgroundImage: "url('/wpo.png')" }}
    >
      {/* Logo - pojok kiri atas */}
      <div className="absolute top-1 left-6 mb-2">
        <div
          className="h-16 w-50 bg-orange-200"
          style={{
            maskImage: "url('/liongroup.png')",
            maskRepeat: "no-repeat",
            maskPosition: "center",
            maskSize: "contain",
            WebkitMaskImage: "url('/liongroup.png')",
            WebkitMaskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
            WebkitMaskSize: "contain",
          }}
        />
      </div>

      {/* Kotak login tetap di tengah */}
      <div className="w-[560px] scale-80 origin-top translate-y-16">
        <div className="text-center mb-4">
          <h1 className="text-orange-200 text-3xl font-black uppercase tracking-wide">
            Refund Value Validator
          </h1>
        </div>
        <div className="bg-white border-4 border-orange-200 rounded-xl p-8 shadow-lg">
          <form onSubmit={handleLogin} className="space-y-5">
            {/* User ID */}
            <div>
              <input
                name="username"
                type="text"
                required
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError("");
                }}
                className={`mt-2 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 transition-all ${
                  error
                    ? "border-red-500 bg-red-50 animate-[borderPulse_1s_ease-in-out_infinite]"
                    : "border-slate-200 bg-slate-50 focus:bg-white"
                }`}
                placeholder="User ID"
              />
            </div>

            {/* Password */}
            <div>
              <input
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
                className={`mt-2 block w-full rounded-xl px-4 py-3 font-bold text-sm text-slate-800 outline-none border-2 transition-all ${
                  error
                    ? "border-red-500 bg-red-50 animate-pulse"
                    : "border-slate-200 bg-slate-50 focus:bg-white"
                }`}
                placeholder="Password"
              />
            </div>

            {error && (
              <p className="text-xs font-bold text-red-600 text-center">
                {error}
              </p>
            )}

            {/* Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-orange-200 py-3.5 text-sm font-black uppercase tracking-wide text-white transition-all hover:bg-red-600 hover:border-red-600 hover:text-white hover:active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Logging in..." : "Login"}
            </button>
          </form>

          {/* Footer */}
          <p className="mt-7 text-center text-[10px] font-bold uppercase tracking-wider text-slate-300">
            © 2026 - Internal Control Data Analyst & Team Refund
          </p>
        </div>
      </div>
    </div>
  );
}
