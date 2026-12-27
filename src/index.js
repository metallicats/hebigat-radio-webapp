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

  // GET /api/nye-countdown/admin/tally (Protected by NYE_ADMIN_KEY secret)
  if (pathname === "/api/nye-countdown/admin/tally" && request.method === "GET") {
    const adminKey = env.NYE_ADMIN_KEY;
    if (!adminKey) {
      return jsonResponse(
        { ok: false, error: "NYE_ADMIN_KEY secret is not set. Run: npx wrangler secret put NYE_ADMIN_KEY" },
        503
      );
    }
    const authHeader = request.headers.get("Authorization") || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const queryKey = url.searchParams.get("key") || "";
    if (bearer !== adminKey && queryKey !== adminKey) {
      return jsonResponse({ ok: false, error: "Unauthorized" }, 401);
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

    // NYE OPM Rock Countdown API (handled locally on Worker + KV)
    if (pathname.startsWith("/api/nye-countdown/")) {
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
