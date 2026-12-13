package com.lumen.music.domain

import com.lumen.music.domain.model.LyricLine

/**
 * Разбирает LRC. Поддерживает несколько меток в одной строке,
 * [offset:...] и обычный текст без таймингов.
 */
object LrcParser {
    private val timeTag = Regex("""\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?]""")
    private val offsetTag = Regex("""\[offset:([+-]?\d+)]""", RegexOption.IGNORE_CASE)
    private val metadataTag = Regex("""\[[a-zA-Z]+:[^]]*]""")

    data class Result(
        val lines: List<LyricLine>,
        val plainText: String?
    )

    fun parse(raw: String): Result {
        val normalized = raw.replace("\r\n", "\n").replace('\r', '\n')
        val offset = offsetTag.find(normalized)?.groupValues?.get(1)?.toLongOrNull() ?: 0L
        val lines = mutableListOf<LyricLine>()
        val plainLines = mutableListOf<String>()

        normalized.lineSequence().forEach { original ->
            val matches = timeTag.findAll(original).toList()
            if (matches.isEmpty()) {
                val line = metadataTag.replace(original, "").trim()
                if (line.isNotBlank()) plainLines += line
            } else {
                val text = timeTag.replace(original, "").trim()
                if (text.isNotBlank()) {
                    matches.forEach { match ->
                        val minutes = match.groupValues[1].toLongOrNull() ?: 0L
                        val seconds = match.groupValues[2].toLongOrNull() ?: 0L
                        val fractionRaw = match.groupValues[3]
                        val fraction = when (fractionRaw.length) {
                            0 -> 0L
                            1 -> fractionRaw.toLongOrNull()?.times(100) ?: 0L
                            2 -> fractionRaw.toLongOrNull()?.times(10) ?: 0L
                            else -> fractionRaw.take(3).toLongOrNull() ?: 0L
                        }
                        val time = minutes * 60_000 + seconds * 1_000 + fraction + offset
                        lines += LyricLine(time.coerceAtLeast(0), text)
                    }
                } else {
                    plainLines += ""
                }
            }
        }

        val sorted = lines.distinctBy { "${it.timeMs}:${it.text}" }
            .sortedBy { it.timeMs }
        return Result(
            lines = sorted,
            plainText = if (sorted.isEmpty() && plainLines.isNotEmpty()) {
                plainLines.joinToString("\n").trim().ifBlank { null }
            } else {
                null
            }
        )
    }
}
