/*
 * Lumen local plugin: lyrics.
 *
 * The Android UI stays Kotlin/Compose-free; plugin logic is plain JS loaded
 * from assets by PluginHost. No network access is required or expected.
 */
(function () {
  "use strict";

  function parseLrc(source) {
    const lines = [];
    String(source || "").split(/\r?\n/).forEach(function (raw) {
      const match = raw.match(/^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/);
      if (!match) return;
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fraction = match[3] ? Number(("0." + match[3])) : 0;
      lines.push({
        time: minutes * 60 + seconds + fraction,
        text: match[4].trim()
      });
    });
    return lines.filter(function (line) { return line.text.length > 0; });
  }

  window.LumenPlugins = {
    version: 1,
    name: "lumen.lyrics",
    parseLrc: parseLrc,
    /* Hook used by PluginHost after a local .lrc file is read. */
    onLyrics: function (source) {
      return JSON.stringify(parseLrc(source));
    }
  };
})();
