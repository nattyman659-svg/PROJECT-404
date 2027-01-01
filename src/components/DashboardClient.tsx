"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GitBranch,
  GitCommit,
  GitPullRequest,
  HardDrive,
  Database,
  Settings,
  LogOut,
  RefreshCw,
  Upload,
  Trash2,
  Download,
  ExternalLink,
  Plus,
  Lock,
  Star,
  AlertCircle,
  Flame,
  Trophy,
  Calendar,
  Zap,
  CheckCircle2,
  Copy,
  Check,
  FileText,
  Sparkles,
} from "lucide-react";

type Tab = "github" | "files" | "data" | "settings";

interface Repo {
  id: number;
  name: string;
  fullName: string;
  description: string | null;
  url: string;
  language: string | null;
  stars: number;
  openIssues: number;
  isPrivate: boolean;
  pushedAt: string;
}

interface CommitItem {
  repo: string;
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

interface GhEvent {
  id: string;
  type: string;
  repo: string;
  createdAt: string;
}

interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface ContributionWeek {
  days: ContributionDay[];
}

interface ContributionsData {
  source: "graphql" | "events";
  totalContributions: number;
  currentStreak: number;
  longestStreak: number;
  contributedToday: boolean;
  todayCount: number;
  activeDays: number;
  last7Days: number;
  last30Days: number;
  commitTotal: number | null;
  prTotal: number | null;
  issueTotal: number | null;
  weeks: ContributionWeek[];
}

interface GhProfile {
  name: string;
  avatarUrl: string;
  bio: string;
}

interface VaultFile {
  id: string;
  name: string;
  storage_key: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  downloadUrl: string;
}

interface NoteItem {
  id: string;
  title: string;
  content: string;
  repo_tag: string;
  category: string;
  created_at: string;
}

const HEATMAP_COLORS: Record<number, string> = {
  0: "bg-[#14225c] border-[#22336f]",
  1: "bg-[#14506a] border-[#1b6a82]",
  2: "bg-[#1c8f99] border-[#29a9ae]",
  3: "bg-[#45d3c8] border-[#5fe3d8]",
  4: "bg-[#70f8e8] border-[#b5fdf4]",
};

const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  HTML: "#e34c26",
  CSS: "#663399",
  Rust: "#dea584",
  Go: "#00ADD8",
  Java: "#b07219",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  PHP: "#4F5D95",
  Shell: "#89e051",
  Kotlin: "#A97BFF",
  Swift: "#F05138",
  Dart: "#00B4AB",
};

const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB Neon Free

