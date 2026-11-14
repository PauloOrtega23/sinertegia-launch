package com.example.proyecto9no.data.api

import com.example.proyecto9no.BuildConfig
import com.google.gson.JsonObject
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.*

/** Contrato real de la API NestJS. No utiliza los endpoints antiguos ni datos de demostración. */
interface SinertegiaApi {
    @POST("client-auth/activate")
    suspend fun activateAccount(@Body request: Map<String, String>): Response<JsonObject>

    @POST("client-auth/mobile/login")
    suspend fun login(@Body request: Map<String, String>): Response<JsonObject>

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

    companion object {
        const val DEFAULT_BASE_URL = "http://10.0.2.2:4000/api/v1/"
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
