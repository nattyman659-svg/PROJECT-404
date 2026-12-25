"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, GitBranch, HardDrive } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const endpoint = mode === "signin" ? "/api/auth/login" : "/api/auth/register";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();

    if (!res.ok) {
      setError(data.error || "Authentication failed");
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
            <GitBranch className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-widest">PROJECT 404</h1>
            <p className="text-xs text-slate-400">
              GitHub Tracker &middot; Powered by Neon
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-6 text-xs text-slate-400">
          <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5 text-emerald-400" /> GitHub
          </div>
          <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-sky-400" /> 5 GB Vault
          </div>
          <div className="rounded-lg bg-slate-950/60 border border-slate-800 p-2 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-violet-400" /> Neon DB
          </div>
        </div>

        <div className="flex rounded-lg bg-slate-950 p-1 mb-5 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`flex-1 py-1.5 text-sm rounded-md transition ${
              mode === "signin" ? "bg-slate-800 text-white font-medium" : "text-slate-400"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`flex-1 py-1.5 text-sm rounded-md transition ${
              mode === "signup" ? "bg-slate-800 text-white font-medium" : "text-slate-400"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 characters"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {error && (
            <div className="text-xs rounded-lg p-3 border bg-red-500/10 border-red-500/30 text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition"
          >
            {loading
              ? "Please wait..."
              : mode === "signin"
              ? "Connect Remotely"
              : "Create Account"}
          </button>
        </form>
      </div>
    </main>
  );
}