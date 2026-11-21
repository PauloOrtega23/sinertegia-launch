package com.example.proyecto9no.data.api

import com.example.proyecto9no.BuildConfig
import com.google.gson.JsonObject
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import okhttp3.ResponseBody
import retrofit2.http.*

/** Contrato real de la API NestJS. No utiliza los endpoints antiguos ni datos de demostración. */
interface SinertegiaApi {
    @POST("client-auth/activate")
    suspend fun activateAccount(@Body request: Map<String, String>): Response<JsonObject>

    @POST("client-auth/mobile/login")
    suspend fun login(@Body request: Map<String, String>): Response<JsonObject>

    @POST("client-auth/mobile/refresh")
    suspend fun refreshSession(@Body request: Map<String, String>): Response<JsonObject>

    @POST("client-auth/mobile/logout")
    suspend fun logoutSession(@Body request: Map<String, String>): Response<JsonObject>

    @POST("client-auth/password/mobile-forgot")
    suspend fun recoverPassword(@Body request: Map<String, String>): Response<JsonObject>

    @GET("client/me")
    suspend fun me(@Header("Authorization") bearer: String): Response<JsonObject>

    @GET("client/projects")
    suspend fun getClientProjects(@Header("Authorization") bearer: String): Response<JsonObject>

    @GET("client/projects/{id}")
    suspend fun getProjectDetail(@Header("Authorization") bearer: String, @Path("id") id: String): Response<JsonObject>

    @GET("client/deliverables")
    suspend fun getClientDeliverables(@Header("Authorization") bearer: String): Response<JsonObject>

    @GET("client/deliverables/{id}")
    suspend fun getDeliverableDetail(@Header("Authorization") bearer: String, @Path("id") id: String): Response<JsonObject>

    @Streaming
    @GET("client/deliverables/{id}/versions/{versionId}/download")
    suspend fun downloadDeliverableVersion(
        @Header("Authorization") bearer: String,
        @Path("id") id: String,
        @Path("versionId") versionId: String
    ): Response<ResponseBody>

    @POST("client/deliverables/{id}/versions/{versionId}/responses")
    suspend fun respondDeliverable(
        @Header("Authorization") bearer: String, @Path("id") id: String,
        @Path("versionId") versionId: String, @Body request: Map<String, String?>
    ): Response<JsonObject>

    @GET("client/requests")
    suspend fun getClientRequests(@Header("Authorization") bearer: String): Response<JsonObject>

    @POST("client/requests")
    suspend fun createRequest(@Header("Authorization") bearer: String, @Body request: Map<String, String>): Response<JsonObject>

    @GET("client/requests/{id}")
    suspend fun getRequestDetail(@Header("Authorization") bearer: String, @Path("id") id: String): Response<JsonObject>

    @POST("client/requests/{id}/comments")
    suspend fun addRequestComment(
        @Header("Authorization") bearer: String, @Path("id") id: String,
        @Body request: Map<String, String>
    ): Response<JsonObject>

    @GET("client/meetings")
    suspend fun getClientMeetings(@Header("Authorization") bearer: String): Response<JsonObject>

    @POST("client/meetings")
    suspend fun proposeMeeting(@Header("Authorization") bearer: String, @Body request: Map<String, String>): Response<JsonObject>

    @POST("client/meetings/{id}/accept-alternative")
    suspend fun acceptAlternative(@Header("Authorization") bearer: String, @Path("id") id: String): Response<JsonObject>

    @GET("client/notifications")
    suspend fun getClientNotifications(@Header("Authorization") bearer: String): Response<JsonObject>

    @PATCH("client/notifications/{id}/read")
    suspend fun markClientNotificationRead(
        @Header("Authorization") bearer: String,
        @Path("id") id: String
    ): Response<JsonObject>

    companion object {
        fun create(baseUrl: String = BuildConfig.API_BASE_URL): SinertegiaApi {
            require(baseUrl.endsWith("/api/v1/")) { "API base URL debe terminar en /api/v1/" }
            return Retrofit.Builder()
                .baseUrl(baseUrl)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
                .create(SinertegiaApi::class.java)
        }
    }
}
