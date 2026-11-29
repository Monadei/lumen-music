(() => {
  "use strict";

  const DEFAULT_ACCENT = "#68e7f7";
  const DEFAULT_ACCENT_RGB = "104, 231, 247";
  const DEMO_SECONDS = 32;
  const STORAGE_KEYS = {
    favorites: "astra.favorites.v1",
    settings: "astra.settings.v1",
    recent: "astra.recent.v1",
  };

  const DEMO_TRACKS = [
    {
      id: "demo-night-transit",
      title: "Night Transit",
      artist: "Astra Sessions",
      album: "After Dark",
      cover: "assets/covers/night-transit.svg",
      audio: "assets/audio/night-transit.wav",
      duration: 32,
      builtIn: true,
      offline: true,
      quality: "WAV · 32 KHZ",
      sourceLabel: "Astra Sessions",
    },
    {
      id: "demo-weightless",
      title: "Weightless",
      artist: "Astra Sessions",
      album: "After Dark",
      cover: "assets/covers/weightless.svg",
      audio: "assets/audio/weightless.wav",
      duration: 30,
      builtIn: true,
      offline: true,
      quality: "WAV · 32 KHZ",
      sourceLabel: "Astra Sessions",
    },
    {
      id: "demo-afterglow",
      title: "Afterglow",
      artist: "Astra Sessions",
      album: "After Dark",
      cover: "assets/covers/afterglow.svg",
      audio: "assets/audio/afterglow.wav",
      duration: 31,
      builtIn: true,
      offline: true,
      quality: "WAV · 32 KHZ",
      sourceLabel: "Astra Sessions",
    },
  ];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const app = $("#app");
  const audio = new Audio();
  audio.preload = "metadata";

  const trackRegistry = new Map();
  const state = {
    screen: "home",
    currentId: null,
    audioKey: "",
    queue: [],
    currentIndex: 0,
    onlineTracks: [],
    searchTracks: [],
    homeOfflineIds: [],
    builtInIds: [],
    downloadedIds: [],
    downloaded: new Map(),
    downloadStates: new Map(),
    favorites: new Set(readJson(STORAGE_KEYS.favorites, [])),
    settings: {
      wifiOnly: true,
      autoplay: true,
      coverAccent: true,
      quality: "high",
      ...readJson(STORAGE_KEYS.settings, {}),
    },
    recent: readJson(STORAGE_KEYS.recent, []),
    offline: !navigator.onLine,
    offlineFilter: "all",
    searchQuery: "",
    searchToken: 0,
    searchTimer: null,
    apiCache: new Map(),
    shuffle: false,
    repeatMode: 0,
    isSeeking: false,
    accentToken: 0,
    currentAccent: DEFAULT_ACCENT,
    pendingConfirm: null,
    toastTimer: null,
  };

  DEMO_TRACKS.forEach((track) => trackRegistry.set(track.id, track));
  const demoQueue = DEMO_TRACKS.map((track) => track.id);

  /* -------------------------------- Utilities -------------------------------- */

  const escapeMap = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => escapeMap[character]);
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Storage can be unavailable in private windows. */
    }
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 МБ";
    const megabytes = bytes / 1048576;
    if (megabytes < 0.1) return "< 0,1 МБ";
    return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(megabytes)} МБ`;
  }

  function plural(number, forms) {
    const abs = Math.abs(number) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return forms[2];
    if (last > 1 && last < 5) return forms[1];
    if (last === 1) return forms[0];
    return forms[2];
  }

  function formatTime(seconds) {
    const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
  }

  function safeUrl(url, fallback = "assets/covers/placeholder.svg") {
    const value = String(url ?? "").trim().replace(/^http:/i, "https:");
    if (!value) return fallback;
    if (/^(https:|blob:|data:image\/|assets\/)/i.test(value)) return value;
    return fallback;
  }

  function coverOf(track) {
    return safeUrl(track?.cover);
  }

  function isPlayableOffline(track) {
    return Boolean(track && (track.builtIn || state.downloaded.has(track.id)));
  }

  function resolveTrack(id) {
    return state.downloaded.get(id) || trackRegistry.get(id) || null;
  }

  function registerTracks(tracks) {
    tracks.forEach((track) => {
      if (!track?.id) return;
      const previous = trackRegistry.get(track.id);
      trackRegistry.set(track.id, previous ? { ...previous, ...track } : track);
    });
  }

  function showToast(message, duration = 2800) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), duration);
  }

  /* -------------------------------- IndexedDB -------------------------------- */

  let databasePromise = null;

  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        if (!("indexedDB" in window)) {
          reject(new Error("IndexedDB is unavailable"));
          return;
        }
        const request = indexedDB.open("astra-mobile", 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains("downloads")) {
            db.createObjectStore("downloads", { keyPath: "id" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("Could not open IndexedDB"));
      });
    }
    return databasePromise;
  }

  async function dbGetAll() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("downloads", "readonly");
      const request = transaction.objectStore("downloads").getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async function dbPut(record) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("downloads", "readwrite");
      transaction.objectStore("downloads").put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function dbClear() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("downloads", "readwrite");
      transaction.objectStore("downloads").clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  function createBlobUrl(blob) {
    return blob ? URL.createObjectURL(blob) : "";
  }

  function hydrateDownload(record) {
    const audioUrl = createBlobUrl(record.audioBlob);
    const coverUrl = record.coverBlob
      ? createBlobUrl(record.coverBlob)
      : record.coverFallback || "assets/covers/placeholder.svg";
    return {
      id: record.id,
      title: record.title,
      artist: record.artist,
      album: record.album,
      duration: record.duration || 30,
      cover: coverUrl,
      audio: audioUrl,
      size: record.size || 0,
      downloadedAt: record.downloadedAt || Date.now(),
      downloaded: true,
      offline: true,
      online: false,
      quality: "AAC · OFFLINE",
      sourceLabel: "Скачано",
      coverBlob: record.coverBlob,
    };
  }

  async function loadDownloads() {
    try {
      const records = await dbGetAll();
      records
        .sort((a, b) => (b.downloadedAt || 0) - (a.downloadedAt || 0))
        .forEach((record) => {
          if (!record?.id || !record.audioBlob) return;
          state.downloaded.set(record.id, hydrateDownload(record));
        });
    } catch {
      showToast("Память браузера недоступна: скачивания не сохранятся после перезагрузки");
    }
  }

  /* -------------------------------- Demo mode -------------------------------- */

  function fallbackCoverDataUrl(title, artist) {
    const seed = [...`${title}${artist}`].reduce((acc, character) => acc + character.charCodeAt(0), 0);
    const hue = seed % 360;
    const hue2 = (hue + 44) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="hsl(${hue} 48% 10%)"/>
          <stop offset=".56" stop-color="hsl(${hue} 52% 20%)"/>
          <stop offset="1" stop-color="hsl(${hue2} 55% 11%)"/>
        </linearGradient>
        <radialGradient id="r" cx=".7" cy=".22" r=".6">
          <stop offset="0" stop-color="hsl(${hue2} 86% 72%)" stop-opacity=".72"/>
          <stop offset="1" stop-color="hsl(${hue2} 86% 72%)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="640" height="640" fill="url(#g)"/>
      <circle cx="445" cy="175" r="225" fill="url(#r)"/>
      <circle cx="320" cy="318" r="178" fill="none" stroke="white" stroke-opacity=".1"/>
      <path d="M320 184c7.5 84 47.5 124 131.5 131.5C367.5 323 327.5 363 320 447c-7.5-84-47.5-124-131.5-131.5C272.5 308 312.5 268 320 184Z" fill="white" fill-opacity=".27"/>
      <text x="58" y="582" fill="white" fill-opacity=".64" font-family="Arial, sans-serif" font-size="17" letter-spacing="7">${esc(String(title).slice(0, 24).toUpperCase())}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function buildBars(container, count, range = [18, 100]) {
    if (!container) return;
    const fragments = document.createDocumentFragment();
    for (let index = 0; index < count; index += 1) {
      const bar = document.createElement("span");
      const wave = (Math.sin(index * 1.41) + 1) / 2;
      const wave2 = (Math.sin(index * 0.51 + 1.2) + 1) / 2;
      const height = Math.round(range[0] + (wave * 0.64 + wave2 * 0.36) * (range[1] - range[0]));
      bar.style.setProperty("--h", String(height));
      bar.style.setProperty("--d", `${(-(index % 9) * 0.077).toFixed(3)}s`);
      bar.style.setProperty("--speed", `${(0.72 + (index % 5) * 0.11).toFixed(2)}s`);
      fragments.append(bar);
    }
    container.replaceChildren(fragments);
  }

  /* -------------------------------- Navigation ------------------------------- */

  function switchScreen(name, options = {}) {
    if (!["home", "search", "offline", "settings"].includes(name)) return;
    state.screen = name;

    $$(".screen").forEach((screen) => {
      screen.classList.toggle("is-active", screen.dataset.screen === name);
    });
    $$(".tab").forEach((tab) => {
      const active = tab.dataset.goto === name;
      tab.classList.toggle("is-active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });

    if (name === "offline") renderOffline();
    if (name === "settings") updateStorageUI();

    if (options.scrollTop !== false) {
      const scroll = $(`#${name}-scroll`);
      if (scroll) scroll.scrollTop = 0;
    }
  }

  function openPlayer() {
    const sheet = $("#player-sheet");
    sheet.classList.add("is-open");
    sheet.setAttribute("aria-hidden", "false");
    renderQueue();
  }

  function closePlayer() {
    $("#player-sheet").classList.remove("is-open");
    $("#player-sheet").setAttribute("aria-hidden", "true");
    closeQueue();
  }

  function openQueue() {
    renderQueue();
    $("#queue-sheet").classList.add("is-open");
  }

  function closeQueue() {
    $("#queue-sheet").classList.remove("is-open");
  }

  /* ------------------------------- Audio controls ---------------------------- */

  function trackDuration(track = resolveTrack(state.currentId)) {
    if (Number.isFinite(audio.duration) && audio.duration > 0) return audio.duration;
    return track?.duration || 30;
  }

  function setSource(track) {
    const key = `${track.id}|${track.audio}`;
    if (state.audioKey === key) return false;
    state.audioKey = key;
    audio.src = track.audio;
    audio.load();
    state.isSeeking = false;
    updateSeekUI(0, 0);
    return true;
  }

  function loadTrack(id, options = {}) {
    const track = resolveTrack(id);
    if (!track) return;

    const previousId = state.currentId;
    const sameTrack = previousId === id;

    if (Array.isArray(options.queue) && options.queue.length) {
      const unique = [...new Set(options.queue)].filter((trackId) => resolveTrack(trackId));
      state.queue = unique;
      if (!state.queue.includes(id)) state.queue.unshift(id);
      state.currentIndex = state.queue.indexOf(id);
    } else if (!state.queue.includes(id)) {
      state.queue = [id];
      state.currentIndex = 0;
    } else {
      state.currentIndex = state.queue.indexOf(id);
    }

    state.currentId = id;
    setSource(track);
    updateCurrentTrackUI(track);
    updateActiveRows();
    renderQueue();

    if (options.open) openPlayer();
    if (options.autoplay) {
      if (state.offline && !isPlayableOffline(track)) {
        showToast("Этот трек не скачан. Включи интернет или выбери офлайн-трек.");
        return;
      }
      playAudio();
    } else if (!sameTrack) {
      audio.pause();
    }
  }

  function playAudio() {
    if (!state.currentId) {
      loadTrack(demoQueue[0], { queue: demoQueue, autoplay: true, open: true });
      return;
    }
    const track = resolveTrack(state.currentId);
    if (state.offline && !isPlayableOffline(track)) {
      showToast("Нет сети, а этот трек не сохранён. Открой «Офлайн», чтобы послушать скачанное.");
      return;
    }
    if (!track?.audio) {
      showToast("Аудио для этого трека недоступно.");
      return;
    }
    app.classList.add("is-loading");
    const promise = audio.play();
    if (promise) {
      promise.catch((error) => {
        app.classList.remove("is-loading");
        if (error?.name !== "AbortError") {
          showToast("Не удалось запустить трек. Проверь соединение и попробуй ещё раз.");
        }
      });
    }
  }

  function pauseAudio() {
    audio.pause();
  }

  function togglePlayback() {
    if (!state.currentId) {
      loadTrack(demoQueue[0], { queue: demoQueue, autoplay: true, open: true });
      return;
    }
    if (audio.paused) playAudio();
    else pauseAudio();
  }

  function nextTrack(auto = false) {
    if (!state.queue.length) return;
    if (state.queue.length === 1) {
      if (state.repeatMode === 1 && auto) {
        audio.currentTime = 0;
        playAudio();
      }
      return;
    }

    let nextIndex;
    if (state.shuffle) {
      do {
        nextIndex = Math.floor(Math.random() * state.queue.length);
      } while (nextIndex === state.currentIndex);
    } else if (state.currentIndex < state.queue.length - 1) {
      nextIndex = state.currentIndex + 1;
    } else if (state.repeatMode === 1 || !auto) {
      nextIndex = 0;
    } else {
      setIsPlayingUI(false);
      return;
    }

    const nextId = state.queue[nextIndex];
    loadTrack(nextId, { autoplay: true });
  }

  function previousTrack() {
    if (audio.currentTime > 3.2) {
      audio.currentTime = 0;
      updateSeekUI(0, trackDuration());
      return;
    }
    if (!state.queue.length) return;
    let previousIndex = state.currentIndex - 1;
    if (previousIndex < 0) previousIndex = state.queue.length - 1;
    loadTrack(state.queue[previousIndex], { autoplay: true });
  }

  function updateSeekUI(position, duration) {
    const seek = $("#seek");
    const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const safePosition = Number.isFinite(position) && position >= 0 ? position : 0;
    const percent = safeDuration ? Math.min(100, (safePosition / safeDuration) * 100) : 0;
    seek.value = String(Math.round(percent * 10));
    seek.style.setProperty("--seek", `${percent.toFixed(2)}%`);
    $("#current-time").textContent = formatTime(safePosition);
    $("#total-time").textContent = formatTime(safeDuration);
    $("#mini-progress").style.width = `${percent.toFixed(2)}%`;
  }

  function setIsPlayingUI(playing) {
    app.classList.toggle("is-playing", Boolean(playing));
    const label = playing ? "Пауза" : "Играть";
    $("#mini-play").setAttribute("aria-label", label);
    $("#main-play").setAttribute("aria-label", label);
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    }
  }

  function updateCurrentTrackUI(track) {
    const favorite = state.favorites.has(track.id);
    const downloaded = state.downloaded.has(track.id);
    const offline = isPlayableOffline(track);

    $("#miniplayer").classList.add("is-visible");
    $("#mini-cover").src = coverOf(track);
    $("#mini-cover").alt = "";
    $("#mini-title").textContent = track.title;
    $("#mini-sub").textContent = `${track.artist} · ${offline ? "офлайн" : "интернет"}`;

    $("#player-cover").src = coverOf(track);
    $("#player-cover").alt = `Обложка: ${track.title}`;
    $("#player-backdrop").src = coverOf(track);
    $("#player-title").textContent = track.title;
    $("#player-artist").textContent = track.artist;
    $("#player-source").classList.toggle("is-online", !offline);
    $("#player-source span").textContent = offline ? "ОФЛАЙН" : "ИНТЕРНЕТ";
    $("#player-quality").textContent = offline
      ? track.quality || "AAC · OFFLINE"
      : "AAC · 30 SEC PREVIEW";
    $("#player-format").textContent = offline ? "AUDIOPHILE / DEMO" : "STREAMING / PREVIEW";

    $("#player-favorite").classList.toggle("is-liked", favorite);
    $("#player-favorite").setAttribute("aria-pressed", String(favorite));
    $("#player-favorite").setAttribute("aria-label", favorite ? "Убрать из любимых" : "Добавить в любимые");

    updatePlayerDownloadButton(track);
    updateSeekUI(audio.currentTime || 0, trackDuration(track));
    document.title = `${track.title} · Astra`;

    applyCoverAccent(track.cover);
    updateMediaSession(track);
  }

  function updateMediaSession(track) {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || "Astra Mobile",
        artwork: [{ src: coverOf(track), sizes: "512x512" }],
      });
    } catch {
      /* Some browsers reject blob or SVG artwork. Playback still works. */
    }
  }

  function updateActiveRows() {
    $$(".track-row[data-play]").forEach((row) => {
      row.classList.toggle("is-current", row.dataset.play === state.currentId);
    });
  }

  function updatePlayerDownloadButton(track = resolveTrack(state.currentId)) {
    if (!track) return;
    const button = $("#player-download");
    const downloaded = state.downloaded.has(track.id);
    const progressState = state.downloadStates.get(track.id);
    const label = button.querySelector("span");
    button.classList.remove("is-downloaded", "is-downloading", "is-built-in");

    if (track.builtIn) {
      button.classList.add("is-built-in");
      label.textContent = "В офлайне";
    } else if (downloaded) {
      button.classList.add("is-downloaded");
      label.textContent = "Скачано";
    } else if (progressState?.status === "downloading") {
      button.classList.add("is-downloading");
      button.style.setProperty("--progress", `${progressState.progress || 0}%`);
      label.textContent = `${Math.round(progressState.progress || 0)}%`;
    } else {
      label.textContent = "Скачать";
      button.style.removeProperty("--progress");
    }
  }

  /* -------------------------------- Accent color ----------------------------- */

  function setAccent(rgb, cssColor) {
    if (!state.settings.coverAccent) {
      rgb = DEFAULT_ACCENT_RGB;
      cssColor = DEFAULT_ACCENT;
    }
    app.style.setProperty("--accent", cssColor || `rgb(${rgb})`);
    app.style.setProperty("--accent-rgb", rgb);
    state.currentAccent = cssColor || `rgb(${rgb})`;
  }

  function resetAccent() {
    setAccent(DEFAULT_ACCENT_RGB, DEFAULT_ACCENT);
  }

  async function extractAccent(url) {
    return new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 36;
          canvas.height = 36;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          context.drawImage(image, 0, 0, 36, 36);
          const data = context.getImageData(0, 0, 36, 36).data;
          let best = null;
          let bestScore = -1;
          for (let index = 0; index < data.length; index += 4) {
            const r = data[index];
            const g = data[index + 1];
            const b = data[index + 2];
            const a = data[index + 3];
            if (a < 180) continue;
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const saturation = max === 0 ? 0 : (max - min) / max;
            const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            if (luminance < 0.16) continue;
            const score = saturation * 1.55 + luminance * 0.5;
            if (score > bestScore) {
              bestScore = score;
              best = [r, g, b];
            }
          }
          if (!best) {
            resolve(null);
            return;
          }
          let [r, g, b] = best;
          const hsl = rgbToHsl(r, g, b);
          hsl.l = Math.min(0.78, Math.max(0.64, hsl.l));
          hsl.s = Math.min(0.9, Math.max(0.58, hsl.s));
          [r, g, b] = hslToRgb(hsl.h, hsl.s, hsl.l);
          resolve({
            rgb: `${r}, ${g}, ${b}`,
            css: `rgb(${r}, ${g}, ${b})`,
          });
        } catch {
          resolve(null);
        }
      };
      image.onerror = () => resolve(null);
      image.src = url;
    });
  }

  async function applyCoverAccent(url) {
    if (!state.settings.coverAccent) {
      resetAccent();
      return;
    }
    const token = ++state.accentToken;
    const accent = await extractAccent(url);
    if (token !== state.accentToken) return;
    if (accent) setAccent(accent.rgb, accent.css);
    else resetAccent();
  }

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const delta = max - min;
      s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
      if (max === r) h = (g - b) / delta + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h /= 6;
    }
    return { h, s, l };
  }

  function hslToRgb(h, s, l) {
    let r;
    let g;
    let b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        let value = t;
        if (value < 0) value += 1;
        if (value > 1) value -= 1;
        if (value < 1 / 6) return p + (q - p) * 6 * value;
        if (value < 1 / 2) return q;
        if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  /* ------------------------------ Track rendering ---------------------------- */

  function downloadButtonMarkup(track, extraClass = "") {
    const downloaded = state.downloaded.has(track.id);
    const progress = state.downloadStates.get(track.id);
    const downloading = progress?.status === "downloading";
    const classes = [
      "download-button",
      extraClass,
      downloaded ? "is-downloaded" : "",
      downloading ? "is-downloading" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const percent = downloading ? Math.round(progress.progress || 0) : 0;
    const label = downloaded
      ? "Уже скачано"
      : downloading
        ? `Скачивается: ${percent}%`
        : "Скачать в офлайн";
    return `<button class="${classes}" type="button" data-download="${esc(track.id)}" style="--progress:${percent}%" aria-label="${esc(label)}" title="${esc(label)}">
      <svg class="icon icon-download"><use href="#i-download"/></svg>
      <svg class="icon icon-check"><use href="#i-check"/></svg>
    </button>`;
  }

  function trackRowMarkup(track, options = {}) {
    const current = track.id === state.currentId;
    const offline = isPlayableOffline(track);
    const downloaded = state.downloaded.has(track.id);
    const rowClass = `track-row${current ? " is-current" : ""}${options.className ? ` ${options.className}` : ""}`;
    const sub = downloaded
      ? `${esc(track.artist)} <span class="dot-sep">·</span> скачано`
      : offline
        ? `${esc(track.artist)} <span class="dot-sep">·</span> ${esc(track.album || "Astra Sessions")}`
        : `${esc(track.artist)} <span class="dot-sep">·</span> ${esc(track.album || "Apple Music")}`;
    const tail = track.builtIn
      ? `<span class="offline-chip">офлайн</span>`
      : downloaded
        ? `<span class="source-pill">ОФЛАЙН</span>${downloadButtonMarkup(track)}`
        : `<span class="source-pill">0:30</span>${downloadButtonMarkup(track)}`;
    return `<div class="${rowClass}" role="button" tabindex="0" data-play="${esc(track.id)}" aria-label="${esc(`Играть ${track.title} — ${track.artist}`)}">
      <span class="track-cover">
        <img src="${esc(coverOf(track))}" alt="" loading="lazy" data-fallback="assets/covers/placeholder.svg">
        <span class="track-now" aria-hidden="true"><i></i><i></i><i></i></span>
      </span>
      <span class="track-info">
        <span class="track-name"><span>${esc(track.title)}</span></span>
        <span class="track-sub">${sub}</span>
      </span>
      <span class="track-tail">${tail}</span>
    </div>`;
  }

  function mediaCardMarkup(track, index) {
    const downloaded = state.downloaded.has(track.id);
    return `<article class="media-card" style="animation-delay:${Math.min(index * 34, 260)}ms">
      <div class="media-card__cover-wrap">
        <button class="media-card__cover" type="button" data-play="${esc(track.id)}" aria-label="Открыть ${esc(track.title)}">
          <img src="${esc(coverOf(track))}" alt="" loading="lazy" data-fallback="assets/covers/placeholder.svg">
        </button>
        <span class="media-card__source">${downloaded ? "ОФЛАЙН" : "ОНЛАЙН"}</span>
        <button class="media-card__play" type="button" data-play="${esc(track.id)}" aria-label="Играть ${esc(track.title)}">
          <svg class="icon"><use href="#i-play"/></svg>
        </button>
        ${downloadButtonMarkup(track, "media-card__dl")}
      </div>
      <span class="media-card__title">${esc(track.title)}</span>
      <span class="media-card__artist">${esc(track.artist)}</span>
    </article>`;
  }

  function renderOnlineRail() {
    const container = $("#online-rail");
    if (state.offline) {
      container.innerHTML = `<div class="status-error-card"><strong>Сейчас нет сети</strong>Доступна только медиатека на устройстве. Подключение вернётся — и здесь снова появятся треки из интернета.</div>`;
      return;
    }
    if (!state.onlineTracks.length) {
      container.innerHTML = `<div class="status-error-card"><strong>Каталог не ответил</strong>Не удалось загрузить подборку. Загляни в «Поиск» или попробуй позже.</div>`;
      return;
    }
    container.innerHTML = state.onlineTracks.map(mediaCardMarkup).join("");
  }

  function renderHomeOffline() {
    const downloaded = [...state.downloaded.values()].sort((a, b) => b.downloadedAt - a.downloadedAt);
    const list = [];
    downloaded.slice(0, 2).forEach((track) => list.push(track));
    DEMO_TRACKS.forEach((track) => {
      if (list.length < 4 && !list.some((item) => item.id === track.id)) list.push(track);
    });
    state.homeOfflineIds = list.map((track) => track.id);
    $("#home-offline-list").innerHTML = list.length
      ? list.map((track) => trackRowMarkup(track)).join("")
      : `<div class="status-error-card"><strong>Пока пусто</strong>Скачай трек из поиска.</div>`;
    updateActiveRows();
  }

  function updateStorageUI() {
    const records = [...state.downloaded.values()];
    const bytes = records.reduce((sum, track) => sum + (track.size || 0), 0);
    const totalCount = DEMO_TRACKS.length + records.length;
    const sizeLabel = formatBytes(bytes);
    const trackWord = plural(totalCount, ["трек", "трека", "треков"]);

    $("#offline-summary").textContent = `${totalCount} ${trackWord} · ${sizeLabel}`;
    $("#storage-used").textContent = `${sizeLabel} из 2 ГБ`;
    const percent = bytes > 0 ? Math.min(99, Math.max(0.8, (bytes / (2 * 1024 ** 3)) * 100)) : 0;
    $("#storage-fill").style.width = `${percent}%`;

    const downloadedWord = plural(records.length, ["трек", "трека", "треков"]);
    $("#settings-storage").textContent = `${records.length} ${downloadedWord} · ${sizeLabel}`;
    $("#settings-clear").hidden = records.length === 0;
    $("#clear-downloads").hidden = records.length === 0;
    $("#downloads-label").textContent = String(records.length);

    const badge = $("#tab-offline-count");
    badge.hidden = records.length === 0;
    badge.textContent = records.length > 9 ? "9+" : String(records.length);
  }

  function renderOffline() {
    const filterFavorites = state.offlineFilter === "favorites";
    const builtIn = DEMO_TRACKS.filter((track) => !filterFavorites || state.favorites.has(track.id));
    const downloads = [...state.downloaded.values()]
      .sort((a, b) => b.downloadedAt - a.downloadedAt)
      .filter((track) => !filterFavorites || state.favorites.has(track.id));

    state.builtInIds = builtIn.map((track) => track.id);
    state.downloadedIds = downloads.map((track) => track.id);

    $("#built-in-list").innerHTML = builtIn.length
      ? builtIn.map((track) => trackRowMarkup(track)).join("")
      : `<div class="filter-empty">Среди встроенных треков пока нет любимых.</div>`;

    $("#downloaded-list").innerHTML = downloads.length
      ? downloads.map((track) => trackRowMarkup(track)).join("")
      : "";

    const totalDownloads = state.downloaded.size;
    const empty = $("#downloads-empty");
    if (totalDownloads === 0) {
      empty.hidden = filterFavorites;
    } else if (!downloads.length) {
      empty.hidden = true;
      $("#downloaded-list").innerHTML = `<div class="filter-empty">Среди скачанных пока нет любимых.</div>`;
    } else {
      empty.hidden = true;
    }

    updateStorageUI();
    updateActiveRows();
  }

  /* --------------------------------- Search ---------------------------------- */

  function renderRecentSearches() {
    const block = $("#recent-block");
    const container = $("#recent-searches");
    if (!state.recent.length) {
      block.hidden = true;
      container.innerHTML = "";
      return;
    }
    block.hidden = false;
    container.innerHTML = state.recent
      .map((query) => `<button type="button" data-query="${esc(query)}">${esc(query)}</button>`)
      .join("");
  }

  function addRecentSearch(query) {
    const normalized = query.trim();
    if (!normalized) return;
    state.recent = [normalized, ...state.recent.filter((item) => item.toLowerCase() !== normalized.toLowerCase())].slice(0, 5);
    writeJson(STORAGE_KEYS.recent, state.recent);
    renderRecentSearches();
  }

  function renderSearchInitial() {
    $("#search-initial").hidden = false;
    $("#search-results-wrap").hidden = true;
    $("#search-state").hidden = true;
  }

  function renderSearchLoading() {
    $("#search-initial").hidden = true;
    $("#search-state").hidden = true;
    $("#search-results-wrap").hidden = false;
    $("#results-title").textContent = "Ищем в интернете…";
    $("#results-count").textContent = "";
    $("#search-results").innerHTML = Array.from({ length: 6 }, () => `
      <div class="result-skeleton" aria-hidden="true">
        <span></span><div><i></i><i></i></div>
      </div>`).join("");
  }

  function showSearchState(icon, title, text, action) {
    $("#search-initial").hidden = true;
    $("#search-results-wrap").hidden = true;
    const stateBlock = $("#search-state");
    stateBlock.hidden = false;
    stateBlock.innerHTML = `<div class="state-icon"><svg class="icon"><use href="#${icon}"/></svg></div>
      <strong>${esc(title)}</strong><p>${esc(text)}</p>
      ${action ? `<button class="btn btn--soft" type="button" data-query="${esc(action.query)}" style="margin-top:14px">${esc(action.label)}</button>` : ""}`;
  }

  function mapApiTrack(item) {
    if (!item?.previewUrl || !item?.trackId) return null;
    const artwork = String(item.artworkUrl100 || item.artworkUrl60 || "")
      .replace(/^http:/i, "https:")
      .replace(/\/\d+x\d+(bb|sr)?\./, "/600x600bb.");
    return {
      id: `it-${item.trackId}`,
      title: item.trackName || "Без названия",
      artist: item.artistName || "Неизвестный исполнитель",
      album: item.collectionName || "",
      cover: artwork || "assets/covers/placeholder.svg",
      audio: String(item.previewUrl).replace(/^http:/i, "https:"),
      duration: 30,
      online: true,
      sourceLabel: "Apple Music",
      quality: "AAC · 30 SEC",
    };
  }

  async function apiSearch(term, limit = 20) {
    const cacheKey = `${term.toLowerCase()}::${limit}`;
    if (state.apiCache.has(cacheKey)) return state.apiCache.get(cacheKey);

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=${limit}&country=ru&lang=ru_ru`;
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const seen = new Set();
      const tracks = (data.results || [])
        .map(mapApiTrack)
        .filter((track) => {
          if (!track || seen.has(track.id)) return false;
          seen.add(track.id);
          return true;
        });
      registerTracks(tracks);
      state.apiCache.set(cacheKey, tracks);
      return tracks;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function runSearch(rawQuery) {
    const query = rawQuery.trim();
    state.searchQuery = query;
    $("#search-input").value = query;
    $(".searchbar").classList.toggle("has-value", Boolean(query));

    if (!query) {
      state.searchToken += 1;
      renderSearchInitial();
      renderRecentSearches();
      return;
    }

    const token = ++state.searchToken;
    if (state.offline || !navigator.onLine) {
      showSearchState("i-offline", "Нет подключения", "Поиск работает через интернет. Сохранённые треки доступны во вкладке «Офлайн».");
      return;
    }

    renderSearchLoading();
    try {
      const tracks = await apiSearch(query, 24);
      if (token !== state.searchToken) return;
      addRecentSearch(query);
      state.searchTracks = tracks;
      if (!tracks.length) {
        showSearchState("i-search", "Ничего не нашлось", "Попробуй другое название, имя артиста или более общий запрос.");
        return;
      }
      $("#search-initial").hidden = true;
      $("#search-state").hidden = true;
      $("#search-results-wrap").hidden = false;
      $("#results-title").textContent = `«${query}»`;
      $("#results-count").textContent = `${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}`;
      $("#search-results").innerHTML = tracks.map((track) => trackRowMarkup(track)).join("");
      updateActiveRows();
    } catch (error) {
      if (token !== state.searchToken) return;
      const aborted = error?.name === "AbortError";
      showSearchState(
        aborted ? "i-clock" : "i-offline",
        aborted ? "Каталог отвечает слишком долго" : "Не удалось выполнить поиск",
        "Проверь интернет и попробуй ещё раз. Скачанные треки при этом остаются на месте.",
        { query, label: "Попробовать снова" },
      );
    }
  }

  function chooseQuery(query) {
    runSearch(query);
    $("#search-scroll").scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderQueue() {
    const container = $("#queue-list");
    if (!container) return;
    const tracks = state.queue.map((id) => resolveTrack(id)).filter(Boolean);
    if (!tracks.length) {
      container.innerHTML = `<div class="filter-empty">Очередь пока пуста.</div>`;
      return;
    }
    container.innerHTML = tracks.map((track, index) => {
      const current = track.id === state.currentId;
      return `<button class="queue-item${current ? " is-current" : ""}" type="button" data-queue-play="${esc(track.id)}">
        <img src="${esc(coverOf(track))}" alt="" loading="lazy" data-fallback="assets/covers/placeholder.svg">
        <div><strong>${esc(track.title)}</strong><span>${esc(track.artist)}${current ? " · играет сейчас" : ""}</span></div>
        <i>${current ? "СЕЙЧАС" : formatTime(track.duration)}</i>
      </button>`;
    }).join("");
  }

  /* -------------------------------- Downloads -------------------------------- */

  async function fetchWithProgress(url, onProgress) {
    const response = await fetch(url, { mode: "cors" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const total = Number(response.headers.get("content-length")) || 0;
    if (!response.body) {
      const blob = await response.blob();
      onProgress?.(100);
      return blob;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      if (total) onProgress?.(Math.min(96, (received / total) * 100));
      else onProgress?.(Math.min(88, (received / 600000) * 100));
    }
    return new Blob(chunks, { type: response.headers.get("content-type") || "audio/mp4" });
  }

  async function downloadTrack(id) {
    const track = resolveTrack(id);
    if (!track) return;
    if (track.builtIn) {
      showToast("Этот демо-трек уже встроен в приложение.");
      return;
    }
    if (state.downloaded.has(id)) {
      showToast("Трек уже сохранён в офлайн-медиатеке.");
      return;
    }
    if (state.downloadStates.get(id)?.status === "downloading") return;
    if (state.offline || !navigator.onLine) {
      showToast("Для скачивания нужен интернет.");
      return;
    }
    if (state.settings.wifiOnly && navigator.connection?.type === "cellular") {
      showToast("Включён режим «Только по Wi-Fi». Скачивание приостановлено.");
      return;
    }

    state.downloadStates.set(id, { status: "downloading", progress: 0 });
    updateDownloadUI(id);

    try {
      let audioBlob = await fetchWithProgress(track.audio, (progress) => {
        const item = state.downloadStates.get(id);
        if (!item) return;
        item.progress = progress;
        state.downloadStates.set(id, item);
        updateDownloadUI(id);
      });

      if (!audioBlob.size) throw new Error("Empty audio response");
      audioBlob = new Blob([audioBlob], { type: "audio/mp4" });

      let coverBlob = null;
      try {
        const coverResponse = await fetch(track.cover, { mode: "cors" });
        if (coverResponse.ok) coverBlob = await coverResponse.blob();
      } catch {
        coverBlob = null;
      }

      const coverFallback = coverBlob ? "" : fallbackCoverDataUrl(track.title, track.artist);
      const size = audioBlob.size + (coverBlob?.size || 0);
      const record = {
        id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        duration: track.duration || 30,
        quality: "AAC · OFFLINE",
        sourceLabel: "Скачано",
        size,
        downloadedAt: Date.now(),
        audioBlob,
        coverBlob,
        coverFallback,
      };

      try {
        await dbPut(record);
      } catch {
        /* In-memory download still works for this session. */
      }

      state.downloaded.set(id, hydrateDownload(record));
      state.downloadStates.delete(id);
      updateDownloadUI(id);
      renderOffline();
      renderHomeOffline();
      renderOnlineRail();
      if (state.currentId === id) updateCurrentTrackUI(resolveTrack(id));
      showToast(`«${track.title}» сохранён в офлайн`);
    } catch (error) {
      state.downloadStates.delete(id);
      updateDownloadUI(id);
      const message =
        error?.name === "TypeError"
          ? "Источник не разрешил скачивание. Попробуй другой трек."
          : "Не удалось скачать трек. Проверь соединение и попробуй снова.";
      showToast(message, 3400);
    }
  }

  function updateDownloadUI(id = null) {
    $$("[data-download]").forEach((button) => {
      if (id && button.dataset.download !== id) return;
      const trackId = button.dataset.download;
      const downloaded = state.downloaded.has(trackId);
      const progress = state.downloadStates.get(trackId);
      const downloading = progress?.status === "downloading";
      const percent = downloading ? Math.round(progress.progress || 0) : 0;
      button.classList.toggle("is-downloaded", downloaded);
      button.classList.toggle("is-downloading", downloading);
      button.style.setProperty("--progress", `${percent}%`);
      const label = downloaded ? "Уже скачано" : downloading ? `Скачивается: ${percent}%` : "Скачать в офлайн";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
    });
    if (state.currentId && (!id || state.currentId === id)) {
      updatePlayerDownloadButton(resolveTrack(state.currentId));
    }
  }

  function removeAllDownloads() {
    const count = state.downloaded.size;
    if (!count) return;
    openConfirm(
      "Удалить скачанное?",
      `Треки (${count}) исчезнут из офлайн-медиатеки. Это действие нельзя отменить.`,
      async () => {
        const currentWasDownloaded = Boolean(state.currentId && state.downloaded.has(state.currentId));
        state.downloaded.forEach((track) => {
          if (track.audio?.startsWith("blob:")) URL.revokeObjectURL(track.audio);
          if (track.cover?.startsWith("blob:")) URL.revokeObjectURL(track.cover);
        });
        state.downloaded.clear();
        state.downloadStates.clear();
        try {
          await dbClear();
        } catch {
          /* The in-memory library is still cleared. */
        }
        if (currentWasDownloaded) {
          audio.pause();
          loadTrack(demoQueue[0], { queue: demoQueue, autoplay: false });
        } else if (state.currentId) {
          state.queue = state.queue.filter((trackId) => resolveTrack(trackId));
          state.currentIndex = Math.max(0, state.queue.indexOf(state.currentId));
          updateCurrentTrackUI(resolveTrack(state.currentId));
        }
        updateDownloadUI();
        renderOffline();
        renderHomeOffline();
        renderOnlineRail();
        renderQueue();
        updateStorageUI();
        showToast("Скачанные треки удалены");
      },
    );
  }

  function openConfirm(title, text, callback) {
    $("#confirm-title").textContent = title;
    $("#confirm-text").textContent = text;
    state.pendingConfirm = callback;
    $("#confirm-layer").hidden = false;
  }

  function closeConfirm() {
    state.pendingConfirm = null;
    $("#confirm-layer").hidden = true;
  }

  /* -------------------------------- Settings --------------------------------- */

  function saveSettings() {
    writeJson(STORAGE_KEYS.settings, state.settings);
  }

  function hydrateSettingsUI() {
    $("#wifi-only").checked = Boolean(state.settings.wifiOnly);
    $("#autoplay").checked = Boolean(state.settings.autoplay);
    $("#cover-accent").checked = Boolean(state.settings.coverAccent);
    $("#quality").value = ["high", "normal", "low"].includes(state.settings.quality)
      ? state.settings.quality
      : "high";
  }

  function updateNetworkUI() {
    state.offline = !navigator.onLine;
    app.classList.toggle("is-offline", state.offline);
    const label = $("#network-pill span");
    if (label) label.textContent = state.offline ? "офлайн" : "в сети";
    if (state.offline) {
      if (!state.onlineTracks.length) renderOnlineRail();
    }
  }

  /* ------------------------------- Interactions ------------------------------ */

  function queueForTrackElement(element, trackId) {
    if (element.closest("#online-rail")) return state.onlineTracks.map((track) => track.id);
    if (element.closest("#home-offline-list")) return state.homeOfflineIds.slice();
    if (element.closest("#search-results")) return state.searchTracks.map((track) => track.id);
    if (element.closest("#built-in-list")) return state.builtInIds.slice();
    if (element.closest("#downloaded-list")) return state.downloadedIds.slice();
    if (element.closest("#queue-list")) return state.queue.slice();
    return [trackId];
  }

  function activateTrackFromElement(element) {
    const trackId = element.dataset.play;
    if (!trackId) return;
    const isCurrent = trackId === state.currentId;
    const queue = queueForTrackElement(element, trackId);
    if (isCurrent) {
      openPlayer();
      if (audio.paused) playAudio();
      return;
    }
    loadTrack(trackId, { queue, autoplay: true, open: true });
  }

  function startDemo() {
    const first = demoQueue[0];
    closePlayer();
    switchScreen("home", { scrollTop: false });
    loadTrack(first, { queue: demoQueue, autoplay: true, open: true });
  }

  function toggleFavoriteCurrent() {
    if (!state.currentId) return;
    const id = state.currentId;
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      showToast("Убрано из любимых");
    } else {
      state.favorites.add(id);
      showToast("Добавлено в любимые");
    }
    writeJson(STORAGE_KEYS.favorites, [...state.favorites]);
    const track = resolveTrack(id);
    if (track) updateCurrentTrackUI(track);
    if (state.offlineFilter === "favorites") renderOffline();
    updateActiveRows();
  }

  function cycleRepeat() {
    state.repeatMode = (state.repeatMode + 1) % 3;
    const button = $("#repeat");
    button.classList.toggle("is-active", state.repeatMode > 0);
    button.classList.toggle("is-one", state.repeatMode === 2);
    button.setAttribute(
      "aria-label",
      state.repeatMode === 0 ? "Повтор выключен" : state.repeatMode === 1 ? "Повтор всей очереди" : "Повтор одного трека",
    );
    showToast(state.repeatMode === 0 ? "Повтор выключен" : state.repeatMode === 1 ? "Повтор всей очереди" : "Повтор одного трека", 1600);
  }

  function bindEvents() {
    app.addEventListener("click", (event) => {
      const download = event.target.closest("[data-download]");
      if (download) {
        event.preventDefault();
        event.stopPropagation();
        downloadTrack(download.dataset.download);
        return;
      }

      const play = event.target.closest("[data-play]");
      if (play) {
        event.preventDefault();
        activateTrackFromElement(play);
        return;
      }

      const queuePlay = event.target.closest("[data-queue-play]");
      if (queuePlay) {
        event.preventDefault();
        loadTrack(queuePlay.dataset.queuePlay, { autoplay: true });
        closeQueue();
        return;
      }

      const go = event.target.closest("[data-goto]");
      if (go) {
        event.preventDefault();
        switchScreen(go.dataset.goto);
        return;
      }
    });

    app.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target;
      if (target.matches("button, input, select")) return;
      const row = target.closest("[data-play]");
      if (!row) return;
      event.preventDefault();
      activateTrackFromElement(row);
    });

    $("#head-search").addEventListener("click", () => switchScreen("search"));
    $("#see-search").addEventListener("click", () => switchScreen("search"));
    $("#see-offline").addEventListener("click", () => switchScreen("offline"));
    $$(".tab").forEach((tab) => tab.addEventListener("click", () => switchScreen(tab.dataset.goto)));

    $("#intro-play").addEventListener("click", startDemo);
    $("#intro-offline").addEventListener("click", () => switchScreen("offline"));
    $("#hero-play").addEventListener("click", () => {
      loadTrack(demoQueue[0], { queue: demoQueue, autoplay: true, open: true });
    });

    $("#mini-open").addEventListener("click", openPlayer);
    $("#mini-play").addEventListener("click", togglePlayback);
    $("#close-player").addEventListener("click", closePlayer);
    $("#player-queue-open").addEventListener("click", openQueue);
    $("#queue-close").addEventListener("click", closeQueue);
    $("#player-favorite").addEventListener("click", toggleFavoriteCurrent);
    $("#player-download").addEventListener("click", () => {
      if (state.currentId) downloadTrack(state.currentId);
    });
    $("#player-offline-hint").addEventListener("click", () => {
      const track = resolveTrack(state.currentId);
      if (track && !isPlayableOffline(track)) {
        showToast("Скачай трек, чтобы он стал доступен без интернета.");
        return;
      }
      closePlayer();
      switchScreen("offline");
    });

    $("#shuffle").addEventListener("click", () => {
      state.shuffle = !state.shuffle;
      $("#shuffle").classList.toggle("is-active", state.shuffle);
      showToast(state.shuffle ? "Перемешивание включено" : "Перемешивание выключено", 1600);
    });
    $("#repeat").addEventListener("click", cycleRepeat);
    $("#main-play").addEventListener("click", togglePlayback);
    $("#next").addEventListener("click", () => nextTrack(false));
    $("#prev").addEventListener("click", previousTrack);

    const seek = $("#seek");
    seek.addEventListener("input", () => {
      state.isSeeking = true;
      const percent = Number(seek.value) / 1000;
      seek.style.setProperty("--seek", `${percent * 100}%`);
      $("#current-time").textContent = formatTime(percent * trackDuration());
    });
    const commitSeek = () => {
      if (!audio.duration || !Number.isFinite(audio.duration)) return;
      audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
      state.isSeeking = false;
    };
    seek.addEventListener("change", commitSeek);
    seek.addEventListener("pointerup", commitSeek);

    audio.addEventListener("play", () => {
      setIsPlayingUI(true);
      app.classList.add("is-loading");
    });
    audio.addEventListener("playing", () => {
      app.classList.remove("is-loading");
      setIsPlayingUI(true);
    });
    audio.addEventListener("pause", () => {
      app.classList.remove("is-loading");
      setIsPlayingUI(false);
    });
    audio.addEventListener("waiting", () => app.classList.add("is-loading"));
    audio.addEventListener("canplay", () => app.classList.remove("is-loading"));
    audio.addEventListener("loadedmetadata", () => {
      const track = resolveTrack(state.currentId);
      updateSeekUI(audio.currentTime || 0, trackDuration(track));
    });
    audio.addEventListener("timeupdate", () => {
      if (!state.isSeeking) updateSeekUI(audio.currentTime, trackDuration());
    });
    audio.addEventListener("ended", () => {
      if (state.repeatMode === 2) {
        audio.currentTime = 0;
        playAudio();
      } else {
        nextTrack(true);
      }
    });
    audio.addEventListener("error", () => {
      app.classList.remove("is-loading");
      if (state.currentId) showToast("Не удалось воспроизвести трек. Возможно, ссылка на превью устарела.");
    });

    const form = $("#search-form");
    const input = $("#search-input");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      window.clearTimeout(state.searchTimer);
      runSearch(input.value);
      input.blur();
    });
    input.addEventListener("input", () => {
      const hasValue = Boolean(input.value.trim());
      $(".searchbar").classList.toggle("has-value", hasValue);
      window.clearTimeout(state.searchTimer);
      if (!hasValue) {
        state.searchToken += 1;
        renderSearchInitial();
        return;
      }
      state.searchTimer = window.setTimeout(() => runSearch(input.value), 520);
    });
    $("#search-clear").addEventListener("click", () => {
      input.value = "";
      state.searchQuery = "";
      state.searchToken += 1;
      $(".searchbar").classList.remove("has-value");
      renderSearchInitial();
      input.focus();
    });

    app.addEventListener("click", (event) => {
      const queryButton = event.target.closest("[data-query]");
      if (queryButton) {
        event.preventDefault();
        chooseQuery(queryButton.dataset.query);
      }
    });

    $("#offline-filter").addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      state.offlineFilter = button.dataset.filter;
      $$("#offline-filter button").forEach((item) => item.classList.toggle("is-active", item === button));
      renderOffline();
    });

    $("#clear-downloads").addEventListener("click", removeAllDownloads);
    $("#settings-clear").addEventListener("click", removeAllDownloads);
    $("#confirm-cancel").addEventListener("click", closeConfirm);
    $("#confirm-layer").addEventListener("click", (event) => {
      if (event.target === $("#confirm-layer")) closeConfirm();
    });
    $("#confirm-ok").addEventListener("click", async () => {
      const callback = state.pendingConfirm;
      closeConfirm();
      if (callback) await callback();
    });

    $("#wifi-only").addEventListener("change", (event) => {
      state.settings.wifiOnly = event.target.checked;
      saveSettings();
    });
    $("#autoplay").addEventListener("change", (event) => {
      state.settings.autoplay = event.target.checked;
      saveSettings();
    });
    $("#cover-accent").addEventListener("change", (event) => {
      state.settings.coverAccent = event.target.checked;
      saveSettings();
      const track = resolveTrack(state.currentId);
      if (!event.target.checked) resetAccent();
      else if (track) applyCoverAccent(track.cover);
    });
    $("#quality").addEventListener("change", (event) => {
      state.settings.quality = event.target.value;
      saveSettings();
      showToast("Качество загрузок сохранено", 1700);
    });

    window.addEventListener("online", () => {
      updateNetworkUI();
      showToast("Соединение восстановлено", 1800);
      if (!state.onlineTracks.length) loadOnlinePicks();
    });
    window.addEventListener("offline", () => {
      updateNetworkUI();
      showToast("Нет сети. Доступна офлайн-медиатека.", 3200);
    });

    document.addEventListener(
      "error",
      (event) => {
        const image = event.target;
        if (!(image instanceof HTMLImageElement)) return;
        if (image.dataset.failed === "true") return;
        image.dataset.failed = "true";
        const fallback = image.dataset.fallback || "assets/covers/placeholder.svg";
        if (image.src !== new URL(fallback, location.href).href) image.src = fallback;
      },
      true,
    );

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      if (!$("#confirm-layer").hidden) {
        closeConfirm();
        return;
      }
      if ($("#queue-sheet").classList.contains("is-open")) {
        closeQueue();
        return;
      }
      if ($("#player-sheet").classList.contains("is-open")) closePlayer();
    });

    if ("mediaSession" in navigator) {
      navigator.mediaSession.setActionHandler("play", playAudio);
      navigator.mediaSession.setActionHandler("pause", pauseAudio);
      navigator.mediaSession.setActionHandler("previoustrack", previousTrack);
      navigator.mediaSession.setActionHandler("nexttrack", () => nextTrack(false));
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (Number.isFinite(details.seekTime)) audio.currentTime = details.seekTime;
      });
    }
  }

  async function loadOnlinePicks() {
    if (state.offline) {
      renderOnlineRail();
      return;
    }
    try {
      const tracks = await apiSearch("indie electronic", 10);
      state.onlineTracks = tracks;
      renderOnlineRail();
    } catch {
      state.onlineTracks = [];
      renderOnlineRail();
    }
  }

  function updateClockAndGreeting() {
    const now = new Date();
    $("#status-time").textContent = now.toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const hour = now.getHours();
    $("#greeting").textContent = hour < 5 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
  }

  async function init() {
    buildBars($("#hero-viz"), 28, [18, 100]);
    buildBars($("#player-viz"), 32, [12, 100]);
    updateClockAndGreeting();
    window.setInterval(updateClockAndGreeting, 30000);

    hydrateSettingsUI();
    updateNetworkUI();
    renderRecentSearches();
    bindEvents();

    state.favorites = new Set(readJson(STORAGE_KEYS.favorites, []));

    if (state.offline) {
      renderOnlineRail();
    } else {
      loadOnlinePicks();
    }

    await loadDownloads();

    const initial = DEMO_TRACKS[0];
    state.currentId = initial.id;
    state.queue = demoQueue.slice();
    state.currentIndex = 0;
    audio.src = initial.audio;
    audio.load();
    state.audioKey = `${initial.id}|${initial.audio}`;
    updateCurrentTrackUI(initial);
    renderHomeOffline();
    renderOffline();
    renderOnlineRail();
    updateStorageUI();

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }

  init();
})();
