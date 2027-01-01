"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error (${res.status}). Please try again.`);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the server.");
      setLoading(false);
    }
  }

  const signin = mode === "signin";
  const field = "w-full rounded-full bg-slate-950 border border-slate-700 px-5 py-3 text-sm focus:border-emerald-400";
  return (
    <main className="min-h-screen max-w-6xl mx-auto grid lg:grid-cols-2 gap-12 items-center px-5 py-10 text-slate-100">
      <section>
        <div className="mb-6 w-fit text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="w-56 sm:w-72" />
          <p className="text-2xl font-extrabold tracking-[0.25em] text-orange-400">PROJECT 404</p>
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold leading-tight">Your code, all in one place</h1>
        <p className="mt-5 text-lg text-slate-300 max-w-md">Track your GitHub streak, keep your files safe and save your notes.</p>
        <div className="orb hidden lg:block w-64 h-64 mt-12" aria-hidden="true" />
      </section>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900/80 backdrop-blur p-7 sm:p-9 shadow-2xl">
        <h2 className="text-xl font-semibold">{signin ? "Welcome back" : "Create your account"}</h2>
        <label className="block text-sm text-slate-300">
          Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={`mt-1 ${field}`} />
        </label>
        <label className="block text-sm text-slate-300">
          Password
          <input type="password" required minLength={8} autoComplete={signin ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className={`mt-1 ${field}`} />
        </label>
        {error && <p role="alert" className="text-sm rounded-2xl p-3 border border-red-500/40 bg-red-500/10 text-red-300">{error}</p>}
        <button type="submit" disabled={loading} className="w-full py-3 rounded-full bg-emerald-400 text-slate-950 font-semibold disabled:opacity-50">
          {loading ? "Please wait..." : signin ? "Sign in" : "Create account"}
        </button>
        <button type="button" onClick={() => { setMode(signin ? "signup" : "signin"); setError(null); }} className="w-full text-sm text-slate-300 underline">
          {signin ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
