/* Lumen · core: utilities, IndexedDB, audio metadata and Material You palette */
(() => {
  "use strict";

  const DEFAULT_SEED = "#4285F4";
  const DEFAULT_THEME = "oxocarbon";
  const THEMES = [
    /* Oxocarbon — low-contrast carbon surfaces with electric blue and violet. */
    { id: "oxocarbon", name: "Oxocarbon", seed: "#33B1FF", scheme: "fidelity", family: "lumen", hint: "Oxocarbon · углеродный тёмный интерфейс с синим акцентом" },
    /* Encore — content-first dark UI with Spotify's green accent. */
    { id: "encore-green", name: "Encore Green", seed: "#1DB954", scheme: "fidelity", family: "lumen", hint: "Spotify Encore · тёмный контент-ориентированный интерфейс" },
    /* Pixel OS — фирменные палитры Google Pixel в Material Design 3. */
    { id: "pixel-blue", name: "Pixel Синий", seed: "#4285F4", scheme: "fidelity", family: "pixel", hint: "фирменный синий Pixel OS" },
    { id: "pixel-mint", name: "Pixel Мятный", seed: "#34A853", scheme: "fidelity", family: "pixel", hint: "мятный Pixel" },
    { id: "pixel-cyan", name: "Pixel Бирюза", seed: "#24C1E0", scheme: "fidelity", family: "pixel", hint: "ледяная бирюза Pixel" },
    { id: "pixel-lime", name: "Pixel Лайм", seed: "#B7D33B", scheme: "tonal", family: "pixel", hint: "свежий лайм Pixel" },
    { id: "pixel-sun", name: "Pixel Солнце", seed: "#FBBC05", scheme: "vibrant", family: "pixel", hint: "солнечный жёлтый Pixel" },
    { id: "pixel-coral", name: "Pixel Коралл", seed: "#EA4335", scheme: "vibrant", family: "pixel", hint: "коралловый Pixel" },
    { id: "pixel-rose", name: "Pixel Роза", seed: "#F538A0", scheme: "content", family: "pixel", hint: "яркая роза Pixel" },
    { id: "pixel-violet", name: "Pixel Фиалка", seed: "#A142F4", scheme: "expressive", family: "pixel", hint: "фиалковый Pixel" },
    { id: "pixel-orange", name: "Pixel Апельсин", seed: "#FF6D00", scheme: "vibrant", family: "pixel", hint: "тёплый оранжевый Pixel" },
    { id: "pixel-graphite", name: "Pixel Графит", seed: "#5F6368", scheme: "neutral", family: "pixel", hint: "графитовый Pixel" },
    { id: "pixel-fog", name: "Pixel Туман", seed: "#CAD2DD", scheme: "neutral", family: "pixel", hint: "светлый туман Pixel" },
    /* Material Design 3 — классические роли и чистые акценты. */
    { id: "material-violet", name: "Material Фиолет", seed: "#6750A4", scheme: "tonal", family: "material", hint: "классический фиолет Material 3" },
    { id: "material-indigo", name: "Material Индиго", seed: "#3F51B5", scheme: "fidelity", family: "material", hint: "глубокий индиго" },
    { id: "material-teal", name: "Material Бирюза", seed: "#006A6A", scheme: "fidelity", family: "material", hint: "спокойная бирюза" },
    { id: "material-emerald", name: "Material Изумруд", seed: "#0F9D58", scheme: "fidelity", family: "material", hint: "изумрудный акцент" },
    { id: "material-amber", name: "Material Янтарь", seed: "#FFC107", scheme: "vibrant", family: "material", hint: "янтарное золото" },
    { id: "material-sky", name: "Material Небо", seed: "#0288D1", scheme: "fidelity", family: "material", hint: "ясное небо" },
    { id: "material-rose", name: "Material Роза", seed: "#7D5260", scheme: "content", family: "material", hint: "пыльная роза" },
    /* Lumen — прежние тёплые темы, чтобы ничего не пропало. */
    { id: "sunset", name: "Закат", seed: "#F0A878", scheme: "tonal", family: "lumen", hint: "тёплая терракота" },
    { id: "lavender", name: "Лаванда", seed: "#6750A4", scheme: "tonal", family: "lumen", hint: "мягкий фиолет" },
    { id: "ocean", name: "Океан", seed: "#006A6A", scheme: "tonal", family: "lumen", hint: "глубокий бирюзовый" },
    { id: "forest", name: "Лес", seed: "#3F6B3A", scheme: "tonal", family: "lumen", hint: "спокойный зелёный" },
    { id: "rose", name: "Роза", seed: "#8C4A60", scheme: "tonal", family: "lumen", hint: "пыльная роза" },
    { id: "sakura", name: "Сакура", seed: "#C24772", scheme: "content", family: "lumen", hint: "цветущий розовый" },
    { id: "honey", name: "Мёд", seed: "#8A5A00", scheme: "tonal", family: "lumen", hint: "янтарное золото" },
    { id: "ice", name: "Лёд", seed: "#4C6C9C", scheme: "tonal", family: "lumen", hint: "холодный синий" },
    { id: "lime", name: "Лайм", seed: "#5D6B00", scheme: "tonal", family: "lumen", hint: "свежий оливковый" },
    { id: "granate", name: "Гранат", seed: "#A42332", scheme: "vibrant", family: "lumen", hint: "насыщенный красный" },
    { id: "expressive", name: "Экспрессия", seed: "#FF5C39", scheme: "expressive", family: "lumen", hint: "смелый акцент" },
    { id: "mono", name: "Моно", seed: "#4A4A4A", scheme: "monochrome", family: "lumen", hint: "графит без цвета" },
  ];
  const LOGO_PRESETS = [
    { id: "spark", name: "Искра" },
    { id: "wave", name: "Волна" },
    { id: "disc", name: "Пластинка" },
    { id: "moon", name: "Луна" },
    { id: "flower", name: "Цветок" },
    { id: "orbit", name: "Орбита" },
    { id: "heart", name: "Сердце" },
    { id: "equalizer", name: "Эквалайзер" },
    { id: "star", name: "Звезда" },
    { id: "prism", name: "Призма" },
  ];
  const DB_NAME = "lumen-library";
  const DB_VERSION = 1;
  const STORE = "tracks";
  const AUDIO_EXTENSIONS = new Set(["mp3", "m4a", "aac", "flac", "wav", "ogg", "oga", "opus", "webm"]);

  const DEMO_TRACKS = [
    {
      id: "demo-night-transit",
      title: "Night Transit",
      artist: "Lumen Sessions",
      album: "After Dark",
      cover: "assets/covers/night-transit.svg",
      audio: "assets/audio/night-transit.wav",
      duration: 32,
      format: "WAV",
      source: "demo",
      builtIn: true,
      addedAt: 1,
    },
    {
      id: "demo-weightless",
      title: "Weightless",
      artist: "Lumen Sessions",
      album: "Weightless",
      cover: "assets/covers/weightless.svg",
      audio: "assets/audio/weightless.wav",
      duration: 30,
      format: "WAV",
      source: "demo",
      builtIn: true,
      addedAt: 2,
    },
    {
      id: "demo-afterglow",
      title: "Afterglow",
      artist: "Lumen Sessions",
      album: "Afterglow",
      cover: "assets/covers/afterglow.svg",
      audio: "assets/audio/afterglow.wav",
      duration: 31,
      format: "WAV",
      source: "demo",
      builtIn: true,
      addedAt: 3,
    },
  ];

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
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
      return true;
    } catch {
      /* Private mode or a full storage bucket. */
      return false;
    }
  }

  function formatTime(seconds) {
    const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
    const hours = Math.floor(safe / 3600);
    const minutes = Math.floor((safe % 3600) / 60);
    const rest = String(safe % 60).padStart(2, "0");
    if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${rest}`;
    return `${minutes}:${rest}`;
  }

  function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return "0 МБ";
    const megabytes = value / 1048576;
    if (megabytes < 0.1) return "< 0,1 МБ";
    if (megabytes >= 1024) {
      return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(megabytes / 1024)} ГБ`;
    }
    return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 }).format(megabytes)} МБ`;
  }

  function plural(number, forms) {
    const abs = Math.abs(Number(number)) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return forms[2];
    if (last > 1 && last < 5) return forms[1];
    if (last === 1) return forms[0];
    return forms[2];
  }

  function extensionOf(name) {
    const match = String(name || "").toLowerCase().match(/\.([a-z0-9]+)$/);
    return match ? match[1] : "";
  }

  function formatOf(file) {
    const ext = extensionOf(file?.name);
    if (ext === "oga") return "OGG";
    if (ext === "m4a") return "M4A";
    return (ext || "AUDIO").toUpperCase();
  }

  function isSupportedAudio(file) {
    if (!file) return false;
    const ext = extensionOf(file.name);
    if (AUDIO_EXTENSIONS.has(ext)) return true;
    return String(file.type || "").startsWith("audio/") && Boolean(ext);
  }

  function cleanText(value) {
    return String(value ?? "")
      .replace(/\u0000/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function parseFilename(name) {
    let base = String(name || "").replace(/\.[^.]+$/, "").replace(/_+/g, " ").trim();
    base = base.replace(/^\d{1,3}[\s.\-]+(?=\D)/, "");
    const match = base.match(/^(.{1,64}?)\s+[-–—]\s+(.{1,100})$/);
    if (match && !/^\d+$/.test(match[1].trim())) {
      return { artist: cleanText(match[1]), title: cleanText(match[2]), album: "" };
    }
    return { artist: "Неизвестный исполнитель", title: cleanText(base) || "Без названия", album: "" };
  }

  /* ------------------------------- IndexedDB ------------------------------- */

  let databasePromise = null;

  function openDatabase() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(STORE)) {
            const store = database.createObjectStore(STORE, { keyPath: "id" });
            store.createIndex("addedAt", "addedAt");
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("IndexedDB error"));
      });
    }
    return databasePromise;
  }

  function transactionDone(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction error"));
      transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted"));
    });
  }

  const db = {
    async all() {
      const database = await openDatabase();
      return new Promise((resolve, reject) => {
        const request = database.transaction(STORE, "readonly").objectStore(STORE).getAll();
        request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
        request.onerror = () => reject(request.error);
      });
    },
    async put(record) {
      const database = await openDatabase();
      const transaction = database.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(record);
      await transactionDone(transaction);
      return record;
    },
    async delete(id) {
      const database = await openDatabase();
      const transaction = database.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).delete(id);
      await transactionDone(transaction);
    },
    async clear() {
      const database = await openDatabase();
      const transaction = database.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).clear();
      await transactionDone(transaction);
    },
  };

  /* --------------------------- Audio tag reading --------------------------- */

  const decodeUtf8 = new TextDecoder("utf-8");
  const decodeLatin1 = new TextDecoder("iso-8859-1");
  const decodeUtf16 = new TextDecoder("utf-16");
  const decodeUtf16be = new TextDecoder("utf-16be");
  const decodeWindows1251 = new TextDecoder("windows-1251");

  function decodeBytes(bytes, start, end, encoding = "utf-8") {
    const view = bytes.subarray(start, Math.max(start, end));
    try {
      if (encoding === "utf-16") return decodeUtf16.decode(view);
      if (encoding === "utf-16be") return decodeUtf16be.decode(view);
      if (encoding === "latin1") return decodeLatin1.decode(view);
      if (encoding === "windows-1251") return decodeWindows1251.decode(view);
      return decodeUtf8.decode(view);
    } catch {
      return "";
    }
  }

  function asciiAt(bytes, offset, length) {
    let result = "";
    for (let index = 0; index < length && offset + index < bytes.length; index += 1) {
      result += String.fromCharCode(bytes[offset + index]);
    }
    return result;
  }

  function uint32be(bytes, offset) {
    return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
  }

  function uint32le(bytes, offset) {
    return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
  }

  function uint64be(bytes, offset) {
    return uint32be(bytes, offset) * 4294967296 + uint32be(bytes, offset + 4);
  }

  function syncSafe(bytes, offset) {
    return (
      ((bytes[offset] & 0x7f) << 21) |
      ((bytes[offset + 1] & 0x7f) << 14) |
      ((bytes[offset + 2] & 0x7f) << 7) |
      (bytes[offset + 3] & 0x7f)
    );
  }

  function findZero(bytes, start, end, width = 1) {
    for (let index = start; index + width <= end; index += 1) {
      let allZero = true;
      for (let inner = 0; inner < width; inner += 1) {
        if (bytes[index + inner] !== 0) {
          allZero = false;
          break;
        }
      }
      if (allZero) return index;
    }
    return end;
  }

  function decodeTagText(bytes, start, end, encoding) {
    if (start >= end) return "";
    if (encoding === 0) {
      const slice = bytes.subarray(start, end);
      const hasCyrillicWindows = slice.some((byte) => byte >= 0xc0);
      if (!hasCyrillicWindows) return cleanText(decodeBytes(bytes, start, end, "latin1"));
      const fromLatin = decodeBytes(bytes, start, end, "latin1");
      const fromWindows = decodeBytes(bytes, start, end, "windows-1251");
      const looksLatin1 = /^[\x20-\x7e\u00a0-\u00ff]*$/.test(fromLatin);
      return cleanText(looksLatin1 ? fromLatin : fromWindows);
    }
    if (encoding === 1) {
      const slice = bytes.subarray(start, end);
      const bomBe = slice[0] === 0xfe && slice[1] === 0xff;
      const bomLe = slice[0] === 0xff && slice[1] === 0xfe;
      if (bomBe) return cleanText(decodeBytes(bytes, start + 2, end, "utf-16be"));
      if (bomLe) return cleanText(decodeBytes(bytes, start + 2, end, "utf-16"));
      return cleanText(decodeBytes(bytes, start, end, "utf-16be"));
    }
    if (encoding === 2) return cleanText(decodeBytes(bytes, start, end, "utf-16be"));
    return cleanText(decodeBytes(bytes, start, end, "utf-8"));
  }

  function parseId3(bytes) {
    const tags = {};
    let coverBlob = null;
    if (bytes.length < 10 || asciiAt(bytes, 0, 3) !== "ID3") return { tags, coverBlob };
    const version = bytes[3];
    const flags = bytes[5];
    const size = syncSafe(bytes, 6);
    const tagEnd = Math.min(bytes.length, 10 + size + (flags & 0x10 ? 10 : 0));
    let cursor = 10;

    if (flags & 0x40) {
      if (version <= 3) cursor += 4 + uint32be(bytes, cursor);
      else cursor += syncSafe(bytes, cursor);
    }

    while (cursor + 10 <= tagEnd) {
      const id = asciiAt(bytes, cursor, 4);
      if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const frameSize = version === 4 ? syncSafe(bytes, cursor + 4) : uint32be(bytes, cursor + 4);
      if (!frameSize || cursor + 10 + frameSize > tagEnd) break;
      const dataStart = cursor + 10;
      const dataEnd = dataStart + frameSize;

      try {
        if (id === "TIT2") tags.title = decodeTagText(bytes, dataStart + 1, dataEnd, bytes[dataStart]);
        else if (id === "TPE1") tags.artist = decodeTagText(bytes, dataStart + 1, dataEnd, bytes[dataStart]);
        else if (id === "TALB") tags.album = decodeTagText(bytes, dataStart + 1, dataEnd, bytes[dataStart]);
        else if (id === "TDRC" || id === "TYER") tags.year = decodeTagText(bytes, dataStart + 1, dataEnd, bytes[dataStart]);
        else if (id === "APIC" && !coverBlob) {
          const encoding = bytes[dataStart];
          let mimeEnd = findZero(bytes, dataStart + 1, dataEnd, 1);
          const mime = cleanText(decodeBytes(bytes, dataStart + 1, mimeEnd, "latin1")) || "image/jpeg";
          let imageStart = mimeEnd + 1;
          imageStart += 1; // picture type
          const terminatorWidth = encoding === 1 || encoding === 2 ? 2 : 1;
          imageStart = findZero(bytes, imageStart, dataEnd, terminatorWidth) + terminatorWidth;
          if (imageStart < dataEnd && dataEnd - imageStart > 100) {
            coverBlob = new Blob([bytes.subarray(imageStart, dataEnd)], { type: mime.startsWith("image/") ? mime : "image/jpeg" });
          }
        }
      } catch {
        /* Skip a malformed frame and keep reading. */
      }

      cursor = dataEnd;
    }
    return { tags, coverBlob };
  }

  function parseId3v1(bytes) {
    const tags = {};
    if (bytes.length < 128) return tags;
    const offset = bytes.length - 128;
    if (asciiAt(bytes, offset, 3) !== "TAG") return tags;
    const read = (start, length) => cleanText(decodeBytes(bytes, offset + start, offset + start + length, "windows-1251"));
    tags.title = read(3, 30);
    tags.artist = read(33, 30);
    tags.album = read(63, 30);
    tags.year = read(93, 4);
    return tags;
  }

  function parseFlac(bytes) {
    const result = { tags: {}, coverBlob: null };
    if (bytes.length < 8 || asciiAt(bytes, 0, 4) !== "fLaC") return result;
    let offset = 4;
    while (offset + 4 <= bytes.length) {
      const header = bytes[offset];
      const last = Boolean(header & 0x80);
      const type = header & 0x7f;
      const length = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
      const start = offset + 4;
      const end = start + length;
      if (end > bytes.length) break;

      try {
        if (type === 4) {
          let cursor = start;
          const vendorLength = uint32le(bytes, cursor);
          cursor += 4 + vendorLength;
          const count = uint32le(bytes, cursor);
          cursor += 4;
          for (let index = 0; index < count && cursor + 4 <= end; index += 1) {
            const commentLength = uint32le(bytes, cursor);
            cursor += 4;
            const comment = decodeBytes(bytes, cursor, Math.min(end, cursor + commentLength), "utf-8");
            cursor += commentLength;
            const separator = comment.indexOf("=");
            if (separator < 1) continue;
            const key = comment.slice(0, separator).toUpperCase();
            const value = cleanText(comment.slice(separator + 1));
            if (!value) continue;
            if (key === "TITLE") result.tags.title = value;
            else if (key === "ARTIST") result.tags.artist = value;
            else if (key === "ALBUM") result.tags.album = value;
            else if (key === "DATE") result.tags.year = value;
          }
        } else if (type === 6 && !result.coverBlob) {
          let cursor = start;
          cursor += 4; // picture type
          const mimeLength = uint32le(bytes, cursor);
          cursor += 4;
          const mime = cleanText(decodeBytes(bytes, cursor, cursor + mimeLength, "ascii")) || "image/jpeg";
          cursor += mimeLength;
          const descriptionLength = uint32le(bytes, cursor);
          cursor += 4 + descriptionLength;
          cursor += 16; // width, height, depth, colors
          const dataLength = uint32le(bytes, cursor);
          cursor += 4;
          if (dataLength > 0 && cursor + dataLength <= end) {
            result.coverBlob = new Blob([bytes.subarray(cursor, cursor + dataLength)], {
              type: mime.startsWith("image/") ? mime : "image/jpeg",
            });
          }
        }
      } catch {
        /* Ignore malformed metadata block. */
      }

      offset = end;
      if (last) break;
    }
    return result;
  }

  function readMp4Boxes(bytes, start, end) {
    const boxes = [];
    let cursor = start;
    for (let guard = 0; guard < 4096 && cursor + 8 <= end; guard += 1) {
      let size = uint32be(bytes, cursor);
      const type = asciiAt(bytes, cursor + 4, 4);
      let header = 8;
      if (size === 1) {
        if (cursor + 16 > end) break;
        size = uint64be(bytes, cursor + 8);
        header = 16;
      } else if (size === 0) {
        size = end - cursor;
      }
      if (size < header || cursor + size > end) break;
      boxes.push({ type, start: cursor, dataStart: cursor + header, end: cursor + size });
      cursor += size;
    }
    return boxes;
  }

  function parseMp4(bytes) {
    const result = { tags: {}, coverBlob: null };
    const top = readMp4Boxes(bytes, 0, bytes.length);
    const moov = top.find((box) => box.type === "moov");
    if (!moov) return result;

    const found = [];
    const scan = (start, end, depth = 0) => {
      if (depth > 7) return;
      for (const box of readMp4Boxes(bytes, start, end)) {
        if (box.type === "meta") scan(box.dataStart + 4, box.end, depth + 1);
        else if (box.type === "ilst") found.push(box);
        else if (["udta", "moov", "trak", "mdia", "minf", "stbl", "edts"].includes(box.type)) {
          scan(box.dataStart, box.end, depth + 1);
        }
      }
    };
    scan(moov.dataStart, moov.end);

    for (const list of found) {
      for (const item of readMp4Boxes(bytes, list.dataStart, list.end)) {
        const dataBoxes = readMp4Boxes(bytes, item.dataStart, item.end);
        if (!dataBoxes.length) continue;
        const dataBox = dataBoxes.find((box) => box.type === "data") || dataBoxes[0];
        const valueStart = dataBox.dataStart + 8;
        if (valueStart >= dataBox.end) continue;
        if (item.type === "©nam" || item.type === "©ART" || item.type === "©alb" || item.type === "aART" || item.type === "©day") {
          const value = cleanText(decodeBytes(bytes, valueStart, dataBox.end, "utf-8"));
          if (!value) continue;
          if (item.type === "©nam") result.tags.title = value;
          else if (item.type === "©ART" || item.type === "aART") result.tags.artist ||= value;
          else if (item.type === "©alb") result.tags.album = value;
          else result.tags.year = value;
        } else if (item.type === "covr" && !result.coverBlob) {
          const typeByte = bytes[dataBox.dataStart + 3];
          const mime = typeByte === 14 ? "image/png" : "image/jpeg";
          const start = valueStart;
          if (start < dataBox.end && dataBox.end - start > 100) {
            result.coverBlob = new Blob([bytes.subarray(start, dataBox.end)], { type: mime });
          }
        }
      }
    }
    return result;
  }

  function parseWav(bytes) {
    const result = { tags: {}, coverBlob: null };
    if (bytes.length < 12 || asciiAt(bytes, 0, 4) !== "RIFF") return result;
    let cursor = 12;
    while (cursor + 8 <= bytes.length) {
      const id = asciiAt(bytes, cursor, 4);
      const length = uint32le(bytes, cursor + 4);
      const start = cursor + 8;
      const end = Math.min(bytes.length, start + length);
      if (id === "LIST" && asciiAt(bytes, start, 4) === "INFO") {
        let child = start + 4;
        while (child + 8 <= end) {
          const childId = asciiAt(bytes, child, 4);
          const childLength = uint32le(bytes, child + 4);
          const value = cleanText(decodeBytes(bytes, child + 8, Math.min(end, child + 8 + childLength), "windows-1251"));
          if (childId === "INAM") result.tags.title = value;
          else if (childId === "IART") result.tags.artist = value;
          else if (childId === "IPRD") result.tags.album = value;
          child += 8 + childLength + (childLength % 2);
        }
      }
      cursor = end + (length % 2);
    }
    return result;
  }

  function parseOggComments(bytes) {
    const tags = {};
    let marker = -1;
    const opus = new TextEncoder().encode("OpusTags");
    const vorbis = new Uint8Array([3, 118, 111, 114, 98, 105, 115]);
    const find = (needle) => {
      outer: for (let index = 0; index + needle.length <= bytes.length; index += 1) {
        for (let inner = 0; inner < needle.length; inner += 1) {
          if (bytes[index + inner] !== needle[inner]) continue outer;
        }
        return index;
      }
      return -1;
    };
    marker = find(opus);
    let cursor = marker >= 0 ? marker + 8 : find(vorbis);
    if (cursor < 0) return tags;
    if (marker < 0) cursor += 7;
    try {
      const vendorLength = uint32le(bytes, cursor);
      cursor += 4 + vendorLength;
      const count = uint32le(bytes, cursor);
      cursor += 4;
      for (let index = 0; index < count && cursor + 4 <= bytes.length; index += 1) {
        const length = uint32le(bytes, cursor);
        cursor += 4;
        const comment = decodeBytes(bytes, cursor, Math.min(bytes.length, cursor + length), "utf-8");
        cursor += length;
        const separator = comment.indexOf("=");
        if (separator < 1) continue;
        const key = comment.slice(0, separator).toUpperCase();
        const value = cleanText(comment.slice(separator + 1));
        if (!value) continue;
        if (key === "TITLE") tags.title = value;
        else if (key === "ARTIST") tags.artist = value;
        else if (key === "ALBUM") tags.album = value;
        else if (key === "DATE") tags.year = value;
      }
    } catch {
      /* Ignore malformed comments. */
    }
    return tags;
  }

  async function parseAudioFile(file) {
    const extension = extensionOf(file.name);
    const headLength = Math.min(file.size, 16 * 1024 * 1024);
    const headBuffer = await file.slice(0, headLength).arrayBuffer();
    const bytes = new Uint8Array(headBuffer);
    let tags = {};
    let coverBlob = null;

    try {
      if (extension === "mp3") {
        const parsed = parseId3(bytes);
        tags = parsed.tags;
        coverBlob = parsed.coverBlob;
        if (!tags.title && !tags.artist) {
          const tailBuffer = await file.slice(Math.max(0, file.size - 128)).arrayBuffer();
          tags = { ...parseId3v1(new Uint8Array(tailBuffer)), ...tags };
        }
      } else if (extension === "flac") {
        const parsed = parseFlac(bytes);
        tags = parsed.tags;
        coverBlob = parsed.coverBlob;
      } else if (["m4a", "aac", "mp4"].includes(extension) || /mp4|m4a/.test(file.type)) {
        const parsed = parseMp4(bytes);
        tags = parsed.tags;
        coverBlob = parsed.coverBlob;
      } else if (extension === "wav") {
        const parsed = parseWav(bytes);
        tags = parsed.tags;
        coverBlob = parsed.coverBlob;
      } else if (["ogg", "oga", "opus"].includes(extension)) {
        tags = parseOggComments(bytes);
      }
    } catch {
      /* Metadata is optional; the filename fallback is still useful. */
    }

    const fallback = parseFilename(file.name);
    return {
      title: cleanText(tags.title) || fallback.title,
      artist: cleanText(tags.artist) || fallback.artist,
      album: cleanText(tags.album) || fallback.album,
      year: cleanText(tags.year),
      coverBlob: coverBlob instanceof Blob && coverBlob.size > 0 ? coverBlob : null,
    };
  }

  function readAudioDuration(url) {
    return new Promise((resolve) => {
      const probe = new Audio();
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        probe.removeAttribute("src");
        probe.load();
        resolve(value);
      };
      const timer = window.setTimeout(() => done(0), 12000);
      probe.preload = "metadata";
      probe.addEventListener("loadedmetadata", () => {
        window.clearTimeout(timer);
        const value = Number.isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 0;
        done(value);
      }, { once: true });
      probe.addEventListener("error", () => {
        window.clearTimeout(timer);
        done(-1);
      }, { once: true });
      probe.src = url;
      probe.load();
    });
  }

  function fallbackCover(title, artist) {
    let hash = 0;
    const source = `${title || ""} ${artist || ""}`;
    for (let index = 0; index < source.length; index += 1) hash = (hash * 31 + source.charCodeAt(index)) >>> 0;
    const hue = hash % 360;
    const hue2 = (hue + 58 + (hash % 42)) % 360;
    const initials = source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "A";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="hsl(${hue} 46% 27%)"/>
          <stop offset="1" stop-color="hsl(${hue2} 52% 11%)"/>
        </linearGradient>
        <radialGradient id="r" cx="28%" cy="18%" r="85%">
          <stop offset="0" stop-color="hsl(${hue2} 80% 72%)" stop-opacity=".62"/>
          <stop offset=".55" stop-color="hsl(${hue} 60% 42%)" stop-opacity=".1"/>
          <stop offset="1" stop-color="#08070b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="600" height="600" fill="url(#g)"/>
      <rect width="600" height="600" fill="url(#r)"/>
      <circle cx="474" cy="126" r="168" fill="none" stroke="hsl(${hue} 70% 82%)" stroke-opacity=".17" stroke-width="2"/>
      <circle cx="474" cy="126" r="112" fill="none" stroke="hsl(${hue} 70% 82%)" stroke-opacity=".12" stroke-width="2"/>
      <circle cx="82" cy="528" r="210" fill="hsl(${hue2} 54% 18%)" fill-opacity=".5"/>
      <text x="54" y="468" fill="#fff" fill-opacity=".93" font-family="Roboto, Arial, sans-serif" font-size="152" font-weight="700" letter-spacing="-8">${escapeXml(initials)}</text>
      <text x="58" y="526" fill="#fff" fill-opacity=".46" font-family="Roboto, Arial, sans-serif" font-size="19" letter-spacing="3.5">LUMEN LIBRARY</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function escapeXml(value) {
    return String(value ?? "").replace(/[<>&"']/g, (character) => ({
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      '"': "&quot;",
      "'": "&apos;",
    })[character]);
  }

  /* ------------------------------- Color math ------------------------------- */

  function normalizeHue(hue) {
    return ((hue % 360) + 360) % 360;
  }

  function hexToHsl(hex) {
    let value = String(hex || "").trim().replace(/^#/, "");
    if (value.length === 3) value = value.split("").map((character) => character + character).join("");
    if (!/^[0-9a-f]{6}$/i.test(value)) value = "6750A4";
    const r = parseInt(value.slice(0, 2), 16) / 255;
    const g = parseInt(value.slice(2, 4), 16) / 255;
    const b = parseInt(value.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const lightness = (max + min) / 2;
    let hue = 0;
    let saturation = 0;
    if (max !== min) {
      const delta = max - min;
      saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
      if (max === r) hue = (g - b) / delta + (g < b ? 6 : 0);
      else if (max === g) hue = (b - r) / delta + 2;
      else hue = (r - g) / delta + 4;
      hue /= 6;
    }
    return { h: hue * 360, s: saturation * 100, l: lightness * 100 };
  }

  function hsl(hue, saturation, lightness, alpha = 1) {
    const h = normalizeHue(hue).toFixed(1);
    const s = clamp(saturation, 0, 100).toFixed(1);
    const l = clamp(lightness, 0, 100).toFixed(1);
    if (alpha >= 1) return `hsl(${h} ${s}% ${l}%)`;
    return `hsl(${h} ${s}% ${l}% / ${alpha})`;
  }

  function hslToHex(hue, saturation, lightness) {
    const h = normalizeHue(hue) / 360;
    const s = clamp(saturation, 0, 100) / 100;
    const l = clamp(lightness, 0, 100) / 100;
    const hueToRgb = (p, q, t) => {
      let value = t;
      if (value < 0) value += 1;
      if (value > 1) value -= 1;
      if (value < 1 / 6) return p + (q - p) * 6 * value;
      if (value < 1 / 2) return q;
      if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
      return p;
    };
    let r;
    let g;
    let b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hueToRgb(p, q, h + 1 / 3);
      g = hueToRgb(p, q, h);
      b = hueToRgb(p, q, h - 1 / 3);
    }
    return `#${[r, g, b].map((value) => Math.round(value * 255).toString(16).padStart(2, "0")).join("")}`;
  }

  const MCU_SCHEMES = {
    tonal: "SchemeTonalSpot",
    content: "SchemeContent",
    expressive: "SchemeExpressive",
    vibrant: "SchemeVibrant",
    fidelity: "SchemeFidelity",
    monochrome: "SchemeMonochrome",
    rainbow: "SchemeRainbow",
    fruit: "SchemeFruitSalad",
    neutral: "SchemeNeutral",
  };
  const paletteCache = new Map();

  function withAlpha(hex, alpha) {
    const value = String(hex || "").replace(/^#/, "");
    if (!/^[0-9a-f]{6}$/i.test(value)) return hex;
    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // Exact Material Design 3 dynamic color roles from the official
  // material-color-utilities implementation (HCT + CAM16).
  function materialPalette(seedHex, mode, schemeId) {
    const MCU = window.MCU;
    if (!MCU || !MCU.MaterialDynamicColors || !MCU.Hct) return null;
    const dark = mode === "dark";
    const key = `${seedHex}|${dark ? "dark" : "light"}|${schemeId}`;
    if (paletteCache.has(key)) return paletteCache.get(key);
    try {
      const constructorName = MCU_SCHEMES[schemeId] || MCU_SCHEMES.tonal;
      const Scheme = MCU[constructorName] || MCU.SchemeTonalSpot;
      const scheme = new Scheme(MCU.Hct.fromInt(MCU.argbFromHex(seedHex)), dark, 0);
      const color = (role) => MCU.hexFromArgb(MCU.MaterialDynamicColors[role].getArgb(scheme)).toLowerCase();
      const palette = {
        primary: color("primary"),
        onPrimary: color("onPrimary"),
        primaryContainer: color("primaryContainer"),
        onPrimaryContainer: color("onPrimaryContainer"),
        secondary: color("secondary"),
        onSecondary: color("onSecondary"),
        secondaryContainer: color("secondaryContainer"),
        onSecondaryContainer: color("onSecondaryContainer"),
        tertiary: color("tertiary"),
        onTertiary: color("onTertiary"),
        tertiaryContainer: color("tertiaryContainer"),
        onTertiaryContainer: color("onTertiaryContainer"),
        surface: color("surface"),
        surfaceDim: color("surfaceDim"),
        surfaceLowest: color("surfaceContainerLowest"),
        surfaceLow: color("surfaceContainerLow"),
        surfaceContainer: color("surfaceContainer"),
        surfaceHigh: color("surfaceContainerHigh"),
        surfaceHighest: color("surfaceContainerHighest"),
        onSurface: color("onSurface"),
        onSurfaceVariant: color("onSurfaceVariant"),
        outline: color("outline"),
        outlineVariant: color("outlineVariant"),
        inverseSurface: color("inverseSurface"),
        inverseOnSurface: color("inverseOnSurface"),
        inversePrimary: color("inversePrimary"),
        error: color("error"),
        onError: color("onError"),
        errorContainer: color("errorContainer"),
        onErrorContainer: color("onErrorContainer"),
        scrim: withAlpha(color("scrim"), 0.72),
        shadow: withAlpha(color("shadow"), 0.4),
      };
      paletteCache.set(key, palette);
      return palette;
    } catch (error) {
      console.warn("Material color scheme unavailable", error);
      return null;
    }
  }

  function buildPalette(seedHsl, mode, schemeId = "tonal") {
    const seedHex = hslToHex(seedHsl.h, seedHsl.s, seedHsl.l);
    const exact = materialPalette(seedHex, mode === "light" ? "light" : "dark", schemeId);
    if (exact) return exact;

    const dark = mode === "dark";
    const hue = normalizeHue(seedHsl.h);
    const rawSaturation = clamp(seedHsl.s, 12, 90);
    const saturation = clamp(rawSaturation * 0.8 + 14, 28, 72);
    const secondaryHue = hue + 18;
    const tertiaryHue = hue + 62;

    if (dark) {
      return {
        primary: hsl(hue, clamp(saturation, 58, 86), 79),
        onPrimary: hsl(hue, 55, 14),
        primaryContainer: hsl(hue, clamp(saturation * 0.68, 34, 54), 24),
        onPrimaryContainer: hsl(hue, clamp(saturation * 0.8, 45, 70), 94),
        secondary: hsl(secondaryHue, clamp(saturation * 0.4, 16, 30), 80),
        onSecondary: hsl(secondaryHue, 24, 15),
        secondaryContainer: hsl(secondaryHue, clamp(saturation * 0.36, 14, 26), 23),
        onSecondaryContainer: hsl(secondaryHue, clamp(saturation * 0.46, 22, 38), 92),
        tertiary: hsl(tertiaryHue, clamp(saturation * 0.62, 28, 52), 83),
        onTertiary: hsl(tertiaryHue, 34, 15),
        tertiaryContainer: hsl(tertiaryHue, clamp(saturation * 0.5, 24, 44), 24),
        onTertiaryContainer: hsl(tertiaryHue, clamp(saturation * 0.6, 30, 52), 94),
        surface: hsl(hue, 15, 5.2),
        surfaceDim: hsl(hue, 15, 4),
        surfaceLowest: hsl(hue, 15, 3.2),
        surfaceLow: hsl(hue, 13, 7.8),
        surfaceContainer: hsl(hue, 11, 10),
        surfaceHigh: hsl(hue, 10, 13),
        surfaceHighest: hsl(hue, 9, 16.5),
        onSurface: hsl(hue, 14, 95),
        onSurfaceVariant: hsl(hue, 9, 68),
        outline: hsl(hue, 8, 52),
        outlineVariant: hsl(hue, 9, 22),
        inverseSurface: hsl(hue, 10, 92),
        inverseOnSurface: hsl(hue, 14, 10),
        error: "hsl(6 76% 82%)",
        onError: "hsl(6 76% 16%)",
        errorContainer: "hsl(6 64% 26%)",
        onErrorContainer: "hsl(6 90% 93%)",
        scrim: hsl(hue, 32, 1.8, 0.72),
      };
    }

    return {
      primary: hsl(hue, clamp(saturation, 38, 62), 38),
      onPrimary: "#ffffff",
      primaryContainer: hsl(hue, clamp(saturation * 0.62, 28, 48), 90),
      onPrimaryContainer: hsl(hue, clamp(saturation * 0.8, 36, 58), 13),
      secondary: hsl(secondaryHue, clamp(saturation * 0.34, 13, 25), 37),
      onSecondary: "#ffffff",
      secondaryContainer: hsl(secondaryHue, clamp(saturation * 0.38, 16, 28), 90),
      onSecondaryContainer: hsl(secondaryHue, clamp(saturation * 0.48, 22, 34), 14),
      tertiary: hsl(tertiaryHue, clamp(saturation * 0.47, 22, 40), 37),
      onTertiary: "#ffffff",
      tertiaryContainer: hsl(tertiaryHue, clamp(saturation * 0.5, 24, 42), 91),
      onTertiaryContainer: hsl(tertiaryHue, clamp(saturation * 0.56, 28, 46), 13),
      surface: hsl(hue, 30, 98.2),
      surfaceDim: hsl(hue, 20, 87),
      surfaceLowest: "#ffffff",
      surfaceLow: hsl(hue, 26, 96.4),
      surfaceContainer: hsl(hue, 24, 94.6),
      surfaceHigh: hsl(hue, 22, 92.2),
      surfaceHighest: hsl(hue, 20, 89.6),
      onSurface: hsl(hue, 12, 12),
      onSurfaceVariant: hsl(hue, 9, 31),
      outline: hsl(hue, 7, 47),
      outlineVariant: hsl(hue, 9, 80),
      inverseSurface: hsl(hue, 12, 20),
      inverseOnSurface: hsl(hue, 24, 96),
      error: "hsl(4 66% 40%)",
      onError: "#ffffff",
      errorContainer: "hsl(6 100% 92%)",
      onErrorContainer: "hsl(6 74% 18%)",
      scrim: hsl(hue, 30, 8, 0.44),
    };
  }

  function applyPalette(seedHex, mode, schemeId = "tonal", root = document.documentElement) {
    const palette = buildPalette(hexToHsl(seedHex || DEFAULT_SEED), mode === "light" ? "light" : "dark", schemeId);
    const map = {
      "md-primary": "primary",
      "md-on-primary": "onPrimary",
      "md-primary-container": "primaryContainer",
      "md-on-primary-container": "onPrimaryContainer",
      "md-secondary": "secondary",
      "md-on-secondary": "onSecondary",
      "md-secondary-container": "secondaryContainer",
      "md-on-secondary-container": "onSecondaryContainer",
      "md-tertiary": "tertiary",
      "md-on-tertiary": "onTertiary",
      "md-tertiary-container": "tertiaryContainer",
      "md-on-tertiary-container": "onTertiaryContainer",
      "md-surface": "surface",
      "md-surface-dim": "surfaceDim",
      "md-surface-container-lowest": "surfaceLowest",
      "md-surface-container-low": "surfaceLow",
      "md-surface-container": "surfaceContainer",
      "md-surface-container-high": "surfaceHigh",
      "md-surface-container-highest": "surfaceHighest",
      "md-on-surface": "onSurface",
      "md-on-surface-variant": "onSurfaceVariant",
      "md-outline": "outline",
      "md-outline-variant": "outlineVariant",
      "md-inverse-surface": "inverseSurface",
      "md-inverse-on-surface": "inverseOnSurface",
      "md-error": "error",
      "md-on-error": "onError",
      "md-error-container": "errorContainer",
      "md-on-error-container": "onErrorContainer",
      "md-scrim": "scrim",
    };
    root.dataset.theme = mode === "light" ? "light" : "dark";
    root.dataset.scheme = schemeId;
    root.style.colorScheme = mode === "light" ? "light" : "dark";
    Object.entries(map).forEach(([variable, key]) => root.style.setProperty(`--${variable}`, palette[key]));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", palette.surface);
    return palette;
  }

  function themeSwatches(seedHex, schemeId = "tonal", mode = "dark") {
    const palette = buildPalette(hexToHsl(seedHex || DEFAULT_SEED), mode === "light" ? "light" : "dark", schemeId);
    return [palette.primary, palette.secondary, palette.tertiary, palette.surfaceContainerHigh];
  }

  async function extractCoverColor(url) {
    if (!url) return null;
    return new Promise((resolve) => {
      const image = new Image();
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const timer = window.setTimeout(() => finish(null), 9000);
      if (/^https?:/i.test(url)) image.crossOrigin = "anonymous";
      image.onload = () => {
        window.clearTimeout(timer);
        try {
          const canvas = document.createElement("canvas");
          canvas.width = 56;
          canvas.height = 56;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          context.drawImage(image, 0, 0, 56, 56);
          const pixels = context.getImageData(0, 0, 56, 56).data;
          let best = null;
          let bestScore = -1;
          const buckets = new Map();
          for (let index = 0; index < pixels.length; index += 4) {
            const alpha = pixels[index + 3];
            if (alpha < 160) continue;
            const r = pixels[index];
            const g = pixels[index + 1];
            const b = pixels[index + 2];
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const saturation = max === 0 ? 0 : (max - min) / max;
            const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            if (luminance < 0.08 || luminance > 0.95) continue;
            const score = saturation * 2.15 + (1 - Math.abs(luminance - 0.52)) * 0.44;
            const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
            const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0, score: 0 };
            bucket.r += r;
            bucket.g += g;
            bucket.b += b;
            bucket.count += 1;
            bucket.score += score;
            buckets.set(key, bucket);
            if (score > bestScore) {
              bestScore = score;
              best = [r, g, b];
            }
          }
          if (!best) {
            finish(null);
            return;
          }
          let [r, g, b] = best;
          const hslValue = hexToHsl(`#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}`);
          const h = hslValue.h;
          const s = clamp(Math.max(hslValue.s, 38), 38, 85);
          const l = clamp(hslValue.l, 32, 64);
          finish(hslToHex(h, s, l));
        } catch {
          finish(null);
        }
      };
      image.onerror = () => {
        window.clearTimeout(timer);
        finish(null);
      };
      image.src = url;
    });
  }

  window.Lumen = {
    DEFAULT_SEED,
    DEFAULT_THEME,
    THEMES,
    LOGO_PRESETS,
    DEMO_TRACKS,
    db,
    clamp,
    escapeHtml,
    readJson,
    writeJson,
    formatTime,
    formatBytes,
    plural,
    extensionOf,
    formatOf,
    isSupportedAudio,
    parseAudioFile,
    readAudioDuration,
    fallbackCover,
    hexToHsl,
    buildPalette,
    applyPalette,
    themeSwatches,
    extractCoverColor,
  };
})();
