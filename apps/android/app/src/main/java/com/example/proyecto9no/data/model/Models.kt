package com.example.proyecto9no.data.model

data class ActivationRequest(
    val invitationCode: String,
    val email: String,
    val password: String
)

data class LoginRequest(
    val email: String,
    val password: String
)

data class AuthResponse(
    val token: String,
    val user: UserDto
)

data class UserDto(
    val id: String,
    val name: String,
    val email: String,
    val role: String,
    val companyId: String?
)

data class RecoveryRequest(
    val email: String
)

data class ProjectDto(
    val id: String,
    val name: String,
    val description: String?,
    val status: String,
    val progress: Double,
    val companyId: String
)

data class DeliverableDto(
    val id: String,
    val title: String,
    val description: String?,
    val projectId: String,
    val status: String,
    val versions: List<DeliverableVersionDto>
)

data class DeliverableVersionDto(
    val id: String,
    val versionNumber: Int,
    val fileUrl: String,
    val createdAt: String,
    val createdBy: String
)

data class DeliverableActionRequest(
    val action: String, // "APPROVE" or "REQUEST_CORRECTION"
    val comment: String?
)

data class ClientRequestDto(
    val id: String,
    val subject: String,
    val description: String,
    val projectId: String?,
    val status: String, // PENDIENTE, EN_PROCESO, ATENDIDA, CANCELADA
    val updatedAt: String,
    val comments: List<CommentDto>
)

data class CreateRequestDto(
    val subject: String,
    val description: String,
    val projectId: String?
)

data class CommentDto(
    val id: String,
    val content: String,
    val authorName: String,
    val createdAt: String
)

data class CreateCommentDto(
    val content: String
)

data class MeetingDto(
    val id: String,
    val title: String,
    val proposedDate: String,
    val status: String, // PENDIENTE, CONFIRMADA, RECHAZADA, ALTERNATIVA_PROPUESTA
    val virtualLink: String?,
    val alternativeDate: String?
)

data class ProposeMeetingDto(
    val title: String,
    val proposedDate: String,
    val projectId: String?
)

data class MeetingActionRequest(
    val action: String // "ACCEPT_ALTERNATIVE" or "ACCEPT", "REJECT"
)

data class NotificationDto(
    val id: String,
    val title: String,
    val message: String,
    val isRead: Boolean,
    val createdAt: String
)
