package com.example.proyecto9no.data.model

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private const val API_DATE_TIME_PATTERN = "yyyy-MM-dd'T'HH:mm:ssXXX"
private const val API_DATE_TIME_MILLIS_PATTERN = "yyyy-MM-dd'T'HH:mm:ss.SSSXXX"
private val SPANISH_MEXICO = Locale.forLanguageTag("es-MX")
private val UTC: TimeZone = TimeZone.getTimeZone("UTC")

private fun apiDateTimeFormat(timeZone: TimeZone? = null) =
    SimpleDateFormat(API_DATE_TIME_PATTERN, Locale.US).apply {
        isLenient = false
        if (timeZone != null) this.timeZone = timeZone
    }

private fun parseMeetingDateTime(value: String): Date? =
    listOf(API_DATE_TIME_PATTERN, API_DATE_TIME_MILLIS_PATTERN).firstNotNullOfOrNull { pattern ->
        runCatching {
            SimpleDateFormat(pattern, Locale.US).apply { isLenient = false }.parse(value)
        }.getOrNull()
    }

data class MeetingStartSelection(
    val selectedDateMillis: Long? = null,
    val hour: Int? = null,
    val minute: Int? = null
) {
    fun withDate(dateMillis: Long) = copy(selectedDateMillis = dateMillis)

    fun withTime(selectedHour: Int, selectedMinute: Int): MeetingStartSelection {
        require(selectedHour in 0..23 && selectedMinute in 0..59) { "Hora local inválida" }
        return copy(hour = selectedHour, minute = selectedMinute)
    }

    fun toIso(timeZone: TimeZone = TimeZone.getDefault()): String? {
        val date = selectedDateMillis ?: return null
        val selectedHour = hour ?: return null
        val selectedMinute = minute ?: return null
        return localDateTimeToIso(date, selectedHour, selectedMinute, timeZone)
    }
}

/** Convierte la fecha UTC del DatePicker en una hora civil con desplazamiento explícito. */
fun localDateTimeToIso(
    selectedDateMillis: Long,
    hour: Int,
    minute: Int,
    timeZone: TimeZone = TimeZone.getDefault()
): String {
    require(hour in 0..23 && minute in 0..59) { "Hora local inválida" }
    val utcDate = Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.US).apply {
        timeInMillis = selectedDateMillis
    }
    val local = Calendar.getInstance(timeZone, Locale.US).apply {
        isLenient = false
        clear()
        set(
            utcDate.get(Calendar.YEAR),
            utcDate.get(Calendar.MONTH),
            utcDate.get(Calendar.DAY_OF_MONTH),
            hour,
            minute,
            0
        )
    }
    return apiDateTimeFormat(timeZone).format(Date(local.timeInMillis))
}

/** Calcula el fin en la misma zona civil usada para seleccionar el inicio. */
fun meetingEndFromStart(
    start: String,
    durationMinutes: Int,
    timeZone: TimeZone = TimeZone.getDefault()
): String {
    require(durationMinutes > 0) { "La duración debe ser mayor que cero" }
    val startInstant = parseMeetingDateTime(start)
        ?: throw IllegalArgumentException("Fecha de inicio inválida")
    val end = Calendar.getInstance(timeZone, Locale.US).apply {
        isLenient = false
        time = startInstant
        add(Calendar.MINUTE, durationMinutes)
    }
    return apiDateTimeFormat(timeZone).format(end.time)
}

fun meetingStartIsNotPast(start: String, nowMillis: Long = System.currentTimeMillis()): Boolean =
    parseMeetingDateTime(start)?.time?.let { it >= nowMillis } ?: false

fun formatMeetingDateTime(
    value: String,
    timeZone: TimeZone = TimeZone.getDefault()
): String {
    val instant = parseMeetingDateTime(value) ?: return "Horario no disponible"
    return normalizeSpanishPeriod(SimpleDateFormat("d 'de' MMMM 'de' yyyy 'a las' h:mm a", SPANISH_MEXICO).apply {
        this.timeZone = timeZone
    }.format(instant))
}

fun formatMeetingDate(selectedDateMillis: Long): String =
    SimpleDateFormat("d 'de' MMMM 'de' yyyy", SPANISH_MEXICO).apply {
        timeZone = UTC
    }.format(Date(selectedDateMillis))

fun formatMeetingTime(hour: Int, minute: Int): String {
    require(hour in 0..23 && minute in 0..59) { "Hora local inválida" }
    val value = Calendar.getInstance(UTC, SPANISH_MEXICO).apply {
        clear()
        set(2000, Calendar.JANUARY, 1, hour, minute, 0)
    }.time
    return normalizeSpanishPeriod(SimpleDateFormat("h:mm a", SPANISH_MEXICO).apply {
        timeZone = UTC
    }.format(value))
}

private fun normalizeSpanishPeriod(value: String): String = value
    .replace('\u00a0', ' ')
    .replace(Regex("(?i)a\\.?\\s*m\\.?"), "a. m.")
    .replace(Regex("(?i)p\\.?\\s*m\\.?"), "p. m.")

fun meetingEndIsAfterStart(start: String, end: String): Boolean {
    val startInstant = parseMeetingDateTime(start)?.time ?: return false
    val endInstant = parseMeetingDateTime(end)?.time ?: return false
    return endInstant > startInstant
}
