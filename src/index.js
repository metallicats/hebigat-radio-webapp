const SUBWAVE_ORIGIN = "https://radio.didaskitchen.com";

const ALLOWED_ERAS = [
  "90s Alt / Grunge",
  "2000s Pinoy Rock / Pop-Punk",
  "Fresh Cut / New Indie",
  "Mix of Everything"
];

const RATE_LIMIT_MAX = 3;
const RATE_LIMIT_WINDOW_SEC = 86400; // 24 hours

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      ...extraHeaders
    }
  });
}

function normalizeTrackKey(raw) {
  return String(raw || "")
    .normalize("NFKC")
    .trim()
    .replace(/[\u2010-\u2015\u2212]+/g, "-")
    .replace(/\s*-\s*/g, " - ")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function cleanTrackDisplay(raw) {
  return String(raw || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 140);
}

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getEffectiveNyeMode(env) {
  const configured = String(env.NYE_MODE || "voting").toLowerCase();
  const closesAt = env.NYE_CLOSES_AT || "2026-12-31T18:00:00Z";
  if (configured === "results") {
    return { mode: "results", closesAt };
  }
  const closeMs = Date.parse(closesAt);
  if (Number.isFinite(closeMs) && Date.now() >= closeMs) {
    return { mode: "results", closesAt };
  }
  return { mode: "voting", closesAt };
}

function emptyEraCounts() {
  const counts = {};
  for (const era of ALLOWED_ERAS) counts[era] = 0;
  return counts;
}

function buildRankedTracks(songsMap) {
  return Object.entries(songsMap || {})
    .map(([key, item]) => {
      // Pick the most frequently submitted casing for display
      let bestLabel = item.label || key;
      let bestCount = -1;
      if (item.variants) {
        for (const [label, cnt] of Object.entries(item.variants)) {
          if (cnt > bestCount) {
            bestCount = cnt;
            bestLabel = label;
          }
        }
      }
      return {
        key,
        track: bestLabel,
        points: item.points || 0,
        first: item.first || 0,
        second: item.second || 0,
        third: item.third || 0,
        mentions: (item.first || 0) + (item.second || 0) + (item.third || 0)
      };
    })
    .sort((a, b) => b.points - a.points || b.first - a.first || b.mentions - a.mentions || a.track.localeCompare(b.track));
}

function applyBallotToSummary(summary, ballot) {
  summary.totalBallots = (summary.totalBallots || 0) + 1;
  if (!summary.eraBreakdown) summary.eraBreakdown = emptyEraCounts();
  if (ALLOWED_ERAS.includes(ballot.era)) {
    summary.eraBreakdown[ballot.era] = (summary.eraBreakdown[ballot.era] || 0) + 1;
  }
  if (!summary.songs) summary.songs = {};

  const picks = [
    { raw: ballot.track1, pts: 3, slot: "first" },
    { raw: ballot.track2, pts: 2, slot: "second" },
    { raw: ballot.track3, pts: 1, slot: "third" }
  ];

  for (const p of picks) {
    if (!p.raw) continue;
    const key = normalizeTrackKey(p.raw);
    if (!key) continue;
    if (!summary.songs[key]) {
      summary.songs[key] = { label: p.raw, points: 0, first: 0, second: 0, third: 0, variants: {} };
    }
    const entry = summary.songs[key];
    entry.points += p.pts;
    entry[p.slot] += 1;
    if (!entry.variants) entry.variants = {};
    entry.variants[p.raw] = (entry.variants[p.raw] || 0) + 1;
  }
  summary.updatedAt = new Date().toISOString();
  return summary;
}

function csvEscape(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function rebuildAuthoritativeTally(kv) {
  const summary = {
    totalBallots: 0,
    eraBreakdown: emptyEraCounts(),
    songs: {},
    updatedAt: new Date().toISOString()
  };
  const ballots = [];
  let cursor = undefined;

  while (true) {
    const page = await kv.list({ prefix: "ballot:", cursor, limit: 1000 });
    const values = await Promise.all(
      page.keys.map((k) => kv.get(k.name, { type: "json" }))
    );
    for (const ballot of values) {
      if (!ballot) continue;
      ballots.push(ballot);
      applyBallotToSummary(summary, ballot);
    }
    if (page.list_complete) break;
    cursor = page.cursor;
  }

  ballots.sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
  return { summary, ballots, ranked: buildRankedTracks(summary.songs) };
}

async function handleNyeApi(request, env, url, clientIp) {
  const { pathname } = url;
  const kv = env.NYE_VOTES;
  const { mode, closesAt } = getEffectiveNyeMode(env);

  // GET /api/nye-countdown/status
  if (pathname === "/api/nye-countdown/status" && request.method === "GET") {
    let summary = { totalBallots: 0, eraBreakdown: emptyEraCounts(), songs: {} };
    if (kv) {
      const stored = await kv.get("tally:summary", { type: "json" });
      if (stored) summary = stored;
    }
    const ranked = buildRankedTracks(summary.songs);
    const limit = mode === "results" ? 30 : 5;
    return jsonResponse({
      mode,
      closesAt,
      totalBallots: summary.totalBallots || 0,
      eraBreakdown: { ...emptyEraCounts(), ...(summary.eraBreakdown || {}) },
      topTracks: ranked.slice(0, limit),
      storageReady: Boolean(kv)
    });
  }

  // POST /api/nye-countdown/vote
  if (pathname === "/api/nye-countdown/vote" && request.method === "POST") {
    if (mode === "results") {
      return jsonResponse(
        { ok: false, error: "Voting has closed! Check out the 2026 NYE Countdown results." },
        403
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ ok: false, error: "Invalid JSON payload." }, 400);
    }

    // Honeypot spam trap — silently succeed without recording
    if (body && (String(body.website || "").trim() || String(body.company || "").trim())) {
      return jsonResponse({ ok: true, ballotId: "accepted", ignored: true }, 200);
    }

    // Gentle minimum form fill time check (bots submitting in <700ms)
    if (typeof body?.openedAt === "number" && Date.now() - body.openedAt < 700) {
      return jsonResponse({ ok: false, error: "Please take a second to review your picks and submit again." }, 429);
    }

    const track1 = cleanTrackDisplay(body?.track1);
    const track2 = cleanTrackDisplay(body?.track2);
    const track3 = cleanTrackDisplay(body?.track3);
    const era = String(body?.era || "").trim();

    if (!track1 || track1.length < 2) {
      return jsonResponse({ ok: false, error: "#1 OPM Rock Track is required (e.g., Eraserheads – Ang Huling El Bimbo)." }, 400);
    }
    if (!ALLOWED_ERAS.includes(era)) {
      return jsonResponse({ ok: false, error: "Please select a Dominant Era." }, 400);
    }

    // Prevent duplicate song entries within the same ballot
    const seen = new Set([normalizeTrackKey(track1)]);
    for (const [label, val] of [["#2", track2], ["#3", track3]]) {
      if (!val) continue;
      if (val.length < 2) {
        return jsonResponse({ ok: false, error: `${label} track must be at least 2 characters or left blank.` }, 400);
      }
      const key = normalizeTrackKey(val);
      if (seen.has(key)) {
        return jsonResponse({ ok: false, error: `Duplicate track detected in ${label}. Please pick distinct songs.` }, 400);
      }
      seen.add(key);
    }

    if (!kv) {
      return jsonResponse({ ok: false, error: "Voting storage (NYE_VOTES KV) is not configured." }, 503);
    }

    // Rate limiting by hashed IP
    const ipHash = await sha256Hex(clientIp || "unknown-ip");
    const rlKey = `rl:${ipHash}`;
    const existingCount = Number((await kv.get(rlKey)) || "0");
    if (existingCount >= RATE_LIMIT_MAX) {
      return jsonResponse(
        { ok: false, error: "Vote limit reached from this network. Thanks for supporting Hebigat Radio!" },
        429
      );
    }

    const ballotId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const ballot = {
      id: ballotId,
      createdAt,
      track1,
      track2: track2 || null,
      track3: track3 || null,
      era,
      ipHash: ipHash.slice(0, 16)
    };

    const currentSummary = (await kv.get("tally:summary", { type: "json" })) || {
      totalBallots: 0,
      eraBreakdown: emptyEraCounts(),
      songs: {}
    };
    applyBallotToSummary(currentSummary, ballot);

    await Promise.all([
      kv.put(`ballot:${createdAt}:${ballotId}`, JSON.stringify(ballot)),
      kv.put("tally:summary", JSON.stringify(currentSummary)),
      kv.put(rlKey, String(existingCount + 1), { expirationTtl: RATE_LIMIT_WINDOW_SEC })
    ]);

    const ranked = buildRankedTracks(currentSummary.songs);
    return jsonResponse(
      {
        ok: true,
        ballotId,
        ballot: { track1, track2: track2 || null, track3: track3 || null, era },
        summary: {
          totalBallots: currentSummary.totalBallots,
          eraBreakdown: currentSummary.eraBreakdown,
          topTracks: ranked.slice(0, 5)
        }
      },
      201
    );
  }

function timingSafeEqual(a, b) {
  const aa = new TextEncoder().encode(String(a || ""));
  const bb = new TextEncoder().encode(String(b || ""));
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) {
    diff |= aa[i] ^ bb[i];
  }
  return diff === 0;
}

function isAuthorizedAdmin(request, env, url) {
  const expectedUser = env.NYE_ADMIN_USER;
  const expectedPass = env.NYE_ADMIN_PASS;
  const adminKey = env.NYE_ADMIN_KEY;
  const authHeader = request.headers.get("Authorization") || "";

  // 1. HTTP Basic Auth (username + password)
  if (expectedUser && expectedPass && authHeader.startsWith("Basic ")) {
    try {
      const decoded = atob(authHeader.slice(6).trim());
      const colonIdx = decoded.indexOf(":");
      if (colonIdx !== -1) {
        const user = decoded.slice(0, colonIdx);
        const pass = decoded.slice(colonIdx + 1);
        if (timingSafeEqual(user, expectedUser) && timingSafeEqual(pass, expectedPass)) {
          return true;
        }
      }
    } catch {
      // malformed basic auth
    }
  }

  // 2. Bearer token or ?key= fallback for API/scripts
  if (adminKey) {
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const queryKey = url.searchParams.get("key") || "";
    if ((bearer && timingSafeEqual(bearer, adminKey)) || (queryKey && timingSafeEqual(queryKey, adminKey))) {
      return true;
    }
  }

  return false;
}

function unauthorizedBasicResponse() {
  return new Response("Unauthorized — Admin credentials required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Hebigat Radio NYE Admin", charset="UTF-8"',
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow"
    }
  });
}

