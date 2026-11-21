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

sealed interface DeliverablesUiState {
    data object Loading : DeliverablesUiState
    data class Loaded(val items: List<DeliverableDto>) : DeliverablesUiState
    data class Error(val message: String) : DeliverablesUiState
}

sealed interface ProjectDetailUiState {
    data object Idle : ProjectDetailUiState
    data class Loading(val projectId: String) : ProjectDetailUiState
    data class Loaded(
        val projectId: String,
        val project: ProjectDto,
        val deliverables: DeliverablesUiState
    ) : ProjectDetailUiState
    data class Error(val projectId: String, val message: String) : ProjectDetailUiState
}

internal class ProjectDetailStateHolder {
    private val mutableState = MutableStateFlow<ProjectDetailUiState>(ProjectDetailUiState.Idle)
    val state: StateFlow<ProjectDetailUiState> = mutableState.asStateFlow()
    private var activeLoad = 0L

    fun startLoading(projectId: String): Long {
        activeLoad += 1
        mutableState.value = ProjectDetailUiState.Loading(projectId)
        return activeLoad
    }

    fun projectLoaded(load: Long, projectId: String, project: ProjectDto): Boolean {
        if (load != activeLoad || project.id != projectId) return false
        mutableState.value = ProjectDetailUiState.Loaded(projectId, project, DeliverablesUiState.Loading)
        return true
    }

    fun projectFailed(load: Long, projectId: String, message: String) {
        if (load == activeLoad) mutableState.value = ProjectDetailUiState.Error(projectId, message)
    }

    fun deliverablesLoaded(load: Long, projectId: String, items: List<DeliverableDto>) {
        val current = mutableState.value
        if (load == activeLoad && current is ProjectDetailUiState.Loaded && current.projectId == projectId) {
            mutableState.value = current.copy(deliverables = DeliverablesUiState.Loaded(items))
        }
    }

    fun deliverablesFailed(load: Long, projectId: String, message: String) {
        val current = mutableState.value
        if (load == activeLoad && current is ProjectDetailUiState.Loaded && current.projectId == projectId) {
            mutableState.value = current.copy(deliverables = DeliverablesUiState.Error(message))
        }
    }

    fun retryDeliverables(projectId: String): Long? {
        val current = mutableState.value
        if (current !is ProjectDetailUiState.Loaded || current.projectId != projectId) return null
        activeLoad += 1
        mutableState.value = current.copy(deliverables = DeliverablesUiState.Loading)
        return activeLoad
    }

    fun clear() {
        activeLoad += 1
        mutableState.value = ProjectDetailUiState.Idle
    }
}

internal class SessionGenerationGuard {
    private var generation = 0L
    fun capture(): Long = generation
    fun invalidate(): Long = ++generation
    fun isCurrent(value: Long): Boolean = value == generation
}

internal class ExclusiveSubmissionState {
    private val mutableSending = MutableStateFlow(false)
    val sending: StateFlow<Boolean> = mutableSending.asStateFlow()

    fun tryStart(): Boolean {
        if (mutableSending.value) return false
        mutableSending.value = true
        return true
    }

    fun finish() {
        mutableSending.value = false
    }
}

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

internal fun projectDetailFailureMessage(error: Throwable?): String =
    if (error is ApiHttpException) {
        error.message ?: "No fue posible cargar el proyecto."
    } else {
        "No fue posible cargar el proyecto. Intenta nuevamente."
    }

class SinertegiaViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application
    private val sessionManager = SessionManager(application)
    private val api = SinertegiaApi.create()
    private val repository = SinertegiaRepository(api, sessionManager)
    private val sessionGeneration = SessionGenerationGuard()
    private var authAttempt = 0L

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

    private val projectDetailStateHolder = ProjectDetailStateHolder()
    val projectDetailState: StateFlow<ProjectDetailUiState> = projectDetailStateHolder.state

    // Requests
    private val _requests = MutableStateFlow<List<ClientRequestDto>>(emptyList())
    val requests: StateFlow<List<ClientRequestDto>> = _requests.asStateFlow()

    private val requestDetailStateHolder = RequestDetailStateHolder()
    val requestDetailState: StateFlow<RequestDetailUiState> = requestDetailStateHolder.state

    private val commentSubmission = ExclusiveSubmissionState()
    val commentSubmitting: StateFlow<Boolean> = commentSubmission.sending

    // Meetings
    private val _meetings = MutableStateFlow<List<MeetingDto>>(emptyList())
    val meetings: StateFlow<List<MeetingDto>> = _meetings.asStateFlow()

    // Notifications
    private val _notifications = MutableStateFlow<List<NotificationDto>>(emptyList())
    val notifications: StateFlow<List<NotificationDto>> = _notifications.asStateFlow()
    private val _notificationsLoading = MutableStateFlow(false)
    val notificationsLoading: StateFlow<Boolean> = _notificationsLoading.asStateFlow()
    private val _notificationsError = MutableStateFlow<String?>(null)
    val notificationsError: StateFlow<String?> = _notificationsError.asStateFlow()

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
            sessionGeneration.invalidate()
            clearUserData()
            startNewMessageSession()
            _sessionActive.value = false
            postMessage(error.message ?: "La sesión expiró. Inicia sesión nuevamente.", UiMessageKind.ERROR)
            return
        }
        postMessage(error?.message ?: fallback, UiMessageKind.ERROR)
    }

    private fun clearUserData() {
        _isLoading.value = false
        _projects.value = emptyList()
        projectDetailStateHolder.clear()
        _requests.value = emptyList()
        requestDetailStateHolder.clear()
        commentSubmission.finish()
        _meetings.value = emptyList()
        _notifications.value = emptyList()
        _notificationsLoading.value = false
        _notificationsError.value = null
        _documentToOpen.value = null
        File(app.cacheDir, "authorized-deliverables").listFiles()?.forEach { file ->
            runCatching { file.delete() }
        }
    }

    private suspend fun establishSession(response: AuthResponse): Boolean {
        sessionGeneration.invalidate()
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
        val attempt = ++authAttempt
        viewModelScope.launch {
            _isLoading.value = true
            clearMessages()
            val result = repository.activateAccount(ActivationRequest(code, email, pass))
            if (attempt != authAttempt) return@launch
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
        val attempt = ++authAttempt
        viewModelScope.launch {
            _isLoading.value = true
            clearMessages()
            val result = repository.login(LoginRequest(email, pass))
            if (attempt != authAttempt) return@launch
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
        authAttempt += 1
        val refreshToken = sessionManager.refreshToken
        sessionManager.clearSession()
        sessionGeneration.invalidate()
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
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            _isLoading.value = true
            var failureReported = false
            // Load projects
            repository.getClientProjects(token)
                .onSuccess { list -> if (sessionGeneration.isCurrent(generation)) _projects.value = list }
                .onFailure {
                    if (!sessionGeneration.isCurrent(generation)) return@onFailure
                    handleFailure(it, "No fue posible cargar los proyectos")
                    failureReported = true
                }
            if (!sessionGeneration.isCurrent(generation) || !_sessionActive.value) return@launch
            // Load requests
            repository.getClientRequests(token)
                .onSuccess { list -> if (sessionGeneration.isCurrent(generation)) _requests.value = list }
                .onFailure {
                    if (!sessionGeneration.isCurrent(generation)) return@onFailure
                    if (!failureReported) {
                        handleFailure(it, "No fue posible cargar las solicitudes")
                        failureReported = true
                    }
                }
            if (!sessionGeneration.isCurrent(generation) || !_sessionActive.value) return@launch
            // Load meetings
            repository.getClientMeetings(token)
                .onSuccess { list -> if (sessionGeneration.isCurrent(generation)) _meetings.value = list }
                .onFailure {
                    if (!sessionGeneration.isCurrent(generation)) return@onFailure
                    if (!failureReported) handleFailure(it, "No fue posible cargar las reuniones")
                }
            // Load notifications
            loadNotifications(token, generation)
            if (sessionGeneration.isCurrent(generation)) _isLoading.value = false
        }
    }

    private suspend fun loadNotifications(token: String, generation: Long) {
        if (!sessionGeneration.isCurrent(generation)) return
        _notificationsLoading.value = true
        _notificationsError.value = null
        repository.getNotifications(token)
            .onSuccess { list ->
                if (sessionGeneration.isCurrent(generation)) {
                    _notifications.value = list
                    _notificationsLoading.value = false
                }
            }
            .onFailure { error ->
                if (sessionGeneration.isCurrent(generation)) {
                    _notificationsLoading.value = false
                    _notificationsError.value = if (error is ApiHttpException) {
                        error.message ?: "No fue posible cargar las notificaciones."
                    } else {
                        "No fue posible cargar las notificaciones. Intenta nuevamente."
                    }
                }
            }
    }

    fun refreshNotifications() {
        val token = sessionManager.authToken ?: return
        val generation = sessionGeneration.capture()
        viewModelScope.launch { loadNotifications(token, generation) }
    }

    fun loadProjectDetail(projectId: String) {
        val load = projectDetailStateHolder.startLoading(projectId)
        val token = sessionManager.authToken
        if (token == null) {
            projectDetailStateHolder.projectFailed(load, projectId, "Tu sesión no está disponible. Inicia sesión nuevamente.")
            return
        }
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            val projectResult = repository.getProjectDetail(token, projectId)
            if (!sessionGeneration.isCurrent(generation)) return@launch
            val project = projectResult.getOrElse { error ->
                val message = projectDetailFailureMessage(error)
                projectDetailStateHolder.projectFailed(load, projectId, message)
                handleFailure(error, message)
                return@launch
            }
            if (!projectDetailStateHolder.projectLoaded(load, projectId, project)) return@launch

            repository.getProjectDeliverables(token, projectId)
                .onSuccess { items ->
                    if (sessionGeneration.isCurrent(generation)) {
                        projectDetailStateHolder.deliverablesLoaded(load, projectId, items)
                    }
                }
                .onFailure { error ->
                    if (sessionGeneration.isCurrent(generation)) {
                        val message = if (error is ApiHttpException) {
                            error.message ?: "No fue posible cargar los entregables."
                        } else {
                            "No fue posible cargar los entregables. Intenta nuevamente."
                        }
                        projectDetailStateHolder.deliverablesFailed(load, projectId, message)
                        handleFailure(error, message)
                    }
                }
        }
    }

    fun clearProjectDetail() {
        projectDetailStateHolder.clear()
    }

    fun retryProjectDeliverables(projectId: String) {
        val load = projectDetailStateHolder.retryDeliverables(projectId) ?: return
        val token = sessionManager.authToken ?: run {
            projectDetailStateHolder.deliverablesFailed(load, projectId, "Tu sesión no está disponible. Inicia sesión nuevamente.")
            return
        }
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            repository.getProjectDeliverables(token, projectId)
                .onSuccess { items ->
                    if (sessionGeneration.isCurrent(generation)) {
                        projectDetailStateHolder.deliverablesLoaded(load, projectId, items)
                    }
                }
                .onFailure { error ->
                    if (!sessionGeneration.isCurrent(generation)) return@onFailure
                    val message = if (error is ApiHttpException) {
                        error.message ?: "No fue posible cargar los entregables."
                    } else {
                        "No fue posible cargar los entregables. Intenta nuevamente."
                    }
                    projectDetailStateHolder.deliverablesFailed(load, projectId, message)
                    handleFailure(error, message)
                }
        }
    }

    fun respondDeliverable(deliverableId: String, versionId: String, action: String, comment: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.respondDeliverable(token, deliverableId, versionId, action, comment)
            if (!sessionGeneration.isCurrent(generation)) return@launch
            _isLoading.value = false
            if (result.isSuccess) {
                postMessage("Respuesta registrada con éxito", UiMessageKind.SUCCESS)
                (projectDetailState.value as? ProjectDetailUiState.Loaded)?.projectId?.let { loadProjectDetail(it) }
                onComplete()
            } else {
                handleFailure(result.exceptionOrNull(), "Error al registrar respuesta")
            }
        }
    }

    fun downloadDeliverableVersion(deliverableId: String, versionId: String) {
        val token = sessionManager.authToken ?: return
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.downloadDeliverableVersion(token, deliverableId, versionId)
            if (!sessionGeneration.isCurrent(generation)) return@launch
            _isLoading.value = false
            result.onSuccess { document ->
                if (!sessionGeneration.isCurrent(generation)) return@onSuccess
                val directory = File(app.cacheDir, "authorized-deliverables").apply { mkdirs() }
                val safeName = document.fileName.replace(Regex("[^A-Za-z0-9._-]"), "_").take(120).ifBlank { "entregable" }
                val file = File(directory, "${UUID.randomUUID()}-$safeName")
                file.writeBytes(document.bytes)
                if (!sessionGeneration.isCurrent(generation)) {
                    file.delete()
                    return@onSuccess
                }
                _documentToOpen.value = OpenDocument(file, document.mimeType)
                postMessage("Archivo descargado de forma segura", UiMessageKind.SUCCESS)
            }.onFailure {
                if (sessionGeneration.isCurrent(generation)) handleFailure(it, "No fue posible descargar el archivo")
            }
        }
    }

    fun createRequest(subject: String, description: String, projectId: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.createRequest(token, subject, description, projectId)
            if (!sessionGeneration.isCurrent(generation)) return@launch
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
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            repository.getRequestDetail(token, requestId)
                .onSuccess {
                    if (sessionGeneration.isCurrent(generation)) requestDetailStateHolder.loaded(load, it)
                }
                .onFailure {
                    if (!sessionGeneration.isCurrent(generation)) return@onFailure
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
        commentSubmission.finish()
    }

    fun addComment(requestId: String, content: String, onComplete: (Boolean) -> Unit = {}) {
        if (!commentSubmission.tryStart()) return
        val token = sessionManager.authToken ?: run {
            commentSubmission.finish()
            onComplete(false)
            return
        }
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            val result = repository.addRequestComment(token, requestId, content)
            if (!sessionGeneration.isCurrent(generation)) return@launch
            commentSubmission.finish()
            if (result.isSuccess) {
                onComplete(true)
                loadRequestDetail(requestId)
            } else {
                handleFailure(result.exceptionOrNull(), "Error al comentar")
                onComplete(false)
            }
        }
    }

    fun proposeMeeting(title: String, description: String?, start: String, end: String, projectId: String?, onComplete: () -> Unit) {
        val token = sessionManager.authToken ?: return
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            _isLoading.value = true
            val result = repository.proposeMeeting(token, title, description, start, end, projectId)
            if (!sessionGeneration.isCurrent(generation)) return@launch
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
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            val result = repository.respondMeeting(token, meetingId, action)
            if (!sessionGeneration.isCurrent(generation)) return@launch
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
        val generation = sessionGeneration.capture()
        viewModelScope.launch {
            repository.markNotificationRead(token, notificationId)
                .onSuccess {
                    if (sessionGeneration.isCurrent(generation)) refreshNotifications()
                }
                .onFailure { error ->
                    if (sessionGeneration.isCurrent(generation)) {
                        handleFailure(error, "No fue posible actualizar la notificación")
                    }
                }
        }
    }
}
