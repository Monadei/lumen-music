package com.lumen.local

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import java.util.concurrent.Executors
import kotlin.math.max

class MainActivity : Activity() {
    private val tracks = mutableListOf<Track>()
    private val rows = mutableListOf<LibraryRow>()
    private lateinit var adapter: TrackAdapter
    private lateinit var list: ListView
    private lateinit var empty: View
    private lateinit var emptyTitle: TextView
    private lateinit var emptySubtitle: TextView
    private lateinit var count: TextView
    private lateinit var listLabel: TextView
    private lateinit var recentSection: View
    private lateinit var recentRow: LinearLayout
    private lateinit var mini: View
    private lateinit var overlay: View
    private lateinit var miniArt: ImageView
    private lateinit var miniTitle: TextView
    private lateinit var miniArtist: TextView
    private lateinit var miniPlay: TextView
    private lateinit var playerArt: ImageView
    private lateinit var playerTitle: TextView
    private lateinit var playerArtist: TextView
    private lateinit var playerMeta: TextView
    private lateinit var playerPlay: TextView
    private lateinit var playerSeek: SeekBar
    private lateinit var playerPosition: TextView
    private lateinit var playerDuration: TextView
    private lateinit var searchBar: EditText
    private lateinit var navBar: View

    private var player: MediaPlayer? = null
    private var currentIndex = -1
    private var prepared = false
    private var mode = "songs"
    private var query = ""
    private val handler = Handler(Looper.getMainLooper())
    private val executor = Executors.newSingleThreadExecutor()

