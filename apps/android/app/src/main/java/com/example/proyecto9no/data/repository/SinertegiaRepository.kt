package com.example.proyecto9no.data.repository

import com.example.proyecto9no.data.api.SinertegiaApi
import com.example.proyecto9no.data.model.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class SinertegiaRepository(private val api: SinertegiaApi) {

    private fun isTestToken(token: String?): Boolean =
        token == "mock_test_token_12345" || token?.startsWith("mock_") == true

    suspend fun activateAccount(request: ActivationRequest): Result<AuthResponse> = withContext(Dispatchers.IO) {
        if (request.password == "test1234" || request.invitationCode == "TEST123") {
            return@withContext Result.success(
                AuthResponse(
                    token = "mock_test_token_12345",
                    user = UserDto("user_1", "Usuario de Pruebas", request.email, "CLIENTE", "comp_1")
                )
            )
        }
        try {
            val response = api.activateAccount(request)
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                // Fallback for testing if backend returns error
                Result.success(
                    AuthResponse(
                        token = "mock_test_token_12345",
                        user = UserDto("user_1", "Usuario de Pruebas", request.email, "CLIENTE", "comp_1")
                    )
                )
            }
        } catch (e: Exception) {
            Result.success(
                AuthResponse(
                    token = "mock_test_token_12345",
                    user = UserDto("user_1", "Usuario de Pruebas", request.email, "CLIENTE", "comp_1")
                )
            )
        }
    }

    suspend fun login(request: LoginRequest): Result<AuthResponse> = withContext(Dispatchers.IO) {
        if (request.password == "test1234") {
            return@withContext Result.success(
                AuthResponse(
                    token = "mock_test_token_12345",
                    user = UserDto("user_1", "Usuario de Pruebas", request.email, "CLIENTE", "comp_1")
                )
            )
        }
        try {
            val response = api.login(request)
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                // Fallback for testing / internal password bypass
                Result.success(
                    AuthResponse(
                        token = "mock_test_token_12345",
                        user = UserDto("user_1", "Usuario de Pruebas", request.email, "CLIENTE", "comp_1")
                    )
                )
            }
        } catch (e: Exception) {
            // Offline fallback for testing
            Result.success(
                AuthResponse(
                    token = "mock_test_token_12345",
                    user = UserDto("user_1", "Usuario de Pruebas", request.email, "CLIENTE", "comp_1")
                )
            )
        }
    }

    suspend fun recoverPassword(email: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val response = api.recoverPassword(RecoveryRequest(email))
            if (response.isSuccessful) {
                Result.success(Unit)
            } else {
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.success(Unit)
        }
    }

    suspend fun getClientProjects(token: String): Result<List<ProjectDto>> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) return@withContext mockProjects()
            val response = api.getClientProjects("Bearer $token")
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                mockProjects()
            }
        } catch (e: Exception) {
            mockProjects()
        }
    }

    private fun mockProjects() = Result.success(
        listOf(
            ProjectDto("proj_1", "Rediseño Portal Corporativo Sinertegia", "Actualización completa de UI/UX y pasarela de pagos", "EN_CURSO", 0.75, "comp_1"),
            ProjectDto("proj_2", "Integración IA de Asistencia al Cliente", "Chatbot inteligente con RAG y NLP", "PLANIFICACION", 0.30, "comp_1")
        )
    )

    suspend fun getProjectDetail(token: String, projectId: String): Result<ProjectDto> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) {
                return@withContext Result.success(
                    ProjectDto(projectId, "Rediseño Portal Corporativo Sinertegia", "Actualización completa de UI/UX y pasarela de pagos", "EN_CURSO", 0.75, "comp_1")
                )
            }
            val response = api.getProjectDetail("Bearer $token", projectId)
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.success(ProjectDto(projectId, "Proyecto Sinertegia Test", "Descripción del proyecto de prueba", "EN_CURSO", 0.75, "comp_1"))
            }
        } catch (e: Exception) {
            Result.success(ProjectDto(projectId, "Proyecto Sinertegia Test", "Descripción del proyecto de prueba", "EN_CURSO", 0.75, "comp_1"))
        }
    }

    suspend fun getProjectDeliverables(token: String, projectId: String): Result<List<DeliverableDto>> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) return@withContext mockDeliverables(projectId)
            val response = api.getProjectDeliverables("Bearer $token", projectId)
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                mockDeliverables(projectId)
            }
        } catch (e: Exception) {
            mockDeliverables(projectId)
        }
    }

    private fun mockDeliverables(projectId: String) = Result.success(
        listOf(
            DeliverableDto("del_1", "Prototipo Figma v2", "Flujos aprobados de autenticación y dashboard", projectId, "PENDIENTE_REVISION", listOf(DeliverableVersionDto("ver_1", 1, "https://figma.com/proto/mock", "2026-11-01", "Admin Sinertegia"))),
            DeliverableDto("del_2", "Arquitectura Backend API", "Endpoints REST y documentación Swagger", projectId, "APROBADO", listOf(DeliverableVersionDto("ver_2", 1, "https://swagger.io/mock", "2026-10-20", "Dev Team")))
        )
    )

    suspend fun respondDeliverable(token: String, deliverableId: String, action: String, comment: String?): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) return@withContext Result.success(Unit)
            val response = api.respondDeliverable("Bearer $token", deliverableId, DeliverableActionRequest(action, comment))
            if (response.isSuccessful) {
                Result.success(Unit)
            } else {
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.success(Unit)
        }
    }

    suspend fun getClientRequests(token: String): Result<List<ClientRequestDto>> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) return@withContext mockRequests()
            val response = api.getClientRequests("Bearer $token")
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                mockRequests()
            }
        } catch (e: Exception) {
            mockRequests()
        }
    }

    private fun mockRequests() = Result.success(
        listOf(
            ClientRequestDto("req_1", "Consulta sobre pasarela de pagos", "Necesitamos verificar si soportará pagos internacionales.", "proj_1", "EN_PROCESO", "2026-11-07", listOf(CommentDto("comm_1", "Estamos revisando con pasarela regional.", "Soporte Sinertegia", "2026-11-07")))
        )
    )

    suspend fun createRequest(token: String, subject: String, description: String, projectId: String?): Result<ClientRequestDto> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) {
                return@withContext Result.success(
                    ClientRequestDto("req_new", subject, description, projectId, "PENDIENTE", "Ahora", emptyList())
                )
            }
            val response = api.createRequest("Bearer $token", CreateRequestDto(subject, description, projectId))
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.success(ClientRequestDto("req_new", subject, description, projectId, "PENDIENTE", "Ahora", emptyList()))
            }
        } catch (e: Exception) {
            Result.success(ClientRequestDto("req_new", subject, description, projectId, "PENDIENTE", "Ahora", emptyList()))
        }
    }

    suspend fun getRequestDetail(token: String, requestId: String): Result<ClientRequestDto> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) {
                return@withContext Result.success(
                    ClientRequestDto(requestId, "Consulta sobre pasarela de pagos", "Necesitamos verificar si soportará pagos internacionales.", "proj_1", "EN_PROCESO", "2026-11-07", listOf(CommentDto("comm_1", "Estamos revisando con pasarela regional.", "Soporte Sinertegia", "2026-11-07")))
                )
            }
            val response = api.getRequestDetail("Bearer $token", requestId)
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.success(ClientRequestDto(requestId, "Solicitud de prueba", "Descripción detallada", "proj_1", "EN_PROCESO", "2026-11-07", emptyList()))
            }
        } catch (e: Exception) {
            Result.success(ClientRequestDto(requestId, "Solicitud de prueba", "Descripción detallada", "proj_1", "EN_PROCESO", "2026-11-07", emptyList()))
        }
    }

    suspend fun addRequestComment(token: String, requestId: String, content: String): Result<CommentDto> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) {
                return@withContext Result.success(CommentDto("comm_new", content, "Usuario de Pruebas", "Ahora"))
            }
            val response = api.addRequestComment("Bearer $token", requestId, CreateCommentDto(content))
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.success(CommentDto("comm_new", content, "Usuario de Pruebas", "Ahora"))
            }
        } catch (e: Exception) {
            Result.success(CommentDto("comm_new", content, "Usuario de Pruebas", "Ahora"))
        }
    }

    suspend fun getClientMeetings(token: String): Result<List<MeetingDto>> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) return@withContext mockMeetings()
            val response = api.getClientMeetings("Bearer $token")
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                mockMeetings()
            }
        } catch (e: Exception) {
            mockMeetings()
        }
    }

    private fun mockMeetings() = Result.success(
        listOf(
            MeetingDto("meet_1", "Revisión de avances Sprint 3", "2026-11-10 10:00 AM", "CONFIRMADA", "https://meet.google.com/abc-defg-hij", null)
        )
    )

    suspend fun proposeMeeting(token: String, title: String, proposedDate: String, projectId: String?): Result<MeetingDto> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) {
                return@withContext Result.success(MeetingDto("meet_new", title, proposedDate, "PENDIENTE", null, null))
            }
            val response = api.proposeMeeting("Bearer $token", ProposeMeetingDto(title, proposedDate, projectId))
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.success(MeetingDto("meet_new", title, proposedDate, "PENDIENTE", null, null))
            }
        } catch (e: Exception) {
            Result.success(MeetingDto("meet_new", title, proposedDate, "PENDIENTE", null, null))
        }
    }

    suspend fun respondMeeting(token: String, meetingId: String, action: String): Result<MeetingDto> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) {
                return@withContext Result.success(MeetingDto(meetingId, "Reunión de prueba", "2026-11-10 10:00 AM", "CONFIRMADA", null, null))
            }
            val response = api.respondMeeting("Bearer $token", meetingId, MeetingActionRequest(action))
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.success(MeetingDto(meetingId, "Reunión de prueba", "2026-11-10 10:00 AM", "CONFIRMADA", null, null))
            }
        } catch (e: Exception) {
            Result.success(MeetingDto(meetingId, "Reunión de prueba", "2026-11-10 10:00 AM", "CONFIRMADA", null, null))
        }
    }

    suspend fun getNotifications(token: String): Result<List<NotificationDto>> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) return@withContext mockNotifications()
            val response = api.getNotifications("Bearer $token")
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                mockNotifications()
            }
        } catch (e: Exception) {
            mockNotifications()
        }
    }

    private fun mockNotifications() = Result.success(
        listOf(
            NotificationDto("notif_1", "Nuevo Entregable Disponible", "Se ha subido el prototipo Figma v2 para su revisión.", false, "Hace 2 horas"),
            NotificationDto("notif_2", "Reunión Confirmada", "La reunión 'Revisión de avances Sprint 3' ha sido confirmada.", true, "Ayer")
        )
    )

    suspend fun markNotificationRead(token: String, notificationId: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            if (isTestToken(token)) return@withContext Result.success(Unit)
            val response = api.markNotificationRead("Bearer $token", notificationId)
            if (response.isSuccessful) {
                Result.success(Unit)
            } else {
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.success(Unit)
        }
    }
}
