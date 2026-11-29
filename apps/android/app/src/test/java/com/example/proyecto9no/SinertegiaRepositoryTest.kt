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

    @Test fun `request detail supports an empty comment list`() = runBlocking {
        server.enqueue(json(requestDetailJson("[]")))

        val detail = repository.getRequestDetail("token", "r1").getOrThrow()

        assertTrue(detail.comments.isEmpty())
        assertEquals("/api/v1/client/requests/r1", server.takeRequest().path)
    }

    @Test fun `client comment accepts null staff author and reads contact`() = runBlocking {
        server.enqueue(json(requestDetailJson("""[{
            "id":"c1","contenido":"Mensaje cliente","createdAt":"2026-11-21T10:00:00Z",
            "autorUsuario":null,"autorCuenta":{"contacto":{"nombre":"Cliente QA"}}
        }]""")))

        val comment = repository.getRequestDetail("token", "r1").getOrThrow().comments.single()

        assertEquals("Cliente QA", comment.authorName)
        assertEquals("Mensaje cliente", comment.content)
    }

    @Test fun `staff comment accepts null client account and reads internal author`() = runBlocking {
        server.enqueue(json(requestDetailJson("""[{
            "id":"c2","contenido":"Respuesta interna","createdAt":"2026-11-21T11:00:00Z",
            "autorUsuario":{"nombre":"Integrante QA"},"autorCuenta":null
        }]""")))

        val comment = repository.getRequestDetail("token", "r1").getOrThrow().comments.single()

        assertEquals("Integrante QA", comment.authorName)
    }

    @Test fun `optional null contact uses a safe client label`() = runBlocking {
        server.enqueue(json(requestDetailJson("""[{
            "id":"c3","contenido":"Sin contacto","createdAt":"2026-11-21T12:00:00Z",
            "autorUsuario":null,"autorCuenta":{"contacto":null}
        }]""")))

        val comment = repository.getRequestDetail("token", "r1").getOrThrow().comments.single()

        assertEquals("Cliente", comment.authorName)
    }

    @Test fun `mixed client and staff comments preserve their authors`() = runBlocking {
        server.enqueue(json(requestDetailJson("""[
          {"id":"c1","contenido":"Cliente","createdAt":"2026-11-21T10:00:00Z","autorUsuario":null,"autorCuenta":{"contacto":{"nombre":"Empresa QA"}}},
          {"id":"c2","contenido":"Equipo","createdAt":"2026-11-21T11:00:00Z","autorUsuario":{"nombre":"Admin QA"},"autorCuenta":null}
        ]""")))

        val comments = repository.getRequestDetail("token", "r1").getOrThrow().comments

        assertEquals(listOf("Empresa QA", "Admin QA"), comments.map { it.authorName })
    }

    @Test fun `missing optional author fields do not crash request parsing`() = runBlocking {
        server.enqueue(json(requestDetailJson("""[{
            "id":"c4","contenido":"Autor ausente","createdAt":"2026-11-21T13:00:00Z"
        }]""")))

        val comment = repository.getRequestDetail("token", "r1").getOrThrow().comments.single()

        assertEquals("Cliente", comment.authorName)
    }

    @Test fun `unexpected author type fails safely without Gson class cast`() = runBlocking {
        server.enqueue(json(requestDetailJson("""[{
            "id":"c5","contenido":"Contrato inválido","createdAt":"2026-11-21T14:00:00Z",
            "autorUsuario":"tipo-incorrecto","autorCuenta":null
        }]""")))

        val error = repository.getRequestDetail("token", "r1").exceptionOrNull()

        assertTrue(error is IllegalStateException)
        assertTrue(error?.message.orEmpty().contains("formato inesperado"))
        assertFalse(error?.message.orEmpty().contains("JsonNull"))
        assertFalse(error?.message.orEmpty().contains("cast", ignoreCase = true))
    }

    @Test fun `new client comment is visible after reloading request detail`() = runBlocking {
        server.enqueue(json("""{"id":"c6","contenido":"Comentario nuevo","createdAt":"2026-11-21T15:00:00Z"}"""))
        server.enqueue(json(requestDetailJson("""[{
            "id":"c6","contenido":"Comentario nuevo","createdAt":"2026-11-21T15:00:00Z",
            "autorUsuario":null,"autorCuenta":{"contacto":{"nombre":"Cliente QA"}}
        }]""")))

        repository.addRequestComment("token", "r1", "Comentario nuevo").getOrThrow()
        val reloaded = repository.getRequestDetail("token", "r1").getOrThrow()
        val firstRequest = server.takeRequest()
        val secondRequest = server.takeRequest()

        assertEquals("POST", firstRequest.method)
        assertTrue(firstRequest.body.readUtf8().contains("Comentario nuevo"))
        assertEquals("GET", secondRequest.method)
        assertEquals("Comentario nuevo", reloaded.comments.single().content)
        assertEquals("Cliente QA", reloaded.comments.single().authorName)
    }

    @Test fun `client notifications use real server data and preserve read state`() = runBlocking {
        server.enqueue(json("""{"data":[
          {"id":"n1","titulo":"Nueva respuesta","mensaje":"Solicitud QA","leidaEn":null,"createdAt":"2026-11-21T10:00:00Z"},
          {"id":"n2","titulo":"Entregable publicado","mensaje":"Documento QA","leidaEn":"2026-11-21T11:00:00Z","createdAt":"2026-11-21T10:30:00Z"}
        ]}"""))

        val notifications = repository.getNotifications("token").getOrThrow()

        assertEquals(2, notifications.size)
        assertFalse(notifications[0].isRead)
        assertTrue(notifications[1].isRead)
        assertEquals("/api/v1/client/notifications", server.takeRequest().path)
    }

    @Test fun `marking client notification read uses the authenticated endpoint`() = runBlocking {
        server.enqueue(json("""{"id":"n1","leidaEn":"2026-11-21T11:00:00Z"}"""))

        repository.markNotificationRead("token", "n1").getOrThrow()

        val request = server.takeRequest()
        assertEquals("PATCH", request.method)
        assertEquals("/api/v1/client/notifications/n1/read", request.path)
        assertEquals("Bearer token", request.getHeader("Authorization"))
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

    private fun requestDetailJson(comments: String) = """{
      "id":"r1",
      "titulo":"Solicitud QA",
      "descripcion":"Detalle controlado",
      "proyectoId":"p1",
      "estado":"PENDING",
      "updatedAt":"2026-11-21T09:00:00Z",
      "comentarios":$comments
    }"""
}
