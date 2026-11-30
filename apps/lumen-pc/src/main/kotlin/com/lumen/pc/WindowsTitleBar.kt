package com.lumen.pc

import com.sun.jna.Library
import com.sun.jna.Memory
import com.sun.jna.Native
import com.sun.jna.Pointer
import com.sun.jna.WString

private interface User32 : Library {
    fun FindWindowW(lpClassName: WString?, lpWindowName: WString?): Pointer?

    companion object {
        val INSTANCE: User32 = Native.load("user32", User32::class.java)
    }
}

private interface DwmApi : Library {
    fun DwmSetWindowAttribute(hwnd: Pointer, attribute: Int, value: Pointer, size: Int): Int

    companion object {
        val INSTANCE: DwmApi = Native.load("dwmapi", DwmApi::class.java)
    }
}

/** Turns the native Windows caption bar dark so it matches Lumen's black UI. */
object WindowsTitleBar {
    private const val DWMWA_USE_IMMERSIVE_DARK_MODE = 20
    private const val DWMWA_BORDER_COLOR = 34
    private const val DWMWA_CAPTION_COLOR = 35
    private const val DWMWA_TEXT_COLOR = 36

    fun apply() {
        if (!System.getProperty("os.name").orEmpty().contains("Windows", ignoreCase = true)) return
        runCatching {
            val hwnd = User32.INSTANCE.FindWindowW(null, WString("Lumen 1.7.0")) ?: return
            val dwm = DwmApi.INSTANCE
            fun attribute(id: Int, value: Int) {
                val memory = Memory(4)
                memory.setInt(0, value)
                dwm.DwmSetWindowAttribute(hwnd, id, memory, 4)
                memory.close()
            }
            attribute(DWMWA_USE_IMMERSIVE_DARK_MODE, 1)
            attribute(DWMWA_BORDER_COLOR, 0x00050505)
            attribute(DWMWA_CAPTION_COLOR, 0x00050505)
            attribute(DWMWA_TEXT_COLOR, 0x00EAF1F4)
        }
    }
}
