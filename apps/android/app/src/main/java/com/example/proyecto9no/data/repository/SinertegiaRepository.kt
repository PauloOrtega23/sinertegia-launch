package com.example.proyecto9no.data.repository

import com.example.proyecto9no.data.api.SinertegiaApi
import com.example.proyecto9no.data.model.*
import com.google.gson.JsonArray
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import retrofit2.Response
import java.util.Locale

class ApiHttpException(val statusCode: Int, message: String) : IllegalStateException(message)

data class DownloadedDocument(
    val fileName: String,
    val mimeType: String,
    val bytes: ByteArray
)

/** Datos reales. Un fallo HTTP, de credenciales o de red NUNCA se convierte en éxito ficticio. */
class SinertegiaRepository(
    private val api: SinertegiaApi,
    private val sessionStore: ClientSessionStore? = null,
    private val now: () -> Long = System::currentTimeMillis
) {
    private val refreshMutex = Mutex()
    private val refreshThresholdMs = 60_000L

    private fun bearer(token: String) = "Bearer $token"

    private fun <T> Response<T>.required(): T {
        if (!isSuccessful) {
            val apiMessage = runCatching {
                val value = JsonParser.parseString(errorBody()?.string().orEmpty()).asJsonObject.get("message")
                when {
                    value == null || value.isJsonNull -> null
                    value.isJsonArray -> value.asJsonArray.joinToString(". ") { it.asString }
                    else -> value.asString
                }
            }.getOrNull()?.takeIf { it.isNotBlank() }
            val message = when (code()) {
                400 -> apiMessage ?: "Revisa los datos enviados."
                401 -> "Tu sesión expiró. Inicia sesión nuevamente."
                403 -> "No tienes permiso para realizar esta operación."
                404 -> apiMessage ?: "No se encontró el registro solicitado."
                else -> "La API respondió HTTP ${code()}. Intenta nuevamente."
            }
            // No se imprimen tokens, datos de solicitud ni cuerpos de error en registros.
            throw ApiHttpException(code(), message)
        }
        return body() ?: throw IllegalStateException("La API devolvió una respuesta vacía")
    }

    private fun JsonObject.string(key: String): String = get(key)?.takeUnless { it.isJsonNull }?.asString ?: ""
    private fun JsonObject.optional(key: String): String? = get(key)?.takeUnless { it.isJsonNull }?.asString
    private fun JsonObject.optionalObject(key: String): JsonObject? {
        val value = get(key) ?: return null
        if (value.isJsonNull) return null
        if (!value.isJsonObject) throw IllegalStateException("La respuesta de API contiene '$key' con un formato inesperado")
        return value.asJsonObject
    }
    private fun JsonObject.child(key: String): JsonObject = optionalObject(key)
        ?: throw IllegalStateException("La respuesta de API no contiene '$key'")
    private fun JsonObject.array(key: String): JsonArray {
        val value = get(key) ?: return JsonArray()
        if (value.isJsonNull) return JsonArray()
        if (!value.isJsonArray) throw IllegalStateException("La respuesta de API contiene '$key' con un formato inesperado")
        return value.asJsonArray
    }
    private fun JsonObject.number(key: String): Double? = get(key)?.takeUnless { it.isJsonNull }?.asDouble
    private fun JsonArray.objects(): List<JsonObject> = mapNotNull { if (it.isJsonObject) it.asJsonObject else null }

    private fun JsonObject.sessionCredentials(): ClientSessionCredentials {
        val accessToken = string("accessToken")
        val refreshToken = string("refreshToken")
        val accessSeconds = get("expiresIn")?.asLong ?: 0L
        val refreshSeconds = get("refreshExpiresIn")?.asLong ?: 0L
        require(accessToken.isNotBlank()) { "La respuesta no contiene access token" }
        require(refreshToken.isNotBlank()) { "La respuesta no contiene credencial de renovación" }
        require(accessSeconds > 0 && refreshSeconds > 0) {
            "La respuesta no contiene vencimientos de sesión válidos"
        }
        val current = now()
        return ClientSessionCredentials(
            accessToken = accessToken,
            refreshToken = refreshToken,
            accessTokenExpiresAtEpochMs = current + accessSeconds * 1_000,
            refreshTokenExpiresAtEpochMs = current + refreshSeconds * 1_000
        )
    }

    private suspend fun refreshAccessToken(observedAccessToken: String?): String {
        val store = sessionStore ?: throw ApiHttpException(401, "La sesión expiró. Inicia sesión nuevamente.")
        return refreshMutex.withLock {
            val current = store.loadSession()
                ?: throw ApiHttpException(401, "La sesión expiró. Inicia sesión nuevamente.")
            if (
                observedAccessToken != null &&
                current.credentials.accessToken != observedAccessToken
            ) {
                return@withLock current.credentials.accessToken
            }
            if (current.credentials.refreshTokenExpiresAtEpochMs <= now()) {
                store.clearSession()
                throw ApiHttpException(401, "La sesión expiró. Inicia sesión nuevamente.")
            }
            val response = api.refreshSession(
                mapOf("refreshToken" to current.credentials.refreshToken)
            )
            if (!response.isSuccessful) {
                if (response.code() in listOf(400, 401)) {
                    store.clearSession()
                    throw ApiHttpException(401, "La sesión expiró o fue revocada. Inicia sesión nuevamente.")
                }
                response.required()
            }
            val credentials = response.required().sessionCredentials()
            val latest = store.loadSession()
            if (latest?.credentials?.refreshToken != current.credentials.refreshToken) {
                // La sesión fue cerrada o reemplazada mientras la rotación estaba
                // en curso. La credencial nueva no debe reactivar la cuenta previa.
                runCatching {
                    api.logoutSession(mapOf("refreshToken" to credentials.refreshToken)).required()
                }
                throw ApiHttpException(401, "La sesión cambió durante la renovación. Inicia sesión nuevamente.")
            }
            if (!store.saveSession(current.copy(credentials = credentials))) {
                // El servidor ya rotó la credencial. Si no podemos proteger la
                // nueva, intentamos revocarla antes de descartar la copia local.
                runCatching {
                    api.logoutSession(mapOf("refreshToken" to credentials.refreshToken)).required()
                }
                store.clearSession()
                throw ApiHttpException(
                    401,
                    "No fue posible proteger la sesión. Inicia sesión nuevamente."
                )
            }
            credentials.accessToken
        }
    }

    private suspend fun usableAccessToken(initialToken: String): String {
        val stored = sessionStore?.loadSession() ?: return initialToken
        return if (stored.credentials.accessTokenExpiresAtEpochMs - now() <= refreshThresholdMs) {
            refreshAccessToken(stored.credentials.accessToken)
        } else {
            stored.credentials.accessToken
        }
    }

    private suspend fun <T> authenticated(
        initialToken: String,
        request: suspend (String) -> Response<T>
    ): T {
        val accessToken = usableAccessToken(initialToken)
        var response = request(accessToken)
        if (response.code() == 401 && sessionStore != null) {
            val refreshed = refreshAccessToken(accessToken)
            response = request(refreshed)
            if (response.code() == 401) sessionStore.clearSession()
        }
        return response.required()
    }

    private suspend fun user(token: String): UserDto {
        val account = api.me(bearer(token)).required()
        val contact = account.child("contacto")
        val company = account.child("cliente")
        return UserDto(contact.string("id"), contact.string("nombre"), contact.string("correo"), "CLIENTE", company.string("id"))
    }

    suspend fun activateAccount(request: ActivationRequest): Result<AuthResponse> = withContext(Dispatchers.IO) {
        runCatching {
            // La API exige token de invitación de 32 bytes + código de seis dígitos.
            // Para conservar la pantalla sin cambios se pega TOKEN:CODIGO en el campo existente.
            val parts = request.invitationCode.trim().split(":", limit = 2)
            require(parts.size == 2 && parts[0].length >= 20 && parts[1].matches(Regex("[0-9]{6}"))) {
                "Escribe token:código de la invitación. Solicítalos al administrador."
            }
            val result = api.activateAccount(mapOf("token" to parts[0], "codigo" to parts[1], "password" to request.password)).required()
            val session = result.sessionCredentials()
            val identity = user(session.accessToken)
            require(identity.email.equals(request.email.trim(), ignoreCase = true)) { "El correo no coincide con la invitación" }
            AuthResponse(session, identity)
        }
    }

    suspend fun login(request: LoginRequest): Result<AuthResponse> = withContext(Dispatchers.IO) {
        runCatching {
            val result = api.login(mapOf("correo" to request.email.trim().lowercase(Locale.ROOT), "password" to request.password)).required()
            val session = result.sessionCredentials()
            AuthResponse(session, user(session.accessToken))
        }
    }

    suspend fun logout(refreshToken: String?): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            if (!refreshToken.isNullOrBlank()) {
                api.logoutSession(mapOf("refreshToken" to refreshToken)).required()
            }
            Unit
        }
    }

    suspend fun recoverPassword(email: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            api.recoverPassword(mapOf("correo" to email.trim().lowercase(Locale.ROOT))).required()
            Unit // La API responde genéricamente para evitar enumeración de cuentas.
        }
    }

    private fun project(o: JsonObject): ProjectDto = ProjectDto(
        o.string("id"), o.string("nombre"), o.optional("descripcion"),
        o.string("estado"), o.number("avancePorcentaje"), ""
    )

    suspend fun getClientProjects(token: String): Result<List<ProjectDto>> = withContext(Dispatchers.IO) {
        runCatching { authenticated(token) { api.getClientProjects(bearer(it)) }.array("data").objects().map(::project) }
    }

    suspend fun getProjectDetail(token: String, projectId: String): Result<ProjectDto> = withContext(Dispatchers.IO) {
        runCatching { project(authenticated(token) { api.getProjectDetail(bearer(it), projectId) }) }
    }

    private fun deliverable(o: JsonObject): DeliverableDto {
        val versions = o.array("versiones").objects()
        return DeliverableDto(
            o.string("id"), o.string("nombre"), o.optional("descripcion"), o.child("proyecto").string("id"),
            versions.firstOrNull()?.string("estadoRevision") ?: "SIN_VERSIONES",
            versions.map { v ->
                val file = v.child("archivo")
                DeliverableVersionDto(
                    id = v.string("id"),
                    versionNumber = v.get("numeroVersion")?.asInt ?: 0,
                    fileName = file.string("nombreOriginal"),
                    mimeType = file.string("mimeType"),
                    sizeBytes = file.optional("tamanoBytes")?.toLongOrNull() ?: 0L,
                    reviewStatus = v.string("estadoRevision"),
                    createdAt = v.string("submittedAt"),
                    responses = v.array("respuestas").objects().map { response ->
                        DeliverableResponseDto(
                            response.string("id"), response.string("decision"),
                            response.optional("comentario"), response.string("createdAt")
                        )
                    }
                )
            }
        )
    }

    suspend fun getProjectDeliverables(token: String, projectId: String): Result<List<DeliverableDto>> = withContext(Dispatchers.IO) {
        runCatching {
            val summaries = authenticated(token) { api.getClientDeliverables(bearer(it)) }.array("data").objects()
                .filter { it.child("proyecto").string("id") == projectId }
            summaries.map { summary ->
                deliverable(authenticated(token) { api.getDeliverableDetail(bearer(it), summary.string("id")) })
            }
        }
    }

    suspend fun downloadDeliverableVersion(
        token: String,
        deliverableId: String,
        versionId: String
    ): Result<DownloadedDocument> = withContext(Dispatchers.IO) {
        runCatching {
            var response: Response<okhttp3.ResponseBody>? = null
            val body = authenticated(token) {
                api.downloadDeliverableVersion(bearer(it), deliverableId, versionId)
                    .also { result -> response = result }
            }
            val authenticatedResponse = requireNotNull(response)
            val disposition = authenticatedResponse.headers()["Content-Disposition"].orEmpty()
            val encodedName = Regex("filename\\*=UTF-8''([^;]+)", RegexOption.IGNORE_CASE)
                .find(disposition)?.groupValues?.getOrNull(1)
            val fallbackName = Regex("filename=\\\"?([^;\\\"]+)", RegexOption.IGNORE_CASE)
                .find(disposition)?.groupValues?.getOrNull(1)
            val fileName = runCatching {
                java.net.URLDecoder.decode(encodedName ?: fallbackName ?: "entregable", "UTF-8")
            }.getOrDefault("entregable")
            DownloadedDocument(
                fileName = fileName.substringAfterLast('/').substringAfterLast('\\'),
                mimeType = authenticatedResponse.headers()["Content-Type"] ?: "application/octet-stream",
                bytes = body.bytes()
            )
        }
    }

    suspend fun respondDeliverable(
        token: String,
        deliverableId: String,
        versionId: String,
        action: String,
        comment: String?
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val decision = when (action) {
                "APPROVE" -> "APPROVE"
                "REQUEST_CORRECTION", "CHANGES_REQUESTED" -> "CHANGES_REQUESTED"
                else -> throw IllegalArgumentException("Acción de revisión desconocida")
            }
            authenticated(token) {
                api.respondDeliverable(bearer(it), deliverableId, versionId,
                    mapOf("decision" to decision, "comentario" to comment))
            }
            Unit
        }
    }

    private fun status(s: String): String = when (s) {
        "PENDING" -> "PENDIENTE"
        "IN_PROGRESS" -> "EN_PROCESO"
        "ATTENDED" -> "ATENDIDA"
        "CANCELLED" -> "CANCELADA"
        else -> s
    }

    private fun comment(o: JsonObject): CommentDto {
        val staff = o.optionalObject("autorUsuario")
        val contact = o.optionalObject("autorCuenta")?.optionalObject("contacto")
        val author = staff?.string("nombre")?.ifBlank { null } ?: contact?.string("nombre")?.ifBlank { null } ?: "Cliente"
        return CommentDto(o.string("id"), o.string("contenido"), author, o.string("createdAt"))
    }

    private fun request(o: JsonObject): ClientRequestDto = ClientRequestDto(
        o.string("id"), o.string("titulo"), o.string("descripcion"), o.optional("proyectoId"),
        status(o.string("estado")), o.string("updatedAt"), o.array("comentarios").objects().map(::comment)
    )

    suspend fun getClientRequests(token: String): Result<List<ClientRequestDto>> = withContext(Dispatchers.IO) {
        runCatching { authenticated(token) { api.getClientRequests(bearer(it)) }.array("data").objects().map(::request) }
    }

    suspend fun createRequest(token: String, subject: String, description: String, projectId: String?): Result<ClientRequestDto> = withContext(Dispatchers.IO) {
        runCatching {
            require(!projectId.isNullOrBlank()) { "Selecciona un proyecto para registrar la solicitud" }
            request(authenticated(token) { api.createRequest(bearer(it), mapOf("titulo" to subject, "descripcion" to description, "proyectoId" to projectId)) })
        }
    }

    suspend fun getRequestDetail(token: String, requestId: String): Result<ClientRequestDto> = withContext(Dispatchers.IO) {
        runCatching { request(authenticated(token) { api.getRequestDetail(bearer(it), requestId) }) }
    }

    suspend fun addRequestComment(token: String, requestId: String, content: String): Result<CommentDto> = withContext(Dispatchers.IO) {
        runCatching {
            val created = authenticated(token) { api.addRequestComment(bearer(it), requestId, mapOf("contenido" to content)) }
            CommentDto(created.string("id"), created.string("contenido"), "Tú", created.string("createdAt"))
        }
    }

    private fun meeting(o: JsonObject): MeetingDto = MeetingDto(
        o.string("id"), o.string("titulo"), o.optional("descripcion"),
        o.optionalObject("proyecto")?.string("nombre").orEmpty(),
        o.string("inicioPropuesto"), o.string("finPropuesto"),
        when (o.string("estado")) {
            "PROPOSED" -> "PENDIENTE"
            "CONFIRMED" -> "CONFIRMADA"
            "REJECTED" -> "RECHAZADA"
            "COUNTERPROPOSED" -> "ALTERNATIVA_PROPUESTA"
            else -> o.string("estado")
        }, o.optional("enlaceVirtual"), o.optional("inicioAlternativo"), o.optional("finAlternativo")
    )

    suspend fun getClientMeetings(token: String): Result<List<MeetingDto>> = withContext(Dispatchers.IO) {
        runCatching { authenticated(token) { api.getClientMeetings(bearer(it)) }.array("data").objects().map(::meeting) }
    }

    suspend fun proposeMeeting(
        token: String,
        title: String,
        description: String?,
        start: String,
        end: String,
        projectId: String?
    ): Result<MeetingDto> = withContext(Dispatchers.IO) {
        runCatching {
            require(!projectId.isNullOrBlank()) { "Selecciona un proyecto para proponer la reunión" }
            require(start.isNotBlank() && end.isNotBlank()) { "Selecciona el inicio y el fin de la reunión" }
            require(meetingStartIsNotPast(start, now())) { "Selecciona una fecha y hora futuras" }
            require(meetingEndIsAfterStart(start, end)) { "La hora final debe ser posterior a la inicial" }
            val body = mutableMapOf(
                "proyectoId" to projectId,
                "titulo" to title.trim(),
                "inicio" to start,
                "fin" to end
            )
            description?.trim()?.takeIf { it.isNotBlank() }?.let { body["descripcion"] = it }
            meeting(authenticated(token) { api.proposeMeeting(bearer(it), body) })
        }
    }

    suspend fun respondMeeting(token: String, meetingId: String, action: String): Result<MeetingDto> = withContext(Dispatchers.IO) {
        runCatching {
            require(action == "ACCEPT_ALTERNATIVE") { "Solo es posible aceptar una alternativa en esta versión" }
            meeting(authenticated(token) { api.acceptAlternative(bearer(it), meetingId) })
        }
    }

    suspend fun getNotifications(token: String): Result<List<NotificationDto>> = withContext(Dispatchers.IO) {
        runCatching {
            authenticated(token) { api.getClientNotifications(bearer(it)) }
                .array("data").objects().map { item ->
                    NotificationDto(
                        id = item.string("id"),
                        title = item.string("titulo"),
                        message = item.string("mensaje"),
                        isRead = item.get("leidaEn")?.let { !it.isJsonNull } ?: false,
                        createdAt = item.string("createdAt")
                    )
                }
        }
    }

    suspend fun markNotificationRead(token: String, notificationId: String): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            authenticated(token) { api.markClientNotificationRead(bearer(it), notificationId) }
            Unit
        }
    }
}