    private val ticker = object : Runnable {
        override fun run() {
            val active = player
            if (active != null && prepared) {
                runCatching {
                    val position = active.currentPosition
                    playerSeek.progress = position
                    playerPosition.text = formatTime(position.toLong())
                }
            }
            handler.postDelayed(this, 500)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.parseColor("#050505")
        window.navigationBarColor = Color.parseColor("#050505")
        setContentView(R.layout.activity_main)
        applySystemBars()

        list = findViewById(R.id.trackList)
        val header = layoutInflater.inflate(R.layout.library_header, list, false)
        list.addHeaderView(header, null, false)

        empty = findViewById(R.id.emptyState)
        emptyTitle = findViewById(R.id.emptyTitle)
        emptySubtitle = findViewById(R.id.emptySubtitle)
        count = header.findViewById(R.id.libraryCount)
        listLabel = header.findViewById(R.id.listLabel)
        recentSection = header.findViewById(R.id.recentSection)
        recentRow = header.findViewById(R.id.recentRow)
        mini = findViewById(R.id.miniPlayer)
        overlay = findViewById(R.id.playerOverlay)
        miniArt = findViewById(R.id.miniArt)
        miniTitle = findViewById(R.id.miniTitle)
        miniArtist = findViewById(R.id.miniArtist)
        miniPlay = findViewById(R.id.miniPlay)
        playerArt = findViewById(R.id.playerArt)
        playerTitle = findViewById(R.id.playerTitle)
        playerArtist = findViewById(R.id.playerArtist)
        playerMeta = findViewById(R.id.playerMeta)
        playerPlay = findViewById(R.id.playerPlay)
        playerSeek = findViewById(R.id.playerSeek)
        playerPosition = findViewById(R.id.playerPosition)
        playerDuration = findViewById(R.id.playerDuration)
        searchBar = findViewById(R.id.searchBar)
        navBar = findViewById(R.id.navBar)

        tracks.addAll(LibraryStore.load(this))
        adapter = TrackAdapter(this, rows) { track -> playTrack(track, true) }
        list.adapter = adapter
        rebuild()

        findViewById<View>(R.id.importButton).setOnClickListener { importTracks() }
        findViewById<View>(R.id.emptyImport).setOnClickListener { importTracks() }
        mini.setOnClickListener { openPlayer() }
        miniPlay.setOnClickListener { togglePlayback() }
        findViewById<View>(R.id.playerClose).setOnClickListener { closePlayer() }
        playerPlay.setOnClickListener { togglePlayback() }
        findViewById<View>(R.id.playerPrev).setOnClickListener { previous() }
        findViewById<View>(R.id.playerNext).setOnClickListener { next() }
        playerSeek.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                if (fromUser) player?.seekTo(progress)
            }
            override fun onStartTrackingTouch(seekBar: SeekBar?) = Unit
            override fun onStopTrackingTouch(seekBar: SeekBar?) = Unit
        })

        findViewById<View>(R.id.searchToggle).setOnClickListener { toggleSearch() }
        findViewById<View>(R.id.navLibrary).setOnClickListener { overlay.visibility = View.GONE; mini.visibility = if (player != null) View.VISIBLE else View.GONE; navBar.visibility = View.VISIBLE }
        findViewById<View>(R.id.navNow).setOnClickListener { if (player != null) openPlayer() else Toast.makeText(this, "Сначала добавь и включи трек", Toast.LENGTH_SHORT).show() }
        findViewById<View>(R.id.navImport).setOnClickListener { importTracks() }
        searchBar.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                query = s?.toString()?.trim().orEmpty()
                rebuild()
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        header.findViewById<View>(R.id.chipSongs).isSelected = true
        header.findViewById<View>(R.id.chipSongs).setOnClickListener { selectMode("songs") }
        header.findViewById<View>(R.id.chipAlbums).setOnClickListener { selectMode("albums") }
        header.findViewById<View>(R.id.chipArtists).setOnClickListener { selectMode("artists") }

        handler.post(ticker)
    }

    private fun applySystemBars() {
        runCatching {
            if (Build.VERSION.SDK_INT >= 30) {
                window.insetsController?.setSystemBarsAppearance(
                    0,
                    android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
                        android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                )
            } else {
                @Suppress("DEPRECATION")
                window.decorView.systemUiVisibility = 0
            }
        }
    }

    private fun importTracks() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "audio/*"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        @Suppress("DEPRECATION")
        startActivityForResult(intent, 100)
    }

    @Deprecated("Android activity result")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != 100 || resultCode != RESULT_OK || data == null) return
        val uris = mutableListOf<Uri>()
        data.clipData?.let { clip ->
            for (index in 0 until clip.itemCount) uris.add(clip.getItemAt(index).uri)
        }
        data.data?.let { uris.add(it) }
        if (uris.isEmpty()) return
        val flags = data.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION
        uris.forEach { uri ->
            runCatching { contentResolver.takePersistableUriPermission(uri, flags) }
        }
        Toast.makeText(this, "Добавляю ${uris.size}…", Toast.LENGTH_SHORT).show()
        executor.execute {
            val added = uris.mapNotNull { uri -> LibraryStore.import(this, uri) }
            runOnUiThread {
                val existing = tracks.map { it.uri }.toMutableSet()
                added.filter { existing.add(it.uri) }.forEach { tracks.add(it) }
                LibraryStore.save(this, tracks)
                rebuild()
                Toast.makeText(this, "Добавлено: ${added.size}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun selectMode(next: String) {
        mode = next
        listOf(R.id.chipSongs, R.id.chipAlbums, R.id.chipArtists).forEach { id ->
            findViewById<View>(id).isSelected = when (id) {
                R.id.chipSongs -> mode == "songs"
                R.id.chipAlbums -> mode == "albums"
                else -> mode == "artists"
            }
        }
        rebuild()
    }

    private fun rebuild() {
        val filtered = tracks.filter {
            query.isEmpty() ||
                it.title.contains(query, true) ||
                it.artist.contains(query, true) ||
                it.album.contains(query, true)
        }
        rows.clear()
        when (mode) {
            "albums" -> group(filtered, byAlbum = true)
            "artists" -> group(filtered, byAlbum = false)
            else -> filtered.forEach {
                rows.add(LibraryRow(it, it.title, it.artist, it.durationMs))
            }
        }
        listLabel.text = when (mode) {
            "albums" -> "АЛЬБОМЫ"
            "artists" -> "ИСПОЛНИТЕЛИ"
            else -> "ВСЕ ТРЕКИ"
        }
        adapter.notifyDataSetChanged()
        count.text = if (tracks.isEmpty()) "Локальная коллекция" else "${tracks.size} треков · локально"
        recentSection.visibility = if (tracks.isEmpty()) View.GONE else View.VISIBLE
        renderRecent()
        val hasRows = rows.isNotEmpty()
        list.visibility = if (hasRows) View.VISIBLE else View.GONE
        empty.visibility = if (hasRows) View.GONE else View.VISIBLE
        if (!hasRows) {
            emptyTitle.text = if (tracks.isEmpty()) "Здесь будет твоя музыка" else "Ничего не найдено"
            emptySubtitle.text = if (tracks.isEmpty()) "MP3 · FLAC · WAV · OGG" else "Попробуй другой запрос"
        }
    }

    private fun group(source: List<Track>, byAlbum: Boolean) {
        val buckets = LinkedHashMap<String, MutableList<Track>>()
        source.forEach { track ->
            val key = if (byAlbum) track.album.ifBlank { "Без альбома" } else track.artist
            buckets.getOrPut(key) { mutableListOf() }.add(track)
        }
        buckets.forEach { (label, items) ->
            rows.add(
                LibraryRow(
                    track = items.first(),
                    title = label,
                    subtitle = if (byAlbum) {
                        "${items.first().artist} · ${items.size} треков"
                    } else {
                        "${items.size} треков"
                    },
                    durationMs = items.sumOf { it.durationMs },
                )
            )
        }
    }

    private fun renderRecent() {
        recentRow.removeAllViews()
        if (tracks.isEmpty()) return
        tracks.takeLast(6).reversed().forEach { track ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(dp(148), ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                    marginEnd = dp(12)
                }
                setOnClickListener { playTrack(track, true) }
            }
            val art = ImageView(this).apply {
                layoutParams = LinearLayout.LayoutParams(dp(148), dp(148))
                scaleType = ImageView.ScaleType.CENTER_CROP
                background = rounded(Color.parseColor("#111111"), 16f)
                clipToOutline = true
                setImageBitmap(LibraryStore.artwork(this@MainActivity, track) ?: LibraryStore.placeholder(track))
            }
            val title = TextView(this).apply {
                text = track.title
                setTextColor(Color.parseColor("#F4F1EA"))
                textSize = 13f
                maxLines = 1
                ellipsize = android.text.TextUtils.TruncateAt.END
                setPadding(0, dp(9), 0, 0)
                typeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)
            }
            val artist = TextView(this).apply {
                text = track.artist
                setTextColor(Color.parseColor("#8C8C8C"))
                textSize = 11f
                maxLines = 1
                ellipsize = android.text.TextUtils.TruncateAt.END
            }
            card.addView(art)
            card.addView(title)
            card.addView(artist)
            recentRow.addView(card)
        }
    }

    private fun toggleSearch() {
        val show = searchBar.visibility != View.VISIBLE
        searchBar.visibility = if (show) View.VISIBLE else View.GONE
        if (show) {
            searchBar.requestFocus()
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            imm.showSoftInput(searchBar, InputMethodManager.SHOW_IMPLICIT)
        } else {
            searchBar.setText("")
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
            imm.hideSoftInputFromWindow(searchBar.windowToken, 0)
        }
    }

    private fun playTrack(track: Track, open: Boolean = false) {
        val index = tracks.indexOfFirst { it.uri == track.uri }
        if (index < 0) return
        currentIndex = index
        prepared = false
        player?.release()
        player = null
        val next = MediaPlayer()
        next.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build()
        )
        try {
            next.setDataSource(this, Uri.parse(track.uri))
        } catch (_: Exception) {
            Toast.makeText(this, "Не удалось открыть файл", Toast.LENGTH_SHORT).show()
            return
        }
        next.setOnPreparedListener {
            prepared = true
            it.start()
            bindPlayer(track, it.duration)
            if (open) openPlayer()
        }
        next.setOnCompletionListener { this.next() }
        next.setOnErrorListener { _, _, _ ->
            Toast.makeText(this, "Ошибка воспроизведения", Toast.LENGTH_SHORT).show()
            true
        }
        next.prepareAsync()
        player = next
        bindMini(track)
    }

    private fun bindMini(track: Track) {
        mini.visibility = View.VISIBLE
        miniTitle.text = track.title
        miniArtist.text = track.artist
        miniArt.setImageBitmap(LibraryStore.artwork(this, track) ?: LibraryStore.placeholder(track))
        miniArt.background = rounded(Color.parseColor("#151515"), 8f)
        miniPlay.text = "❚❚"
    }

    private fun bindPlayer(track: Track, duration: Int) {
        playerTitle.text = track.title
        playerArtist.text = track.artist
        playerMeta.text = buildString {
            append(track.album.ifBlank { "Локальный файл" })
            if (duration > 0) append("  ·  ").append(formatTime(duration.toLong()))
        }
        val art = LibraryStore.artwork(this, track) ?: LibraryStore.placeholder(track)
        playerArt.setImageBitmap(art)
        playerArt.background = rounded(Color.parseColor("#141414"), 22f)
        playerArt.clipToOutline = true
        applyAmbient(overlay, art, 0.58f)
        applyAmbient(findViewById(R.id.root), art, 0.88f)
        playerSeek.max = duration.coerceAtLeast(1)
        playerDuration.text = formatTime(duration.toLong())
        playerPlay.text = "❚❚"
    }

    private fun applyAmbient(view: View, art: Bitmap?, amount: Float) {
        if (art == null) return
        val pixel = Bitmap.createScaledBitmap(art, 1, 1, true).getPixel(0, 0)
        val warm = blend(pixel, Color.BLACK, amount)
        view.background = GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            intArrayOf(warm, Color.parseColor("#050505"))
        )
    }

    private fun togglePlayback() {
        val active = player ?: return
        if (!prepared) return
        if (active.isPlaying) {
            active.pause()
            playerPlay.text = "▶"
            miniPlay.text = "▶"
        } else {
            active.start()
            playerPlay.text = "❚❚"
            miniPlay.text = "❚❚"
        }
    }

    private fun next() {
        if (tracks.isEmpty()) return
        playTrack(tracks[(currentIndex + 1) % tracks.size])
    }

    private fun previous() {
        if (tracks.isEmpty()) return
        playTrack(tracks[(currentIndex - 1 + tracks.size) % tracks.size])
    }

    private fun openPlayer() {
        overlay.visibility = View.VISIBLE
        mini.visibility = View.GONE
        navBar.visibility = View.GONE
        player?.let { if (prepared) bindPlayer(tracks[currentIndex], it.duration) }
    }

    private fun closePlayer() {
        overlay.visibility = View.GONE
        navBar.visibility = View.VISIBLE
        if (player != null) mini.visibility = View.VISIBLE
    }

    @Deprecated("Deprecated in Android")
    override fun onBackPressed() {
        if (overlay.visibility == View.VISIBLE) {
            closePlayer()
        } else {
            super.onBackPressed()
        }
    }

    override fun onDestroy() {
        handler.removeCallbacks(ticker)
        player?.release()
        player = null
        executor.shutdownNow()
        super.onDestroy()
    }

    private fun rounded(color: Int, radius: Float): GradientDrawable =
        GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(radius.toInt()).toFloat()
        }

    private fun blend(color: Int, base: Int, amount: Float): Int {
        val r = (Color.red(color) * (1 - amount) + Color.red(base) * amount).toInt()
        val g = (Color.green(color) * (1 - amount) + Color.green(base) * amount).toInt()
        val b = (Color.blue(color) * (1 - amount) + Color.blue(base) * amount).toInt()
        return Color.rgb(r, g, b)
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun formatTime(ms: Long): String {
        val total = (ms / 1000).toInt()
        return "%d:%02d".format(total / 60, max(0, total % 60))
    }
}