function renderAdminDashboardHtml() {
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>NYE Roll Call Live Admin — Hebigat Radio</title>
  <link rel="icon" type="image/png" href="/images/favicon.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700..900&family=JetBrains+Mono:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/styles.css" />
  <style>
    .adm-wrap { position: relative; z-index: 5; padding: 28px 0 64px; }
    .adm-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 22px; }
    .adm-title { font-family: var(--font-display); font-size: clamp(1.7rem, 3.6vw, 2.4rem); font-weight: 900; line-height: 1.08; }
    .adm-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .adm-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 24px; }
    .stat-card { border: 1.5px solid var(--ink); background: var(--surface); padding: 16px 18px; }
    .stat-label { font-size: 10px; letter-spacing: 0.14em; color: var(--muted); text-transform: uppercase; }
    .stat-val { font-family: var(--font-display); font-size: 2rem; font-weight: 900; line-height: 1.1; margin-top: 4px; }
    .stat-val.accent { color: var(--accent); }
    .adm-grid { display: grid; grid-template-columns: 1.45fr 1fr; gap: 22px; margin-bottom: 24px; align-items: start; }
    .adm-panel { border: 1.5px solid var(--ink); background: var(--surface); padding: 22px; box-shadow: 5px 5px 0 color-mix(in srgb, var(--ink) 8%, transparent); }
    .adm-panel h2 { font-family: var(--font-display); font-size: 1.35rem; font-weight: 800; margin-bottom: 14px; }
    .adm-table-wrap { overflow-x: auto; }
    table.adm-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
    .adm-table th { text-align: left; font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.13em; text-transform: uppercase; color: var(--muted); padding: 8px 10px; border-bottom: 1.5px solid var(--ink); white-space: nowrap; }
    .adm-table td { padding: 10px; border-bottom: 1px solid var(--soft-border); vertical-align: top; }
    .adm-table tr.top3 td { background: var(--accent-soft); }
    .adm-rank { font-family: var(--font-display); font-weight: 900; color: var(--accent); font-size: 1.05rem; }
    .adm-pts { font-family: var(--font-mono); font-weight: 700; }
    .era-bars { display: flex; flex-direction: column; gap: 12px; }
    .era-bar-meta { display: flex; justify-content: space-between; font-size: 12.5px; margin-bottom: 4px; }
    .era-bar-track { height: 9px; background: var(--field); border: 1px solid var(--soft-border); }
    .era-bar-fill { height: 100%; background: var(--accent); transition: width 0.4s ease; }
    .live-pill { display: inline-flex; align-items: center; gap: 7px; border: 1px solid var(--accent); background: var(--accent-soft); color: var(--accent); padding: 5px 10px; font-size: 10px; font-weight: 700; letter-spacing: 0.14em; }
    .live-pill-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); animation: pulseDot 1.4s infinite; }
    @media (max-width: 960px) { .adm-stats { grid-template-columns: repeat(2, 1fr); } .adm-grid { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .adm-stats { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header class="masthead">
    <div class="container masthead-main">
      <a href="/" class="brand-lockup">
        <img src="/images/station-emblem.jpg" alt="Hebigat Radio" class="brand-emblem" />
        <div>
          <div class="brand-title">HEBIGAT RADIO · ADMIN</div>
          <div class="brand-tagline mono">NYE 2026 PINOY ROCK ROLL CALL · LIVE TALLY</div>
        </div>
      </a>
      <div class="adm-actions mono">
        <span class="live-pill"><span class="live-pill-dot"></span><span id="livePulseText">LIVE · 5S REFRESH</span></span>
        <button type="button" class="util-btn mono" id="refreshBtn" style="padding:8px 12px;">↻ REFRESH</button>
        <a href="/nye-countdown" class="util-btn mono" style="text-decoration:none;padding:8px 12px;">PUBLIC BALLOT ↗</a>
      </div>
    </div>
  </header>

  <main class="adm-wrap">
    <div class="container">
      <div class="adm-head">
        <div>
          <div class="card-kicker mono vermilion">PROTECTED HOST DASHBOARD</div>
          <h1 class="adm-title">NYE Countdown Live Results</h1>
        </div>
        <div class="adm-actions mono">
          <a href="/api/nye-countdown/admin/tally?format=csv" class="btn-vermilion mono" style="width:auto;padding:10px 15px;text-decoration:none;">DOWNLOAD TALLY CSV ↓</a>
          <a href="/api/nye-countdown/admin/tally?format=ballots-csv" class="util-btn mono" style="padding:10px 14px;text-decoration:none;">RAW BALLOTS CSV ↓</a>
        </div>
      </div>

      <section class="adm-stats">
        <div class="stat-card">
          <div class="stat-label mono">Total Ballots</div>
          <div class="stat-val accent" id="statBallots">—</div>
        </div>
        <div class="stat-card">
          <div class="stat-label mono">Unique Track Entries</div>
          <div class="stat-val" id="statTracks">—</div>
        </div>
        <div class="stat-card">
          <div class="stat-label mono">Survey Mode</div>
          <div class="stat-val" id="statMode" style="font-size:1.35rem;padding-top:6px;">—</div>
        </div>
        <div class="stat-card">
          <div class="stat-label mono">Last Synced</div>
          <div class="stat-val mono" id="statUpdated" style="font-size:1.1rem;padding-top:10px;">—</div>
        </div>
      </section>

      <div class="adm-grid">
        <section class="adm-panel">
          <h2>Weighted Leaderboard (#1=3pts · #2=2pts · #3=1pt)</h2>
          <div class="adm-table-wrap">
            <table class="adm-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Track</th>
                  <th>Pts</th>
                  <th>#1</th>
                  <th>#2</th>
                  <th>#3</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody id="leaderboardBody">
                <tr><td colspan="7" class="muted-copy">Loading live tally…</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="adm-panel">
          <h2>Dominant Era Breakdown</h2>
          <div class="era-bars" id="eraBars"></div>
        </section>
      </div>

      <section class="adm-panel">
        <h2>All Submitted Ballots (Newest First)</h2>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Time (Local)</th>
                <th>#1 Track (3pt)</th>
                <th>#2 Track (2pt)</th>
                <th>#3 Track (1pt)</th>
                <th>Dominant Era</th>
              </tr>
            </thead>
            <tbody id="ballotsBody">
              <tr><td colspan="5" class="muted-copy">Loading ballots…</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>

  <script>
    const ERAS = ["90s Alt / Grunge", "2000s Pinoy Rock / Pop-Punk", "Fresh Cut / New Indie", "Mix of Everything"];
    const esc = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

    async function loadTally() {
      try {
        const res = await fetch("/api/nye-countdown/admin/tally", { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();

        document.getElementById("statBallots").textContent = data.totalBallots ?? 0;
        document.getElementById("statTracks").textContent = (data.tracks || []).length;
        document.getElementById("statMode").textContent = String(data.mode || "voting").toUpperCase();
        document.getElementById("statUpdated").textContent = new Date().toLocaleTimeString();

        const lb = document.getElementById("leaderboardBody");
        const tracks = data.tracks || [];
        if (tracks.length === 0) {
          lb.innerHTML = '<tr><td colspan="7" class="muted-copy">No votes yet.</td></tr>';
        } else {
          lb.innerHTML = tracks.map((t, idx) =>
            '<tr class="' + (idx < 3 ? 'top3' : '') + '">' +
              '<td class="adm-rank">#' + (idx + 1) + '</td>' +
              '<td><strong>' + esc(t.track) + '</strong></td>' +
              '<td class="adm-pts">' + t.points + '</td>' +
              '<td class="mono">' + t.first + '</td>' +
              '<td class="mono">' + t.second + '</td>' +
              '<td class="mono">' + t.third + '</td>' +
              '<td class="mono">' + t.mentions + '</td>' +
            '</tr>'
          ).join("");
        }

        const total = Math.max(1, data.totalBallots || 0);
        document.getElementById("eraBars").innerHTML = ERAS.map((era) => {
          const cnt = Number(data.eraBreakdown?.[era] || 0);
          const pct = data.totalBallots > 0 ? Math.round((cnt / total) * 100) : 0;
          return '<div>' +
            '<div class="era-bar-meta"><span><strong>' + esc(era) + '</strong></span><span class="mono">' + pct + '% (' + cnt + ')</span></div>' +
            '<div class="era-bar-track"><div class="era-bar-fill" style="width:' + pct + '%"></div></div>' +
          '</div>';
        }).join("");

        const bb = document.getElementById("ballotsBody");
        const ballots = [...(data.ballots || [])].reverse();
        if (ballots.length === 0) {
          bb.innerHTML = '<tr><td colspan="5" class="muted-copy">No ballots submitted yet.</td></tr>';
        } else {
          bb.innerHTML = ballots.map((b) =>
            '<tr>' +
              '<td class="mono" style="white-space:nowrap;font-size:11.5px;color:var(--muted);">' + esc(b.createdAt ? new Date(b.createdAt).toLocaleString() : "") + '</td>' +
              '<td><strong>' + esc(b.track1) + '</strong></td>' +
              '<td>' + esc(b.track2 || "—") + '</td>' +
              '<td>' + esc(b.track3 || "—") + '</td>' +
              '<td class="mono" style="font-size:11.5px;">' + esc(b.era) + '</td>' +
            '</tr>'
          ).join("");
        }
      } catch (err) {
        document.getElementById("livePulseText").textContent = "SYNC ERROR · RETRYING";
      }
    }

    document.getElementById("refreshBtn").addEventListener("click", loadTally);
    loadTally();
    setInterval(() => { if (!document.hidden) loadTally(); }, 5000);
  </script>
</body>
</html>`;
}

  // GET /nye-admin (Password-protected real-time admin dashboard)
  if (
    (pathname === "/nye-admin" || pathname === "/nye-admin/" || pathname === "/nye-admin.html") &&
    request.method === "GET"
  ) {
    if (!isAuthorizedAdmin(request, env, url)) {
      return unauthorizedBasicResponse();
    }
    return new Response(renderAdminDashboardHtml(), {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Content-Security-Policy": "frame-ancestors 'self' https://radio.hebigat.com;"
      }
    });
  }

  // GET /api/nye-countdown/admin/tally (Protected by Basic Auth or NYE_ADMIN_KEY secret)
  if (pathname === "/api/nye-countdown/admin/tally" && request.method === "GET") {
    if (!env.NYE_ADMIN_USER && !env.NYE_ADMIN_PASS && !env.NYE_ADMIN_KEY) {
      return jsonResponse(
        { ok: false, error: "Admin credentials are not configured." },
        503
      );
    }
    if (!isAuthorizedAdmin(request, env, url)) {
      return unauthorizedBasicResponse();
    }

    if (!kv) {
      return jsonResponse({ ok: false, error: "NYE_VOTES KV binding missing." }, 503);
    }

    const { summary, ballots, ranked } = await rebuildAuthoritativeTally(kv);
    // Keep cached summary synced with authoritative rebuild
    await kv.put("tally:summary", JSON.stringify(summary));

    const format = (url.searchParams.get("format") || "json").toLowerCase();
    if (format === "csv") {
      const lines = [
        ["Rank", "Track", "Points", "#1 Votes (3pt)", "#2 Votes (2pt)", "#3 Votes (1pt)", "Total Mentions"].join(",")
      ];
      ranked.forEach((row, idx) => {
        lines.push(
          [idx + 1, row.track, row.points, row.first, row.second, row.third, row.mentions]
            .map(csvEscape)
            .join(",")
        );
      });
      return new Response(lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="hebigat-nye-2026-tally.csv"',
          "Cache-Control": "no-store"
        }
      });
    }

    if (format === "ballots-csv") {
      const lines = [["Timestamp", "Ballot ID", "#1 Track (3pt)", "#2 Track (2pt)", "#3 Track (1pt)", "Dominant Era"].join(",")];
      for (const b of ballots) {
        lines.push(
          [b.createdAt, b.id, b.track1, b.track2 || "", b.track3 || "", b.era]
            .map(csvEscape)
            .join(",")
        );
      }
      return new Response(lines.join("\r\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="hebigat-nye-2026-ballots.csv"',
          "Cache-Control": "no-store"
        }
      });
    }

    return jsonResponse({
      mode,
      closesAt,
      totalBallots: summary.totalBallots,
      eraBreakdown: summary.eraBreakdown,
      tracks: ranked,
      ballots,
      updatedAt: summary.updatedAt
    });
  }

  return jsonResponse({ ok: false, error: "Not found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, search } = url;

    // Handle CORS preflight cleanly
    if (request.method === "OPTIONS" && pathname.startsWith("/api/")) {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Station-Auth, X-Subwave-Console"
        }
      });
    }

    const clientIp =
      request.headers.get("CF-Connecting-IP") ||
      (request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
      "";

    // NYE OPM Rock Countdown API & Protected Admin Page (handled locally on Worker + KV)
    if (
      pathname.startsWith("/api/nye-countdown/") ||
      pathname === "/nye-admin" ||
      pathname === "/nye-admin/" ||
      pathname === "/nye-admin.html"
    ) {
      return handleNyeApi(request, env, url, clientIp);
    }

    // Proxy IRC WebSocket (/irc and /irc/*) to Oracle VPS origin
    // Preserves browser Origin header so UnrealIRCd enforces set::websocket::allowed-origins
    if (pathname === "/irc" || pathname.startsWith("/irc/")) {
      const targetUrl = `${SUBWAVE_ORIGIN}${pathname}${search}`;
      const headers = new Headers(request.headers);
      headers.set("Host", "radio.didaskitchen.com");
      if (clientIp) {
        headers.set("X-Real-IP", clientIp);
        headers.set("X-Forwarded-For", clientIp);
        headers.set("CF-Connecting-IP", clientIp);
      }
      return fetch(targetUrl, {
        method: request.method,
        headers,
        redirect: "manual"
      });
    }

    // Proxy self-hosted Gamja Web IRC UI (/chat and /chat/*)
    if (pathname === "/chat" || pathname.startsWith("/chat/")) {
      const targetUrl = `${SUBWAVE_ORIGIN}${pathname}${search}`;
      const headers = new Headers(request.headers);
      headers.set("Host", "radio.didaskitchen.com");
      if (clientIp) {
        headers.set("X-Real-IP", clientIp);
        headers.set("X-Forwarded-For", clientIp);
        headers.set("CF-Connecting-IP", clientIp);
      }
      const upstream = await fetch(targetUrl, {
        method: request.method,
        headers,
        redirect: "follow"
      });
      const resHeaders = new Headers(upstream.headers);
      resHeaders.set(
        "Content-Security-Policy",
        "frame-ancestors 'self' https://radio.hebigat.com;"
      );
      resHeaders.set("X-Content-Type-Options", "nosniff");
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: resHeaders
      });
    }

    // Proxy Subwave API, DJ persona avatars, and live audio stream mounts through the origin
    // while forwarding real client IP headers for sub-wave-ratelimit enforcement
    if (
      pathname.startsWith("/api/") ||
      pathname.startsWith("/persona-avatar/") ||
      pathname === "/stream.flac" ||
      pathname === "/stream.mp3" ||
      pathname === "/stream.opus" ||
      pathname === "/stream.aac"
    ) {
      const targetUrl = `${SUBWAVE_ORIGIN}${pathname}${search}`;
      const headers = new Headers(request.headers);
      headers.set("Host", "radio.didaskitchen.com");
      headers.set("Origin", SUBWAVE_ORIGIN);
      headers.set("Referer", `${SUBWAVE_ORIGIN}/`);
      if (clientIp) {
        headers.set("X-Real-IP", clientIp);
        headers.set("X-Forwarded-For", clientIp);
        headers.set("CF-Connecting-IP", clientIp);
      }

      const init = {
        method: request.method,
        headers,
        redirect: "follow"
      };

      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }

      let upstream = await fetch(targetUrl, init);
      if (upstream.status === 404 && pathname.startsWith("/persona-avatar/")) {
        upstream = await fetch(`${SUBWAVE_ORIGIN}/api${pathname}${search}`, init);
      }
      const resHeaders = new Headers(upstream.headers);
      resHeaders.set("Access-Control-Allow-Origin", "*");
      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: resHeaders
      });
    }

    // Serve static assets with frame-ancestors CSP hardening
    const assetRes = await env.ASSETS.fetch(request);
    const resHeaders = new Headers(assetRes.headers);
    resHeaders.set(
      "Content-Security-Policy",
      "frame-ancestors 'self' https://radio.hebigat.com;"
    );
    return new Response(assetRes.body, {
      status: assetRes.status,
      statusText: assetRes.statusText,
      headers: resHeaders
    });
  }
};
