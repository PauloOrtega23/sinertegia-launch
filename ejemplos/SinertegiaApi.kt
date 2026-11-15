package mx.edu.sinertegia.launch.data.remote

import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST

interface SinertegiaApi {
    @POST("auth/login") suspend fun login(@Body request: LoginRequest): LoginResponse
    @GET("tasks/mine") suspend fun myTasks(@Header("Authorization") bearerToken: String): ListResponse<TaskDto>
}
