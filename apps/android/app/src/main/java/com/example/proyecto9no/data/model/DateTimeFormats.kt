package com.example.proyecto9no.data.model

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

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
    return SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US).apply {
        this.timeZone = timeZone
    }.format(Date(local.timeInMillis))
}

fun meetingEndIsAfterStart(start: String, end: String): Boolean {
    val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US).apply { isLenient = false }
    val startInstant = runCatching { parser.parse(start)?.time }.getOrNull() ?: return false
    val endInstant = runCatching { parser.parse(end)?.time }.getOrNull() ?: return false
    return endInstant > startInstant
}
