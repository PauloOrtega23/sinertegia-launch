package com.example.proyecto9no.data.api

import com.example.proyecto9no.data.model.*
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.*

interface SinertegiaApi {

    @POST("auth/client/activate")
    suspend fun activateAccount(@Body request: ActivationRequest): Response<AuthResponse>

    @POST("auth/client/login")
    suspend fun login(@Body request: LoginRequest): Response<AuthResponse>

    @POST("auth/client/recover")
    suspend fun recoverPassword(@Body request: RecoveryRequest): Response<Unit>

    @GET("projects/client")
    suspend fun getClientProjects(@Header("Authorization") token: String): Response<List<ProjectDto>>

    @GET("projects/{id}")
    suspend fun getProjectDetail(
        @Header("Authorization") token: String,
        @Path("id") projectId: String
    ): Response<ProjectDto>

    @GET("projects/{id}/deliverables")
    suspend fun getProjectDeliverables(
        @Header("Authorization") token: String,
        @Path("id") projectId: String
    ): Response<List<DeliverableDto>>

    @POST("deliverables/{id}/response")
    suspend fun respondDeliverable(
        @Header("Authorization") token: String,
        @Path("id") deliverableId: String,
        @Body request: DeliverableActionRequest
    ): Response<Unit>

    @GET("requests")
    suspend fun getClientRequests(@Header("Authorization") token: String): Response<List<ClientRequestDto>>

    @POST("requests")
    suspend fun createRequest(
        @Header("Authorization") token: String,
        @Body request: CreateRequestDto
    ): Response<ClientRequestDto>

    @GET("requests/{id}")
    suspend fun getRequestDetail(
        @Header("Authorization") token: String,
        @Path("id") requestId: String
    ): Response<ClientRequestDto>

    @POST("requests/{id}/comments")
    suspend fun addRequestComment(
        @Header("Authorization") token: String,
        @Path("id") requestId: String,
        @Body request: CreateCommentDto
    ): Response<CommentDto>

    @GET("meetings")
    suspend fun getClientMeetings(@Header("Authorization") token: String): Response<List<MeetingDto>>

    @POST("meetings")
    suspend fun proposeMeeting(
        @Header("Authorization") token: String,
        @Body request: ProposeMeetingDto
    ): Response<MeetingDto>

    @POST("meetings/{id}/response")
    suspend fun respondMeeting(
        @Header("Authorization") token: String,
        @Path("id") meetingId: String,
        @Body request: MeetingActionRequest
    ): Response<MeetingDto>

    @GET("notifications")
    suspend fun getNotifications(@Header("Authorization") token: String): Response<List<NotificationDto>>

    @PUT("notifications/{id}/read")
    suspend fun markNotificationRead(
        @Header("Authorization") token: String,
        @Path("id") notificationId: String
    ): Response<Unit>

    companion object {
        // Default base URL for Android emulator pointing to host localhost:4000
        const val DEFAULT_BASE_URL = "http://10.0.2.2:4000/api/v1/"

        fun create(baseUrl: String = DEFAULT_BASE_URL): SinertegiaApi {
            val retrofit = Retrofit.Builder()
                .baseUrl(baseUrl)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
            return retrofit.create(SinertegiaApi::class.java)
        }
    }
}
