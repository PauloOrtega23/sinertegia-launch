package com.example.proyecto9no

import com.example.proyecto9no.data.api.SinertegiaApi
import com.example.proyecto9no.data.model.localDateTimeToIso
import com.example.proyecto9no.data.model.meetingEndFromStart
import com.example.proyecto9no.data.model.meetingEndIsAfterStart
import com.example.proyecto9no.data.repository.ApiHttpException
import com.example.proyecto9no.data.repository.SinertegiaRepository
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

class SinertegiaRepositoryTest {
    private lateinit var server: MockWebServer
    private lateinit var repository: SinertegiaRepository

    @Before fun setUp() {
        server = MockWebServer()
        server.start()
        repository = SinertegiaRepository(SinertegiaApi.create(server.url("/api/v1/").toString()))
    }

    @After fun tearDown() { server.shutdown() }

    @Test fun `project list keeps unknown progress as null`() = runBlocking {
        server.enqueue(json("""{"data":[{"id":"p1","nombre":"Portal","descripcion":null,"estado":"IN_PROGRESS","avancePorcentaje":null}]}"""))

        val projects = repository.getClientProjects("token").getOrThrow()

        assertEquals(1, projects.size)
        assertNull(projects.single().progress)
        assertEquals("/api/v1/client/projects", server.takeRequest().path)
    }

    @Test fun `request creation sends the selected authorized project`() = runBlocking {
        server.enqueue(json("""{"id":"r1","titulo":"Ayuda","descripcion":"Detalle suficiente","proyectoId":"p1","estado":"PENDING","updatedAt":"2026-11-20T10:00:00-06:00","comentarios":[]}"""))

        val created = repository.createRequest("token", "Ayuda", "Detalle suficiente", "p1").getOrThrow()
        val request = server.takeRequest()

        assertEquals("r1", created.id)
        assertEquals("POST", request.method)
        assertEquals("/api/v1/client/requests", request.path)
        assertTrue(request.body.readUtf8().contains("\"proyectoId\":\"p1\""))
    }

    @Test fun `meeting proposal sends explicit start end and description`() = runBlocking {
        val start = "2099-11-21T10:00:00-06:00"
        val end = meetingEndFromStart(start, 60, TimeZone.getTimeZone("America/Mexico_City"))
        server.enqueue(json("""{"id":"m1","titulo":"Revisión","descripcion":"Cierre","inicioPropuesto":"$start","finPropuesto":"$end","estado":"PROPOSED","proyecto":{"nombre":"Portal"}}"""))

        val meeting = repository.proposeMeeting(
            "token", "Revisión", "Cierre", start, end, "p1"
        ).getOrThrow()
        val body = server.takeRequest().body.readUtf8()

        assertEquals("m1", meeting.id)
        assertTrue(body.contains("\"inicio\":\"$start\""))
        assertTrue(body.contains("\"fin\":\"$end\""))
        assertTrue(body.contains("\"proyectoId\":\"p1\""))
    }

    @Test fun `meeting proposal rejects past and reversed schedules before HTTP`() = runBlocking {
        val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX", Locale.US)
        val now = requireNotNull(parser.parse("2026-11-24T10:00:00-06:00")).time
        val validatingRepository = SinertegiaRepository(
            SinertegiaApi.create(server.url("/api/v1/").toString()),
            now = { now }
        )

        val past = validatingRepository.proposeMeeting(
            "token", "Pasada", null,
            "2026-11-24T09:00:00-06:00", "2026-11-24T10:00:00-06:00", "p1"
        )
        val reversed = validatingRepository.proposeMeeting(
            "token", "Invertida", null,
            "2026-11-24T11:00:00-06:00", "2026-11-24T10:30:00-06:00", "p1"
        )

        assertTrue(past.exceptionOrNull() is IllegalArgumentException)
        assertTrue(reversed.exceptionOrNull() is IllegalArgumentException)
        assertEquals(0, server.requestCount)
    }

    @Test fun `expired client token remains a 401 error`() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(401).setHeader("Content-Type", "application/json").setBody("""{"message":"expired"}"""))

        val error = repository.getClientProjects("expired").exceptionOrNull()

        assertTrue(error is ApiHttpException)
        assertEquals(401, (error as ApiHttpException).statusCode)
        assertTrue(error.message.orEmpty().contains("sesión", ignoreCase = true))
    }

    @Test fun `deliverable detail keeps versions and authenticated download metadata`() = runBlocking {
        server.enqueue(json("""{"data":[{"id":"d1","nombre":"Manual","proyecto":{"id":"p1","nombre":"Portal"}}]}"""))
        server.enqueue(json("""{"id":"d1","nombre":"Manual","descripcion":null,"proyecto":{"id":"p1","nombre":"Portal"},"versiones":[{"id":"v1","numeroVersion":2,"submittedAt":"2026-11-20T12:00:00Z","estadoRevision":"SUBMITTED","archivo":{"id":"a1","nombreOriginal":"manual.pdf","mimeType":"application/pdf","tamanoBytes":"4"},"respuestas":[]}]}"""))
        server.enqueue(MockResponse().setResponseCode(200)
            .setHeader("Content-Type", "application/pdf")
            .setHeader("Content-Disposition", "attachment; filename*=UTF-8''manual.pdf")
            .setBody("%PDF"))

        val deliverable = repository.getProjectDeliverables("token", "p1").getOrThrow().single()
        val document = repository.downloadDeliverableVersion("token", "d1", "v1").getOrThrow()
        val downloadRequest = server.takeRequest().let { server.takeRequest(); server.takeRequest() }

        assertEquals("manual.pdf", deliverable.versions.single().fileName)
        assertEquals("manual.pdf", document.fileName)
        assertArrayEquals("%PDF".toByteArray(), document.bytes)
        assertEquals("Bearer token", downloadRequest.getHeader("Authorization"))
        assertEquals("/api/v1/client/deliverables/d1/versions/v1/download", downloadRequest.path)
    }

    @Test fun `local meeting time preserves civil date and explicit Mexico offset`() {
        val utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.US).apply {
            clear(); set(2026, Calendar.NOVEMBER, 21, 0, 0, 0)
        }
        val iso = localDateTimeToIso(utc.timeInMillis, 10, 30, TimeZone.getTimeZone("America/Mexico_City"))

        assertEquals("2026-11-21T10:30:00-06:00", iso)
        assertTrue(meetingEndIsAfterStart(iso, "2026-11-21T11:00:00-06:00"))
        assertFalse(meetingEndIsAfterStart(iso, "2026-11-21T09:00:00-06:00"))
    }

    private fun json(body: String) = MockResponse()
        .setResponseCode(200)
        .setHeader("Content-Type", "application/json")
        .setBody(body)
}
