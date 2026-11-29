package com.example.proyecto9no

import com.example.proyecto9no.data.api.SinertegiaApi
import com.example.proyecto9no.data.model.ClientSessionCredentials
import com.example.proyecto9no.data.repository.ApiHttpException
import com.example.proyecto9no.data.repository.ClientSessionStore
import com.example.proyecto9no.data.repository.SinertegiaRepository
import com.example.proyecto9no.data.repository.StoredClientSession
import java.util.concurrent.atomic.AtomicInteger
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class PersistentSessionRepositoryTest {
    private lateinit var server: MockWebServer
    private lateinit var store: FakeSessionStore
    private lateinit var repository: SinertegiaRepository
    private val clock = 1_000_000L

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        store = FakeSessionStore(session(expiresAt = clock + 10_000))
        repository = SinertegiaRepository(
            SinertegiaApi.create(server.url("/api/v1/").toString()),
            store,
            now = { clock }
        )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun `renueva antes de vencer y usa el nuevo token`() = runBlocking {
        server.enqueue(refreshResponse("new-access", "new-refresh", 2_000_000))
        server.enqueue(projectsResponse())

        val result = repository.getClientProjects("old-access")
        val refresh = server.takeRequest()
        val projects = server.takeRequest()

        assertTrue(result.isSuccess)
        assertEquals("/api/v1/client-auth/mobile/refresh", refresh.path)
        assertTrue(refresh.body.readUtf8().contains("old-refresh"))
        assertEquals("Bearer new-access", projects.getHeader("Authorization"))
        assertEquals("new-refresh", store.loadSession()!!.credentials.refreshToken)
    }

    @Test
    fun `un 401 renueva una vez y reintenta la operacion`() = runBlocking {
        store.value = session(expiresAt = clock + 500_000)
        server.enqueue(MockResponse().setResponseCode(401).json("""{"message":"expired"}"""))
        server.enqueue(refreshResponse("rotated-access", "rotated-refresh", 2_000_000))
        server.enqueue(projectsResponse())

        assertTrue(repository.getClientProjects("old-access").isSuccess)
        assertEquals("/api/v1/client/projects", server.takeRequest().path)
        assertEquals("/api/v1/client-auth/mobile/refresh", server.takeRequest().path)
        val retry = server.takeRequest()
        assertEquals("Bearer rotated-access", retry.getHeader("Authorization"))
    }

    @Test
    fun `solicitudes concurrentes comparten una sola renovacion`() = runBlocking {
        val refreshCalls = AtomicInteger(0)
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse = when (request.path) {
                "/api/v1/client-auth/mobile/refresh" -> {
                    refreshCalls.incrementAndGet()
                    refreshResponse("shared-access", "shared-refresh", 2_000_000)
                }
                "/api/v1/client/projects" -> projectsResponse()
                else -> MockResponse().setResponseCode(404)
            }
        }

        val results = listOf(
            async { repository.getClientProjects("old-access") },
            async { repository.getClientProjects("old-access") }
        ).awaitAll()

        assertTrue(results.all { it.isSuccess })
        assertEquals(1, refreshCalls.get())
    }

    @Test
    fun `refresh rechazado limpia la sesion cifrada`() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(401).json("""{"message":"revoked"}"""))

        val error = repository.getClientProjects("old-access").exceptionOrNull()

        assertTrue(error is ApiHttpException)
        assertEquals(401, (error as ApiHttpException).statusCode)
        assertNull(store.loadSession())
        assertEquals(1, store.clearCalls)
    }

    @Test
    fun `fallo temporal del servidor no elimina una sesion recuperable`() = runBlocking {
        server.enqueue(MockResponse().setResponseCode(503).json("""{"message":"temporary"}"""))

        val error = repository.getClientProjects("old-access").exceptionOrNull()

        assertTrue(error is ApiHttpException)
        assertEquals(503, (error as ApiHttpException).statusCode)
        assertNotNull(store.loadSession())
        assertEquals(0, store.clearCalls)
    }

    @Test
    fun `si no puede cifrar la rotacion revoca la credencial nueva`() = runBlocking {
        store.saveSucceeds = false
        server.enqueue(refreshResponse("new-access", "new-refresh", 2_000_000))
        server.enqueue(MockResponse().setResponseCode(201).json("""{"loggedOut":true}"""))

        val error = repository.getClientProjects("old-access").exceptionOrNull()

        assertTrue(error is ApiHttpException)
        assertEquals(401, (error as ApiHttpException).statusCode)
        assertEquals("/api/v1/client-auth/mobile/refresh", server.takeRequest().path)
        val logout = server.takeRequest()
        assertEquals("/api/v1/client-auth/mobile/logout", logout.path)
        assertTrue(logout.body.readUtf8().contains("new-refresh"))
        assertNull(store.loadSession())
    }

    @Test
    fun `una rotacion tardia no restaura la sesion de una cuenta anterior`() = runBlocking {
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse = when (request.path) {
                "/api/v1/client-auth/mobile/refresh" -> {
                    store.value = session(expiresAt = clock + 500_000).copy(
                        credentials = session(expiresAt = clock + 500_000).credentials.copy(
                            accessToken = "account-b-access",
                            refreshToken = "account-b-refresh"
                        ),
                        userEmail = "account-b@example.test"
                    )
                    refreshResponse("late-account-a-access", "late-account-a-refresh", 2_000_000)
                }
                "/api/v1/client-auth/mobile/logout" -> MockResponse().setResponseCode(201).json("""{"loggedOut":true}""")
                else -> MockResponse().setResponseCode(404)
            }
        }

        val error = repository.getClientProjects("old-access").exceptionOrNull()

        assertTrue(error is ApiHttpException)
        assertEquals(401, (error as ApiHttpException).statusCode)
        assertEquals("account-b-refresh", store.loadSession()?.credentials?.refreshToken)
        val refresh = server.takeRequest()
        val revokedLateCredential = server.takeRequest()
        assertEquals("/api/v1/client-auth/mobile/refresh", refresh.path)
        assertEquals("/api/v1/client-auth/mobile/logout", revokedLateCredential.path)
        assertTrue(revokedLateCredential.body.readUtf8().contains("late-account-a-refresh"))
    }

    @Test
    fun `login exige y conserva ambas credenciales en la respuesta`() = runBlocking {
        server.enqueue(refreshResponse("login-access", "login-refresh", 2_592_000))
        server.enqueue(MockResponse().setResponseCode(200).json(
            """{"cliente":{"id":"c1","nombre":"Empresa"},"contacto":{"id":"u1","nombre":"Cliente","correo":"qa@example.test"}}"""
        ))

        val response = repository.login(
            com.example.proyecto9no.data.model.LoginRequest("qa@example.test", "password")
        ).getOrThrow()

        assertEquals("login-access", response.token)
        assertEquals("login-refresh", response.refreshToken)
        assertTrue(response.session.refreshTokenExpiresAtEpochMs > clock)
        assertNotNull(response.user)
    }

    private fun session(expiresAt: Long) = StoredClientSession(
        credentials = ClientSessionCredentials(
            accessToken = "old-access",
            refreshToken = "old-refresh",
            accessTokenExpiresAtEpochMs = expiresAt,
            refreshTokenExpiresAtEpochMs = clock + 30L * 24 * 60 * 60 * 1_000
        ),
        userEmail = "qa@example.test",
        userName = "QA"
    )

    private fun refreshResponse(access: String, refresh: String, refreshSeconds: Long) =
        MockResponse().setResponseCode(201).json(
            """{"accessToken":"$access","refreshToken":"$refresh","tokenType":"Bearer","expiresIn":900,"refreshExpiresIn":$refreshSeconds}"""
        )

    private fun projectsResponse() = MockResponse().setResponseCode(200).json("""{"data":[]}""")

    private fun MockResponse.json(body: String) = setHeader("Content-Type", "application/json").setBody(body)

    private class FakeSessionStore(initial: StoredClientSession?) : ClientSessionStore {
        var value = initial
        var clearCalls = 0
        var saveSucceeds = true
        override val secureStorageAvailable = true
        override fun loadSession(): StoredClientSession? = value
        override fun saveSession(session: StoredClientSession): Boolean {
            if (!saveSucceeds) return false
            value = session
            return true
        }
        override fun clearSession(): Boolean {
            value = null
            clearCalls += 1
            return true
        }
    }
}
