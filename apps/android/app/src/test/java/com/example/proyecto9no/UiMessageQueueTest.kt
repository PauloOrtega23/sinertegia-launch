package com.example.proyecto9no

import com.example.proyecto9no.ui.feedback.UiMessageKind
import com.example.proyecto9no.ui.feedback.UiMessageQueue
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.take
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.withTimeoutOrNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class UiMessageQueueTest {
    @Test
    fun `un mensaje consumido no se reproduce a un nuevo colector`() = runBlocking {
        val queue = UiMessageQueue()
        queue.post("Solicitud creada", UiMessageKind.SUCCESS, sessionGeneration = 4)

        val event = withTimeout(1_000) { queue.events.first() }
        val replay = withTimeoutOrNull(100) { queue.events.first() }

        assertEquals("Solicitud creada", event.text)
        assertEquals(UiMessageKind.SUCCESS, event.kind)
        assertEquals(4L, event.sessionGeneration)
        assertNull(replay)
    }

    @Test
    fun `mensajes consecutivos conservan orden e identidad unica`() = runBlocking {
        val queue = UiMessageQueue()
        queue.post("Primero", UiMessageKind.INFO, sessionGeneration = 2)
        queue.post("Segundo", UiMessageKind.ERROR, sessionGeneration = 2)

        val events = withTimeout(1_000) { queue.events.take(2).toList() }

        assertEquals(listOf("Primero", "Segundo"), events.map { it.text })
        assertEquals(2, events.map { it.id }.distinct().size)
    }
}
