package com.lumen.android

import android.app.ActivityManager
import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Log
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Writes an uncaught-exception trace and the system's "why did the previous
 * process die" record to Downloads/Lumen/diagnostics. This is how we diagnose
 * OEM killers and random crashes without needing a PC with adb.
 */
object CrashDiagnostics {
    private const val TAG = "LumenDiagnostics"
    private const val PREFS = "lumen_diagnostics"
    private const val LAST_EXIT = "last_exit_at"

    fun install(context: Context) {
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            runCatching {
                val text = buildString {
                    appendLine("thread=" + thread.name)
                    appendLine("time=" + now())
                    appendLine(device())
                    appendLine(Log.getStackTraceString(throwable))
                }
                write(context, "crash-" + now().replace(':', '-') + ".txt", text)
                Log.e(TAG, text)
            }
            previous?.uncaughtException(thread, throwable)
        }
        runCatching { writePreviousExit(context) }
    }

    private fun writePreviousExit(context: Context) {
        if (Build.VERSION.SDK_INT < 30) return
        val am = context.getSystemService(ActivityManager::class.java) ?: return
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val last = prefs.getLong(LAST_EXIT, 0L)
        val latest = am.getHistoricalProcessExitReasons(context.packageName, 0, 5)
            .filter { it.timestamp > last }
            .maxByOrNull { it.timestamp }
            ?: return
        val text = buildString {
            appendLine("previous process exit")
            appendLine("time=" + now())
            appendLine(device())
            appendLine("timestamp=" + latest.timestamp)
            appendLine("reason=" + latest.reason)
            appendLine("status=" + latest.status)
            appendLine("importance=" + latest.importance)
            appendLine("description=" + latest.description)
            appendLine("pssKb=" + latest.pss)
            appendLine("rssKb=" + latest.rss)
            latest.traceInputStream?.bufferedReader()?.use { reader ->
                appendLine("trace:")
                appendLine(reader.readText())
            }
        }
        write(context, "exit-" + now().replace(':', '-') + ".txt", text)
        prefs.edit().putLong(LAST_EXIT, latest.timestamp).apply()
    }

    private fun write(context: Context, name: String, text: String) {
        val bytes = text.toByteArray(Charsets.UTF_8)
        val local = File(context.getExternalFilesDir(null), "diagnostics").apply { mkdirs() }
        runCatching { File(local, name).writeBytes(bytes) }
        if (Build.VERSION.SDK_INT >= 29) {
            runCatching {
                val values = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                    put(MediaStore.MediaColumns.MIME_TYPE, "text/plain")
                    put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Lumen")
                }
                val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                uri?.let { context.contentResolver.openOutputStream(it)?.use { out -> out.write(bytes) } }
            }
        }
    }

    private fun device(): String = buildString {
        appendLine("device=" + Build.MANUFACTURER + " " + Build.MODEL)
        appendLine("android=" + Build.VERSION.RELEASE + " (" + Build.VERSION.SDK_INT + ")")
        appendLine("fingerprint=" + Build.FINGERPRINT)
    }

    private fun now(): String = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date())
}
