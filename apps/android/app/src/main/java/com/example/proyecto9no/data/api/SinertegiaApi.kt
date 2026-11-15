package com.example.proyecto9no.data.api

import com.example.proyecto9no.data.model.*
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.*

interface SinertegiaApi {

    @POST("client-auth/activate")
    suspend fun activateAccount(@Body request: Map<String, String>): Response<AuthResponse>

    @POST("client-auth/mobile/login")
    suspend fun login(@Body request: LoginRequest): Response<AuthResponse>

    @POST("client-auth/password/mobile-forgot")
    suspend fun recoverPassword(@Body request: RecoveryRequest): Response<Unit>

    @GET("client/me")
    suspend fun getClientMe(@Header("Authorization") token: String): Response<UserDto>

    @GET("client/projects")
    suspend fun getClientProjects(@Header("Authorization") token: String): Response<List<ProjectDto>>

    @GET("client/projects/{id}")
    suspend fun getProjectDetail(
        @Header("Authorization") token: String,
        @Path("id") projectId: String
    ): Response<ProjectDto>

    @GET("client/projects/{id}/deliverables")
    suspend fun getProjectDeliverables(
        @Header("Authorization") token: String,
        @Path("id") projectId: String
    ): Response<List<DeliverableDto>>

    @POST("client/deliverables/{id}/response")
    suspend fun respondDeliverable(
        @Header("Authorization") token: String,
        @Path("id") deliverableId: String,
        @Body request: DeliverableActionRequest
    ): Response<Unit>

    @GET("client/requests")
    suspend fun getClientRequests(@Header("Authorization") token: String): Response<List<ClientRequestDto>>

    @POST("client/requests")
    suspend fun createRequest(
        @Header("Authorization") token: String,
        @Body request: CreateRequestDto
    ): Response<ClientRequestDto>

    @GET("client/requests/{id}")
    suspend fun getRequestDetail(
        @Header("Authorization") token: String,
        @Path("id") requestId: String
    ): Response<ClientRequestDto>

    @POST("client/requests/{id}/comments")
    suspend fun addRequestComment(
        @Header("Authorization") token: String,
        @Path("id") requestId: String,
        @Body request: CreateCommentDto
    ): Response<CommentDto>

    @GET("client/meetings")
    suspend fun getClientMeetings(@Header("Authorization") token: String): Response<List<MeetingDto>>

    @POST("client/meetings")
    suspend fun proposeMeeting(
        @Header("Authorization") token: String,
        @Body request: ProposeMeetingDto
    ): Response<MeetingDto>

    @POST("client/meetings/{id}/accept-alternative")
    suspend fun respondMeeting(
        @Header("Authorization") token: String,
        @Path("id") meetingId: String,
        @Body request: MeetingActionRequest
    ): Response<MeetingDto>

    @GET("client/notifications")
    suspend fun getNotifications(@Header("Authorization") token: String): Response<List<NotificationDto>>

    @PUT("client/notifications/{id}/read")
    suspend fun markNotificationRead(
        @Header("Authorization") token: String,
        @Path("id") notificationId: String
    ): Response<Unit>

    companion object {
        // Railway Staging API Base URL
        const val DEFAULT_BASE_URL = "https://sinertegia-launch-staging.up.railway.app/api/v1/"

        fun create(baseUrl: String = DEFAULT_BASE_URL): SinertegiaApi {
            val retrofit = Retrofit.Builder()
                .baseUrl(baseUrl)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
            return retrofit.create(SinertegiaApi::class.java)
        }
    }
}
