/* Lumen · application: local library, online catalog and Material You player */
(() => {
  "use strict";

  const A = window.Lumen;
  if (!A) return;

  const {
    LOGO_PRESETS,
    DEMO_TRACKS,
    clamp,
    escapeHtml,
    readJson,
    writeJson,
    formatTime,
    formatBytes,
    plural,
    isSupportedAudio,
    formatOf,
    parseAudioFile,
    readAudioDuration,
    fallbackCover,
  } = A;

  const STORAGE = {
    favorites: "lumen.favorites.v2",
    recent: "lumen.recent.v2",
    settings: "lumen.settings.v2",
    hiddenDemos: "lumen.hiddenDemos.v1",
    playlists: "lumen.playlists.v1",
    accounts: "lumen.accounts.v1",
    session: "lumen.session.v1",
    eq: "lumen.eq.v1",
    external: "lumen.external.v1",
    guestProfile: "lumen.guestProfile.v1",
  };
  const DEFAULT_CATALOG_QUERY = "lo-fi";
  const AUDIUS_API = "https://api.audius.co";
  const CATALOG_DEFAULTS = {
    all: "lo-fi",
    spotify: "Daft Punk",
    soundcloud: "lo-fi",
    audius: "lo-fi",
    archive: "jazz",
    books: "Sherlock Holmes",
  };
  const CATALOG_QUICK = {
    all: ["lo-fi", "Daft Punk", "Molchat Doma", "house", "phonk"],
    spotify: ["Daft Punk", "The Weeknd", "Molchat Doma", "Lo-fi", "Phonk"],
    soundcloud: ["lo-fi", "phonk", "house", "ambient", "rap"],
    audius: ["lo-fi", "house", "hip-hop", "ambient", "phonk"],
    archive: ["jazz", "blues", "classical", "rockabilly", "folk"],
    books: ["Sherlock Holmes", "Pride and Prejudice", "Dracula", "Alice in Wonderland", "Frankenstein"],
  };
  const EQ_BANDS = [
    { frequency: 60, label: "60 Гц" },
    { frequency: 230, label: "230 Гц" },
    { frequency: 910, label: "910 Гц" },
    { frequency: 3600, label: "3.6 кГц" },
    { frequency: 14000, label: "14 кГц" },
  ];
  const EQ_PRESETS = [
    { id: "flat", name: "Плоский", gains: [0, 0, 0, 0, 0] },
    { id: "bass", name: "Бас", gains: [7, 4.5, 0, -1, -2] },
    { id: "vocal", name: "Вокал", gains: [-2, 0, 3.5, 4, 1] },
    { id: "rock", name: "Рок", gains: [4, 2, -1.5, 2, 3.5] },
    { id: "electronic", name: "Электро", gains: [5.5, 2.5, -1, 2.5, 5] },
    { id: "night", name: "Ночной", gains: [-3, -1.5, 1, 1.5, -2] },
  ];
  const EQ_STORAGE_DEFAULT = { enabled: false, preset: "flat", bands: [0, 0, 0, 0, 0] };
  const RADIO_MOODS = [
    { query: "lo-fi", label: "Lo-Fi" },
    { query: "house", label: "House" },
    { query: "hip-hop", label: "Hip-Hop" },
    { query: "ambient", label: "Ambient" },
    { query: "phonk", label: "Phonk" },
  ];
  const PLACEHOLDER = "assets/covers/placeholder.svg";
  const EXTERNAL_SOURCES = {
    spotify: { label: "Spotify", short: "SPOTIFY", placeholder: "https://open.spotify.com/track/…" },
    soundcloud: { label: "SoundCloud", short: "SOUNDCLOUD", placeholder: "https://soundcloud.com/artist/track" },
    youtube: { label: "YouTube Music", short: "YOUTUBE", placeholder: "https://music.youtube.com/watch?v=…" },
  };
  const ONLINE_SEARCH_PLACEHOLDERS = {
    spotify: "Например, Daft Punk — One More Time",
    soundcloud: "Например, lo-fi, phonk или имя артиста",
  };
  const YOUTUBE_MUSIC_SEARCH = "https://music.youtube.com/search?hl=ru&gl=RU&params=EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D&q=";
  const YOUTUBE_SEARCH = "https://www.youtube.com/results?hl=ru&gl=RU&search_query=";
  const YOUTUBE_CLIP_LIMIT = 12;
  const youtubeSearchCache = new Map();
  const CATALOG_PAGE_SIZE = 50;
  const CATALOG_MAX_LIMIT = 200;
  /* The single search queries these services in parallel and paints results
     as soon as each one answers. Order matters: fast/full-track sources first. */
  const UNIFIED_SOURCES = ["archive", "soundcloud", "youtube"];
  const SOURCE_LABELS = {
    soundcloud: "SoundCloud",
    audius: "Audius",
    archive: "Архив",
    youtube: "YouTube",
    spotify: "Spotify",
    apple: "Apple Music",
  };
  const FULL_TRACK_MIN_SCORE = 0.6;
  const FULL_TRACK_BANNED = /\b(remix|rmx|bootleg|mashup|medley|megamix|mix|cover|slowed|reverb|sped\s*up|speed\s*up|nightcore|8d|bass\s*boost(?:ed)?|instrumental|karaoke|reaction|tribute|remake|flip|edit|live|concert|session|acoustic|demo|loop|extended|dj\s*set|rework|vip|dub|preview|teaser|snippet)\b/i;
  const ONLINE_PROXY = "https://api.cors.lol/?url=";
  const PUBLIC_PROXIES = [
    { id: "corslol", build: (url) => `${ONLINE_PROXY}${encodeURIComponent(url)}` },
    { id: "allorigins", build: (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}` },
    { id: "corsproxy", build: (url) => `https://corsproxy.io/?url=${encodeURIComponent(url)}` },
    { id: "codetabs", build: (url) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(url)}` },
  ];
  const SPOTIFY_BOOTSTRAP_EMBED = "https://open.spotify.com/embed/track/0DiWol3AO6WpXZgp0goxAV";
  const SOUNDCLOUD_CLIENT_ID = "Hpp4j7peQTPimFlKMjTX3y3mK2946b7y";
  const SPOTIFY_TOKEN_CACHE = "lumen.spotifyToken.v1";
  const PROXY_PREF_STORAGE = "lumen.proxyPref.v1";
  const LRCLIB_SEARCH = "https://lrclib.net/api/search";
  /* The native Windows shell only proxies these hosts. Other services either
     send CORS headers themselves (Archive, lyrics, ntfy) or are opened
     through a public proxy. Sending them to the native proxy would be rejected
     with 403 and add a pointless round-trip. */
  const NATIVE_PROXY_HOSTS = new Set([
    "api.spotify.com",
    "open.spotify.com",
    "api-v2.soundcloud.com",
    "soundcloud.com",
    "www.soundcloud.com",
    "w.soundcloud.com",
    "playback.media-streaming.soundcloud.cloud",
    "music.youtube.com",
    "www.youtube.com",
    "youtube.com",
    "i.ytimg.com",
  ]);
  const SCREEN_ORDER = ["home", "library", "catalog", "books", "favorites", "profile", "settings", "auth"];
  const SWIPE_SCREENS = ["home", "catalog", "library"];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const app = $("#app");
  const SCREEN_ANIMATION_MS = 560;
  const screenHistory = [];
  const screenForward = [];
  let screenAnimationTimer = 0;
  const audio = new Audio();
  let hlsInstance = null;
  audio.preload = "metadata";
  // Do not force CORS on every stream: Archive and some SoundCloud CDNs do
  // not send CORS headers, and `crossOrigin="anonymous"` would mute or reject
  // them. The equalizer graph is connected only for sources that allow it.
  audio.crossOrigin = null;

  let eqContext = null;
  let eqSource = null;
  let eqPreamp = null;
  let eqFilters = [];
  let eqFailed = false;

  const settingsDefaults = {
    logo: "spark",
    animations: true,
    sort: "new",
    volume: 0.9,
    muted: false,
    theme: "oxocarbon",
    themeMigration: "oxocarbon-1",
    cloudApiUrl: "",
  };
  const BUILTIN_THEME = {
    id: "lumen-black",
    name: "Lumen Black",
    seed: "#F0A878",
    scheme: "tonal",
    family: "lumen",
    hint: "фирменный чёрно-янтарный",
  };
  const THEME_FAMILIES = [
    { id: "all", name: "Все" },
    { id: "lumen", name: "Lumen" },
    { id: "pixel", name: "Pixel" },
    { id: "material", name: "Material" },
  ];

  const storedSettings = readJson(STORAGE.settings, {});
  const storedEq = readJson(STORAGE.eq, {});
  const storedPlaylists = readJson(STORAGE.playlists, []);
  const storedAccounts = readJson(STORAGE.accounts, []);
  const storedExternal = readJson(STORAGE.external, []);
  const storedGuestProfile = readJson(STORAGE.guestProfile, {});
  const state = {
    userTracks: [],
    guestProfile: {
      avatar: typeof storedGuestProfile?.avatar === "string" ? storedGuestProfile.avatar : "",
      cover: typeof storedGuestProfile?.cover === "string" ? storedGuestProfile.cover : "",
    },
    externalTracks: (Array.isArray(storedExternal) ? storedExternal : [])
      .filter((track) => (
        track
        && track.id
        && EXTERNAL_SOURCES[track.source]
        && (track.embed || track.audio || (track.link && (track.url || track.scId || track.videoId)))
      ))
      .map((track) => {
        const linked = Boolean(track.link);
        return {
          id: String(track.id),
          catalogId: String(track.catalogId || ""),
          trackId: track.trackId || "",
          storeId: String(track.storeId || track.trackId || ""),
          link: linked,
          title: String(track.title || "Без названия").slice(0, 120),
          artist: String(track.artist || EXTERNAL_SOURCES[track.source].label).slice(0, 80),
          album: String(track.album || "").slice(0, 120),
          genre: String(track.genre || "").slice(0, 80),
          cover: String(track.cover || ""),
          duration: Number(track.duration) || 0,
          format: String(track.format || EXTERNAL_SOURCES[track.source].short),
          source: track.source,
          provider: String(track.provider || track.source || ""),
          external: linked ? Boolean(track.external) : true,
          scId: String(track.scId || ""),
          videoId: String(track.videoId || ""),
          url: String(track.url || ""),
          embed: String(track.embed || ""),
          kind: String(track.kind || "track"),
          audio: String(track.audio || ""),
          fullTrackSource: String(track.fullTrackSource || ""),
          addedAt: Number(track.addedAt) || Date.now(),
        };
      }),
    runtime: new Map(),
    hiddenDemos: new Set(readJson(STORAGE.hiddenDemos, [])),
    favorites: new Set(readJson(STORAGE.favorites, [])),
    recent: readJson(STORAGE.recent, []).filter((id) => typeof id === "string"),
    settings: {
      ...settingsDefaults,
      ...(storedSettings && typeof storedSettings === "object" ? storedSettings : {}),
      ...(storedSettings && storedSettings.themeMigration !== "oxocarbon-1" && (!storedSettings.theme || storedSettings.theme === "lumen-black" || storedSettings.theme === "encore-green")
        ? { theme: "oxocarbon", themeMigration: "oxocarbon-1" }
        : {}),
    },
    playlists: (Array.isArray(storedPlaylists) ? storedPlaylists : [])
      .filter((item) => item && typeof item.id === "string" && typeof item.name === "string")
      .map((item) => ({
        id: item.id,
        name: item.name.slice(0, 60),
        description: String(item.description || "").slice(0, 120),
        trackIds: Array.isArray(item.trackIds) ? item.trackIds.filter((id) => typeof id === "string") : [],
        createdAt: Number(item.createdAt) || Date.now(),
        updatedAt: Number(item.updatedAt) || Number(item.createdAt) || Date.now(),
      })),
    accounts: (Array.isArray(storedAccounts) ? storedAccounts : [])
      .filter((item) => item && item.id && item.login && item.hash)
      .map((item) => ({
        id: String(item.id),
        name: String(item.name || item.login).slice(0, 40),
        login: String(item.login).slice(0, 80),
        hash: String(item.hash),
        createdAt: Number(item.createdAt) || Date.now(),
        avatar: typeof item.avatar === "string" ? item.avatar : "",
        cover: typeof item.cover === "string" ? item.cover : "",
      })),
    sessionId: "",
    eq: {
      enabled: Boolean(storedEq?.enabled),
      preset: EQ_PRESETS.some((preset) => preset.id === storedEq?.preset) ? storedEq.preset : "flat",
      bands: EQ_BANDS.map((_, index) => {
        const value = Number(storedEq?.bands?.[index]);
        return Number.isFinite(value) ? clamp(value, -12, 12) : 0;
      }),
    },
    screen: "home",
    homeFilter: "all",
    themeFamily: "all",
    soundcloudResolving: "",
    fullTrackResolving: "",
    fullTrackCache: new Map(),
    streamToken: 0,
    nowLyricsPending: new Set(),
    nowLyricsTried: new Set(),
    playbackWatch: null,
    playbackToken: 0,
    filter: "all",
    query: "",
    sort: "new",
    contextQueue: [],
    lastFavoritesQueue: [],
    libraryQueue: [],
    albumGroups: [],
    currentId: null,
    currentTrack: null,
    queue: [],
    queueIndex: -1,
    isSeeking: false,
    shuffle: false,
    repeat: 0,
    playerOpen: false,
    trackMenuId: null,
    pendingConfirm: null,
    importing: false,
    linkSource: "soundcloud",
    linkBusy: false,
    webplayerTrackId: null,
    linkMeta: null,
    linkMetaToken: 0,
    linkTouched: false,
    linkTimer: 0,
    onlineSource: "spotify",
    onlineQuery: "",
    onlineResults: [],
    onlineStatus: "idle",
    onlineError: "",
    onlineBusy: false,
    onlineSeq: 0,
    onlineCache: new Map(),
    onlineToken: "",
    onlineTokenExpires: 0,
    proxyPref: String(readPlainProxyPref()),
    booksQuery: "",
    booksStatus: "idle",
    booksError: "",
    booksItems: [],
    booksToken: 0,
    catalogGroups: {},
    catalogLoaded: new Set(),
    catalogPending: new Set(),
    karaoke: {
      open: false,
      loading: false,
      token: 0,
      lines: [],
      active: -1,
      micStream: null,
      micContext: null,
      micAnalyser: null,
      micRaf: 0,
      micOn: false,
      micHits: 0,
      micFrames: 0,
      cache: new Map(),
    },
    jam: {
      pc: null,
      channel: null,
      sources: [],
      code: "",
      role: "",
      loading: false,
      status: "",
      session: "",
      guestSession: "",
      remote: null,
      lastSent: 0,
      syncTimer: 0,
      retryTimer: 0,
    },
    jamJoinOpen: false,
    authTab: "login",
    toastTimer: null,
    catalogItems: [],
    catalogQuery: "",
    catalogSearchTimer: 0,
    desktopSearchTimer: 0,
    catalogStatus: "idle",
    catalogError: "",
    catalogToken: 0,
    catalogCache: new Map(),
    catalogDownloads: new Map(),
    catalogSource: "all",
    catalogFilter: "all",
    catalogLimit: CATALOG_PAGE_SIZE,
    catalogHasMore: false,
    catalogLoadingMore: false,
    spotifyBlockedUntil: 0,
    catalogBooksCache: new Map(),
    artistName: "",
    artistItems: [],
    artistStatus: "idle",
    artistToken: 0,
    openPlaylistId: null,
    playlistEditorId: null,
    pendingPlaylistTrackId: null,
    audiusHost: null,
    radioBusy: false,
    objectUrls: new Map(),
    dragDepth: 0,
  };

  if (!["new", "old", "title"].includes(state.settings.sort)) state.settings.sort = "new";
  if (![BUILTIN_THEME.id, ...(A.THEMES || []).map((theme) => theme.id)].includes(state.settings.theme)) {
    state.settings.theme = BUILTIN_THEME.id;
  }
  const storedVolume = Number(state.settings.volume);
  state.settings.volume = Number.isFinite(storedVolume) ? clamp(storedVolume, 0, 1) : 0.9;
  state.settings.muted = Boolean(state.settings.muted);
  audio.volume = state.settings.volume;
  audio.muted = state.settings.muted;
  if (!LOGO_PRESETS.some((preset) => preset.id === state.settings.logo) &&
      !/^custom:data:image\/(png|jpeg|webp);base64,/i.test(String(state.settings.logo || ""))) {
    state.settings.logo = "spark";
  }
  state.sort = state.settings.sort;

  /* -------------------------------- Utilities ------------------------------- */

  function persistFavorites() {
    writeJson(STORAGE.favorites, [...state.favorites]);
  }

  function persistRecent() {
    writeJson(STORAGE.recent, state.recent.slice(0, 16));
  }

  function persistSettings() {
    writeJson(STORAGE.settings, state.settings);
  }

  function normalizeCloudApiUrl(value) {
    let raw = String(value || "").trim();
    if (!raw) return "";
    if (!/^https?:\/\//i.test(raw)) raw = `http://${raw}`;
    try {
      const url = new URL(raw);
      if (url.protocol !== "http:" && url.protocol !== "https:") return "";
      return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, "")}`;
    } catch {
      return "";
    }
  }

  function cloudStatusText() {
    const url = normalizeCloudApiUrl(state.settings.cloudApiUrl);
    return url ? `Включено: ${url}` : "Выключено — поиск идёт напрямую.";
  }

  async function testCloudApi() {
    const input = $("#cloud-api-url");
    const status = $("#cloud-status");
    const url = normalizeCloudApiUrl(input?.value);
    if (!url) {
      if (status) status.textContent = "Укажи адрес API.";
      return;
    }
    if (status) status.textContent = "Проверяю подключение…";
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    try {
      const health = await fetch(`${url}/healthz`, { signal: controller.signal, cache: "no-store" });
      if (!health.ok) throw new Error(`health ${health.status}`);
      const response = await fetch(`${url}/v1/search?q=test&limit=1`, {
        signal: controller.signal,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`search ${response.status}`);
      const data = await response.json();
      if (status) status.textContent = `Сервис доступен · ${Number(data.count) || 0} результат(ов) на тестовый запрос.`;
      showToast("Lumen Cloud отвечает", { icon: "cloud_done" });
    } catch {
      if (status) status.textContent = "Не удалось подключиться. Проверь адрес, HTTPS и запущенный BFF.";
      showToast("Lumen Cloud недоступен", { icon: "cloud_off", error: true });
    } finally {
      window.clearTimeout(timer);
    }
  }

  function saveCloudApi() {
    const input = $("#cloud-api-url");
    const url = normalizeCloudApiUrl(input?.value);
    if (input) input.value = url;
    state.settings.cloudApiUrl = url;
    persistSettings();
    state.catalogCache.clear();
    if (state.screen === "catalog") resetCatalogSearch();
    renderSettings();
    showToast(url ? "Lumen Cloud включён" : "Lumen Cloud выключен", {
      icon: url ? "cloud_done" : "cloud_off",
    });
  }

  function persistHiddenDemos() {
    writeJson(STORAGE.hiddenDemos, [...state.hiddenDemos]);
  }

  function persistPlaylists() {
    writeJson(STORAGE.playlists, state.playlists);
  }

  function persistAccounts() {
    return writeJson(STORAGE.accounts, state.accounts) !== false;
  }

  function persistExternal() {
    writeJson(STORAGE.external, state.externalTracks);
  }

  function persistEq() {
    writeJson(STORAGE.eq, state.eq);
  }

  function readPlain(key) {
    try {
      return localStorage.getItem(key) || "";
    } catch {
      return "";
    }
  }

  function writePlain(key, value) {
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch {
      /* storage may be unavailable */
    }
  }

  function readPlainProxyPref() {
    return readPlain(PROXY_PREF_STORAGE);
  }

  function readSessionId() {
    try {
      return localStorage.getItem(STORAGE.session) || sessionStorage.getItem(STORAGE.session) || "";
    } catch {
      return "";
    }
  }

  function writeSessionId(id, remember = true) {
    state.sessionId = id || "";
    try {
      if (remember && id) {
        localStorage.setItem(STORAGE.session, id);
        sessionStorage.removeItem(STORAGE.session);
      } else if (id) {
        sessionStorage.setItem(STORAGE.session, id);
        localStorage.removeItem(STORAGE.session);
      } else {
        localStorage.removeItem(STORAGE.session);
        sessionStorage.removeItem(STORAGE.session);
      }
    } catch {
      /* storage may be unavailable */
    }
  }

  function currentAccount() {
    if (!state.sessionId) return null;
    return state.accounts.find((account) => account.id === state.sessionId) || null;
  }

  function normalizeLogin(value) {
    return String(value || "").trim().toLocaleLowerCase("ru");
  }

  async function hashPassword(password) {
    const text = String(password || "");
    if (window.crypto?.subtle) {
      try {
        const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`lumen:${text}`));
        return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
      } catch {
        /* fall through to a local-only hash */
      }
    }
    let hash = 2166136261;
    const source = `lumen:${text}`;
    for (let index = 0; index < source.length; index += 1) {
      hash ^= source.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return `fallback-${(hash >>> 0).toString(16)}`;
  }

  function findByLogin(login) {
    const target = normalizeLogin(login);
    return state.accounts.find((account) => normalizeLogin(account.login) === target) || null;
  }

  function uid(prefix = "local") {
    if (window.crypto?.randomUUID) return `${prefix}-${window.crypto.randomUUID()}`;
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function icon(name) {
    return `<span class="material-symbols-rounded" aria-hidden="true">${name}</span>`;
  }

  function sourceLabel(track) {
    if (!track) return "";
    if (track.fullTrackSource === "soundcloud") return "SoundCloud · полный трек";
    if (track.fullTrackSource === "audius") return "Audius · полный трек";
    if (track.fullTrackSource === "archive") return "Internet Archive · полный трек";
    if (track.fullTrackSource === "preview") return "Apple Music · превью 30 сек";
    if (track.source === "demo") return "Демо";
    if (track.source === "audiobook") return "LibriVox · аудиокнига";
    if (track.source === "archive") return "Internet Archive · полный трек";
    if (track.source === "catalog-preview") return "Превью Apple Music";
    if (track.source === "audius") return "Audius · полный трек";
    if (track.source === "spotify") return "Spotify · по ссылке";
    if (track.source === "soundcloud") return "SoundCloud · полный трек";
    if (track.source === "youtube") return "YouTube Music · официальный плеер";
    if (track.source === "catalog") {
      if (track.provider === "archive") return "Internet Archive · сохранено";
      if (track.provider === "soundcloud") return "SoundCloud · сохранено офлайн";
      return track.provider === "audius" ? "Audius · сохранено" : "Apple Music · сохранено";
    }
    return "Локальный файл";
  }

  function trackSubtitle(track) {
    if (!track) return "";
    if (track.source === "demo") return `${track.artist} · демо`;
    if (track.source === "audiobook") {
      return `${track.artist}${track.album ? ` · ${track.album}` : " · аудиокнига"}`;
    }
    if (track.source === "archive") {
      return `${track.artist}${track.album ? ` · ${track.album}` : " · Internet Archive"}`;
    }
    if (track.source === "catalog" || track.source === "catalog-preview") {
      if (track.provider === "soundcloud") {
        return `${track.artist}${track.album ? ` · ${track.album}` : ""} · офлайн`;
      }
      return `${track.artist}${track.album ? ` · ${track.album}` : " · Apple Music"}`;
    }
    if (track.source === "audius") {
      return `${track.artist}${track.album ? ` · ${track.album}` : " · Audius"}`;
    }
    if (track.source === "spotify") {
      return `${track.artist} · Spotify`;
    }
    if (track.source === "soundcloud") {
      return `${track.artist} · SoundCloud`;
    }
    if (track.source === "youtube") {
      return `${track.artist} · YouTube Music`;
    }
    return `${track.artist}${track.album ? ` · ${track.album}` : ""}`;
  }

  function defaultCatalogQuery() {
    return CATALOG_DEFAULTS[state.catalogSource] || DEFAULT_CATALOG_QUERY;
  }

  function sortTracks(tracks, mode = state.sort) {
    const copy = [...tracks];
    if (mode === "title") {
      copy.sort((a, b) => String(a.title).localeCompare(String(b.title), "ru", { sensitivity: "base" }));
    } else if (mode === "old") {
      copy.sort((a, b) => (Number(a.addedAt) || 0) - (Number(b.addedAt) || 0));
    } else {
      copy.sort((a, b) => (Number(b.addedAt) || 0) - (Number(a.addedAt) || 0));
    }
    return copy;
  }

  function visibleDemos() {
    return DEMO_TRACKS.filter((track) => !state.hiddenDemos.has(track.id));
  }

  function visibleTracks() {
    return [...state.userTracks, ...state.externalTracks, ...visibleDemos()];
  }

  function getTrack(id) {
    if (!id) return null;
    return (
      state.userTracks.find((track) => track.id === id) ||
      state.externalTracks.find((track) => track.id === id) ||
      state.runtime.get(id) ||
      visibleDemos().find((track) => track.id === id) ||
      null
    );
  }

  function findSavedCatalog(trackId) {
    return state.userTracks.find((track) => String(track.storeId) === String(trackId)) || null;
  }

  function hydrateRecord(record) {
    if (!record || !record.audioBlob) return null;
    const audioUrl = URL.createObjectURL(record.audioBlob);
    const coverUrl = record.coverBlob
      ? URL.createObjectURL(record.coverBlob)
      : fallbackCover(record.title, record.artist);
    state.objectUrls.set(record.id, { audio: audioUrl, cover: coverUrl });
    return {
      ...record,
      audio: audioUrl,
      cover: coverUrl,
      size: Number(record.size) || record.audioBlob.size + (record.coverBlob?.size || 0),
      addedAt: Number(record.addedAt) || Date.now(),
    };
  }

  function releaseObjectUrls(id) {
    const urls = state.objectUrls.get(id);
    if (!urls) return;
    if (urls.audio?.startsWith("blob:")) {
      try { URL.revokeObjectURL(urls.audio); } catch { /* already revoked */ }
    }
    if (urls.cover?.startsWith("blob:")) {
      try { URL.revokeObjectURL(urls.cover); } catch { /* already revoked */ }
    }
    state.objectUrls.delete(id);
  }

  const coverWatch = new WeakMap();
  let coverObserver = null;

  function coverFallback(img) {
    return img?.dataset.coverFallback
      || fallbackCover(img?.dataset.coverTitle || img?.alt || "Lumen", img?.dataset.coverArtist || "");
  }

  function swapCover(img) {
    if (!img || img.dataset.coverFailed === "1") return;
    img.dataset.coverFailed = "1";
    img.src = coverFallback(img);
  }

  function scheduleCoverCheck(img) {
    if (coverWatch.has(img)) return;
    coverWatch.set(img, true);
    const started = Date.now();
    const tick = () => {
      if (!img.isConnected || img.dataset.coverFailed === "1") {
        coverWatch.delete(img);
        return;
      }
      if (img.complete && img.naturalWidth > 0) {
        coverWatch.delete(img);
        return;
      }
      if ((img.complete && img.naturalWidth === 0) || Date.now() - started > 3600) {
        swapCover(img);
        coverWatch.delete(img);
        return;
      }
      window.setTimeout(tick, 600);
    };
    window.setTimeout(tick, 500);
  }

  function ensureCoverObserver() {
    if (coverObserver || !("IntersectionObserver" in window)) return coverObserver;
    coverObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) scheduleCoverCheck(entry.target);
      });
    }, { rootMargin: "320px" });
    return coverObserver;
  }

  function watchCovers(root = document) {
    $$("img[data-cover]", root).forEach((img) => {
      if (img.dataset.coverBound === "1") return;
      img.dataset.coverBound = "1";
      img.addEventListener("error", () => swapCover(img));
      if (coverObserver) coverObserver.observe(img);
      else scheduleCoverCheck(img);
    });
  }

  function setupCoverWatch() {
    ensureCoverObserver();
    watchCovers();
    if (typeof MutationObserver !== "function") return;
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node.nodeType !== Node.ELEMENT_NODE) return;
          if (node.matches?.("img[data-cover]")) watchCovers(node.parentElement || document);
          else if (node.querySelectorAll) watchCovers(node);
        });
      });
    });
    observer.observe(app || document.body, { childList: true, subtree: true });
  }

  function coverMarkup(src, title = "", artist = "", extra = "") {
    return `<img src="${escapeHtml(src || PLACEHOLDER)}" alt="" loading="lazy" data-cover data-cover-title="${escapeHtml(title)}" data-cover-artist="${escapeHtml(artist)}" referrerpolicy="no-referrer" decoding="async"${extra}>`;
  }

  function setImage(img, src, alt = "", title = "", artist = "") {
    if (!img) return;
    img.dataset.coverFallback = fallbackCover(title || alt || "Lumen", artist || "");
    img.dataset.coverTitle = title || "";
    img.dataset.coverArtist = artist || "";
    img.dataset.coverBound = "1";
    delete img.dataset.coverFailed;
    img.onerror = () => swapCover(img);
    img.referrerPolicy = "no-referrer";
    img.decoding = "async";
    img.alt = alt;
    img.src = src || PLACEHOLDER;
    scheduleCoverCheck(img);
  }

  function showToast(message, options = {}) {
    const toast = $("#toast");
    const iconNode = $("#toast-icon");
    const text = $("#toast-text");
    if (!toast || !text) return;
    text.textContent = message;
    if (iconNode) {
      iconNode.textContent = options.icon || (options.error ? "error" : "check_circle");
      iconNode.classList.toggle("is-error", Boolean(options.error));
    }
    toast.classList.add("is-visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), options.duration || 3000);
  }

  function updateStatusClock() {
    const now = new Date();
    const node = $("#status-time");
    if (node) {
      try {
        node.textContent = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(now);
      } catch {
        node.textContent = now.toTimeString().slice(0, 5);
      }
    }
    const greeting = $("#greeting");
    if (greeting) {
      const hour = now.getHours();
      greeting.textContent =
        hour < 5 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
    }
  }

  /* ---------------------------------- Theme --------------------------------- */

  function syncLauncherIcon(value) {
    const raw = String(value || "spark");
    try {
      const android = window.LumenLauncher;
      if (android && typeof android.setLogo === "function") {
        if (!raw.startsWith("custom:")) android.setLogo(raw);
        return;
      }
      if (window.chrome?.webview?.postMessage) {
        if (!raw.startsWith("custom:")) window.chrome.webview.postMessage(`icon|${raw}`);
      }
    } catch {
      /* The web build has no native launcher bridge. */
    }
  }

  function applyBrandLogo() {
    const value = String(state.settings.logo || "spark");
    const isCustom = /^custom:data:image\/(png|jpeg|webp);base64,/i.test(value);
    const preset = LOGO_PRESETS.find((item) => item.id === value);
    const markup = isCustom
      ? `<img src="${value.slice(7)}" alt="">`
      : `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${value === "spark" ? "i-lumen" : `i-logo-${preset ? preset.id : "spark"}`}"/></svg>`;
    $$("[data-logo-mark]").forEach((mark) => {
      mark.innerHTML = markup;
      mark.classList.toggle("has-image", isCustom);
    });
    const favicon = $('link[rel="icon"]');
    if (favicon) favicon.setAttribute("href", isCustom ? value.slice(7) : "assets/icons/icon-192.png");
    syncLauncherIcon(value);
  }

  function themeOptions() {
    return [BUILTIN_THEME, ...(A.THEMES || [])];
  }

  function currentTheme() {
    return themeOptions().find((theme) => theme.id === state.settings.theme) || BUILTIN_THEME;
  }

  function clearPaletteOverrides() {
    const style = document.documentElement.style;
    for (let index = style.length - 1; index >= 0; index -= 1) {
      const property = style[index];
      if (property.startsWith("--md-")) style.removeProperty(property);
    }
  }

  function applyTheme() {
    const theme = currentTheme();
    document.documentElement.classList.toggle("theme-oxocarbon", theme.id === "oxocarbon");
    if (theme.id === BUILTIN_THEME.id) {
      clearPaletteOverrides();
      document.documentElement.dataset.theme = "dark";
      document.documentElement.dataset.scheme = "tonal";
      document.documentElement.classList.add("theme-black");
    } else {
      document.documentElement.classList.remove("theme-black");
      A.applyPalette(theme.seed, "dark", theme.scheme || "tonal");
    }
    document.documentElement.colorScheme = "dark";
    document.documentElement.classList.toggle("no-animations", !state.settings.animations);
    applyBrandLogo();
    try {
      const surface = getComputedStyle(document.documentElement).getPropertyValue("--md-surface").trim() || "#000000";
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", surface);
      window.chrome?.webview?.postMessage("theme|dark");
    } catch {}
  }

  function renderThemeUI() {
    const gallery = $("#theme-gallery");
    if (!gallery) return;
    const themes = themeOptions().filter((theme) => state.themeFamily === "all" || theme.family === state.themeFamily);
    $$("#theme-filters [data-theme-family]").forEach((chip) => {
      chip.classList.toggle("is-selected", chip.dataset.themeFamily === state.themeFamily);
    });
    gallery.innerHTML = themes.map((theme) => {
      const selected = theme.id === state.settings.theme;
      const swatches = theme.id === BUILTIN_THEME.id
        ? ["hsl(24 94% 79%)", "hsl(38 30% 81%)", "hsl(92 34% 80%)", "hsl(30 8% 8%)"]
        : A.themeSwatches(theme.seed, theme.scheme || "tonal", "dark");
      const style = `--swatch-1:${swatches[0]};--swatch-2:${swatches[1]};--swatch-3:${swatches[2]};--swatch-4:${swatches[3]}`;
      return `<button class="theme-card${selected ? " is-selected" : ""}" type="button" data-theme-id="${escapeHtml(theme.id)}" role="radio" aria-checked="${selected}" aria-label="${escapeHtml(theme.name)}" title="${escapeHtml(theme.hint || theme.name)}" style="${style}">
        <span class="theme-card__preview" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="theme-card__label">${escapeHtml(theme.name)}</span>
        <span class="theme-card__check" aria-hidden="true">${icon("check")}</span>
      </button>`;
    }).join("");
    const note = $("#theme-current");
    if (note) {
      const theme = currentTheme();
      note.textContent = `${theme.name} · ${theme.hint || "акцент Material 3"}`;
    }
  }

  function setTheme(id) {
    const theme = themeOptions().find((item) => item.id === id);
    if (!theme || state.settings.theme === theme.id) return;
    state.settings.theme = theme.id;
    persistSettings();
    applyTheme();
    renderThemeUI();
    showToast(`Тема: ${theme.name}`, { icon: "palette" });
  }


  /* -------------------------------- Navigation ------------------------------ */

  function screenIndex(screen) {
    return SCREEN_ORDER.indexOf(screen);
  }

  function animateScreens(previous, next) {
    const previousNode = $(`.screen[data-screen="${previous}"]`);
    const nextNode = $(`.screen[data-screen="${next}"]`);
    if (!previousNode || !nextNode || previous === next) return;
    const forward = screenIndex(next) >= screenIndex(previous);
    window.clearTimeout(screenAnimationTimer);
    $$(".screen[data-screen]").forEach((node) => node.classList.remove("is-entering", "is-leaving"));
    previousNode.style.setProperty("--leave-x", forward ? "-18px" : "18px");
    previousNode.classList.add("is-leaving");
    nextNode.style.setProperty("--enter-x", forward ? "22px" : "-22px");
    nextNode.classList.add("is-entering");
    screenAnimationTimer = window.setTimeout(() => {
      $$(".screen[data-screen]").forEach((node) => node.classList.remove("is-entering", "is-leaving"));
    }, SCREEN_ANIMATION_MS);
  }

  function positionTabGlow(immediate = false) {
    const nav = $(".tabbar");
    const active = $(".tab.is-active .tab__indicator");
    const glow = $("#tab-glow");
    if (!nav || !active || !glow) return;
    const navRect = nav.getBoundingClientRect();
    const rect = active.getBoundingClientRect();
    if (!navRect.width || !rect.width) return;
    if (immediate) glow.classList.remove("is-ready");
    glow.style.setProperty("--glow-x", `${rect.left - navRect.left}px`);
    glow.style.setProperty("--glow-y", `${rect.top - navRect.top}px`);
    glow.style.setProperty("--glow-w", `${rect.width}px`);
    glow.style.setProperty("--glow-h", `${rect.height}px`);
    if (immediate) {
      window.requestAnimationFrame(() => glow.classList.add("is-ready"));
    } else {
      glow.classList.add("is-ready");
    }
  }

  function syncScrollerState(scroller) {
    const head = $(".app-head", scroller);
    if (head) head.classList.toggle("is-scrolled", scroller.scrollTop > 8);
  }

  function updateDesktopNav() {
    const back = $("#desktop-back");
    const forward = $("#desktop-forward");
    if (back) back.disabled = screenHistory.length === 0;
    if (forward) forward.disabled = screenForward.length === 0;
  }

  function navigateBack() {
    if (state.screen === "catalog" && state.catalogStatus !== "idle") {
      resetCatalogSearch();
      return true;
    }
    const previous = screenHistory.pop();
    if (previous && previous !== state.screen) {
      screenForward.push(state.screen);
      goTo(previous, { fromHistory: true });
      updateDesktopNav();
      return true;
    }
    if (state.screen !== "home") {
      goTo("home");
      return true;
    }
    return false;
  }

  function goTo(screen, options = {}) {
    if (!SCREEN_ORDER.includes(screen)) return;
    const previous = state.screen;
    if (previous && previous !== screen && !options.fromHistory) {
      screenHistory.push(previous);
      if (screenHistory.length > 40) screenHistory.shift();
      screenForward.length = 0;
    }
    state.screen = screen;
    if (previous !== screen) animateScreens(previous, screen);
    $$(".screen[data-screen]").forEach((node) => {
      node.classList.toggle("is-active", node.dataset.screen === screen);
    });
    $$(".tab[data-goto]").forEach((tab) => {
      const active = tab.dataset.goto === screen;
      tab.classList.toggle("is-active", active);
      if (active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    const screenNode = $(`.screen[data-screen="${screen}"]`);
    const scroller = $(".screen-scroll", screenNode);
    if (!options.keepScroll && scroller) scroller.scrollTop = 0;
    if (scroller) syncScrollerState(scroller);
    updateDesktopNav();
    window.requestAnimationFrame(() => positionTabGlow());
    if (screen === "catalog") ensureCatalog();
    if (screen === "catalog" && previous !== screen) {
      const activeId = document.activeElement?.id;
      if (activeId !== "desktop-search" && window.matchMedia("(max-width: 900px)").matches) {
        window.setTimeout(() => $("#catalog-search")?.focus(), 240);
      }
    }
    if (screen === "books") ensureBooks();
    if (screen === "auth") renderAuth();
    if (screen === "profile") renderProfileScreen();
    if (screen === "library" && options.focusSearch) {
      window.setTimeout(() => $("#library-search")?.focus(), 120);
    }
    if (screen === "catalog" && options.focusSearch) {
      window.setTimeout(() => $("#catalog-search")?.focus(), 120);
    }
  }

  function openLayer(name) {
    const layer = $(`#${name}-layer`);
    if (!layer) return;
    $$(".sheet-layer.is-open").forEach((other) => {
      if (other !== layer) {
        other.classList.remove("is-open");
        other.setAttribute("aria-hidden", "true");
        if (other.id === "webplayer-layer") stopWebPlayer();
      }
    });
    layer.classList.add("is-open");
    layer.setAttribute("aria-hidden", "false");
  }

  function closeLayer(name) {
    const layer = $(`#${name}-layer`);
    if (!layer) return;
    layer.classList.remove("is-open");
    layer.setAttribute("aria-hidden", "true");
    if (name === "webplayer") stopWebPlayer();
    if (name === "karaoke") closeKaraoke();
  }

  function closeAllLayers() {
    $$(".sheet-layer.is-open").forEach((layer) => {
      layer.classList.remove("is-open");
      layer.setAttribute("aria-hidden", "true");
      if (layer.id === "webplayer-layer") stopWebPlayer();
    });
  }

  function openConfirm({ title, text, okLabel = "Удалить", onConfirm }) {
    $("#confirm-title").textContent = title;
    $("#confirm-text").textContent = text;
    $("#confirm-ok").textContent = okLabel;
    state.pendingConfirm = typeof onConfirm === "function" ? onConfirm : null;
    const layer = $("#confirm-layer");
    layer.classList.add("is-open");
    layer.setAttribute("aria-hidden", "false");
  }

  function closeConfirm() {
    const layer = $("#confirm-layer");
    layer.classList.remove("is-open");
    layer.setAttribute("aria-hidden", "true");
    state.pendingConfirm = null;
  }

  function openPlayer() {
    if (!state.currentTrack) {
      const fallback =
        visibleTracks()[0]?.id ||
        DEMO_TRACKS[0]?.id;
      if (!fallback) {
        showToast("Плеер пуст. Добавь музыку или открой каталог.", { icon: "music_note" });
        return;
      }
      playTrack(fallback, {
        queue: visibleTracks().map((track) => track.id),
        autoplay: false,
        openPlayer: true,
      });
      return;
    }
    const sheet = $("#player-sheet");
    state.playerOpen = true;
    sheet.classList.add("is-open");
    sheet.setAttribute("aria-hidden", "false");
    updatePlayerUI();
  }

  function closePlayer() {
    const sheet = $("#player-sheet");
    state.playerOpen = false;
    sheet.classList.remove("is-open");
    sheet.setAttribute("aria-hidden", "true");
  }

  function escapeClosesTop() {
    if ($("#confirm-layer").classList.contains("is-open")) {
      closeConfirm();
      return;
    }
    const openLayerNode = $(".sheet-layer.is-open");
    if (openLayerNode) {
      openLayerNode.classList.remove("is-open");
      openLayerNode.setAttribute("aria-hidden", "true");
      return;
    }
    if (state.playerOpen) closePlayer();
  }

  /* --------------------------------- Audio ---------------------------------- */

  function currentDuration() {
    if (Number.isFinite(audio.duration) && audio.duration > 0) return audio.duration;
    return Number(state.currentTrack?.duration) || 0;
  }

  function updateVolumeUI() {
    const volume = clamp(Number(state.settings.volume), 0, 1);
    const muted = Boolean(state.settings.muted) || volume === 0;
    audio.volume = volume;
    audio.muted = Boolean(state.settings.muted);
    const range = $("#volume");
    if (range) {
      const value = Math.round(volume * 100);
      if (Number(range.value) !== value) range.value = String(value);
      range.style.setProperty("--volume", `${value}%`);
    }
    const valueNode = $("#volume-value");
    if (valueNode) valueNode.textContent = muted ? "Выкл" : `${Math.round(volume * 100)}%`;
    const iconNode = $("#volume-icon");
    if (iconNode) {
      iconNode.textContent = muted ? "volume_off" : volume < 0.45 ? "volume_down" : "volume_up";
    }
    const toggle = $("#volume-toggle");
    if (toggle) {
      toggle.setAttribute("aria-label", muted ? "Включить звук" : "Выключить звук");
      toggle.classList.toggle("is-muted", muted);
    }
  }

  function setVolume(value, { persist = true } = {}) {
    const next = clamp(Number(value), 0, 1);
    state.settings.volume = next;
    if (next > 0 && state.settings.muted) state.settings.muted = false;
    if (next === 0) state.settings.muted = true;
    if (persist) persistSettings();
    updateVolumeUI();
  }

  function toggleMute() {
    if (state.settings.muted || state.settings.volume === 0) {
      state.settings.muted = false;
      if (state.settings.volume === 0) state.settings.volume = 0.6;
    } else {
      state.settings.muted = true;
    }
    persistSettings();
    updateVolumeUI();
  }

  function updateSeekUI(position, duration) {
    if (state.isSeeking) return;
    const seek = $("#seek");
    const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const safePosition = Number.isFinite(position) && position > 0 ? Math.min(position, safeDuration || position) : 0;
    const percent = safeDuration ? clamp((safePosition / safeDuration) * 100, 0, 100) : 0;
    if (seek) {
      seek.value = String(Math.round(percent * 10));
      seek.style.setProperty("--seek", `${percent.toFixed(2)}%`);
    }
    const current = $("#current-time");
    const total = $("#total-time");
    if (current) current.textContent = formatTime(safePosition);
    if (total) total.textContent = formatTime(safeDuration);
    const mini = $("#mini-progress");
    if (mini) mini.style.width = `${percent.toFixed(2)}%`;
  }

  function updatePlayingUI(playing) {
    app.classList.toggle("is-playing", Boolean(playing));
    app.classList.remove("is-loading");
    const art = $("#player-art");
    if (art) art.classList.toggle("is-spinning", Boolean(playing));
    const label = playing ? "Пауза" : "Играть";
    const main = $("#main-play");
    const mini = $("#mini-play");
    if (main) main.setAttribute("aria-label", label);
    if (mini) mini.setAttribute("aria-label", label);
    const mainIcon = $("#main-play-icon");
    if (mainIcon) mainIcon.textContent = playing ? "pause" : "play_arrow";
    const miniIcon = $("#mini-play-icon");
    if (miniIcon) miniIcon.textContent = playing ? "pause" : "play_arrow";
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    try {
      const title = state.currentTrack?.title || "";
      window.chrome?.webview?.postMessage(`state|${playing ? "1" : "0"}|${title}`);
      window.LumenNative?.setPlaying?.(Boolean(playing), title, state.currentTrack?.artist || "");
    } catch {}
  }

  function setAudioSource(track) {
    const key = `${track.id}|${track.audio || ""}|${track.hlsUrl || ""}`;
    if (audio.dataset.key === key) return Promise.resolve();
    audio.dataset.key = key;
    state.isSeeking = false;
    if (hlsInstance) {
      hlsInstance.destroy();
      hlsInstance = null;
    }
    if (track.hlsUrl && window.Hls?.isSupported()) {
      audio.removeAttribute("src");
      audio.load();
      const BaseLoader = window.Hls.DefaultConfig?.loader;
      const HlsLoader = BaseLoader
        ? class extends BaseLoader {
          load(context, config, callbacks) {
            if (context?.url && /^https?:/i.test(context.url)) {
              context.url = mediaProxyUrl(context.url);
            }
            super.load(context, config, callbacks);
          }
        }
        : undefined;
      return new Promise((resolve, reject) => {
        const hls = new window.Hls({
          // A WebView can silently drop blob workers; playing on the main
          // thread is a little heavier but reliable on Android and Windows.
          enableWorker: false,
          lowLatencyMode: false,
          backBufferLength: 60,
          ...(HlsLoader ? { loader: HlsLoader } : {}),
        });
        hlsInstance = hls;
        let settled = false;
        let manifestReady = false;
        let mediaReady = false;
        const ready = () => {
          if (settled || !manifestReady || !mediaReady) return;
          settled = true;
          resolve();
        };
        hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
          manifestReady = true;
          ready();
        });
        hls.on(window.Hls.Events.MEDIA_ATTACHED, () => {
          mediaReady = true;
          try { hls.startLoad(); } catch { /* already started */ }
          ready();
        });
        hls.on(window.Hls.Events.ERROR, (_event, data) => {
          if (!data?.fatal) return;
          hls.destroy();
          if (hlsInstance === hls) hlsInstance = null;
          if (!settled) reject(new Error(`hls-${data.type || "error"}`));
        });
        hls.loadSource(track.hlsUrl);
        hls.attachMedia(audio);
      });
    }
    audio.src = track.audio;
    audio.load();
    updateSeekUI(0, track.duration || 0);
    return Promise.resolve();
  }

  function playCurrent() {
    if (!state.currentTrack) return;
    const duration = Number(audio.duration);
    if (audio.ended || (Number.isFinite(duration) && duration > 0 && audio.currentTime >= duration - 0.1)) {
      try { audio.currentTime = 0; } catch { /* not seekable yet */ }
    }
    app.classList.add("is-loading");
    if (state.eq.enabled) {
      ensureEqGraph().then(applyEqGains).catch(() => {});
    }
    const promise = audio.play();
    armPlaybackWatch(state.currentTrack);
    if (promise?.catch) {
      promise.catch((error) => {
        app.classList.remove("is-loading");
        if (error?.name !== "AbortError") {
          showToast(
            state.currentTrack?.source === "catalog-preview"
              ? "Превью не загрузилось. Проверь интернет."
              : "Не удалось включить трек. Попробуй ещё раз.",
            { error: true },
          );
        }
      });
    }
  }

  function pauseCurrent() {
    audio.pause();
  }

  function togglePlayback() {
    if (!state.currentId) {
      const first = visibleTracks()[0];
      if (first) {
        playTrack(first.id, { queue: visibleTracks().map((track) => track.id), autoplay: true, openPlayer: true });
      } else {
        openAddSheet(true);
      }
      return;
    }
    if (audio.paused) playCurrent();
    else pauseCurrent();
  }

  async function playTrack(id, options = {}) {
    const track = getTrack(id);
    if (!track) return;
    if (track.external) {
      const streamable = track.source === "soundcloud" && track.scId;
      if (streamable && !track.hlsUrl && !track.audio) {
        if (state.soundcloudResolving === id) return;
        state.soundcloudResolving = id;
        const streamToken = (state.streamToken || 0) + 1;
        state.streamToken = streamToken;
        app.classList.add("is-loading");
        showToast("Готовлю полный трек SoundCloud…", { icon: "download", duration: 2600 });
        try {
          await resolveSoundCloudStream(track);
        } catch (error) {
          app.classList.remove("is-loading");
          state.soundcloudResolving = "";
          const fallbackPlayed = await playSoundCloudFallback(track);
          if (!fallbackPlayed) {
            showToast("SoundCloud не отдал поток. Включи VPN или выбери другой трек.", { error: true, duration: 4200 });
          }
          return;
        }
        state.soundcloudResolving = "";
        if (state.streamToken !== streamToken) return;
        return playTrack(id, options);
      }
      if (!track.hlsUrl && !track.audio &&
          (track.source === "youtube" || track.source === "spotify")) {
        if (!navigator.onLine) {
          showToast("Для полного трека нужен интернет.", { icon: "wifi_off", error: true });
          return;
        }
        if (state.fullTrackResolving === id) return;
        state.fullTrackResolving = id;
        const fallbackToken = (state.streamToken || 0) + 1;
        state.streamToken = fallbackToken;
        app.classList.add("is-loading");
        showToast("Ищу полную версию в SoundCloud и Audius…", { icon: "search", duration: 3600 });
        const attachResult = await settleCatalog(attachFullTrackAudio(track), 10000);
        const attached = attachResult.status === "fulfilled" && Boolean(attachResult.value);
        if (state.fullTrackResolving === id) state.fullTrackResolving = "";
        if (state.streamToken !== fallbackToken) return;
        app.classList.remove("is-loading");
        if (!attached) {
          showToast("Полная версия не нашлась — открыл официальный плеер.", { icon: "error", duration: 4200 });
          openWebPlayer(track);
          addRecent(track);
          updateGlobalCounts();
          if (state.screen === "home") renderHome();
          return;
        }
        showToast(`Полный трек · ${track.fullTrackSource === "audius" ? "Audius" : "SoundCloud"}`, { icon: "graphic_eq", duration: 2600 });
        if (state.screen === "catalog") renderCatalog();
      }
      if (!track.hlsUrl && !track.audio) {
        openWebPlayer(track);
        addRecent(track);
        updateGlobalCounts();
        if (state.screen === "home") renderHome();
        return;
      }
    }
    if (options.queue && options.queue.length) {
      const queue = [...new Set(options.queue)].filter((trackId) => getTrack(trackId));
      if (!queue.includes(id)) queue.unshift(id);
      state.queue = queue;
    } else if (!state.queue.includes(id)) {
      state.queue = [id];
    }
    state.queueIndex = Math.max(0, state.queue.indexOf(id));
    state.currentId = id;
    state.currentTrack = track;
    const ready = setAudioSource(track);
    addRecent(track);
    updatePlayerUI();
    updateActiveRows();
    if (state.karaoke.open) {
      const lyricToken = ++state.karaoke.token;
      state.karaoke.lines = [];
      state.karaoke.active = -1;
      state.karaoke.loading = true;
      renderKaraoke();
      fetchLyrics(track).then((result) => {
        if (lyricToken !== state.karaoke.token || !state.karaoke.open) return;
        state.karaoke.loading = false;
        state.karaoke.lines = result?.lines || [];
        renderKaraoke();
      }).catch(() => {});
    }
    if (state.jam.role === "host") jamBroadcast(true);
    if (options.openPlayer) openPlayer();
    if (options.autoplay !== false) {
      if (track.hlsUrl) {
        ready.then(() => playCurrent()).catch(() => {
          app.classList.remove("is-loading");
          showToast("Не удалось включить поток. Попробуй другой трек.", { error: true });
        });
      } else {
        playCurrent();
      }
    }
  }

  function armPlaybackWatch(track) {
    window.clearTimeout(state.playbackWatch?.timer);
    if (!track) return;
    const token = ++state.playbackToken;
    state.playbackWatch = {
      token,
      timer: window.setTimeout(async () => {
        if (token !== state.playbackToken || state.currentId !== track.id) return;
        if ((audio.currentTime || 0) > 0.6 || audio.paused) return;
        // HLS streams from SoundCloud are blocked on some networks. Do not
        // leave the user staring at a frozen player: find the same record in
        // a source that works and keep the music going.
        if (track.source === "soundcloud" || track.fullTrackSource === "soundcloud") {
          const fallbackPlayed = await playSoundCloudFallback(track);
          if (fallbackPlayed && state.currentId === track.id) return;
        }
        if (track.source === "soundcloud" && track.scId) {
          showToast("Поток SoundCloud недоступен. Включи VPN или выбери другой трек.", { icon: "wifi_off", duration: 4200 });
          pauseCurrent();
        }
      }, 6500),
    };
  }

  async function findArchiveMatch(track) {
    if (!track || track.fallbackTried) return null;
    const query = `${track.artist || ""} ${cleanMatchTitle(track.title || "")}`.replace(/\s+/g, " ").trim();
    if (!query) return null;
    try {
      const items = await searchArchiveMusic(query, undefined, { fast: true });
      const scored = items
        .map((item) => ({ item, score: scoreFullTrackCandidate(track, item) }))
        .filter((entry) => entry.score >= 0.55)
        .sort((a, b) => b.score - a.score);
      if (!scored.length) return null;
      const best = scored[0].item;
      state.runtime.set(best.id, best);
      return best;
    } catch {
      return null;
    }
  }


  async function findPreviewMatch(track) {
    const title = cleanMatchTitle(track.title || "");
    const queries = [
      `${track.artist || ""} ${title}`.replace(/\s+/g, " ").trim(),
      title,
    ].filter(Boolean);
    for (const query of queries) {
      try {
        const items = await fetchAppleCatalog(query);
        const scored = items
          .map((item) => ({ item, score: scoreFullTrackCandidate(track, item) }))
          .filter((entry) => entry.score >= 0.55 && entry.item.audio)
          .sort((a, b) => b.score - a.score);
        if (scored.length) return scored[0].item;
        // The artist tag on SoundCloud is often a re-uploader, while the song
        // itself matches an Apple preview. Fall back to a title match.
        const byTitle = items
          .filter((item) => item.audio)
          .map((item) => ({ item, score: matchTextScore(title, item.title) }))
          .filter((entry) => entry.score >= 0.5)
          .sort((a, b) => b.score - a.score);
        if (byTitle.length) return byTitle[0].item;
      } catch {
        /* try the next query */
      }
    }
    return null;
  }

  async function playSoundCloudFallback(track) {
    if (!track || track.fallbackTried) return false;
    track.fallbackTried = true;
    const preview = await findPreviewMatch(track);
    if (preview?.audio) {
      showToast("SoundCloud недоступен в этой сети — включаю превью 30 секунд.", { icon: "swap_horiz", duration: 3600 });
      playTrack(preview.id, { queue: [preview.id], autoplay: true, openPlayer: true });
      return true;
    }
    const archive = await findArchiveMatch({ ...track, fallbackTried: false });
    if (archive?.audio) {
      showToast("SoundCloud недоступен в этой сети — включаю версию из Архива.", { icon: "swap_horiz", duration: 3600 });
      playTrack(archive.id, { queue: [archive.id], autoplay: true, openPlayer: true });
      return true;
    }
    return false;
  }


  function nextTrack(auto = false) {
    if (!state.queue.length) return;
    if (state.repeat === 2 && auto) {
      audio.currentTime = 0;
      playCurrent();
      return;
    }
    if (state.queue.length === 1) {
      if (state.repeat > 0) {
        audio.currentTime = 0;
        playCurrent();
      }
      return;
    }
    let index;
    if (state.shuffle) {
      do {
        index = Math.floor(Math.random() * state.queue.length);
      } while (index === state.queueIndex && state.queue.length > 1);
    } else if (state.queueIndex < state.queue.length - 1) {
      index = state.queueIndex + 1;
    } else if (state.repeat === 1 || !auto) {
      index = 0;
    } else {
      updatePlayingUI(false);
      return;
    }
    const trackId = state.queue[index];
    if (!getTrack(trackId)) {
      state.queue.splice(index, 1);
      if (!state.queue.length) return;
      state.queueIndex = Math.min(index, state.queue.length - 1);
      nextTrack(auto);
      return;
    }
    playTrack(trackId, { queue: state.queue, autoplay: true });
  }

  function previousTrack() {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      updateSeekUI(0, currentDuration());
      return;
    }
    if (!state.queue.length) return;
    let index = state.queueIndex - 1;
    if (index < 0) index = state.queue.length - 1;
    const trackId = state.queue[index];
    if (getTrack(trackId)) playTrack(trackId, { queue: state.queue, autoplay: true });
  }

  function toggleShuffle() {
    state.shuffle = !state.shuffle;
    $("#shuffle")?.classList.toggle("is-active", state.shuffle);
    $("#shuffle")?.setAttribute("aria-label", state.shuffle ? "Перемешивание включено" : "Перемешивание выключено");
    showToast(state.shuffle ? "Перемешивание включено" : "Перемешивание выключено", { icon: "shuffle" });
  }

  function cycleRepeat() {
    state.repeat = (state.repeat + 1) % 3;
    const iconNode = $("#repeat-icon");
    if (iconNode) iconNode.textContent = state.repeat === 2 ? "repeat_one" : "repeat";
    $("#repeat")?.classList.toggle("is-active", state.repeat > 0);
    const label = state.repeat === 0 ? "Повтор выключен" : state.repeat === 1 ? "Повтор очереди" : "Повтор трека";
    $("#repeat")?.setAttribute("aria-label", label);
    showToast(label, { icon: state.repeat === 2 ? "repeat_one" : "repeat" });
  }

  function addRecent(track) {
    if (!track || track.source === "catalog-preview" || track.source === "audius") return;
    state.recent = [track.id, ...state.recent.filter((id) => id !== track.id)].slice(0, 16);
    persistRecent();
  }

  function updateMediaSession(track) {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    try {
      const artwork = track.cover
        ? [{ src: track.cover, sizes: "512x512", type: track.cover.startsWith("data:image/svg") ? "image/svg+xml" : undefined }]
        : undefined;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || "Lumen",
        artwork,
      });
    } catch {
      /* Blob/SVG artwork is not accepted by every browser. */
    }
  }

  function renderSpotifyNow() {
    const panel = $("#spotify-now");
    if (!panel) return;
    const track = state.currentTrack;
    const empty = $("#now-empty");
    const body = $("#now-body");
    if (!track) {
      if (empty) empty.hidden = false;
      if (body) body.hidden = true;
      return;
    }
    if (empty) empty.hidden = true;
    if (body) body.hidden = false;
    setImage($("#now-cover"), track.cover, "", track.title, track.artist);
    const titleNode = $("#now-title");
    if (titleNode) titleNode.textContent = track.title;
    const artistNode = $("#now-artist");
    if (artistNode) artistNode.textContent = track.artist;
    const contextNode = $("#now-context");
    if (contextNode) contextNode.textContent = sourceLabel(track);

    const lyricsNode = $("#now-lyrics");
    if (lyricsNode) {
      const key = `${track.title}|${track.artist}|${track.duration}`.toLocaleLowerCase("ru");
      const cached = state.karaoke.cache.get(key);
      const lines = cached?.lines || [];
      if (lines.length) {
        const active = state.karaoke.open ? state.karaoke.active : Math.max(0, Math.floor(lines.length / 3));
        const windowLines = lines.slice(Math.max(0, active - 2), active + 4);
        lyricsNode.innerHTML = windowLines.map((line, index) => `<p class="${index === Math.min(2, active) ? "is-active" : ""}">${escapeHtml(line.text)}</p>`).join("");
      } else {
        lyricsNode.innerHTML = `<p>Текст появится здесь, когда откроешь караоке.</p>`;
        if (!state.nowLyricsPending.has(key) && !state.nowLyricsTried.has(key) && window.matchMedia("(min-width:1200px)").matches) {
          state.nowLyricsPending.add(key);
          state.nowLyricsTried.add(key);
          fetchLyrics(track)
            .then(() => {
              state.nowLyricsPending.delete(key);
              if (state.currentTrack?.id === track.id) renderSpotifyNow();
            })
            .catch(() => state.nowLyricsPending.delete(key));
        }
      }
    }

    const queueNode = $("#now-queue");
    if (queueNode) {
      const next = state.queue
        .slice(state.queueIndex + 1)
        .map((id) => getTrack(id))
        .filter(Boolean)
        .slice(0, 4);
      queueNode.innerHTML = next.length
        ? next.map((item) => `<button class="spotify-now__queue-item" type="button" data-queue-id="${escapeHtml(item.id)}">
            <img src="${escapeHtml(item.cover || PLACEHOLDER)}" alt="" loading="lazy">
            <span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.artist)}</small></span>
          </button>`).join("")
        : `<p class="spotify-now__queue-empty">Очередь пуста</p>`;
    }

    const miniFavorite = $("#mini-favorite");
    if (miniFavorite) {
      const liked = state.favorites.has(track.id);
      miniFavorite.classList.toggle("is-liked", liked);
      miniFavorite.setAttribute("aria-pressed", String(liked));
      miniFavorite.setAttribute("aria-label", liked ? "Убрать из избранного" : "В избранное");
    }
    const miniCover = $("#mini-cover");
    if (miniCover) miniCover.dataset.trackId = track.id;
  }

  function updatePlayerUI() {
    updateVolumeUI();
    const track = state.currentTrack;
    const mini = $("#miniplayer");
    if (!track) {
      mini?.classList.remove("is-visible");
      mini?.setAttribute("aria-hidden", "true");
      app.classList.remove("has-track", "is-playing");
      renderSpotifyNow();
      return;
    }
    app.classList.add("has-track");
    mini?.classList.add("is-visible");
    mini?.setAttribute("aria-hidden", "false");
    setImage($("#mini-cover"), track.cover, "", track.title, track.artist);
    setImage($("#player-cover"), track.cover, `Обложка: ${track.title}`, track.title, track.artist);
    setImage($("#player-backdrop"), track.cover, "", track.title, track.artist);
    const miniTitle = $("#mini-title");
    const miniArtist = $("#mini-artist");
    if (miniTitle) miniTitle.textContent = track.title;
    if (miniArtist) miniArtist.textContent = `${track.artist} · ${sourceLabel(track)}`;
    const title = $("#player-title");
    const artist = $("#player-artist");
    if (title) title.textContent = track.title;
    if (artist) artist.textContent = track.artist;
    const album = $("#player-album");
    if (album) album.textContent = track.fullTrackTitle || track.album || track.artist;
    const context = $("#player-context");
    if (context) {
      context.textContent =
        track.fullTrackSource === "soundcloud"
          ? "SOUNDCLOUD · ПОЛНЫЙ ТРЕК"
          : track.fullTrackSource === "audius"
            ? "AUDIUS · ПОЛНЫЙ ТРЕК"
            : track.fullTrackSource === "archive"
              ? "INTERNET ARCHIVE · ПОЛНЫЙ ТРЕК"
              : track.fullTrackSource === "preview"
                ? "APPLE MUSIC · ПРЕВЬЮ 30 СЕК"
                : track.source === "audiobook"
              ? "LIBRIVOX · АУДИОКНИГА"
              : track.source === "soundcloud"
                ? "SOUNDCLOUD · ПОЛНЫЙ ТРЕК"
                : track.source === "archive"
                  ? "INTERNET ARCHIVE · ПОЛНЫЙ ТРЕК"
                : track.source === "catalog-preview"
                ? "ПРЕВЬЮ APPLE MUSIC · 30 СЕК"
                : track.source === "audius"
                  ? "AUDIUS · ПОЛНЫЙ ТРЕК"
                  : track.source === "catalog"
                    ? "СОХРАНЕНО ИЗ КАТАЛОГА"
                    : track.source === "demo"
                      ? "ДЕМО · ВСТРОЕННЫЙ ТРЕК"
                      : "ЛОКАЛЬНЫЙ ФАЙЛ";
    }
    const format = $("#player-format");
    if (format) {
      format.textContent = track.source === "catalog-preview"
        ? "AAC · 30 СЕК"
        : track.source === "audiobook"
          ? "MP3 · КНИГА"
          : (track.format || "AUDIO");
    }
    const queueCount = $("#player-queue-count");
    if (queueCount) queueCount.textContent = String(state.queue.length);
    const liked = state.favorites.has(track.id);
    const favorite = $("#player-favorite");
    if (favorite) {
      favorite.classList.toggle("is-liked", liked);
      favorite.setAttribute("aria-pressed", String(liked));
      favorite.setAttribute("aria-label", liked ? "Убрать из избранного" : "Добавить в избранное");
    }
    updateSeekUI(audio.currentTime || 0, currentDuration());
    updatePlayingUI(!audio.paused);
    document.title = `${track.title} — Lumen`;
    updateMediaSession(track);
    if (!audio.paused) {
      try { window.LumenNative?.setPlaying?.(true, track.title, track.artist); } catch {}
    }
    renderSpotifyNow();
    if (state.playerOpen) renderQueue();
  }

  function updateActiveRows() {
    $$(".track-row[data-track-id]").forEach((row) => {
      row.classList.toggle("is-current", row.dataset.trackId === state.currentId);
    });
  }

  function setupAudioEvents() {
    audio.addEventListener("timeupdate", () => {
      updateSeekUI(audio.currentTime || 0, currentDuration());
      highlightKaraokeLine();
      if ((audio.currentTime || 0) > 0.6 && state.playbackWatch) {
        window.clearTimeout(state.playbackWatch.timer);
        state.playbackWatch = null;
      }
    });
    audio.addEventListener("loadedmetadata", () => {
      if (state.currentTrack) {
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : state.currentTrack.duration;
        state.currentTrack.duration = duration;
        updateSeekUI(audio.currentTime || 0, duration);
        updatePlayerUI();
      }
    });
    audio.addEventListener("play", () => {
      updatePlayingUI(true);
      if (state.eq.enabled && eqContext?.state === "suspended") {
        eqContext.resume().then(applyEqGains).catch(() => {});
      }
      jamBroadcast(true);
    });
    audio.addEventListener("pause", () => {
      updatePlayingUI(false);
      jamBroadcast(true);
    });
    audio.addEventListener("seeked", () => jamBroadcast(true));
    audio.addEventListener("ended", () => {
      if (state.repeat === 2) {
        audio.currentTime = 0;
        playCurrent();
        return;
      }
      nextTrack(true);
    });
    audio.addEventListener("error", () => {
      app.classList.remove("is-loading");
      if (state.currentTrack) {
        showToast(
          state.currentTrack.source === "audius"
            ? "Не удалось включить трек Audius. Проверь соединение."
            : state.currentTrack.source === "catalog-preview"
              ? "Не удалось загрузить превью. Проверь соединение."
              : "Этот аудиофайл не удалось воспроизвести.",
          { error: true },
        );
      }
    });

    if ("mediaSession" in navigator) {
      const handlers = {
        play: () => playCurrent(),
        pause: () => pauseCurrent(),
        nexttrack: () => nextTrack(false),
        previoustrack: () => previousTrack(),
        seekto: (details) => {
          if (Number.isFinite(details.seekTime)) audio.currentTime = details.seekTime;
        },
      };
      Object.entries(handlers).forEach(([action, handler]) => {
        try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* unsupported */ }
      });
    }
  }

  function setupVisualizer() {
    const canvas = $("#player-viz");
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const bars = 26;
    let width = 0;
    let height = 0;
    let dpr = 1;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!rect.width || !rect.height) return;
      if (Math.round(rect.width) === width && Math.round(rect.height) === height && nextDpr === dpr) return;
      width = Math.round(rect.width);
      height = Math.round(rect.height);
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function frame(now) {
      window.requestAnimationFrame(frame);
      if (!state.playerOpen || document.hidden) return;
      resize();
      if (!width || !height) return;
      const styles = getComputedStyle(document.documentElement);
      const primary = styles.getPropertyValue("--md-primary").trim() || "#ffb47a";
      const tertiary = styles.getPropertyValue("--md-tertiary").trim() || primary;
      const time = now / 1000;
      const active = !audio.paused && !audio.ended;
      context.clearRect(0, 0, width, height);
      const gap = Math.max(2, width / bars * 0.34);
      const barWidth = Math.max(2, (width - gap * (bars - 1)) / bars);
      const gradient = context.createLinearGradient(0, height, width, 0);
      gradient.addColorStop(0, primary);
      gradient.addColorStop(0.55, primary);
      gradient.addColorStop(1, tertiary);
      context.fillStyle = gradient;
      for (let index = 0; index < bars; index += 1) {
        const center = 1 - Math.abs(index - (bars - 1) / 2) / ((bars - 1) / 2) * 0.58;
        const wave = 0.5 + 0.5 * Math.sin(time * (active ? 3.4 : 1.1) + index * 0.73);
        const shimmer = 0.5 + 0.5 * Math.sin(time * 5.1 - index * 1.17);
        const level = active ? (0.14 + 0.86 * wave * (0.55 + shimmer * 0.45)) * center : 0.08 + wave * 0.06;
        const barHeight = Math.max(2, Math.min(height, level * height));
        const x = index * (barWidth + gap);
        const y = height - barHeight;
        context.globalAlpha = active ? 0.82 : 0.4;
        if (typeof context.roundRect === "function") {
          context.beginPath();
          context.roundRect(x, y, barWidth, barHeight, barWidth / 2);
          context.fill();
        } else {
          context.fillRect(x, y, barWidth, barHeight);
        }
      }
      context.globalAlpha = 1;
    }

    window.requestAnimationFrame(frame);
  }

  /* ------------------------------- Rendering -------------------------------- */

  function trackRowMarkup(track) {
    const current = track.id === state.currentId;
    const liked = state.favorites.has(track.id);
    const external = Boolean(track.external);
    const source = external
      ? track.format
      : track.source === "catalog-preview"
        ? "ПРЕВЬЮ"
        : track.source === "audius"
          ? "ПОЛНЫЙ"
          : (track.format || "AUDIO");
    const subtitle = trackSubtitle(track);
    const video = track.source === "youtube" || Boolean(track.videoId) || /\bвидео\b/i.test(subtitle);
    return `<div class="track-row${current ? " is-current" : ""}${external ? " is-external" : ""}" data-track-id="${escapeHtml(track.id)}">
      <button class="track-art" type="button" data-action="play" aria-label="${external ? "Открыть" : "Играть"} ${escapeHtml(track.title)}">
        ${coverMarkup(track.cover, track.title, track.artist)}
        <span class="track-eq" aria-hidden="true"><i></i><i></i><i></i></span>
      </button>
      <button class="track-copy" type="button" data-action="play" aria-label="${external ? "Открыть" : "Играть"} ${escapeHtml(track.title)} — ${escapeHtml(track.artist)}">
        <span class="track-title"><span>${escapeHtml(track.title)}</span><span class="track-format${external ? " track-format--source" : ""}">${escapeHtml(source)}</span></span>
        <span class="track-sub">
          <span class="track-sub__down" aria-hidden="true">${icon("download_done")}</span>
          ${video ? `<span class="track-sub__video" aria-hidden="true">${icon("smart_display")}</span>` : ""}
          <span class="track-sub__text">${escapeHtml(subtitle)}</span>
        </span>
      </button>
      <span class="track-duration">${track.duration ? formatTime(track.duration) : external ? "" : formatTime(0)}</span>
      <button class="track-action${liked ? " is-liked" : ""}" type="button" data-action="favorite" aria-label="${liked ? "Убрать из избранного" : "В избранное"}" aria-pressed="${liked}">
        ${icon("favorite")}
      </button>
      <button class="track-action track-menu-btn" type="button" data-action="menu" aria-label="Действия с треком">
        ${icon("more_vert")}
      </button>
    </div>`;
  }

  function updateGlobalCounts() {
    const tracks = visibleTracks();
    const favorites = tracks.filter((track) => state.favorites.has(track.id));
    const favoriteCount = favorites.length;
    const homeFavorites = $("#home-favorites-count");
    if (homeFavorites) homeFavorites.textContent = String(favoriteCount);
    const badge = $("#tab-favorites-badge");
    if (badge) {
      badge.hidden = favoriteCount === 0;
      badge.textContent = favoriteCount > 9 ? "9+" : String(favoriteCount);
    }
    const bytes = state.userTracks.reduce((sum, track) => sum + (Number(track.size) || 0), 0);
    const totalSize = formatBytes(bytes);
    const homeSize = $("#home-storage-size");
    if (homeSize) homeSize.textContent = totalSize;
    const subtitle = $("#home-subtitle");
    if (subtitle) {
      subtitle.textContent = tracks.length
        ? `${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])} · ${state.userTracks.length ? totalSize : "демо доступны офлайн"}`
        : "Личная фонотека на этом устройстве";
    }
  }

  function buildAlbumGroups(tracks) {
    const groups = new Map();
    tracks.forEach((track) => {
      const onlineSingle = track.source === "audius" || track.source === "catalog-preview" || (track.source === "catalog" && track.provider === "audius");
      const single = onlineSingle || !track.album;
      const title = single ? track.title : track.album;
      const key = single ? `single\u0000${track.id}` : `${title}\u0000${track.artist || ""}`;
      if (!groups.has(key)) {
        groups.set(key, { title, artist: track.artist || "", tracks: [], cover: track.cover, addedAt: 0, sources: new Set() });
      }
      const group = groups.get(key);
      group.tracks.push(track);
      group.sources.add(track.source);
      group.addedAt = Math.max(group.addedAt, Number(track.addedAt) || 0);
      if (!group.cover) group.cover = track.cover;
    });
    return [...groups.values()].sort((a, b) => b.addedAt - a.addedAt);
  }

  function groupTag(group) {
    if (group.sources.has("spotify")) return "SPOTIFY";
    if (group.sources.has("soundcloud")) return "SOUNDCLOUD";
    if (group.sources.has("local") && !group.sources.has("catalog") && !group.sources.has("demo")) return "СВОИ";
    if (group.sources.has("catalog") && !group.sources.has("local") && !group.sources.has("demo")) return "ОНЛАЙН";
    if (group.sources.has("demo") && group.sources.size === 1) return "ДЕМО";
    if (group.sources.size > 1) return "СБОРНИК";
    return "ФОНОТЕКА";
  }

  function renderHomeQuick(tracks, favoriteTracks, sorted) {
    const quick = $("#home-quick");
    if (!quick) return;
    const playlistCount = state.playlists.length;
    const tiles = [
      {
        id: "favorites",
        label: "Любимые треки",
        sub: `${favoriteTracks.length} ${plural(favoriteTracks.length, ["трек", "трека", "треков"])}`,
        cover: favoriteTracks[0]?.cover || "",
        icon: "favorite",
      },
      {
        id: "library",
        label: "Медиатека",
        sub: `${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}`,
        cover: sorted[0]?.cover || "",
        icon: "library_music",
      },
      {
        id: "catalog",
        label: "Единый поиск",
        sub: "SoundCloud · YouTube · Архив",
        cover: "",
        icon: "travel_explore",
      },
      {
        id: "playlists",
        label: "Плейлисты",
        sub: `${playlistCount} ${plural(playlistCount, ["подборка", "подборки", "подборок"])}`,
        cover: "",
        icon: "queue_music",
      },
      {
        id: "radio",
        label: "Lumen Radio",
        sub: "Волна настроения",
        cover: "",
        icon: "graphic_eq",
      },
      {
        id: "books",
        label: "Аудиокниги",
        sub: "LibriVox · полные версии",
        cover: "",
        icon: "library_books",
      },
    ];
    quick.innerHTML = tiles.map((tile) => `
      <button class="quick-tile quick-tile--${tile.id}" type="button" data-quick="${tile.id}" aria-label="${escapeHtml(tile.label)}">
        <span class="quick-tile__art">
          ${tile.cover
            ? coverMarkup(tile.cover, tile.label, "")
            : `<span class="material-symbols-rounded" aria-hidden="true">${tile.icon}</span>`}
          <span class="quick-tile__play">${icon("play_arrow")}</span>
        </span>
        <span class="quick-tile__copy"><strong>${escapeHtml(tile.label)}</strong><small>${escapeHtml(tile.sub)}</small></span>
      </button>`).join("");
  }

  function applyHomeFilter() {
    const filter = state.homeFilter || "all";
    $$("#home-chips .chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.homeFilter === filter);
      chip.classList.toggle("is-selected", chip.dataset.homeFilter === filter);
    });
    const allowed = filter === "music"
      ? ["history-section", "recent-section"]
      : filter === "playlists"
        ? ["home-playlists-section"]
        : ["history-section", "home-playlists-section", "recent-section"];
    $$("#home-content > .section").forEach((section) => {
      section.classList.toggle("is-filtered-out", !allowed.includes(section.id));
    });
    $(".radio-card")?.classList.toggle("is-filtered-out", filter === "playlists");
  }

  function renderHome() {
    const tracks = visibleTracks();
    const sorted = sortTracks(tracks, "new");
    const hasTracks = tracks.length > 0;
    const content = $("#home-content");
    const empty = $("#home-empty");
    if (content) content.hidden = !hasTracks;
    if (empty) empty.hidden = hasTracks;
    updateGlobalCounts();

    const favoriteTracks = tracks.filter((track) => state.favorites.has(track.id));
    const favoritesLabel = $("#home-favorites-count");
    if (favoritesLabel) favoritesLabel.textContent = String(favoriteTracks.length);
    renderHomeQuick(tracks, favoriteTracks, sorted);

    if (!hasTracks) return;

    const recentTracks = state.recent.map((id) => getTrack(id)).filter(Boolean).slice(0, 10);
    const groups = buildAlbumGroups(sorted);
    state.albumGroups = groups;
    const rail = $("#recent-rail");
    if (rail) {
      rail.innerHTML = groups.slice(0, 8).map((group, index) => `
        <button class="album-card" type="button" data-album-index="${index}">
          <span class="album-card__art">
            ${coverMarkup(group.cover, group.title, group.artist)}
            <span class="album-card__tag">${escapeHtml(groupTag(group))}</span>
            <span class="album-card__play">${icon("play_arrow")}</span>
          </span>
          <strong>${escapeHtml(group.title)}</strong>
          <span>${escapeHtml(group.artist)}</span>
        </button>`).join("");
    }

    const historySection = $("#history-section");
    const historyRail = $("#history-rail");
    if (historySection) historySection.hidden = recentTracks.length === 0;
    if (historyRail) {
      historyRail.innerHTML = recentTracks.map((track) => `
        <button class="album-card album-card--track" type="button" data-track-card="${escapeHtml(track.id)}">
          <span class="album-card__art">
            ${coverMarkup(track.cover, track.title, track.artist)}
            <span class="album-card__play">${icon("play_arrow")}</span>
          </span>
          <strong>${escapeHtml(track.title)}</strong>
          <span>${escapeHtml(track.artist)}</span>
        </button>`).join("");
    }
    updateActiveRows();
    applyHomeFilter();
  }

  function libraryRowMarkup({ cover = "", title, subtitle, attrs = "", icon = "", liked = false, round = false }) {
    return `<button class="library-row" type="button" ${attrs}>
      <span class="library-row__art${round ? " is-round" : ""}${liked ? " library-row__art--liked" : ""}">
        ${cover ? coverMarkup(cover, title, subtitle) : `<span class="material-symbols-rounded" aria-hidden="true">${icon || "library_music"}</span>`}
      </span>
      <span class="library-row__copy"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(subtitle)}</span></span>
      <span class="library-row__end"><span class="material-symbols-rounded" aria-hidden="true">chevron_right</span></span>
    </button>`;
  }

  function renderLibrary() {
    const all = visibleTracks();
    const query = state.query.trim().toLocaleLowerCase("ru");
    const matches = (value) => !query || String(value || "").toLocaleLowerCase("ru").includes(query);
    let list = all;
    let markup = "";
    let countText = "";
    let emptyTitle = "Ничего не нашлось";
    let emptyText = "Попробуй другой запрос или измени фильтр.";
    let emptyIcon = "search_off";
    let emptyAction = "reset";
    let emptyActionLabel = "Сбросить фильтры";

    if (state.filter === "playlists") {
      const rows = [];
      const likedRow = libraryRowMarkup({
        title: "Любимые треки",
        subtitle: `Плейлист · ${state.favorites.size} ${plural(state.favorites.size, ["трек", "трека", "треков"])}`,
        icon: "favorite",
        liked: true,
        attrs: 'data-library-liked="1"',
      });
      rows.push(likedRow);
      state.playlists
        .filter((playlist) => matches(playlist.name) || matches(playlist.description))
        .forEach((playlist) => {
          const tracks = playlistTracks(playlist);
          rows.push(libraryRowMarkup({
            cover: tracks[0]?.cover || "",
            title: playlist.name,
            subtitle: `Плейлист · ${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}`,
            attrs: `data-playlist-open="${escapeHtml(playlist.id)}"`,
          }));
        });
      if (matches("Скачанные") || query === "скач") {
        rows.push(libraryRowMarkup({
          title: "Скачанные",
          subtitle: `Офлайн · ${state.userTracks.length} ${plural(state.userTracks.length, ["трек", "трека", "треков"])}`,
          icon: "download_done",
          attrs: 'data-library-downloaded="1"',
        }));
      }
      markup = rows.join("");
      const total = state.playlists.length + 2;
      countText = `${total} ${plural(total, ["плейлист", "плейлиста", "плейлистов"])}`;
      if (!rows.length) {
        emptyTitle = "Плейлистов пока нет";
        emptyText = "Создай первую подборку — она появится здесь.";
        emptyIcon = "queue_music";
        emptyAction = "create";
        emptyActionLabel = "Создать плейлист";
      }
    } else if (state.filter === "albums") {
      const groups = buildAlbumGroups(all).filter((group) => matches(group.title) || matches(group.artist));
      state.libraryAlbums = groups;
      markup = groups.map((group, index) => libraryRowMarkup({
        cover: group.cover,
        title: group.title,
        subtitle: `${group.artist || "Неизвестный исполнитель"} · ${group.tracks.length} ${plural(group.tracks.length, ["трек", "трека", "треков"])}`,
        attrs: `data-library-album="${index}"`,
      })).join("");
      countText = `${groups.length} ${plural(groups.length, ["альбом", "альбома", "альбомов"])}`;
      if (!groups.length) {
        emptyTitle = "Альбомов пока нет";
        emptyText = "Добавь музыку или сохрани трек из поиска.";
        emptyIcon = "album";
      }
    } else if (state.filter === "artists") {
      const map = new Map();
      all.filter((track) => matches(track.artist)).forEach((track) => {
        const key = track.artist || "Неизвестный исполнитель";
        if (!map.has(key)) map.set(key, { name: key, cover: track.cover, tracks: [] });
        map.get(key).tracks.push(track);
      });
      const artists = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "ru"));
      state.libraryArtists = artists;
      markup = artists.map((artist) => libraryRowMarkup({
        cover: artist.cover,
        title: artist.name,
        subtitle: `Исполнитель · ${artist.tracks.length} ${plural(artist.tracks.length, ["трек", "трека", "треков"])}`,
        round: true,
        attrs: `data-artist="${escapeHtml(artist.name)}"`,
      })).join("");
      countText = `${artists.length} ${plural(artists.length, ["исполнитель", "исполнителя", "исполнителей"])}`;
      if (!artists.length) {
        emptyTitle = "Исполнителей пока нет";
        emptyText = "Добавь музыку или сохрани трек из поиска.";
        emptyIcon = "person";
      }
    } else {
      if (state.filter === "favorites") list = list.filter((track) => state.favorites.has(track.id));
      else if (state.filter === "downloaded") list = state.userTracks;
      else if (state.filter === "recent") list = state.recent.map((id) => getTrack(id)).filter(Boolean);
      if (query) {
        list = list.filter((track) => matches(`${track.title} ${track.artist} ${track.album || ""}`));
      }
      list = sortTracks(list, state.sort);
      state.libraryQueue = list.map((track) => track.id);
      markup = list.map(trackRowMarkup).join("");
      countText = `${list.length} ${plural(list.length, ["трек", "трека", "треков"])}`;
      if (!list.length) {
        const noTracks = all.length === 0;
        emptyTitle = noTracks ? "В медиатеке пока пусто" : "Ничего не нашлось";
        emptyText = noTracks
          ? "Добавь свои MP3, FLAC, M4A или WAV — файлы останутся на устройстве."
          : "Попробуй другой запрос или измени фильтр.";
        emptyIcon = noTracks ? "library_music" : "search_off";
        emptyAction = noTracks ? "add" : "reset";
        emptyActionLabel = noTracks ? "Добавить музыку" : "Сбросить фильтры";
      }
    }

    const input = $("#library-search");
    if (input && input.value !== state.query) input.value = state.query;
    $("#library-search-form")?.classList.toggle("has-value", Boolean(state.query));
    $$("#library-filters .chip").forEach((chip) => {
      chip.classList.toggle("is-selected", chip.dataset.filter === state.filter);
    });
    const count = $("#library-count");
    if (count) count.textContent = countText;
    const summary = $("#library-summary");
    if (summary) {
      const bytes = state.userTracks.reduce((sum, track) => sum + (Number(track.size) || 0), 0);
      const links = state.externalTracks.length;
      summary.textContent = all.length
        ? `${all.length} ${plural(all.length, ["трек", "трека", "треков"])} · ${formatBytes(bytes)} на устройстве${links ? ` · ${links} по ссылке` : ""}`
        : "Пока пусто";
    }
    const sortLabel = $("#library-sort-label");
    if (sortLabel) {
      sortLabel.textContent = state.sort === "title" ? "По алфавиту" : state.sort === "old" ? "Сначала старые" : "Недавние";
    }
    const listNode = $("#library-list");
    if (listNode) listNode.innerHTML = markup;

    const empty = $("#library-empty");
    const has = Boolean(markup);
    if (empty) empty.hidden = has;
    if (!has) {
      const title = $("#library-empty-title");
      const text = $("#library-empty-text");
      const iconNode = $("#library-empty-icon");
      const action = $("#library-empty-action");
      if (title) title.textContent = emptyTitle;
      if (text) text.textContent = emptyText;
      if (iconNode) iconNode.textContent = emptyIcon;
      if (action) {
        action.textContent = emptyActionLabel;
        action.dataset.emptyAction = emptyAction;
      }
    }
    updateActiveRows();
  }

  function renderFavorites() {
    const tracks = sortTracks(visibleTracks().filter((track) => state.favorites.has(track.id)), "new");
    state.lastFavoritesQueue = tracks.map((track) => track.id);
    const summary = $("#favorites-summary");
    if (summary) {
      const totalMinutes = Math.round(tracks.reduce((sum, track) => sum + (Number(track.duration) || 0), 0) / 60);
      summary.textContent = tracks.length
        ? `${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])} · ${totalMinutes || 1} мин`
        : "Отмечай любимое — оно соберётся здесь";
    }
    const heroText = $("#favorite-hero-text");
    const heroTitle = $("#favorite-hero-title");
    if (heroTitle) heroTitle.textContent = tracks.length ? "Любимые треки" : "Здесь будет любимое";
    if (heroText) heroText.textContent = tracks.length ? "Все треки, которые ты отметил сердечком" : "Отмечай треки сердечком — они появятся здесь";
    const heroArt = $("#favorite-hero-art");
    if (heroArt) {
      const covers = tracks.slice(0, 3).map((track) => track.cover || PLACEHOLDER);
      heroArt.classList.toggle("is-empty", covers.length === 0);
      heroArt.innerHTML = covers.length
        ? tracks.slice(0, 3).map((track, index) => coverMarkup(track.cover, track.title, track.artist, ` style="--i:${index}"`)).join("")
        : `<span class="material-symbols-rounded" aria-hidden="true">favorite</span>`;
    }
    const hero = $("#favorite-hero");
    hero?.classList.toggle("is-empty", tracks.length === 0);
    const play = $("#favorites-play");
    if (play) {
      play.disabled = tracks.length === 0;
      play.hidden = tracks.length === 0;
    }
    const emptyAction = $("#favorite-hero-action");
    if (emptyAction) emptyAction.hidden = tracks.length > 0;
    const list = $("#favorites-list");
    if (list) list.innerHTML = tracks.map(trackRowMarkup).join("");
    updateGlobalCounts();
    updateActiveRows();
  }

  function renderLogoUI() {
    const value = String(state.settings.logo || "spark");
    const custom = value.startsWith("custom:");
    const preset = LOGO_PRESETS.find((item) => item.id === value);
    const name = custom ? "Свой логотип" : preset?.name || "Искра";
    const nameNode = $("#logo-name");
    if (nameNode) nameNode.textContent = name;
    const note = $("#logo-note");
    if (note) {
      const android = Boolean(window.LumenLauncher?.setLogo);
      const desktop = Boolean(window.chrome?.webview?.postMessage);
      note.textContent = custom
        ? android
          ? "Свой знак · внутри приложения"
          : desktop
            ? "Свой значок на рабочем столе Windows"
            : "Свой знак приложения"
        : android
          ? "Значок на главном экране Android"
          : desktop
            ? "Значок на рабочем столе Windows"
            : "Значок приложения Lumen";
    }
    const presets = $("#logo-presets");
    if (presets) {
      presets.innerHTML = LOGO_PRESETS.map((item) => {
        const selected = item.id === value;
        return `<button class="logo-preset${selected ? " is-selected" : ""}" type="button"
          data-logo-preset="${item.id}" aria-pressed="${selected}" aria-label="${escapeHtml(item.name)}">
          <svg viewBox="0 0 40 40" aria-hidden="true"><use href="#${item.id === "spark" ? "i-lumen" : `i-logo-${item.id}`}"/></svg>
          <span>${escapeHtml(item.name)}</span>
        </button>`;
      }).join("");
    }
    applyBrandLogo();
  }

  function nativeAudioHost() {
    try {
      return window.chrome?.webview?.hostObjects?.lumenAudio || null;
    } catch {
      return null;
    }
  }

  async function testNativeAudio() {
    const host = nativeAudioHost();
    if (!host) {
      showToast("Нативный звук доступен в Windows-приложении Lumen", { icon: "desktop_windows" });
      return;
    }
    try {
      const result = await host.Play("assets/audio/night-transit.wav");
      if (Number(result) === 0) {
        showToast("C++ аудиодвижок играет", { icon: "memory" });
      } else {
        showToast("C++ движок не смог открыть файл", { icon: "error", error: true });
      }
    } catch {
      showToast("Не удалось запустить нативный звук", { icon: "error", error: true });
    }
  }

  function renderSettings() {
    const animations = $("#animations-toggle");
    if (animations) animations.checked = Boolean(state.settings.animations);
    const nativeAudio = $("#native-audio-test");
    if (nativeAudio) nativeAudio.hidden = !nativeAudioHost();
    const cloudInput = $("#cloud-api-url");
    if (cloudInput && document.activeElement !== cloudInput) {
      cloudInput.value = state.settings.cloudApiUrl || "";
    }
    const cloudStatus = $("#cloud-status");
    if (cloudStatus) cloudStatus.textContent = cloudStatusText();
    renderLogoUI();
    const bytes = state.userTracks.reduce((sum, track) => sum + (Number(track.size) || 0), 0);
    const visible = visibleTracks();
    const storage = $("#settings-storage");
    if (storage) {
      const links = state.externalTracks.length;
      storage.textContent = `${visible.length} ${plural(visible.length, ["трек", "трека", "треков"])} · ${formatBytes(bytes)}${links ? ` · ${links} по ссылке` : ""}`;
    }
    const bar = $("#settings-storage-bar");
    if (bar) {
      const percent = bytes > 0 ? clamp((bytes / (2 * 1024 * 1024 * 1024)) * 100, 2.5, 100) : 0;
      bar.style.width = `${percent}%`;
    }
    const clear = $("#settings-clear");
    if (clear) clear.disabled = visible.length === 0;
    const restore = $("#settings-restore-demos");
    if (restore) restore.hidden = state.hiddenDemos.size === 0;
    updateEqNote();
    renderThemeUI();
  }

  function renderAll() {
    renderHome();
    renderLibrary();
    renderFavorites();
    renderPlaylists();
    renderSettings();
    renderProfileUI();
    renderQueue();
    updateGlobalCounts();
    updatePlayerUI();
    updateActiveRows();
    if (state.screen === "catalog") renderCatalog();
    if (state.screen === "books") renderBooks();
    if (state.screen === "auth") renderAuth();
    if (state.screen === "profile") renderProfileScreen();
  }

  /* ------------------------------- Favorites -------------------------------- */

  function updateFavoriteButtons() {
    $$(".track-row[data-track-id]").forEach((row) => {
      const liked = state.favorites.has(row.dataset.trackId);
      const button = $('[data-action="favorite"]', row);
      if (!button) return;
      button.classList.toggle("is-liked", liked);
      button.setAttribute("aria-pressed", String(liked));
      button.setAttribute("aria-label", liked ? "Убрать из избранного" : "В избранное");
    });
    const menuButton = $("#track-menu-favorite");
    if (menuButton && state.trackMenuId) {
      const liked = state.favorites.has(state.trackMenuId);
      menuButton.classList.toggle("is-liked", liked);
      const label = $("#track-menu-favorite-label");
      if (label) label.textContent = liked ? "Убрать из избранного" : "В избранное";
    }
  }

  function toggleFavorite(id) {
    const track = getTrack(id);
    if (!track) return;
    if (track.source === "catalog-preview") {
      showToast("Это превью из каталога. Сначала добавь трек в фонотеку.", { icon: "info" });
      return;
    }
    const liked = state.favorites.has(id);
    if (liked) state.favorites.delete(id);
    else state.favorites.add(id);
    persistFavorites();
    renderFavorites();
    updateFavoriteButtons();
    updateGlobalCounts();
    updatePlayerUI();
    if (state.screen === "home") renderHome();
    const message = liked ? "Убрано из избранного" : "Добавлено в избранное";
    if (!liked) showToast(message, { icon: "favorite" });
    else showToast(message, { icon: "heart_minus" });
  }

  /* ------------------------------- Track menu ------------------------------- */

  function openTrackMenu(id) {
    const track = getTrack(id);
    if (!track) return;
    if (track.source === "catalog-preview") {
      showToast("Превью из каталога можно добавить кнопкой загрузки.", { icon: "info" });
      return;
    }
    state.trackMenuId = id;
    setImage($("#track-menu-cover"), track.cover, "", track.title, track.artist);
    $("#track-menu-title").textContent = track.title;
    $("#track-menu-artist").textContent = track.artist;
    const link = Boolean(track.link);
    const inAppExternal = (track.external || link) && track.source === "soundcloud";
    $("#track-menu-info").textContent = track.external
      ? inAppExternal
        ? "SoundCloud · полный трек в Lumen"
        : `${sourceLabel(track)} · ${track.source === "youtube" ? "официальный плеер" : "встроенный плеер"}`
      : `${track.format || "AUDIO"} · ${formatTime(track.duration)} · ${sourceLabel(track)}`;
    updateFavoriteButtons();
    const downloadButton = $("#track-menu-download");
    if (downloadButton) {
      const downloadable = Boolean(track.external && track.source === "soundcloud" && track.scId);
      downloadButton.hidden = !downloadable;
      downloadButton.disabled = downloadable && state.catalogDownloads.has(track.id);
      const downloadLabel = $("#track-menu-download-label");
      if (downloadLabel) {
        downloadLabel.textContent = state.catalogDownloads.has(track.id)
          ? "Скачиваю трек…"
          : "Скачать для офлайна";
      }
    }
    const playLabel = $("#track-menu-play span:last-child");
    if (playLabel) playLabel.textContent = track.external && !inAppExternal ? "Открыть в сервисе" : "Играть сейчас";
    const deleteLabel = $("#track-menu-delete span:last-child");
    if (deleteLabel) {
      deleteLabel.textContent = track.source === "demo"
        ? "Скрыть демо-трек"
        : (track.external || link) ? "Удалить из медиатеки" : "Удалить из фонотеки";
    }
    const note = $(".track-menu__note");
    if (note) {
      note.textContent = track.source === "demo"
        ? "Демо-трек скроется из фонотеки. Вернуть его можно, очистив данные сайта."
        : (track.external || link)
          ? track.source === "soundcloud"
            ? "Трек удалится из медиатеки Lumen. В SoundCloud он останется — ссылку можно добавить снова."
            : "Трек удалится из медиатеки Lumen. В сервисе он останется."
          : "Файл удалится из памяти устройства. Отменить это нельзя.";
    }
    openLayer("track");
  }

  function stopPlayback() {
    audio.pause();
    audio.removeAttribute("src");
    audio.removeAttribute("data-key");
    audio.load();
    state.currentId = null;
    state.currentTrack = null;
    state.queue = [];
    state.queueIndex = -1;
    closePlayer();
    $("#miniplayer")?.classList.remove("is-visible");
    $("#miniplayer")?.setAttribute("aria-hidden", "true");
    app.classList.remove("has-track", "is-playing", "is-loading");
    document.title = "Lumen — музыка, которая светится";
    updatePlayingUI(false);
  }

  async function deleteTrack(id) {
    const track = getTrack(id);
    if (!track) return;
    const wasCurrent = state.currentId === id;
    closeLayer("track");
    if (track.source === "demo") {
      state.hiddenDemos.add(id);
      persistHiddenDemos();
    } else if (track.external || track.link) {
      state.externalTracks = state.externalTracks.filter((item) => item.id !== id);
      persistExternal();
    } else if (track.source === "local" || track.source === "catalog") {
      try {
        await A.db.delete(id);
      } catch {
        showToast("Не удалось удалить файл из хранилища.", { error: true });
        return;
      }
      releaseObjectUrls(id);
      state.userTracks = state.userTracks.filter((item) => item.id !== id);
    }
    state.favorites.delete(id);
    persistFavorites();
    state.recent = state.recent.filter((item) => item !== id);
    persistRecent();
    state.queue = state.queue.filter((item) => item !== id);
    if (wasCurrent) {
      stopPlayback();
    } else if (state.currentId) {
      state.queueIndex = state.queue.indexOf(state.currentId);
    }
    if (state.trackMenuId === id) state.trackMenuId = null;
    renderAll();
    showToast(track.source === "demo" ? "Демо-трек скрыт" : `«${track.title}» удалён`, { icon: "delete" });
  }

  async function clearLibrary() {
    const visible = visibleTracks();
    const removingIds = visible.map((track) => track.id);
    if (!removingIds.length) {
      showToast("Фонотека уже пуста.", { icon: "info" });
      return;
    }
    const wasCurrent = removingIds.includes(state.currentId);
    try {
      await A.db.clear();
    } catch {
      showToast("Не удалось очистить хранилище.", { error: true });
      return;
    }
    state.userTracks.forEach((track) => releaseObjectUrls(track.id));
    DEMO_TRACKS.forEach((track) => state.hiddenDemos.add(track.id));
    persistHiddenDemos();
    removingIds.forEach((id) => {
      state.favorites.delete(id);
      state.recent = state.recent.filter((item) => item !== id);
    });
    state.userTracks = [];
    state.externalTracks = [];
    persistExternal();
    persistFavorites();
    persistRecent();
    state.queue = state.queue.filter((id) => !removingIds.includes(id));
    if (wasCurrent) stopPlayback();
    renderAll();
    showToast("Фонотека очищена. Демо-треки скрыты.", { icon: "delete" });
  }

  function restoreDemos() {
    if (!state.hiddenDemos.size) {
      showToast("Все демо-треки уже на месте.", { icon: "info" });
      return;
    }
    state.hiddenDemos.clear();
    persistHiddenDemos();
    renderAll();
    showToast("Демо-треки возвращены", { icon: "restore" });
  }

  /* -------------------------------- Queue ----------------------------------- */

  function renderQueue() {
    const list = $("#queue-list");
    const sub = $("#queue-sub");
    const count = $("#player-queue-count");
    if (count) count.textContent = String(state.queue.length);
    const tracks = state.queue.map((id) => getTrack(id)).filter(Boolean);
    if (sub) sub.textContent = `${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}`;
    if (!list) return;
    if (!tracks.length) {
      list.innerHTML = `<div class="state-card"><strong>Очередь пуста</strong><p>Нажми на любой трек — он появится здесь.</p></div>`;
      return;
    }
    list.innerHTML = tracks.map((track) => {
      const current = track.id === state.currentId;
      return `<button class="queue-item${current ? " is-current" : ""}" type="button" data-queue-id="${escapeHtml(track.id)}">
        ${coverMarkup(track.cover, track.title, track.artist)}
        <div><strong>${escapeHtml(track.title)}</strong><span>${escapeHtml(track.artist)}${current ? " · играет сейчас" : ""}</span></div>
        <i>${current ? "СЕЙЧАС" : formatTime(track.duration)}</i>
      </button>`;
    }).join("");
  }

  /* -------------------------------- Catalog --------------------------------- */

  function findCatalogLink(item) {
    if (!item) return null;
    const trackId = String(item.trackId || "");
    return state.externalTracks.find((track) => (
      (item.id && track.catalogId === item.id)
      || (trackId && String(track.storeId) === trackId)
      || (item.url && track.url && normalizeLink(track.url) === normalizeLink(item.url))
    )) || null;
  }

  function catalogItemSaved(item) {
    if (!item) return null;
    const offline = findSavedCatalog(item.trackId);
    if (offline) return offline;
    return findCatalogLink(item);
  }

  function removeCatalogLink(item) {
    if (!item) return;
    const trackId = String(item.trackId || "");
    const before = state.externalTracks.length;
    state.externalTracks = state.externalTracks.filter((track) => !(
      track.link
      && (track.catalogId === item.id || (trackId && String(track.storeId) === trackId))
    ));
    if (state.externalTracks.length !== before) persistExternal();
  }

  function catalogVisibleItems() {
    const items = state.catalogItems;
    if (state.catalogFilter === "saved") return items.filter((item) => catalogItemSaved(item));
    if (state.catalogFilter === "full") {
      return items.filter((item) => item.provider === "audius" || item.provider === "archive" || item.provider === "soundcloud" || item.full);
    }
    if (state.catalogFilter === "archive") return items.filter((item) => item.provider === "archive");
    if (state.catalogFilter === "preview") return items.filter((item) => item.provider === "apple");
    return items;
  }

  function updateCatalogSearchUI() {
    const input = $("#catalog-search");
    if (input && input.value !== state.catalogQuery) input.value = state.catalogQuery;
    $("#catalog-search-form")?.classList.toggle("has-value", Boolean(state.catalogQuery));
    $$("#catalog-quick [data-catalog-query]").forEach((chip) => {
      chip.classList.toggle("is-selected", chip.dataset.catalogQuery === state.catalogQuery);
    });
    $$("#catalog-filters [data-catalog-filter]").forEach((chip) => {
      chip.classList.toggle("is-selected", chip.dataset.catalogFilter === state.catalogFilter);
    });
  }

  function updateCatalogSourceUI() {
    const source = ["all", "spotify", "soundcloud", "youtube", "audius", "archive", "books"].includes(state.catalogSource)
      ? state.catalogSource
      : "all";
    $$("[data-catalog-source]").forEach((button) => {
      const active = button.dataset.catalogSource === source;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    updateCatalogLiveNote();
    const input = $("#catalog-search");
    if (input) input.placeholder = "Трек, артист, подкаст или книга";
    updateCatalogSearchUI();
  }

  function renderCatalogSkeleton() {
    const list = $("#catalog-list");
    const stateNode = $("#catalog-state");
    if (stateNode) stateNode.hidden = true;
    if (list) {
      list.innerHTML = Array.from({ length: 6 }, () => `
        <div class="catalog-skeleton" aria-hidden="true">
          <span></span><div><i></i><i></i></div>
        </div>`).join("");
    }
  }

  function catalogLibraryButtonMarkup(item) {
    const saved = catalogItemSaved(item);
    if (saved) {
      const offline = Boolean(findSavedCatalog(item.trackId));
      const label = offline ? "Скачано — слушать офлайн" : "В медиатеке — слушать";
      return `<button class="catalog-row__add is-saved" type="button" data-catalog-save="${escapeHtml(item.id)}" aria-label="${label}" title="${label}">${icon("check")}</button>`;
    }
    return `<button class="catalog-row__add catalog-row__add--library" type="button" data-catalog-save="${escapeHtml(item.id)}" aria-label="Добавить в медиатеку" title="Добавить в медиатеку">${icon("add")}</button>`;
  }

  function catalogDownloadButtonMarkup(item) {
    if (findSavedCatalog(item.trackId)) return "";
    const downloadable =
      (item.provider === "soundcloud" && Boolean(item.scId))
      || item.provider === "audius"
      || item.provider === "archive"
      || (item.provider === "apple" && !item.external && Boolean(item.audio));
    if (!downloadable) return "";
    const download = state.catalogDownloads.get(item.trackId);
    if (download) {
      return `<button class="catalog-row__add is-downloading" style="--progress:${Math.round(download.progress || 0)}" type="button" data-catalog-add="${escapeHtml(item.trackId)}" aria-label="Скачиваем трек" title="Скачиваем трек">${icon("progress_activity")}</button>`;
    }
    const label = item.provider === "apple"
      ? "Скачать превью для офлайна"
      : "Скачать полный трек для офлайна";
    return `<button class="catalog-row__add" type="button" data-catalog-add="${escapeHtml(item.trackId)}" aria-label="${label}" title="${label}">${icon("download")}</button>`;
  }

  function catalogButtonsMarkup(item) {
    return `<span class="catalog-row__actions">${catalogLibraryButtonMarkup(item)}${catalogDownloadButtonMarkup(item)}</span>`;
  }

  function catalogLibraryTrack(item) {
    const external = Boolean(item.external);
    return {
      id: item.id,
      catalogId: item.id,
      trackId: item.trackId,
      storeId: String(item.trackId || ""),
      link: true,
      title: item.title,
      artist: item.artist,
      album: item.album || "",
      genre: item.genre || "",
      cover: item.cover || "",
      duration: Number(item.duration) || 0,
      format: item.format || EXTERNAL_SOURCES[item.source]?.short || "AUDIO",
      source: item.source || item.provider,
      provider: item.provider || item.source,
      external,
      scId: String(item.scId || ""),
      videoId: String(item.videoId || ""),
      url: item.url || "",
      embed: item.embed || "",
      kind: item.kind || "track",
      audio: item.audio || "",
      fullTrackSource: item.fullTrackSource || "",
      addedAt: Date.now(),
    };
  }

  function addCatalogToLibrary(id) {
    const item = state.catalogItems.find((entry) => entry.id === id)
      || state.artistItems.find((entry) => entry.id === id)
      || [...state.runtime.values()].find((entry) => entry.id === id);
    if (!item) return;
    const existing = catalogItemSaved(item);
    if (existing) {
      playTrack(existing.id, {
        queue: visibleTracks().map((track) => track.id),
        autoplay: true,
        openPlayer: true,
      });
      return;
    }
    const track = catalogLibraryTrack(item);
    state.externalTracks.unshift(track);
    persistExternal();
    renderAll();
    renderCatalog();
    showToast(`Добавлено в медиатеку: ${track.title}`, { icon: "playlist_add_check" });
  }

  function catalogSourceBadge(item) {
    if (item.provider === "archive") {
      return item.book
        ? `<span class="catalog-row__source catalog-row__source--book">${icon("library_books")}LibriVox</span>`
        : `<span class="catalog-row__source catalog-row__source--archive">${icon("archive")}Archive</span>`;
    }
    if (item.provider === "spotify") return `<span class="catalog-row__source catalog-row__source--spotify">${icon("graphic_eq")}Spotify</span>`;
    if (item.provider === "soundcloud") return `<span class="catalog-row__source catalog-row__source--soundcloud">${icon("queue_music")}SoundCloud</span>`;
    if (item.provider === "youtube") {
      const clip = item.kind === "video";
      if (clip) {
        return `<button class="catalog-row__source catalog-row__source--youtube catalog-row__source--action" type="button" data-catalog-video="${escapeHtml(item.id)}" aria-label="Смотреть клип на YouTube" title="Смотреть клип на YouTube">${icon("play_arrow")}Клип · YouTube Music</button>`;
      }
      return `<span class="catalog-row__source catalog-row__source--youtube">${icon("play_arrow")}YouTube Music</span>`;
    }
    if (item.provider === "audius") return `<span class="catalog-row__source catalog-row__source--audius">${icon("graphic_eq")}Audius</span>`;
    return `<span class="catalog-row__source catalog-row__source--apple">${icon("music_note")}Apple</span>`;
  }

  function catalogRowMarkup(item) {
    const external = Boolean(item.external);
    const saved = external ? catalogItemSaved(item) : findSavedCatalog(item.trackId);
    const full = item.provider === "audius" || item.provider === "archive" || item.provider === "soundcloud" || item.full || Boolean(item.fullTrackSource);
    const duration = external
      ? (item.duration ? formatTime(item.duration) : "—")
      : full && item.duration ? formatTime(item.duration) : "0:30";
    const meta = external
      ? [item.album, item.provider === "spotify"
        ? "официальный плеер"
        : item.provider === "youtube"
          ? item.fullTrackSource
            ? `полный трек · ${item.fullTrackSource === "audius" ? "Audius" : "SoundCloud"}`
            : item.kind === "video" ? "клип · встроенный плеер" : "официальный плеер"
          : item.fullTrackSource || item.full ? "полный трек" : ""].filter(Boolean).join(" · ")
      : item.provider === "archive"
        ? cleanBookTitle(item.album || item.genre || "Аудиокнига")
        : [item.genre, item.playCount ? `${Math.round(item.playCount / 1000)} тыс. прослушиваний` : item.album]
          .filter(Boolean)
          .join(" · ");
    const artistMarkup = external
      ? `<span>${escapeHtml(item.artist)}</span>`
      : `<button class="catalog-row__artist" type="button" data-artist="${escapeHtml(item.artist)}">${escapeHtml(item.artist)}</button>`;
    return `<div class="catalog-row${saved ? " is-saved" : ""}${item.book ? " is-book" : ""}${external ? " is-external" : ""}" data-catalog-id="${escapeHtml(item.trackId || item.id)}">
      <button class="catalog-row__art${item.book ? " catalog-row__art--book" : ""}" type="button" data-catalog-play="${escapeHtml(item.id)}" aria-label="Слушать ${item.book ? "главу" : full ? "трек" : "превью"} ${escapeHtml(item.title)}">
        ${coverMarkup(item.cover, item.title, item.artist)}
        <span>${icon("play_arrow")}</span>
      </button>
      <div class="catalog-row__copy">
        <button class="catalog-row__title" type="button" data-catalog-play="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button>
        <span class="catalog-row__sub">
          ${artistMarkup}
          ${meta ? ` · ${escapeHtml(meta)}` : ""}
        </span>
        ${catalogSourceBadge(item)}
      </div>
      <span class="catalog-row__meta">
        <span class="catalog-row__preview${full ? " is-full" : ""}">${duration}</span>
        ${catalogButtonsMarkup(item)}
      </span>
    </div>`;
  }

  function renderCatalogResults() {
    const list = $("#catalog-list");
    const stateNode = $("#catalog-state");
    if (!list) return;
    if (stateNode) stateNode.hidden = true;
    const items = catalogVisibleItems();
    if (!items.length) {
      renderCatalogState("filtered");
      return;
    }
    list.innerHTML = items.map(catalogRowMarkup).join("");
  }

  function renderCatalogMore() {
    const wrap = $("#catalog-more-wrap");
    const button = $("#catalog-more");
    if (!wrap || !button) return;
    const visible = state.catalogStatus === "ready"
      && (state.catalogHasMore || state.catalogLoadingMore)
      && state.catalogLimit < CATALOG_MAX_LIMIT;
    wrap.hidden = !visible;
    if (!visible) return;
    button.disabled = state.catalogLoadingMore;
    button.innerHTML = state.catalogLoadingMore
      ? `<span class="online-spinner" aria-hidden="true"></span> Загружаю ещё…`
      : `Показать ещё ${CATALOG_PAGE_SIZE}`;
  }

  function renderCatalogState(kind, payload = {}) {
    const list = $("#catalog-list");
    const stateNode = $("#catalog-state");
    if (list) list.innerHTML = "";
    if (!stateNode) return;
    stateNode.hidden = false;
    if (kind === "loading") {
      renderCatalogSkeleton();
      return;
    }
    if (kind === "idle") {
      const genres = [
        { query: "lo-fi", label: "Lo-Fi", cover: "assets/covers/night-transit.svg" },
        { query: "hip-hop", label: "Hip-Hop", cover: "assets/covers/afterglow.svg" },
        { query: "electronic", label: "Электроника", cover: "assets/covers/weightless.svg" },
        { query: "chill", label: "Chill", cover: "assets/covers/night-transit.svg" },
        { query: "rock", label: "Рок", cover: "assets/covers/afterglow.svg" },
        { query: "jazz", label: "Джаз", cover: "assets/covers/weightless.svg" },
        { query: "phonk", label: "Phonk", cover: "assets/covers/afterglow.svg" },
        { query: "ambient", label: "Ambient", cover: "assets/covers/night-transit.svg" },
      ];
      stateNode.innerHTML = `<div class="search-browse">
        <div class="search-browse__head">
          <h2>Обзор</h2>
          <p>Выбери настроение или начни вводить название.</p>
        </div>
        <div class="search-categories">
          ${genres.map((genre) => `<button class="search-category" type="button" data-catalog-query="${escapeHtml(genre.query)}">
            <span>${escapeHtml(genre.label)}</span>
            <img class="search-category__art" src="${escapeHtml(genre.cover)}" alt="" loading="lazy">
            <i aria-hidden="true">${icon("graphic_eq")}</i>
          </button>`).join("")}
        </div>
      </div>`;
      return;
    }
    if (kind === "filtered") {
      stateNode.innerHTML = `<div class="state-card">
        <span class="state-card__icon">${icon("filter_alt_off")}</span>
        <strong>Под фильтр ничего не подходит</strong>
        <p>Сбрось фильтр или сохрани треки в фонотеку.</p>
        <button class="btn btn--tonal" type="button" data-catalog-filter-reset>Показать все</button>
      </div>`;
      return;
    }
    if (kind === "offline") {
      stateNode.innerHTML = `<div class="state-card">
        <span class="state-card__icon">${icon("wifi_off")}</span>
        <strong>Нет подключения</strong>
        <p>Онлайн-каталог недоступен. Сохранённые треки и демо играют без интернета.</p>
      </div>`;
      return;
    }
    if (kind === "empty" && (state.catalogSource === "spotify" || state.catalogSource === "soundcloud")) {
      const label = EXTERNAL_SOURCES[state.catalogSource].label;
      stateNode.innerHTML = `<div class="state-card">
        <span class="state-card__icon">${icon("search_off")}</span>
        <strong>В ${label} ничего не нашлось</strong>
        <p>Попробуй другое название, имя артиста или более короткий запрос.</p>
        <button class="btn btn--tonal" type="button" data-catalog-default>Показать подборку</button>
      </div>`;
      return;
    }
    if (kind === "error") {
      const spotifyBlocked = state.catalogSource === "spotify";
      stateNode.innerHTML = `<div class="state-card">
        <span class="state-card__icon">${icon("error")}</span>
        <strong>${spotifyBlocked ? "Spotify здесь не отвечает" : "Каталог не ответил"}</strong>
        <p>${escapeHtml(payload.message || "Проверь интернет и попробуй ещё раз.")}</p>
        ${spotifyBlocked ? `<div class="state-card__actions">
          <button class="btn btn--tonal" type="button" data-catalog-source="soundcloud">Открыть SoundCloud</button>
          <button class="btn btn--tonal" type="button" data-catalog-source="youtube">Открыть YouTube Music</button>
        </div>` : `<button class="btn btn--tonal" type="button" data-catalog-retry>Попробовать снова</button>`}
      </div>`;
      return;
    }
    if (kind === "empty") {
      const books = state.catalogSource === "books";
      stateNode.innerHTML = `<div class="state-card">
        <span class="state-card__icon">${icon(books ? "auto_stories" : "search_off")}</span>
        <strong>${books ? "Книги не нашлись" : "Ничего не нашлось"}</strong>
        <p>${books ? "Попробуй название классики на английском — так ищет LibriVox." : "Попробуй другое название, имя артиста или более общий запрос."}</p>
        <button class="btn btn--tonal" type="button" data-catalog-default>Показать подборку</button>
      </div>`;
    }
  }

  function renderCatalog() {
    updateCatalogSourceUI();
    catalogLiveMarkup();
    const title = $("#catalog-title");
    const count = $("#catalog-count");
    const sourceTitles = {
      all: "Единый поиск",
      spotify: "Поиск Spotify",
      soundcloud: "Полные треки SoundCloud",
      youtube: "Поиск YouTube Music",
      audius: "Полные треки",
      apple: "Превью Apple Music",
      books: "Аудиокниги",
    };
    if (title) {
      title.textContent = state.catalogQuery && state.catalogQuery !== defaultCatalogQuery()
        ? `«${state.catalogQuery}»`
        : sourceTitles[state.catalogSource] || "Поиск";
    }
    const catalogBack = $("#catalog-back");
    if (catalogBack) catalogBack.hidden = state.catalogStatus === "idle";
    if (state.catalogStatus === "idle") {
      if (count) count.textContent = "";
      renderCatalogState("idle");
      renderCatalogMore();
      return;
    }
    if (state.catalogStatus === "loading" && !state.catalogItems.length) {
      if (count) count.textContent = "";
      state.catalogLoadingMore = false;
      renderCatalogState("loading");
      renderCatalogMore();
      return;
    }
    if (state.catalogStatus === "offline") {
      if (count) count.textContent = "";
      renderCatalogState("offline");
      renderCatalogMore();
      return;
    }
    if (state.catalogStatus === "error") {
      if (count) count.textContent = "";
      renderCatalogState("error", { message: state.catalogError });
      renderCatalogMore();
      return;
    }
    if (state.catalogStatus === "empty") {
      if (count) count.textContent = "0";
      renderCatalogState("empty");
      renderCatalogMore();
      return;
    }
    if (state.catalogStatus === "ready" || (state.catalogStatus === "loading" && state.catalogItems.length)) {
      const visible = catalogVisibleItems();
      if (count) {
        const loading = state.catalogPending.size > 0;
        count.textContent = `${visible.length}${state.catalogHasMore ? "+" : ""}${loading ? " · ищу ещё" : ""}`;
      }
      renderCatalogResults();
      renderCatalogMore();
      return;
    }
    if (count) count.textContent = "";
    renderCatalogMore();
  }

  async function getAudiusHost(signal) {
    if (state.audiusHost) return state.audiusHost;
    try {
      const response = await fetch(AUDIUS_API, { signal, headers: { Accept: "application/json" } });
      if (response.ok) {
        const data = await response.json();
        const host = Array.isArray(data?.data) ? data.data.find((entry) => /^https:\/\//i.test(String(entry))) : "";
        if (host) state.audiusHost = host;
      }
    } catch {
      /* fall back to the public discovery host below */
    }
    state.audiusHost = state.audiusHost || AUDIUS_API;
    return state.audiusHost;
  }

  function registerCatalogItems(items) {
    const seen = new Set();
    return items.filter((item) => {
      if (!item || seen.has(item.trackId)) return false;
      seen.add(item.trackId);
      state.runtime.set(item.id, item);
      return true;
    });
  }

  async function fetchAudiusCatalog(query, signal) {
    const host = await getAudiusHost(signal);
    const limit = Math.min(state.catalogLimit, 100);
    const url = `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=Lumen&limit=${limit}`;
    const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return registerCatalogItems((data.data || []).map((item) => mapAudiusItem(item, host)));
  }

  async function fetchAppleCatalog(query, signal, artistTerm = false) {
    const attribute = artistTerm ? "&attribute=artistTerm" : "";
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=24&country=ru&lang=ru_ru${attribute}`;
    const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return registerCatalogItems((data.results || []).map(mapCatalogItem));
  }

  function mergeCatalogSources(groups) {
    const merged = [];
    const length = Math.max(...groups.map((group) => group.length), 0);
    for (let index = 0; index < length; index += 1) {
      groups.forEach((group) => {
        if (group[index]) merged.push(group[index]);
      });
    }
    return merged;
  }

  function settleCatalog(promise, timeout = 14000) {
    let timer = 0;
    const timed = new Promise((resolve) => {
      timer = window.setTimeout(() => resolve({ status: "rejected", reason: new Error("catalog-timeout") }), timeout);
    });
    return Promise.race([
      promise.then(
        (value) => ({ status: "fulfilled", value }),
        (reason) => ({ status: "rejected", reason }),
      ),
      timed,
    ]).then((result) => {
      window.clearTimeout(timer);
      return result;
    });
  }

  function catalogExternalItem(item) {
    const base = externalTrackFromMeta({ ...item, kind: item.kind || "track" });
    return {
      ...base,
      trackId: base.id,
      provider: item.source,
      external: true,
      scId: String(item.scId || base.scId || ""),
      videoId: String(item.videoId || base.videoId || ""),
      full: item.source === "soundcloud",
      album: String(item.album || ""),
      cover: String(item.cover || base.cover || ""),
      duration: Number(base.duration) || 0,
      genre: "",
    };
  }

  async function fetchSpotifyCatalog(query) {
    const items = await searchSpotifyOnline(query);
    return registerCatalogItems(items.map(catalogExternalItem));
  }

  async function fetchCloudCatalog(query) {
    const base = normalizeCloudApiUrl(state.settings.cloudApiUrl);
    if (!base) return null;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    try {
      const endpoint = new URL(`${base}/v1/search`);
      endpoint.searchParams.set("q", query);
      endpoint.searchParams.set("limit", String(Math.min(state.catalogLimit, 50)));
      const response = await fetch(endpoint, {
        signal: controller.signal,
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`cloud-${response.status}`);
      const data = await response.json();
      const items = [];
      (Array.isArray(data?.results) ? data.results : []).forEach((result) => {
        if (!result || typeof result !== "object") return;
        if (result.source === "soundcloud" && result.playable && result.id) {
          const scId = String(result.id).replace(/^soundcloud:/, "");
          const baseTrack = externalTrackFromMeta({
            source: "soundcloud",
            key: scId,
            scId,
            title: result.title,
            artist: result.artist,
            album: result.album,
            cover: result.artwork_url,
            duration: result.duration_ms,
            url: result.url,
          });
          items.push({
            ...baseTrack,
            trackId: baseTrack.id,
            provider: "soundcloud",
            external: true,
            scId,
            full: true,
            cover: String(result.artwork_url || baseTrack.cover || ""),
            duration: Math.round((Number(result.duration_ms) || 0) / 1000),
          });
          return;
        }
        if (result.source === "apple" && result.preview_url && result.id) {
          const trackId = String(result.id).replace(/^apple:/, "");
          items.push({
            id: `it-${trackId}`,
            trackId,
            provider: "apple",
            title: String(result.title || "Без названия"),
            artist: String(result.artist || "Неизвестный исполнитель"),
            album: String(result.album || ""),
            cover: String(result.artwork_url || fallbackCover(result.title, result.artist)),
            audio: String(result.preview_url),
            duration: 30,
            format: "AAC",
            source: "catalog-preview",
            preview: true,
            addedAt: Date.now(),
          });
        }
      });
      const groups = new Map();
      items.forEach((item) => {
        const key = item.provider || item.source;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
      });
      const mixed = [];
      let cursor = 0;
      while (mixed.length < state.catalogLimit) {
        let added = false;
        groups.forEach((group) => {
          if (mixed.length >= state.catalogLimit) return;
          if (group[cursor]) {
            mixed.push(group[cursor]);
            added = true;
          }
        });
        if (!added) break;
        cursor += 1;
      }
      return { items: mixed, sources: data?.sources || {} };
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function fetchSoundCloudCatalog(query) {
    const items = await searchSoundCloudOnline(query, state.catalogLimit);
    return registerCatalogItems(items.map(catalogExternalItem));
  }

  async function fetchYouTubeCatalog(query) {
    const items = await searchYouTubeMusic(query);
    return registerCatalogItems(items.map(catalogExternalItem));
  }

  function catalogSourceLimits(limit) {
    return [
      Math.min(limit, 100), // Audius caps search results at 100
      limit, // Internet Archive
      Math.min(limit, 50), // Spotify search returns at most 50
      limit, // SoundCloud
      Number.POSITIVE_INFINITY, // YouTube Music has no reliable total
    ];
  }

  function catalogSourceTask(source, query, signal) {
    if (source === "soundcloud") return fetchSoundCloudCatalog(query);
    if (source === "audius") return fetchAudiusCatalog(query, signal);
    if (source === "youtube") return fetchYouTubeCatalog(query);
    return searchArchiveMusic(query, signal, { fast: true }).then(registerCatalogItems);
  }

  function catalogSourceTimeout(source) {
    return { soundcloud: 15000, audius: 10000, archive: 12000, youtube: 15000 }[source] || 15000;
  }

  function rebuildCatalogGroups() {
    const groups = UNIFIED_SOURCES.map((source) => state.catalogGroups[source] || []);
    const merged = [];
    const max = groups.reduce((length, group) => Math.max(length, group.length), 0);
    for (let index = 0; index < max; index += 1) {
      groups.forEach((group) => {
        if (group[index]) merged.push(group[index]);
      });
    }
    state.catalogItems = registerCatalogItems(merged);
  }

  function catalogLiveMarkup() {
    const node = $("#catalog-live");
    if (!node) return;
    node.innerHTML = UNIFIED_SOURCES.map((source) => {
      const loaded = state.catalogLoaded.has(source);
      const pending = state.catalogPending.has(source);
      const count = (state.catalogGroups[source] || []).length;
      const label = SOURCE_LABELS[source] || source;
      return `<span class="catalog-live__item${loaded ? " is-ready" : ""}${pending ? " is-loading" : ""}" title="${escapeHtml(label)}">${escapeHtml(label)}${loaded && count ? `<i>${count}</i>` : ""}</span>`;
    }).join("");
  }

  async function fetchUnifiedCatalog(query, token, cacheKey, options = {}) {
    const more = options.more === true;
    if (!more) {
      state.catalogStatus = "loading";
      state.catalogError = "";
      state.catalogGroups = {};
      state.catalogLoaded = new Set();
      state.catalogPending = new Set(UNIFIED_SOURCES);
      state.catalogItems = [];
    } else {
      state.catalogStatus = "ready";
    }
    updateCatalogLiveNote();
    renderCatalog();

    if (!more && state.settings.cloudApiUrl) {
      try {
        const cloud = await fetchCloudCatalog(query);
        if (cloud?.items.length) {
          if (token !== state.catalogToken) return;
          state.catalogItems = registerCatalogItems(cloud.items);
          state.catalogGroups = { cloud: state.catalogItems };
          state.catalogLoaded = new Set(["cloud"]);
          state.catalogPending = new Set();
          state.catalogLoadingMore = false;
          state.catalogHasMore = state.catalogItems.length >= state.catalogLimit;
          state.catalogStatus = "ready";
          if (state.catalogCache.size > 36) {
            const oldest = state.catalogCache.keys().next().value;
            state.catalogCache.delete(oldest);
          }
          state.catalogCache.set(cacheKey, state.catalogItems);
          renderCatalog();
          return;
        }
      } catch (error) {
        // Lumen Cloud is optional: fall back to the direct provider search.
        console.warn("Lumen Cloud search failed", error);
      }
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    let failures = 0;

    const commit = () => {
      if (token !== state.catalogToken) return;
      rebuildCatalogGroups();
      state.catalogStatus = state.catalogItems.length ? "ready" : "loading";
      renderCatalog();
    };

    const run = (source) => {
      state.catalogPending.add(source);
      catalogLiveMarkup();
      return settleCatalog(catalogSourceTask(source, query, controller.signal), catalogSourceTimeout(source))
        .then((result) => {
          if (token !== state.catalogToken) return;
          if (result.status === "fulfilled" && Array.isArray(result.value)) {
            state.catalogGroups[source] = result.value;
          } else {
            failures += 1;
            state.catalogGroups[source] = [];
          }
          state.catalogPending.delete(source);
          state.catalogLoaded.add(source);
          commit();
        });
    };

    const tasks = [];
    UNIFIED_SOURCES.forEach((source) => {
      tasks.push(run(source));
    });

    try {
      await Promise.all(tasks);
    } finally {
      window.clearTimeout(timer);
    }
    if (token !== state.catalogToken) return;

    state.catalogHasMore = UNIFIED_SOURCES.some((source) => (state.catalogGroups[source] || []).length >= state.catalogLimit);
    state.catalogLoadingMore = false;
    if (!state.catalogItems.length) {
      state.catalogStatus = failures >= UNIFIED_SOURCES.length - 1 ? "error" : "empty";
      state.catalogError = !navigator.onLine
        ? "Нет подключения"
        : "Все источники молчат. Проверь подключение и попробуй ещё раз.";
    } else {
      state.catalogStatus = "ready";
    }
    if (state.catalogCache.size > 24) {
      const oldest = state.catalogCache.keys().next().value;
      state.catalogCache.delete(oldest);
    }
    state.catalogCache.set(cacheKey, [...state.catalogItems]);
    catalogLiveMarkup();
    renderCatalog();
  }

  function updateCatalogLiveNote() {
    const hint = $("#catalog-source-hint");
    if (hint) hint.textContent = "Один запрос по SoundCloud, YouTube Music и Internet Archive";
  }

  async function fetchCatalog(rawQuery, options = {}) {
    const query = String(rawQuery || "").trim() || defaultCatalogQuery();
    state.catalogQuery = options.clearInput ? "" : query;
    updateCatalogSearchUI();
    const source = ["all", "spotify", "soundcloud", "youtube", "audius", "archive", "books"].includes(state.catalogSource)
      ? state.catalogSource
      : "all";
    if (!options.more) {
      state.catalogLimit = CATALOG_PAGE_SIZE;
      state.catalogHasMore = false;
    }
    const token = ++state.catalogToken;
    const scrollNode = $("#catalog-scroll");
    const scrollTop = scrollNode?.scrollTop || 0;

    if (!navigator.onLine) {
      state.catalogStatus = "offline";
      renderCatalog();
      return;
    }

    const cacheKey = `${source}:${query.toLocaleLowerCase("ru")}:${state.catalogLimit}`;
    if (state.catalogCache.has(cacheKey)) {
      state.catalogItems = state.catalogCache.get(cacheKey);
      state.catalogStatus = state.catalogItems.length ? "ready" : "empty";
      state.catalogLoaded = new Set(UNIFIED_SOURCES);
      state.catalogPending = new Set();
      state.catalogLoadingMore = false;
      renderCatalog();
      if (scrollNode && options.more) scrollNode.scrollTop = scrollTop;
      return;
    }

    if (!options.more) {
      state.catalogStatus = "loading";
      state.catalogError = "";
      renderCatalog();
    } else {
      state.catalogLoadingMore = true;
      renderCatalogMore();
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 26000);
    try {
      let items = [];
      let hasMore = false;
      if (source === "books") {
        items = await searchBooks(query, controller.signal);
        hasMore = items.length >= state.catalogLimit;
      } else if (source === "all") {
        await fetchUnifiedCatalog(query, token, cacheKey, options);
        return;
      } else if (source === "audius") {
        items = await fetchAudiusCatalog(query, controller.signal);
        hasMore = items.length >= Math.min(state.catalogLimit, 100);
      } else if (source === "spotify") {
        const result = await settleCatalog(fetchSpotifyCatalog(query), 12000);
        if (result.status === "rejected") {
          state.spotifyBlockedUntil = Date.now() + 300000;
          throw result.reason;
        }
        state.spotifyBlockedUntil = 0;
        items = result.value;
        hasMore = state.catalogLimit < 50 && items.length >= state.catalogLimit;
      } else if (source === "soundcloud") {
        items = await fetchSoundCloudCatalog(query);
        hasMore = items.length >= state.catalogLimit;
      } else if (source === "youtube") {
        items = await fetchYouTubeCatalog(query);
        hasMore = false;
      } else {
        items = await searchArchiveMusic(query, controller.signal);
        hasMore = items.length >= state.catalogLimit;
      }
      if (token !== state.catalogToken) return;
      state.catalogItems = registerCatalogItems(items);
      state.catalogHasMore = hasMore;
      if (state.catalogCache.size > 36) {
        const oldest = state.catalogCache.keys().next().value;
        state.catalogCache.delete(oldest);
      }
      state.catalogCache.set(cacheKey, state.catalogItems);
      state.catalogStatus = state.catalogItems.length ? "ready" : "empty";
      state.catalogLoadingMore = false;
      renderCatalog();
      if (scrollNode && options.more) scrollNode.scrollTop = scrollTop;
    } catch (error) {
      if (token !== state.catalogToken) return;
      state.catalogLoadingMore = false;
      if (options.more && state.catalogItems.length) {
        renderCatalog();
        showToast("Не удалось загрузить ещё результаты.", { icon: "wifi_off", error: true });
      } else {
        state.catalogStatus = navigator.onLine ? "error" : "offline";
        state.catalogError = error?.name === "AbortError"
          ? "Каталог отвечает слишком долго. Попробуй ещё раз."
          : source === "spotify"
            ? "Spotify недоступен в вашей сети или регионе: сервис отклоняет запросы. Открой SoundCloud или YouTube Music — они работают без Spotify."
            : "Проверь интернет — сохранённая музыка останется на месте.";
        renderCatalog();
      }
    } finally {
      window.clearTimeout(timer);
    }
  }

  function loadMoreCatalog() {
    if (state.catalogStatus !== "ready" || state.catalogLoadingMore || !state.catalogHasMore) return;
    if (state.catalogLimit >= CATALOG_MAX_LIMIT) return;
    state.catalogLimit = Math.min(state.catalogLimit + CATALOG_PAGE_SIZE, CATALOG_MAX_LIMIT);
    fetchCatalog(state.catalogQuery || defaultCatalogQuery(), { more: true });
  }

  function switchCatalogSource(nextSource) {
    const next = ["all", "spotify", "soundcloud", "youtube", "audius", "archive", "books"].includes(nextSource)
      ? nextSource
      : "all";
    if (next === state.catalogSource) return;
    state.catalogSource = next;
    state.catalogLimit = CATALOG_PAGE_SIZE;
    state.catalogHasMore = false;
    state.catalogStatus = "idle";
    state.catalogItems = [];
    state.catalogFilter = "all";
    state.catalogQuery = defaultCatalogQuery();
    updateCatalogSourceUI();
    fetchCatalog(state.catalogQuery);
    $("#catalog-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
  }

  function mapAudiusItem(item, host) {
    if (!item?.id || item.is_streamable === false) return null;
    const artwork = item.artwork?.["480x480"] || item.artwork?.["1000x1000"] || item.artwork?.["150x150"] || "";
    return {
      id: `aud-${item.id}`,
      trackId: `audius-${item.id}`,
      provider: "audius",
      title: item.title || "Без названия",
      artist: item.user?.name || "Audius",
      album: item.genre || item.mood || "Audius",
      genre: item.genre || item.mood || "",
      playCount: Number(item.play_count) || 0,
      cover: artwork || fallbackCover(item.title, item.user?.name),
      audio: `${host || AUDIUS_API}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=Lumen`,
      duration: Number(item.duration) || 0,
      format: "MP3",
      source: "audius",
      full: true,
      addedAt: Date.now(),
    };
  }

  function mapCatalogItem(item) {
    if (!item?.previewUrl || !item?.trackId) return null;
    const artwork = String(item.artworkUrl100 || item.artworkUrl60 || "")
      .replace(/^http:/i, "https:")
      .replace(/\/\d+x\d+(bb|sr)?\./, "/600x600bb.");
    return {
      id: `it-${item.trackId}`,
      trackId: item.trackId,
      provider: "apple",
      title: item.trackName || "Без названия",
      artist: item.artistName || "Неизвестный исполнитель",
      album: item.collectionName || "",
      cover: artwork || fallbackCover(item.trackName, item.artistName),
      audio: String(item.previewUrl).replace(/^http:/i, "https:"),
      duration: 30,
      format: "AAC",
      source: "catalog-preview",
      preview: true,
      addedAt: Date.now(),
    };
  }

  function ensureCatalog() {
    renderCatalog();
  }

  function resetCatalogSearch() {
    state.catalogQuery = "";
    state.catalogStatus = "idle";
    state.catalogItems = [];
    state.catalogGroups = {};
    state.catalogLoaded = new Set();
    state.catalogPending = new Set();
    const input = $("#catalog-search");
    if (input) input.value = "";
    $("#catalog-search-form")?.classList.remove("has-value");
    renderCatalog();
  }

  function renderArtist() {
    const title = $("#artist-title");
    if (title) title.textContent = state.artistName || "Артист";
    const art = $("#artist-art");
    const list = $("#artist-list");
    const stateNode = $("#artist-state");
    const sub = $("#artist-sub");
    const items = state.artistItems;
    if (state.artistStatus === "loading") {
      if (sub) sub.textContent = "Загружаю треки…";
      if (stateNode) {
        stateNode.hidden = false;
        stateNode.innerHTML = `<div class="state-card"><span class="state-card__icon">${icon("progress_activity")}</span><strong>Ищу треки</strong><p>Собираю всё, что есть у артиста.</p></div>`;
      }
      if (list) list.innerHTML = "";
      if (art) art.innerHTML = icon("person");
      return;
    }
    if (state.artistStatus === "error" || !items.length) {
      if (sub) sub.textContent = "Не удалось собрать треки";
      if (stateNode) {
        stateNode.hidden = false;
        stateNode.innerHTML = `<div class="state-card"><span class="state-card__icon">${icon("person_off")}</span><strong>Здесь пока пусто</strong><p>Попробуй открыть артиста из другой вкладки каталога.</p></div>`;
      }
      if (list) list.innerHTML = "";
      if (art) art.innerHTML = icon("person");
      return;
    }
    if (stateNode) stateNode.hidden = true;
    if (sub) {
      sub.textContent = `${items.length} ${plural(items.length, ["трек", "трека", "треков"])} · ${state.catalogSource === "books" ? "LibriVox" : state.catalogSource === "archive" ? "Internet Archive" : state.catalogSource === "audius" ? "Audius" : "все источники"}`;
    }
    if (art) art.innerHTML = coverMarkup(items[0].cover, items[0].title, state.artistName);
    if (list) list.innerHTML = items.map(catalogRowMarkup).join("");
  }

  async function openArtist(name) {
    const artistName = String(name || "").trim();
    if (!artistName) return;
    state.artistName = artistName;
    state.artistItems = [];
    state.artistStatus = "loading";
    const token = ++state.artistToken;
    renderArtist();
    openLayer("artist");
    if (!navigator.onLine) {
      state.artistStatus = "error";
      renderArtist();
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 22000);
    try {
      let items = [];
      if (state.catalogSource === "books") {
        items = await searchBooks(artistName, controller.signal);
      } else {
        const tasks = [];
        const wantsAudius = state.catalogSource === "all" || state.catalogSource === "audius";
        const wantsArchive = state.catalogSource === "all" || state.catalogSource === "archive";
        const target = artistName.toLocaleLowerCase("ru");
        const matchArtist = (entries) => {
          const matched = entries.filter((entry) => {
            const artist = String(entry.artist || "").toLocaleLowerCase("ru");
            return artist.includes(target) || target.includes(artist);
          });
          return matched.length >= 2 ? matched : entries;
        };
        if (wantsAudius) {
          tasks.push(fetchAudiusCatalog(artistName, controller.signal).then(matchArtist));
        } else {
          tasks.push(Promise.resolve([]));
        }
        if (wantsArchive) {
          tasks.push(searchArchiveMusic(artistName, controller.signal).then(matchArtist));
        } else {
          tasks.push(Promise.resolve([]));
        }
        const results = await Promise.allSettled(tasks);
        const audius = results[0].status === "fulfilled" ? results[0].value : [];
        const archive = results[1].status === "fulfilled" ? results[1].value : [];
        items = state.catalogSource === "all" ? interleaveCatalog(audius, archive) : (audius.length ? audius : archive);
      }
      if (token !== state.artistToken) return;
      state.artistItems = items.slice(0, 40);
      state.artistStatus = state.artistItems.length ? "ready" : "empty";
      renderArtist();
    } catch {
      if (token !== state.artistToken) return;
      state.artistStatus = "error";
      renderArtist();
    } finally {
      window.clearTimeout(timer);
    }
  }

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
      onProgress?.(total ? clamp((received / total) * 100, 0, 98) : clamp((received / 700000) * 100, 0, 90));
    }
    return new Blob(chunks, { type: response.headers.get("content-type") || "audio/mp4" });
  }

  async function fetchBlobWithTimeout(url, timeout = 28000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { cache: "no-store", signal: controller.signal });
      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      return await response.blob();
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function fetchAudioBlob(url, timeout = 28000) {
    try {
      const direct = await fetchBlobWithTimeout(url, timeout);
      if (direct.size) return direct;
    } catch {
      /* Signed SoundCloud CDN URLs allow CORS; proxies are the fallback. */
    }
    let lastError = null;
    for (const entry of proxyEntries(url)) {
      try {
        const blob = await fetchBlobWithTimeout(entry.url, timeout);
        if (!blob.size) throw new Error("empty-audio");
        return blob;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("download-failed");
  }

  async function fetchHlsPlaylist(url) {
    try {
      const text = await fetchTextWithTimeout(url, 20000);
      if (text.includes("#EXTM3U")) return text;
    } catch {
      /* try the proxy below */
    }
    return fetchProxied(url, { timeout: 20000 });
  }

  function hlsUri(value, base) {
    try {
      return new URL(value, base).toString();
    } catch {
      return value;
    }
  }

  function parseHlsMedia(playlist, base) {
    const lines = String(playlist || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (lines.some((line) => /^#EXT-X-KEY:(?!METHOD=NONE)/i.test(line))) {
      throw new Error("hls-protected");
    }
    const mapLine = lines.find((line) => /^#EXT-X-MAP:/i.test(line));
    const mapMatch = mapLine && /URI="([^"]+)"/i.exec(mapLine);
    const segments = lines
      .filter((line) => !line.startsWith("#"))
      .map((line) => hlsUri(line, base));
    if (!segments.length) throw new Error("hls-empty");
    return {
      init: mapMatch ? hlsUri(mapMatch[1], base) : "",
      segments,
    };
  }

  async function downloadHlsAudio(playlistUrl, onProgress) {
    let playlist = await fetchHlsPlaylist(playlistUrl);
    let base = playlistUrl;
    if (/#EXT-X-STREAM-INF/i.test(playlist)) {
      const lines = playlist.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      const variants = [];
      lines.forEach((line, index) => {
        if (!/^#EXT-X-STREAM-INF:/i.test(line)) return;
        const next = lines.slice(index + 1).find((entry) => entry && !entry.startsWith("#"));
        if (next) variants.push(hlsUri(next, base));
      });
      const variant = variants[variants.length - 1];
      if (!variant) throw new Error("hls-variant");
      base = variant;
      playlist = await fetchHlsPlaylist(variant);
    }
    const media = parseHlsMedia(playlist, base);
    const parts = [];
    if (media.init) parts.push(await fetchAudioBlob(media.init));
    let done = 0;
    let cursor = 0;
    const workers = Math.min(4, media.segments.length);
    await Promise.all(Array.from({ length: workers }, async () => {
      while (cursor < media.segments.length) {
        const index = cursor;
        cursor += 1;
        parts[index + (media.init ? 1 : 0)] = await fetchAudioBlob(media.segments[index]);
        done += 1;
        onProgress?.(Math.min(99, Math.round((done / media.segments.length) * 100)));
      }
    }));
    return new Blob(parts, { type: "audio/mp4" });
  }

  function updateCatalogDownloadProgress(trackId, progress) {
    const entry = state.catalogDownloads.get(trackId);
    if (entry) entry.progress = progress;
    const button = $(`[data-catalog-add="${trackId}"]`);
    if (button) button.style.setProperty("--progress", String(Math.round(progress)));
  }

  async function saveSoundCloudCatalogItem(item) {
    const existing = findSavedCatalog(item.trackId);
    if (existing) {
      playTrack(existing.id, { queue: visibleTracks().map((track) => track.id), autoplay: true, openPlayer: true });
      return;
    }
    if (state.catalogDownloads.has(item.trackId)) return;
    if (!navigator.onLine) {
      showToast("Для скачивания нужен интернет.", { icon: "wifi_off", error: true });
      return;
    }
    state.catalogDownloads.set(item.trackId, { progress: 1 });
    renderCatalog();
    try {
      showToast("Скачиваю полный трек SoundCloud…", { icon: "download", duration: 2400 });
      const client = SOUNDCLOUD_CLIENT_ID;
      const detail = await fetchProxied(
        `https://api-v2.soundcloud.com/tracks/${encodeURIComponent(item.scId)}?client_id=${client}`,
        {
          timeout: 16000,
          parse: (text) => JSON.parse(text),
          validate: (value) => value && Array.isArray(value.media?.transcodings),
        },
      );
      const transcodings = detail.media.transcodings || [];
      const progressive = transcodings.find((entry) => entry?.format?.protocol === "progressive");
      const hls = transcodings.find((entry) => entry?.format?.protocol === "hls");
      const chosen = progressive || hls;
      if (!chosen?.url) throw new Error("soundcloud-stream");
      const auth = detail.track_authorization ? encodeURIComponent(detail.track_authorization) : "";
      const resolved = await fetchProxied(
        `${chosen.url}?client_id=${client}${auth ? `&track_authorization=${auth}` : ""}`,
        {
          timeout: 16000,
          parse: (text) => JSON.parse(text),
          validate: (value) => value && typeof value.url === "string",
        },
      );
      let audioBlob;
      let format = "M4A";
      if (progressive) {
        audioBlob = await fetchAudioBlob(resolved.url);
        const mime = String(audioBlob.type || "");
        format = /mpeg|mp3/i.test(mime) ? "MP3" : /ogg|opus/i.test(mime) ? "OGG" : "M4A";
      } else {
        if (!window.Hls?.isSupported()) throw new Error("soundcloud-hls-unsupported");
        audioBlob = await downloadHlsAudio(resolved.url, (progress) => updateCatalogDownloadProgress(item.trackId, progress));
      }
      if (!audioBlob.size) throw new Error("empty-audio");
      let coverBlob = null;
      try {
        const coverResponse = await fetch(item.cover, { mode: "cors" });
        if (coverResponse.ok && /^image\//.test(coverResponse.headers.get("content-type") || "")) {
          coverBlob = await coverResponse.blob();
        }
      } catch {
        coverBlob = null;
      }
      const record = {
        id: `catalog-${item.trackId}`,
        storeId: String(item.trackId),
        provider: "soundcloud",
        title: item.title,
        artist: item.artist,
        album: item.album || "",
        genre: "",
        duration: Number(item.duration) || 0,
        format,
        source: "catalog",
        preview: false,
        book: false,
        size: audioBlob.size + (coverBlob?.size || 0),
        addedAt: Date.now(),
        audioBlob,
        coverBlob,
      };
      await A.db.put(record);
      const hydrated = hydrateRecord(record);
      if (hydrated) state.userTracks.unshift(hydrated);
      const before = state.externalTracks.length;
      state.externalTracks = state.externalTracks.filter(
        (track) => normalizeLink(track.url) !== normalizeLink(item.url),
      );
      if (state.externalTracks.length !== before) persistExternal();
      removeCatalogLink(item);
      state.catalogDownloads.delete(item.trackId);
      renderAll();
      renderCatalog();
      showToast(`«${item.title}» скачан и доступен офлайн`, { icon: "download_done" });
    } catch (error) {
      state.catalogDownloads.delete(item.trackId);
      renderCatalog();
      showToast(
        error?.message === "hls-protected"
          ? "SoundCloud защитил этот трек от скачивания. Его можно слушать онлайн."
          : "Не удалось скачать трек SoundCloud. Попробуй другой или послушай онлайн.",
        { icon: "error", error: true },
      );
    }
  }

  async function saveCatalogItem(trackId) {
    const item = state.catalogItems.find((entry) => String(entry.trackId) === String(trackId))
      || state.artistItems.find((entry) => String(entry.trackId) === String(trackId))
      || [...state.runtime.values()].find((entry) => String(entry.trackId) === String(trackId));
    if (!item) return;
    if (item.external) {
      if (item.provider === "soundcloud" && item.scId) {
        await saveSoundCloudCatalogItem(item);
        return;
      }
      addCatalogExternal(item.id);
      return;
    }
    const existing = findSavedCatalog(item.trackId);
    if (existing) {
      playTrack(existing.id, { queue: visibleTracks().map((track) => track.id), autoplay: true, openPlayer: true });
      return;
    }
    if (state.catalogDownloads.has(item.trackId)) return;
    if (!navigator.onLine) {
      showToast("Для сохранения нужен интернет.", { icon: "wifi_off", error: true });
      return;
    }
    const full = item.provider === "audius" || item.provider === "archive" || item.full;
    state.catalogDownloads.set(item.trackId, { progress: 0 });
    renderCatalog();
    try {
      const audioBlob = await fetchWithProgress(item.audio, (progress) => {
        const entry = state.catalogDownloads.get(item.trackId);
        if (entry) {
          entry.progress = progress;
          const button = $(`[data-catalog-add="${trackId}"]`);
          if (button) button.style.setProperty("--progress", String(Math.round(progress)));
        }
      });
      if (!audioBlob.size) throw new Error("Пустой аудиофайл");
      let coverBlob = null;
      try {
        const coverResponse = await fetch(item.cover, { mode: "cors" });
        if (coverResponse.ok && /^image\//.test(coverResponse.headers.get("content-type") || "")) {
          coverBlob = await coverResponse.blob();
        }
      } catch {
        coverBlob = null;
      }
      const mime = String(audioBlob.type || "");
      const format = /mpeg|mp3/i.test(mime) ? "MP3"
        : /ogg|opus/i.test(mime) ? "OGG"
          : /wav/i.test(mime) ? "WAV"
            : /flac/i.test(mime) ? "FLAC"
              : /mp4|m4a|aac/i.test(mime) ? "M4A"
                : (item.format || "MP3");
      const duration = full
        ? (Number(item.duration) || 0)
        : 30;
      const record = {
        id: `catalog-${item.trackId}`,
        storeId: String(item.trackId),
        provider: item.provider || "apple",
        title: item.title,
        artist: item.artist,
        album: item.album,
        genre: item.genre || "",
        duration,
        format,
        source: "catalog",
        preview: !full,
        book: Boolean(item.book),
        size: audioBlob.size + (coverBlob?.size || 0),
        addedAt: Date.now(),
        audioBlob,
        coverBlob,
      };
      await A.db.put(record);
      const hydrated = hydrateRecord(record);
      if (hydrated) state.userTracks.unshift(hydrated);
      removeCatalogLink(item);
      state.catalogDownloads.delete(item.trackId);
      renderAll();
      renderCatalog();
      showToast(
        full ? `«${item.title}» сохранён в фонотеку` : `Превью «${item.title}» сохранено`,
        { icon: "download_done" },
      );
    } catch (error) {
      state.catalogDownloads.delete(item.trackId);
      renderCatalog();
      showToast(
        error?.name === "TypeError"
          ? "Источник не разрешил скачивание. Попробуй другой трек."
          : full ? "Не удалось скачать трек. Проверь соединение." : "Не удалось сохранить превью. Проверь соединение.",
        { error: true },
      );
    }
  }

  /* --------------------------------- Import --------------------------------- */

  function updateImportProgress(processed, total, label, detail) {
    const progress = $("#import-progress");
    if (progress) progress.hidden = false;
    const labelNode = $("#import-label");
    const countNode = $("#import-count");
    const bar = $("#import-progress-bar");
    const detailNode = $("#import-detail");
    if (labelNode) labelNode.textContent = label;
    if (countNode) countNode.textContent = `${processed} / ${total}`;
    if (bar) bar.style.width = `${total ? (processed / total) * 100 : 0}%`;
    if (detailNode) detailNode.textContent = detail;
  }

  function openAddSheet(autoPick = false) {
    const progress = $("#import-progress");
    if (progress && !state.importing) progress.hidden = true;
    openLayer("add");
    if (autoPick) {
      window.setTimeout(() => $("#file-input")?.click(), 80);
    }
  }

  async function importFiles(fileList) {
    const files = [...fileList].filter((file) => file.size > 0);
    if (!files.length || state.importing) return;
    state.importing = true;
    openLayer("add");
    let imported = 0;
    let skipped = 0;
    let failed = 0;
    updateImportProgress(0, files.length, "Готовлю файлы…", "Метаданные и обложки читаются локально");

    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const position = index + 1;
      if (!isSupportedAudio(file)) {
        skipped += 1;
        updateImportProgress(position, files.length, "Пропускаю файл", `${file.name} · формат не поддерживается`);
        continue;
      }
      if (state.userTracks.some((track) => track.fileName === file.name && track.size === file.size)) {
        skipped += 1;
        updateImportProgress(position, files.length, "Уже в фонотеке", file.name);
        continue;
      }
      updateImportProgress(position, files.length, `Читаю «${file.name}»`, "Извлекаю теги и длительность");
      try {
        const metadata = await parseAudioFile(file);
        const probeUrl = URL.createObjectURL(file);
        const duration = await readAudioDuration(probeUrl);
        URL.revokeObjectURL(probeUrl);
        if (duration < 0) throw new Error("Unsupported audio");
        const record = {
          id: uid("local"),
          title: metadata.title,
          artist: metadata.artist,
          album: metadata.album,
          year: metadata.year || "",
          duration: duration || 0,
          format: formatOf(file),
          source: "local",
          size: file.size + (metadata.coverBlob?.size || 0),
          addedAt: Date.now() + index,
          audioBlob: file,
          coverBlob: metadata.coverBlob,
          fileName: file.name,
          mime: file.type || "",
        };
        await A.db.put(record);
        const hydrated = hydrateRecord(record);
        if (hydrated) state.userTracks.unshift(hydrated);
        imported += 1;
        updateImportProgress(
          position,
          files.length,
          `Добавлено: ${metadata.title}`,
          duration ? `${formatTime(duration)} · ${formatOf(file)}` : formatOf(file),
        );
      } catch {
        failed += 1;
        updateImportProgress(position, files.length, "Не удалось прочитать", `${file.name} · пропущен`);
      }
    }

    state.importing = false;
    if (imported > 0) {
      try { navigator.storage?.persist?.(); } catch { /* optional */ }
      renderAll();
      updateImportProgress(files.length, files.length, "Готово", `Добавлено: ${imported} · пропущено: ${skipped + failed}`);
      const words = plural(imported, ["трек", "трека", "треков"]);
      showToast(`В фонотеку добавлено ${imported} ${words}`, { icon: "library_add" });
      window.setTimeout(() => closeLayer("add"), 1100);
    } else {
      updateImportProgress(
        files.length,
        files.length,
        "Ничего не добавлено",
        skipped ? "Файлы уже есть или формат не поддерживается" : "Не удалось прочитать выбранные файлы",
      );
      showToast("Не удалось добавить файлы. Проверь формат.", { error: true });
    }
  }

  /* ----------------------------- Spotify / SoundCloud ----------------------- */

  function normalizeLink(value) {
    return String(value || "").trim().replace(/\/+$/, "").toLowerCase();
  }

  function shortHash(value) {
    let hash = 2166136261;
    const source = String(value || "");
    for (let index = 0; index < source.length; index += 1) {
      hash ^= source.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function slugTitle(value) {
    try {
      return decodeURIComponent(String(value || ""))
        .replace(/[-_+]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    } catch {
      return String(value || "");
    }
  }

  function parseSpotifyLink(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    const uri = raw.match(/^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)$/i);
    if (uri) {
      const kind = uri[1].toLowerCase();
      const id = uri[2];
      return {
        source: "spotify",
        kind,
        key: `${kind}-${id}`,
        url: `https://open.spotify.com/${kind}/${id}`,
      };
    }
    let url;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return null;
    }
    if (!/(^|\.)spotify\.com$/i.test(url.hostname)) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    const index = parts.findIndex((part) => ["track", "album", "playlist", "artist", "episode", "show"].includes(part));
    if (index < 0) return null;
    const kind = parts[index];
    const id = String(parts[index + 1] || "").split("?")[0];
    if (!/^[A-Za-z0-9]{10,}$/.test(id)) return null;
    return {
      source: "spotify",
      kind,
      key: `${kind}-${id}`,
      url: `https://open.spotify.com/${kind}/${id}`,
    };
  }

  function parseSoundCloudLink(value) {
    const raw = String(value || "").trim();
    if (!raw) return null;
    let url;
    try {
      url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return null;
    }
    if (!/(^|\.)soundcloud\.com$/i.test(url.hostname)) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (!parts.length) return null;
    const reserved = new Set([
      "search", "you", "stream", "discover", "charts", "upload", "settings",
      "notifications", "messages", "feed", "library", "likes", "popular", "tags", "people",
    ]);
    if (reserved.has(parts[0].toLowerCase())) return null;
    const short = url.hostname.startsWith("on.");
    const setIndex = parts.findIndex((part) => part === "sets");
    const artist = slugTitle(parts[0]);
    const title = short
      ? "Трек SoundCloud"
      : slugTitle(setIndex >= 0 ? parts[setIndex + 1] || parts[parts.length - 1] : parts[parts.length - 1]);
    const canonical = short ? url.href : `https://soundcloud.com/${parts.join("/")}`;
    return {
      source: "soundcloud",
      kind: setIndex >= 0 ? "playlist" : "track",
      key: short ? `short-${shortHash(canonical)}` : shortHash(parts.join("/")),
      url: canonical,
      title,
      artist,
      short,
    };
  }

  function parseExternalLink(value) {
    return parseSoundCloudLink(value);
  }

  function externalKindLabel(source, kind) {
    if (source === "soundcloud") return kind === "playlist" ? "СЕТ" : "ТРЕК";
    if (source === "youtube") return "ТРЕК";
    const labels = {
      track: "ТРЕК",
      album: "АЛЬБОМ",
      playlist: "ПЛЕЙЛИСТ",
      artist: "АРТИСТ",
      episode: "ЭПИЗОД",
      show: "ПОДКАСТ",
    };
    return labels[kind] || "ССЫЛКА";
  }

  function externalEmbedUrl(parsed) {
    if (parsed.source === "spotify") {
      return `https://open.spotify.com/embed/${parsed.kind}/${parsed.key.split("-").pop()}?utm_source=generator&theme=0`;
    }
    if (parsed.source === "youtube") {
      const videoId = String(parsed.videoId || parsed.key || "").replace(/^.*?([A-Za-z0-9_-]{11}).*$/, "$1");
      return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
    }
    const widget = new URL("https://w.soundcloud.com/player/");
    widget.searchParams.set("url", parsed.url);
    widget.searchParams.set("color", "#f0a878");
    widget.searchParams.set("auto_play", "false");
    widget.searchParams.set("hide_related", "true");
    widget.searchParams.set("show_comments", "false");
    widget.searchParams.set("show_user", "true");
    widget.searchParams.set("show_reposts", "false");
    widget.searchParams.set("show_teaser", "true");
    widget.searchParams.set("visual", "true");
    return widget.toString();
  }

  function externalTrackFromMeta(meta) {
    const rawDuration = Number(meta.duration) || 0;
    return {
      id: `ext-${meta.source}-${meta.key}`,
      title: String(meta.title || "Без названия").slice(0, 120),
      artist: String(meta.artist || EXTERNAL_SOURCES[meta.source].label).slice(0, 80),
      album: String(meta.album || ""),
      cover: String(meta.cover || ""),
      duration: rawDuration > 10000 ? Math.round(rawDuration / 1000) : rawDuration,
      format: EXTERNAL_SOURCES[meta.source].short,
      source: meta.source,
      external: true,
      scId: String(meta.scId || ""),
      videoId: String(meta.videoId || (meta.source === "youtube" ? meta.key : "") || ""),
      url: meta.url,
      embed: externalEmbedUrl(meta),
      kind: meta.kind,
      audio: String(meta.audio || ""),
      addedAt: Date.now(),
    };
  }

  async function fetchJson(url, timeout = 7000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function fetchExternalMeta(parsed) {
    if (parsed.source === "spotify") {
      const data = await fetchJson(`https://open.spotify.com/oembed?url=${encodeURIComponent(parsed.url)}`);
      const author = String(data.author_name || "").trim();
      return {
        title: String(data.title || "").trim() || parsed.title || "Без названия",
        artist: author && author.toLowerCase() !== "spotify" ? author : "",
        cover: String(data.thumbnail_url || ""),
      };
    }
    const data = await fetchJson(`https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(parsed.url)}`);
    return {
      title: String(data.title || "").trim() || parsed.title || "Без названия",
      artist: String(data.author_name || "").trim(),
      cover: String(data.thumbnail_url || ""),
    };
  }

  function updateLinkSourceUI() {
    const source = EXTERNAL_SOURCES[state.linkSource] ? state.linkSource : "spotify";
    $$("#link-sources [data-link-source]").forEach((button) => {
      const active = button.dataset.linkSource === source;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    const input = $("#link-url");
    if (input) input.placeholder = EXTERNAL_SOURCES[source].placeholder;
  }

  function renderLinkPreview(meta, status = "ready") {
    const preview = $("#link-preview");
    if (!preview) return;
    if (!meta) {
      preview.hidden = true;
      return;
    }
    preview.hidden = false;
    const title = meta.title || "Ссылка добавлена";
    const artist = meta.artist || (status === "loading" ? "Получаю данные…" : EXTERNAL_SOURCES[meta.source].label);
    const titleNode = $("#link-preview-title");
    if (titleNode) titleNode.textContent = title;
    const artistNode = $("#link-preview-artist");
    if (artistNode) artistNode.textContent = artist;
    const badge = $("#link-preview-badge");
    if (badge) badge.textContent = externalKindLabel(meta.source, meta.kind);
    const image = $("#link-preview-img");
    const iconNode = $("#link-preview-icon");
    if (image) {
      image.hidden = !meta.cover;
      if (meta.cover) image.src = meta.cover;
      else image.removeAttribute("src");
    }
    if (iconNode) {
      iconNode.hidden = Boolean(meta.cover);
      iconNode.textContent = meta.source === "spotify" ? "graphic_eq" : "queue_music";
    }
    const hint = $("#link-hint");
    if (hint) {
      hint.textContent = status === "loading"
        ? "Проверяю ссылку — обычно это занимает пару секунд."
        : status === "failed"
          ? "Сервис не ответил. Название и артиста можно вписать вручную."
          : "Ссылка распознана. Проверь название и артиста перед добавлением.";
    }
  }

  function fillLinkFields(meta, force = false) {
    if (!meta) return;
    if (!state.linkTouched || force) {
      const title = $("#link-title-input");
      const artist = $("#link-artist-input");
      if (title && (force || !title.value.trim())) title.value = meta.title || "";
      if (artist && (force || !artist.value.trim())) artist.value = meta.artist || "";
    }
  }

  async function previewExternalLink(value, options = {}) {
    const parsed = parseExternalLink(value);
    if (!parsed) {
      state.linkMeta = null;
      state.linkMetaToken += 1;
      renderLinkPreview(null);
      const hint = $("#link-hint");
      if (hint && String(value || "").trim()) {
        hint.textContent = "Не похоже на ссылку SoundCloud. Пример: https://soundcloud.com/artist/track";
      }
      return null;
    }

    state.linkSource = parsed.source;
    updateLinkSourceUI();
    const preliminary = { ...parsed, title: parsed.title || "", artist: parsed.artist || "", cover: "" };
    state.linkMeta = preliminary;
    renderLinkPreview(preliminary, "loading");
    fillLinkFields(preliminary, options.forceFields === true);

    const token = ++state.linkMetaToken;
    try {
      const meta = await fetchExternalMeta(parsed);
      if (token !== state.linkMetaToken) return state.linkMeta;
      state.linkMeta = { ...parsed, ...meta };
      renderLinkPreview(state.linkMeta);
      fillLinkFields(state.linkMeta, options.forceFields === true);
      return state.linkMeta;
    } catch {
      if (token !== state.linkMetaToken) return state.linkMeta;
      renderLinkPreview(preliminary, "failed");
      fillLinkFields(preliminary, options.forceFields === true);
      return preliminary;
    }
  }

  function resetLinkForm() {
    state.linkMeta = null;
    state.linkMetaToken += 1;
    state.linkTouched = false;
    $("#link-form")?.reset();
    const preview = $("#link-preview");
    if (preview) preview.hidden = true;
    const hint = $("#link-hint");
    if (hint) hint.textContent = "Вставь ссылку — название и обложку попробуем подтянуть автоматически.";
    updateLinkSourceUI();
  }

  function openLinkSheet() {
    openLayer("link");
    updateLinkSourceUI();
    window.setTimeout(() => $("#link-url")?.focus(), 160);
  }

  function openWebPlayer(track) {
    if (!track?.embed) {
      showToast("У этого трека нет встроенного плеера.", { icon: "error", error: true });
      return;
    }
    state.webplayerTrackId = track.id;
    const source = EXTERNAL_SOURCES[track.source];
    const sourceNode = $("#webplayer-source");
    if (sourceNode) {
      sourceNode.textContent = track.source === "youtube" && track.kind === "video"
        ? "Клип · YouTube Music"
        : source?.label || "Сервис";
    }
    const title = $("#webplayer-title");
    if (title) title.textContent = track.title;
    const artist = $("#webplayer-artist");
    if (artist) artist.textContent = track.artist;
    const frame = $("#webplayer-frame");
    if (frame) frame.src = track.embed;
    const original = $("#webplayer-original");
    if (original) original.href = track.url;
    const note = $("#webplayer-note");
    if (note) {
      note.textContent = track.source === "youtube"
        ? "Официальный плеер YouTube. Если видео недоступно в этой сети, нажми «Найти в SoundCloud» — полная версия откроется в Lumen."
        : track.source === "soundcloud"
          ? "Официальный плеер SoundCloud. Lumen хранит только ссылку и название."
          : "Spotify недоступен в этом регионе без VPN. Нажми «Найти в SoundCloud» — полная версия откроется в Lumen.";
    }
    const find = $("#webplayer-find");
    if (find) {
      const offered = (track.source === "youtube" || track.source === "spotify") && !track.fullTrackSource;
      find.hidden = !offered;
      find.textContent = "Найти в SoundCloud";
    }
    openLayer("webplayer");
  }

  function stopWebPlayer() {
    const frame = $("#webplayer-frame");
    if (frame && frame.getAttribute("src")) frame.src = "about:blank";
  }

  async function submitExternalLink(event) {
    event?.preventDefault?.();
    if (state.linkBusy) return;
    const input = $("#link-url");
    const raw = String(input?.value || "").trim();
    let meta = parseExternalLink(raw);
    if (!meta) {
      showToast("Вставь ссылку SoundCloud.", { icon: "error", error: true });
      input?.focus();
      return;
    }
    state.linkBusy = true;
    const submit = $("#link-submit");
    if (submit) submit.disabled = true;
    try {
      meta = await previewExternalLink(raw, { forceFields: false });
      if (!meta) throw new Error("Unsupported link");
      const titleInput = $("#link-title-input");
      const artistInput = $("#link-artist-input");
      const title = String(titleInput?.value || "").trim() || meta.title || "Без названия";
      const artist = String(artistInput?.value || "").trim() || meta.artist || EXTERNAL_SOURCES[meta.source].label;
      const existing = state.externalTracks.find((track) => normalizeLink(track.url) === normalizeLink(meta.url));
      if (existing) {
        closeLayer("link");
        openWebPlayer(existing);
        showToast("Этот трек уже есть в медиатеке.", { icon: "check_circle" });
        return;
      }
      const track = externalTrackFromMeta({ ...meta, title, artist });
      state.externalTracks.unshift(track);
      persistExternal();
      renderAll();
      closeLayer("link");
      resetLinkForm();
      showToast("Трек добавлен в медиатеку", { icon: "playlist_add_check" });
      window.setTimeout(() => openWebPlayer(track), 180);
    } catch {
      const fallback = parseExternalLink(raw);
      if (!fallback) {
        showToast("Не удалось разобрать ссылку.", { icon: "error", error: true });
        return;
      }
      const title = String($("#link-title-input")?.value || "").trim() || fallback.title || "Без названия";
      const artist = String($("#link-artist-input")?.value || "").trim() || fallback.artist || EXTERNAL_SOURCES[fallback.source].label;
      const track = externalTrackFromMeta({ ...fallback, title, artist });
      state.externalTracks.unshift(track);
      persistExternal();
      renderAll();
      closeLayer("link");
      resetLinkForm();
      showToast("Ссылка добавлена. Название можно изменить позже.", { icon: "playlist_add_check" });
    } finally {
      state.linkBusy = false;
      if (submit) submit.disabled = false;
    }
  }

  /* ------------------------------ Online search ----------------------------- */

  function readSpotifyTokenCache() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(SPOTIFY_TOKEN_CACHE) || "null");
      if (cached && typeof cached.token === "string" && Number(cached.expires) > Date.now() + 60000) {
        return cached;
      }
    } catch {
      /* storage may be unavailable */
    }
    return null;
  }

  function writeSpotifyTokenCache(token, expires) {
    try {
      sessionStorage.setItem(SPOTIFY_TOKEN_CACHE, JSON.stringify({ token, expires }));
    } catch {
      /* storage may be unavailable */
    }
  }

  async function fetchTextWithTimeout(url, timeout = 15000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { cache: "no-store", signal: controller.signal });
      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      return await response.text();
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function fetchJsonWithTimeout(url, options = {}, timeout = 15000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { cache: "no-store", ...options, signal: controller.signal });
      if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      return await response.json();
    } finally {
      window.clearTimeout(timer);
    }
  }

  function nativeProxyBase() {
    try {
      const bridge = window.LumenNative;
      if (bridge && typeof bridge.proxyBase === "function") {
        return String(bridge.proxyBase() || "");
      }
      if (typeof window.LumenProxyBase === "string" && window.LumenProxyBase) {
        return window.LumenProxyBase;
      }
      if (window.chrome?.webview) return "https://lumen.local/__proxy?url=";
    } catch {
      /* Bridge is optional: the browser build uses public proxies. */
    }
    return "";
  }

  function needsNativeProxy(url) {
    try {
      return NATIVE_PROXY_HOSTS.has(new URL(url).hostname.toLowerCase());
    } catch {
      return false;
    }
  }

  /* Resolve a media URL that needs CORS through the native (or dev) proxy.
     Used by hls.js so SoundCloud HLS playlists and segments can be read
     inside the WebView, where the CDN response has no CORS headers. */
  function mediaProxyUrl(url) {
    if (!needsNativeProxy(url)) return url;
    const native = nativeProxyBase();
    if (native) return `${native}${encodeURIComponent(url)}`;
    if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
      return `http://127.0.0.1:8899/?url=${encodeURIComponent(url)}`;
    }
    return url;
  }

  function proxyEntries(url) {
    const encoded = encodeURIComponent(url);
    const native = nativeProxyBase();
    if (native && needsNativeProxy(url)) {
      // The packaged app has its own loopback proxy. Do not race it against
      // dead public proxies or the dev-only port: on a phone that made search
      // report only Internet Archive results.
      return [{ id: "native", url: `${native}${encoded}` }];
    }
    const entries = [];
    // A local dev proxy only exists while developing in a browser; it is
    // harmless in a packaged build because the request simply fails fast.
    if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
      entries.push({ id: "dev", url: `http://127.0.0.1:8899/?url=${encoded}` });
    }
    PUBLIC_PROXIES.forEach((proxy) => entries.push({ id: proxy.id, url: proxy.build(url) }));
    const preferred = String(state.proxyPref || "");
    if (preferred) {
      const index = entries.findIndex((entry) => entry.id === preferred);
      if (index > 0) entries.unshift(entries.splice(index, 1)[0]);
    }
    return entries;
  }

  function rememberProxy(id) {
    if (!id || state.proxyPref === id) return;
    state.proxyPref = id;
    writePlain(PROXY_PREF_STORAGE, id);
  }

  async function fetchProxied(url, options = {}) {
    const { timeout = 12000, parse, validate } = options;
    const attempt = async (entry) => {
      const text = await fetchTextWithTimeout(entry.url, timeout);
      const value = parse ? parse(text) : text;
      if (validate && !validate(value)) throw new Error("proxy-invalid");
      return value;
    };
    const entries = proxyEntries(url);
    // The proxy that worked last time goes first: one request, no waiting.
    const preferred = entries.find((entry) => entry.id === state.proxyPref);
    if (preferred) {
      try {
        const value = await attempt(preferred);
        rememberProxy(preferred.id);
        return value;
      } catch {
        /* fall through to the parallel race */
      }
    }
    // Fresh session: race every proxy at once and keep the first useful answer.
    let lastError = null;
    const value = await new Promise((resolve, reject) => {
      let settled = false;
      let pending = entries.length;
      entries.forEach((entry) => {
        attempt(entry).then((result) => {
          if (settled) return;
          settled = true;
          resolve({ result, entry });
        }).catch((error) => {
          lastError = error;
          pending -= 1;
          if (!pending && !settled) {
            settled = true;
            reject(lastError || new Error("proxy-unavailable"));
          }
        });
      });
    });
    rememberProxy(value.entry.id);
    return value.result;
  }

  function proxied(url) {
    return `${ONLINE_PROXY}${encodeURIComponent(url)}`;
  }

  async function getSpotifyToken(force = false) {
    const now = Date.now();
    if (!force && state.onlineToken && state.onlineTokenExpires > now + 60000) {
      return state.onlineToken;
    }
    if (!force) {
      const cached = readSpotifyTokenCache();
      if (cached) {
        state.onlineToken = cached.token;
        state.onlineTokenExpires = cached.expires;
        return cached.token;
      }
    }
    const html = await fetchProxied(SPOTIFY_BOOTSTRAP_EMBED, {
      timeout: 14000,
      validate: (text) => /"accessToken":"[^"]+"/.test(text),
    });
    const tokenMatch = /"accessToken":"([^"]+)"/.exec(html);
    if (!tokenMatch) throw new Error("spotify-token");
    const expiresMatch = /"accessTokenExpirationTimestampMs":(\d+)/.exec(html);
    const expires = Number(expiresMatch?.[1]) || now + 1800000;
    state.onlineToken = tokenMatch[1];
    state.onlineTokenExpires = expires;
    writeSpotifyTokenCache(state.onlineToken, expires);
    return state.onlineToken;
  }

  async function searchSpotifyOnline(query, retry = true, limit = 50) {
    const token = await getSpotifyToken();
    let data;
    try {
      data = await fetchJsonWithTimeout(
        `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${Math.min(limit, 50)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
    } catch (error) {
      if (error.status === 401 && retry) {
        state.onlineToken = "";
        state.onlineTokenExpires = 0;
        try {
          sessionStorage.removeItem(SPOTIFY_TOKEN_CACHE);
        } catch {
          /* optional */
        }
        return searchSpotifyOnline(query, false, limit);
      }
      throw error;
    }
    const items = Array.isArray(data?.tracks?.items) ? data.tracks.items : [];
    return items
      .filter((item) => item && item.id && item.name)
      .map((item) => ({
        source: "spotify",
        kind: "track",
        key: item.id,
        title: item.name,
        artist: (item.artists || []).map((artist) => artist.name).filter(Boolean).join(", "),
        album: item.album?.name || "",
        cover: item.album?.images?.[0]?.url || item.album?.images?.[1]?.url || "",
        duration: Number(item.duration_ms) || 0,
        url: item.external_urls?.spotify || `https://open.spotify.com/track/${item.id}`,
      }));
  }

  async function searchSoundCloudOnline(query, limit = CATALOG_PAGE_SIZE) {
    const endpoint = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(query)}&client_id=${SOUNDCLOUD_CLIENT_ID}&limit=${Math.min(Math.max(limit, 25), CATALOG_MAX_LIMIT)}&linked_partitioning=1`;
    const data = await fetchProxied(endpoint, {
      timeout: 20000,
      parse: (text) => {
        try {
          return JSON.parse(text);
        } catch {
          throw new Error("soundcloud-response");
        }
      },
      validate: (value) => value && Array.isArray(value.collection),
    });
    const items = Array.isArray(data?.collection) ? data.collection : [];
    return items
      .filter((item) => item && item.permalink_url && item.title)
      .map((item) => ({
        source: "soundcloud",
        kind: "track",
        key: String(item.id || item.permalink_url),
        scId: String(item.id || ""),
        title: item.title,
        artist: item.user?.username || "SoundCloud",
        album: item.genre || "",
        cover: String(item.artwork_url || item.user?.avatar_url || "").replace(/-large\./, "-t500x500."),
        duration: Number(item.duration) || 0,
        url: item.permalink_url,
      }));
  }

  function decodeJsString(value) {
    const source = String(value || "");
    let output = "";
    for (let index = 0; index < source.length; index += 1) {
      const char = source[index];
      if (char !== "\\") {
        output += char;
        continue;
      }
      index += 1;
      if (index >= source.length) break;
      const escape = source[index];
      if (escape === "x") {
        output += String.fromCharCode(parseInt(source.slice(index + 1, index + 3), 16) || 0);
        index += 2;
      } else if (escape === "u") {
        output += String.fromCharCode(parseInt(source.slice(index + 1, index + 5), 16) || 0);
        index += 4;
      } else {
        const mapped = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", 0: "\0" };
        output += Object.prototype.hasOwnProperty.call(mapped, escape) ? mapped[escape] : escape;
      }
    }
    return output;
  }

  function deepCollect(node, predicate, found = []) {
    if (Array.isArray(node)) {
      node.forEach((entry) => deepCollect(entry, predicate, found));
      return found;
    }
    if (!node || typeof node !== "object") return found;
    if (predicate(node)) found.push(node);
    Object.values(node).forEach((entry) => deepCollect(entry, predicate, found));
    return found;
  }

  function textFromRuns(value) {
    return (value?.runs || []).map((run) => run?.text || "").join("").trim();
  }

  function youTubeArtistFromLabel(label, title) {
    let text = String(label || "").trim();
    if (!text) return "";
    text = text.replace(/\s+[–—]\s+.*$/, "").trim();
    const cleanTitle = String(title || "").trim();
    if (cleanTitle && text.startsWith(cleanTitle)) {
      text = text.slice(cleanTitle.length).replace(/^\s*[-–—]\s*/, "").trim();
    }
    return text && text !== cleanTitle ? text : "";
  }

  function parseYouTubeMusicHtml(html) {
    const text = String(html || "");
    let index = text.indexOf("initialData.push({path: '/search'");
    if (index < 0) index = text.indexOf('initialData.push({path: "\\/search"');
    if (index < 0) index = text.indexOf("initialData.push({path: '\\/search'");
    if (index < 0) return [];
    const chunk = text.slice(index, index + 2500000);
    const match = /data: '((?:[^'\\]|\\.)*)'/.exec(chunk);
    if (!match) return [];
    let data;
    try {
      data = JSON.parse(decodeJsString(match[1]));
    } catch {
      return [];
    }
    const renderers = deepCollect(
      data,
      (node) => Boolean(node.musicResponsiveListItemRenderer),
    ).map((node) => node.musicResponsiveListItemRenderer);
    const seen = new Set();
    const items = [];
    renderers.forEach((renderer) => {
      const title = textFromRuns(renderer?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
      if (!title) return;
      const subtitle = (renderer?.flexColumns || [])
        .slice(1)
        .map((column) => textFromRuns(column?.musicResponsiveListItemFlexColumnRenderer?.text))
        .filter(Boolean)
        .join(" • ");
      const fixed = (renderer?.fixedColumns || [])
        .map((column) => textFromRuns(column?.musicResponsiveListItemFixedColumnRenderer?.text))
        .find(Boolean) || "";
      const kindPart = subtitle
        .split("•")
        .map((part) => part.trim())
        .find((part) => /^(видео|video|клип|clip|композиция|song|песня|трек)$/i.test(part)) || "";
      const videoType = deepCollect(renderer, (node) => typeof node.musicVideoType === "string")
        .map((node) => node.musicVideoType)
        .find(Boolean) || "";
      const isVideo = /^(видео|video|клип|clip)$/i.test(kindPart)
        || /MUSIC_VIDEO_TYPE_(OMV|UGC|PROMOTED)/.test(videoType);
      const durationText = /\d{1,2}:\d{2}(?::\d{2})?/.exec(subtitle) || /\d{1,2}:\d{2}(?::\d{2})?/.exec(fixed);
      let duration = 0;
      if (durationText) {
        const parts = durationText[0].split(":").map(Number);
        duration = parts.length === 3
          ? parts[0] * 3600 + parts[1] * 60 + parts[2]
          : parts[0] * 60 + parts[1];
      }
      const videoId = deepCollect(renderer, (node) => typeof node.videoId === "string" && node.videoId.length === 11)
        .map((node) => node.videoId)
        .find(Boolean);
      if (!videoId || seen.has(videoId)) return;
      seen.add(videoId);
      const thumbnails = deepCollect(renderer, (node) => Array.isArray(node.thumbnails))
        .flatMap((node) => node.thumbnails)
        .filter((thumb) => thumb && typeof thumb.url === "string");
      thumbnails.sort((a, b) => (Number(b.width) || 0) - (Number(a.width) || 0));
      const cover = thumbnails[0]?.url || "";
      const artistRun = deepCollect(renderer, (node) => Array.isArray(node.runs)
        && node.runs.some((run) => run?.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
          ?.browseEndpointContextMusicConfig?.pageType === "MUSIC_PAGE_TYPE_ARTIST"))
        .flatMap((node) => node.runs)
        .filter((run) => run?.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs
          ?.browseEndpointContextMusicConfig?.pageType === "MUSIC_PAGE_TYPE_ARTIST")
        .map((run) => String(run?.text || "").trim())
        .find(Boolean) || "";
      const labelArtist = deepCollect(renderer, (node) => typeof node.accessibilityPlayData?.accessibilityData?.label === "string")
        .map((node) => youTubeArtistFromLabel(node.accessibilityPlayData.accessibilityData.label, title))
        .find(Boolean) || "";
      const artistPart = subtitle
        .split("•")
        .map((part) => part.trim())
        .filter(Boolean)
        .find((part) => !/^(композиция|видео|song|video|песня|трек|альбом|album|single|ep)$/i.test(part)
          && !/^\d{1,2}:\d{2}/.test(part)
          && !/^(19|20)\d{2}$/.test(part)
          && !/(просмотр|views|подписчик|subscribers|млн|тыс|million|billion)/i.test(part));
      items.push({
        source: "youtube",
        kind: isVideo ? "video" : "track",
        key: videoId,
        videoId,
        title,
        artist: artistRun || labelArtist || artistPart || "YouTube Music",
        album: "YouTube Music",
        cover,
        duration,
        url: `https://music.youtube.com/watch?v=${videoId}`,
      });
    });
    return items;
  }

  function youTubeDurationSeconds(text) {
    const match = /\d{1,2}:\d{2}(?::\d{2})?/.exec(String(text || ""));
    if (!match) return 0;
    const parts = match[0].split(":").map(Number);
    return parts.length === 3
      ? parts[0] * 3600 + parts[1] * 60 + parts[2]
      : parts[0] * 60 + parts[1];
  }

  function cleanYouTubeClipTitle(rawTitle, owner) {
    let title = String(rawTitle || "").trim();
    let artist = String(owner || "").trim();
    const dash = /^(.{2,80}?)\s+[-–—]\s+(.+)$/.exec(title);
    if (dash) {
      const prefix = dash[1].trim();
      const rest = dash[2].trim();
      if (prefix) artist = prefix;
      if (rest) title = rest;
    }
    title = title
      .replace(/\s*[\(\[](?:official\s+)?(?:music\s+)?video[^)\]]*[\)\]]/gi, " ")
      .replace(/\s*[\(\[](?:official\s+)?(?:music\s+)?clip[^)\]]*[\)\]]/gi, " ")
      .replace(/\s*[\(\[](?:official\s+)?audio[^)\]]*[\)\]]/gi, " ")
      .replace(/\s*[\(\[]m\/v[\)\]]/gi, " ")
      .replace(/\s*[\(\[](?:official\s+)?version[^)\]]*[\)\]]/gi, " ")
      .replace(/\s*\|\s*official\s+(?:music\s+)?video\s*/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { title: title || String(rawTitle || "").trim(), artist };
  }

  function parseYouTubeVideoHtml(html) {
    const text = String(html || "");
    const match = /ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/.exec(text);
    if (!match) return [];
    let data;
    try {
      data = JSON.parse(match[1]);
    } catch {
      return [];
    }
    const renderers = deepCollect(data, (node) => Boolean(node.videoRenderer))
      .map((node) => node.videoRenderer);
    const seen = new Set();
    const items = [];
    for (const renderer of renderers) {
      const videoId = String(renderer?.videoId || "");
      if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || seen.has(videoId)) continue;
      const rawTitle = textFromRuns(renderer.title) || String(renderer.title?.simpleText || "").trim();
      const owner = textFromRuns(renderer.ownerText) || textFromRuns(renderer.longBylineText) || "YouTube";
      if (!rawTitle) continue;
      const badges = (renderer.badges || [])
        .map((badge) => textFromRuns(badge?.metadataBadgeRenderer?.label)
          || String(badge?.metadataBadgeRenderer?.label || ""))
        .join(" ")
        .toUpperCase();
      if (/LIVE|SHORTS|UPCOMING/.test(badges)) continue;
      const duration = youTubeDurationSeconds(renderer.lengthText?.simpleText || textFromRuns(renderer.lengthText));
      if (!duration || duration > 15 * 60) continue;
      const raw = `${rawTitle} ${owner}`;
      if (/(official\s+audio|lyric|lyrics|full album|playlist|compilation|reaction|interview|making of|behind the scenes|прямой эфир|подкаст)/i.test(raw)) continue;
      if (!/(official\s+(music\s+)?video|music\s+video|official\s+version|клип|m\/v)/i.test(rawTitle)) continue;
      const cleaned = cleanYouTubeClipTitle(rawTitle, owner);
      if (!cleaned.title) continue;
      const thumbs = renderer.thumbnail?.thumbnails || [];
      const cover = [...thumbs].sort((a, b) => (Number(b.width) || 0) - (Number(a.width) || 0))[0]?.url
        || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      seen.add(videoId);
      items.push({
        source: "youtube",
        kind: "video",
        key: videoId,
        videoId,
        title: cleaned.title,
        artist: cleaned.artist || owner,
        album: "YouTube",
        cover,
        duration,
        url: `https://music.youtube.com/watch?v=${videoId}`,
      });
      if (items.length >= YOUTUBE_CLIP_LIMIT) break;
    }
    return items;
  }

  function parseYouTubeClipReaderText(markdown) {
    const text = String(markdown || "");
    const pattern = /^###\s+\[([^\]]{1,200})\]\((https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})[^)]*)\)/gm;
    const seen = new Set();
    const items = [];
    let match;
    while ((match = pattern.exec(text))) {
      const rawTitle = match[1].trim();
      const videoId = match[3];
      if (!rawTitle || seen.has(videoId)) continue;
      if (!/(official\s+(music\s+)?video|music\s+video|official\s+version|клип|m\/v)/i.test(rawTitle)) continue;
      if (/(official\s+audio|lyric|lyrics|full album|playlist|compilation|reaction|interview|making of|behind the scenes|прямой эфир|подкаст)/i.test(rawTitle)) continue;
      const after = text.slice(pattern.lastIndex, pattern.lastIndex + 900);
      const channel = /\[([^\]]+)\]\(https:\/\/www\.youtube\.com\/(?:channel|@)[^)]*\)/.exec(after);
      const owner = channel ? channel[1].trim() : "YouTube";
      const cleaned = cleanYouTubeClipTitle(rawTitle, owner);
      seen.add(videoId);
      items.push({
        source: "youtube",
        kind: "video",
        key: videoId,
        videoId,
        title: cleaned.title,
        artist: cleaned.artist || owner,
        album: "YouTube",
        cover: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: youTubeDurationSeconds(rawTitle),
        url: `https://music.youtube.com/watch?v=${videoId}`,
      });
      if (items.length >= YOUTUBE_CLIP_LIMIT) break;
    }
    return items;
  }

  function parseYouTubeReaderText(markdown) {
    const text = String(markdown || "");
    const linkPattern = /\[([^\]\n]{1,200})\]\((https:\/\/music\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})[^)]*)\)/g;
    const items = [];
    const seen = new Set();
    let match;
    while ((match = linkPattern.exec(text))) {
      const title = match[1].trim();
      const videoId = match[3];
      if (!title || seen.has(videoId)) continue;
      const after = text.slice(linkPattern.lastIndex, linkPattern.lastIndex + 320);
      const paragraphs = after.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).slice(0, 3);
      const artistMatch = paragraphs
        .map((part) => /(?:Song|Video|Песня|Видео|Композиция|Клип)\s*•\s*\[([^\]]+)\]/.exec(part)
          || /•\s*\[([^\]]+)\]/.exec(part))
        .find(Boolean);
      const artist = artistMatch ? artistMatch[1].trim() : "";
      const isVideo = paragraphs.some((part) => /(?:^|\n)\s*(?:\*\*)?(?:Video|Видео|Клип)(?:\*\*)?\s*•/.test(part))
        || /(?:^|\n)\s*(?:\*\*)?(?:Video|Видео|Клип)(?:\*\*)?\s*•/.test(after);
      const before = text.slice(Math.max(0, match.index - 420), match.index);
      const images = [...before.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g)];
      const cover = images.length ? images[images.length - 1][1] : "";
      seen.add(videoId);
      items.push({
        source: "youtube",
        kind: isVideo ? "video" : "track",
        key: videoId,
        videoId,
        title,
        artist: artist || "YouTube Music",
        album: "YouTube Music",
        cover,
        duration: 0,
        url: `https://music.youtube.com/watch?v=${videoId}`,
      });
    }
    return items;
  }

  function youtubeResultKey(item) {
    const clean = (value) => String(value || "")
      .toLocaleLowerCase("ru")
      .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
      .replace(/\b(feat|ft|featuring|prod|remix|remaster(ed)?|version|official|video|клип|премьера)\b/gi, " ")
      .replace(/[^a-zа-яё0-9]+/gi, "");
    const title = clean(item?.title);
    const artist = clean(item?.artist);
    if (!title) return "";
    return artist && artist !== "youtubemusic" ? `${title}|${artist}` : title;
  }

  function mergeYouTubeSearchResults(songs, videos) {
    const videoKeys = new Set(
      videos.map(youtubeResultKey).filter(Boolean),
    );
    const entries = [];
    videos.forEach((item, index) => entries.push({ item, index, video: true }));
    songs.forEach((item, index) => {
      const key = youtubeResultKey(item);
      if (key && videoKeys.has(key)) return;
      entries.push({ item, index, video: false });
    });
    entries.sort((a, b) => a.index - b.index || Number(b.video) - Number(a.video));
    const merged = [];
    const seen = new Set();
    entries.forEach(({ item }) => {
      if (!item?.videoId || seen.has(item.videoId)) return;
      seen.add(item.videoId);
      merged.push(item);
    });
    return merged;
  }

  async function fetchYouTubeMusicHtmlList(searchBase, query) {
    const url = `${searchBase}${encodeURIComponent(query)}`;
    const native = nativeProxyBase();
    if (native) {
      try {
        const html = await fetchTextWithTimeout(`${native}${encodeURIComponent(url)}`, 14000);
        const items = parseYouTubeMusicHtml(html);
        if (items.length) return items;
      } catch {
        /* Native proxy may not allow YouTube yet; reader fallback is next. */
      }
    }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await fetchProxied(url, {
          timeout: 16000,
          parse: parseYouTubeMusicHtml,
          validate: (value) => Array.isArray(value) && value.length > 0,
        });
      } catch {
        // YouTube Music occasionally drops the first request; one retry is enough.
      }
    }
    throw new Error("youtube-music-unavailable");
  }

  async function fetchYouTubeClipList(query) {
    const url = `${YOUTUBE_SEARCH}${encodeURIComponent(`${query} official video`)}`;
    const native = nativeProxyBase();
    if (native) {
      try {
        const html = await fetchTextWithTimeout(`${native}${encodeURIComponent(url)}`, 18000);
        return parseYouTubeVideoHtml(html);
      } catch {
        /* Public proxies are the last resort. */
      }
    }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await fetchProxied(url, {
          timeout: 20000,
          parse: parseYouTubeVideoHtml,
          validate: (value) => Array.isArray(value) && value.length > 0,
        });
      } catch {
        // One retry covers dropped connections.
      }
    }
    return [];
  }

  async function fetchYouTubeReaderList(searchBase, query) {
    const url = `https://r.jina.ai/http://${searchBase.replace(/^https?:\/\//, "")}${encodeURIComponent(query)}`;
    const markdown = await fetchTextWithTimeout(url, 24000);
    return parseYouTubeReaderText(markdown);
  }

  async function fetchYouTubeReaderClips(query) {
    const url = `https://r.jina.ai/http://www.youtube.com/results?search_query=${encodeURIComponent(`${query} official video`)}`;
    const markdown = await fetchTextWithTimeout(url, 24000);
    return parseYouTubeClipReaderText(markdown);
  }

  async function searchYouTubeMusicReader(query) {
    const lists = await Promise.allSettled([
      fetchYouTubeReaderList(YOUTUBE_MUSIC_SEARCH, query),
      fetchYouTubeReaderClips(query),
    ]);
    const songs = lists[0].status === "fulfilled" ? lists[0].value : [];
    const videos = lists[1].status === "fulfilled" ? lists[1].value : [];
    if (!songs.length && !videos.length) throw new Error("youtube-reader-empty");
    return mergeYouTubeSearchResults(songs, videos);
  }

  async function searchYouTubeMusicUncached(query) {
    const lists = await Promise.all([
      settleCatalog(fetchYouTubeMusicHtmlList(YOUTUBE_MUSIC_SEARCH, query), 8000),
      settleCatalog(fetchYouTubeClipList(query), 8000),
    ]);
    const songs = lists[0].status === "fulfilled" ? lists[0].value : [];
    const videos = lists[1].status === "fulfilled" ? lists[1].value : [];
    if (songs.length || videos.length) return mergeYouTubeSearchResults(songs, videos);
    const reader = await settleCatalog(searchYouTubeMusicReader(query), 15000);
    if (reader.status === "fulfilled") return reader.value;
    throw new Error("youtube-empty");
  }

  function searchYouTubeMusic(query) {
    const key = String(query || "").trim().toLocaleLowerCase("ru");
    const cached = youtubeSearchCache.get(key);
    if (cached && Date.now() - cached.at < 300000) return cached.promise;
    const promise = searchYouTubeMusicUncached(query)
      .then((items) => {
        youtubeSearchCache.set(key, { at: Date.now(), promise: Promise.resolve(items) });
        return items;
      })
      .catch((error) => {
        youtubeSearchCache.delete(key);
        throw error;
      });
    youtubeSearchCache.set(key, { at: Date.now(), promise });
    return promise;
  }

  async function probeHlsAvailability(playlistUrl, timeout = 3000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const playlistResponse = await fetch(mediaProxyUrl(playlistUrl), { signal: controller.signal });
      if (!playlistResponse.ok) throw new Error(`soundcloud-playlist-${playlistResponse.status}`);
      const playlist = await playlistResponse.text();
      const media = parseHlsMedia(playlist, playlistUrl);
      if (!media.segments.length) throw new Error("hls-empty");
      const response = await fetch(mediaProxyUrl(media.segments[0]), {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`soundcloud-cdn-${response.status}`);
      await response.arrayBuffer();
      return true;
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function resolveSoundCloudStream(track) {
    if (!track?.scId) throw new Error("soundcloud-id");
    const client = SOUNDCLOUD_CLIENT_ID;
    const detail = await fetchProxied(
      `https://api-v2.soundcloud.com/tracks/${encodeURIComponent(track.scId)}?client_id=${client}`,
      {
        timeout: 14000,
        parse: (text) => JSON.parse(text),
        validate: (value) => value && Array.isArray(value.media?.transcodings),
      },
    );
    const transcodings = detail.media.transcodings || [];
    const progressive = transcodings.find((item) => item?.format?.protocol === "progressive");
    const hls = transcodings.find((item) => item?.format?.protocol === "hls");
    const chosen = progressive || hls;
    if (!chosen?.url) throw new Error("soundcloud-stream");
    if (!progressive && !window.Hls?.isSupported()) throw new Error("soundcloud-hls-unsupported");
    const auth = detail.track_authorization ? encodeURIComponent(detail.track_authorization) : "";
    const resolved = await fetchProxied(
      `${chosen.url}?client_id=${client}${auth ? `&track_authorization=${auth}` : ""}`,
      {
        timeout: 14000,
        parse: (text) => JSON.parse(text),
        validate: (value) => value && typeof value.url === "string",
      },
    );
    if (progressive) {
      track.audio = resolved.url;
      track.hlsUrl = "";
    } else {
      track.hlsUrl = resolved.url;
      track.audio = "";
      // The signed HLS playlist can resolve while its segment CDN blocks the
      // region. Check one segment before the player sits on a frozen frame.
      try {
        await probeHlsAvailability(resolved.url);
      } catch {
        track.hlsUrl = "";
        throw new Error("soundcloud-cdn-blocked");
      }
    }
    if (!track.duration && detail.duration) track.duration = Math.round(Number(detail.duration) / 1000);
    return track;
  }

  function normalizeMatchWords(value) {
    return String(value || "")
      .toLocaleLowerCase("ru")
      .replace(/ё/g, "е")
      .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
      .replace(/\b(feat|ft|featuring|prod|official|video|audio|music|lyrics?|clip|visualizer|remaster(?:ed)?|album|single|hd|hq|4k)\b/gi, " ")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function matchTextScore(target, candidate) {
    const a = normalizeMatchWords(target);
    const b = normalizeMatchWords(candidate);
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (b.includes(a) && a.length >= 4) return 0.94;
    if (a.includes(b) && b.length >= 4) return 0.88;
    const aTokens = a.split(" ").filter((token) => token.length > 1);
    const bTokens = new Set(b.split(" ").filter((token) => token.length > 1));
    if (!aTokens.length || !bTokens.size) return 0;
    const common = aTokens.filter((token) => bTokens.has(token)).length;
    const coverage = common / aTokens.length;
    const jaccard = common / (aTokens.length + bTokens.size - common);
    return Math.max(coverage * 0.85, jaccard);
  }

  function cleanMatchTitle(value) {
    return String(value || "")
      .replace(/^\s*\d{1,3}[.)\-–—]\s*/, "")
      .replace(/\s*[\(\[](?:feat|ft|with|prod|official|video|audio|music|lyrics?|clip|remaster)[^)\]]*[\)\]]/gi, " ")
      .replace(/\s+(?:feat|ft)\.?\s+.+$/gi, " ")
      .replace(/\s+[-–—]\s+(?:official|video|audio|lyrics?|clip).*$/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function candidateDurationSeconds(candidate) {
    const raw = Number(candidate?.duration) || 0;
    return raw > 10000 ? Math.round(raw / 1000) : raw;
  }

  function artistMatchScore(targetArtist, candidate) {
    const target = normalizeMatchWords(targetArtist);
    if (!target) return 0;
    const name = normalizeMatchWords(candidate.artist);
    const title = normalizeMatchWords(candidate.title);
    let score = 0;
    if (name) {
      if (name === target) score = 1;
      else if (name.includes(target)) score = 0.82;
      else {
        const targetWords = target.split(" ").filter((word) => word.length > 1);
        const nameWords = new Set(name.split(" ").filter((word) => word.length > 1));
        const common = targetWords.filter((word) => nameWords.has(word)).length;
        score = targetWords.length ? (common / targetWords.length) * 0.7 : 0;
      }
    }
    if (title.includes(target)) score = Math.max(score, 0.78);
    return score;
  }

  function titleExtraTokenPenalty(target, candidate) {
    const known = new Set(
      normalizeMatchWords(`${target.title || ""} ${target.artist || ""}`).split(" ").filter(Boolean),
    );
    const words = normalizeMatchWords(candidate.title).split(" ").filter(Boolean);
    const extras = words.filter((word) => !known.has(word)).length;
    return Math.min(extras * 0.045, 0.22);
  }

  function scoreFullTrackCandidate(target, candidate) {
    const targetDuration = Number(target.duration) || 0;
    const candidateDuration = candidateDurationSeconds(candidate);
    if (candidateDuration && (candidateDuration < 45 || candidateDuration > 20 * 60)) return -1;
    if (targetDuration && candidateDuration) {
      const tolerance = Math.max(35, targetDuration * 0.28);
      if (Math.abs(candidateDuration - targetDuration) > tolerance) return -1;
    }
    const rawTarget = `${target.title || ""} ${target.artist || ""}`.toLocaleLowerCase("ru");
    const rawCandidate = `${candidate.title || ""} ${candidate.artist || ""}`.toLocaleLowerCase("ru");
    const banned = rawCandidate.match(FULL_TRACK_BANNED);
    if (banned && !rawTarget.includes(banned[0].toLocaleLowerCase("ru"))) return -1;
    let titleScore = matchTextScore(cleanMatchTitle(target.title), candidate.title);
    titleScore -= titleExtraTokenPenalty(target, candidate);
    const artistScore = artistMatchScore(target.artist, candidate);
    if (titleScore < 0.5) return -1;
    if (artistScore < 0.18 && titleScore < 0.78) return -1;
    const durationScore = targetDuration && candidateDuration
      ? 1 - Math.min(Math.abs(candidateDuration - targetDuration) / Math.max(45, targetDuration * 0.35), 1)
      : 0.6;
    const sourceBonus = candidate.source === "soundcloud" ? 0.03 : 0;
    return titleScore * 0.58 + artistScore * 0.24 + durationScore * 0.18 + sourceBonus;
  }

  async function searchAudiusMatchCandidates(query) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 6000);
    try {
      const host = await getAudiusHost(controller.signal);
      const response = await fetch(
        `${host}/v1/tracks/search?query=${encodeURIComponent(query)}&app_name=Lumen&limit=12`,
        { signal: controller.signal, headers: { Accept: "application/json" } },
      );
      if (!response.ok) return [];
      const data = await response.json();
      return (data.data || []).map((item) => mapAudiusItem(item, host)).filter(Boolean);
    } catch {
      return [];
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function findFullTrackCandidates(track) {
    const title = cleanMatchTitle(track.title);
    const normalizedTitle = normalizeMatchWords(title);
    if (!normalizedTitle) return [];
    if (normalizedTitle === normalizeMatchWords(track.artist)) return [];
    const baseQuery = `${track.artist || ""} ${title}`.replace(/\s+/g, " ").trim();
    if (!baseQuery) return [];
    const [soundcloud] = await Promise.all([
      settleCatalog(searchSoundCloudOnline(baseQuery, 25), 6500),
    ]);
    const collected = [];
    if (soundcloud.status === "fulfilled") collected.push(...soundcloud.value);
    const seen = new Set();
    const scored = [];
    for (const candidate of collected) {
      const key = `${candidate.source}:${candidate.scId || candidate.id || candidate.trackId}`;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (candidate.source === "soundcloud" && !candidate.scId) continue;
      if (candidate.source === "audius" && !candidate.audio) continue;
      const score = scoreFullTrackCandidate(track, candidate);
      if (score >= FULL_TRACK_MIN_SCORE) scored.push({ score, candidate });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map((entry) => entry.candidate);
  }

  function probeAudioSource(url, timeout = 4500) {
    return new Promise((resolve) => {
      const probe = new Audio();
      let settled = false;
      let timer = 0;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        probe.removeEventListener("loadedmetadata", onReady);
        probe.removeEventListener("canplay", onReady);
        probe.removeEventListener("error", onError);
        try {
          probe.pause();
          probe.removeAttribute("src");
          probe.load();
        } catch {}
        resolve(ok);
      };
      const onReady = () => finish(true);
      const onError = () => finish(false);
      timer = window.setTimeout(() => finish(false), timeout);
      probe.addEventListener("loadedmetadata", onReady);
      probe.addEventListener("canplay", onReady);
      probe.addEventListener("error", onError);
      probe.preload = "auto";
      probe.volume = 0;
      probe.src = url;
      probe.load();
    });
  }

  async function attachFullTrackAudio(track) {
    const cacheKey = `${track.source}:${track.videoId || track.key || track.id}`;
    // Archive is the most reliable full-track source on restrictive networks;
    // try it before HLS services that may be geo-blocked.
    const archive = await settleCatalog(findArchiveMatch(track), 9000);
    if (archive.status === "fulfilled" && archive.value?.audio) {
      track.audio = archive.value.audio;
      track.hlsUrl = "";
      track.duration = Number(archive.value.duration) || track.duration;
      track.fullTrackSource = "archive";
      track.fullTrackTitle = `${archive.value.artist} — ${archive.value.title}`;
      track.format = "MP3";
      state.fullTrackCache.set(cacheKey, [archive.value]);
      return true;
    }
    let candidates = state.fullTrackCache.get(cacheKey);
    if (!candidates) {
      candidates = await findFullTrackCandidates(track);
      state.fullTrackCache.set(cacheKey, candidates.slice(0, 6));
    }
    for (const candidate of candidates.slice(0, 4)) {
      if (candidate.source === "audius" && candidate.audio) {
        const reachable = await probeAudioSource(candidate.audio);
        if (!reachable) continue;
        track.audio = candidate.audio;
        track.hlsUrl = "";
        track.duration = candidateDurationSeconds(candidate) || track.duration;
        track.fullTrackSource = "audius";
        track.fullTrackTitle = `${candidate.artist} — ${candidate.title}`;
        track.format = "MP3";
        return true;
      }
      if (candidate.source === "soundcloud" && candidate.scId) {
        const stream = { ...candidate, duration: candidateDurationSeconds(candidate) };
        const resolved = await settleCatalog(resolveSoundCloudStream(stream), 7000);
        if (resolved.status !== "fulfilled" || (!stream.audio && !stream.hlsUrl)) continue;
        track.audio = stream.audio;
        track.hlsUrl = stream.hlsUrl;
        track.scId = candidate.scId;
        track.duration = stream.duration || track.duration;
        track.fullTrackSource = "soundcloud";
        track.fullTrackTitle = `${candidate.artist} — ${candidate.title}`;
        track.format = "AAC";
        return true;
      }
    }
    // Last resort: a 30-second Apple Music preview still lets the row play
    // instead of failing silently when every full-track service is blocked.
    try {
      const previewItems = await fetchAppleCatalog(`${track.artist || ""} ${cleanMatchTitle(track.title)}`.trim());
      const best = previewItems
        .map((item) => ({ item, score: scoreFullTrackCandidate(track, item) }))
        .filter((entry) => entry.score >= 0.55)
        .sort((a, b) => b.score - a.score)[0];
      if (best?.item?.audio) {
        track.audio = best.item.audio;
        track.hlsUrl = "";
        track.duration = 30;
        track.format = "AAC";
        track.fullTrackSource = "preview";
        track.fullTrackTitle = "Превью Apple Music · 30 сек";
        return true;
      }
    } catch {
      /* no preview available */
    }
    state.fullTrackCache.delete(cacheKey);
    return false;
  }

  function focusOnlineSource() {
    const source = EXTERNAL_SOURCES[state.onlineSource] ? state.onlineSource : "spotify";
    $$("#online-sources [data-online-source]").forEach((button) => {
      const active = button.dataset.onlineSource === source;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    const input = $("#online-search-input");
    if (input) input.placeholder = ONLINE_SEARCH_PLACEHOLDERS[source];
  }

  function onlineSearchError(source, error) {
    const label = EXTERNAL_SOURCES[source]?.label || "Сервис";
    if (Number(error?.status) === 429) {
      return `${label} временно ограничил поиск. Попробуй через минуту или добавь трек по ссылке.`;
    }
    if (error?.message === "spotify-token") {
      return "Spotify не выдал публичный токен. Проверь интернет и попробуй ещё раз.";
    }
    if (error?.message === "soundcloud-response") {
      return "SoundCloud вернул неожиданный ответ. Попробуй ещё раз или добавь ссылку вручную.";
    }
    if (Number(error?.status) === 401 || Number(error?.status) === 403) {
      return `${label} отклонил запрос. Попробуй позже или добавь ссылку вручную.`;
    }
    return `Не удалось получить ответ ${label}. Проверь интернет или добавь трек по ссылке.`;
  }

  function renderOnlineResults(results, status) {
    const statusNode = $("#online-status");
    const list = $("#online-results");
    if (!statusNode || !list) return;
    const source = state.onlineSource;
    const label = EXTERNAL_SOURCES[source].label;
    statusNode.className = "online-status";

    if (status === "loading") {
      statusNode.innerHTML = `<span class="online-spinner" aria-hidden="true"></span><span>Ищу в ${label}…</span>`;
      list.innerHTML = "";
      return;
    }

    if (status === "error") {
      statusNode.classList.add("is-error");
      statusNode.textContent = state.onlineError || "Не удалось выполнить поиск.";
      list.innerHTML = `<div class="online-empty">
        <span class="material-symbols-rounded" aria-hidden="true">wifi_off</span>
        <strong>Поиск недоступен</strong>
        <span>Можно добавить трек по ссылке — он откроется в официальном плеере сервиса.</span>
        <button class="btn btn--tonal" type="button" data-online-action="link">Добавить по ссылке</button>
      </div>`;
      return;
    }

    if (status === "empty") {
      statusNode.textContent = `В ${label} ничего не нашлось.`;
      list.innerHTML = `<div class="online-empty">
        <span class="material-symbols-rounded" aria-hidden="true">search_off</span>
        <strong>Ничего не найдено</strong>
        <span>Попробуй другое название, имя артиста или более короткий запрос.</span>
      </div>`;
      return;
    }

    if (status === "ready" && results.length) {
      statusNode.textContent = `Найдено: ${results.length}`;
      list.innerHTML = results.map((item, index) => {
        const existing = state.externalTracks.some(
          (track) => normalizeLink(track.url) === normalizeLink(item.url),
        );
        const mark = item.source === "spotify"
          ? "S"
          : "";
        return `<button class="search-result${existing ? " is-added" : ""}" type="button" data-online-index="${index}" aria-label="${existing ? "Открыть" : "Добавить"} ${escapeHtml(item.title)} — ${escapeHtml(item.artist)}">
          <span class="search-result__art">${item.cover
            ? `<img src="${escapeHtml(item.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
            : `<span class="material-symbols-rounded" aria-hidden="true">music_note</span>`}</span>
          <span class="search-result__copy">
            <strong>${escapeHtml(item.title)}</strong>
            <small>${escapeHtml(item.artist)}${item.album ? ` · ${escapeHtml(item.album)}` : ""}${item.duration ? ` · ${formatTime(item.duration / 1000)}` : ""}</small>
          </span>
          <span class="search-result__end">
            <i class="source-mark source-mark--${item.source}" aria-hidden="true">${mark}</i>
            <span class="search-result__add"><span class="material-symbols-rounded" aria-hidden="true">${existing ? "check" : "add"}</span></span>
          </span>
        </button>`;
      }).join("");
      return;
    }

    statusNode.textContent = "Введи название трека или артиста.";
    list.innerHTML = `<div class="online-empty">
      <span class="material-symbols-rounded" aria-hidden="true">${source === "spotify" ? "graphic_eq" : "queue_music"}</span>
      <strong>Поиск в ${label}</strong>
      <span>Введи название трека или артиста. Результаты можно сразу добавить в медиатеку.</span>
    </div>`;
  }

  function openOnlineSearch() {
    openLayer("search");
    focusOnlineSource();
    const input = $("#online-search-input");
    if (input && !input.value && state.onlineQuery) input.value = state.onlineQuery;
    const status = state.onlineStatus === "loading" ? "idle" : state.onlineStatus;
    renderOnlineResults(state.onlineResults, status);
    window.setTimeout(() => $("#online-search-input")?.focus(), 170);
  }

  function switchOnlineSource(source) {
    if (!EXTERNAL_SOURCES[source] || source === state.onlineSource) return;
    state.onlineSource = source;
    state.onlineResults = [];
    state.onlineStatus = "idle";
    state.onlineError = "";
    state.onlineSeq += 1;
    focusOnlineSource();
    renderOnlineResults([], "idle");
    const input = $("#online-search-input");
    if (input && input.value.trim().length >= 2) submitOnlineSearch();
    else input?.focus();
  }

  async function submitOnlineSearch(event) {
    event?.preventDefault?.();
    const input = $("#online-search-input");
    const query = String(input?.value || "").trim();
    if (query.length < 2) {
      state.onlineResults = [];
      state.onlineStatus = "idle";
      state.onlineError = "";
      renderOnlineResults([], "idle");
      input?.focus();
      return;
    }
    if (state.onlineBusy) return;
    const source = state.onlineSource;
    const cacheKey = `${source}:${query.toLowerCase()}`;
    state.onlineQuery = query;
    state.onlineError = "";
    state.onlineBusy = true;
    state.onlineStatus = "loading";
    state.onlineResults = [];
    const seq = ++state.onlineSeq;
    renderOnlineResults([], "loading");
    const submit = $("#online-search-submit");
    if (submit) submit.disabled = true;
    try {
      const cached = state.onlineCache.get(cacheKey);
      const results = cached || (source === "spotify"
        ? await searchSpotifyOnline(query)
        : await searchSoundCloudOnline(query));
      if (seq !== state.onlineSeq) return;
      if (!cached) state.onlineCache.set(cacheKey, results);
      state.onlineResults = results;
      state.onlineStatus = results.length ? "ready" : "empty";
      renderOnlineResults(results, state.onlineStatus);
    } catch (error) {
      if (seq !== state.onlineSeq) return;
      state.onlineResults = [];
      state.onlineStatus = "error";
      state.onlineError = onlineSearchError(source, error);
      renderOnlineResults([], "error");
    } finally {
      if (seq === state.onlineSeq) {
        state.onlineBusy = false;
        if (submit) submit.disabled = false;
      }
    }
  }

  function addOnlineResult(index) {
    const item = state.onlineResults[index];
    if (!item) return;
    const existing = state.externalTracks.find(
      (track) => normalizeLink(track.url) === normalizeLink(item.url),
    );
    if (existing) {
      closeLayer("search");
      openWebPlayer(existing);
      showToast("Этот трек уже есть в медиатеке.", { icon: "check_circle" });
      return;
    }
    const track = externalTrackFromMeta(item);
    state.externalTracks.unshift(track);
    persistExternal();
    renderAll();
    closeLayer("search");
    showToast(`Добавлено: ${track.title}`, { icon: "playlist_add_check" });
    window.setTimeout(() => openWebPlayer(track), 160);
  }

  /* -------------------------------- Actions --------------------------------- */

  function queueForScreen() {
    if (state.screen === "library") return state.libraryQueue;
    if (state.screen === "favorites") return state.lastFavoritesQueue;
    return sortTracks(visibleTracks(), "new").map((track) => track.id);
  }

  function playFromRow(id, queue = queueForScreen()) {
    const track = getTrack(id);
    if (!track) return;
    playTrack(id, { queue: queue.length ? queue : [id], autoplay: true });
  }

  function addCatalogExternal(id) {
    const item = state.catalogItems.find((entry) => entry.id === id)
      || [...state.runtime.values()].find((entry) => entry.id === id);
    if (!item?.external) return;
    const existing = catalogItemSaved(item);
    if (existing) {
      openWebPlayer(existing);
      showToast("Этот трек уже есть в медиатеке.", { icon: "check_circle" });
      return;
    }
    const track = {
      id: item.id,
      title: item.title,
      artist: item.artist,
      album: item.album || "",
      cover: item.cover || "",
      duration: Number(item.duration) || 0,
      format: EXTERNAL_SOURCES[item.source]?.short || item.source.toUpperCase(),
      source: item.source,
      external: true,
      scId: String(item.scId || ""),
      videoId: String(item.videoId || ""),
      url: item.url,
      embed: item.embed,
      kind: item.kind || "track",
      addedAt: Date.now(),
    };
    state.externalTracks.unshift(track);
    persistExternal();
    renderAll();
    renderCatalog();
    showToast(`Добавлено: ${track.title}`, { icon: "playlist_add_check" });
  }

  function playCatalogPreview(id) {
    const track = getTrack(id);
    if (!track) return;
    if (track.external) {
      const saved = findSavedCatalog(track.trackId);
      if (saved) {
        playTrack(saved.id, { queue: visibleTracks().map((item) => item.id), autoplay: true });
        return;
      }
      const queue = state.catalogItems.map((item) => item.id).filter((itemId) => getTrack(itemId));
      playTrack(id, { queue: queue.length ? queue : [id], autoplay: true, openPlayer: true });
      return;
    }
    const saved = findSavedCatalog(track.trackId);
    if (!navigator.onLine) {
      if (saved) {
        playTrack(saved.id, { queue: visibleTracks().map((item) => item.id), autoplay: true, openPlayer: true });
      } else {
        showToast("Для прослушивания нужен интернет.", { icon: "wifi_off", error: true });
      }
      return;
    }
    const artistOpen = $("#artist-layer")?.classList.contains("is-open");
    const booksOpen = state.screen === "books";
    const sourceItems = artistOpen && state.artistItems.length
      ? state.artistItems
      : booksOpen && state.booksItems.length
        ? state.booksItems
        : state.catalogItems;
    const queue = sourceItems.map((item) => item.id);
    playTrack(id, { queue: queue.length ? queue : [id], autoplay: true, openPlayer: true });
  }

  function playFavorites() {
    if (!state.lastFavoritesQueue.length) return;
    playTrack(state.lastFavoritesQueue[0], { queue: state.lastFavoritesQueue, autoplay: true });
  }

  function playLibrary() {
    if (!state.libraryQueue.length) return;
    playTrack(state.libraryQueue[0], { queue: state.libraryQueue, autoplay: true });
  }

  async function startRadio(query, label) {
    if (state.radioBusy) return;
    if (!navigator.onLine) {
      showToast("Lumen Radio требует интернет.", { icon: "wifi_off", error: true });
      return;
    }
    state.radioBusy = true;
    document.body.classList.add("is-radio-loading");
    showToast(`Настраиваю волну «${label}»…`, { icon: "graphic_eq", duration: 4000 });
    try {
      let items = [];
      try {
        const tracks = await searchSoundCloudOnline(query, 30);
        items = registerCatalogItems(tracks.map(catalogExternalItem));
      } catch {
        items = [];
      }
      if (!items.length) {
        const archive = await searchArchiveMusic(query, undefined, { fast: true });
        items = registerCatalogItems(archive);
      }
      const compact = items.filter((item) => item.duration >= 45 && item.duration <= 900);
      if (compact.length >= 6) items = compact;
      if (!items.length) {
        showToast("Волна не нашла треков. Попробуй другое настроение.", { icon: "search_off" });
        return;
      }
      items.forEach((item) => state.runtime.set(item.id, item));
      playTrack(items[0].id, { queue: items.map((item) => item.id), autoplay: true, openPlayer: true });
      showToast(`Волна «${label}» · ${items.length} ${plural(items.length, ["трек", "трека", "треков"])}`, { icon: "graphic_eq" });
    } catch {
      showToast("Не удалось включить радио. Проверь соединение.", { error: true });
    } finally {
      state.radioBusy = false;
      document.body.classList.remove("is-radio-loading");
    }
  }

  function startRandomRadio() {
    const mood = RADIO_MOODS[Math.floor(Math.random() * RADIO_MOODS.length)];
    startRadio(mood.query, mood.label);
  }

  function cycleSort() {
    const modes = ["new", "title", "old"];
    state.sort = modes[(modes.indexOf(state.sort) + 1) % modes.length];
    state.settings.sort = state.sort;
    persistSettings();
    renderLibrary();
  }

  function resetLibraryFilters() {
    state.query = "";
    state.filter = "all";
    renderLibrary();
  }

  function setLogo(value) {
    if (!LOGO_PRESETS.some((preset) => preset.id === value) &&
        !/^custom:data:image\/(png|jpeg|webp);base64,/i.test(String(value || ""))) {
      return;
    }
    state.settings.logo = value;
    persistSettings();
    applyBrandLogo();
    renderLogoUI();
    showToast("Логотип обновлён", { icon: "auto_awesome" });
  }

  async function importLogo(file) {
    if (!file || !/^image\//i.test(file.type || "")) {
      showToast("Выбери изображение PNG, JPEG или WebP.", { error: true });
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      showToast("Файл слишком большой. Максимум 6 МБ.", { error: true });
      return;
    }
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
    if (!dataUrl) {
      showToast("Не удалось прочитать изображение.", { error: true });
      return;
    }
    const image = await new Promise((resolve) => {
      const node = new Image();
      node.onload = () => resolve(node);
      node.onerror = () => resolve(null);
      node.src = dataUrl;
    });
    if (!image) {
      showToast("Не удалось открыть изображение.", { error: true });
      return;
    }
    const size = 160;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    const side = Math.min(image.naturalWidth || image.width, image.naturalHeight || image.height);
    const sx = Math.max(0, ((image.naturalWidth || image.width) - side) / 2);
    const sy = Math.max(0, ((image.naturalHeight || image.height) - side) / 2);
    context.drawImage(image, sx, sy, side, side, 0, 0, size, size);
    setLogo(`custom:${canvas.toDataURL("image/png")}`);
  }

  /* -------------------------------- Playlists -------------------------------- */

  function playlistById(id) {
    return state.playlists.find((playlist) => playlist.id === id) || null;
  }

  function playlistTracks(playlist) {
    if (!playlist) return [];
    return playlist.trackIds.map((id) => getTrack(id)).filter(Boolean);
  }

  function playlistCovers(playlist) {
    return playlistTracks(playlist)
      .map((track) => track.cover)
      .filter(Boolean)
      .slice(0, 4);
  }

  function playlistArtMarkup(playlist) {
    const covers = playlistCovers(playlist);
    if (!covers.length) return icon("queue_music");
    return covers.map((cover, index) => `<img src="${escapeHtml(cover)}" alt="" data-cover loading="lazy"${index === 0 ? "" : ""}>`).join("");
  }

  function prunePlaylists() {
    let changed = false;
    state.playlists.forEach((playlist) => {
      const next = playlist.trackIds.filter((id) => getTrack(id));
      if (next.length !== playlist.trackIds.length) {
        playlist.trackIds = next;
        changed = true;
      }
    });
    if (changed) persistPlaylists();
  }

  function renderPlaylists() {
    prunePlaylists();
    const cards = state.playlists.map((playlist) => {
      const tracks = playlistTracks(playlist);
      return `<button class="playlist-card" type="button" data-playlist-open="${escapeHtml(playlist.id)}" aria-label="Открыть плейлист ${escapeHtml(playlist.name)}">
        <span class="playlist-card__art">
          ${playlistArtMarkup(playlist)}
          <span class="playlist-card__play">${icon("play_arrow")}</span>
        </span>
        <strong>${escapeHtml(playlist.name)}</strong>
        <small>${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}</small>
      </button>`;
    }).join("");
    const createCard = `<button class="playlist-card playlist-card--create" type="button" data-playlist-create aria-label="Создать плейлист">
        <span class="playlist-card__art">${icon("add")}</span>
        <strong>Новый плейлист</strong>
        <small>Собери свою подборку</small>
      </button>`;
    const rail = $("#playlist-rail");
    if (rail) rail.innerHTML = `${cards}${createCard}`;
    const homeRail = $("#home-playlist-rail");
    if (homeRail) homeRail.innerHTML = `${cards}${createCard}`;

    const sidebar = $("#sidebar-playlists");
    if (sidebar) {
      const favoriteCount = visibleTracks().filter((track) => state.favorites.has(track.id)).length;
      const likedRow = `<button class="rail-item" type="button" data-sidebar-liked>
        <span class="rail-item__art rail-item__art--liked"><span class="material-symbols-rounded" aria-hidden="true">favorite</span></span>
        <span class="rail-item__copy"><strong>Любимые треки</strong><small>Плейлист · ${favoriteCount} ${plural(favoriteCount, ["трек", "трека", "треков"])}</small></span>
      </button>`;
      const rows = state.playlists.map((playlist) => {
        const tracks = playlistTracks(playlist);
        return `<button class="rail-item" type="button" data-playlist-open="${escapeHtml(playlist.id)}" aria-label="Открыть плейлист ${escapeHtml(playlist.name)}">
          <span class="rail-item__art">${playlistArtMarkup(playlist)}</span>
          <span class="rail-item__copy"><strong>${escapeHtml(playlist.name)}</strong><small>Плейлист · ${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}</small></span>
        </button>`;
      }).join("");
      sidebar.innerHTML = `${likedRow}${rows}`;
    }
  }

  function renderPlaylistSheet() {
    const playlist = playlistById(state.openPlaylistId);
    if (!playlist) {
      closeLayer("playlist");
      return;
    }
    const tracks = playlistTracks(playlist);
    const heroArt = $("#playlist-hero-art");
    if (heroArt) heroArt.innerHTML = playlistArtMarkup(playlist);
    const title = $("#playlist-title");
    if (title) title.textContent = playlist.name;
    const summary = $("#playlist-summary");
    if (summary) {
      const minutes = Math.max(1, Math.round(tracks.reduce((sum, track) => sum + (Number(track.duration) || 0), 0) / 60));
      summary.textContent = `${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])} · ${minutes} мин`;
    }
    const description = $("#playlist-description");
    if (description) {
      description.textContent = playlist.description || "";
      description.hidden = !playlist.description;
    }
    const list = $("#playlist-tracks");
    if (list) list.innerHTML = tracks.map((track) => playlistTrackRowMarkup(track, playlist.id)).join("");
    const empty = $("#playlist-empty");
    if (empty) empty.hidden = tracks.length > 0;
    const play = $("#playlist-play");
    if (play) play.disabled = tracks.length === 0;
    const shuffle = $("#playlist-shuffle");
    if (shuffle) shuffle.disabled = tracks.length === 0;
  }

  function playlistTrackRowMarkup(track, playlistId) {
    const current = track.id === state.currentId;
    const liked = state.favorites.has(track.id);
    return `<div class="track-row${current ? " is-current" : ""}" data-track-id="${escapeHtml(track.id)}">
      <button class="track-art" type="button" data-action="play" aria-label="Играть ${escapeHtml(track.title)}">
        ${coverMarkup(track.cover, track.title, track.artist)}
        <span class="track-eq" aria-hidden="true"><i></i><i></i><i></i></span>
      </button>
      <button class="track-copy" type="button" data-action="play" aria-label="Играть ${escapeHtml(track.title)} — ${escapeHtml(track.artist)}">
        <span class="track-title"><span>${escapeHtml(track.title)}</span><span class="track-format">ПЛЕЙЛИСТ</span></span>
        <span class="track-sub">${escapeHtml(trackSubtitle(track))}</span>
      </button>
      <span class="track-duration">${formatTime(track.duration || 0)}</span>
      <button class="track-action${liked ? " is-liked" : ""}" type="button" data-action="favorite" aria-label="${liked ? "Убрать из избранного" : "В избранное"}" aria-pressed="${liked}">
        ${icon("favorite")}
      </button>
      <button class="track-action" type="button" data-action="playlist-remove" data-playlist-id="${escapeHtml(playlistId)}" aria-label="Убрать из плейлиста">
        ${icon("remove_circle")}
      </button>
    </div>`;
  }

  function openPlaylist(id) {
    if (!playlistById(id)) return;
    state.openPlaylistId = id;
    renderPlaylistSheet();
    openLayer("playlist");
  }

  function openPlaylistEditor(id = null) {
    const playlist = id ? playlistById(id) : null;
    state.playlistEditorId = playlist ? playlist.id : null;
    const title = $("#playlist-edit-title");
    if (title) title.textContent = playlist ? "Переименовать плейлист" : "Новый плейлист";
    const sub = $("#playlist-edit-sub");
    if (sub) {
      sub.textContent = playlist
        ? "Измени название или описание"
        : state.pendingPlaylistTrackId
          ? "Трек будет добавлен сразу после создания"
          : "Собери подборку из своей музыки";
    }
    const name = $("#playlist-name");
    if (name) name.value = playlist?.name || "";
    const desc = $("#playlist-desc");
    if (desc) desc.value = playlist?.description || "";
    const save = $("#playlist-save");
    if (save) save.textContent = playlist ? "Сохранить" : "Создать";
    openLayer("playlist-edit");
    window.setTimeout(() => $("#playlist-name")?.focus(), 120);
  }

  function savePlaylistForm(event) {
    event?.preventDefault?.();
    const nameInput = $("#playlist-name");
    const name = String(nameInput?.value || "").trim().slice(0, 60);
    if (!name) {
      showToast("Дай плейлисту название.", { icon: "playlist_add" });
      nameInput?.focus();
      return;
    }
    const description = String($("#playlist-desc")?.value || "").trim().slice(0, 120);
    let playlist;
    if (state.playlistEditorId) {
      playlist = playlistById(state.playlistEditorId);
      if (!playlist) return;
      playlist.name = name;
      playlist.description = description;
      playlist.updatedAt = Date.now();
    } else {
      playlist = {
        id: uid("pl"),
        name,
        description,
        trackIds: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      state.playlists.unshift(playlist);
    }
    if (state.pendingPlaylistTrackId && !playlist.trackIds.includes(state.pendingPlaylistTrackId)) {
      playlist.trackIds.push(state.pendingPlaylistTrackId);
      state.pendingPlaylistTrackId = null;
    }
    persistPlaylists();
    renderPlaylists();
    renderProfileUI();
    closeLayer("playlist-edit");
    state.playlistEditorId = null;
    showToast(state.openPlaylistId === playlist.id ? "Плейлист обновлён" : `Плейлист «${name}» готов`, { icon: "playlist_add_check" });
    if (state.openPlaylistId === playlist.id) {
      renderPlaylistSheet();
      openLayer("playlist");
    }
  }

  function removePlaylist(id) {
    const playlist = playlistById(id);
    if (!playlist) return;
    openConfirm({
      title: "Удалить плейлист?",
      text: `«${playlist.name}» исчезнет. Сами треки останутся в фонотеке.`,
      okLabel: "Удалить",
      onConfirm: () => {
        state.playlists = state.playlists.filter((item) => item.id !== id);
        if (state.openPlaylistId === id) state.openPlaylistId = null;
        persistPlaylists();
        renderPlaylists();
        renderProfileUI();
        closeLayer("playlist");
        showToast("Плейлист удалён", { icon: "delete" });
      },
    });
  }

  function playPlaylist(id, shouldShuffle = false) {
    const playlist = playlistById(id);
    if (!playlist) return;
    let queue = playlistTracks(playlist).map((track) => track.id);
    if (!queue.length) return;
    if (shouldShuffle) {
      queue = [...queue].sort(() => Math.random() - 0.5);
      state.shuffle = true;
      $("#shuffle")?.classList.add("is-active");
    }
    playTrack(queue[0], { queue, autoplay: true, openPlayer: true });
  }

  function renderPlaylistPicker() {
    const list = $("#playlist-pick-list");
    if (!list) return;
    const trackId = state.pendingPlaylistTrackId;
    if (!trackId) {
      list.innerHTML = `<div class="state-card"><strong>Трек не выбран</strong><p>Открой меню трека и выбери «Добавить в плейлист».</p></div>`;
      return;
    }
    if (!state.playlists.length) {
      list.innerHTML = `<div class="state-card"><span class="state-card__icon">${icon("playlist_add")}</span><strong>Плейлистов пока нет</strong><p>Создай первую подборку — трек добавится автоматически.</p></div>`;
      return;
    }
    list.innerHTML = state.playlists.map((playlist) => {
      const added = playlist.trackIds.includes(trackId);
      const tracks = playlistTracks(playlist);
      return `<button class="playlist-pick-row${added ? " is-added" : ""}" type="button" data-playlist-pick="${escapeHtml(playlist.id)}">
        <span class="playlist-pick-row__art">${playlistCovers(playlist).slice(0, 1).map((cover) => `<img src="${escapeHtml(cover)}" alt="" data-cover>`).join("") || icon("queue_music")}</span>
        <span class="playlist-pick-row__copy">
          <strong>${escapeHtml(playlist.name)}</strong>
          <span>${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}</span>
        </span>
        ${icon(added ? "check_circle" : "add_circle")}
      </button>`;
    }).join("");
  }

  function openPlaylistPicker(trackId) {
    if (!getTrack(trackId)) return;
    state.pendingPlaylistTrackId = trackId;
    renderPlaylistPicker();
    openLayer("playlist-pick");
  }

  function addToPlaylist(playlistId, trackId) {
    const playlist = playlistById(playlistId);
    if (!playlist || !getTrack(trackId)) return;
    if (playlist.trackIds.includes(trackId)) {
      showToast("Трек уже в этом плейлисте", { icon: "check_circle" });
      return;
    }
    playlist.trackIds.push(trackId);
    playlist.updatedAt = Date.now();
    persistPlaylists();
    renderPlaylists();
    renderProfileUI();
    if (state.openPlaylistId === playlistId) renderPlaylistSheet();
    showToast(`Добавлено в «${playlist.name}»`, { icon: "playlist_add_check" });
  }

  function removeFromPlaylist(playlistId, trackId) {
    const playlist = playlistById(playlistId);
    if (!playlist) return;
    playlist.trackIds = playlist.trackIds.filter((id) => id !== trackId);
    playlist.updatedAt = Date.now();
    persistPlaylists();
    renderPlaylists();
    renderProfileUI();
    renderPlaylistSheet();
    updateFavoriteButtons();
    updateActiveRows();
    showToast("Трек убран из плейлиста", { icon: "playlist_remove" });
  }

  /* --------------------------------- Profile --------------------------------- */

  function profileInitials(name) {
    return String(name || "?")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toLocaleUpperCase("ru"))
      .join("") || "?";
  }

  function readImageFile(file, { maxSize = 900, square = false } = {}) {
    return new Promise((resolve) => {
      if (!file || !/^image\//i.test(file.type || "")) {
        showToast("Выбери изображение PNG, JPEG или WebP.", { error: true });
        resolve("");
        return;
      }
      if (file.size > 12 * 1024 * 1024) {
        showToast("Файл слишком большой. Максимум 12 МБ.", { error: true });
        resolve("");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        const image = new Image();
        image.onload = () => {
          const width = image.naturalWidth || image.width;
          const height = image.naturalHeight || image.height;
          const scale = Math.min(1, maxSize / Math.max(width, height));
          let targetWidth = Math.max(1, Math.round(width * scale));
          let targetHeight = Math.max(1, Math.round(height * scale));
          let sourceX = 0;
          let sourceY = 0;
          let sourceWidth = width;
          let sourceHeight = height;
          if (square) {
            const side = Math.min(width, height);
            sourceX = (width - side) / 2;
            sourceY = (height - side) / 2;
            sourceWidth = side;
            sourceHeight = side;
            targetWidth = maxSize;
            targetHeight = maxSize;
          }
          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const context = canvas.getContext("2d");
          context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, targetWidth, targetHeight);
          resolve(canvas.toDataURL("image/webp", 0.86));
        };
        image.onerror = () => resolve("");
        image.src = dataUrl;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  function profileTarget() {
    return currentAccount() || state.guestProfile;
  }

  function persistProfileTarget() {
    if (currentAccount()) persistAccounts();
    else writeJson(STORAGE.guestProfile, state.guestProfile);
  }

  function profileInitial() {
    const account = currentAccount();
    const source = String(account?.name || "Гость").trim();
    return source ? Array.from(source)[0].toLocaleUpperCase("ru") : "?";
  }

  async function setProfileImage(kind, file) {
    const target = profileTarget();
    const options = kind === "cover" ? { maxSize: 1400 } : { maxSize: 420, square: true };
    const dataUrl = await readImageFile(file, options);
    if (!dataUrl) {
      if (file) showToast("Не удалось прочитать изображение.", { error: true });
      return;
    }
    target[kind === "cover" ? "cover" : "avatar"] = dataUrl;
    persistProfileTarget();
    applyProfileVisuals();
    renderProfileUI();
    const message = kind === "cover" ? "Обложка профиля обновлена" : "Аватар обновлён";
    showToast(message, { icon: kind === "cover" ? "wallpaper" : "person" });
  }

  function clearProfileImages(kind = "all") {
    const target = profileTarget();
    if (kind === "all" || kind === "cover") target.cover = "";
    if (kind === "all" || kind === "avatar") target.avatar = "";
    persistProfileTarget();
    applyProfileVisuals();
    renderProfileUI();
    showToast(kind === "cover" ? "Обложка убрана" : "Фото профиля сброшены", { icon: "restart_alt" });
  }

  function applyProfileVisuals() {
    const profile = profileTarget();
    const avatar = profile?.avatar || "";
    const cover = profile?.cover || "";

    const homeAvatar = $("#home-avatar");
    const homeIcon = $("#home-profile-icon");
    if (homeAvatar) {
      homeAvatar.hidden = !avatar;
      if (avatar) homeAvatar.src = avatar;
    }
    if (homeIcon) homeIcon.hidden = Boolean(avatar);

    const libraryAvatar = $("#library-avatar");
    const libraryIcon = $("#library-profile-icon");
    if (libraryAvatar) {
      libraryAvatar.hidden = !avatar;
      if (avatar) libraryAvatar.src = avatar;
    }
    if (libraryIcon) libraryIcon.hidden = Boolean(avatar);

    const desktopAvatar = $("#desktop-avatar");
    const desktopIcon = $("#desktop-profile-icon");
    if (desktopAvatar) {
      desktopAvatar.hidden = !avatar;
      if (avatar) desktopAvatar.src = avatar;
    }
    if (desktopIcon) desktopIcon.hidden = Boolean(avatar);

    const settingsAvatar = $("#settings-avatar");
    const settingsIcon = $("#settings-avatar-icon");
    if (settingsAvatar) {
      settingsAvatar.hidden = !avatar;
      if (avatar) settingsAvatar.src = avatar;
    }
    if (settingsIcon) settingsIcon.hidden = Boolean(avatar);

    const profileAvatar = $("#profile-avatar-img");
    const profileIcon = $("#profile-avatar-icon");
    const profileInitialNode = $("#profile-avatar-initial");
    if (profileAvatar) {
      profileAvatar.hidden = !avatar;
      if (avatar) profileAvatar.src = avatar;
      else profileAvatar.removeAttribute("src");
    }
    if (profileInitialNode) {
      profileInitialNode.textContent = profileInitial();
      profileInitialNode.hidden = Boolean(avatar) || !currentAccount();
    }
    if (profileIcon) {
      profileIcon.hidden = Boolean(avatar) || (Boolean(currentAccount()) && Boolean(profileInitialNode));
      profileIcon.textContent = "person";
    }

    const coverNode = $("#profile-cover");
    if (coverNode) coverNode.classList.toggle("has-cover", Boolean(cover));
    const coverImage = $("#profile-cover-img");
    if (coverImage) {
      coverImage.hidden = !cover;
      if (cover) coverImage.src = cover;
      else coverImage.removeAttribute("src");
    }
    const clearCover = $("#profile-cover-clear");
    if (clearCover) clearCover.hidden = !cover;

    const resetImages = $("#profile-reset-images");
    if (resetImages) resetImages.hidden = !(avatar || cover);
  }

  function renderProfileScreen() {
    const account = currentAccount();
    const profile = profileTarget();
    const avatar = profile?.avatar || "";
    const pageAvatar = $("#profile-page-avatar-img");
    const pageInitial = $("#profile-page-avatar-initial");
    const pageIcon = $("#profile-page-avatar-icon");
    if (pageAvatar) {
      pageAvatar.hidden = !avatar;
      if (avatar) pageAvatar.src = avatar;
    }
    if (pageInitial) {
      pageInitial.hidden = Boolean(avatar) || !account;
      pageInitial.textContent = profileInitial();
    }
    if (pageIcon) pageIcon.hidden = Boolean(avatar) || Boolean(account);
    const name = $("#profile-page-name");
    if (name) name.textContent = account ? account.name : "Гость";
    const meta = $("#profile-page-meta");
    if (meta) {
      meta.textContent = account
        ? `${state.playlists.length} ${plural(state.playlists.length, ["плейлист", "плейлиста", "плейлистов"])} · ${state.favorites.size} в избранном · ${account.login}`
        : "Гостевой режим · данные остаются на устройстве";
    }
    const guest = $("#profile-page-guest");
    if (guest) guest.hidden = Boolean(account);
    const logout = $("#profile-page-logout");
    if (logout) logout.hidden = !account;

    const tracks = visibleTracks();
    const map = new Map();
    tracks.forEach((track) => {
      const key = track.artist || "Неизвестный исполнитель";
      if (!map.has(key)) map.set(key, { name: key, cover: track.cover, count: 0 });
      map.get(key).count += 1;
    });
    const artists = [...map.values()].sort((a, b) => b.count - a.count).slice(0, 7);
    const artistsNode = $("#profile-top-artists");
    if (artistsNode) {
      artistsNode.innerHTML = artists.length
        ? artists.map((artist) => `<button class="profile-artist" type="button" data-artist="${escapeHtml(artist.name)}">
            <span class="profile-artist__art">${coverMarkup(artist.cover, artist.name, "")}</span>
            <strong>${escapeHtml(artist.name)}</strong>
            <small>Исполнитель · ${artist.count} ${plural(artist.count, ["трек", "трека", "треков"])}</small>
          </button>`).join("")
        : `<p class="profile-empty">Здесь появятся исполнители из твоей музыки.</p>`;
    }

    const playlistsNode = $("#profile-page-playlists");
    if (playlistsNode) {
      const cards = [];
      if (state.favorites.size) {
        cards.push(`<button class="profile-playlist-card" type="button" data-profile-liked="1">
          <span class="profile-playlist-card__art profile-playlist-card__art--liked"><span class="material-symbols-rounded">favorite</span></span>
          <strong>Любимые треки</strong><small>${state.favorites.size} ${plural(state.favorites.size, ["трек", "трека", "треков"])}</small>
        </button>`);
      }
      state.playlists.forEach((playlist) => {
        const tracksIn = playlistTracks(playlist);
        cards.push(`<button class="profile-playlist-card" type="button" data-playlist-open="${escapeHtml(playlist.id)}">
          <span class="profile-playlist-card__art">${playlistArtMarkup(playlist)}</span>
          <strong>${escapeHtml(playlist.name)}</strong><small>${tracksIn.length} ${plural(tracksIn.length, ["трек", "трека", "треков"])}</small>
        </button>`);
      });
      cards.push(`<button class="profile-playlist-card" type="button" data-library-downloaded="1">
        <span class="profile-playlist-card__art"><span class="material-symbols-rounded">download_done</span></span>
        <strong>Скачанные</strong><small>${state.userTracks.length} ${plural(state.userTracks.length, ["трек", "трека", "треков"])}</small>
      </button>`);
      playlistsNode.innerHTML = cards.join("");
    }
  }

  function renderProfileUI() {
    const account = currentAccount();
    const guest = $("#profile-guest");
    const accountView = $("#profile-account");
    if (guest) guest.hidden = Boolean(account);
    if (accountView) accountView.hidden = !account;

    const title = $("#profile-title");
    if (title) title.textContent = account ? account.name : "Профиль";
    const subtitle = $("#profile-subtitle");
    if (subtitle) {
      subtitle.textContent = account
        ? `${account.login} · локальный профиль`
        : "Гость · фото хранятся только на этом устройстве";
    }
    const badge = $("#profile-badge-label");
    if (badge) badge.textContent = account ? "Локальный профиль" : "Гостевой режим";

    const settingsName = $("#settings-profile-name");
    if (settingsName) settingsName.textContent = account ? account.name : "Гость";
    const settingsNote = $("#settings-profile-note");
    if (settingsNote) {
      settingsNote.textContent = account
        ? `Локальный профиль · ${state.playlists.length} ${plural(state.playlists.length, ["плейлист", "плейлиста", "плейлистов"])}`
        : "Можно сменить фото и обложку без входа";
    }

    const stats = $("#profile-stats");
    if (stats) {
      const tracksCount = visibleTracks().length;
      const favoritesCount = state.favorites.size;
      stats.innerHTML = `<div class="profile-stat"><strong>${tracksCount}</strong><span>треков</span></div>
        <div class="profile-stat"><strong>${favoritesCount}</strong><span>в избранном</span></div>
        <div class="profile-stat"><strong>${state.playlists.length}</strong><span>плейлистов</span></div>`;
    }

    const playlistsNode = $("#profile-playlists");
    if (playlistsNode) {
      const rows = state.playlists.map((playlist) => {
        const tracks = playlistTracks(playlist);
        return `<button class="profile-playlist" type="button" data-playlist-open="${escapeHtml(playlist.id)}">
          <span class="profile-playlist__art">${playlistArtMarkup(playlist)}</span>
          <span><strong>${escapeHtml(playlist.name)}</strong><small>${tracks.length} ${plural(tracks.length, ["трек", "трека", "треков"])}</small></span>
          <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span>
        </button>`;
      });
      if (state.favorites.size) {
        rows.unshift(`<button class="profile-playlist" type="button" data-profile-liked="1">
          <span class="profile-playlist__art profile-playlist__art--liked"><span class="material-symbols-rounded">favorite</span></span>
          <span><strong>Любимые треки</strong><small>${state.favorites.size} ${plural(state.favorites.size, ["трек", "трека", "треков"])}</small></span>
          <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span>
        </button>`);
      }
      playlistsNode.innerHTML = rows.length
        ? `<div class="profile-playlists__head"><strong>Плейлисты</strong><button class="text-btn" type="button" data-playlist-create>Создать</button></div>${rows.join("")}`
        : `<div class="profile-playlists__head"><strong>Плейлисты</strong><button class="text-btn" type="button" data-playlist-create>Создать</button></div><p class="profile-playlists__empty">Пока нет плейлистов</p>`;
    }

    applyProfileVisuals();
    if (state.screen === "profile") renderProfileScreen();
  }

  function openProfileSheet() {
    renderProfileUI();
    openLayer("profile");
  }

  function switchProfileTab(tab) {
    $$("[data-profile-tab]").forEach((button) => {
      const active = button.dataset.profileTab === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    const login = $("#profile-login-form");
    const register = $("#profile-register-form");
    if (login) login.hidden = tab !== "login";
    if (register) register.hidden = tab !== "register";
  }

  async function registerProfile(event) {
    event?.preventDefault?.();
    const name = String($("#profile-register-name")?.value || "").trim().slice(0, 40);
    const login = String($("#profile-register-email")?.value || "").trim().slice(0, 80);
    const password = String($("#profile-register-password")?.value || "");
    if (!name || !login) {
      showToast("Заполни имя и логин.", { icon: "badge" });
      return;
    }
    if (password.length < 4) {
      showToast("Пароль должен быть не короче 4 символов.", { icon: "lock" });
      return;
    }
    if (!/^[a-zа-я0-9@._+-]+$/i.test(login)) {
      showToast("В логине допустимы буквы, цифры и @ . _ + -", { icon: "badge" });
      return;
    }
    if (findByLogin(login)) {
      showToast("Такой логин уже существует.", { icon: "person_off", error: true });
      return;
    }
    const hash = await hashPassword(password);
    const account = {
      id: uid("user"),
      name,
      login,
      hash,
      createdAt: Date.now(),
      avatar: "",
      cover: "",
    };
    state.accounts.push(account);
    persistAccounts();
    writeSessionId(account.id, true);
    applyProfileVisuals();
    renderProfileUI();
    renderAuth();
    $("#profile-register-form")?.reset();
    showToast(`Добро пожаловать, ${name}!`, { icon: "waving_hand" });
    window.setTimeout(() => goTo("home"), 260);
  }

  async function loginProfile(event) {
    event?.preventDefault?.();
    const login = String($("#profile-login-name")?.value || "").trim();
    const password = String($("#profile-login-password")?.value || "");
    const account = findByLogin(login);
    if (!account) {
      showToast("Профиль не найден. Проверь логин.", { icon: "person_off", error: true });
      return;
    }
    const hash = await hashPassword(password);
    if (hash !== account.hash) {
      showToast("Неверный пароль.", { icon: "lock", error: true });
      return;
    }
    const remember = Boolean($("#profile-remember")?.checked);
    writeSessionId(account.id, remember);
    applyProfileVisuals();
    renderProfileUI();
    renderAuth();
    $("#profile-login-form")?.reset();
    showToast(`С возвращением, ${account.name}!`, { icon: "waving_hand" });
    window.setTimeout(() => goTo("home"), 260);
  }

  function logoutProfile() {
    const account = currentAccount();
    writeSessionId("");
    applyProfileVisuals();
    renderProfileUI();
    switchProfileTab("login");
    showToast(account ? "Ты вышел из профиля" : "Ты и так не в профиле", { icon: "logout" });
  }

  /* -------------------------------- Equalizer -------------------------------- */

  function eqPresetById(id) {
    return EQ_PRESETS.find((preset) => preset.id === id) || EQ_PRESETS[0];
  }

  function eqBandPercent(value) {
    return ((clamp(Number(value) || 0, -12, 12) + 12) / 24) * 100;
  }

  function renderEqUI() {
    const toggle = $("#eq-toggle");
    if (toggle) toggle.checked = Boolean(state.eq.enabled);
    const stateLabel = $("#eq-state");
    if (stateLabel) stateLabel.textContent = state.eq.enabled ? "Вкл" : "Выкл";
    const sub = $("#eq-sub");
    if (sub) {
      sub.textContent = `${EQ_BANDS.length} полос · ${state.eq.enabled ? "активен" : "выключен"}`;
    }
    const presets = $("#eq-presets");
    if (presets) {
      presets.innerHTML = EQ_PRESETS.map((preset) => `
        <button class="chip${state.eq.preset === preset.id ? " is-selected" : ""}" type="button" data-eq-preset="${preset.id}">${escapeHtml(preset.name)}</button>`).join("");
    }
    const container = $("#eq-bands");
    if (container) {
      if (!container.children.length) {
        container.innerHTML = EQ_BANDS.map((band, index) => `
          <label class="eq-band">
            <span>${escapeHtml(band.label)}</span>
            <input type="range" min="-12" max="12" step="0.5" value="${state.eq.bands[index]}" data-eq-band="${index}" aria-label="${escapeHtml(band.label)}">
            <b data-eq-value="${index}">${formatEqGain(state.eq.bands[index])}</b>
          </label>`).join("");
      }
      EQ_BANDS.forEach((band, index) => {
        const input = $(`[data-eq-band="${index}"]`);
        if (input) {
          if (Number(input.value) !== state.eq.bands[index]) input.value = String(state.eq.bands[index]);
          input.style.setProperty("--eq", `${eqBandPercent(state.eq.bands[index])}%`);
        }
        const value = $(`[data-eq-value="${index}"]`);
        if (value) value.textContent = formatEqGain(state.eq.bands[index]);
      });
    }
    updateEqNote();
  }

  function formatEqGain(value) {
    const number = Number(value) || 0;
    if (Math.abs(number) < 0.05) return "0 дБ";
    return `${number > 0 ? "+" : ""}${number.toFixed(1).replace(/\.0$/, "")} дБ`;
  }

  function updateEqNote() {
    const note = $("#settings-eq-note");
    if (!note) return;
    const preset = eqPresetById(state.eq.preset);
    note.textContent = `Пресет «${preset.name}» · ${state.eq.enabled ? "включён" : "выключен"}`;
  }

  function applyEqGains() {
    if (!eqFilters.length) return;
    eqFilters.forEach((filter, index) => {
      const gain = state.eq.enabled ? clamp(Number(state.eq.bands[index]) || 0, -12, 12) : 0;
      try { filter.gain.value = gain; } catch { /* audio graph unavailable */ }
    });
  }

  async function ensureEqGraph() {
    if (eqFailed) throw new Error("eq-unavailable");
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) {
      eqFailed = true;
      throw new Error("eq-unavailable");
    }
    if (!eqContext) {
      eqContext = new Context();
      try {
        eqSource = eqContext.createMediaElementSource(audio);
      } catch {
        eqFailed = true;
        throw new Error("eq-unavailable");
      }
      eqPreamp = eqContext.createGain();
      eqPreamp.gain.value = 1;
      eqFilters = EQ_BANDS.map((band) => {
        const filter = eqContext.createBiquadFilter();
        filter.type = "peaking";
        filter.frequency.value = band.frequency;
        filter.Q.value = 0.9;
        filter.gain.value = 0;
        return filter;
      });
      eqSource.connect(eqPreamp);
      let node = eqPreamp;
      eqFilters.forEach((filter) => {
        node.connect(filter);
        node = filter;
      });
      node.connect(eqContext.destination);
    }
    if (eqContext.state === "suspended") await eqContext.resume();
    applyEqGains();
  }

  async function setEqEnabled(enabled) {
    if (enabled) {
      try {
        await ensureEqGraph();
      } catch {
        state.eq.enabled = false;
        renderEqUI();
        showToast("Эквалайзер недоступен для этого источника.", { icon: "equalizer", error: true });
        return;
      }
    }
    state.eq.enabled = Boolean(enabled);
    applyEqGains();
    persistEq();
    renderEqUI();
    showToast(state.eq.enabled ? "Эквалайзер включён" : "Эквалайзер выключен", { icon: "equalizer" });
  }

  function setEqBand(index, value) {
    const band = clamp(Number(value) || 0, -12, 12);
    state.eq.bands[index] = band;
    state.eq.preset = "custom";
    if (state.eq.enabled) {
      ensureEqGraph().then(applyEqGains).catch(() => {});
    }
    persistEq();
    renderEqUI();
  }

  function applyEqPreset(id) {
    const preset = eqPresetById(id);
    state.eq.preset = preset.id;
    state.eq.bands = preset.gains.map((gain) => clamp(gain, -12, 12));
    if (state.eq.enabled) {
      ensureEqGraph().then(applyEqGains).catch(() => {});
    }
    persistEq();
    renderEqUI();
  }

  function resetEq() {
    applyEqPreset("flat");
    showToast("Эквалайзер сброшен", { icon: "restore" });
  }

  function archiveAudioUrl(meta, identifier, fileName) {
    const safeName = String(fileName || "").split("/").map(encodeURIComponent).join("/");
    const server = String(meta?.server || meta?.d1 || "").replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    const dir = String(meta?.dir || "").replace(/\/+$/, "");
    if (server && dir) return `https://${server}${dir}/${safeName}`;
    return `https://archive.org/download/${encodeURIComponent(identifier)}/${safeName}`;
  }

  async function searchArchiveMusic(query, signal, options = {}) {
    const term = String(query || "").trim() || CATALOG_DEFAULTS.archive;
    const safeTerm = term.replace(/[\\"]/g, " ").trim();
    const fast = options.fast === true;
    const rows = fast ? 8 : Math.min(48, Math.max(10, Math.ceil(state.catalogLimit / 4)));
    const cacheKey = `music:${safeTerm.toLocaleLowerCase("ru")}:${rows}`;
    if (state.catalogBooksCache.has(cacheKey)) return state.catalogBooksCache.get(cacheKey);
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`mediatype:audio AND -collection:librivoxaudio AND -collection:podcasts AND (title:(${safeTerm}) OR creator:(${safeTerm}) OR subject:(${safeTerm}))`)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&fl[]=downloads&rows=${rows}&page=1&output=json&sort[]=downloads+desc`;
    const response = await fetch(searchUrl, { signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const docs = (Array.isArray(data?.response?.docs) ? data.response.docs : [])
      .filter((doc) => doc && doc.identifier)
      .slice(0, rows);
    const details = await Promise.allSettled(docs.map(async (doc) => {
      const identifier = String(doc.identifier);
      const metaResponse = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
        signal,
        headers: { Accept: "application/json" },
      });
      if (!metaResponse.ok) return [];
      const meta = await metaResponse.json();
      const creator = Array.isArray(doc.creator) ? doc.creator[0] : (doc.creator || meta?.metadata?.creator || "Internet Archive");
      const album = cleanBookTitle(Array.isArray(doc.title) ? doc.title[0] : (doc.title || meta?.metadata?.title || term));
      const files = (Array.isArray(meta?.files) ? meta.files : [])
        .filter((file) => /\.mp3$/i.test(String(file.name || "")))
        .filter((file) => !/^(__ia_thumb|.*_spectrogram|.*_sample)/i.test(String(file.name || "")))
        .filter((file) => String(file.source || "original") !== "derivative")
        .sort((a, b) => String(a.name).localeCompare(String(b.name), "en", { numeric: true }));
      const withDuration = files
        .map((file) => ({ file, duration: bookDuration(file.length) }))
        .filter((entry) => entry.duration >= 45 && entry.duration <= 2400);
      const maxTracks = fast ? 2 : 6;
      const picked = (withDuration.length ? withDuration : files.map((file) => ({ file, duration: bookDuration(file.length) }))).slice(0, maxTracks);
      return picked.map(({ file, duration }, index) => {
        const fallbackTitle = String(file.name || "").replace(/\.mp3$/i, "").replace(/^\d+[\s._-]*/, "");
        const title = cleanBookTitle(file.title || fallbackTitle || album) || `${album} · ${index + 1}`;
        return {
          id: `arc-${identifier}-${index}`,
          trackId: `archive-${identifier}-${index}`,
          provider: "archive",
          title,
          artist: String(creator),
          album,
          genre: "Internet Archive",
          cover: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
          audio: archiveAudioUrl(meta, identifier, file.name),
          duration,
          format: "MP3",
          source: "archive",
          full: true,
          addedAt: Date.now(),
        };
      });
    }));
    const seen = new Set();
    const items = [];
    details.forEach((result) => {
      if (result.status !== "fulfilled" || !Array.isArray(result.value)) return;
      result.value.forEach((item) => {
        if (!item || seen.has(item.trackId)) return;
        seen.add(item.trackId);
        items.push(item);
      });
    });
    const limited = items.slice(0, Math.max(30, state.catalogLimit));
    state.catalogBooksCache.set(cacheKey, limited);
    return limited;
  }


  /* -------------------------------- Audiobooks ------------------------------- */

  function bookDuration(value) {
    if (Number.isFinite(Number(value)) && Number(value) > 0) return Number(value);
    const text = String(value || "");
    const parts = text.split(":").map((part) => Number(part));
    if (parts.length === 2 && parts.every(Number.isFinite)) return parts[0] * 60 + parts[1];
    if (parts.length === 3 && parts.every(Number.isFinite)) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return 0;
  }

  function cleanBookTitle(value) {
    return String(value || "")
      .replace(/^_+|_+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  async function searchBooks(query, signal) {
    const term = String(query || "").trim() || CATALOG_DEFAULTS.books;
    const safeTerm = term.replace(/[\\"]/g, " ").trim();
    const rows = Math.min(40, Math.max(12, Math.ceil(state.catalogLimit / 3)));
    const cacheKey = `${safeTerm.toLocaleLowerCase("ru")}:${rows}`;
    if (state.catalogBooksCache.has(cacheKey)) return state.catalogBooksCache.get(cacheKey);
    const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`collection:librivoxaudio AND (title:(${safeTerm}) OR creator:(${safeTerm}))`)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&fl[]=downloads&rows=${rows}&page=1&output=json&sort[]=downloads+desc`;
    const response = await fetch(searchUrl, { signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
    const selected = docs.slice(0, Math.min(16, rows));
    const details = await Promise.allSettled(selected.map(async (doc) => {
      const identifier = String(doc.identifier || "");
      if (!identifier) return null;
      const metaResponse = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`, {
        signal,
        headers: { Accept: "application/json" },
      });
      if (!metaResponse.ok) return null;
      const meta = await metaResponse.json();
      const author = Array.isArray(doc.creator) ? doc.creator[0] : (doc.creator || meta?.metadata?.creator || "LibriVox");
      const title = cleanBookTitle(Array.isArray(doc.title) ? doc.title[0] : (doc.title || meta?.metadata?.title || "Аудиокнига"));
      const files = (Array.isArray(meta?.files) ? meta.files : [])
        .filter((file) => /\.mp3$/i.test(String(file.name || "")) && !/^(__ia_thumb|.*_spectrogram)/i.test(String(file.name || "")))
        .filter((file) => String(file.source || "original") !== "derivative" || /_64kb\.mp3$/i.test(String(file.name || "")))
        .sort((a, b) => String(a.name).localeCompare(String(b.name), "en", { numeric: true }));
      const picked = files.slice(0, 8);
      return picked.map((file, index) => {
        const chapter = cleanBookTitle(file.title || file.name?.replace(/\.mp3$/i, "") || `Глава ${index + 1}`);
        return {
          id: `book-${identifier}-${index}`,
          trackId: `archive-${identifier}-${index}`,
          provider: "archive",
          title: `${title} · ${chapter}`,
          artist: String(author),
          album: title,
          genre: "Аудиокнига",
          cover: `https://archive.org/services/img/${encodeURIComponent(identifier)}`,
          audio: archiveAudioUrl(meta, identifier, file.name),
          duration: bookDuration(file.length),
          format: "MP3",
          source: "audiobook",
          full: true,
          book: true,
          addedAt: Date.now(),
        };
      });
    }));
    const seen = new Set();
    const items = [];
    details.forEach((result) => {
      if (result.status !== "fulfilled" || !Array.isArray(result.value)) return;
      result.value.forEach((item) => {
        if (!item || seen.has(item.trackId)) return;
        seen.add(item.trackId);
        items.push(item);
      });
    });
    const limited = items.slice(0, Math.max(36, state.catalogLimit));
    state.catalogBooksCache.set(cacheKey, limited);
    return limited;
  }



  /* ------------------------------ Books screen ------------------------------ */

  function bookRowMarkup(item) {
    const saved = findSavedCatalog(item.trackId);
    const duration = item.duration ? formatTime(item.duration) : "—";
    return `<div class="catalog-row is-book${saved ? " is-saved" : ""}" data-book-id="${escapeHtml(item.id)}">
      <button class="catalog-row__art catalog-row__art--book" type="button" data-book-play="${escapeHtml(item.id)}" aria-label="Слушать ${escapeHtml(item.title)}">
        ${coverMarkup(item.cover, item.title, item.artist)}
        <span>${icon("play_arrow")}</span>
      </button>
      <div class="catalog-row__copy">
        <button class="catalog-row__title" type="button" data-book-play="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button>
        <span class="catalog-row__sub"><span>${escapeHtml(item.artist)}</span>${item.album && item.album !== item.title ? ` · ${escapeHtml(item.album)}` : ""}</span>
        <span class="catalog-row__source catalog-row__source--book">${icon("auto_stories")}LibriVox</span>
      </div>
      <span class="catalog-row__meta">
        <span class="catalog-row__preview is-full">${duration}</span>
        <span class="catalog-row__actions">
          <button class="catalog-row__add${saved ? " is-saved" : ""}" type="button" data-catalog-save="${escapeHtml(item.id)}" aria-label="${saved ? "Уже в медиатеке" : "Добавить в медиатеку"}" title="${saved ? "Уже в медиатеке" : "Добавить в медиатеку"}">${icon(saved ? "check" : "add")}</button>
          ${catalogDownloadButtonMarkup(item)}
        </span>
      </span>
    </div>`;
  }

  function renderBooks() {
    const list = $("#books-list");
    const stateNode = $("#books-state");
    const count = $("#books-count");
    const summary = $("#books-summary");
    const title = $("#books-title");
    if (summary) {
      summary.textContent = state.booksItems.length
        ? `${state.booksItems.length} ${plural(state.booksItems.length, ["глава", "главы", "глав"])} · полные версии LibriVox`
        : "Аудиокниги в общественном достоянии · полные версии";
    }
    if (count) {
      count.textContent = state.booksStatus === "loading" && !state.booksItems.length
        ? ""
        : `${state.booksItems.length}${state.booksStatus === "loading" ? " · ищу ещё" : ""}`;
    }
    if (title) title.textContent = state.booksQuery && state.booksQuery !== CATALOG_DEFAULTS.books ? `«${state.booksQuery}»` : "Популярное на LibriVox";
    if (!list || !stateNode) return;
    if (state.booksStatus === "loading" && !state.booksItems.length) {
      stateNode.hidden = true;
      list.innerHTML = Array.from({ length: 5 }, () => `<div class="catalog-skeleton" aria-hidden="true"><span></span><div><i></i><i></i></div></div>`).join("");
      return;
    }
    if (state.booksStatus === "error") {
      list.innerHTML = "";
      stateNode.hidden = false;
      stateNode.innerHTML = `<div class="state-card">
        <span class="state-card__icon">${icon("wifi_off")}</span>
        <strong>LibriVox не ответил</strong>
        <p>${escapeHtml(state.booksError || "Проверь интернет и попробуй ещё раз.")}</p>
        <button class="btn btn--tonal" type="button" data-books-retry>Попробовать снова</button>
      </div>`;
      return;
    }
    if (!state.booksItems.length) {
      list.innerHTML = "";
      stateNode.hidden = false;
      stateNode.innerHTML = `<div class="state-card">
        <span class="state-card__icon">${icon("auto_stories")}</span>
        <strong>Книги не нашлись</strong>
        <p>Попробуй название классики на английском — так ищет LibriVox. Например, «Sherlock Holmes» или «Dracula».</p>
      </div>`;
      return;
    }
    stateNode.hidden = true;
    list.innerHTML = state.booksItems.map(bookRowMarkup).join("");
  }

  async function fetchBooks(rawQuery) {
    const query = String(rawQuery ?? state.booksQuery ?? "").trim() || CATALOG_DEFAULTS.books;
    state.booksQuery = query;
    const input = $("#books-search");
    if (input && input.value !== query) input.value = query;
    $("#books-search-form")?.classList.toggle("has-value", query !== CATALOG_DEFAULTS.books);
    $$("#books-quick [data-books-query]").forEach((chip) => {
      chip.classList.toggle("is-selected", chip.dataset.booksQuery === query);
    });
    if (!navigator.onLine) {
      state.booksStatus = "error";
      state.booksError = "Нет подключения. Сохранённые книги останутся в медиатеке.";
      renderBooks();
      return;
    }
    const token = ++state.booksToken;
    state.booksStatus = "loading";
    state.booksError = "";
    renderBooks();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 18000);
    try {
      const items = await searchBooks(query, controller.signal);
      if (token !== state.booksToken) return;
      state.booksItems = registerCatalogItems(items || []);
      state.booksStatus = state.booksItems.length ? "ready" : "empty";
    } catch (error) {
      if (token !== state.booksToken) return;
      state.booksItems = [];
      state.booksStatus = "error";
      state.booksError = error?.name === "AbortError"
        ? "LibriVox отвечает слишком долго. Попробуй ещё раз."
        : "Не удалось получить список книг. Проверь интернет.";
    } finally {
      window.clearTimeout(timer);
      if (token === state.booksToken) renderBooks();
    }
  }

  function ensureBooks() {
    if (state.booksStatus === "idle") fetchBooks(state.booksQuery || CATALOG_DEFAULTS.books);
    else renderBooks();
  }

  function playBookChapter(id) {
    const item = state.booksItems.find((entry) => entry.id === id) || state.runtime.get(id);
    if (!item) return;
    const queue = state.booksItems.map((entry) => entry.id).filter((entryId) => getTrack(entryId) || state.runtime.has(entryId));
    playTrack(id, { queue: queue.length ? queue : [id], autoplay: true, openPlayer: true });
  }

  /* ------------------------------- Karaoke ---------------------------------- */

  function parseLrc(text) {
    const rows = [];
    String(text || "").split(/\r?\n/).forEach((line) => {
      const stamps = [...line.matchAll(/\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g)];
      const content = line.replace(/\[[^\]]*\]/g, "").trim();
      if (!stamps.length || !content) return;
      stamps.forEach((stamp) => {
        const minutes = Number(stamp[1]) || 0;
        const seconds = Number(stamp[2]) || 0;
        const fraction = stamp[3] ? Number(`0.${stamp[3].padEnd(3, "0")}`) : 0;
        rows.push({ time: minutes * 60 + seconds + fraction, text: content });
      });
    });
    return rows.sort((a, b) => a.time - b.time);
  }

  function plainLyricsToLines(text) {
    const rows = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const duration = currentDuration() || 180;
    const step = Math.max(2.4, duration / Math.max(rows.length, 1));
    return rows.map((line, index) => ({ time: index * step, text: line }));
  }

  function karaokeCleanQuery(track) {
    return {
      title: cleanMatchTitle(track?.title || ""),
      artist: String(track?.artist || "").replace(/\s*[·-]\s*(spotify|soundcloud|youtube|audius).*$/i, "").trim(),
      duration: Math.round(Number(track?.duration) || 0),
    };
  }

  async function fetchLyrics(track) {
    const key = `${track.title}|${track.artist}|${track.duration}`.toLocaleLowerCase("ru");
    if (state.karaoke.cache.has(key)) return state.karaoke.cache.get(key);
    const { title, artist, duration } = karaokeCleanQuery(track);
    // lyrics.ovh answers in well under a second; LRCLIB has synced timings but
    // can be slow or blocked, so it is the second attempt.
    const attempts = [
      {
        url: `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`,
        source: "lyrics.ovh",
        parse: (data) => data?.lyrics ? plainLyricsToLines(data.lyrics) : null,
      },
      {
        url: `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}${duration ? `&duration=${duration}` : ""}`,
        source: "LRCLIB",
        parse: (data) => data?.syncedLyrics ? parseLrc(data.syncedLyrics) : data?.plainLyrics ? plainLyricsToLines(data.plainLyrics) : null,
      },
      {
        url: `https://lrclib.net/api/search?q=${encodeURIComponent(`${artist} ${title}`.trim())}`,
        source: "LRCLIB",
        parse: (data) => {
          const entry = Array.isArray(data) ? data.find((item) => item && (item.syncedLyrics || item.plainLyrics)) : data;
          return entry ? (entry.syncedLyrics ? parseLrc(entry.syncedLyrics) : plainLyricsToLines(entry.plainLyrics)) : null;
        },
      },
    ];
    for (const attempt of attempts) {
      try {
        const data = await fetchJson(attempt.url, 15000);
        const lines = attempt.parse(data);
        if (lines?.length) {
          const value = { lines, synced: true, source: attempt.source };
          state.karaoke.cache.set(key, value);
          return value;
        }
      } catch {
        /* try the next endpoint */
      }
    }
    return null;
  }

  function renderKaraoke() {
    const status = $("#karaoke-status");
    const list = $("#karaoke-lyrics");
    const sub = $("#karaoke-sub");
    if (sub) sub.textContent = state.currentTrack ? `${state.currentTrack.title} — ${state.currentTrack.artist}` : "Подпевай — строки подсветятся сами";
    if (!list || !status) return;
    if (!state.currentTrack) {
      status.textContent = "Сначала включи трек.";
      list.innerHTML = "";
      return;
    }
    if (!state.karaoke.lines.length) {
      status.textContent = state.karaoke.loading ? "Ищу текст песни…" : "Текст не найден";
      list.innerHTML = `<button class="karaoke-line karaoke-line--empty" type="button" disabled>Для этого трека текста пока нет — но петь можно под музыку.</button>`;
      return;
    }
    status.textContent = `${state.karaoke.lines.length} строк · текст найден${state.karaoke.micOn ? " · микрофон включён" : ""}`;
    list.innerHTML = state.karaoke.lines.map((line, index) => `<button class="karaoke-line" type="button" data-karaoke-line="${index}" data-time="${line.time}">${escapeHtml(line.text)}</button>`).join("");
    highlightKaraokeLine(true);
  }

  function highlightKaraokeLine(force = false) {
    if (!state.karaoke.lines.length) return;
    if (!state.karaoke.open && !force) return;
    const time = audio.currentTime || 0;
    let active = -1;
    for (let index = 0; index < state.karaoke.lines.length; index += 1) {
      if (state.karaoke.lines[index].time <= time + 0.12) active = index;
      else break;
    }
    if (active === state.karaoke.active && !force) return;
    state.karaoke.active = active;
    const list = $("#karaoke-lyrics");
    if (!list) return;
    [...list.children].forEach((line, index) => {
      line.classList.toggle("is-active", index === active);
      line.classList.toggle("is-past", index < active);
    });
    const node = list.children[active];
    if (node && state.karaoke.open) {
      const top = node.offsetTop - list.clientHeight * 0.4;
      list.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }

  async function openKaraoke() {
    if (!state.currentTrack) {
      showToast("Сначала включи трек, чтобы подпевать.", { icon: "mic" });
      return;
    }
    state.karaoke.open = true;
    state.karaoke.loading = true;
    state.karaoke.lines = [];
    state.karaoke.active = -1;
    renderKaraoke();
    openLayer("karaoke");
    const track = state.currentTrack;
    const token = ++state.karaoke.token;
    const result = await fetchLyrics(track);
    if (token !== state.karaoke.token || !state.karaoke.open) return;
    state.karaoke.loading = false;
    state.karaoke.lines = result?.lines || [];
    renderKaraoke();
    if (!result?.lines) showToast("Текст не нашёлся — можно петь под музыку.", { icon: "lyrics", duration: 3200 });
  }

  function updateKaraokeMic() {
    const k = state.karaoke;
    if (!k.micOn || !k.micAnalyser) return;
    const data = new Uint8Array(k.micAnalyser.fftSize);
    k.micAnalyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let index = 0; index < data.length; index += 1) {
      const value = (data[index] - 128) / 128;
      sum += value * value;
    }
    const rms = Math.sqrt(sum / data.length);
    const singing = rms > 0.035 && !audio.paused;
    k.micFrames += 1;
    if (singing) k.micHits += 1;
    const score = k.micFrames ? Math.min(100, Math.round((k.micHits / k.micFrames) * 118)) : 0;
    const scoreNode = $("#karaoke-score");
    if (scoreNode) scoreNode.hidden = false;
    const valueNode = $("#karaoke-score-value");
    if (valueNode) valueNode.textContent = `${score}%`;
    const list = $("#karaoke-lyrics");
    list?.classList.toggle("is-sung", singing);
    k.micRaf = window.requestAnimationFrame(updateKaraokeMic);
  }

  async function toggleKaraokeMic() {
    const k = state.karaoke;
    if (k.micOn) {
      stopKaraokeMic();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const Context = window.AudioContext || window.webkitAudioContext;
      const context = new Context();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      k.micStream = stream;
      k.micContext = context;
      k.micAnalyser = analyser;
      k.micOn = true;
      k.micHits = 0;
      k.micFrames = 0;
      const button = $("#karaoke-mic");
      button?.classList.add("is-live");
      const label = $("#karaoke-mic-label");
      if (label) label.textContent = "Выключить микрофон";
      renderKaraoke();
      updateKaraokeMic();
    } catch {
      showToast("Микрофон недоступен. Разреши доступ в настройках браузера.", { icon: "mic_off", error: true });
    }
  }

  function stopKaraokeMic() {
    const k = state.karaoke;
    if (k.micRaf) window.cancelAnimationFrame(k.micRaf);
    k.micRaf = 0;
    k.micStream?.getTracks?.().forEach((track) => track.stop());
    k.micContext?.close?.().catch?.(() => {});
    k.micStream = null;
    k.micContext = null;
    k.micAnalyser = null;
    k.micOn = false;
    k.micHits = 0;
    k.micFrames = 0;
    $("#karaoke-mic")?.classList.remove("is-live");
    const label = $("#karaoke-mic-label");
    if (label) label.textContent = "Включить микрофон";
    const score = $("#karaoke-score");
    if (score) score.hidden = true;
    $("#karaoke-lyrics")?.classList.remove("is-sung");
    renderKaraoke();
  }

  function closeKaraoke() {
    state.karaoke.open = false;
    state.karaoke.token += 1;
    stopKaraokeMic();
  }

  /* ------------------------------ Jam / party -------------------------------- */

  /* Shared radio is peer-to-peer. WebRTC needs a tiny signalling exchange, and
     the public PeerJS server is blocked on many networks, so Lumen uses ntfy.sh:
     a free HTTP pub/sub service that works through the same firewall as the
     rest of the app. No account, no server of our own. */
  const JAM_SIGNAL = "https://ntfy.sh";
  const JAM_STUN = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun.sipnet.ru:3478" },
    // Public TURN relays make the room work behind symmetric NAT and mobile
    // carriers, where STUN-only WebRTC never establishes a direct path.
    { urls: "turn:openrelay.metered.ca:80", username: "openrelayproject", credential: "openrelayproject" },
    { urls: "turn:openrelay.metered.ca:443", username: "openrelayproject", credential: "openrelayproject" },
    { urls: "turns:openrelay.metered.ca:443?transport=tcp", username: "openrelayproject", credential: "openrelayproject" },
  ];

  function jamCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let index = 0; index < 4; index += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    return `LUMEN-${code}`;
  }

  function jamStatus(text) {
    state.jam.status = text;
    const node = $("#jam-role");
    if (node) node.textContent = text;
  }

  function jamSessionId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function jamTopic(suffix) {
    const room = String(state.jam.code || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return `lumen-jam-${room}-${suffix}`;
  }

  async function jamPublish(topic, payload) {
    const response = await fetch(`${JAM_SIGNAL}/${topic}`, {
      method: "POST",
      headers: { "Cache": "no", "Content-Type": "text/plain" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error(`signal-${response.status}`);
  }

  function jamSubscribe(topic, handler) {
    const source = new EventSource(`${JAM_SIGNAL}/${topic}/sse`);
    source.onmessage = (event) => {
      try {
        const envelope = JSON.parse(event.data || "{}");
        if (!envelope?.message) return;
        const payload = JSON.parse(envelope.message);
        if (!payload || typeof payload !== "object") return;
        if (payload.ts && Date.now() - Number(payload.ts) > 180000) return;
        handler(payload);
      } catch {
        /* Ignore unrelated ntfy traffic. */
      }
    };
    state.jam.sources.push(source);
    return source;
  }

  function jamWaitSourceOpen(source, timeout = 3500) {
    if (!source || source.readyState === 1) return Promise.resolve(true);
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        source.removeEventListener("open", onOpen);
        resolve(value);
      };
      const onOpen = () => finish(true);
      const timer = window.setTimeout(() => finish(false), timeout);
      source.addEventListener("open", onOpen);
    });
  }

  function jamCloseSignals() {
    state.jam.sources.forEach((source) => {
      try { source.close(); } catch { /* already closed */ }
    });
    state.jam.sources = [];
  }

  async function jamWaitIce(pc, timeout = 4500) {
    if (pc.iceGatheringState === "complete") return;
    await new Promise((resolve) => {
      const timer = window.setTimeout(done, timeout);
      function done() {
        window.clearTimeout(timer);
        pc.removeEventListener("icegatheringstatechange", check);
        resolve();
      }
      function check() {
        if (pc.iceGatheringState === "complete") done();
      }
      pc.addEventListener("icegatheringstatechange", check);
    });
  }

  function jamTrackPayload() {
    const track = state.currentTrack;
    if (!track) return null;
    const streamable = Boolean(track.audio) && !String(track.audio).startsWith("blob:");
    return {
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album || "",
      cover: track.cover || "",
      duration: Number(track.duration) || 0,
      source: track.source,
      provider: track.provider || track.source,
      format: track.format || "",
      audio: streamable ? track.audio : "",
      scId: track.scId || "",
      videoId: track.videoId || "",
      external: Boolean(track.external || streamable),
      playable: streamable || track.source === "soundcloud",
    };
  }

  function jamBroadcast(force = false) {
    const jam = state.jam;
    if (jam.role !== "host" || !jam.channel || jam.channel.readyState !== "open") return;
    const now = Date.now();
    if (!force && now - jam.lastSent < 1200) return;
    jam.lastSent = now;
    try {
      jam.channel.send(JSON.stringify({
        type: "state",
        track: jamTrackPayload(),
        playing: !audio.paused,
        time: Number(audio.currentTime) || 0,
        queue: state.queue.slice(0, 60),
      }));
    } catch {
      /* channel is closing */
    }
  }

  function renderJam() {
    const jam = state.jam;
    const idle = $("#jam-idle");
    const room = $("#jam-room");
    const join = $("#jam-join-form");
    if (idle) idle.hidden = Boolean(jam.role);
    if (room) room.hidden = !jam.role;
    if (join) join.hidden = !(jam.loading || state.jamJoinOpen);
    const code = $("#jam-code-value");
    if (code) code.textContent = jam.code || "—";
    if (jam.role) {
      jamStatus(jam.role === "host"
        ? (jam.channel?.readyState === "open" ? "Гость в комнате — музыка синхронизирована" : "Комната создана — жду гостя")
        : (jam.channel?.readyState === "open" ? "Ты в комнате" : "Подключаюсь к ведущему…"));
    }
    const title = $("#jam-now-title");
    const stateNode = $("#jam-now-state");
    if (title) title.textContent = state.currentTrack?.title || "Тишина";
    if (stateNode) {
      stateNode.textContent = state.currentTrack
        ? `${state.currentTrack.artist} · ${audio.paused ? "на паузе" : "играет"}`
        : jam.role === "host" ? "Включи трек — гости услышат его сразу" : "Жду, когда ведущий включит трек";
    }
  }

  function jamApplyState(payload) {
    if (!payload) return;
    const jam = state.jam;
    if (jam.role !== "guest") return;
    const track = payload.track;
    if (track && track.playable && track.id !== state.currentId) {
      const existing = getTrack(track.id);
      const record = existing || {
        ...track,
        id: track.id,
        cover: track.cover || fallbackCover(track.title, track.artist),
        duration: Number(track.duration) || 0,
        format: track.format || "AUDIO",
        addedAt: Date.now(),
        external: Boolean(track.external),
      };
      if (!existing) state.runtime.set(track.id, record);
      playTrack(track.id, { queue: payload.queue?.length ? payload.queue : [track.id], autoplay: Boolean(payload.playing), openPlayer: false });
    }
    const drift = Math.abs((audio.currentTime || 0) - Number(payload.time || 0));
    if (jam.channel?.readyState === "open" && drift > 1.8 && Number.isFinite(Number(payload.time))) {
      audio.currentTime = Number(payload.time);
    }
    if (payload.playing && audio.paused) playCurrent();
    if (!payload.playing && !audio.paused) pauseCurrent();
    renderJam();
  }

  function jamHandleChannel(channel) {
    const jam = state.jam;
    jam.channel = channel;
    channel.onopen = () => {
      jamStatus(jam.role === "host" ? "Гость в комнате" : "Ты в комнате");
      renderJam();
      jamBroadcast(true);
    };
    channel.onclose = () => {
      jamStatus("Соединение закрыто");
      renderJam();
    };
    channel.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data || "{}");
        if (data.type === "state") jamApplyState(data);
        else if (data.type === "hello") jamBroadcast(true);
      } catch {
        /* malformed message */
      }
    };
    jam.channel = channel;
  }

  function jamReset() {
    const jam = state.jam;
    jamCloseSignals();
    try { jam.channel?.close?.(); } catch { /* already closed */ }
    try { jam.pc?.close?.(); } catch { /* already closed */ }
    jam.channel = null;
    jam.pc = null;
    jam.role = "";
    jam.code = "";
    jam.loading = false;
    jam.session = "";
    jam.guestSession = "";
    jam.remote = null;
    window.clearInterval(jam.syncTimer);
    window.clearInterval(jam.retryTimer);
    jam.retryTimer = 0;
  }

  async function jamCreate() {
    const jam = state.jam;
    if (jam.role) return;
    jam.loading = true;
    state.jamJoinOpen = false;
    jam.code = jamCode();
    jam.role = "host";
    jam.session = jamSessionId();
    renderJam();
    jamStatus("Создаю комнату…");
    try {
      const pc = new RTCPeerConnection({ iceServers: JAM_STUN });
      jam.pc = pc;
      const channel = pc.createDataChannel("lumen", { ordered: true });
      jamHandleChannel(channel);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          jamStatus("Связь с гостем потеряна");
          renderJam();
        }
      };
      jamSubscribe(jamTopic("join"), async (message) => {
        if (message.kind !== "join" || !message.session) return;
        if (jam.channel?.readyState === "open") return;
        jam.guestSession = message.session;
        try {
          jamStatus("Гость подключается…");
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await jamWaitIce(pc);
          const offerPayload = {
            kind: "offer",
            session: message.session,
            ts: Date.now(),
            sdp: pc.localDescription.sdp,
          };
          // The guest may still be opening its SSE stream. Repeat the offer so
          // a fast first publish cannot be lost.
          for (let attempt = 0; attempt < 3; attempt += 1) {
            await jamPublish(jamTopic("offer"), { ...offerPayload, ts: Date.now() });
            if (jam.channel?.readyState === "open") break;
            await new Promise((resolve) => window.setTimeout(resolve, 1000));
          }
        } catch {
          jamStatus("Не удалось отправить приглашение");
        }
        renderJam();
      });
      jamSubscribe(jamTopic("answer"), async (message) => {
        if (message.kind !== "answer" || message.session !== jam.guestSession) return;
        if (pc.signalingState === "stable") return;
        try {
          await pc.setRemoteDescription({ type: "answer", sdp: message.sdp });
          jamStatus("Гость подключился");
        } catch {
          jamStatus("Не удалось завершить подключение");
        }
        renderJam();
      });
      jam.loading = false;
      jamStatus("Комната создана — жду гостя");
      renderJam();
    } catch {
      jam.loading = false;
      jamStatus("Не удалось создать комнату");
      showToast("Не удалось создать комнату. Проверь интернет.", { icon: "groups", error: true });
      jamReset();
      renderJam();
    }
  }

  async function jamJoin(code) {
    const jam = state.jam;
    const target = String(code || "").trim().toUpperCase();
    if (!target) return;
    jam.loading = true;
    state.jamJoinOpen = false;
    jam.code = target;
    jam.role = "guest";
    jam.session = jamSessionId();
    renderJam();
    jamStatus("Подключаюсь к комнате…");
    try {
      const pc = new RTCPeerConnection({ iceServers: JAM_STUN });
      jam.pc = pc;
      pc.ondatachannel = (event) => jamHandleChannel(event.channel);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") {
          jamStatus("Не удалось установить прямое соединение");
          renderJam();
        }
      };
      const offerSource = jamSubscribe(jamTopic("offer"), async (message) => {
        if (message.kind !== "offer" || message.session !== jam.session) return;
        if (pc.signalingState !== "stable") return;
        try {
          await pc.setRemoteDescription({ type: "offer", sdp: message.sdp });
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await jamWaitIce(pc);
          await jamPublish(jamTopic("answer"), {
            kind: "answer",
            session: jam.session,
            ts: Date.now(),
            sdp: pc.localDescription.sdp,
          });
          jam.loading = false;
          jamStatus("Жду подтверждения ведущего…");
          const hello = () => {
            if (jam.channel?.readyState === "open") {
              try { jam.channel.send(JSON.stringify({ type: "hello" })); } catch { /* noop */ }
            } else {
              window.setTimeout(hello, 500);
            }
          };
          hello();
        } catch {
          jamStatus("Не удалось ответить на приглашение");
        }
        renderJam();
      });
      // Do not publish `join` before the offer stream is open, otherwise the
      // host can answer into the void on a cold ntfy connection.
      await jamWaitSourceOpen(offerSource);
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await jamPublish(jamTopic("join"), { kind: "join", session: jam.session, ts: Date.now() });
        if (state.jam.channel?.readyState === "open") break;
        await new Promise((resolve) => window.setTimeout(resolve, 1500));
      }
      jam.loading = false;
      renderJam();
      window.setTimeout(() => {
        if (state.jam.role === "guest" && state.jam.channel?.readyState !== "open") {
          jamStatus("Ведущий не ответил — проверь код комнаты");
          renderJam();
        }
      }, 18000);
    } catch {
      jam.loading = false;
      jamStatus("Комната не найдена");
      jamReset();
      renderJam();
      showToast("Не удалось подключиться. Проверь код и интернет.", { icon: "wifi_off", error: true });
    }
  }

  function jamLeave() {
    const hadRoom = Boolean(state.jam.role);
    jamReset();
    renderJam();
    if (hadRoom) showToast("Ты вышел из совместного радио", { icon: "link_off" });
  }

  function openJam() {
    renderJam();
    openLayer("jam");
  }

  function setupJamSync() {
    window.clearInterval(state.jam.syncTimer);
    state.jam.syncTimer = window.setInterval(() => {
      if (state.jam.role === "host") jamBroadcast(true);
    }, 4000);
  }

  /* --------------------------------- Auth ----------------------------------- */

  function switchAuthTab(tab) {
    const next = tab === "register" ? "register" : "login";
    state.authTab = next;
    $$("#auth-tabs [data-auth-tab]").forEach((button) => {
      const active = button.dataset.authTab === next;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
    $$("[data-auth-switch-tab]").forEach((button) => {
      button.dataset.active = String(button.dataset.authSwitchTab === next);
    });
    const login = $("#auth-login-form");
    const register = $("#auth-register-form");
    if (login) login.hidden = next !== "login";
    if (register) register.hidden = next !== "register";
    const title = $("#auth-title");
    const lead = $("#auth-lead");
    const switchLabel = $("#auth-switch");
    if (title) title.innerHTML = next === "login" ? "С возвращением<br>в Lumen" : "Создай свой<br>музыкальный мир";
    if (lead) {
      lead.textContent = next === "login"
        ? "Войди, чтобы сохранить фонотеку, плейлисты и оформление на этом устройстве."
        : "Один профиль на этом устройстве. Без облака, без подписок — только твоя музыка.";
    }
    if (switchLabel) {
      switchLabel.innerHTML = next === "login"
        ? "Нет профиля? <button type=\"button\" data-auth-switch-tab=\"register\">Создать профиль</button>"
        : "Уже есть профиль? <button type=\"button\" data-auth-switch-tab=\"login\">Войти</button>";
    }
    $("#auth-title")?.focus?.();
  }

  function renderAuth() {
    const account = currentAccount();
    const accountView = $("#auth-account");
    const forms = $("#auth-forms");
    if (accountView) accountView.hidden = !account;
    if (forms) forms.hidden = Boolean(account);
    if (!account) {
      switchAuthTab(state.authTab);
      return;
    }
    const name = $("#auth-account-name");
    const note = $("#auth-account-note");
    if (name) name.textContent = account.name;
    if (note) note.textContent = `${account.login} · профиль хранится только на этом устройстве`;
  }

  function openAuth(tab = "login") {
    state.authTab = tab;
    renderAuth();
    goTo("auth", { focusSearch: false });
    window.setTimeout(() => $(tab === "register" ? "#profile-register-name" : "#profile-login-name")?.focus(), 320);
  }


  function shortcutBlocked(target) {
    const active = document.activeElement;
    const isField = (node) => {
      const tag = node?.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || node?.isContentEditable;
    };
    return isField(target) || isField(active);
  }

  function overlayOpen() {
    return Boolean($(".sheet-layer.is-open")) || $("#confirm-layer")?.classList.contains("is-open");
  }

  function handleKeyboardShortcut(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (shortcutBlocked(event.target)) return;
    const tag = event.target?.tagName;
    const key = String(event.key || "").toLowerCase();

    if (event.code === "Space") {
      if (overlayOpen() || tag === "BUTTON" || tag === "A") return;
      event.preventDefault();
      togglePlayback();
      return;
    }

    if (key === "m") {
      event.preventDefault();
      toggleMute();
      showToast(state.settings.muted ? "Звук выключен" : "Звук включён", {
        icon: state.settings.muted ? "volume_off" : "volume_up",
      });
      return;
    }

    if (key === "f") {
      if (!state.currentId || state.currentTrack?.source === "catalog-preview") return;
      event.preventDefault();
      toggleFavorite(state.currentId);
      return;
    }

    if (key === "/") {
      if (overlayOpen()) return;
      event.preventDefault();
      if (state.screen === "catalog") {
        $("#catalog-search")?.focus();
      } else {
        if (state.screen !== "library") goTo("library");
        window.setTimeout(() => $("#library-search")?.focus(), 320);
      }
      return;
    }

    if (overlayOpen() || !state.currentId) return;

    if (key === "arrowleft" || key === "arrowright") {
      const duration = currentDuration();
      if (!duration) return;
      event.preventDefault();
      const delta = key === "arrowright" ? 5 : -5;
      audio.currentTime = clamp((audio.currentTime || 0) + delta, 0, duration);
      updateSeekUI(audio.currentTime, duration);
      return;
    }

    if (key === "arrowup" || key === "arrowdown") {
      event.preventDefault();
      setVolume((Number(state.settings.volume) || 0) + (key === "arrowup" ? 0.05 : -0.05));
    }
  }

  function bindFeatureEvents() {
    /* Themes ---------------------------------------------------------------- */
    $("#theme-gallery")?.addEventListener("click", (event) => {
      const card = event.target.closest("[data-theme-id]");
      if (card) setTheme(card.dataset.themeId);
    });
    $("#theme-filters")?.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-theme-family]");
      if (!chip) return;
      state.themeFamily = chip.dataset.themeFamily;
      renderThemeUI();
    });

    /* Books ---------------------------------------------------------------- */
    $("#books-search-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      fetchBooks($("#books-search")?.value || CATALOG_DEFAULTS.books);
      $("#books-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("#books-search")?.addEventListener("input", (event) => {
      $("#books-search-form")?.classList.toggle("has-value", Boolean(event.target.value.trim()));
    });
    $("#books-search-clear")?.addEventListener("click", (event) => {
      event.preventDefault();
      const input = $("#books-search");
      if (input) input.value = "";
      $("#books-search-form")?.classList.remove("has-value");
      fetchBooks(CATALOG_DEFAULTS.books);
      input?.focus();
    });
    $("#books-quick")?.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-books-query]");
      if (!chip) return;
      const input = $("#books-search");
      if (input) input.value = chip.dataset.booksQuery;
      fetchBooks(chip.dataset.booksQuery);
    });
    $("#books-state")?.addEventListener("click", (event) => {
      if (event.target.closest("[data-books-retry]")) fetchBooks(state.booksQuery || CATALOG_DEFAULTS.books);
    });

    /* Auth ------------------------------------------------------------------ */
    $("#profile-goto-auth")?.addEventListener("click", () => {
      closeLayer("profile");
      openAuth("login");
    });
    $("#auth-back")?.addEventListener("click", () => goTo("home"));
    $("#auth-tabs")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-auth-tab]");
      if (button) switchAuthTab(button.dataset.authTab);
    });
    $("#auth-switch")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-auth-switch-tab]");
      if (button) switchAuthTab(button.dataset.authSwitchTab);
    });
    $("#auth-guest")?.addEventListener("click", () => {
      goTo("home");
      showToast("Можно слушать без профиля — всё останется на устройстве.", { icon: "person" });
    });
    $("#auth-account-home")?.addEventListener("click", () => goTo("home"));
    $("#auth-account-logout")?.addEventListener("click", () => {
      logoutProfile();
      renderAuth();
    });

    /* Karaoke --------------------------------------------------------------- */
    $("#player-karaoke")?.addEventListener("click", openKaraoke);
    $("#karaoke-mic")?.addEventListener("click", toggleKaraokeMic);
    $("#karaoke-lyrics")?.addEventListener("click", (event) => {
      const line = event.target.closest("[data-karaoke-line]");
      if (!line) return;
      const index = Number(line.dataset.karaokeLine);
      const value = state.karaoke.lines[index];
      if (!value) return;
      audio.currentTime = Math.max(0, value.time);
      updateSeekUI(audio.currentTime, currentDuration());
      state.karaoke.active = -1;
      highlightKaraokeLine(true);
    });

    /* Jam ------------------------------------------------------------------- */
    $("#radio-jam")?.addEventListener("click", openJam);
    $("#player-jam")?.addEventListener("click", openJam);
    $("#jam-create")?.addEventListener("click", jamCreate);
    $("#jam-join-open")?.addEventListener("click", () => {
      state.jamJoinOpen = true;
      renderJam();
      window.setTimeout(() => $("#jam-code")?.focus(), 120);
    });
    $("#jam-join-cancel")?.addEventListener("click", () => {
      state.jamJoinOpen = false;
      renderJam();
    });
    $("#jam-join-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const code = String($("#jam-code")?.value || "").trim();
      if (!code) return;
      state.jamJoinOpen = false;
      jamJoin(code);
    });
    $("#jam-leave")?.addEventListener("click", jamLeave);
    $("#jam-copy-code")?.addEventListener("click", async () => {
      const code = state.jam.code;
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        showToast("Код комнаты скопирован", { icon: "content_copy" });
      } catch {
        showToast(`Код комнаты: ${code}`, { icon: "tag" });
      }
    });

    document.addEventListener("click", (event) => {
      const book = event.target.closest("[data-book-play]");
      if (book) {
        playBookChapter(book.dataset.bookPlay);
        return;
      }
    });
  }

  function bindEvents() {
    bindFeatureEvents();
    $$("[data-goto]").forEach((node) => {
      node.addEventListener("click", () => {
        goTo(node.dataset.goto);
      });
    });

    $$(".screen-scroll").forEach((scroller) => {
      scroller.addEventListener("scroll", () => syncScrollerState(scroller), { passive: true });
    });

    window.addEventListener("resize", () => positionTabGlow(true), { passive: true });
    document.fonts?.ready?.then(() => positionTabGlow(true)).catch(() => {});

    const addButtons = ["#home-add", "#home-empty-add", "#library-add", "#settings-add", "#intro-add"];
    addButtons.forEach((selector) => {
      // The sheet is the hub: files, search and link import live together.
      $(selector)?.addEventListener("click", () => openAddSheet());
    });

    $("#add-files-button")?.addEventListener("click", () => $("#file-input")?.click());
    $("#add-close")?.addEventListener("click", () => closeLayer("add"));
    $("#add-link-open")?.addEventListener("click", () => {
      resetLinkForm();
      openLinkSheet();
    });
    $$("#link-sources [data-link-source]").forEach((button) => {
      button.addEventListener("click", () => {
        state.linkSource = button.dataset.linkSource === "soundcloud" ? "soundcloud" : "spotify";
        updateLinkSourceUI();
        const value = String($("#link-url")?.value || "").trim();
        if (value) previewExternalLink(value);
      });
    });
    $("#online-sources")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-online-source]");
      if (button) switchOnlineSource(button.dataset.onlineSource);
    });
    $("#online-search-form")?.addEventListener("submit", submitOnlineSearch);
    $("#online-results")?.addEventListener("click", (event) => {
      if (event.target.closest("[data-online-action='link']")) {
        openLinkSheet();
        return;
      }
      const row = event.target.closest("[data-online-index]");
      if (row) addOnlineResult(Number(row.dataset.onlineIndex));
    });
    $("#online-search-input")?.addEventListener("input", (event) => {
      if (String(event.target.value || "").trim()) return;
      state.onlineResults = [];
      state.onlineStatus = "idle";
      state.onlineError = "";
      renderOnlineResults([], "idle");
    });
    $("#link-form")?.addEventListener("submit", submitExternalLink);
    $("#link-url")?.addEventListener("input", (event) => {
      const value = event.target.value;
      window.clearTimeout(state.linkTimer);
      state.linkTimer = window.setTimeout(() => previewExternalLink(value), 420);
    });
    $("#link-url")?.addEventListener("paste", (event) => {
      const text = event.clipboardData?.getData("text") || "";
      if (!text) return;
      window.clearTimeout(state.linkTimer);
      window.setTimeout(() => previewExternalLink(text), 30);
    });
    $("#link-title-input")?.addEventListener("input", () => { state.linkTouched = true; });
    $("#link-artist-input")?.addEventListener("input", () => { state.linkTouched = true; });
    $("#link-paste")?.addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (!text) throw new Error("empty");
        const input = $("#link-url");
        if (input) {
          input.value = text;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }
      } catch {
        showToast("Буфер обмена недоступен. Вставь ссылку вручную.", { icon: "download" });
      }
    });
    $("#queue-close")?.addEventListener("click", () => closeLayer("queue"));
    $("#track-menu-close")?.addEventListener("click", () => closeLayer("track"));
    $("#shortcuts-close")?.addEventListener("click", () => closeLayer("shortcuts"));
    $("#settings-shortcuts")?.addEventListener("click", () => openLayer("shortcuts"));
    $("#settings-equalizer")?.addEventListener("click", () => {
      renderEqUI();
      openLayer("eq");
    });
    $("#settings-profile")?.addEventListener("click", () => goTo("profile"));
    $("#home-profile")?.addEventListener("click", () => goTo("profile"));
    $("#player-eq")?.addEventListener("click", () => {
      renderEqUI();
      openLayer("eq");
    });

    $("#playlist-create")?.addEventListener("click", () => {
      state.pendingPlaylistTrackId = null;
      openPlaylistEditor();
    });
    $("#playlist-form")?.addEventListener("submit", savePlaylistForm);
    $("#playlist-play")?.addEventListener("click", () => {
      if (state.openPlaylistId) playPlaylist(state.openPlaylistId);
    });
    $("#playlist-shuffle")?.addEventListener("click", () => {
      if (state.openPlaylistId) playPlaylist(state.openPlaylistId, true);
    });
    $("#playlist-rename")?.addEventListener("click", () => {
      if (state.openPlaylistId) openPlaylistEditor(state.openPlaylistId);
    });
    $("#playlist-remove")?.addEventListener("click", () => {
      if (state.openPlaylistId) removePlaylist(state.openPlaylistId);
    });
    $("#playlist-pick-create")?.addEventListener("click", () => {
      closeLayer("playlist-pick");
      openPlaylistEditor();
    });

    $$("[data-profile-tab]").forEach((button) => {
      button.addEventListener("click", () => switchProfileTab(button.dataset.profileTab));
    });
    $("#profile-login-form")?.addEventListener("submit", loginProfile);
    $("#profile-register-form")?.addEventListener("submit", registerProfile);
    $("#profile-logout")?.addEventListener("click", logoutProfile);
    $("#profile-avatar-button")?.addEventListener("click", () => {
      $("#profile-avatar-input")?.click();
    });
    $("#profile-cover-edit")?.addEventListener("click", () => {
      $("#profile-cover-input")?.click();
    });
    $("#profile-cover-clear")?.addEventListener("click", () => clearProfileImages("cover"));
    $("#profile-reset-images")?.addEventListener("click", () => clearProfileImages("all"));
    $("#profile-avatar-input")?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) setProfileImage("avatar", file);
    });
    $("#profile-cover-input")?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) setProfileImage("cover", file);
    });

    $("#eq-toggle")?.addEventListener("change", (event) => {
      setEqEnabled(event.target.checked);
    });
    $("#eq-reset")?.addEventListener("click", resetEq);
    $("#eq-bands")?.addEventListener("input", (event) => {
      const input = event.target.closest("[data-eq-band]");
      if (!input) return;
      setEqBand(Number(input.dataset.eqBand), Number(input.value));
    });
    $("#eq-presets")?.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-eq-preset]");
      if (chip) applyEqPreset(chip.dataset.eqPreset);
    });

    $("#volume")?.addEventListener("input", (event) => {
      setVolume(Number(event.target.value) / 100);
    });
    $("#volume-toggle")?.addEventListener("click", toggleMute);

    $("#home-search")?.addEventListener("click", () => goTo("catalog", { focusSearch: true }));
    $("#home-settings")?.addEventListener("click", () => goTo("settings"));
    $("#tab-create")?.addEventListener("click", () => openAddSheet());
    $("#desktop-home")?.addEventListener("click", () => goTo("home"));
    $("#now-open-player")?.addEventListener("click", openPlayer);
    $("#now-cover-button")?.addEventListener("click", openPlayer);
    $("#now-karaoke")?.addEventListener("click", openKaraoke);
    $("#mini-device")?.addEventListener("click", () => showToast("Играет на этом устройстве", { icon: "speaker" }));
    $("#mini-favorite")?.addEventListener("click", () => {
      if (state.currentId) toggleFavorite(state.currentId);
    });
    $("#library-search-icon")?.addEventListener("click", () => {
      $("#library-search")?.focus();
      $("#library-search")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("#library-profile")?.addEventListener("click", () => goTo("profile"));
    $("#desktop-settings")?.addEventListener("click", () => goTo("settings"));
    $("#desktop-profile")?.addEventListener("click", () => goTo("profile"));
    $("#profile-page-avatar")?.addEventListener("click", () => currentAccount() ? openProfileSheet() : openAuth("login"));
    $("#profile-page-edit")?.addEventListener("click", () => currentAccount() ? openProfileSheet() : openAuth("login"));
    $("#profile-page-auth")?.addEventListener("click", () => openAuth("login"));
    $("#profile-page-back")?.addEventListener("click", () => navigateBack());
    $("#profile-page-settings")?.addEventListener("click", () => goTo("settings"));
    $("#profile-page-logout")?.addEventListener("click", () => {
      logoutProfile();
      renderProfileScreen();
    });
    $("#desktop-back")?.addEventListener("click", () => {
      if (!navigateBack()) return;
    });
    $("#desktop-forward")?.addEventListener("click", () => {
      const next = screenForward.pop();
      if (!next) return;
      if (state.screen !== next) screenHistory.push(state.screen);
      goTo(next, { fromHistory: true });
      updateDesktopNav();
    });
    $("#home-chips")?.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-home-filter]");
      if (!chip) return;
      if (chip.dataset.homeFilter === "books") {
        goTo("books");
        return;
      }
      state.homeFilter = chip.dataset.homeFilter;
      applyHomeFilter();
    });
    $("#home-quick")?.addEventListener("click", (event) => {
      const tile = event.target.closest("[data-quick]");
      if (!tile) return;
      if (tile.dataset.quick === "favorites") goTo("favorites");
      else if (tile.dataset.quick === "library") goTo("library");
      else if (tile.dataset.quick === "playlists") goTo("library");
      else if (tile.dataset.quick === "catalog") goTo("catalog", { focusSearch: true });
      else if (tile.dataset.quick === "radio") startRandomRadio();
      else if (tile.dataset.quick === "books") goTo("books");
    });
    $("#desktop-search")?.addEventListener("input", (event) => {
      const query = String(event.target.value || "").trim();
      window.clearTimeout(state.desktopSearchTimer);
      if (!query) return;
      state.desktopSearchTimer = window.setTimeout(() => {
        if (state.screen !== "catalog") goTo("catalog");
        state.catalogSource = "all";
        state.catalogFilter = "all";
        state.catalogQuery = query;
        const catalogInput = $("#catalog-search");
        if (catalogInput) catalogInput.value = query;
        updateCatalogSearchUI();
        fetchCatalog(query);
      }, 260);
    });
    $("#desktop-search-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const input = $("#desktop-search");
      const query = String(input?.value || "").trim();
      goTo("catalog");
      state.catalogSource = "all";
      state.catalogFilter = "all";
      state.catalogStatus = "idle";
      state.catalogItems = [];
      state.catalogQuery = query;
      const catalogInput = $("#catalog-search");
      if (catalogInput) catalogInput.value = query;
      $("#catalog-search-form")?.classList.toggle("has-value", Boolean(query));
      updateCatalogSourceUI();
      fetchCatalog(query || defaultCatalogQuery());
      if (input) input.value = "";
    });
    $("#home-player")?.addEventListener("click", openPlayer);
    $("#library-empty-action")?.addEventListener("click", () => {
      const action = $("#library-empty-action")?.dataset.emptyAction;
      if (action === "add") openAddSheet(true);
      else if (action === "create") openPlaylistEditor();
      else resetLibraryFilters();
    });
    $("#favorite-hero-action")?.addEventListener("click", () => goTo("library"));
    $("#favorites-play")?.addEventListener("click", playFavorites);
    $("#library-play-all")?.addEventListener("click", playLibrary);
    $("#library-sort")?.addEventListener("click", cycleSort);

    $("#intro-demo")?.addEventListener("click", () => {
      const demo = visibleDemos()[0] || DEMO_TRACKS[0];
      playTrack(demo.id, { queue: visibleTracks().map((track) => track.id), autoplay: true, openPlayer: true });
    });

    $("#library-search-form")?.addEventListener("submit", (event) => event.preventDefault());
    $("#library-search")?.addEventListener("input", (event) => {
      state.query = event.target.value;
      renderLibrary();
    });
    $("#library-search-clear")?.addEventListener("click", (event) => {
      event.preventDefault();
      state.query = "";
      const input = $("#library-search");
      if (input) input.value = "";
      renderLibrary();
      input?.focus();
    });

    $("#catalog-search-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = $("#catalog-search")?.value.trim() || "";
      if (!value) {
        resetCatalogSearch();
        return;
      }
      fetchCatalog(value);
      $("#catalog-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
    });
    $("#catalog-search")?.addEventListener("input", (event) => {
      const value = String(event.target.value || "").trim();
      window.clearTimeout(state.catalogSearchTimer);
      if (!value) {
        state.catalogSearchTimer = window.setTimeout(resetCatalogSearch, 280);
        return;
      }
      state.catalogSearchTimer = window.setTimeout(() => {
        fetchCatalog(value);
      }, 260);
    });
    $("#catalog-search-clear")?.addEventListener("click", (event) => {
      event.preventDefault();
      resetCatalogSearch();
      $("#catalog-search")?.focus();
    });
    $("#catalog-back")?.addEventListener("click", () => resetCatalogSearch());
    $("#catalog-more")?.addEventListener("click", loadMoreCatalog);
    $("#catalog-state")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-catalog-source]");
      if (button) switchCatalogSource(button.dataset.catalogSource);
    });

    $$("[data-catalog-source]").forEach((button) => {
      button.addEventListener("click", () => switchCatalogSource(button.dataset.catalogSource));
    });

    $("#webplayer-find")?.addEventListener("click", () => {
      const track = getTrack(state.webplayerTrackId);
      if (!track) return;
      const query = `${track.artist || ""} ${cleanMatchTitle(track.title)}`.replace(/\s+/g, " ").trim();
      closeLayer("webplayer");
      state.catalogSource = "soundcloud";
      state.catalogLimit = CATALOG_PAGE_SIZE;
      state.catalogHasMore = false;
      state.catalogStatus = "idle";
      state.catalogItems = [];
      state.catalogFilter = "all";
      state.catalogQuery = query || track.title;
      updateCatalogSourceUI();
      const input = $("#catalog-search");
      if (input) input.value = state.catalogQuery;
      updateCatalogSearchUI();
      goTo("catalog");
    });

    $("#radio-surprise")?.addEventListener("click", startRandomRadio);
    $$("[data-radio-mood]").forEach((button) => {
      button.addEventListener("click", () => {
        startRadio(button.dataset.radioMood, button.dataset.radioLabel || button.textContent.trim());
      });
    });

    $("#file-input")?.addEventListener("change", (event) => {
      const files = [...(event.target.files || [])];
      event.target.value = "";
      if (files.length) importFiles(files);
    });

    $("#confirm-cancel")?.addEventListener("click", closeConfirm);
    $("#confirm-scrim")?.addEventListener("click", closeConfirm);
    $("#confirm-ok")?.addEventListener("click", async () => {
      const action = state.pendingConfirm;
      closeConfirm();
      if (action) {
        try { await action(); } catch { showToast("Не удалось выполнить действие.", { error: true }); }
      }
    });

    $("#settings-clear")?.addEventListener("click", () => {
      openConfirm({
        title: "Очистить фонотеку?",
        text: "Удалятся все треки, включая встроенные демо. Настройки и оформление останутся. Демо можно вернуть в настройках.",
        okLabel: "Очистить",
        onConfirm: clearLibrary,
      });
    });
    $("#settings-restore-demos")?.addEventListener("click", restoreDemos);

    $("#animations-toggle")?.addEventListener("change", (event) => {
      state.settings.animations = event.target.checked;
      persistSettings();
      document.documentElement.classList.toggle("no-animations", !state.settings.animations);
      renderSettings();
    });
    $("#cloud-save")?.addEventListener("click", saveCloudApi);
    $("#cloud-test")?.addEventListener("click", testCloudApi);
    $("#native-audio-test")?.addEventListener("click", testNativeAudio);    $("#cloud-api-url")?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        saveCloudApi();
      }
    });
    $("#logo-presets")?.addEventListener("click", (event) => {
      const button = event.target.closest("[data-logo-preset]");
      if (button) setLogo(button.dataset.logoPreset);
    });
    $("#logo-upload")?.addEventListener("click", () => $("#logo-input")?.click());
    $("#logo-input")?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (file) importLogo(file);
    });
    $("#logo-reset")?.addEventListener("click", () => setLogo("spark"));

    $("#player-close")?.addEventListener("click", closePlayer);
    $("#mini-open")?.addEventListener("click", openPlayer);
    $("#mini-play")?.addEventListener("click", togglePlayback);
    $("#main-play")?.addEventListener("click", togglePlayback);
    $("#prev")?.addEventListener("click", previousTrack);
    $("#next")?.addEventListener("click", () => nextTrack(false));
    $("#shuffle")?.addEventListener("click", toggleShuffle);
    $("#repeat")?.addEventListener("click", cycleRepeat);
    $("#player-favorite")?.addEventListener("click", () => {
      if (state.currentId) toggleFavorite(state.currentId);
    });
    $("#player-more")?.addEventListener("click", () => {
      if (!state.currentId) return;
      if (state.currentTrack?.source === "catalog-preview") {
        showToast("Это превью. Добавь трек в фонотеку из каталога.", { icon: "info" });
        return;
      }
      openTrackMenu(state.currentId);
    });
    $("#player-queue-open")?.addEventListener("click", () => {
      renderQueue();
      openLayer("queue");
    });

    $("#track-menu-play")?.addEventListener("click", () => {
      if (!state.trackMenuId) return;
      const id = state.trackMenuId;
      closeLayer("track");
      playFromRow(id);
    });
    $("#track-menu-favorite")?.addEventListener("click", () => {
      if (state.trackMenuId) toggleFavorite(state.trackMenuId);
    });
    $("#track-menu-download")?.addEventListener("click", () => {
      const track = getTrack(state.trackMenuId);
      closeLayer("track");
      if (!track?.external || track.source !== "soundcloud" || !track.scId) return;
      saveSoundCloudCatalogItem({
        trackId: track.id,
        scId: track.scId,
        title: track.title,
        artist: track.artist,
        album: track.album,
        cover: track.cover,
        duration: track.duration,
        url: track.url,
        provider: "soundcloud",
      });
    });
    $("#track-menu-playlist")?.addEventListener("click", () => {
      if (!state.trackMenuId) return;
      const id = state.trackMenuId;
      closeLayer("track");
      openPlaylistPicker(id);
    });
    $("#track-menu-delete")?.addEventListener("click", () => {
      const id = state.trackMenuId;
      const track = getTrack(id);
      if (!track) return;
      closeLayer("track");
      const demo = track.source === "demo";
      const linked = Boolean(track.external || track.link);
      openConfirm({
        title: demo ? "Скрыть демо-трек?" : linked ? "Удалить из медиатеки?" : "Удалить трек?",
        text: demo
          ? `«${track.title}» исчезнет из фонотеки. Демо можно вернуть только очисткой данных приложения.`
          : linked
            ? `«${track.title}» исчезнет из медиатеки Lumen. В сервисе трек останется, ссылку можно добавить снова.`
            : `«${track.title}» и его обложка удалятся из памяти устройства. Это нельзя отменить.`,
        okLabel: demo ? "Скрыть" : "Удалить",
        onConfirm: () => deleteTrack(id),
      });
    });

    const seek = $("#seek");
    if (seek) {
      seek.addEventListener("pointerdown", () => { state.isSeeking = true; });
      seek.addEventListener("input", () => {
        state.isSeeking = true;
        const duration = currentDuration();
        const position = (Number(seek.value) / 1000) * duration;
        seek.style.setProperty("--seek", `${(Number(seek.value) / 10).toFixed(2)}%`);
        const current = $("#current-time");
        if (current) current.textContent = formatTime(position);
      });
      seek.addEventListener("change", () => {
        const duration = currentDuration();
        const position = (Number(seek.value) / 1000) * duration;
        state.isSeeking = false;
        if (Number.isFinite(position)) audio.currentTime = position;
        updateSeekUI(position, duration);
      });
    }

    /* Dynamic content: track rows, album cards, queue, catalog. */
    document.addEventListener("click", (event) => {
      const closeButton = event.target.closest("[data-close-sheet]");
      if (closeButton) {
        closeLayer(closeButton.dataset.closeSheet);
        return;
      }

      const filterButton = event.target.closest("[data-filter]");
      if (filterButton) {
        state.filter = filterButton.dataset.filter;
        renderLibrary();
        return;
      }

      const catalogFilter = event.target.closest("[data-catalog-filter]");
      if (catalogFilter) {
        state.catalogFilter = catalogFilter.dataset.catalogFilter;
        renderCatalog();
        return;
      }
      if (event.target.closest("[data-catalog-filter-reset]")) {
        state.catalogFilter = "all";
        renderCatalog();
        return;
      }

      const artistButton = event.target.closest("[data-artist]");
      if (artistButton) {
        openArtist(artistButton.dataset.artist);
        return;
      }

      const playlistPick = event.target.closest("[data-playlist-pick]");
      if (playlistPick) {
        const trackId = state.pendingPlaylistTrackId;
        if (trackId) {
          addToPlaylist(playlistPick.dataset.playlistPick, trackId);
          state.pendingPlaylistTrackId = null;
          closeLayer("playlist-pick");
        }
        return;
      }

      const createPlaylist = event.target.closest("[data-playlist-create]");
      if (createPlaylist) {
        state.pendingPlaylistTrackId = null;
        openPlaylistEditor();
        return;
      }

      const openPlaylistCard = event.target.closest("[data-playlist-open]");
      if (openPlaylistCard) {
        openPlaylist(openPlaylistCard.dataset.playlistOpen);
        return;
      }

      const chip = event.target.closest("[data-catalog-query]");
      if (chip) {
        const query = chip.dataset.catalogQuery;
        const input = $("#catalog-search");
        if (input) input.value = query;
        fetchCatalog(query);
        return;
      }

      const retry = event.target.closest("[data-catalog-retry]");
      if (retry) {
        fetchCatalog(state.catalogQuery || defaultCatalogQuery());
        return;
      }
      if (event.target.closest("[data-catalog-default]")) {
        fetchCatalog(defaultCatalogQuery());
        return;
      }

      const catalogLinkAdd = event.target.closest("[data-catalog-link-add]");
      if (catalogLinkAdd) {
        addCatalogExternal(catalogLinkAdd.dataset.catalogLinkAdd);
        return;
      }

      const catalogOpenExternal = event.target.closest("[data-catalog-open-external]");
      if (catalogOpenExternal) {
        const track = getTrack(catalogOpenExternal.dataset.catalogOpenExternal);
        if (track) openWebPlayer(track);
        return;
      }

      const catalogVideo = event.target.closest("[data-catalog-video]");
      if (catalogVideo) {
        const track = getTrack(catalogVideo.dataset.catalogVideo);
        if (track) openWebPlayer(track);
        return;
      }

      const catalogSave = event.target.closest("[data-catalog-save]");
      if (catalogSave) {
        addCatalogToLibrary(catalogSave.dataset.catalogSave);
        return;
      }

      const catalogAdd = event.target.closest("[data-catalog-add]");
      if (catalogAdd) {
        saveCatalogItem(catalogAdd.dataset.catalogAdd);
        return;
      }

      const catalogPlay = event.target.closest("[data-catalog-play]");
      if (catalogPlay) {
        playCatalogPreview(catalogPlay.dataset.catalogPlay);
        return;
      }

      const catalogRow = event.target.closest(".catalog-row[data-catalog-id]");
      if (catalogRow && !event.target.closest("button")) {
        playCatalogPreview(catalogRow.dataset.catalogId);
        return;
      }

      const queueItem = event.target.closest("[data-queue-id]");
      if (queueItem) {
        playTrack(queueItem.dataset.queueId, { queue: state.queue, autoplay: true });
        renderQueue();
        return;
      }

      if (event.target.closest("[data-sidebar-liked]")) {
        goTo("favorites");
        return;
      }

      const trackCard = event.target.closest("[data-track-card]");
      if (trackCard) {
        const id = trackCard.dataset.trackCard;
        const queue = state.recent.map((recentId) => getTrack(recentId)).filter(Boolean).map((track) => track.id);
        playTrack(id, { queue: queue.length ? queue : [id], autoplay: true });
        return;
      }

      if (event.target.closest("[data-profile-liked]")) {
        closeLayer("profile");
        goTo("favorites");
        return;
      }
      const libraryAlbum = event.target.closest("[data-library-album]");
      if (libraryAlbum) {
        const group = state.libraryAlbums?.[Number(libraryAlbum.dataset.libraryAlbum)];
        if (group?.tracks?.length) {
          const queue = group.tracks.map((track) => track.id);
          playTrack(queue[0], { queue, autoplay: true, openPlayer: false });
        }
        return;
      }
      if (event.target.closest("[data-library-liked]")) {
        state.filter = "all";
        goTo("favorites");
        return;
      }
      if (event.target.closest("[data-library-downloaded]")) {
        state.filter = "downloaded";
        goTo("library");
        renderLibrary();
        return;
      }

      const albumCard = event.target.closest("[data-album-index]");
      if (albumCard) {
        const group = state.albumGroups[Number(albumCard.dataset.albumIndex)];
        if (group?.tracks?.length) {
          const queue = group.tracks.map((track) => track.id);
          playTrack(queue[0], { queue, autoplay: true });
        }
        return;
      }

      const trackRow = event.target.closest(".track-row[data-track-id]");
      if (trackRow) {
        const id = trackRow.dataset.trackId;
        const actionNode = event.target.closest("[data-action]");
        const action = actionNode?.dataset.action || "play";
        if (action === "favorite") toggleFavorite(id);
        else if (action === "menu") openTrackMenu(id);
        else if (action === "playlist-remove") removeFromPlaylist(actionNode.dataset.playlistId, id);
        else if (trackRow.closest("#playlist-tracks")) {
          const playlist = playlistById(state.openPlaylistId);
          const queue = playlistTracks(playlist).map((track) => track.id);
          playTrack(id, { queue: queue.length ? queue : [id], autoplay: true });
        } else playFromRow(id);
      }
    });

    document.addEventListener("error", (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement)) return;
      if (image.hasAttribute("data-cover")) {
        swapCover(image);
        return;
      }
      if (image.src !== new URL(PLACEHOLDER, location.href).href) image.src = PLACEHOLDER;
    }, true);

    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        escapeClosesTop();
        return;
      }
      if (event.key === "?" && !shortcutBlocked(event.target)) {
        event.preventDefault();
        openLayer("shortcuts");
        return;
      }
      handleKeyboardShortcut(event);
    });

    window.addEventListener("offline", () => {
      showToast("Нет сети. Доступна сохранённая музыка.", { icon: "wifi_off" });
    });
    window.addEventListener("online", () => {
      if (state.catalogStatus === "offline") fetchCatalog(state.catalogQuery || defaultCatalogQuery());
    });

    const dragIsFile = (event) => [...(event.dataTransfer?.types || [])].includes("Files");
    window.addEventListener("dragenter", (event) => {
      if (!dragIsFile(event)) return;
      event.preventDefault();
      state.dragDepth += 1;
      document.body.classList.add("is-dragging");
    });
    window.addEventListener("dragover", (event) => {
      if (!dragIsFile(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    });
    window.addEventListener("dragleave", (event) => {
      if (!dragIsFile(event)) return;
      state.dragDepth = Math.max(0, state.dragDepth - 1);
      if (state.dragDepth === 0) document.body.classList.remove("is-dragging");
    });
    window.addEventListener("drop", (event) => {
      if (!dragIsFile(event)) return;
      event.preventDefault();
      state.dragDepth = 0;
      document.body.classList.remove("is-dragging");
      if (event.dataTransfer?.files?.length) importFiles(event.dataTransfer.files);
    });

  }

  /* ---------------------------------- Boot ---------------------------------- */

  async function loadStoredLibrary() {
    try {
      const records = await A.db.all();
      state.userTracks = records
        .filter((record) => record?.id && record?.audioBlob)
        .map(hydrateRecord)
        .filter(Boolean)
        .sort((a, b) => (Number(b.addedAt) || 0) - (Number(a.addedAt) || 0));
    } catch {
      showToast("Не удалось открыть локальную фонотеку. Проверь настройки браузера.", { error: true, duration: 5000 });
    }
    state.recent = state.recent.filter((id) => getTrack(id));
    persistRecent();
    state.favorites = new Set([...state.favorites].filter((id) => DEMO_TRACKS.some((track) => track.id === id) || getTrack(id)));
    persistFavorites();
  }

  function syncDesktopPlayerA11y() {
    const sheet = $("#player-sheet");
    if (!sheet) return;
    if (window.matchMedia("(min-width: 901px)").matches) {
      sheet.setAttribute("aria-hidden", "false");
    } else if (!sheet.classList.contains("is-open")) {
      sheet.setAttribute("aria-hidden", "true");
    }
  }

  function setupGestures() {
    const HORIZONTAL = ".home-chips, .album-rail, .playlist-rail, .chip-row, .catalog-sources, .radio-moods, .eq-presets, .profile-tabs, .sheet__actions, .queue-list";
    const DRAG_BLOCK = "input, textarea, select, .seek, .volume, .eq-bands, .queue-list, .profile-tabs, .scroll-area, .online-results, .link-form";
    let touch = null;
    let suppressClickUntil = 0;

    const activeScreen = () => $(`.screen[data-screen="${state.screen}"]`);
    const layerName = (layer) => layer.id.replace(/-layer$/, "");
    const onButton = (target) => Boolean(target.closest?.("button, a, [role='button']"));

    function contextFor(target, x) {
      if ($("#confirm-layer")?.classList.contains("is-open")) return null;
      const layer = target.closest?.(".sheet-layer.is-open");
      if (layer) {
        if (!onButton(target) && target.closest(".sheet__handle, .sheet__head")) {
          return { type: "sheet", layer };
        }
        if (onButton(target) || target.closest(DRAG_BLOCK)) return null;
        return { type: "sheet", layer };
      }
      if (state.playerOpen && target.closest("#player-sheet")) {
        if (onButton(target) || target.closest("input, .seek, .volume, .queue-list, .sheet-layer")) return null;
        if (target.closest("#player-art")) return { type: "art" };
        return { type: "player" };
      }
      if (target.closest("#miniplayer")) return { type: "mini" };
      if (target.closest(".app-main") && !target.closest(HORIZONTAL) &&
          !target.closest("input, textarea, select, .seek, .volume, .player-sheet")) {
        return { type: "screen", edge: x < 30 };
      }
      return null;
    }

    function resetScreen(node) {
      if (!node) return;
      node.classList.remove("is-dragging");
      node.style.transition = "transform 0.22s var(--ease-standard)";
      node.style.transform = "";
      window.setTimeout(() => { node.style.transition = ""; }, 240);
    }

    function dragPlayer(dy) {
      const sheet = $("#player-sheet");
      if (!sheet) return;
      sheet.classList.add("is-dragging");
      sheet.style.setProperty("--drag-progress", String(Math.min(1, dy / 320)));
      sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
      sheet.style.opacity = String(Math.max(0.35, 1 - dy / 560));
    }

    function settlePlayer(close) {
      const sheet = $("#player-sheet");
      if (!sheet) return;
      sheet.classList.remove("is-dragging");
      sheet.style.removeProperty("--drag-progress");
      if (close) {
        closePlayer();
        window.requestAnimationFrame(() => {
          sheet.style.transition = "";
          sheet.style.transform = "";
          sheet.style.opacity = "";
        });
      } else {
        sheet.style.transition = "transform 0.32s var(--ease-emphasized), opacity 0.24s var(--ease-standard)";
        sheet.style.transform = "";
        sheet.style.opacity = "";
        window.setTimeout(() => { sheet.style.transition = ""; }, 340);
      }
    }

    function settleSheet(layer, close) {
      const sheet = layer.querySelector(".sheet");
      if (!sheet) return;
      layer.classList.remove("is-dragging");
      layer.style.removeProperty("--drag-progress");
      if (close) {
        closeLayer(layerName(layer));
        window.requestAnimationFrame(() => {
          sheet.style.transition = "";
          sheet.style.transform = "";
        });
      } else {
        sheet.style.transition = "transform 0.26s var(--ease-standard)";
        sheet.style.transform = "";
        window.setTimeout(() => { sheet.style.transition = ""; }, 280);
      }
    }

    function settleArt(throwOut, dx) {
      const art = $("#player-art");
      if (!art) return;
      if (throwOut) {
        const direction = dx < 0 ? -1 : 1;
        art.style.transition = "transform 0.16s ease-in, opacity 0.14s ease-in";
        art.style.transform = `translate3d(${direction * 130}px, 0, 0) rotate(${direction * 5}deg)`;
        art.style.opacity = "0";
        window.setTimeout(() => {
          if (direction < 0) nextTrack();
          else previousTrack();
          art.style.transition = "transform 0.24s var(--ease-spring), opacity 0.2s";
          art.style.transform = "";
          art.style.opacity = "";
          window.setTimeout(() => { art.style.transition = ""; }, 260);
        }, 150);
      } else {
        art.style.transition = "transform 0.26s var(--ease-spring), opacity 0.2s";
        art.style.transform = "";
        art.style.opacity = "";
        window.setTimeout(() => { art.style.transition = ""; }, 280);
      }
    }

    function onStart(event) {
      if (event.touches.length !== 1) {
        touch = null;
        return;
      }
      const point = event.touches[0];
      const ctx = contextFor(event.target, point.clientX);
      if (!ctx) {
        touch = null;
        return;
      }
      touch = {
        ...ctx,
        x: point.clientX,
        y: point.clientY,
        started: performance.now(),
        axis: "",
        moved: 0,
        changed: false,
      };
    }

    function onMove(event) {
      if (!touch || event.touches.length !== 1) return;
      const point = event.touches[0];
      const dx = point.clientX - touch.x;
      const dy = point.clientY - touch.y;
      if (!touch.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.12) touch.axis = "x";
        else if (Math.abs(dy) > Math.abs(dx) * 1.12) touch.axis = "y";
        else return;
      }
      touch.moved = Math.max(touch.moved, Math.hypot(dx, dy));

      if (touch.type === "screen") {
        if (touch.axis !== "x") return;
        if (event.cancelable) event.preventDefault();
        const node = activeScreen();
        if (!node) return;
        const direction = dx < 0 ? 1 : -1;
        const index = SWIPE_SCREENS.indexOf(state.screen);
        const next = index + direction;
        const allowed = next >= 0 && next < SWIPE_SCREENS.length;
        const resist = allowed ? 0.32 : 0.1;
        touch.changed = true;
        node.classList.add("is-dragging");
        node.style.transform = `translate3d(${dx * resist}px, 0, 0)`;
        return;
      }

      if (touch.type === "sheet") {
        if (touch.axis !== "y" || dy <= 0) return;
        if (event.cancelable) event.preventDefault();
        const sheet = touch.layer.querySelector(".sheet");
        if (!sheet) return;
        touch.changed = true;
        touch.layer.classList.add("is-dragging");
        touch.layer.style.setProperty("--drag-progress", String(Math.min(1, dy / 260)));
        sheet.style.transition = "none";
        sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
        return;
      }

      if (touch.type === "art") {
        if (touch.axis === "x") {
          if (event.cancelable) event.preventDefault();
          const art = $("#player-art");
          if (!art) return;
          touch.changed = true;
          art.style.transition = "none";
          art.style.transform = `translate3d(${dx}px, 0, 0) rotate(${dx * 0.012}deg)`;
          art.style.opacity = String(Math.max(0.55, 1 - Math.abs(dx) / 700));
          return;
        }
        if (touch.axis !== "y" || dy <= 0) return;
        if (event.cancelable) event.preventDefault();
        touch.changed = true;
        dragPlayer(dy);
        return;
      }

      if (touch.type === "player") {
        if (touch.axis !== "y" || dy <= 0) return;
        if (event.cancelable) event.preventDefault();
        touch.changed = true;
        dragPlayer(dy);
        return;
      }

      if (touch.type === "mini") {
        if (touch.axis !== "y" || dy >= 0) return;
        if (event.cancelable) event.preventDefault();
        touch.changed = true;
        const mini = $("#miniplayer");
        if (mini) {
          mini.style.transition = "none";
          mini.style.transform = `translate3d(0, ${Math.max(dy * 0.28, -16)}px, 0)`;
        }
      }
    }

    function onEnd(event) {
      if (!touch) return;
      const point = event.changedTouches[0];
      const dx = point.clientX - touch.x;
      const dy = point.clientY - touch.y;
      const elapsed = Math.max(1, performance.now() - touch.started);
      const vx = dx / elapsed;
      const vy = dy / elapsed;
      const ctx = touch;
      touch = null;
      if (ctx.moved > 14) suppressClickUntil = Date.now() + 380;

      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const horizontal = ctx.axis === "x" && absX > 54 && absX > absY;
      const vertical = ctx.axis === "y" && absY > 54 && absY > absX;

      if (ctx.type === "screen") {
        const node = activeScreen();
        const index = SWIPE_SCREENS.indexOf(state.screen);
        const direction = dx < 0 ? 1 : -1;
        const next = index + direction;
        resetScreen(node);
        if (!horizontal) return;
        if (ctx.edge && dx > 0) {
          if (window.LumenBack?.()) navigator.vibrate?.(6);
          return;
        }
        if (next >= 0 && next < SWIPE_SCREENS.length && (absX > 62 || Math.abs(vx) > 0.4)) {
          goTo(SWIPE_SCREENS[next]);
          navigator.vibrate?.(6);
        }
        return;
      }

      if (ctx.type === "sheet") {
        const close = vertical && (dy > 92 || vy > 0.55);
        settleSheet(ctx.layer, close);
        if (close) navigator.vibrate?.(6);
        return;
      }

      if (ctx.type === "art") {
        if (vertical && (dy > 84 || vy > 0.45)) {
          settlePlayer(true);
          navigator.vibrate?.(6);
          return;
        }
        const throwOut = horizontal && (absX > 46 || Math.abs(vx) > 0.42);
        settleArt(throwOut, dx);
        if (throwOut) navigator.vibrate?.(8);
        return;
      }

      if (ctx.type === "player") {
        if (vertical && (dy > 84 || vy > 0.45)) {
          settlePlayer(true);
          navigator.vibrate?.(6);
          return;
        }
        settlePlayer(false);
        return;
      }

      if (ctx.type === "mini") {
        const mini = $("#miniplayer");
        if (mini) {
          mini.style.transition = "transform 0.22s var(--ease-standard)";
          mini.style.transform = "";
          window.setTimeout(() => { mini.style.transition = ""; }, 240);
        }
        if (ctx.moved > 8 && dy < -30 && Math.abs(dy) > absX * 1.1) {
          openPlayer();
          navigator.vibrate?.(6);
        }
      }
    }

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", () => { touch = null; }, { passive: true });
    document.addEventListener("click", (event) => {
      if (Date.now() >= suppressClickUntil) return;
      suppressClickUntil = 0;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  function setupDesktopShell() {
    if (location.hostname !== "127.0.0.1" || location.port !== "8791") return;
    document.documentElement.dataset.shell = "desktop";
    const sheet = $("#player-sheet");
    if (sheet) sheet.setAttribute("aria-hidden", "false");
    const ping = () => {
      fetch("/__lumen/ping", { method: "POST", cache: "no-store", keepalive: true }).catch(() => {});
    };
    ping();
    window.setInterval(ping, 4000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) ping();
    });
    window.addEventListener("pagehide", () => {
      try {
        navigator.sendBeacon("/__lumen/bye", "bye");
      } catch {}
    });
  }

  async function init() {
    state.sessionId = readSessionId();
    document.documentElement.classList.toggle("native-android", Boolean(window.LumenNative));
    if (state.sessionId && !currentAccount()) state.sessionId = "";
    applyTheme();
    applyProfileVisuals();
    renderEqUI();
    setupDesktopShell();
    setupGestures();
    syncDesktopPlayerA11y();
    window.matchMedia("(min-width: 901px)").addEventListener?.("change", syncDesktopPlayerA11y);
    updateStatusClock();
    window.setInterval(updateStatusClock, 30000);
    setupAudioEvents();
    setupVisualizer();
    setupCoverWatch();
    bindEvents();
    setupJamSync();
    await loadStoredLibrary();
    renderAll();
    renderAuth();
    goTo("home", { keepScroll: true });
    window.requestAnimationFrame(() => positionTabGlow(true));
    const initialScreen = $('.screen[data-screen="home"]');
    if (initialScreen) {
      window.requestAnimationFrame(() => initialScreen.classList.add("is-entering"));
      window.setTimeout(() => initialScreen.classList.remove("is-entering"), SCREEN_ANIMATION_MS + 40);
    }
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    window.LumenBack = () => {
      if ($("#confirm-layer")?.classList.contains("is-open")) { closeConfirm(); return true; }
      const layer = $(".sheet-layer.is-open");
      if (layer) { closeLayer(layer.id.replace(/-layer$/, "")); return true; }
      if (state.playerOpen) { closePlayer(); return true; }
      return navigateBack();
    };
    window.LumenNativeCommand = (command) => {
      if (command === "toggle") togglePlayback();
      else if (command === "next") nextTrack();
      else if (command === "prev") previousTrack();
      else if (command === "open") openPlayer();
      else if (command === "close") closePlayer();
      return true;
    };
    window.LumenDebug = {
      state,
      audio,
      fetchCatalog,
      saveCatalogItem,
      searchYouTubeMusic,
      searchYouTubeMusicReader,
      parseYouTubeMusicHtml,
      parseYouTubeVideoHtml,
      parseYouTubeReaderText,
      parseYouTubeClipReaderText,
      downloadHlsAudio,
      saveSoundCloudCatalogItem,
      playTrack,
      attachFullTrackAudio,
      findFullTrackCandidates,
      scoreFullTrackCandidate,
      cleanMatchTitle,
      fetchBooks,
      openKaraoke,
      openJam,
      openAuth,
      fetchUnifiedCatalog,
      fetchLyrics,
      findArchiveMatch,
    };
  }

  init();
})();
