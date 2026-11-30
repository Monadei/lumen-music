package com.lumen.pc

import com.sun.jna.Library
import com.sun.jna.Native
import com.sun.jna.WString
import java.io.File

private interface LumenAudioLibrary : Library {
    fun lumen_audio_init(): Int
    fun lumen_audio_play_file(path: WString): Int
    fun lumen_audio_stop()
    fun lumen_audio_pause()
    fun lumen_audio_resume()
    fun lumen_audio_seek(seconds: Double)
    fun lumen_audio_position(): Double
    fun lumen_audio_duration(): Double
    fun lumen_audio_state(): Int
    fun lumen_audio_set_volume(volume: Float)
    fun lumen_audio_last_error(): WString?
    fun lumen_audio_shutdown()
}

object NativeAudio {
    private var lib: LumenAudioLibrary? = null
    private var initError: String? = null

    val available: Boolean get() = lib != null

    fun init() {
        if (lib != null) return
        try {
            val dll = resolveLibrary()
            if (dll == null) {
                initError = "Аудиобиблиотека LumenAudio не найдена"
                return
            }
            lib = Native.load(dll.absolutePath, LumenAudioLibrary::class.java)
            val code = lib!!.lumen_audio_init()
            if (code != 0) {
                initError = "Audio init: ${lastError()}"
                lib = null
            }
        } catch (t: Throwable) {
            initError = t.message ?: t.javaClass.simpleName
            lib = null
        }
    }

    private fun resolveLibrary(): File? {
        val fileName = if (System.getProperty("os.name").orEmpty().contains("Windows", ignoreCase = true)) {
            "LumenAudio.dll"
        } else {
            "libLumenAudio.so"
        }
        val local = File(fileName).absoluteFile
        if (local.isFile) return local
        val resource = NativeAudio::class.java.getResourceAsStream("/$fileName") ?: return null
        val dir = File(System.getProperty("java.io.tmpdir"), "lumen-audio").apply { mkdirs() }
        val out = File(dir, fileName)
        if (!out.isFile || out.length() == 0L) {
            resource.use { input -> out.outputStream().use { output -> input.copyTo(output) } }
        }
        return out
    }

    fun playFile(path: String): Boolean {
        val audio = lib ?: return false
        return runCatching { audio.lumen_audio_play_file(WString(path)) == 0 }.getOrDefault(false)
    }

    fun pause() {
        lib?.lumen_audio_pause()
    }

    fun resume() {
        lib?.lumen_audio_resume()
    }

    fun stop() {
        lib?.lumen_audio_stop()
    }

    fun seek(seconds: Double) {
        lib?.lumen_audio_seek(seconds.coerceAtLeast(0.0))
    }

    fun position(): Double = lib?.lumen_audio_position() ?: 0.0

    fun duration(): Double = lib?.lumen_audio_duration() ?: 0.0

    fun state(): Int = lib?.lumen_audio_state() ?: 0

    fun setVolume(volume: Float) {
        lib?.lumen_audio_set_volume(volume.coerceIn(0f, 1f))
    }

    fun lastError(): String? = lib?.lumen_audio_last_error()?.toString()

    fun shutdown() {
        lib?.lumen_audio_shutdown()
        lib = null
    }
}
