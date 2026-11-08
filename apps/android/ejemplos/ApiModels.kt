package mx.edu.sinertegia.launch.data.remote

data class LoginRequest(val correo: String, val password: String)
data class UserDto(val id: String, val nombre: String, val correo: String, val roles: List<String>)
data class LoginResponse(val accessToken: String, val tokenType: String, val expiresIn: Int, val user: UserDto)
data class ProjectSummaryDto(val id: String, val nombre: String)
data class TaskDto(
    val id: String, val titulo: String, val descripcion: String?,
    val estado: String, val prioridad: String, val avancePorcentaje: Int,
    val fechaLimite: String?, val proyecto: ProjectSummaryDto
)
data class ListResponse<T>(val data: List<T>)
