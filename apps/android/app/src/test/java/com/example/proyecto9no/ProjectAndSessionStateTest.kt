package com.example.proyecto9no

import com.example.proyecto9no.data.model.ProjectDto
import com.example.proyecto9no.ui.viewmodel.DeliverablesUiState
import com.example.proyecto9no.ui.viewmodel.ExclusiveSubmissionState
import com.example.proyecto9no.ui.viewmodel.ProjectDetailStateHolder
import com.example.proyecto9no.ui.viewmodel.ProjectDetailUiState
import com.example.proyecto9no.ui.viewmodel.SessionGenerationGuard
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ProjectAndSessionStateTest {
    private fun project(id: String) = ProjectDto(
        id = id,
        name = "Proyecto $id",
        description = null,
        status = "IN_PROGRESS",
        progress = 25.0,
        companyId = "company"
    )

    @Test
    fun `project load transitions from loading to loaded`() {
        val holder = ProjectDetailStateHolder()
        val load = holder.startLoading("A")

        assertEquals(ProjectDetailUiState.Loading("A"), holder.state.value)
        assertTrue(holder.projectLoaded(load, "A", project("A")))

        val loaded = holder.state.value as ProjectDetailUiState.Loaded
        assertEquals("A", loaded.project.id)
        assertEquals(DeliverablesUiState.Loading, loaded.deliverables)
    }

    @Test
    fun `project failure leaves loading and exposes retryable error`() {
        val holder = ProjectDetailStateHolder()
        val load = holder.startLoading("A")

        holder.projectFailed(load, "A", "Fallo controlado")

        assertEquals(ProjectDetailUiState.Error("A", "Fallo controlado"), holder.state.value)
    }

    @Test
    fun `deliverable failure keeps the loaded project visible`() {
        val holder = ProjectDetailStateHolder()
        val load = holder.startLoading("A")
        holder.projectLoaded(load, "A", project("A"))

        holder.deliverablesFailed(load, "A", "Sin entregables")

        val loaded = holder.state.value as ProjectDetailUiState.Loaded
        assertEquals("A", loaded.project.id)
        assertEquals(DeliverablesUiState.Error("Sin entregables"), loaded.deliverables)
    }

    @Test
    fun `retrying deliverables preserves the project`() {
        val holder = ProjectDetailStateHolder()
        val first = holder.startLoading("A")
        holder.projectLoaded(first, "A", project("A"))
        holder.deliverablesFailed(first, "A", "Fallo")

        val retry = holder.retryDeliverables("A")

        assertTrue(retry != null)
        val loaded = holder.state.value as ProjectDetailUiState.Loaded
        assertEquals("A", loaded.project.id)
        assertEquals(DeliverablesUiState.Loading, loaded.deliverables)
    }

    @Test
    fun `late project A response cannot replace project B`() {
        val holder = ProjectDetailStateHolder()
        val loadA = holder.startLoading("A")
        val loadB = holder.startLoading("B")

        assertFalse(holder.projectLoaded(loadA, "A", project("A")))
        assertTrue(holder.projectLoaded(loadB, "B", project("B")))

        val loaded = holder.state.value as ProjectDetailUiState.Loaded
        assertEquals("B", loaded.project.id)
    }

    @Test
    fun `late deliverables cannot cross between projects`() {
        val holder = ProjectDetailStateHolder()
        val loadA = holder.startLoading("A")
        holder.projectLoaded(loadA, "A", project("A"))
        val loadB = holder.startLoading("B")
        holder.projectLoaded(loadB, "B", project("B"))

        holder.deliverablesLoaded(loadA, "A", emptyList())

        val loaded = holder.state.value as ProjectDetailUiState.Loaded
        assertEquals("B", loaded.projectId)
        assertEquals(DeliverablesUiState.Loading, loaded.deliverables)
    }

    @Test
    fun `session invalidation rejects responses from the previous account`() {
        val guard = SessionGenerationGuard()
        val accountA = guard.capture()

        guard.invalidate()
        val accountB = guard.capture()

        assertFalse(guard.isCurrent(accountA))
        assertTrue(guard.isCurrent(accountB))
    }

    @Test
    fun `comment submission rejects duplicate taps until completion`() {
        val submission = ExclusiveSubmissionState()

        assertTrue(submission.tryStart())
        assertFalse(submission.tryStart())
        assertTrue(submission.sending.value)

        submission.finish()
        assertFalse(submission.sending.value)
        assertTrue(submission.tryStart())
    }
}
