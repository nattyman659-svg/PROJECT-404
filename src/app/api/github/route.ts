import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureSchema } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

interface ContributionWeek {
  days: ContributionDay[];
}

function getLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

function computeStats(weeks: ContributionWeek[], today: string) {
  const allDays = weeks
    .flatMap((w) => w.days)
    .sort((a, b) => a.date.localeCompare(b.date));

// Include any day already returned with contributions so timezone edges (e.g. EAT UTC+3)
// never drop a commit you just pushed.
const days = allDays.filter((d) => d.date <= today || d.count >= 1);
const latestActiveDate =
  days.filter((d) => d.count >= 1).at(-1)?.date ?? today;
const effectiveToday = latestActiveDate > today ? latestActiveDate : today;

  let longestStreak = 0;
  let running = 0;
  let activeDays = 0;
  let totalContributions = 0;

  for (const d of days) {
    totalContributions += d.count;
    if (d.count >= 1) {
      activeDays += 1;
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  // Current streak: counts back from today; if today is 0, checks yesterday so
  // the user gets a chance to keep the streak alive before the day ends.
  const dayMap = new Map(days.map((d) => [d.date, d.count]));
const todayCount = dayMap.get(effectiveToday) ?? 0;
const contributedToday = todayCount >= 1;

const cursor = new Date(`${effectiveToday}T00:00:00Z`);
  if (!contributedToday) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  let currentStreak = 0;
  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    const count = dayMap.get(key) ?? 0;
    if (count >= 1) {
      currentStreak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }

  const last7Days = days.slice(-7).reduce((sum, d) => sum + d.count, 0);
  const last30Days = days.slice(-30).reduce((sum, d) => sum + d.count, 0);

  return {
    totalContributions,
    currentStreak,
    longestStreak,
    contributedToday,
    todayCount,
    activeDays,
    last7Days,
    last30Days,
  };
}

function buildWeeksFromEvents(events: Array<{ created_at: string }>): ContributionWeek[] {
  const counts = new Map<string, number>();
  for (const ev of events) {
    if (!ev.created_at) continue;
    const key = ev.created_at.slice(0, 10);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  // Align start to the Sunday 52 weeks ago
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 364 - today.getUTCDay());

  const weeks: ContributionWeek[] = [];
  const cursor = new Date(start);

  while (cursor <= today) {
    const days: ContributionDay[] = [];
    for (let i = 0; i < 7; i++) {
      const dateStr = cursor.toISOString().slice(0, 10);
      const count = cursor <= today ? counts.get(dateStr) ?? 0 : 0;
      days.push({ date: dateStr, count, level: getLevel(count) });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push({ days });
  }

  return weeks;
}

function todayIn(timeZone: string | null) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "UTC" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export async function GET(req: Request) {
  const today = todayIn(new URL(req.url).searchParams.get("tz"));
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sql = await ensureSchema();
  const rows = (await sql`
    SELECT github_username, github_token_encrypted
    FROM user_settings
    WHERE user_id = ${user.id}
    LIMIT 1
  `) as Array<{
    github_username: string;
    github_token_encrypted: string | null;
  }>;

  const row = rows[0];
  const username = row?.github_username?.trim() ?? "";
  let token: string | null = null;

  if (row?.github_token_encrypted) {
    try {
      token = decryptSecret(row.github_token_encrypted);
    } catch {
      return NextResponse.json(
        { error: "Stored GitHub token could not be decrypted. Please re-save it." },
        { status: 500 }
      );
    }
  }

  if (!username && !token) {
    return NextResponse.json({
      configured: false,
      repos: [],
      commits: [],
      events: [],
      contributions: null,
      profile: null,
    });
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "PROJECT-404",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    let resolvedUsername = username;
    let profile: { name: string; avatarUrl: string; bio: string } | null = null;

    if (!resolvedUsername && token) {
      const meRes = await fetch("https://api.github.com/user", {
        headers,
        cache: "no-store",
      });
      if (!meRes.ok) {
        return NextResponse.json(
          { error: "GitHub token rejected. Check scopes or expiration." },
          { status: 400 }
        );
      }
      const me = await meRes.json();
      resolvedUsername = me.login;
      profile = {
        name: me.name || me.login,
        avatarUrl: me.avatar_url || "",
        bio: me.bio || "",
      };
    } else {
      const pRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(resolvedUsername)}`,
        { headers, cache: "no-store" }
      );
      if (pRes.ok) {
        const p = await pRes.json();
        profile = {
          name: p.name || p.login,
          avatarUrl: p.avatar_url || "",
          bio: p.bio || "",
        };
      }
    }

    let ownAccount = false;
    if (token) {
      const own = await fetch("https://api.github.com/user", { headers, cache: "no-store" });
      if (own.ok) ownAccount = (await own.json()).login.toLowerCase() === resolvedUsername.toLowerCase();
    }

    const reposUrl = ownAccount
      ? "https://api.github.com/user/repos?sort=pushed&per_page=12&affiliation=owner,collaborator"
      : `https://api.github.com/users/${encodeURIComponent(resolvedUsername)}/repos?sort=pushed&per_page=12`;

    const [reposRes, eventsRes] = await Promise.all([
      fetch(reposUrl, { headers, cache: "no-store" }),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(resolvedUsername)}/events?per_page=100`,
        { headers, cache: "no-store" }
      ),
    ]);

    if (!reposRes.ok) {
  const errBody = await reposRes.json().catch(() => ({}));
  const remaining = reposRes.headers.get("x-ratelimit-remaining");
  const hint =
    reposRes.status === 403 && remaining === "0"
      ? " (Rate limit hit — add a GitHub Personal Access Token in Settings for 5,000 req/hr)"
      : "";
  return NextResponse.json(
    {
      error: `GitHub API error (${reposRes.status}): ${errBody.message || "Request rejected"}${hint}`,
    },
    { status: reposRes.status }
  );
}

    const reposData = await reposRes.json();
    const eventsData = eventsRes.ok ? await eventsRes.json() : [];

    // Fetch exact 365-day contribution calendar via GraphQL when authenticated
    let contributions: {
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
    } | null = null;

    if (token) {
      const gqlQuery = `
        query($login: String!) {
          user(login: $login) {
            name
            avatarUrl
            contributionsCollection {
              totalCommitContributions
              totalPullRequestContributions
              totalIssueContributions
              contributionCalendar {
                totalContributions
                weeks {
                  contributionDays {
                    date
                    contributionCount
                  }
                }
              }
            }
          }
        }
      `;

      const gqlRes = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: gqlQuery, variables: { login: resolvedUsername } }),
        cache: "no-store",
      });

      if (gqlRes.ok) {
        const gqlJson = await gqlRes.json();
        const cc = gqlJson?.data?.user?.contributionsCollection;
        const calendar = cc?.contributionCalendar;
        if (calendar?.weeks) {
          const weeks: ContributionWeek[] = calendar.weeks.map(
            (w: { contributionDays: Array<{ date: string; contributionCount: number }> }) => ({
              days: w.contributionDays.map((d) => ({
                date: d.date,
                count: d.contributionCount,
                level: getLevel(d.contributionCount),
              })),
            })
          );

          const stats = computeStats(weeks, today);
          contributions = {
            source: "graphql",
            ...stats,
            totalContributions: calendar.totalContributions ?? stats.totalContributions,
            commitTotal: cc.totalCommitContributions ?? null,
            prTotal: cc.totalPullRequestContributions ?? null,
            issueTotal: cc.totalIssueContributions ?? null,
            weeks,
          };
        }
      }
    }

    // Fallback: build calendar from public events when no token is provided
    if (!contributions) {
      const weeks = buildWeeksFromEvents(Array.isArray(eventsData) ? eventsData : []);
      const stats = computeStats(weeks, today);
      contributions = {
        source: "events",
        ...stats,
        commitTotal: null,
        prTotal: null,
        issueTotal: null,
        weeks,
      };
    }

    // Latest commits across top 3 recently pushed repos
    const topRepos = token && Array.isArray(reposData) ? reposData.slice(0, 3) : [];
    const commitLists = await Promise.all(
      topRepos.map(async (repo: { full_name: string }) => {
        const res = await fetch(
          `https://api.github.com/repos/${repo.full_name}/commits?per_page=5`,
          { headers, cache: "no-store" }
        );
        if (!res.ok) return [];
        const items = await res.json();
        return Array.isArray(items)
          ? items.map(
              (c: {
                sha: string;
                html_url: string;
                commit: { message: string; author?: { name?: string; date?: string } };
              }) => ({
                repo: repo.full_name,
                sha: c.sha.slice(0, 7),
                message: c.commit.message.split("\n")[0],
                author: c.commit.author?.name ?? resolvedUsername,
                date: c.commit.author?.date ?? "",
                url: c.html_url,
              })
            )
          : [];
      })
    );

    const commits = commitLists
      .flat()
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 10);

    const repos = (Array.isArray(reposData) ? reposData : []).map(
      (r: {
        id: number;
        name: string;
        full_name: string;
        description: string | null;
        html_url: string;
        language: string | null;
        stargazers_count: number;
        open_issues_count: number;
        private: boolean;
        pushed_at: string;
      }) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        description: r.description,
        url: r.html_url,
        language: r.language,
        stars: r.stargazers_count,
        openIssues: r.open_issues_count,
        isPrivate: r.private,
        pushedAt: r.pushed_at,
      })
    );

    const events = (Array.isArray(eventsData) ? eventsData : [])
      .slice(0, 10)
      .map((e: { id: string; type: string; repo?: { name?: string }; created_at: string }) => ({
        id: e.id,
        type: e.type.replace(/Event$/, ""),
        repo: e.repo?.name ?? "",
        createdAt: e.created_at,
      }));

    return NextResponse.json({
      configured: true,
      username: resolvedUsername,
      profile,
      repos,
      commits,
      events,
      contributions,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reach GitHub API" },
      { status: 500 }
    );
  }
}