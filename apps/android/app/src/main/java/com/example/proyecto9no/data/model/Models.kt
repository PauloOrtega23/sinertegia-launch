package com.example.proyecto9no.data.model

import com.google.gson.annotations.SerializedName

data class ActivationRequest(
    val invitationCode: String,
    val email: String,
    val password: String
)

data class LoginRequest(
    @SerializedName("correo") val correo: String = "",
    @SerializedName("email") val email: String = "",
    val password: String = ""
) {
    companion object {
        fun create(email: String, password: String): LoginRequest {
            return LoginRequest(correo = email, email = email, password = password)
        }
    }
}

data class AuthResponse(
    @SerializedName("accessToken") val accessToken: String = "",
    @SerializedName("token") val tokenField: String = "",
    @SerializedName("user") val userField: UserDto? = null,
    @SerializedName("client") val clientField: UserDto? = null,
    @SerializedName("contact") val contactField: UserDto? = null
) {
    val token: String get() = if (accessToken.isNotBlank()) accessToken else tokenField
    val user: UserDto get() = userField ?: clientField ?: contactField ?: UserDto()
}

data class UserDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("name") val name: String = "",
    @SerializedName("fullName") val fullName: String = "",
    @SerializedName("email") val email: String = "",
    @SerializedName("role") val role: String = "CLIENTE",
    @SerializedName("companyId") val companyId: String = "",
    @SerializedName("company_id") val company_id: String = ""
) {
    val resolvedName: String get() = if (name.isNotBlank()) name else fullName
    val resolvedCompanyId: String get() = if (companyId.isNotBlank()) companyId else company_id
}

data class RecoveryRequest(
    @SerializedName("correo") val correo: String = "",
    @SerializedName("email") val email: String = ""
) {
    companion object {
        fun create(email: String): RecoveryRequest {
            return RecoveryRequest(correo = email, email = email)
        }
    }
}

data class ProjectDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("name") val name: String = "Proyecto",
    @SerializedName("description") val description: String? = null,
    @SerializedName("status") val status: String = "EN_CURSO",
    @SerializedName("progress") val progress: Double = 0.0,
    @SerializedName("companyId") val companyId: String = ""
)

data class DeliverableDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("title") val title: String = "Entregable",
    @SerializedName("description") val description: String? = null,
    @SerializedName("projectId") val projectId: String = "",
    @SerializedName("status") val status: String = "PENDIENTE",
    @SerializedName("versions") val versions: List<DeliverableVersionDto> = emptyList()
)

data class DeliverableVersionDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("versionNumber") val versionNumber: Int = 1,
    @SerializedName("fileUrl") val fileUrl: String = "",
    @SerializedName("createdAt") val createdAt: String = "",
    @SerializedName("createdBy") val createdBy: String = ""
)

data class DeliverableActionRequest(
    val action: String,
    val comment: String?
)

data class ClientRequestDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("subject") val subject: String = "Solicitud",
    @SerializedName("description") val description: String = "",
    @SerializedName("projectId") val projectId: String? = null,
    @SerializedName("status") val status: String = "PENDIENTE",
    @SerializedName("updatedAt") val updatedAt: String = "",
    @SerializedName("comments") val comments: List<CommentDto> = emptyList()
)

data class CreateRequestDto(
    val subject: String,
    val description: String,
    val projectId: String?
)

data class CommentDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("content") val content: String = "",
    @SerializedName("authorName") val authorName: String = "Usuario",
    @SerializedName("createdAt") val createdAt: String = ""
)

data class CreateCommentDto(
    val content: String
)

data class MeetingDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("title") val title: String = "Reunión",
    @SerializedName("proposedDate") val proposedDate: String = "",
    @SerializedName("status") val status: String = "PENDIENTE",
    @SerializedName("virtualLink") val virtualLink: String? = null,
    @SerializedName("alternativeDate") val alternativeDate: String? = null
)

data class ProposeMeetingDto(
    val title: String,
    val proposedDate: String,
    val projectId: String?
)

data class MeetingActionRequest(
    val action: String
)

data class NotificationDto(
    @SerializedName("id") val id: String = "",
    @SerializedName("title") val title: String = "Notificación",
    @SerializedName("message") val message: String = "",
    @SerializedName("isRead") val isRead: Boolean = false,
    @SerializedName("createdAt") val createdAt: String = ""
)
