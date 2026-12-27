(() => {
  const SUBWAVE_DIRECT = "https://radio.didaskitchen.com";
  let apiOrigin = "";

  const STREAMS = {
    flac: () => `${SUBWAVE_DIRECT}/stream.flac?t=${Date.now()}`,
    mp3: () => `${SUBWAVE_DIRECT}/stream.mp3?t=${Date.now()}`
  };

  const BUILTIN_THEMES = [
    {
      id: "blueprint",
      name: "Blueprint",
      description: "Drafting-table blueprint: deep cobalt stock, chalk-white linework and bright azure accent.",
      mode: "dark",
      tokens: {
        "--bg": "#0a3a92", "--surface": "#0f409c", "--surface-border": "rgba(226, 236, 255, 0.28)",
        "--field": "#12439e", "--ink": "#f4f7ff", "--muted": "#b7c6ec", "--ink-faint": "#7f92c6",
        "--accent": "#3fa9ff", "--accent-2": "#8fd4ff", "--accent-soft": "rgba(63, 169, 255, 0.2)",
        "--line": "rgba(226, 236, 255, 0.22)", "--soft-border": "rgba(226, 236, 255, 0.14)",
        "--overlay": "rgba(2, 16, 48, 0.55)"
      }
    },
    {
      id: "classic-dark",
      name: "Classic Dark",
      description: "Deep charcoal newsprint with warm off-white ink and hot vermilion accent.",
      mode: "dark",
      tokens: {
        "--bg": "#100e0c", "--surface": "#1b1815", "--surface-border": "rgba(255, 255, 255, 0.12)",
        "--field": "#1d1a17", "--ink": "#ece6dc", "--muted": "#c1c0bd", "--ink-faint": "#8a837a",
        "--accent": "#e03c28", "--accent-2": "#6ca6c9", "--accent-soft": "rgba(224, 60, 40, 0.2)",
        "--line": "rgba(236, 230, 220, 0.22)", "--soft-border": "rgba(255, 255, 255, 0.1)",
        "--overlay": "rgba(255, 255, 255, 0.05)"
      }
    },
    {
      id: "classic-light",
      name: "Classic Light",
      description: "Newsprint cream with hot vermilion ink — the signature SUB/WAVE palette.",
      mode: "light",
      tokens: {
        "--bg": "#f3efe6", "--surface": "#fdfbf4", "--surface-border": "rgba(22, 20, 18, 0.12)",
        "--field": "#e9e4da", "--ink": "#161412", "--muted": "#6d675e", "--ink-faint": "#a8a096",
        "--accent": "#e03c28", "--accent-2": "#3b6e8c", "--accent-soft": "rgba(224, 60, 40, 0.12)",
        "--line": "rgba(22, 20, 18, 0.22)", "--soft-border": "rgba(0, 0, 0, 0.08)",
        "--overlay": "rgba(0, 0, 0, 0.05)"
      }
    },
    {
      id: "cyberpunk",
      name: "Cyberpunk",
      description: "Near-black neon — graphite base, cyan ink, hot pink accent.",
      mode: "dark",
      tokens: {
        "--bg": "#08080d", "--surface": "#101019", "--surface-border": "rgba(168, 240, 255, 0.16)",
        "--field": "#141622", "--ink": "#a8f0ff", "--muted": "#5b6a8a", "--ink-faint": "#47566f",
        "--accent": "#f72585", "--accent-2": "#9b5de5", "--accent-soft": "rgba(247, 37, 133, 0.18)",
        "--line": "rgba(168, 240, 255, 0.26)", "--soft-border": "rgba(168, 240, 255, 0.14)",
        "--overlay": "rgba(168, 240, 255, 0.06)"
      }
    },
    {
      id: "phosphor",
      name: "Phosphor",
      description: "Lab oscilloscope at night: green phosphor ink on black glass, amber live accents.",
      mode: "dark",
      tokens: {
        "--bg": "#04110a", "--surface": "#0a1d12", "--surface-border": "rgba(140, 255, 178, 0.18)",
        "--field": "#0c2216", "--ink": "#8cffb2", "--muted": "#4fae74", "--ink-faint": "#357a51",
        "--accent": "#ffb02e", "--accent-2": "#6fd3ff", "--accent-soft": "rgba(255, 176, 46, 0.16)",
        "--line": "rgba(140, 255, 178, 0.30)", "--soft-border": "rgba(140, 255, 178, 0.18)",
        "--overlay": "rgba(140, 255, 178, 0.06)"
      }
    },
    {
      id: "recon",
      name: "Recon",
      description: "Field-ops poster: warm khaki stock, hot-orange grid and accent, near-black ink.",
      mode: "light",
      tokens: {
        "--bg": "#d4c8a9", "--surface": "#dccfb0", "--surface-border": "rgba(22, 16, 9, 0.20)",
        "--field": "#c7bb9c", "--ink": "#161009", "--muted": "#463c2e", "--ink-faint": "#78694f",
        "--accent": "#ff6201", "--accent-2": "#a84408", "--accent-soft": "rgba(255, 98, 1, 0.14)",
        "--line": "rgba(255, 98, 1, 0.30)", "--soft-border": "rgba(22, 16, 9, 0.12)",
        "--overlay": "rgba(22, 16, 9, 0.06)"
      }
    },
    {
      id: "riso",
      name: "Riso",
      description: "Two-drum duplicator print: cobalt blue and fluorescent pink on uncoated stock.",
      mode: "light",
      tokens: {
        "--bg": "#f3eee1", "--surface": "#f8f4ea", "--surface-border": "rgba(31, 69, 194, 0.22)",
        "--field": "#e5e0d5", "--ink": "#1f45c2", "--muted": "#4f62a8", "--ink-faint": "#6f7db8",
        "--accent": "#f02d84", "--accent-2": "#00838a", "--accent-soft": "rgba(240, 45, 132, 0.14)",
        "--line": "rgba(31, 69, 194, 0.35)", "--soft-border": "rgba(31, 69, 194, 0.20)",
        "--overlay": "rgba(31, 69, 194, 0.06)"
      }
    },
    {
      id: "vinyl",
      name: "Vinyl",
      description: "Warm record sleeve — sepia paper, deep brown ink, mustard accent.",
      mode: "light",
      tokens: {
        "--bg": "#efe4cf", "--surface": "#f7efdf", "--surface-border": "rgba(42, 26, 16, 0.14)",
        "--field": "#e3d6c0", "--ink": "#2a1a10", "--muted": "#8a6f55", "--ink-faint": "#b09a7e",
        "--accent": "#c87d14", "--accent-2": "#8c4a27", "--accent-soft": "rgba(200, 125, 20, 0.14)",
        "--line": "rgba(42, 26, 16, 0.22)", "--soft-border": "rgba(42, 26, 16, 0.12)",
        "--overlay": "rgba(42, 26, 16, 0.06)"
      }
    }
  ];

  function isIOSWebKit() {
    const ua = navigator.userAgent || "";
    return (
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  }

  const savedFormat = localStorage.getItem("hebigat-format");
  const defaultFormat = isIOSWebKit() ? "mp3" : savedFormat || "mp3";

  const state = {
    tunedIn: false,
    buffering: false,
    format: defaultFormat,
    themeId: localStorage.getItem("hebigat-theme") || "classic-light",
    timeMode: localStorage.getItem("hebigat-time-mode") || "station",
    sheetTab: "lyrics",
    logTab: "history",
    boothFilter: "all",
    selectedDay: null,
    expandedTopics: new Set(),

    nowPlaying: null,
    context: null,
    dj: null,
    listeners: { current: 1, peak: 1 },
    llmTokens: null,
    timezone: "Europe/Dublin",
    bufferMs: 22000,
    serverClockOffsetMs: 0,

    trackState: { current: null, upcoming: [], history: [] },
    session: { session: null, messages: [] },
    scheduleData: null,

    currentSongId: null,
    lyrics: { songId: null, synced: false, offsetMs: 0, userOffsetMs: 0, lines: [] },
    activeLyricIdx: -1,
    liked: false,
    likeCount: 0,
    requestPollTimer: null
  };

  const $ = (id) => document.getElementById(id);
  const audio = $("radioAudio");

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function apiFetch(path, options = {}) {
    const url = `${apiOrigin}${path}`;
    try {
      const res = await fetch(url, options);
      const ct = res.headers.get("content-type") || "";
      if (apiOrigin === "" && (res.status === 404 || ct.includes("text/html")) && path.startsWith("/api/")) {
        apiOrigin = SUBWAVE_DIRECT;
        return fetch(`${apiOrigin}${path}`, options);
      }
      return res;
    } catch (err) {
      if (apiOrigin === "") {
        apiOrigin = SUBWAVE_DIRECT;
        return fetch(`${apiOrigin}${path}`, options);
      }
      throw err;
    }
  }

  function mediaUrl(path) {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${apiOrigin}${path}`;
  }

  function fmtSec(sec) {
    if (!Number.isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function fmtAgo(iso) {
    if (!iso) return "";
    const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (diffMin < 1) return "NOW";
    if (diffMin < 60) return `${diffMin}M AGO`;
    return `${Math.floor(diffMin / 60)}H AGO`;
  }

  function fmtClock(date, withSeconds = false) {
    const opts = { hour: "numeric", minute: "2-digit", hour12: true };
    if (withSeconds) opts.second = "2-digit";
    if (state.timeMode === "station" && state.timezone) opts.timeZone = state.timezone;
    return new Intl.DateTimeFormat("en-US", opts).format(date);
  }

  function getStationDayAndHour() {
    const now = new Date();
    const tz = state.timeMode === "station" && state.timezone ? state.timezone : undefined;
    const parts = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      hour: "numeric",
      hour12: false,
      timeZone: tz
    }).formatToParts(now);
    const wdMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const wd = parts.find((p) => p.type === "weekday")?.value || "Sun";
    const hrRaw = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
    return { day: wdMap[wd] ?? 0, hour: hrRaw % 24 };
  }

  function fmtHourLabel(h) {
    const hr = ((h % 24) + 24) % 24;
    const suffix = hr >= 12 ? "PM" : "AM";
    const h12 = hr % 12 === 0 ? 12 : hr % 12;
    return `${h12}:00 ${suffix}`;
  }

  // Theme handling
  function applyTheme(themeId) {
    const theme = BUILTIN_THEMES.find((t) => t.id === themeId) || BUILTIN_THEMES[2];
    state.themeId = theme.id;
    localStorage.setItem("hebigat-theme", theme.id);

    const root = document.documentElement;
    root.setAttribute("data-theme", theme.mode);
    root.setAttribute("data-theme-id", theme.id);
    for (const [k, v] of Object.entries(theme.tokens)) {
      root.style.setProperty(k, v);
    }
    const metaTheme = $("metaThemeColor");
    if (metaTheme) metaTheme.setAttribute("content", theme.tokens["--bg"]);
    $("themeDesc").textContent = `${theme.name.toUpperCase()} — ${theme.description}`;

    document.querySelectorAll(".theme-swatch").forEach((el) => {
      el.classList.toggle("active", el.dataset.themeId === theme.id);
    });
  }

  function initThemeSwatches() {
    const wrap = $("themeSwatches");
    wrap.innerHTML = BUILTIN_THEMES.map(
      (t) => `
      <button type="button" class="theme-swatch ${t.id === state.themeId ? "active" : ""}" data-theme-id="${t.id}" title="${esc(t.name)}">
        <span class="swatch-top" style="background:${t.tokens["--bg"]}; color:${t.tokens["--ink"]}">Aa</span>
        <span class="swatch-bar" style="background:${t.tokens["--accent"]}"></span>
      </button>
    `
    ).join("");
    wrap.querySelectorAll(".theme-swatch").forEach((btn) => {
      btn.addEventListener("click", () => applyTheme(btn.dataset.themeId));
    });
  }

  // Extract ambient wash colors from album art
  function extractCoverTint(imgEl) {
    try {
      const c = document.createElement("canvas");
      c.width = 12;
      c.height = 12;
      const ctx = c.getContext("2d");
      ctx.drawImage(imgEl, 0, 0, 12, 12);
      const data = ctx.getImageData(0, 0, 12, 12).data;
      let r1 = 0, g1 = 0, b1 = 0, n1 = 0;
      let r2 = 0, g2 = 0, b2 = 0, n2 = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (i < data.length / 2) {
          r1 += data[i]; g1 += data[i + 1]; b1 += data[i + 2]; n1++;
        } else {
          r2 += data[i]; g2 += data[i + 1]; b2 += data[i + 2]; n2++;
        }
      }
      if (n1 && n2) {
        document.documentElement.style.setProperty(
          "--cover-tint",
          `rgba(${Math.round(r1 / n1)}, ${Math.round(g1 / n1)}, ${Math.round(b1 / n1)}, 0.18)`
        );
        document.documentElement.style.setProperty(
          "--cover-tint-2",
          `rgba(${Math.round(r2 / n2)}, ${Math.round(g2 / n2)}, ${Math.round(b2 / n2)}, 0.14)`
        );
      }
    } catch {
      // ignore
    }
  }

  // Deterministic 64-bar waveform for current track
  function buildWaveform(seedStr) {
    let seed = 2166136261;
    const s = seedStr || "hebigat";
    for (let i = 0; i < s.length; i++) {
      seed ^= s.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    const count = 64;
    const html = [];
    for (let i = 0; i < count; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const rand = ((seed >>> 0) % 1000) / 1000;
      const env = Math.sin((Math.PI * (i + 3)) / (count + 6));
      const hPct = Math.round(24 + (rand * 56 + env * 20));
      html.push(`<span class="wf-bar" style="height:${Math.min(96, hPct)}%"></span>`);
    }
    $("waveformBars").innerHTML = html.join("");
  }

  function getTrackProgress() {
    const durSec = state.nowPlaying?.duration || state.trackState.current?.duration || 0;
    const startedIso = state.trackState.current?.startedAt;
    const serverNow = Date.now() + state.serverClockOffsetMs;
    const leadMs = state.bufferMs || 0;
    let elapsedMs = 0;
    if (startedIso) {
      elapsedMs = Math.max(0, serverNow - new Date(startedIso).getTime() - leadMs);
    } else if (state.nowPlaying?.timestamp) {
      elapsedMs = Math.max(0, serverNow - state.nowPlaying.timestamp * 1000 - leadMs);
    }
    const durMs = durSec * 1000;
    if (durMs > 0 && elapsedMs > durMs) elapsedMs = durMs;
    return { elapsedMs, durMs, elapsedSec: elapsedMs / 1000, durSec };
  }

  function updateMediaSession() {
    if (!("mediaSession" in navigator) || !state.nowPlaying) return;
    const np = state.nowPlaying;
    const artUrl = np.subsonic_id
      ? new URL(mediaUrl(`/api/cover/${encodeURIComponent(np.subsonic_id)}`), location.origin).href
      : new URL("/images/station-emblem.jpg", location.origin).href;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: np.title || "Hebigat Radio",
      artist: np.artist || state.dj?.name || "Hebigat Radio",
      album: np.album || state.context?.activeShow?.name || "Live Lossless",
      artwork: [{ src: artUrl, sizes: "512x512", type: "image/jpeg" }]
    });
    navigator.mediaSession.setActionHandler("play", () => !state.tunedIn && togglePower());
    navigator.mediaSession.setActionHandler("pause", () => state.tunedIn && togglePower());
    navigator.mediaSession.setActionHandler("stop", () => state.tunedIn && togglePower());
  }

  // Synced Lyrics
  async function loadLyrics(songId) {
    if (!songId) {
      state.lyrics = { songId: null, synced: false, offsetMs: 0, userOffsetMs: 0, lines: [] };
      renderLyricsStructure();
      return;
    }
    try {
      const res = await apiFetch(`/api/lyrics/current?songId=${encodeURIComponent(songId)}`, { cache: "no-store" });
      if (!res.ok) {
        state.lyrics = { songId, synced: false, offsetMs: 0, userOffsetMs: 0, lines: [] };
        renderLyricsStructure();
        return;
      }
      const data = await res.json();
      const lines = Array.isArray(data.lines) ? data.lines.filter((l) => l && l.text?.trim()) : [];
      state.lyrics = {
        songId,
        synced: Boolean(data.synced),
        offsetMs: Number(data.offsetMs || 0),
        userOffsetMs: 0,
        lines
      };
      state.activeLyricIdx = -1;
      updateOffsetLabel();
      renderLyricsStructure();
    } catch {
      state.lyrics = { songId, synced: false, offsetMs: 0, userOffsetMs: 0, lines: [] };
      renderLyricsStructure();
    }
  }

  function renderLyricsStructure() {
    const scrollEl = $("lyricsScroll");
    const statusTag = $("lyricsStatusTag");
    if (state.lyrics.lines.length === 0) {
      statusTag.textContent = "INSTRUMENTAL / NO LYRICS";
      scrollEl.innerHTML = `<div class="lyric-empty">No synced lyrics available for this track — enjoy the lossless mix!</div>`;
      return;
    }
    statusTag.textContent = state.lyrics.synced ? "● LIVE SYNC" : "LYRICS";
    scrollEl.innerHTML = state.lyrics.lines
      .map((line, idx) => {
        const txt = line.text.trim();
        const sp = txt.indexOf(" ");
        const inner =
          sp > 0
            ? `<span class="lyric-lead">${esc(txt.slice(0, sp))}</span> ${esc(txt.slice(sp + 1))}`
            : `<span class="lyric-lead">${esc(txt)}</span>`;
        return `<div class="lyric-line" data-idx="${idx}">${inner}</div>`;
      })
      .join("");
  }

  function tickProgressAndLyrics() {
    const { elapsedMs, durMs, elapsedSec, durSec } = getTrackProgress();
    if (state.nowPlaying) {
      $("npTimeDisplay").textContent = `${fmtSec(elapsedSec)} / ${fmtSec(durSec)}`;
    }

    const bars = $("waveformBars").children;
    if (bars.length > 0 && durMs > 0) {
      const ratio = Math.min(1, Math.max(0, elapsedMs / durMs));
      const headIdx = Math.floor(ratio * bars.length);
      for (let i = 0; i < bars.length; i++) {
        bars[i].classList.toggle("played", i < headIdx);
        bars[i].classList.toggle("head", i === headIdx);
      }
    }

    if (state.lyrics.lines.length > 0 && state.sheetTab === "lyrics") {
      const effectiveMs = elapsedMs + (state.lyrics.offsetMs + state.lyrics.userOffsetMs);
      let idx = -1;
      for (let i = 0; i < state.lyrics.lines.length; i++) {
        const start = state.lyrics.lines[i].startMs;
        if (typeof start === "number" && effectiveMs >= start) idx = i;
        else if (typeof start === "number" && effectiveMs < start) break;
      }
      if (idx === -1 && !state.lyrics.synced) idx = 0;

      if (idx !== state.activeLyricIdx) {
        state.activeLyricIdx = idx;
        const nodes = $("lyricsScroll").children;
        for (let i = 0; i < nodes.length; i++) {
          nodes[i].classList.toggle("active", i === idx);
          nodes[i].classList.toggle("near", Math.abs(i - idx) === 1);
        }
        const vp = $("lyricsStage");
        if (idx >= 0 && nodes[idx]) {
          const target = nodes[idx];
          const vpRect = vp.getBoundingClientRect();
          const targetRect = target.getBoundingClientRect();
          const targetTopInScroll = targetRect.top - vpRect.top + vp.scrollTop;
          const desiredTop = targetTopInScroll - vp.clientHeight / 2 + targetRect.height / 2;
          vp.scrollTo({ top: Math.max(0, desiredTop), behavior: "smooth" });
        } else if (idx === -1) {
          vp.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
    }
  }

  // Likes
  async function loadLikeStatus(songId) {
    if (!songId) return;
    try {
      const res = await apiFetch(`/api/like?songId=${encodeURIComponent(songId)}`);
      if (!res.ok) return;
      const data = await res.json();
      state.liked = Boolean(data.liked);
      state.likeCount = Number(data.count || 0);
      renderLikeBtn();
    } catch {
      // ignore
    }
  }

  function renderLikeBtn() {
    $("likeBtn").classList.toggle("liked", state.liked);
    $("likeHeart").textContent = state.liked ? "♥" : "♡";
    if (state.likeCount > 0) {
      $("likeCount").hidden = false;
      $("likeCount").textContent = String(state.likeCount);
    } else {
      $("likeCount").hidden = true;
    }
  }

  async function toggleLike() {
    if (!state.currentSongId) return;
    try {
      const res = await apiFetch("/api/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songId: state.currentSongId })
      });
      if (res.ok) {
        const data = await res.json();
        state.liked = Boolean(data.liked);
        state.likeCount = Number(data.count || 0);
        renderLikeBtn();
      }
    } catch {
      // ignore
    }
  }

  function updateOffsetLabel() {
    const totalSec = (state.lyrics.offsetMs + state.lyrics.userOffsetMs) / 1000;
    const sign = totalSec > 0 ? "+" : "";
    $("offsetVal").textContent = `${sign}${totalSec.toFixed(2)}s`;
  }

  function adjustLyricsOffset(deltaMs, reset = false) {
    if (reset) state.lyrics.userOffsetMs = -state.lyrics.offsetMs;
    else state.lyrics.userOffsetMs += deltaMs;
    updateOffsetLabel();
    state.activeLyricIdx = -2;
    tickProgressAndLyrics();

    if (state.currentSongId) {
      const totalOffset = state.lyrics.offsetMs + state.lyrics.userOffsetMs;
      apiFetch(`/api/lyrics/offsets/${encodeURIComponent(state.currentSongId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offsetMs: totalOffset })
      }).catch(() => {});
    }
  }

  // Render Now Playing
  function renderNowPlaying() {
    const np = state.nowPlaying;
    const ctx = state.context;

    const showName = ctx?.activeShow?.name || state.session.session?.show || "ALL HITS - ALL DAY";
    $("topbarShowName").textContent = showName.toUpperCase();

    const djName = state.dj?.name || ctx?.activeShow?.persona?.name || "MARIANNE";
    $("topbarDjName").textContent = `WITH ${djName.toUpperCase()}`;

    const ctxParts = [];
    if (ctx?.time?.period) ctxParts.push(ctx.time.period);
    if (ctx?.time?.vibe && ctx.time.vibe !== ctx.time.period) ctxParts.push(ctx.time.vibe);
    if (ctx?.weather) {
      const t = ctx.weather.temp != null ? `${ctx.weather.temp}°` : "";
      const c = ctx.weather.condition || "";
      if (t || c) ctxParts.push(`${t} ${c}`.trim());
    }
    $("liveContextStrip").textContent = (ctxParts.join(" · ") || "100% LOSSLESS HI-FI").toUpperCase();

    const curListeners = state.listeners?.current ?? 1;
    if ($("listenerCount")) $("listenerCount").textContent = `${curListeners} LISTENING`;
    if (state.llmTokens != null && $("npTokensVal")) {
      $("npTokensVal").textContent = `${Number(state.llmTokens).toLocaleString("en-US")} TOKENS`;
    }

    if (!np) return;

    $("trackTitle").textContent = np.title || "Untitled Track";
    $("trackArtist").textContent = np.artist || "Hebigat Radio";
    if (np.album) {
      $("albumSep").hidden = false;
      $("trackAlbum").hidden = false;
      $("trackAlbum").textContent = np.album;
    } else {
      $("albumSep").hidden = true;
      $("trackAlbum").hidden = true;
    }
    if (np.year) {
      $("yearSep").hidden = false;
      $("trackYear").hidden = false;
      $("trackYear").textContent = String(np.year);
    } else {
      $("yearSep").hidden = true;
      $("trackYear").hidden = true;
    }

    // Stamp tags
    const genres = Array.isArray(np.genres) ? np.genres.slice(0, 4) : np.genre ? np.genre.split(",").slice(0, 4) : [];
    const moods = Array.isArray(np.moods) ? np.moods : [];
    const tagHtml = [
      ...genres.map((g) => `<span class="tag-chip">${esc(g.trim())}</span>`),
      ...moods.map((m) => `<span class="tag-chip mood">${esc(m.trim())}</span>`),
      np.energy ? `<span class="tag-chip mood">${esc(np.energy)} energy</span>` : ""
    ].join("");
    $("trackTagsWrap").innerHTML = tagHtml;

    const songId = np.subsonic_id || `${np.artist}-${np.title}`;
    if (songId !== state.currentSongId) {
      state.currentSongId = songId;
      buildWaveform(songId);

      if (np.subsonic_id) {
        const cUrl = mediaUrl(`/api/cover/${encodeURIComponent(np.subsonic_id)}`);
        $("coverImg").src = cUrl;
        $("lightboxImg").src = cUrl;
        loadLyrics(np.subsonic_id);
        loadLikeStatus(np.subsonic_id);
      } else {
        $("coverImg").src = "/images/station-emblem.jpg";
        $("lightboxImg").src = "/images/station-emblem.jpg";
        loadLyrics(null);
      }
      $("lightboxCaption").textContent = `${np.title || ""} — ${np.artist || ""}`;
      renderWireChips();
      updateMediaSession();
    }

    // Latest DJ booth quote
    const msgs = state.session.messages || [];
    for (let i = msgs.length - 1; i >= 0; i--) {
      const m = msgs[i];
      if (m.role === "segment" || m.role === "dj") {
        $("boothQuoteText").textContent = `“${m.text.replace(/^["“]|["”]$/g, "")}”`;
        break;
      }
    }
  }

  $("coverImg").addEventListener("load", () => extractCoverTint($("coverImg")));
  $("coverImg").addEventListener("error", () => {
    if (!$("coverImg").src.endsWith("/images/station-emblem.jpg")) {
      $("coverImg").src = "/images/station-emblem.jpg";
    }
  });

  // Render Timeline + Inline Up Next
  function renderTimeline() {
    const up = state.trackState.upcoming || [];
    const hist = state.trackState.history || [];

    const upHtml =
      up.length === 0
        ? `<div class="muted-copy" style="padding:8px 0;">DJ is digging through the crates for the next track…</div>`
        : up
            .map(
              (t, idx) => `
          <div class="tl-up-row">
            <span class="tl-idx mono">${String(idx + 1).padStart(2, "0")}</span>
            <div>
              <div class="tl-title">${esc(t.title)}</div>
              <div class="tl-artist">${esc(t.artist)}${t.requestedBy ? ` · <span class="vermilion">Req by ${esc(t.requestedBy)}</span>` : ""}</div>
            </div>
          </div>
        `
            )
            .join("");

    $("timelineUpNext").innerHTML = upHtml;
    $("upNextInline").innerHTML = upHtml;

    $("timelinePlayed").innerHTML = hist
      .slice(0, 14)
      .map(
        (t) => `
      <div class="tl-played-row">
        <div>
          <div class="tl-title">${esc(t.title)}</div>
          <div class="tl-artist">${esc(t.artist)}${t.requestedBy ? ` · Req by ${esc(t.requestedBy)}` : ""}</div>
        </div>
        <span class="tl-ago mono">${fmtAgo(t.endedAt || t.startedAt)}</span>
      </div>
    `
      )
      .join("");
  }

  // Render Booth Feed
  function renderBooth() {
    const msgs = [...(state.session.messages || [])].reverse();
    const filtered = msgs.filter((m) => {
      if (m.role === "event") return false;
      if (state.boothFilter === "dj") return m.role === "dj" || m.role === "segment";
      if (state.boothFilter === "tracks") return m.role === "track";
      return true;
    });

    const el = $("boothFeedList");
    if (filtered.length === 0) {
      el.innerHTML = `<div class="muted-copy">No booth messages yet.</div>`;
      return;
    }

    el.innerHTML = filtered
      .slice(0, 25)
      .map((m) => {
        const timeStr = m.t ? fmtClock(new Date(m.t), true) : "";
        const kind = (m.kind || m.role || "LOG").toUpperCase();
        const isSpoken = kind === "STATION-ID" || kind === "LINK";
        const cleanText = m.text.replace(/^▶\s*/, "");
        return `
        <div class="booth-entry">
          <div class="booth-entry-head mono">
            <span>${esc(timeStr)}</span>
            <span class="${isSpoken ? "vermilion" : ""}">${esc(kind)}</span>
          </div>
          <div class="${isSpoken ? "booth-quote" : "booth-normal"}">
            ${isSpoken ? `“${esc(cleanText.replace(/^["“]|["”]$/g, ""))}”` : esc(cleanText)}
          </div>
        </div>
      `;
      })
      .join("");
  }

  // Load & Render Schedule
  async function loadSchedule() {
    try {
      const res = await apiFetch("/api/schedule");
      if (!res.ok) return;
      state.scheduleData = await res.json();
      if (state.scheduleData.timezone) state.timezone = state.scheduleData.timezone;
      if (state.selectedDay === null) state.selectedDay = getStationDayAndHour().day;
      renderSchedule();
    } catch {
      // ignore
    }
  }

  function renderSchedule() {
    const data = state.scheduleData;
    if (!data) return;

    const { day: todayIdx, hour: currentHour } = getStationDayAndHour();
    const selDay = state.selectedDay ?? todayIdx;
    const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

    const tabsEl = $("schedDayTabs");
    tabsEl.innerHTML = dayNames
      .map(
        (label, idx) =>
          `<button type="button" class="day-tab ${idx === selDay ? "active" : ""}" data-day="${idx}">${label}</button>`
      )
      .join("");
    tabsEl.querySelectorAll(".day-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedDay = Number(btn.dataset.day);
        renderSchedule();
      });
    });

    const showsMap = new Map((data.shows || []).map((s) => [s.id, s]));
    const personasMap = new Map((data.personas || []).map((p) => [p.id, p]));
    const hoursArr = data.schedule?.[String(selDay)] || [];

    const blocks = [];
    for (let h = 0; h < hoursArr.length; h++) {
      const showId = hoursArr[h];
      if (!showId) continue;
      const prev = blocks[blocks.length - 1];
      if (prev && prev.showId === showId && prev.endHour === h) prev.endHour = h + 1;
      else blocks.push({ showId, startHour: h, endHour: h + 1 });
    }

    const onNowWrap = $("schedOnNowWrap");
    let displayBlocks = blocks;

    if (selDay === todayIdx) {
      const activeBlock = blocks.find((b) => currentHour >= b.startHour && currentHour < b.endHour);
      displayBlocks = blocks.filter((b) => b.startHour > currentHour);

      if (activeBlock) {
        const show = showsMap.get(activeBlock.showId);
        const dj = show ? personasMap.get(show.personaId) : null;
        const guests = (show?.guestPersonaIds || []).map((gid) => personasMap.get(gid)?.name).filter(Boolean);
        const avatarUrl = dj?.avatar ? mediaUrl(dj.avatar) : "/images/station-emblem.jpg";

        onNowWrap.innerHTML = `
          <div class="on-now-card">
            <img src="${esc(avatarUrl)}" alt="${esc(dj?.name || "DJ")}" class="dj-avatar" onerror="this.src='/images/station-emblem.jpg'" />
            <div>
              <div class="on-now-dj">ON NOW · UNTIL ${fmtHourLabel(activeBlock.endHour)} · ${esc(dj?.name || "Marianne")}${guests.length ? ` + ${esc(guests.join(", "))}` : ""}</div>
              <div class="on-now-title">${esc(show?.name || "Live Broadcast")}</div>
              <div class="on-now-desc">${esc(show?.topic || "")}</div>
            </div>
          </div>
        `;
      } else {
        onNowWrap.innerHTML = "";
      }
    } else {
      onNowWrap.innerHTML = "";
    }

    const listEl = $("schedList");
    if (displayBlocks.length === 0) {
      listEl.innerHTML = `<div class="muted-copy" style="padding:10px 0;">End of today's lineup — check another day tab above.</div>`;
      return;
    }

    listEl.innerHTML = displayBlocks
      .map((b) => {
        const show = showsMap.get(b.showId);
        const dj = show ? personasMap.get(show.personaId) : null;
        const avatarUrl = dj?.avatar ? mediaUrl(dj.avatar) : "/images/station-emblem.jpg";
        const topic = (show?.topic || "").trim();
        const shortTopic = topic.length > 105 ? `${topic.slice(0, 105).trim()}…` : topic;

        return `
        <div class="sched-item">
          <div class="sched-time mono">${fmtHourLabel(b.startHour)} –<br/>${fmtHourLabel(b.endHour)}</div>
          <img src="${esc(avatarUrl)}" alt="${esc(dj?.name || "DJ")}" class="dj-avatar-sm" onerror="this.src='/images/station-emblem.jpg'" />
          <div>
            <div class="sched-show-title">${esc(show?.name || b.showId)}</div>
            <div class="sched-show-dj">${esc(dj?.name || "Station DJ")}</div>
            ${shortTopic ? `<div class="sched-show-topic">${esc(shortTopic)}</div>` : ""}
          </div>
        </div>
      `;
      })
      .join("");
  }

  // Request Slip Chips & Submission
  function renderWireChips() {
    const artist = state.nowPlaying?.artist;
    const vibe = state.context?.time?.vibe || "afternoon";

    const chips = [];
    if (artist) {
      chips.push({
        main: "more like this",
        sub: `MORE ${artist}`,
        prompt: `Play something with a similar vibe to ${artist}`
      });
    }
    chips.push({
      main: "90s alt-rock / NU107",
      sub: "HEBIGAT CLASSIC",
      prompt: "Drop a 90s Pinoy alt-rock or grunge anthem!"
    });
    chips.push({
      main: `${vibe} vibes`,
      sub: "RIGHT NOW",
      prompt: `Play something great for ${vibe} in Dublin`
    });
    chips.push({
      main: "OPM classic",
      sub: "MANILA ROOTS",
      prompt: "Play a classic Original Pilipino Music (OPM) rock track!"
    });

    const wrap = $("wireChips");
    wrap.innerHTML = chips
      .map(
        (c, i) => `
      <button type="button" class="wire-chip" data-chip-idx="${i}">
        <div class="wire-chip-main">${esc(c.main)}</div>
        <div class="wire-chip-sub">${esc(c.sub)}</div>
      </button>
    `
      )
      .join("");

    wrap.querySelectorAll(".wire-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const c = chips[Number(btn.dataset.chipIdx)];
        if (c) {
          $("reqText").value = c.prompt;
          $("reqText").focus();
        }
      });
    });
  }

  async function submitSongRequest(ev) {
    ev.preventDefault();
    const textEl = $("reqText");
    const nameEl = $("reqName");
    const btn = $("reqSubmitBtn");
    const statusBox = $("reqStatusBox");

    const text = textEl.value.trim();
    const name = nameEl.value.trim();
    if (!text) return;

    btn.disabled = true;
    statusBox.hidden = false;
    statusBox.innerHTML = `<span class="mono vermilion">SENDING TO STUDIO 18…</span>`;

    try {
      const res = await apiFetch("/api/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, name: name || undefined })
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        statusBox.innerHTML = `<strong class="vermilion">Booth busy:</strong> ${esc(data.error || data.message || "Could not submit request right now.")}`;
        btn.disabled = false;
        return;
      }

      textEl.value = "";
      const reqId = data.id || data.requestId;
      statusBox.innerHTML = `<div class="mono vermilion" style="margin-bottom:4px;">● RECEIVED BY STUDIO 18</div><div>${esc(data.message || "DJ is reading your dedication slip and pulling a record…")}</div>`;
      btn.disabled = false;

      if (reqId) pollRequestStatus(reqId);
    } catch {
      statusBox.innerHTML = `<strong class="vermilion">Connection error:</strong> Unable to reach the Subwave booth.`;
      btn.disabled = false;
    }
  }

  function pollRequestStatus(reqId) {
    if (state.requestPollTimer) clearInterval(state.requestPollTimer);
    let attempts = 0;
    state.requestPollTimer = setInterval(async () => {
      attempts++;
      if (attempts > 25) {
        clearInterval(state.requestPollTimer);
        return;
      }
      try {
        const res = await apiFetch(`/api/request/${encodeURIComponent(reqId)}`);
        if (!res.ok) return;
        const data = await res.json();
        const statusBox = $("reqStatusBox");
        if (data.status === "queued" || data.status === "fulfilled" || data.track) {
          clearInterval(state.requestPollTimer);
          const trackDesc = data.track ? `${data.track.title} — ${data.track.artist}` : data.reply || "Queued up next!";
          statusBox.innerHTML = `<div class="mono vermilion" style="margin-bottom:4px;">✓ QUEUED ON AIR</div><div><strong>${esc(trackDesc)}</strong></div>`;
          pollCoreData();
        } else if (data.status === "rejected" || data.status === "failed") {
          clearInterval(state.requestPollTimer);
          statusBox.innerHTML = `<div class="mono muted-sm" style="margin-bottom:4px;">BOOTH NOTE</div><div>${esc(data.reason || data.message || "DJ couldn't find an exact match in the library.")}</div>`;
        }
      } catch {
        // ignore
      }
    }, 3000);
  }

  // Audio Playback (iOS WebKit Safari/Chrome compatible)
  let audioCtx = null;
  let playAttemptId = 0;

  function configureAudioSession() {
    try {
      if ("audioSession" in navigator) {
        navigator.audioSession.type = "playback";
      }
    } catch {
      // Ignore if browser restricts audioSession assignment
    }
  }

  function unlockWebAudioSync() {
    configureAudioSession();
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === "suspended") {
          audioCtx.resume();
        }
      }
    } catch {
      // Ignore if AudioContext is unavailable
    }
  }

  function updateStreamUI(customSignalText = null) {
    const isLive = state.tunedIn && !state.buffering;
    $("vinylStage").classList.toggle("spinning", isLive);
    $("powerBtn").classList.toggle("tuned", state.tunedIn);
    $("mastheadTuneBtn").classList.toggle("tuned", state.tunedIn);
    $("iconPlay").hidden = state.tunedIn;
    $("iconStop").hidden = !state.tunedIn;

    $("btnFlac").classList.toggle("active", state.format === "flac");
    $("btnMp3").classList.toggle("active", state.format === "mp3");
    $("sleeveSticker").textContent = state.format === "flac" ? "FLAC LOSSLESS" : "MP3 192 KBPS";

    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = isLive ? "playing" : "paused";
    }

    if (customSignalText) {
      $("signalState").textContent = customSignalText;
      $("mastheadTuneLabel").textContent = state.tunedIn ? "ON AIR · STOP" : `TUNE IN · ${state.format.toUpperCase()}`;
      return;
    }

    if (!state.tunedIn) {
      $("signalState").textContent = `STANDBY · ${state.format.toUpperCase()} READY`;
      $("mastheadTuneLabel").textContent = `TUNE IN · ${state.format.toUpperCase()}`;
    } else if (state.buffering) {
      $("signalState").textContent = `TUNING ${state.format.toUpperCase()}…`;
      $("mastheadTuneLabel").textContent = "TUNING…";
    } else {
      $("signalState").textContent =
        state.format === "flac" ? "ON AIR · 100% LOSSLESS FLAC" : "ON AIR · 192 KBPS MP3";
      $("mastheadTuneLabel").textContent = "ON AIR · STOP";
    }
  }

  function fallbackToMp3(attemptId) {
    if (attemptId !== playAttemptId || !state.tunedIn) return;
    state.format = "mp3";
    localStorage.setItem("hebigat-format", "mp3");
    state.buffering = true;
    updateStreamUI("SWITCHING TO MP3…");

    audio.preload = "none";
    audio.src = STREAMS.mp3();
    const retryPromise = audio.play();
    if (retryPromise && typeof retryPromise.then === "function") {
      retryPromise
        .then(() => {
          if (attemptId !== playAttemptId || !state.tunedIn) return;
          state.buffering = false;
          updateStreamUI();
        })
        .catch(() => {
          if (attemptId !== playAttemptId) return;
          state.tunedIn = false;
          state.buffering = false;
          updateStreamUI("TAP PLAY FOR MP3 STREAM");
        });
    }
  }

  // Must remain synchronous so audio.play() executes directly inside the user tap/click gesture
  function startAudio() {
    unlockWebAudioSync();

    const attemptId = ++playAttemptId;
    state.tunedIn = true;
    state.buffering = true;
    updateStreamUI();

    audio.preload = "none";
    audio.src = STREAMS[state.format]();

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          if (attemptId !== playAttemptId || !state.tunedIn) return;
          state.buffering = false;
          updateStreamUI();
        })
        .catch(() => {
          if (attemptId !== playAttemptId || !state.tunedIn) return;
          if (state.format === "flac") {
            fallbackToMp3(attemptId);
          } else {
            state.tunedIn = false;
            state.buffering = false;
            updateStreamUI("STREAM OFFLINE · TAP TO RETRY");
          }
        });
    }
  }

  function stopAudio() {
    playAttemptId++;
    state.tunedIn = false;
    state.buffering = false;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    updateStreamUI();
  }

  function togglePower() {
    if (state.tunedIn) stopAudio();
    else startAudio();
  }

  function selectStreamFormat(fmt) {
    if (fmt !== "flac" && fmt !== "mp3") return;
    state.format = fmt;
    localStorage.setItem("hebigat-format", fmt);
    if (state.tunedIn) startAudio();
    else updateStreamUI();
  }

  audio.addEventListener("playing", () => {
    if (!state.tunedIn) return;
    state.buffering = false;
    updateStreamUI();
  });

  audio.addEventListener("waiting", () => {
    if (!state.tunedIn) return;
    state.buffering = true;
    updateStreamUI();
  });

  audio.addEventListener("error", () => {
    if (!state.tunedIn) return;
    if (state.format === "flac") {
      fallbackToMp3(playAttemptId);
    } else {
      state.tunedIn = false;
      state.buffering = false;
      updateStreamUI("STREAM INTERRUPTED · TAP TO RETRY");
    }
  });

  function updateVolumeUI() {
    const val = parseFloat($("volumeInput").value);
    audio.volume = val;
    $("volPct").textContent = audio.muted ? "MUTE" : `${Math.round(val * 100)}%`;
    $("muteBtn").classList.toggle("muted", audio.muted || val === 0);
  }

  // Core 5s Subwave Poll
  let pollInFlight = false;
  async function pollCoreData() {
    if (pollInFlight) return;
    pollInFlight = true;
    const t0 = performance.now();
    try {
      const [npRes, stRes, sessRes] = await Promise.all([
        apiFetch("/api/now-playing", { cache: "no-store" }),
        apiFetch("/api/state", { cache: "no-store" }),
        apiFetch("/api/session", { cache: "no-store" })
      ]);
      const rtt = Math.max(1, Math.round(performance.now() - t0));
      if ($("latencyDisplay")) $("latencyDisplay").textContent = `${rtt} MS`;

      if (npRes.ok) {
        const npData = await npRes.json();
        state.nowPlaying = npData.nowPlaying || null;
        state.context = npData.context || null;
        state.dj = npData.dj || null;
        state.listeners = npData.listeners || { current: 1, peak: 1 };
        state.llmTokens = npData.llmTokens ?? null;
        if (npData.timezone) state.timezone = npData.timezone;
        if (typeof npData.stream?.bufferSeconds === "number" && Number.isFinite(npData.stream.bufferSeconds)) {
          state.bufferMs = Math.max(0, npData.stream.bufferSeconds * 1000);
        }
        if (npData.context?.at) {
          const serverTs = new Date(npData.context.at).getTime();
          if (Number.isFinite(serverTs)) {
            state.serverClockOffsetMs = serverTs - Date.now();
          }
        }
      }
      if (stRes.ok) state.trackState = await stRes.json();
      if (sessRes.ok) state.session = await sessRes.json();

      renderNowPlaying();
      renderTimeline();
      renderBooth();
      tickProgressAndLyrics();
    } catch {
      if ($("latencyDisplay")) $("latencyDisplay").textContent = "-- MS";
    } finally {
      pollInFlight = false;
    }
  }

  function bindEvents() {
    $("powerBtn").addEventListener("click", togglePower);
    $("mastheadTuneBtn").addEventListener("click", togglePower);
    $("btnFlac").addEventListener("click", () => selectStreamFormat("flac"));
    $("btnMp3").addEventListener("click", () => selectStreamFormat("mp3"));

    $("volumeInput").addEventListener("input", () => {
      audio.muted = false;
      updateVolumeUI();
    });
    $("muteBtn").addEventListener("click", () => {
      audio.muted = !audio.muted;
      updateVolumeUI();
    });

    $("likeBtn").addEventListener("click", toggleLike);

    $("lyricsOffsetBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      $("offsetPopover").hidden = !$("offsetPopover").hidden;
    });
    $("offsetMinus").addEventListener("click", () => adjustLyricsOffset(-250));
    $("offsetPlus").addEventListener("click", () => adjustLyricsOffset(250));
    $("offsetReset").addEventListener("click", () => adjustLyricsOffset(0, true));
    document.addEventListener("click", (e) => {
      if (!$("offsetPopover").hidden && !e.target.closest(".offset-wrap")) {
        $("offsetPopover").hidden = true;
      }
    });

    // Lyric Sheet tabs
    $("tabLyrics").addEventListener("click", () => {
      state.sheetTab = "lyrics";
      $("tabLyrics").classList.add("active");
      $("tabUpNext").classList.remove("active");
      $("lyricsStage").hidden = false;
      $("upNextInline").hidden = true;
    });
    $("tabUpNext").addEventListener("click", () => {
      state.sheetTab = "upnext";
      $("tabUpNext").classList.add("active");
      $("tabLyrics").classList.remove("active");
      $("lyricsStage").hidden = true;
      $("upNextInline").hidden = false;
    });

    // Spin Log vs Booth tabs
    document.querySelectorAll("[data-log-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.logTab = btn.dataset.logTab;
        document.querySelectorAll("[data-log-tab]").forEach((b) =>
          b.classList.toggle("active", b.dataset.logTab === state.logTab)
        );
        $("panelPlayed").hidden = state.logTab !== "history";
        $("panelBooth").hidden = state.logTab !== "booth";
      });
    });

    // Booth sub-filters
    document.querySelectorAll("[data-booth-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.boothFilter = btn.dataset.boothFilter;
        document.querySelectorAll("[data-booth-filter]").forEach((b) =>
          b.classList.toggle("active", b.dataset.boothFilter === state.boothFilter)
        );
        renderBooth();
      });
    });

    // Request form
    $("requestForm").addEventListener("submit", submitSongRequest);
    $("reqText").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        $("requestForm").requestSubmit();
      }
    });

    // Modals
    $("appearanceBtn").addEventListener("click", () => ($("appearanceModal").hidden = false));
    $("closeAppearanceBtn").addEventListener("click", () => ($("appearanceModal").hidden = true));
    $("appearanceModal").addEventListener("click", (e) => {
      if (e.target === $("appearanceModal")) $("appearanceModal").hidden = true;
    });

    const updateTimeModeUI = () => {
      const isStation = state.timeMode === "station";
      $("timeStationBtn").classList.toggle("active", isStation);
      $("timeLocalBtn").classList.toggle("active", !isStation);
      $("timeStationBtn").querySelector(".choice-title").textContent = `${isStation ? "●" : "○"} STATION TIME`;
      $("timeLocalBtn").querySelector(".choice-title").textContent = `${!isStation ? "●" : "○"} MY LOCAL TIME`;
      updateClocks();
      if (state.scheduleData) renderSchedule();
      renderBooth();
    };

    $("timeStationBtn").addEventListener("click", () => {
      state.timeMode = "station";
      localStorage.setItem("hebigat-time-mode", "station");
      updateTimeModeUI();
    });
    $("timeLocalBtn").addEventListener("click", () => {
      state.timeMode = "local";
      localStorage.setItem("hebigat-time-mode", "local");
      updateTimeModeUI();
    });

    $("coverBtn").addEventListener("click", () => ($("lightboxModal").hidden = false));
    $("closeLightboxBtn").addEventListener("click", () => ($("lightboxModal").hidden = true));
    $("lightboxModal").addEventListener("click", (e) => {
      if (e.target === $("lightboxModal")) $("lightboxModal").hidden = true;
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        $("appearanceModal").hidden = true;
        $("lightboxModal").hidden = true;
        $("offsetPopover").hidden = true;
      }
    });

    updateTimeModeUI();
  }

  function updateClocks() {
    const t = fmtClock(new Date());
    $("schedClock").textContent = t;
    $("headerClock").textContent = state.timeMode === "station" ? `${t} DUB` : `${t} LOC`;
  }

  // PWA Service Worker & Install Prompt
  let deferredInstallPrompt = null;

  function initPWA() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      });
    }

    const installBtn = $("installPwaBtn");
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;

    if (installBtn && !isStandalone) {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        installBtn.hidden = false;
      });

      installBtn.addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        try {
          await deferredInstallPrompt.userChoice;
        } catch {
          // ignore
        }
        deferredInstallPrompt = null;
        installBtn.hidden = true;
      });

      window.addEventListener("appinstalled", () => {
        deferredInstallPrompt = null;
        installBtn.hidden = true;
      });
    }
  }

  function initLiveChat() {
    const form = $("ircJoinForm");
    const nickInput = $("ircNickInput");
    const joinGate = $("ircJoinGate");
    const frameWrap = $("ircFrameWrap");
    const iframe = $("ircChatIframe");
    const statusPill = $("ircStatusPill");
    const disconnectBtn = $("ircDisconnectBtn");
    if (!form || !iframe) return;

    const savedNick = localStorage.getItem("hebigat-irc-nick") || "";
    if (savedNick && nickInput) {
      nickInput.value = savedNick;
    }

    function sanitizeNick(raw) {
      let n = (raw || "").trim().replace(/[^A-Za-z0-9_\-\[\]\\`^{}]/g, "");
      if (!n || !/^[A-Za-z_\-\[\]\\`^{}]/.test(n)) {
        n = "Hebigat" + Math.floor(1000 + Math.random() * 9000);
      }
      return n.slice(0, 24);
    }

    let pendingCmd = null;
    let isConnected = false;

    function sendCmdToIframe(cmd) {
      if (!iframe.contentWindow) return;
      iframe.contentWindow.postMessage(
        { type: "hebigat-insert-cmd", cmd },
        window.location.origin
      );
    }

    function connectChat(rawNick) {
      const nick = sanitizeNick(rawNick);
      localStorage.setItem("hebigat-irc-nick", nick);
      if (nickInput) nickInput.value = nick;

      const params = new URLSearchParams();
      params.set("nick", nick);
      params.set("autojoin", "#hebigat");
      iframe.src = `/chat/?${params.toString()}#hebigat`;

      isConnected = true;
      joinGate.hidden = true;
      frameWrap.hidden = false;
      disconnectBtn.hidden = false;
      statusPill.textContent = `CONNECTED AS ${nick.toUpperCase()} · #HEBIGAT`;
      statusPill.classList.add("connected");
    }

    iframe.addEventListener("load", () => {
      if (pendingCmd && isConnected) {
        const cmd = pendingCmd;
        pendingCmd = null;
        setTimeout(() => sendCmdToIframe(cmd), 1200);
      }
    });

    document.querySelectorAll("[data-irc-cmd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cmd = btn.getAttribute("data-irc-cmd") || "";
        if (!cmd) return;
        if (!isConnected) {
          pendingCmd = cmd;
          connectChat(nickInput ? nickInput.value : "");
        } else {
          sendCmdToIframe(cmd);
        }
      });
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      connectChat(nickInput ? nickInput.value : "");
    });

    if (disconnectBtn) {
      disconnectBtn.addEventListener("click", () => {
        isConnected = false;
        pendingCmd = null;
        iframe.src = "about:blank";
        frameWrap.hidden = true;
        joinGate.hidden = false;
        disconnectBtn.hidden = true;
        statusPill.textContent = "READY · GUEST ACCESS";
        statusPill.classList.remove("connected");
      });
    }
  }

  function init() {
    configureAudioSession();
    initPWA();
    initThemeSwatches();
    applyTheme(state.themeId);
    buildWaveform("hebigat-init");
    updateVolumeUI();
    updateStreamUI();
    renderWireChips();
    bindEvents();
    initLiveChat();
    document.querySelectorAll(".nye-vote-link").forEach((link) => {
      link.addEventListener("click", (e) => {
        if (state.tunedIn) {
          e.preventDefault();
          window.open(link.href, "_blank", "noopener");
        }
      });
    });
    updateClocks();

    pollCoreData();
    loadSchedule();

    setInterval(() => {
      if (!document.hidden) pollCoreData();
    }, 5000);

    setInterval(() => {
      if (!document.hidden) {
        tickProgressAndLyrics();
        updateClocks();
      }
    }, 250);
  }

  init();
})();
