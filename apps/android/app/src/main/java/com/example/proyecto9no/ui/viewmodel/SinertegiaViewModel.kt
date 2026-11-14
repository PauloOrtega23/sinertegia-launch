package com.example.proyecto9no.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.proyecto9no.data.api.SinertegiaApi
import com.example.proyecto9no.data.model.*
import com.example.proyecto9no.data.repository.SessionManager
import com.example.proyecto9no.data.repository.SinertegiaRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class SinertegiaViewModel(application: Application) : AndroidViewModel(application) {
    private val sessionManager = SessionManager(application)
    private val api = SinertegiaApi.create()
    private val repository = SinertegiaRepository(api)

    val isLoggedIn: Boolean get() = sessionManager.authToken != null

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _errorMessage = MutableStateFlow<String?>(null)
    val errorMessage: StateFlow<String?> = _errorMessage.asStateFlow()

    private val _successMessage = MutableStateFlow<String?>(null)
    val successMessage: StateFlow<String?> = _successMessage.asStateFlow()

    // Projects
    private val _projects = MutableStateFlow<List<ProjectDto>>(emptyList())
    val projects: StateFlow<List<ProjectDto>> = _projects.asStateFlow()

    private val _selectedProject = MutableStateFlow<ProjectDto?>(null)
    val selectedProject: StateFlow<ProjectDto?> = _selectedProject.asStateFlow()

    // Deliverables
    private val _deliverables = MutableStateFlow<List<DeliverableDto>>(emptyList())
    val deliverables: StateFlow<List<DeliverableDto>> = _deliverables.asStateFlow()

    // Requests
    private val _requests = MutableStateFlow<List<ClientRequestDto>>(emptyList())
    val requests: StateFlow<List<ClientRequestDto>> = _requests.asStateFlow()

    private val _selectedRequest = MutableStateFlow<ClientRequestDto?>(null)
    val selectedRequest: StateFlow<ClientRequestDto?> = _selectedRequest.asStateFlow()

    // Meetings
    private val _meetings = MutableStateFlow<List<MeetingDto>>(emptyList())
    val meetings: StateFlow<List<MeetingDto>> = _meetings.asStateFlow()

    // Notifications
    private val _notifications = MutableStateFlow<List<NotificationDto>>(emptyList())
    val notifications: StateFlow<List<NotificationDto>> = _notifications.asStateFlow()

    init {
        if (isLoggedIn) {
            loadDashboardData()
        }
    }

    fun clearMessages() {
        _errorMessage.value = null
        _successMessage.value = null
    }

    fun activateAccount(code: String, email: String, pass: String, onComplete: (Boolean) -> Unit) {
        viewModelScope.launch {
            _isLoading.value = true
            clearMessages()
            val result = repository.activateAccount(ActivationRequest(code, email, pass))
            _isLoading.value = false
            if (result.isSuccess) {
                val res = result.getOrNull()!!
                sessionManager.authToken = res.token
                sessionManager.userEmail = res.user.email
                sessionManager.userName = res.user.name
                _successMessage.value = "¡Cuenta activada con éxito!"
                loadDashboardData()
                onComplete(true)
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Error al activar cuenta"
                onComplete(false)
            }
        }
    }

    fun login(email: String, pass: String, onComplete: (Boolean) -> Unit) {
        viewModelScope.launch {
            _isLoading.value = true
            clearMessages()
            val result = repository.login(LoginRequest(email, pass))
            _isLoading.value = false
            if (result.isSuccess) {
                val res = result.getOrNull()!!
                sessionManager.authToken = res.token
                sessionManager.userEmail = res.user.email
                sessionManager.userName = res.user.name
                _successMessage.value = "Sesión iniciada correctamente"
                loadDashboardData()
                onComplete(true)
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Credenciales inválidas"
                onComplete(false)
            }
        }
    }

    fun logout() {
        sessionManager.clearSession()
        _projects.value = emptyList()
        _requests.value = emptyList()
        _meetings.value = emptyList()
        _notifications.value = emptyList()
    }

    fun recoverPassword(email: String) {
        viewModelScope.launch {
            _isLoading.value = true
            clearMessages()
            val result = repository.recoverPassword(email)
            _isLoading.value = false
            if (result.isSuccess) {
                _successMessage.value = "Enlace de recuperación enviado al correo"
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Error al enviar recuperación"
            }
        }
    }

    fun loadDashboardData() {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            // Load projects
            repository.getClientProjects(token)
                .onSuccess { list -> _projects.value = list }
                .onFailure { _errorMessage.value = "Proyectos: ${it.message ?: "Error de API"}" }
            // Load requests
            repository.getClientRequests(token)
                .onSuccess { list -> _requests.value = list }
                .onFailure { if (_errorMessage.value == null) _errorMessage.value = "Solicitudes: ${it.message ?: "Error de API"}" }
            // Load meetings
            repository.getClientMeetings(token)
                .onSuccess { list -> _meetings.value = list }
                .onFailure { if (_errorMessage.value == null) _errorMessage.value = "Reuniones: ${it.message ?: "Error de API"}" }
            // Load notifications
            repository.getNotifications(token).onSuccess { list ->
                _notifications.value = list
            }
        }
    }

    fun loadProjectDetail(projectId: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            repository.getProjectDetail(token, projectId)
                .onSuccess { proj -> _selectedProject.value = proj }
                .onFailure { _errorMessage.value = it.message ?: "Error al obtener el proyecto" }
            repository.getProjectDeliverables(token, projectId)
                .onSuccess { dels -> _deliverables.value = dels }
                .onFailure { _errorMessage.value = it.message ?: "Error al obtener entregables" }
        }
    }

    fun respondDeliverable(deliverableId: String, action: String, comment: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.respondDeliverable(token, deliverableId, action, comment)
            _isLoading.value = false
            if (result.isSuccess) {
                _successMessage.value = "Respuesta registrada con éxito"
                selectedProject.value?.id?.let { loadProjectDetail(it) }
                onComplete()
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Error al registrar respuesta"
            }
        }
    }

    fun createRequest(subject: String, description: String, projectId: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.createRequest(token, subject, description, projectId)
            _isLoading.value = false
            if (result.isSuccess) {
                _successMessage.value = "Solicitud creada correctamente"
                loadDashboardData()
                onComplete()
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Error al crear solicitud"
            }
        }
    }

    fun loadRequestDetail(requestId: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            repository.getRequestDetail(token, requestId)
                .onSuccess { req -> _selectedRequest.value = req }
                .onFailure { _errorMessage.value = it.message ?: "Error al obtener la solicitud" }
        }
    }

    fun addComment(requestId: String, content: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            val result = repository.addRequestComment(token, requestId, content)
            if (result.isSuccess) {
                loadRequestDetail(requestId)
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Error al comentar"
            }
        }
    }

    fun proposeMeeting(title: String, proposedDate: String, projectId: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.proposeMeeting(token, title, proposedDate, projectId)
            _isLoading.value = false
            if (result.isSuccess) {
                _successMessage.value = "Reunión propuesta correctamente"
                loadDashboardData()
                onComplete()
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Error al proponer reunión"
            }
        }
    }

    fun respondMeeting(meetingId: String, action: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            val result = repository.respondMeeting(token, meetingId, action)
            if (result.isSuccess) {
                _successMessage.value = "Respuesta de reunión guardada"
                loadDashboardData()
            } else {
                _errorMessage.value = result.exceptionOrNull()?.message ?: "Error al responder reunión"
            }
        }
    }

    fun markNotificationRead(notificationId: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            repository.markNotificationRead(token, notificationId).onSuccess {
                loadDashboardData()
            }
        }
    }
}
