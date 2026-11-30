package com.lumen.local

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns
import android.util.LruCache
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max

object LibraryStore {
    private const val PREFS = "lumen_local"
    private const val KEY_TRACKS = "tracks"

    private val artCache = object : LruCache<String, Bitmap>(24) {}

    fun load(context: Context): MutableList<Track> {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_TRACKS, "[]") ?: "[]"
        return runCatching {
            val array = JSONArray(raw)
            MutableList(array.length()) { index -> Track.fromJson(array.getJSONObject(index)) }
        }.getOrDefault(mutableListOf())
    }

    fun save(context: Context, tracks: List<Track>) {
        val array = JSONArray()
        tracks.forEach { array.put(it.toJson()) }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit().putString(KEY_TRACKS, array.toString()).apply()
    }

    fun import(context: Context, uri: Uri): Track? {
        val resolver = context.contentResolver
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(context, uri)
            val displayName = resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { cursor ->
                    if (cursor.moveToFirst()) cursor.getString(0) else null
                }
            val title = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE)
                ?.trim().takeUnless { it.isNullOrEmpty() }
                ?: displayName?.substringBeforeLast('.')
                ?: "Без названия"
            val artist = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST)
                ?.trim().takeUnless { it.isNullOrEmpty() }
                ?: "Неизвестный исполнитель"
            var titleValue = title
            var artistValue = artist
            if (artistValue == "Неизвестный исполнитель" && titleValue.contains(" - ")) {
                val parts = titleValue.split(" - ", limit = 2)
                artistValue = parts[0].trim()
                titleValue = parts[1].trim()
            }
            val album = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM).orEmpty()
            val duration = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                ?.toLongOrNull() ?: 0L
            Track(
                uri = uri.toString(),
                title = titleValue,
                artist = artistValue,
                album = album,
                durationMs = max(0L, duration),
            )
        } catch (_: Exception) {
            null
        } finally {
            runCatching { retriever.release() }
        }
    }

    fun artwork(context: Context, track: Track): Bitmap? {
        artCache.get(track.uri)?.let { return it }
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(context, Uri.parse(track.uri))
            val bytes = retriever.embeddedPicture ?: return null
            val options = BitmapFactory.Options().apply { inSampleSize = 2 }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)?.also {
                artCache.put(track.uri, it)
            }
        } catch (_: Exception) {
            null
        } finally {
            runCatching { retriever.release() }
        }
    }

    fun placeholder(track: Track): Bitmap {
        artCache.get("placeholder:${track.uri}")?.let { return it }
        val size = 512
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.shader = LinearGradient(
            0f, 0f, size.toFloat(), size.toFloat(),
            intArrayOf(Color.parseColor("#242424"), Color.parseColor("#0B0B0B")),
            null, Shader.TileMode.CLAMP
        )
        canvas.drawRect(0f, 0f, size.toFloat(), size.toFloat(), paint)
        paint.shader = null
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 3f
        paint.color = Color.parseColor("#3A3A3A")
        canvas.drawCircle(size / 2f, size / 2f, size * 0.28f, paint)
        paint.style = Paint.Style.FILL
        paint.color = Color.parseColor("#F4F1EA")
        paint.textAlign = Paint.Align.CENTER
        paint.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        paint.textSize = size * 0.30f
        val initial = track.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "L"
        canvas.drawText(initial, size / 2f, size / 2f + paint.textSize * 0.35f, paint)
        artCache.put("placeholder:${track.uri}", bitmap)
        return bitmap
    }}
