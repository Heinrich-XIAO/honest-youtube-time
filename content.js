(() => {
  const TICK_MS = 1000;
  const FLUSH_MS = 10000;
  const IDLE_MS = 5 * 60 * 1000;
  // Hidden tabs can be throttled to one timer per minute. A longer gap means
  // the tab was frozen or the computer slept, so that gap is discarded.
  const MAX_GAP_MS = 65 * 1000;
  const MAX_EVENTS = 150;

  const sessionId = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const totals = {}; // date -> { metric: ms }
  const events = [];
  let last = Date.now();
  let lastInput = Date.now();
  let state = snapshot();
  let dirty = false;

  const pad = (n) => String(n).padStart(2, "0");
  function localDate(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function playingVideo() {
    for (const v of document.querySelectorAll("video")) {
      // Hover previews on the home page autoplay muted; they are not watching.
      if (v.closest("ytd-video-preview, #inline-preview-player, ytd-moving-thumbnail-renderer")) continue;
      if (!v.paused && !v.ended && v.readyState >= 3) return v;
    }
    return null;
  }

  function snapshot() {
    const v = playingVideo();
    const visible = document.visibilityState === "visible";
    return {
      visible,
      focused: visible && document.hasFocus(),
      playing: !!v,
      rate: v ? v.playbackRate : 0,
      ad: !!v && !!document.querySelector(".html5-video-player.ad-showing"),
      shorts: location.pathname.startsWith("/shorts"),
      music: location.hostname === "music.youtube.com",
      active: Date.now() - lastInput < IDLE_MS,
    };
  }

  function add(date, key, ms) {
    const t = (totals[date] ||= {});
    t[key] = (t[key] || 0) + ms;
  }

  // Credit the time since the last settle to the state that was true during it,
  // then take a fresh snapshot.
  function settle(reason) {
    const now = Date.now();
    let dt = now - last;
    last = now;
    if (dt < 0 || dt > MAX_GAP_MS) {
      log("gap-discarded", { seconds: Math.round(dt / 1000) });
      dt = 0;
    }
    if (dt > 0) {
      const s = state;
      const date = localDate(now);
      add(date, "open", dt);
      if (s.visible) add(date, "visible", dt);
      if (s.focused) add(date, "focused", dt);
      if (s.playing) {
        add(date, "playing", dt);
        add(date, "videoTime", dt * s.rate);
        if (s.focused) add(date, "playingFocused", dt);
        if (s.active) add(date, "playingActive", dt);
        if (!s.visible) add(date, "playingBackground", dt);
        if (s.shorts) add(date, "shorts", dt);
        if (s.ad) add(date, "ads", dt);
        if (s.music) add(date, "music", dt);
      }
      dirty = true;
    }
    const prev = state;
    state = snapshot();
    if (reason !== "tick") log(reason, diff(prev, state));
  }

  function diff(a, b) {
    const out = {};
    for (const k of Object.keys(b)) if (a[k] !== b[k]) out[k] = b[k];
    return out;
  }

  function log(type, detail) {
    events.push({ t: Date.now(), type, path: location.pathname, ...detail });
    if (events.length > MAX_EVENTS) events.shift();
    dirty = true;
  }

  function alive() {
    try { return !!chrome.runtime?.id; } catch { return false; }
  }

  function flush() {
    if (!dirty) return;
    if (!alive()) return shutdown();
    dirty = false;
    const data = {};
    for (const [date, t] of Object.entries(totals)) {
      data[`t:${date}:${sessionId}`] = { ...t, host: location.hostname, updated: Date.now() };
    }
    data[`e:${sessionId}`] = events;
    chrome.storage.local.set(data).catch(() => {});
  }

  const timers = [
    setInterval(() => settle("tick"), TICK_MS),
    setInterval(flush, FLUSH_MS),
  ];
  function shutdown() { timers.forEach(clearInterval); }

  // Media events don't bubble, but capture on document sees every <video>.
  for (const type of ["play", "pause", "ended", "ratechange", "waiting", "playing"]) {
    document.addEventListener(type, () => settle(type), true);
  }
  document.addEventListener("visibilitychange", () => { settle(document.visibilityState); flush(); });
  window.addEventListener("focus", () => settle("focus"));
  window.addEventListener("blur", () => settle("blur"));
  window.addEventListener("pagehide", () => { settle("pagehide"); flush(); });
  // YouTube is a single-page app: this fires on in-app navigation.
  document.addEventListener("yt-navigate-finish", () => settle("navigate"));

  const markInput = () => {
    const wasIdle = !state.active;
    lastInput = Date.now();
    if (wasIdle) settle("input");
  };
  for (const type of ["mousemove", "keydown", "wheel", "touchstart", "pointerdown"]) {
    window.addEventListener(type, markInput, { capture: true, passive: true });
  }

  log("tab-start", {});
})();
