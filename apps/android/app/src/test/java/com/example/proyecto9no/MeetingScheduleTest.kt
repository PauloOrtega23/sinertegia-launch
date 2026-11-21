package com.example.proyecto9no

import com.example.proyecto9no.data.model.MeetingStartSelection
import com.example.proyecto9no.data.model.formatMeetingDate
import com.example.proyecto9no.data.model.formatMeetingDateTime
import com.example.proyecto9no.data.model.formatMeetingTime
import com.example.proyecto9no.data.model.meetingEndFromStart
import com.example.proyecto9no.data.model.meetingEndIsAfterStart
import com.example.proyecto9no.data.model.meetingStartIsNotPast
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.text.SimpleDateFormat
import java.util.Calendar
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

    @Test
    fun `formats meeting dates in written Mexican Spanish`() {
        assertEquals(
            "24 de noviembre de 2026 a las 11:30 a. m.",
            formatMeetingDateTime("2026-11-24T11:30:00-06:00", mexicoCity)
        )
        assertEquals(
            "24 de noviembre de 2026 a las 11:30 a. m.",
            formatMeetingDateTime("2026-11-24T17:30:00.000Z", mexicoCity)
        )
    }

    @Test
    fun `formats midnight noon and a meeting ending the next day`() {
        assertEquals(
            "24 de noviembre de 2026 a las 12:00 a. m.",
            formatMeetingDateTime("2026-11-24T00:00:00-06:00", mexicoCity)
        )
        assertEquals(
            "24 de noviembre de 2026 a las 12:00 p. m.",
            formatMeetingDateTime("2026-11-24T12:00:00-06:00", mexicoCity)
        )
        val nextDay = meetingEndFromStart("2026-11-24T23:30:00-06:00", 90, mexicoCity)
        assertEquals(
            "25 de noviembre de 2026 a las 1:00 a. m.",
            formatMeetingDateTime(nextDay, mexicoCity)
        )
    }

    @Test
    fun `keeps date and time selections independent`() {
        val utcDate = Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.US).apply {
            clear()
            set(2026, Calendar.NOVEMBER, 24, 0, 0, 0)
        }.timeInMillis
        val initial = MeetingStartSelection(hour = 10, minute = 15)
        val withDate = initial.withDate(utcDate)
        val withUpdatedTime = withDate.withTime(11, 30)

        assertEquals(10, withDate.hour)
        assertEquals(15, withDate.minute)
        assertEquals(utcDate, withUpdatedTime.selectedDateMillis)
        assertEquals("2026-11-24T11:30:00-06:00", withUpdatedTime.toIso(mexicoCity))
        assertEquals("24 de noviembre de 2026", formatMeetingDate(utcDate))
        assertEquals("11:30 a. m.", formatMeetingTime(11, 30))
        assertEquals(null, initial.selectedDateMillis)
    }

    @Test
    fun `does not create an ISO value until date and time are complete`() {
        assertEquals(null, MeetingStartSelection().toIso(mexicoCity))
        assertEquals(null, MeetingStartSelection(hour = 10, minute = 0).toIso(mexicoCity))
    }
}
