package com.lumen.music.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LrcParserTest {

    @Test
    fun parsesMultipleTimeTagsFractionsAndOffset() {
        val raw = """
            [ar:Lumen]
            [offset:-500]
            [00:01.50]First line
            [00:12.345]Second line
            [00:20.00][00:30.00]Chorus
        """.trimIndent()

        val result = LrcParser.parse(raw)

        assertEquals(4, result.lines.size)
        assertEquals(listOf(1_000L, 11_845L, 19_500L, 29_500L), result.lines.map { it.timeMs })
        assertEquals("First line", result.lines[0].text)
        assertEquals("Second line", result.lines[1].text)
        assertEquals("Chorus", result.lines[2].text)
        assertEquals("Chorus", result.lines[3].text)
        assertNull(result.plainText)
    }

    @Test
    fun supportsCentisecondsAndPositiveOffset() {
        val result = LrcParser.parse("[offset:+250]\n[00:05.25]Hello\n[00:06]World")

        assertEquals(2, result.lines.size)
        assertEquals(5_500L, result.lines[0].timeMs)
        assertEquals(6_250L, result.lines[1].timeMs)
    }

    @Test
    fun fallsBackToPlainTextWithoutTimestamps() {
        val raw = """
            [Verse 1]
            Morning light
            Quiet street

            [Chorus]
            Hold on
        """.trimIndent()

        val result = LrcParser.parse(raw)

        assertTrue(result.lines.isEmpty())
        val plain = result.plainText.orEmpty()
        assertTrue(plain.contains("Morning light"))
        assertTrue(plain.contains("Hold on"))
        assertEquals("[Verse 1]\nMorning light\nQuiet street\n[Chorus]\nHold on", plain)
    }

    @Test
    fun deduplicatesIdenticalLinesAndSorts() {
        val raw = "[00:10.00]Later\n[00:01.00]Earlier\n[00:10.00]Later"

        val result = LrcParser.parse(raw)

        assertEquals(2, result.lines.size)
        assertEquals("Earlier", result.lines[0].text)
        assertEquals("Later", result.lines[1].text)
    }

    @Test
    fun clampsNegativeTimesToZero() {
        val result = LrcParser.parse("[offset:-5000]\n[00:01.00]Start")

        assertEquals(1, result.lines.size)
        assertEquals(0L, result.lines[0].timeMs)
    }
}
