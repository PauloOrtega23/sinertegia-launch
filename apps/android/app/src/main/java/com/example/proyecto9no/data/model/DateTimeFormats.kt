package com.example.proyecto9no.data.model

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

private const val API_DATE_TIME_PATTERN = "yyyy-MM-dd'T'HH:mm:ssXXX"

private fun apiDateTimeFormat(timeZone: TimeZone? = null) =
    SimpleDateFormat(API_DATE_TIME_PATTERN, Locale.US).apply {
        isLenient = false
        if (timeZone != null) this.timeZone = timeZone
    }

private fun parseMeetingDateTime(value: String): Date? =
    runCatching { apiDateTimeFormat().parse(value) }.getOrNull()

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
    val instant = parseMeetingDateTime(value) ?: return value
    return SimpleDateFormat("dd/MM/yyyy 'a las' HH:mm", Locale.getDefault()).apply {
        this.timeZone = timeZone
    }.format(instant)
}

fun meetingEndIsAfterStart(start: String, end: String): Boolean {
    val startInstant = parseMeetingDateTime(start)?.time ?: return false
    val endInstant = parseMeetingDateTime(end)?.time ?: return false
    return endInstant > startInstant
}
