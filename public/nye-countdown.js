(() => {
  const $ = (id) => document.getElementById(id);
  const SUBWAVE_DIRECT = "https://radio.didaskitchen.com";
  const STORAGE_KEY = "hebigat-nye-2026-ballot";
  const openedAt = Date.now();

  const ALLOWED_ERAS = [
    "90s Alt / Grunge",
    "2000s Pinoy Rock / Pop-Punk",
    "Fresh Cut / New Indie",
    "Mix of Everything"
  ];

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeTrack(raw) {
    return String(raw || "")
      .normalize("NFKC")
      .trim()
      .replace(/[\u2010-\u2015\u2212]+/g, "-")
      .replace(/\s*-\s*/g, " - ")
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  // Apply saved theme if user picked Dark / Blueprint / etc. on homepage
  function syncSavedTheme() {
    const saved = localStorage.getItem("hebigat-theme");
    if (saved === "classic-dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      document.documentElement.setAttribute("data-theme-id", "classic-dark");
      const darkTokens = {
        "--bg": "#100e0c", "--surface": "#1b1815", "--field": "#1d1a17",
        "--ink": "#ece6dc", "--muted": "#c1c0bd", "--ink-faint": "#8a837a",
        "--accent": "#e03c28", "--accent-soft": "rgba(224, 60, 40, 0.2)",
        "--line": "rgba(236, 230, 220, 0.22)", "--soft-border": "rgba(255, 255, 255, 0.1)"
      };
      for (const [k, v] of Object.entries(darkTokens)) {
        document.documentElement.style.setProperty(k, v);
      }
    }
  }

  // Mini live player for Reel/Story visitors landing directly on /nye-countdown
  let audioCtx = null;
  let playing = false;
  const miniAudio = $("miniAudio");
  const miniTuneBtn = $("miniTuneBtn");
  const miniTuneLabel = $("miniTuneLabel");

  function toggleMiniAudio() {
    try {
      if ("audioSession" in navigator) navigator.audioSession.type = "playback";
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!audioCtx) audioCtx = new AudioCtx();
        if (audioCtx.state === "suspended") audioCtx.resume();
      }
    } catch {}

    if (playing) {
      playing = false;
      miniAudio.pause();
      miniAudio.removeAttribute("src");
      miniAudio.load();
      miniTuneBtn.classList.remove("tuned");
      miniTuneLabel.textContent = "TUNE IN · MP3";
      return;
    }

    playing = true;
    miniTuneBtn.classList.add("tuned");
    miniTuneLabel.textContent = "TUNING…";
    miniAudio.src = `${SUBWAVE_DIRECT}/stream.mp3?t=${Date.now()}`;
    const p = miniAudio.play();
    if (p && typeof p.then === "function") {
      p.then(() => {
        if (playing) miniTuneLabel.textContent = "ON AIR · STOP";
      }).catch(() => {
        playing = false;
        miniTuneBtn.classList.remove("tuned");
        miniTuneLabel.textContent = "TUNE IN · MP3";
      });
    }
  }

  async function pollMiniNowPlaying() {
    try {
      const res = await fetch("/api/now-playing", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const np = data.nowPlaying;
      if (np?.title) {
        $("miniNowPlaying").innerHTML = `<strong>${esc(np.title)}</strong> — ${esc(np.artist || "Hebigat Radio")}`;
      }
    } catch {}
  }

  // Render Era Breakdown bars
  function renderEraBarsHtml(eraBreakdown, totalBallots) {
    const total = Math.max(1, totalBallots || 0);
    return `
      <div class="tally-heading mono">DOMINANT ERA BREAKDOWN (${totalBallots || 0} BALLOTS)</div>
      <div class="era-bars">
        ${ALLOWED_ERAS.map((era) => {
          const count = Number(eraBreakdown?.[era] || 0);
          const pct = totalBallots > 0 ? Math.round((count / total) * 100) : 0;
          return `
            <div class="era-bar-row">
              <div class="era-bar-meta">
                <span>${esc(era)}</span>
                <span class="mono" style="color:var(--muted);">${pct}% (${count})</span>
              </div>
              <div class="era-bar-track">
                <div class="era-bar-fill" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // Render Results Leaderboard
  function renderResultsMode(data) {
    $("nyeStatusBadge").textContent = "● VOTING CLOSED · OFFICIAL RESULTS";
    $("nyeSubtitle").textContent = "Voting closed on December 31 at 6:00 PM. Here is the listener-voted 2026 Pinoy Rock Countdown tally.";
    $("nyeVoteForm").hidden = true;
    $("nyeSubmittedView").hidden = true;
    $("nyeResultsView").hidden = false;

    const listEl = $("resultsLeaderboard");
    const tracks = data.topTracks || [];
    if (tracks.length === 0) {
      listEl.innerHTML = `<div class="muted-copy">No ballots have been tallied yet.</div>`;
    } else {
      listEl.innerHTML = tracks
        .map(
          (t, i) => `
          <div class="result-row ${i < 3 ? "top3" : ""}">
            <div class="result-rank">#${i + 1}</div>
            <div>
              <div class="result-track">${esc(t.track)}</div>
              <div class="result-sub mono">#1: ${t.first} · #2: ${t.second} · #3: ${t.third}</div>
            </div>
            <div class="result-pts mono">${t.points} PTS</div>
          </div>
        `
        )
        .join("");
    }
    $("resultsEraBlock").innerHTML = renderEraBarsHtml(data.eraBreakdown, data.totalBallots);
  }

  // Render Submitted / Locked-In View
  function renderLockedView(ballot, summary) {
    $("nyeVoteForm").hidden = true;
    $("nyeResultsView").hidden = true;
    $("nyeSubmittedView").hidden = false;

    const picks = [
      { rank: "#1", pts: "3 pts", val: ballot.track1 },
      ballot.track2 ? { rank: "#2", pts: "2 pts", val: ballot.track2 } : null,
      ballot.track3 ? { rank: "#3", pts: "1 pt", val: ballot.track3 } : null
    ].filter(Boolean);

    $("lockedPicksList").innerHTML = picks
      .map(
        (p) => `
        <li>
          <span class="locked-rank mono">${p.rank}</span>
          <span style="flex:1;font-weight:600;">${esc(p.val)}</span>
          <span class="mono" style="font-size:11px;color:var(--muted);">${p.pts}</span>
        </li>
      `
      )
      .join("");

    $("lockedEraNote").textContent = `DOMINANT ERA: ${String(ballot.era || "").toUpperCase()}`;

    if (summary) {
      $("nyeBallotCount").textContent = `${summary.totalBallots || 0} BALLOTS CAST`;
      $("postVoteTally").innerHTML = renderEraBarsHtml(summary.eraBreakdown, summary.totalBallots);
    }
  }

  function showError(msg) {
    const box = $("nyeErrorBox");
    box.textContent = msg;
    box.hidden = false;
  }

  function clearError() {
    const box = $("nyeErrorBox");
    box.hidden = true;
    box.textContent = "";
  }

  async function loadStatus() {
    const forceResults = new URLSearchParams(location.search).get("mode") === "results";
    try {
      const res = await fetch("/api/nye-countdown/status", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      $("nyeBallotCount").textContent = `${data.totalBallots || 0} BALLOTS CAST`;

      if (data.mode === "results" || forceResults) {
        renderResultsMode(data);
        return;
      }

      // If this browser already submitted a ballot, show their locked-in confirmation + live era tally
      const savedRaw = localStorage.getItem(STORAGE_KEY);
      if (savedRaw) {
        try {
          const savedBallot = JSON.parse(savedRaw);
          if (savedBallot && savedBallot.track1) {
            renderLockedView(savedBallot, data);
          }
        } catch {}
      }
    } catch {}
  }

  function bindForm() {
    // Highlight selected era radio card
    const eraInputs = document.querySelectorAll('input[name="era"]');
    eraInputs.forEach((input) => {
      input.addEventListener("change", () => {
        document.querySelectorAll(".era-option").forEach((lbl) => lbl.classList.remove("selected"));
        input.closest(".era-option")?.classList.add("selected");
        clearError();
      });
    });

    $("nyeVoteForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      clearError();

      const track1 = $("track1").value.trim();
      const track2 = $("track2").value.trim();
      const track3 = $("track3").value.trim();
      const eraInput = document.querySelector('input[name="era"]:checked');
      const era = eraInput ? eraInput.value : "";
      const website = $("website").value.trim();

      // Client-side validation
      if (!track1 || track1.length < 2) {
        showError("Please enter your #1 OPM Rock Track (e.g., Eraserheads – Ang Huling El Bimbo).");
        $("track1").focus();
        return;
      }
      if (!era) {
        showError("Please select your Dominant Era.");
        return;
      }

      const seen = new Set([normalizeTrack(track1)]);
      if (track2) {
        if (track2.length < 2) {
          showError("#2 OPM Rock Track must be at least 2 characters (or leave it blank).");
          $("track2").focus();
          return;
        }
        const k2 = normalizeTrack(track2);
        if (seen.has(k2)) {
          showError("You entered the same track twice. Please pick distinct songs for #1 and #2.");
          $("track2").focus();
          return;
        }
        seen.add(k2);
      }
      if (track3) {
        if (track3.length < 2) {
          showError("#3 OPM Rock Track must be at least 2 characters (or leave it blank).");
          $("track3").focus();
          return;
        }
        const k3 = normalizeTrack(track3);
        if (seen.has(k3)) {
          showError("You entered a duplicate track in #3. Please pick a different song or leave it blank.");
          $("track3").focus();
          return;
        }
      }

      const btn = $("nyeSubmitBtn");
      btn.disabled = true;
      btn.querySelector("span").textContent = "LOCKING IN BALLOT…";

      try {
        const res = await fetch("/api/nye-countdown/vote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ track1, track2, track3, era, website, openedAt })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          showError(data.error || "Could not submit your ballot right now. Please try again.");
          btn.disabled = false;
          btn.querySelector("span").textContent = "LOCK IN MY BALLOT";
          return;
        }

        const savedBallot = data.ballot || { track1, track2, track3, era };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(savedBallot));
        } catch {}
        renderLockedView(savedBallot, data.summary);
      } catch {
        showError("Network error while submitting your ballot. Please check your connection and try again.");
        btn.disabled = false;
        btn.querySelector("span").textContent = "LOCK IN MY BALLOT";
      }
    });

    $("copyShareBtn").addEventListener("click", async () => {
      const shareUrl = "https://radio.hebigat.com/nye-countdown";
      try {
        await navigator.clipboard.writeText(shareUrl);
        $("copyShareBtn").textContent = "COPIED LINK ✓";
        setTimeout(() => ($("copyShareBtn").textContent = "COPY SHARE LINK"), 2200);
      } catch {
        $("copyShareBtn").textContent = shareUrl;
      }
    });
  }

  syncSavedTheme();
  miniTuneBtn.addEventListener("click", toggleMiniAudio);
  bindForm();
  loadStatus();
  pollMiniNowPlaying();
  setInterval(() => {
    if (!document.hidden) pollMiniNowPlaying();
  }, 15000);
})();
