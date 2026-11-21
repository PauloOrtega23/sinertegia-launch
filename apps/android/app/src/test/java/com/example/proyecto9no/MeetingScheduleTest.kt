package com.example.proyecto9no

import com.example.proyecto9no.data.model.meetingEndFromStart
import com.example.proyecto9no.data.model.meetingEndIsAfterStart
import com.example.proyecto9no.data.model.meetingStartIsNotPast
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

class MeetingScheduleTest {
    private val mexicoCity = TimeZone.getTimeZone("America/Mexico_City")

    @Test
    fun `calculates every supported duration`() {
        val start = "2026-11-24T10:00:00-06:00"
        val cases = mapOf(
            30 to "2026-11-24T10:30:00-06:00",
            60 to "2026-11-24T11:00:00-06:00",
            90 to "2026-11-24T11:30:00-06:00",
            120 to "2026-11-24T12:00:00-06:00"
        )

        cases.forEach { (duration, expected) ->
            assertEquals(expected, meetingEndFromStart(start, duration, mexicoCity))
        }
    }

    @Test
    fun `moves date when meeting ends the next day`() {
        val end = meetingEndFromStart(
            "2026-11-24T23:30:00-06:00",
            90,
            mexicoCity
        )

        assertEquals("2026-11-25T01:00:00-06:00", end)
    }

    @Test
    fun `recalculates end whenever start changes`() {
        val firstEnd = meetingEndFromStart("2026-11-24T10:00:00-06:00", 90, mexicoCity)
        val updatedEnd = meetingEndFromStart("2026-11-24T11:00:00-06:00", 90, mexicoCity)

        assertEquals("2026-11-24T11:30:00-06:00", firstEnd)
        assertEquals("2026-11-24T12:30:00-06:00", updatedEnd)
    }

    @Test
    fun `preserves zone rules when offset changes`() {
        val newYork = TimeZone.getTimeZone("America/New_York")

        val end = meetingEndFromStart("2026-03-08T01:30:00-05:00", 60, newYork)

        assertEquals("2026-03-08T03:30:00-04:00", end)
    }

    @Test
    fun `rejects zero negative and malformed duration inputs`() {
        val start = "2026-11-24T10:00:00-06:00"

        assertTrue(runCatching { meetingEndFromStart(start, 0, mexicoCity) }.isFailure)
        assertTrue(runCatching { meetingEndFromStart(start, -30, mexicoCity) }.isFailure)
        assertTrue(runCatching { meetingEndFromStart("not-a-date", 30, mexicoCity) }.isFailure)
        assertFalse(meetingEndIsAfterStart(start, start))
    }

    @Test
    fun `validates start against a controlled current instant`() {
        val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US)
        val now = requireNotNull(parser.parse("2026-11-24T10:00:00-06:00")).time

        assertFalse(meetingStartIsNotPast("2026-11-24T09:59:59-06:00", now))
        assertTrue(meetingStartIsNotPast("2026-11-24T10:00:00-06:00", now))
        assertTrue(meetingStartIsNotPast("2026-11-24T10:00:01-06:00", now))
    }
}