// One safe request helper: never throws, and sends you to sign in if the session ended
async function api(url: string, init?: RequestInit) {
  try {
    const res = await fetch(url, init);
    if (res.status === 401) window.location.href = "/login";
    const data = await res.json().catch(() => ({}));
    if (!res.ok && !data.error) data.error = `Server error (${res.status})`;
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: "Network problem. Check your connection." } as Record<string, never> & { error: string } };
  }
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function timeAgo(iso: string) {
  if (!iso) return "";
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatReadableDate(dateStr: string) {
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function ContributionHeatmap({
  data,
  onOpenSettings,
}: {
  data: ContributionsData;
  onOpenSettings: () => void;
}) {
  const [hovered, setHovered] = useState<ContributionDay | null>(null);

  const monthLabels = useMemo(() => {
    const labels: Array<{ index: number; label: string }> = [];
    let lastMonth = -1;
    data.weeks.forEach((week, idx) => {
      const firstDay = week.days[0];
      if (!firstDay) return;
      const d = new Date(`${firstDay.date}T00:00:00Z`);
      const m = d.getUTCMonth();
      if (m !== lastMonth) {
        labels.push({
          index: idx,
          label: d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
        });
        lastMonth = m;
      }
    });
    return labels;
  }, [data.weeks]);

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-xl p-5 shadow-xl shadow-black/20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-400" />
            {data.totalContributions.toLocaleString()} contributions in the last year
          </h3>
          {data.source === "events" && (
            <button
              onClick={onOpenSettings}
              className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 transition"
            >
              Public events only &middot; Add token for full 365-day graph
            </button>
          )}
        </div>

        <div className="text-xs text-slate-400 h-5 flex items-center">
          {hovered ? (
            <span className="text-slate-200 font-medium">
              <span className="text-emerald-400 font-bold">
                {hovered.count} {hovered.count === 1 ? "contribution" : "contributions"}
              </span>{" "}
              on {formatReadableDate(hovered.date)}
            </span>
          ) : (
            <span>Hover any square to inspect activity</span>
          )}
        </div>
      </div>

      {/* Scrollable Heatmap */}
      <div className="overflow-x-auto pb-2">
        <div className="inline-block min-w-max">
          {/* Month labels */}
          <div className="flex pl-8 mb-1.5 relative h-4">
            {monthLabels.map((m) => (
              <span
                key={`${m.label}-${m.index}`}
                className="text-[10px] text-slate-500 absolute"
                style={{ left: `${32 + m.index * 15}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex gap-1.5">
            {/* Day labels */}
            <div className="grid grid-rows-7 gap-[3px] pr-1 text-[10px] text-slate-500 leading-[12px]">
              <span />
              <span>Mon</span>
              <span />
              <span>Wed</span>
              <span />
              <span>Fri</span>
              <span />
            </div>

            {/* 52-week Grid */}
            <div className="flex gap-[3px]">
              {data.weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {week.days.map((day) => (
                    <div
                      key={day.date}
                      onMouseEnter={() => setHovered(day)}
                      onMouseLeave={() => setHovered(null)}
                      title={`${day.count} contribution${day.count === 1 ? "" : "s"} on ${day.date}`}
                      className={`w-[12px] h-[12px] rounded-[3px] border transition-transform hover:scale-125 hover:ring-1 hover:ring-white/50 cursor-pointer ${HEATMAP_COLORS[day.level]}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer stats + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-2 border-t border-slate-800/70 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          {data.commitTotal !== null && (
            <span className="flex items-center gap-1.5">
              <GitCommit className="w-3.5 h-3.5 text-emerald-400" />
              <strong className="text-slate-200">{data.commitTotal}</strong> commits
            </span>
          )}
          {data.prTotal !== null && (
            <span className="flex items-center gap-1.5">
              <GitPullRequest className="w-3.5 h-3.5 text-violet-400" />
              <strong className="text-slate-200">{data.prTotal}</strong> PRs
            </span>
          )}
          {data.issueTotal !== null && (
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-sky-400" />
              <strong className="text-slate-200">{data.issueTotal}</strong> issues
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <strong className="text-slate-200">{data.last30Days}</strong> in last 30d
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className={`w-[11px] h-[11px] rounded-[2px] border ${HEATMAP_COLORS[lvl]}`}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

export default function DashboardClient({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("github");
  const [banner, setBanner] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const [ghLoading, setGhLoading] = useState(false);
  const [ghConfigured, setGhConfigured] = useState(true);
  const [ghUsername, setGhUsername] = useState("");
  const [ghProfile, setGhProfile] = useState<GhProfile | null>(null);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [commits, setCommits] = useState<CommitItem[]>([]);
  const [events, setEvents] = useState<GhEvent[]>([]);
  const [contributions, setContributions] = useState<ContributionsData | null>(null);

  const [files, setFiles] = useState<VaultFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [fileQuery, setFileQuery] = useState("");

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteRepo, setNoteRepo] = useState("");
  const [noteCategory, setNoteCategory] = useState("note");
  const [noteQuery, setNoteQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [settingUsername, setSettingUsername] = useState("");
  const [settingToken, setSettingToken] = useState("");
  const [hasSavedToken, setHasSavedToken] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadGitHub = useCallback(async () => {
    setGhLoading(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const { ok, data } = await api(`/api/github?tz=${encodeURIComponent(tz)}`);
      if (!ok) {
        setBanner({ type: "error", text: data.error || "GitHub fetch failed" });
      } else {
        setGhConfigured(data.configured);
        setGhUsername(data.username || "");
        setGhProfile(data.profile || null);
        setRepos(data.repos || []);
        setCommits(data.commits || []);
        setEvents(data.events || []);
        setContributions(data.contributions || null);
      }
    } finally {
      setGhLoading(false);
    }
  }, []);

  const loadFiles = useCallback(async () => {
    const { ok, data } = await api("/api/files");
    if (ok) setFiles(data.files || []);
    else setBanner({ type: "error", text: data.error });
  }, []);

  const loadNotes = useCallback(async () => {
    const { ok, data } = await api("/api/notes");
    if (ok) setNotes(data.notes || []);
    else setBanner({ type: "error", text: data.error });
  }, []);

  const loadSettings = useCallback(async () => {
    const { ok, data } = await api("/api/settings");
    if (ok) {
      setSettingUsername(data.githubUsername || "");
      setHasSavedToken(Boolean(data.hasToken));
    }
  }, []);

  useEffect(() => {
    loadGitHub();
    loadFiles();
    loadNotes();
    loadSettings();
  }, [loadGitHub, loadFiles, loadNotes, loadSettings]);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  // Uploads one file, or every file in a folder, one after another
  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    const list = picked.filter((f) => !/(^|\/)(node_modules|\.git)\//.test(f.webkitRelativePath));
    if (!list.length) return;
    setUploading(true);
    setBanner(null);
    const failed: string[] = [];

    for (const [i, file] of list.entries()) {
      const name = file.webkitRelativePath || file.name;
      setBanner({ type: "ok", text: `Uploading ${i + 1} of ${list.length}: ${name}` });
      try {
        const contentType = file.type || "application/octet-stream";
        const json = { "Content-Type": "application/json" };
        const pre = await api("/api/files/presign", { method: "POST", headers: json, body: JSON.stringify({ fileName: name, contentType }) });
        if (!pre.ok) throw new Error(pre.data.error);
        const put = await fetch(pre.data.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file });
        if (!put.ok) throw new Error("Storage rejected the file");
        const meta = await api("/api/files", { method: "POST", headers: json, body: JSON.stringify({ name, storageKey: pre.data.storageKey, mimeType: contentType, sizeBytes: file.size }) });
        if (!meta.ok) throw new Error(meta.data.error);
      } catch (err) {
        failed.push(`${name} (${err instanceof Error ? err.message : "failed"})`);
      }
    }

    await loadFiles();
    setUploading(false);
    setBanner(
      failed.length
        ? { type: "error", text: `${failed.length} of ${list.length} failed: ${failed.slice(0, 3).join(", ")}` }
        : { type: "ok", text: `Uploaded ${list.length} ${list.length === 1 ? "file" : "files"}.` }
    );
  }

  async function handleDeleteFile(id: string) {
    if (!window.confirm("Delete this file for good?")) return;
    const { ok, data } = await api(`/api/files?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (ok) setFiles((prev) => prev.filter((f) => f.id !== id));
    setBanner(ok ? { type: "ok", text: "File deleted." } : { type: "error", text: data.error });
  }

  async function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: noteTitle,
        content: noteContent,
        repo_tag: noteRepo,
        category: noteCategory,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotes((prev) => [data.note, ...prev]);
      setNoteTitle("");
      setNoteContent("");
      setNoteRepo("");
      setBanner({ type: "ok", text: "Saved permanently to Neon Postgres." });
    } else {
      setBanner({ type: "error", text: data.error || "Failed to save note" });
    }
  }

  async function handleDeleteNote(id: string) {
    if (!window.confirm("Delete this note for good?")) return;
    const { ok, data } = await api(`/api/notes?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (ok) setNotes((prev) => prev.filter((n) => n.id !== id));
    else setBanner({ type: "error", text: data.error });
  }

  async function handleCopyNote(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setBanner({ type: "error", text: "Could not copy. Select the text instead." });
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setBanner(null);

    const { ok, data } = await api("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ githubUsername: settingUsername, githubToken: settingToken }),
    });
    if (ok) {
      setSettingToken("");
      await loadSettings();
      await loadGitHub();
      setBanner({ type: "ok", text: "GitHub settings saved." });
    } else {
      setBanner({ type: "error", text: data.error });
    }
    setSavingSettings(false);
  }

  async function handleClearToken() {
    const { ok, data } = await api("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ githubUsername: settingUsername, clearToken: true }),
    });
    if (!ok) return setBanner({ type: "error", text: data.error });
    setHasSavedToken(false);
    setBanner({ type: "ok", text: "GitHub token removed." });
    loadGitHub();
  }

  const totalStorageBytes = files.reduce((sum, f) => sum + f.size_bytes, 0);
  const storagePct = Math.min(100, (totalStorageBytes / STORAGE_LIMIT_BYTES) * 100);
  const filteredFiles = files.filter((f) =>
    f.name.toLowerCase().includes(fileQuery.toLowerCase())
  );
  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(noteQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(noteQuery.toLowerCase()) ||
      n.repo_tag.toLowerCase().includes(noteQuery.toLowerCase())
  );

  const streak = contributions?.currentStreak ?? 0;
  const contributedToday = contributions?.contributedToday ?? false;

  return (
    <div className="min-h-screen bg-transparent text-slate-100 relative overflow-x-clip">
      {/* Subtle ambient background glow */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.12),transparent_45%),radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.08),transparent_40%)]" />

      {/* Header */}
      <header className="border-b border-slate-800/70 bg-[#0b101a]/80 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="relative p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/25 to-cyan-500/15 border border-emerald-500/30 text-emerald-400 shadow-lg shadow-emerald-500/10">
              <GitBranch className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold tracking-[0.18em] text-sm text-white">PROJECT 404</h1>
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {userEmail}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {streak > 0 && (
              <div
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${
                  contributedToday
                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                    : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {streak}d streak
              </div>
            )}

            <button
              onClick={handleSignOut}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl border border-slate-700/80 bg-slate-900/60 hover:bg-slate-800 text-slate-300 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-6xl mx-auto px-4 pb-2.5 flex gap-1.5 overflow-x-auto">
          {[
            { id: "github" as Tab, label: "GitHub Tracker", icon: GitBranch },
            { id: "files" as Tab, label: `File Vault (${files.length})`, icon: HardDrive },
            { id: "data" as Tab, label: `Data Vault (${notes.length})`, icon: Database },
            { id: "settings" as Tab, label: "Settings", icon: Settings },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition whitespace-nowrap border ${
                tab === id
                  ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300 shadow-sm shadow-emerald-500/10"
                  : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="relative max-w-6xl mx-auto px-4 py-6 space-y-6">
        {banner && (
          <div
            className={`text-sm rounded-xl px-4 py-3 border flex items-center justify-between backdrop-blur ${
              banner.type === "error"
                ? "bg-red-500/10 border-red-500/30 text-red-300"
                : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
            }`}
          >
            <span>{banner.text}</span>
            <button onClick={() => setBanner(null)} className="text-xs opacity-70 hover:opacity-100">
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: GITHUB TRACKER */}
        {tab === "github" && (
          <section className="space-y-5">
            {!ghConfigured ? (
              <div className="rounded-2xl border border-dashed border-slate-700/80 bg-slate-900/40 p-12 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-4">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-semibold text-white">Connect Your GitHub Profile</h2>
                <p className="text-sm text-slate-400 mt-1 mb-5 max-w-md mx-auto">
                  Unlock your daily streak counter, full 365-day contribution heatmap, active
                  repositories, and live commit feed.
                </p>
                <button
                  onClick={() => setTab("settings")}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition shadow-lg shadow-emerald-500/20"
                >
                  Open Settings
                </button>
              </div>
            ) : (
              <>
                {/* Profile & Refresh Top Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    {ghProfile?.avatarUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={ghProfile.avatarUrl}
                        alt={ghUsername}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl border border-slate-700/80 shadow-md"
                      />
                    )}
                    <div>
                      <h2 className="text-lg font-bold text-white leading-tight">
                        {ghProfile?.name || ghUsername || "GitHub Tracker"}
                      </h2>
                      <p className="text-xs text-slate-400">
                        @{ghUsername}
                        {ghProfile?.bio ? ` · ${ghProfile.bio}` : ""}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={loadGitHub}
                    disabled={ghLoading}
                    className="flex items-center gap-2 text-xs font-medium px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/70 disabled:opacity-50 transition w-fit"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${ghLoading ? "animate-spin" : ""}`} />
                    {ghLoading ? "Syncing..." : "Refresh Activity"}
                  </button>
                </div>

                {/* STREAK HERO GRID */}
                {contributions && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    {/* Main Streak Spotlight Card */}
                    <div
                      className={`md:col-span-5 rounded-2xl p-5 border relative overflow-hidden shadow-xl ${
                        contributedToday
                          ? "bg-gradient-to-br from-emerald-950/80 via-slate-900/90 to-slate-900/90 border-emerald-500/35 shadow-emerald-500/10"
                          : streak > 0
                          ? "bg-gradient-to-br from-amber-950/60 via-slate-900/90 to-slate-900/90 border-amber-500/35 shadow-amber-500/10"
                          : "bg-slate-900/60 border-slate-800/80"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                            Current Streak
                          </p>
                          <div className="flex items-baseline gap-2 mt-1.5">
                            <span className="text-5xl font-black tracking-tight text-white">
                              {contributions.currentStreak}
                            </span>
                            <span className="text-sm font-medium text-slate-400">
                              {contributions.currentStreak === 1 ? "day" : "days"}
                            </span>
                          </div>
                        </div>

                        <div
                          className={`p-3 rounded-2xl border ${
                            contributedToday
                              ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                              : streak > 0
                              ? "bg-amber-500/20 border-amber-400/40 text-amber-300"
                              : "bg-slate-800/80 border-slate-700 text-slate-500"
                          }`}
                        >
                          <Flame className="w-7 h-7" />
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2 text-xs">
                        {contributedToday ? (
                          <span className="flex items-center gap-1.5 text-emerald-300 font-medium">
                            <CheckCircle2 className="w-4 h-4" />
                            Streak active today ({contributions.todayCount}{" "}
                            {contributions.todayCount === 1 ? "contribution" : "contributions"})
                          </span>
                        ) : streak > 0 ? (
                          <span className="flex items-center gap-1.5 text-amber-300 font-medium">
                            <Zap className="w-4 h-4" />
                            Make 1 contribution today to extend to {streak + 1} days!
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            Push 1 commit today to start a new streak.
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Secondary Metrics */}
                    <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>Longest Streak</span>
                          <Trophy className="w-4 h-4 text-amber-400" />
                        </div>
                        <p className="text-3xl font-bold mt-2 text-white">
                          {contributions.longestStreak}
                          <span className="text-xs font-normal text-slate-500 ml-1">days</span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>Active Days</span>
                          <Calendar className="w-4 h-4 text-emerald-400" />
                        </div>
                        <p className="text-3xl font-bold mt-2 text-white">
                          {contributions.activeDays}
                          <span className="text-xs font-normal text-slate-500 ml-1">days</span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 flex flex-col justify-between col-span-2 sm:col-span-1">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>Last 7 Days</span>
                          <Zap className="w-4 h-4 text-sky-400" />
                        </div>
                        <p className="text-3xl font-bold mt-2 text-white">
                          {contributions.last7Days}
                          <span className="text-xs font-normal text-slate-500 ml-1">pts</span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 flex items-center justify-between col-span-2 sm:col-span-3">
                        <div className="flex flex-wrap items-center gap-6 text-xs">
                          <div>
                            <p className="text-slate-500">Active Repos</p>
                            <p className="text-lg font-bold text-white">{repos.length}</p>
                          </div>
                          <div>
                            <p className="text-slate-500">Total Stars</p>
                            <p className="text-lg font-bold text-amber-300">
                              {repos.reduce((s, r) => s + r.stars, 0)}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Open Issues / PRs</p>
                            <p className="text-lg font-bold text-sky-300">
                              {repos.reduce((s, r) => s + r.openIssues, 0)}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Year Total</p>
                            <p className="text-lg font-bold text-emerald-300">
                              {contributions.totalContributions}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* GITHUB CONTRIBUTION HEATMAP */}
                {contributions && (
                  <ContributionHeatmap
                    data={contributions}
                    onOpenSettings={() => setTab("settings")}
                  />
                )}

                {/* REPOS + COMMITS + ACTIVITY */}
                <div className="grid lg:grid-cols-3 gap-5">
                  <div className="lg:col-span-2 space-y-3">
                    <h3 className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                      Recently Active Repositories
                    </h3>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {repos.map((r) => (
                        <a
                          key={r.id}
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="group rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 hover:border-emerald-500/45 hover:bg-slate-900/90 transition block shadow-md shadow-black/15"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-sm text-white group-hover:text-emerald-300 transition flex items-center gap-1.5">
                              {r.isPrivate && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                              {r.name}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-600 group-hover:text-emerald-400 transition shrink-0" />
                          </div>
                          <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 min-h-[2rem]">
                            {r.description || "No description provided."}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 mt-3 pt-2.5 border-t border-slate-800/70 text-[11px] text-slate-400">
                            {r.language && (
                              <span className="flex items-center gap-1.5 text-slate-300">
                                <span
                                  className="w-2.5 h-2.5 rounded-full"
                                  style={{
                                    backgroundColor: LANG_COLORS[r.language] || "#94a3b8",
                                  }}
                                />
                                {r.language}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Star className="w-3 h-3 text-amber-400/80" /> {r.stars}
                            </span>
                            <span className="flex items-center gap-1">
                              <AlertCircle className="w-3 h-3 text-sky-400/80" /> {r.openIssues}
                            </span>
                            <span className="ml-auto text-slate-500">{timeAgo(r.pushedAt)}</span>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      <h3 className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                        Latest Commits
                      </h3>
                      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 divide-y divide-slate-800/70 overflow-hidden">
                        {commits.length === 0 && (
                          <p className="p-4 text-xs text-slate-500">No recent commits loaded.</p>
                        )}
                        {commits.map((c) => (
                          <a
                            key={c.sha}
                            href={c.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block p-3 hover:bg-slate-800/50 transition"
                          >
                            <p className="text-xs font-medium text-slate-200 line-clamp-1">
                              {c.message}
                            </p>
                            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 gap-2">
                              <span className="truncate">{c.repo}</span>
                              <span className="font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 shrink-0">
                                {c.sha}
                              </span>
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>

                    {events.length > 0 && (
                      <div className="space-y-2.5">
                        <h3 className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                          Activity Feed
                        </h3>
                        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 divide-y divide-slate-800/70 overflow-hidden">
                          {events.map((ev) => (
                            <div key={ev.id} className="p-3 text-xs flex justify-between gap-2">
                              <span className="truncate">
                                <span className="text-sky-400 font-medium">{ev.type}</span>{" "}
                                <span className="text-slate-400">{ev.repo}</span>
                              </span>
                              <span className="text-slate-500 shrink-0">
                                {timeAgo(ev.createdAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 2: NEON OBJECT STORAGE FILE VAULT */}
        {tab === "files" && (
          <section className="space-y-5">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 flex-1">
                <h2 className="text-lg font-bold text-white">Neon Object Storage Vault</h2>
                <p className="text-xs text-slate-400">
                  {formatBytes(totalStorageBytes)} used of 5.00 GB free tier ({storagePct.toFixed(1)}%)
                </p>
                <div className="w-full max-w-md h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all"
                    style={{ width: `${Math.max(storagePct, totalStorageBytes > 0 ? 1 : 0)}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer transition shadow-lg shadow-emerald-500/20 w-fit">
                <Upload className="w-4 h-4" />
                {uploading ? "Uploading..." : "Upload Files"}
                <input
                  type="file"
                  multiple
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                />
              </label>
              <label className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer transition shadow-lg shadow-emerald-500/20 w-fit">
                <Upload className="w-4 h-4" />
                {uploading ? "Uploading..." : "Upload Folder"}
                <input
                  type="file"
                  multiple
                  {...{ webkitdirectory: "" }}
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                />
              </label>
              </div>
            </div>

            <input
              type="text"
              value={fileQuery}
              onChange={(e) => setFileQuery(e.target.value)}
              placeholder="Search stored files..."
              className="w-full max-w-sm rounded-xl bg-slate-900/70 border border-slate-800 px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />

            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 divide-y divide-slate-800/70 overflow-hidden">
              {filteredFiles.length === 0 && (
                <p className="p-10 text-center text-sm text-slate-500">
                  No files stored yet. Upload builds, backups, archives, PDFs, or media.
                </p>
              )}
              {filteredFiles.map((f) => (
                <div
                  key={f.id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-slate-800/35 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 rounded-xl bg-sky-500/10 text-sky-400 shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{f.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatBytes(f.size_bytes)} &middot; {timeAgo(f.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={f.downloadUrl}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
                      title="Download"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                    <button
                      onClick={() => handleDeleteFile(f.id)}
                      className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: NEON POSTGRES DATA VAULT */}
        {tab === "data" && (
          <section className="grid lg:grid-cols-3 gap-5">
            <form
              onSubmit={handleCreateNote}
              className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 space-y-3 h-fit"
            >
              <h2 className="font-semibold text-sm flex items-center gap-2 text-white">
                <Plus className="w-4 h-4 text-emerald-400" /> Save to Neon Postgres
              </h2>
              <input
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Title (e.g. Deploy checklist, API note)"
                className="w-full rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={noteCategory}
                  onChange={(e) => setNoteCategory(e.target.value)}
                  className="rounded-xl bg-slate-950/80 border border-slate-800 px-2.5 py-2 text-xs"
                >
                  <option value="note">Note</option>
                  <option value="snippet">Code Snippet</option>
                  <option value="todo">Task / Log</option>
                  <option value="reference">Reference</option>
                </select>
                <input
                  value={noteRepo}
                  onChange={(e) => setNoteRepo(e.target.value)}
                  placeholder="Repo tag"
                  className="rounded-xl bg-slate-950/80 border border-slate-800 px-2.5 py-2 text-xs"
                />
              </div>
              <textarea
                rows={6}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Store notes, JSON data, commands, or snippets permanently..."
                className="w-full rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2 text-sm font-mono focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition shadow-lg shadow-emerald-500/15"
              >
                Save Permanently
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              <input
                type="text"
                value={noteQuery}
                onChange={(e) => setNoteQuery(e.target.value)}
                placeholder="Search saved notes, snippets, or repo tags..."
                className="w-full rounded-xl bg-slate-900/70 border border-slate-800 px-3.5 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
              <div className="space-y-3">
                {filteredNotes.length === 0 && (
                  <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-10 text-center text-sm text-slate-500">
                    No stored data entries yet.
                  </div>
                )}
                {filteredNotes.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-sm text-white">{n.title}</h3>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 uppercase">
                            {n.category}
                          </span>
                          {n.repo_tag && (
                            <span className="text-emerald-400 font-medium">#{n.repo_tag}</span>
                          )}
                          <span>{timeAgo(n.created_at)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {n.content && (
                          <button
                            onClick={() => handleCopyNote(n.id, n.content)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-slate-800 transition"
                            title="Copy content"
                          >
                            {copiedId === n.id ? (
                              <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteNote(n.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    {n.content && (
                      <pre className="text-xs text-slate-300 bg-slate-950/80 border border-slate-800/80 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap">
                        {n.content}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: SETTINGS */}
        {tab === "settings" && (
          <section className="max-w-xl rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-white">GitHub Connection</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                For the <strong className="text-slate-200">full 365-day contribution heatmap</strong>,{" "}
                <strong className="text-slate-200">accurate daily streak</strong>, and{" "}
                <strong className="text-slate-200">private repos</strong>, add a GitHub Classic
                Personal Access Token with{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">repo</code>{" "}
                and{" "}
                <code className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300">
                  read:user
                </code>{" "}
                scopes. It is AES-256-GCM encrypted before being saved in Neon Postgres.
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">GitHub Username</label>
                <input
                  value={settingUsername}
                  onChange={(e) => setSettingUsername(e.target.value)}
                  placeholder="octocat"
                  className="w-full rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Personal Access Token{" "}
                  {hasSavedToken && (
                    <span className="text-emerald-400 ml-1">(Saved &amp; encrypted)</span>
                  )}
                </label>
                <input
                  type="password"
                  value={settingToken}
                  onChange={(e) => setSettingToken(e.target.value)}
                  placeholder={hasSavedToken ? "Leave blank to keep existing token" : "ghp_..."}
                  className="w-full rounded-xl bg-slate-950/80 border border-slate-800 px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition shadow-lg shadow-emerald-500/20"
                >
                  {savingSettings ? "Saving..." : "Save Connection"}
                </button>
                {hasSavedToken && (
                  <button
                    type="button"
                    onClick={handleClearToken}
                    className="px-3.5 py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs transition"
                  >
                    Remove Token
                  </button>
                )}
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}