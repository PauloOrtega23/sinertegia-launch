package com.example.proyecto9no.data.repository

import com.example.proyecto9no.data.api.SinertegiaApi
import com.example.proyecto9no.data.model.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class SinertegiaRepository(private val api: SinertegiaApi) {

    suspend fun activateAccount(request: ActivationRequest): Result<AuthResponse> = withContext(Dispatchers.IO) {
        try {
            // Split TOKEN:CODIGO format as specified in integration documentation
            val cleanInput = request.invitationCode.trim()
            val parts = cleanInput.split(":")
            val token = if (parts.size >= 2) parts[0].trim() else cleanInput
            val codigo = if (parts.size >= 2) parts[1].trim() else ""

            val payload = mapOf(
                "token" to token,
                "codigo" to codigo,
                "password" to request.password
            )
            val response = api.activateAccount(payload)
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                val errorBody = response.errorBody()?.string() ?: response.message()
                Result.failure(Exception("Error de activación (${response.code()}): $errorBody"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun login(request: LoginRequest): Result<AuthResponse> = withContext(Dispatchers.IO) {
        try {
            val response = api.login(request)
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                val errorBody = response.errorBody()?.string() ?: response.message()
                Result.failure(Exception("Credenciales inválidas (${response.code()}): $errorBody"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun recoverPassword(email: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val response = api.recoverPassword(RecoveryRequest.create(email))
            if (response.isSuccessful) {
                Result.success(Unit)
            } else {
                val errorBody = response.errorBody()?.string() ?: response.message()
                Result.failure(Exception("No se pudo procesar la recuperación (${response.code()}): $errorBody"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getClientProjects(token: String): Result<List<ProjectDto>> = withContext(Dispatchers.IO) {
        try {
            val response = api.getClientProjects("Bearer $token")
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al cargar proyectos (${response.code()}): ${response.message()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getProjectDetail(token: String, projectId: String): Result<ProjectDto> = withContext(Dispatchers.IO) {
        try {
            val response = api.getProjectDetail("Bearer $token", projectId)
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al cargar detalle del proyecto (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getProjectDeliverables(token: String, projectId: String): Result<List<DeliverableDto>> = withContext(Dispatchers.IO) {
        try {
            val response = api.getProjectDeliverables("Bearer $token", projectId)
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al cargar entregables (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun respondDeliverable(token: String, deliverableId: String, action: String, comment: String?): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val response = api.respondDeliverable("Bearer $token", deliverableId, DeliverableActionRequest(action, comment))
            if (response.isSuccessful) {
                Result.success(Unit)
            } else {
                Result.failure(Exception("Error al enviar respuesta al entregable (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getClientRequests(token: String): Result<List<ClientRequestDto>> = withContext(Dispatchers.IO) {
        try {
            val response = api.getClientRequests("Bearer $token")
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al cargar solicitudes (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun createRequest(token: String, subject: String, description: String, projectId: String?): Result<ClientRequestDto> = withContext(Dispatchers.IO) {
        try {
            val response = api.createRequest("Bearer $token", CreateRequestDto(subject, description, projectId))
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al crear solicitud (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getRequestDetail(token: String, requestId: String): Result<ClientRequestDto> = withContext(Dispatchers.IO) {
        try {
            val response = api.getRequestDetail("Bearer $token", requestId)
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al cargar detalle de solicitud (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun addRequestComment(token: String, requestId: String, content: String): Result<CommentDto> = withContext(Dispatchers.IO) {
        try {
            val response = api.addRequestComment("Bearer $token", requestId, CreateCommentDto(content))
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al agregar comentario (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getClientMeetings(token: String): Result<List<MeetingDto>> = withContext(Dispatchers.IO) {
        try {
            val response = api.getClientMeetings("Bearer $token")
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al cargar reuniones (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun proposeMeeting(token: String, title: String, proposedDate: String, projectId: String?): Result<MeetingDto> = withContext(Dispatchers.IO) {
        try {
            val response = api.proposeMeeting("Bearer $token", ProposeMeetingDto(title, proposedDate, projectId))
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al proponer reunión (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun respondMeeting(token: String, meetingId: String, action: String): Result<MeetingDto> = withContext(Dispatchers.IO) {
        try {
            val response = api.respondMeeting("Bearer $token", meetingId, MeetingActionRequest(action))
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al responder reunión (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun getNotifications(token: String): Result<List<NotificationDto>> = withContext(Dispatchers.IO) {
        try {
            val response = api.getNotifications("Bearer $token")
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Result.success(body)
            } else {
                Result.failure(Exception("Error al cargar notificaciones (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun markNotificationRead(token: String, notificationId: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val response = api.markNotificationRead("Bearer $token", notificationId)
            if (response.isSuccessful) {
                Result.success(Unit)
            } else {
                Result.failure(Exception("Error al marcar notificación (${response.code()})"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
