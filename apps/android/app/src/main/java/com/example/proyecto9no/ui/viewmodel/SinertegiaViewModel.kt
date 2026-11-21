package com.example.proyecto9no.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.proyecto9no.data.api.SinertegiaApi
import com.example.proyecto9no.data.model.*
import com.example.proyecto9no.data.repository.SessionManager
import com.example.proyecto9no.data.repository.SinertegiaRepository
import com.example.proyecto9no.data.repository.ApiHttpException
import com.example.proyecto9no.data.repository.StoredClientSession
import com.example.proyecto9no.ui.feedback.UiMessage
import com.example.proyecto9no.ui.feedback.UiMessageKind
import com.example.proyecto9no.ui.feedback.UiMessageQueue
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.io.File
import java.util.UUID

data class OpenDocument(val file: File, val mimeType: String)

sealed interface RequestDetailUiState {
    data object Idle : RequestDetailUiState
    data object Loading : RequestDetailUiState
    data class Loaded(val request: ClientRequestDto) : RequestDetailUiState
    data class Error(val message: String) : RequestDetailUiState
}

internal class RequestDetailStateHolder {
    private val mutableState = MutableStateFlow<RequestDetailUiState>(RequestDetailUiState.Idle)
    val state: StateFlow<RequestDetailUiState> = mutableState.asStateFlow()
    private var activeLoad = 0L

    fun startLoading(): Long {
        activeLoad += 1
        mutableState.value = RequestDetailUiState.Loading
        return activeLoad
    }

    fun loaded(load: Long, request: ClientRequestDto) {
        if (load == activeLoad) mutableState.value = RequestDetailUiState.Loaded(request)
    }

    fun failed(load: Long, message: String) {
        if (load == activeLoad) mutableState.value = RequestDetailUiState.Error(message)
    }

    fun clear() {
        activeLoad += 1
        mutableState.value = RequestDetailUiState.Idle
    }
}

internal fun requestDetailFailureMessage(error: Throwable?): String =
    if (error is ApiHttpException) {
        error.message ?: "No fue posible cargar la solicitud."
    } else {
        "No fue posible cargar la solicitud. Intenta nuevamente."
    }

class SinertegiaViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application
    private val sessionManager = SessionManager(application)
    private val api = SinertegiaApi.create()
    private val repository = SinertegiaRepository(api, sessionManager)

    val isLoggedIn: Boolean get() = sessionManager.hasRecoverableSession()

    private val _sessionActive = MutableStateFlow(isLoggedIn)
    val sessionActive: StateFlow<Boolean> = _sessionActive.asStateFlow()

    private val _isLoading = MutableStateFlow(false)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val messageQueue = UiMessageQueue()
    val uiMessages: Flow<UiMessage> = messageQueue.events

    private val _messageSessionGeneration = MutableStateFlow(0L)
    val messageSessionGeneration: StateFlow<Long> = _messageSessionGeneration.asStateFlow()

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

    private val requestDetailStateHolder = RequestDetailStateHolder()
    val requestDetailState: StateFlow<RequestDetailUiState> = requestDetailStateHolder.state

    // Meetings
    private val _meetings = MutableStateFlow<List<MeetingDto>>(emptyList())
    val meetings: StateFlow<List<MeetingDto>> = _meetings.asStateFlow()

    // Notifications
    private val _notifications = MutableStateFlow<List<NotificationDto>>(emptyList())
    val notifications: StateFlow<List<NotificationDto>> = _notifications.asStateFlow()

    private val _documentToOpen = MutableStateFlow<OpenDocument?>(null)
    val documentToOpen: StateFlow<OpenDocument?> = _documentToOpen.asStateFlow()

    init {
        if (isLoggedIn) {
            loadDashboardData()
        }
    }

    fun clearMessages() {
        _messageSessionGeneration.value += 1
    }

    fun documentOpened() { _documentToOpen.value = null }

    fun showWarning(message: String) {
        postMessage(message, UiMessageKind.WARNING)
    }

    private fun postMessage(message: String, kind: UiMessageKind) {
        messageQueue.post(message, kind, _messageSessionGeneration.value)
    }

    private fun startNewMessageSession() {
        _messageSessionGeneration.value += 1
    }

    private fun handleFailure(error: Throwable?, fallback: String) {
        if (error is ApiHttpException && error.statusCode == 401) {
            sessionManager.clearSession()
            clearUserData()
            startNewMessageSession()
            _sessionActive.value = false
            postMessage(error.message ?: "La sesión expiró. Inicia sesión nuevamente.", UiMessageKind.ERROR)
            return
        }
        postMessage(error?.message ?: fallback, UiMessageKind.ERROR)
    }

    private fun clearUserData() {
        _projects.value = emptyList()
        _selectedProject.value = null
        _deliverables.value = emptyList()
        _requests.value = emptyList()
        requestDetailStateHolder.clear()
        _meetings.value = emptyList()
        _notifications.value = emptyList()
        _documentToOpen.value = null
    }

    private suspend fun establishSession(response: AuthResponse): Boolean {
        clearUserData()
        val stored = sessionManager.saveSession(
            StoredClientSession(
                credentials = response.session,
                userEmail = response.user.email,
                userName = response.user.name
            )
        )
        if (!stored) {
            repository.logout(response.refreshToken)
            sessionManager.clearSession()
            postMessage(
                "No fue posible proteger la sesión en este dispositivo.",
                UiMessageKind.ERROR
            )
            return false
        }
        startNewMessageSession()
        _sessionActive.value = true
        return true
    }

    fun activateAccount(code: String, email: String, pass: String, onComplete: (Boolean) -> Unit) {
        viewModelScope.launch {
            _isLoading.value = true
            clearMessages()
            val result = repository.activateAccount(ActivationRequest(code, email, pass))
            _isLoading.value = false
            if (result.isSuccess) {
                val res = result.getOrNull()!!
                if (!establishSession(res)) {
                    onComplete(false)
                    return@launch
                }
                postMessage("¡Cuenta activada con éxito!", UiMessageKind.SUCCESS)
                loadDashboardData()
                onComplete(true)
            } else {
                handleFailure(result.exceptionOrNull(), "Error al activar cuenta")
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
                if (!establishSession(res)) {
                    onComplete(false)
                    return@launch
                }
                postMessage("Sesión iniciada correctamente", UiMessageKind.SUCCESS)
                loadDashboardData()
                onComplete(true)
            } else {
                handleFailure(result.exceptionOrNull(), "Credenciales inválidas")
                onComplete(false)
            }
        }
    }

    fun logout() {
        val refreshToken = sessionManager.refreshToken
        sessionManager.clearSession()
        clearUserData()
        startNewMessageSession()
        _sessionActive.value = false
        viewModelScope.launch { repository.logout(refreshToken) }
    }

    fun recoverPassword(email: String) {
        viewModelScope.launch {
            _isLoading.value = true
            clearMessages()
            val result = repository.recoverPassword(email)
            _isLoading.value = false
            if (result.isSuccess) {
                postMessage(
                    "Si la cuenta existe, recibirás instrucciones por el medio configurado.",
                    UiMessageKind.INFO
                )
            } else {
                handleFailure(result.exceptionOrNull(), "No fue posible solicitar la recuperación")
            }
        }
    }

    fun loadDashboardData() {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            var failureReported = false
            // Load projects
            repository.getClientProjects(token)
                .onSuccess { list -> _projects.value = list }
                .onFailure {
                    handleFailure(it, "No fue posible cargar los proyectos")
                    failureReported = true
                }
            if (!_sessionActive.value) { _isLoading.value = false; return@launch }
            // Load requests
            repository.getClientRequests(token)
                .onSuccess { list -> _requests.value = list }
                .onFailure {
                    if (!failureReported) {
                        handleFailure(it, "No fue posible cargar las solicitudes")
                        failureReported = true
                    }
                }
            if (!_sessionActive.value) { _isLoading.value = false; return@launch }
            // Load meetings
            repository.getClientMeetings(token)
                .onSuccess { list -> _meetings.value = list }
                .onFailure {
                    if (!failureReported) handleFailure(it, "No fue posible cargar las reuniones")
                }
            // Load notifications
            repository.getNotifications(token).onSuccess { list ->
                _notifications.value = list
            }
            _isLoading.value = false
        }
    }

    fun loadProjectDetail(projectId: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            repository.getProjectDetail(token, projectId)
                .onSuccess { proj -> _selectedProject.value = proj }
                .onFailure { handleFailure(it, "Error al obtener el proyecto") }
            repository.getProjectDeliverables(token, projectId)
                .onSuccess { dels -> _deliverables.value = dels }
                .onFailure { handleFailure(it, "Error al obtener entregables") }
        }
    }

    fun respondDeliverable(deliverableId: String, versionId: String, action: String, comment: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.respondDeliverable(token, deliverableId, versionId, action, comment)
            _isLoading.value = false
            if (result.isSuccess) {
                postMessage("Respuesta registrada con éxito", UiMessageKind.SUCCESS)
                selectedProject.value?.id?.let { loadProjectDetail(it) }
                onComplete()
            } else {
                handleFailure(result.exceptionOrNull(), "Error al registrar respuesta")
            }
        }
    }

    fun downloadDeliverableVersion(deliverableId: String, versionId: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.downloadDeliverableVersion(token, deliverableId, versionId)
            _isLoading.value = false
            result.onSuccess { document ->
                val directory = File(app.cacheDir, "authorized-deliverables").apply { mkdirs() }
                val safeName = document.fileName.replace(Regex("[^A-Za-z0-9._-]"), "_").take(120).ifBlank { "entregable" }
                val file = File(directory, "${UUID.randomUUID()}-$safeName")
                file.writeBytes(document.bytes)
                _documentToOpen.value = OpenDocument(file, document.mimeType)
                postMessage("Archivo descargado de forma segura", UiMessageKind.SUCCESS)
            }.onFailure { handleFailure(it, "No fue posible descargar el archivo") }
        }
    }

    fun createRequest(subject: String, description: String, projectId: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.createRequest(token, subject, description, projectId)
            _isLoading.value = false
            if (result.isSuccess) {
                postMessage("Solicitud creada correctamente", UiMessageKind.SUCCESS)
                loadDashboardData()
                onComplete()
            } else {
                handleFailure(result.exceptionOrNull(), "Error al crear solicitud")
            }
        }
    }

    fun loadRequestDetail(requestId: String) {
        val load = requestDetailStateHolder.startLoading()
        val token = sessionManager.authToken
        if (token == null) {
            requestDetailStateHolder.failed(load, "Tu sesión no está disponible. Inicia sesión nuevamente.")
            return
        }
        viewModelScope.launch {
            repository.getRequestDetail(token, requestId)
                .onSuccess { requestDetailStateHolder.loaded(load, it) }
                .onFailure {
                    val message = requestDetailFailureMessage(it)
                    requestDetailStateHolder.failed(load, message)
                    if (it is ApiHttpException) {
                        handleFailure(it, message)
                    } else {
                        postMessage(message, UiMessageKind.ERROR)
                    }
                }
        }
    }

    fun clearRequestDetail() {
        requestDetailStateHolder.clear()
    }

    fun addComment(requestId: String, content: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            val result = repository.addRequestComment(token, requestId, content)
            if (result.isSuccess) {
                loadRequestDetail(requestId)
            } else {
                handleFailure(result.exceptionOrNull(), "Error al comentar")
            }
        }
    }

    fun proposeMeeting(title: String, description: String?, start: String, end: String, projectId: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.proposeMeeting(token, title, description, start, end, projectId)
            _isLoading.value = false
            if (result.isSuccess) {
                postMessage("Reunión propuesta correctamente", UiMessageKind.SUCCESS)
                loadDashboardData()
                onComplete()
            } else {
                handleFailure(result.exceptionOrNull(), "Error al proponer reunión")
            }
        }
    }

    fun respondMeeting(meetingId: String, action: String) {
        val token = sessionManager.authToken ?: return
        viewModelScope.launch {
            val result = repository.respondMeeting(token, meetingId, action)
            if (result.isSuccess) {
                postMessage("Respuesta de reunión guardada", UiMessageKind.SUCCESS)
                loadDashboardData()
            } else {
                handleFailure(result.exceptionOrNull(), "Error al responder reunión")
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
