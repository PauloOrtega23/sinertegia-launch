package com.example.proyecto9no

import com.example.proyecto9no.data.model.ClientRequestDto
import com.example.proyecto9no.data.repository.ApiHttpException
import com.example.proyecto9no.ui.viewmodel.RequestDetailStateHolder
import com.example.proyecto9no.ui.viewmodel.RequestDetailUiState
import com.example.proyecto9no.ui.viewmodel.requestDetailFailureMessage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RequestDetailStateTest {
    private val request = ClientRequestDto(
        id = "r1",
        subject = "Solicitud QA",
        description = "Detalle",
        projectId = "p1",
        status = "PENDIENTE",
        updatedAt = "2026-11-21T09:00:00Z",
        comments = emptyList()
    )

    @Test
    fun `failed request leaves loading and exposes retryable error state`() {
        val holder = RequestDetailStateHolder()

        val load = holder.startLoading()
        assertEquals(RequestDetailUiState.Loading, holder.state.value)

        holder.failed(load, "No fue posible cargar la solicitud. Intenta nuevamente.")

        val state = holder.state.value
        assertTrue(state is RequestDetailUiState.Error)
        assertFalse(state is RequestDetailUiState.Loading)
    }

    @Test
    fun `retry transitions from error through loading to loaded detail`() {
        val holder = RequestDetailStateHolder()
        val firstLoad = holder.startLoading()
        holder.failed(firstLoad, "Fallo controlado")

        val retryLoad = holder.startLoading()
        assertEquals(RequestDetailUiState.Loading, holder.state.value)

        holder.loaded(retryLoad, request)
        assertEquals(request, (holder.state.value as RequestDetailUiState.Loaded).request)
    }

    @Test
    fun `starting another request clears previously loaded data`() {
        val holder = RequestDetailStateHolder()
        val firstLoad = holder.startLoading()
        holder.loaded(firstLoad, request)

        holder.startLoading()

        assertEquals(RequestDetailUiState.Loading, holder.state.value)
    }

    @Test
    fun `late response cannot replace a newer request or cleared state`() {
        val holder = RequestDetailStateHolder()
        val obsoleteLoad = holder.startLoading()
        val currentLoad = holder.startLoading()

        holder.loaded(obsoleteLoad, request.copy(id = "obsolete"))
        assertEquals(RequestDetailUiState.Loading, holder.state.value)

        holder.loaded(currentLoad, request)
        assertEquals("r1", (holder.state.value as RequestDetailUiState.Loaded).request.id)

        val clearedLoad = holder.startLoading()
        holder.clear()
        holder.loaded(clearedLoad, request.copy(id = "late"))
        assertEquals(RequestDetailUiState.Idle, holder.state.value)
    }

    @Test
    fun `internal parser exceptions are not exposed to the user`() {
        val internal = ClassCastException("com.google.gson.JsonNull cannot be cast to JsonObject")

        val message = requestDetailFailureMessage(internal)

        assertEquals("No fue posible cargar la solicitud. Intenta nuevamente.", message)
        assertFalse(message.contains("Gson", ignoreCase = true))
        assertFalse(message.contains("cast", ignoreCase = true))
    }

    @Test
    fun `safe API messages remain available for request errors`() {
        val message = requestDetailFailureMessage(ApiHttpException(404, "No se encontró la solicitud."))

        assertEquals("No se encontró la solicitud.", message)
    }
}
