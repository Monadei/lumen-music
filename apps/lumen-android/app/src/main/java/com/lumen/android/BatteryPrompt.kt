package com.lumen.android

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.appcompat.app.AlertDialog

object BatteryPrompt {
    fun maybeAsk(activity: Activity) {
        if (Build.VERSION.SDK_INT < 23) return
        val power = activity.getSystemService(PowerManager::class.java) ?: return
        if (power.isIgnoringBatteryOptimizations(activity.packageName)) return
        val prefs = activity.getSharedPreferences("lumen_battery", Activity.MODE_PRIVATE)
        if (prefs.getBoolean("asked", false)) return
        prefs.edit().putBoolean("asked", true).apply()
        AlertDialog.Builder(activity)
            .setTitle("Фоновая музыка")
            .setMessage("OriginOS может останавливать Lumen в фоне. Разрешить работу без ограничений батареи?")
            .setPositiveButton("Разрешить") { _, _ ->
                runCatching {
                    activity.startActivity(
                        Intent(
                            Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                            Uri.parse("package:" + activity.packageName)
                        )
                    )
                }.onFailure {
                    runCatching { activity.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
                }
            }
            .setNegativeButton("Позже", null)
            .show()
    }
}
