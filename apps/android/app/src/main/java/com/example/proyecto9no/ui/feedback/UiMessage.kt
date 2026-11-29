package com.example.proyecto9no.ui.feedback

import java.util.concurrent.atomic.AtomicLong
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.receiveAsFlow

enum class UiMessageKind {
    SUCCESS,
    ERROR,
    WARNING,
    INFO
}

data class UiMessage(
    val id: Long,
    val text: String,
    val kind: UiMessageKind,
    val sessionGeneration: Long
)

/**
 * Cola de eventos de una sola ejecución. A diferencia de un StateFlow, un
 * mensaje consumido no se reproduce cuando Compose recompone una pantalla.
 */
class UiMessageQueue {
    private val nextId = AtomicLong(0)
    private val channel = Channel<UiMessage>(Channel.UNLIMITED)

    val events: Flow<UiMessage> = channel.receiveAsFlow()

    fun post(text: String, kind: UiMessageKind, sessionGeneration: Long) {
        val normalized = text.trim()
        if (normalized.isEmpty()) return
        channel.trySend(
            UiMessage(
                id = nextId.incrementAndGet(),
                text = normalized,
                kind = kind,
                sessionGeneration = sessionGeneration
            )
        )
    }
}
