package com.example.proyecto9no

import com.example.proyecto9no.data.model.MeetingStartSelection
import com.example.proyecto9no.data.model.formatCivilDate
import com.example.proyecto9no.data.model.formatDatePickerDate
import com.example.proyecto9no.data.model.formatDateTime
import com.example.proyecto9no.data.model.formatTime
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
            formatDateTime("2026-11-24T11:30:00-06:00", mexicoCity)
        )
        assertEquals(
            "24 de noviembre de 2026 a las 11:30 a. m.",
            formatDateTime("2026-11-24T17:30:00.000Z", mexicoCity)
        )
    }

    @Test
    fun `formats midnight noon and a meeting ending the next day`() {
        assertEquals(
            "24 de noviembre de 2026 a las 12:00 a. m.",
            formatDateTime("2026-11-24T00:00:00-06:00", mexicoCity)
        )
        assertEquals(
            "24 de noviembre de 2026 a las 12:00 p. m.",
            formatDateTime("2026-11-24T12:00:00-06:00", mexicoCity)
        )
        val nextDay = meetingEndFromStart("2026-11-24T23:30:00-06:00", 90, mexicoCity)
        assertEquals(
            "25 de noviembre de 2026 a las 1:00 a. m.",
            formatDateTime(nextDay, mexicoCity)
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
        assertEquals("24 de noviembre de 2026", formatDatePickerDate(utcDate))
        assertEquals("11:30 a. m.", formatTime(11, 30))
        assertEquals(null, initial.selectedDateMillis)
    }

    @Test
    fun `does not create an ISO value until date and time are complete`() {
        assertEquals(null, MeetingStartSelection().toIso(mexicoCity))
        assertEquals(null, MeetingStartSelection(hour = 10, minute = 0).toIso(mexicoCity))
        assertEquals(null, MeetingStartSelection(selectedDateMillis = 1_795_478_400_000L).toIso(mexicoCity))
    }

    @Test
    fun `formats civil dates without shifting their calendar day`() {
        assertEquals("31 de diciembre de 2025", formatCivilDate("2025-12-31"))
        assertEquals("1 de enero de 2026", formatCivilDate("2026-01-01"))
        assertEquals("29 de febrero de 2028", formatCivilDate("2028-02-29"))
    }

    @Test
    fun `converts UTC and explicit offsets to the display time zone`() {
        assertEquals(
            "31 de diciembre de 2025 a las 6:30 p. m.",
            formatDateTime("2026-01-01T00:30:00Z", mexicoCity)
        )
        assertEquals(
            "1 de enero de 2026 a las 12:30 a. m.",
            formatDateTime("2026-01-01T08:30:00+02:00", mexicoCity)
        )
    }

    @Test
    fun `formats proposal and counterproposal timestamps consistently`() {
        val proposal = "2026-06-30T09:15:00-06:00"
        val counterproposal = "2027-01-01T16:45:00-06:00"

        assertEquals("30 de junio de 2026 a las 9:15 a. m.", formatDateTime(proposal, mexicoCity))
        assertEquals("1 de enero de 2027 a las 4:45 p. m.", formatDateTime(counterproposal, mexicoCity))
    }

    @Test
    fun `returns a safe label for absent or invalid values`() {
        assertEquals("Fecha no disponible", formatDateTime(null, mexicoCity))
        assertEquals("Fecha no disponible", formatDateTime("", mexicoCity))
        assertEquals("Fecha no disponible", formatDateTime("not-a-date", mexicoCity))
        assertEquals("Fecha no disponible", formatCivilDate(null))
        assertEquals("Fecha no disponible", formatCivilDate("2026-02-30"))
    }

    @Test
    fun `discarding picker drafts preserves the confirmed selection`() {
        val confirmed = MeetingStartSelection(
            selectedDateMillis = 1_795_478_400_000L,
            hour = 10,
            minute = 30
        )
        confirmed.withDate(1_798_156_800_000L).withTime(16, 45)

        assertEquals(1_795_478_400_000L, confirmed.selectedDateMillis)
        assertEquals(10, confirmed.hour)
        assertEquals(30, confirmed.minute)
    }

    @Test
    fun `formatting does not mutate chronological source values`() {
        val timestamps = listOf(
            "2026-11-24T09:00:00-06:00",
            "2026-11-24T10:00:00-06:00",
            "2026-11-25T08:00:00-06:00"
        )
        val original = timestamps.toList()

        timestamps.map { formatDateTime(it, mexicoCity) }

        assertEquals(original, timestamps)
        assertEquals(original, timestamps.sorted())
    }
}
