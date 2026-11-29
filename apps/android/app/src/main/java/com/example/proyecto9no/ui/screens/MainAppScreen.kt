package com.example.proyecto9no.ui.screens

import android.content.ActivityNotFoundException
import android.content.Intent
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.proyecto9no.R
import com.example.proyecto9no.data.model.*
import com.example.proyecto9no.ui.theme.*
import com.example.proyecto9no.ui.viewmodel.DeliverablesUiState
import com.example.proyecto9no.ui.viewmodel.ProjectDetailUiState
import com.example.proyecto9no.ui.viewmodel.RequestDetailUiState
import com.example.proyecto9no.ui.viewmodel.SinertegiaViewModel
import androidx.compose.ui.res.painterResource
import androidx.core.content.FileProvider

sealed class Screen(val route: String, val title: String, val icon: ImageVector) {
    object Home : Screen("home", "Inicio", Icons.Default.Home)
    object Projects : Screen("projects", "Proyectos", Icons.Default.FolderSpecial)
    object Meetings : Screen("meetings", "Reuniones", Icons.Default.Event)
    object Requests : Screen("requests", "Solicitudes", Icons.Default.SupportAgent)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainAppScreen(
    viewModel: SinertegiaViewModel,
    onLogout: () -> Unit
) {
    var currentTab by remember { mutableStateOf<Screen>(Screen.Home) }
    var selectedProjectId by remember { mutableStateOf<String?>(null) }
    var selectedRequestId by remember { mutableStateOf<String?>(null) }
    var showCreateRequest by remember { mutableStateOf(false) }
    var showProposeMeeting by remember { mutableStateOf(false) }
    var showNotifications by remember { mutableStateOf(false) }
    var showAccount by remember { mutableStateOf(false) }

    val projects by viewModel.projects.collectAsState()
    val requests by viewModel.requests.collectAsState()
    val meetings by viewModel.meetings.collectAsState()
    val notifications by viewModel.notifications.collectAsState()
    val notificationsLoading by viewModel.notificationsLoading.collectAsState()
    val notificationsError by viewModel.notificationsError.collectAsState()
    val projectDetailState by viewModel.projectDetailState.collectAsState()
    val requestDetailState by viewModel.requestDetailState.collectAsState()
    val commentSubmitting by viewModel.commentSubmitting.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val documentToOpen by viewModel.documentToOpen.collectAsState()
    val context = LocalContext.current

    LaunchedEffect(documentToOpen) {
        val document = documentToOpen ?: return@LaunchedEffect
        try {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", document.file)
            context.startActivity(Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, document.mimeType)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            })
        } catch (_: ActivityNotFoundException) {
            viewModel.showWarning("Archivo descargado; no hay una aplicación compatible para abrirlo.")
        } finally {
            viewModel.documentOpened()
        }
    }

    val unreadNotifications = notifications.count { !it.isRead }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        if (selectedProjectId == null && selectedRequestId == null && !showCreateRequest && !showProposeMeeting && !showNotifications && !showAccount) {
                            Icon(
                                painter = painterResource(id = R.drawable.ic_launcher_foreground),
                                contentDescription = null,
                                modifier = Modifier.size(28.dp),
                                tint = Color.Unspecified
                            )
                        }
                        Text(
                            text = when {
                                showNotifications -> "Notificaciones"
                                showAccount -> "Mi Cuenta"
                                selectedProjectId != null -> "Detalle de Proyecto"
                                selectedRequestId != null -> "Detalle de Solicitud"
                                showCreateRequest -> "Nueva Solicitud"
                                showProposeMeeting -> "Proponer Reunión"
                                else -> currentTab.title
                            },
                              fontWeight = FontWeight.Bold
                        )
                    }
                },
                navigationIcon = {
                    if (selectedProjectId != null || selectedRequestId != null || showCreateRequest || showProposeMeeting || showNotifications || showAccount) {
                        IconButton(onClick = {
                            if (selectedProjectId != null) viewModel.clearProjectDetail()
                            if (selectedRequestId != null) viewModel.clearRequestDetail()
                            selectedProjectId = null
                            selectedRequestId = null
                            showCreateRequest = false
                            showProposeMeeting = false
                            showNotifications = false
                            showAccount = false
                            viewModel.clearMessages()
                        }) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver")
                        }
                    }
                },
                actions = {
                    if (!showNotifications && !showAccount && selectedProjectId == null && selectedRequestId == null) {
                        IconButton(onClick = { showNotifications = true }) {
                            BadgedBox(badge = {
                                if (unreadNotifications > 0) {
                                    Badge { Text("$unreadNotifications") }
                                }
                            }) {
                                Icon(Icons.Default.Notifications, contentDescription = "Notificaciones")
                            }
                        }
                        IconButton(onClick = { showAccount = true }) {
                            Icon(Icons.Default.AccountCircle, contentDescription = "Mi Cuenta")
                        }
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Surface,
                    titleContentColor = Ink,
                    actionIconContentColor = Navy900,
                    navigationIconContentColor = Navy900
                )
            )
        },
        bottomBar = {
            if (selectedProjectId == null && selectedRequestId == null && !showCreateRequest && !showProposeMeeting && !showNotifications && !showAccount) {
                NavigationBar(
                    containerColor = Navy900,
                    tonalElevation = 8.dp
                ) {
                    val items = listOf(Screen.Home, Screen.Projects, Screen.Meetings, Screen.Requests)
                    items.forEach { screen ->
                        NavigationBarItem(
                            icon = { Icon(screen.icon, contentDescription = screen.title) },
                            label = { Text(screen.title, fontSize = 10.sp, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis, softWrap = false) },
                            selected = currentTab == screen,
                            onClick = { currentTab = screen },
                            colors = NavigationBarItemDefaults.colors(
                                indicatorColor = Color.Transparent,
                                selectedIconColor = Gold500,
                                selectedTextColor = Gold500,
                                unselectedIconColor = Muted,
                                unselectedTextColor = Muted
                            )
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(modifier = Modifier.padding(innerPadding).fillMaxSize()) {
            Column(modifier = Modifier.fillMaxSize()) {
                Box(modifier = Modifier.fillMaxSize()) {
                    AnimatedContent(
                        targetState = Triple(showNotifications, showAccount, selectedProjectId ?: selectedRequestId ?: if(showCreateRequest) "create_req" else if(showProposeMeeting) "prop_meet" else currentTab.route),
                        transitionSpec = {
                            (fadeIn(animationSpec = tween(300)) + slideInHorizontally(animationSpec = tween(300)) { it / 6 }) togetherWith
                                    (fadeOut(animationSpec = tween(300)) + slideOutHorizontally(animationSpec = tween(300)) { -it / 6 })
                        },
                        label = "MainScreenAnimation",
                        modifier = Modifier.fillMaxSize()
                    ) { state ->
                        @Suppress("UNUSED_EXPRESSION")
                        state
                        when {
                            showNotifications -> NotificationsScreen(
                                notifications = notifications,
                                isLoading = notificationsLoading,
                                error = notificationsError,
                                onRetry = viewModel::refreshNotifications,
                                onMarkRead = viewModel::markNotificationRead
                            )
                            showAccount -> AccountScreen(viewModel, onLogout)
                            selectedProjectId != null -> {
                                when (val detailState = projectDetailState) {
                                    ProjectDetailUiState.Idle,
                                    is ProjectDetailUiState.Loading -> LoadingIndicator()
                                    is ProjectDetailUiState.Loaded -> ProjectDetailScreen(
                                        project = detailState.project,
                                        deliverablesState = detailState.deliverables,
                                        actionInProgress = isLoading,
                                        onRetryDeliverables = { viewModel.retryProjectDeliverables(detailState.projectId) },
                                        onRespondDeliverable = { deliverableId, versionId, action, comment, onSuccess ->
                                            viewModel.respondDeliverable(deliverableId, versionId, action, comment, onSuccess)
                                        },
                                        onDownloadVersion = viewModel::downloadDeliverableVersion
                                    )
                                    is ProjectDetailUiState.Error -> ProjectDetailErrorScreen(
                                        message = detailState.message,
                                        onRetry = { viewModel.loadProjectDetail(detailState.projectId) },
                                        onBack = {
                                            viewModel.clearProjectDetail()
                                            selectedProjectId = null
                                        }
                                    )
                                }
                            }
                            selectedRequestId != null -> {
                                when (val detailState = requestDetailState) {
                                    RequestDetailUiState.Idle,
                                    RequestDetailUiState.Loading -> LoadingIndicator()
                                    is RequestDetailUiState.Loaded -> {
                                        RequestDetailScreen(detailState.request, commentSubmitting) { reqId, comment, onComplete ->
                                            viewModel.addComment(reqId, comment, onComplete)
                                        }
                                    }
                                    is RequestDetailUiState.Error -> RequestDetailErrorScreen(
                                        message = detailState.message,
                                        onRetry = { selectedRequestId?.let(viewModel::loadRequestDetail) },
                                        onBack = {
                                            viewModel.clearRequestDetail()
                                            selectedRequestId = null
                                        }
                                    )
                                }
                            }
                            showCreateRequest -> CreateRequestScreen(projects, viewModel, isLoading) {
                                showCreateRequest = false
                            }
                            showProposeMeeting -> ProposeMeetingScreen(projects, viewModel, isLoading) {
                                showProposeMeeting = false
                            }
                            else -> {
                                when (currentTab) {
                                    Screen.Home -> HomeScreen(projects, meetings, requests,
                                        onProjectClick = { projId ->
                                            selectedProjectId = projId
                                            viewModel.loadProjectDetail(projId)
                                        },
                                        onNavigateTab = { tab -> currentTab = tab }
                                    )
                                    Screen.Projects -> ProjectsScreen(projects) { projId ->
                                        selectedProjectId = projId
                                        viewModel.loadProjectDetail(projId)
                                    }
                                    Screen.Meetings -> MeetingsScreen(meetings,
                                        onPropose = { showProposeMeeting = true },
                                        onRespondAlternative = { meetingId ->
                                            viewModel.respondMeeting(meetingId, "ACCEPT_ALTERNATIVE")
                                        }
                                    )
                                    Screen.Requests -> RequestsScreen(requests,
                                        onCreateRequest = { showCreateRequest = true },
                                        onRequestClick = { reqId ->
                                            selectedRequestId = reqId
                                            viewModel.loadRequestDetail(reqId)
                                        }
                                    )
                                }
                            }
                        }
                    }

                    if (isLoading) {
                        Box(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color.Black.copy(alpha = 0.2f)),
                            contentAlignment = Alignment.Center
                        ) {
                            CircularProgressIndicator()
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun LoadingIndicator() {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        CircularProgressIndicator()
    }
}

@Composable
fun RequestDetailErrorScreen(
    message: String,
    onRetry: () -> Unit,
    onBack: () -> Unit
) {
    Box(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Icon(
                    Icons.Default.ErrorOutline,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.error,
                    modifier = Modifier.size(42.dp)
                )
                Text(
                    "No se pudo abrir la solicitud",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center
                )
                Text(
                    message,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )
                Button(onClick = onRetry, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Default.Refresh, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Reintentar")
                }
                TextButton(onClick = onBack, modifier = Modifier.fillMaxWidth()) {
                    Text("Volver a solicitudes")
                }
            }
        }
    }
}

@Composable
fun ProjectDetailErrorScreen(
    message: String,
    onRetry: () -> Unit,
    onBack: () -> Unit
) {
    Box(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Icon(
                    Icons.Default.ErrorOutline,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.error,
                    modifier = Modifier.size(42.dp)
                )
                Text(
                    "No se pudo abrir el proyecto",
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center
                )
                Text(
                    message,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )
                Button(onClick = onRetry, modifier = Modifier.fillMaxWidth()) {
                    Icon(Icons.Default.Refresh, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Reintentar")
                }
                TextButton(onClick = onBack, modifier = Modifier.fillMaxWidth()) {
                    Text("Volver a proyectos")
                }
            }
        }
    }
}

@Composable
fun HomeScreen(
    projects: List<ProjectDto>,
    meetings: List<MeetingDto>,
    requests: List<ClientRequestDto>,
    onProjectClick: (String) -> Unit,
    onNavigateTab: (Screen) -> Unit
) {
    var isLoaded by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        isLoaded = true
    }

    val knownProgress = projects.mapNotNull { it.progress }
    val avgProgress = knownProgress.takeIf { it.isNotEmpty() }?.average()?.div(100.0)?.toFloat() ?: 0f
    val progressAvailable = knownProgress.isNotEmpty()

    val animatedProgress by animateFloatAsState(
        targetValue = if (isLoaded) avgProgress else 0f,
        animationSpec = tween(durationMillis = 1200, easing = FastOutSlowInEasing),
        label = "ProgressAnimation"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Canvas)
    ) {
        // 1. Top Institutional Header Background (Navy900) - ~30% height
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(260.dp)
                .background(Navy900)
                .padding(horizontal = 24.dp, vertical = 24.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    "PORTAL CORPORATIVO",
                    style = MaterialTheme.typography.labelSmall,
                    color = Gold500,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 1.5.sp
                )
                Text(
                    "Resumen Ejecutivo",
                    style = MaterialTheme.typography.headlineLarge,
                    color = SinertegiaWhite,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    "Sinertegia Launch · Clientes",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SinertegiaWhite.copy(alpha = 0.7f)
                )
            }
        }

        // 2. Main Overlapping Content Container (Surface white, rounded top corners 32.dp)
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(top = 150.dp)
                .clip(RoundedCornerShape(topStart = 32.dp, topEnd = 32.dp))
                .background(Surface)
        ) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 20.dp),
                contentPadding = PaddingValues(top = 28.dp, bottom = 100.dp),
                verticalArrangement = Arrangement.spacedBy(20.dp)
            ) {
                // Animated Circular Progress Card (Protruding / Overlapping)
                item {
                    val cardAlpha by animateFloatAsState(
                        targetValue = if (isLoaded) 1f else 0f,
                        animationSpec = tween(600, delayMillis = 100),
                        label = "CardFade"
                    )
                    val cardOffsetY by animateFloatAsState(
                        targetValue = if (isLoaded) 0f else 40f,
                        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessLow),
                        label = "CardSlide"
                    )

                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .graphicsLayer(alpha = cardAlpha, translationY = cardOffsetY),
                        colors = CardDefaults.cardColors(containerColor = Surface),
                        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
                        shape = RoundedCornerShape(20.dp),
                        border = BorderStroke(1.dp, Border)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(20.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text("Avance Global", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = Ink)
                                Spacer(modifier = Modifier.height(4.dp))
                                Text("Desempeño de proyectos activos", style = MaterialTheme.typography.bodySmall, color = Muted)
                                Spacer(modifier = Modifier.height(14.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
                                    Column {
                                        Text("${projects.size}", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold, color = Navy900)
                                        Text("Proyectos", style = MaterialTheme.typography.labelSmall, color = Muted)
                                    }
                                    Column {
                                        Text(if (progressAvailable) "${(animatedProgress * 100).toInt()}%" else "N/D", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold, color = Gold500)
                                        Text(if (progressAvailable) "Avance disponible" else "Avance no disponible", style = MaterialTheme.typography.labelSmall, color = Muted)
                                    }
                                }
                            }

                            Box(
                                modifier = Modifier.size(96.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                val strokeWidth = with(LocalDensity.current) { 10.dp.toPx() }
                                Canvas(modifier = Modifier.size(96.dp)) {
                                    // Track
                                    drawArc(
                                        color = Border,
                                        startAngle = 0f,
                                        sweepAngle = 360f,
                                        useCenter = false,
                                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = strokeWidth, cap = androidx.compose.ui.graphics.StrokeCap.Round)
                                    )
                                    // Progress Arc in Gold500
                                    drawArc(
                                        color = Gold500,
                                        startAngle = -90f,
                                        sweepAngle = animatedProgress * 360f,
                                        useCenter = false,
                                        style = androidx.compose.ui.graphics.drawscope.Stroke(width = strokeWidth, cap = androidx.compose.ui.graphics.StrokeCap.Round)
                                    )
                                }
                                Text(
                                    text = if (progressAvailable) "${(animatedProgress * 100).toInt()}%" else "N/D",
                                    style = MaterialTheme.typography.titleMedium,
                                    fontWeight = FontWeight.Bold,
                                    color = Ink
                                )
                            }
                        }
                    }
                }

                // Staggered Metrics Row
                item {
                    val metricsAlpha by animateFloatAsState(
                        targetValue = if (isLoaded) 1f else 0f,
                        animationSpec = tween(600, delayMillis = 250),
                        label = "MetricsFade"
                    )
                    Column(
                        modifier = Modifier.graphicsLayer(alpha = metricsAlpha),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("Accesos Directos", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = Ink)
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            MetricCard("Proyectos", "${projects.size}", Icons.Default.FolderSpecial, Modifier.weight(1f)) {
                                onNavigateTab(Screen.Projects)
                            }
                            MetricCard("Reuniones", "${meetings.size}", Icons.Default.Event, Modifier.weight(1f)) {
                                onNavigateTab(Screen.Meetings)
                            }
                            MetricCard("Solicitudes", "${requests.size}", Icons.Default.SupportAgent, Modifier.weight(1f)) {
                                onNavigateTab(Screen.Requests)
                            }
                        }
                    }
                }

                // Recent Projects Section Header
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Proyectos Recientes", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = Ink)
                        TextButton(onClick = { onNavigateTab(Screen.Projects) }) {
                            Text("Ver todos", color = Gold500, fontWeight = FontWeight.Bold)
                        }
                    }
                }

                if (projects.isEmpty()) {
                    item {
                        EmptyStateCard("No hay proyectos vinculados a su empresa actualmente.")
                    }
                } else {
                    itemsIndexed(projects.take(3)) { index, project ->
                        AnimatedProjectItem(project = project, index = index, isLoaded = isLoaded) {
                            onProjectClick(project.id)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AnimatedProjectItem(
    project: ProjectDto,
    index: Int,
    isLoaded: Boolean,
    onClick: () -> Unit
) {
    val itemAlpha by animateFloatAsState(
        targetValue = if (isLoaded) 1f else 0f,
        animationSpec = tween(500, delayMillis = 350 + (index * 100)),
        label = "ItemFade"
    )
    val itemSlide by animateFloatAsState(
        targetValue = if (isLoaded) 0f else 30f,
        animationSpec = tween(500, delayMillis = 350 + (index * 100)),
        label = "ItemSlide"
    )

    Box(modifier = Modifier.graphicsLayer(alpha = itemAlpha, translationY = itemSlide)) {
        ProjectCard(project, onClick)
    }
}

@Composable
fun MetricCard(title: String, value: String, icon: ImageVector, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Card(
        modifier = modifier.fillMaxWidth().clickable { onClick() },
        colors = CardDefaults.cardColors(containerColor = Surface),
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, Border),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(vertical = 14.dp, horizontal = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(modifier = Modifier.size(36.dp).background(Navy900.copy(alpha = 0.08f), CircleShape), contentAlignment = Alignment.Center) {
                Icon(icon, contentDescription = null, tint = Navy900, modifier = Modifier.size(20.dp))
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(value, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = Ink, maxLines = 1)
            Spacer(modifier = Modifier.height(2.dp))
            Text(title, style = MaterialTheme.typography.labelSmall, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Muted, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
        }
    }
}

@Composable
fun EmptyStateCard(message: String) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
    ) {
        Box(modifier = Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) {
            Text(message, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
fun ProjectsScreen(
    projects: List<ProjectDto>,
    onProjectClick: (String) -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Proyectos de la Empresa", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text("Consulta de proyectos activos y entregables autorizados", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
            Spacer(modifier = Modifier.height(8.dp))
        }

        if (projects.isEmpty()) {
            item {
                EmptyStateCard("No se encontraron proyectos activos.")
            }
        } else {
            items(projects) { project ->
                ProjectCard(project) { onProjectClick(project.id) }
            }
        }
    }
}

@Composable
fun ProjectCard(project: ProjectDto, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().clickable { onClick() },
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(project.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                StatusChip(project.status)
            }
            if (!project.description.isNullOrEmpty()) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(project.description, style = MaterialTheme.typography.bodyMedium, maxLines = 2)
            }
            Spacer(modifier = Modifier.height(12.dp))
            project.progress?.let { progress ->
                LinearProgressIndicator(
                    progress = { (progress / 100.0).toFloat().coerceIn(0f, 1f) },
                    modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)),
                )
                Spacer(modifier = Modifier.height(4.dp))
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Avance general", style = MaterialTheme.typography.bodySmall)
                    Text("${progress}%", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold)
                }
            } ?: Text("Avance no disponible", style = MaterialTheme.typography.bodySmall, color = Muted)
        }
    }
}

@Composable
fun StatusChip(status: String) {
    val containerColor = when (status.uppercase()) {
        "EN_PROGRESO", "IN_PROGRESS" -> MaterialTheme.colorScheme.primaryContainer
        "FINALIZADO", "COMPLETED" -> MaterialTheme.colorScheme.tertiaryContainer
        "PAUSADO", "PAUSED" -> MaterialTheme.colorScheme.errorContainer
        else -> MaterialTheme.colorScheme.surfaceVariant
    }
    val contentColor = when (status.uppercase()) {
        "EN_PROGRESO", "IN_PROGRESS" -> MaterialTheme.colorScheme.onPrimaryContainer
        "FINALIZADO", "COMPLETED" -> MaterialTheme.colorScheme.onTertiaryContainer
        "PAUSADO", "PAUSED" -> MaterialTheme.colorScheme.onErrorContainer
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }

    Surface(
        color = containerColor,
        shape = RoundedCornerShape(16.dp)
    ) {
        Text(
            text = status,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
            style = MaterialTheme.typography.labelSmall,
            color = contentColor,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
fun ProjectDetailScreen(
    project: ProjectDto,
    deliverablesState: DeliverablesUiState,
    actionInProgress: Boolean,
    onRetryDeliverables: () -> Unit,
    onRespondDeliverable: (String, String, String, String?, () -> Unit) -> Unit,
    onDownloadVersion: (String, String) -> Unit
) {
    var commentText by remember { mutableStateOf("") }
    var respondingVersionId by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(project.name, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        StatusChip(project.status)
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(project.description ?: "Sin descripción detallada.", style = MaterialTheme.typography.bodyMedium)
                    Spacer(modifier = Modifier.height(16.dp))
                    project.progress?.let { progress ->
                        Text("Avance del proyecto: ${progress}%", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                        Spacer(modifier = Modifier.height(4.dp))
                        LinearProgressIndicator(
                            progress = { (progress / 100.0).toFloat().coerceIn(0f, 1f) },
                            modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp))
                        )
                    } ?: Text("Avance no disponible", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, color = Muted)
                }
            }
        }

        item {
            Text("Entregables Autorizados", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text("Revise y apruebe versiones o solicite correcciones corporativas", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
        }

        when (deliverablesState) {
            DeliverablesUiState.Loading -> item {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 20.dp),
                    horizontalArrangement = Arrangement.Center
                ) {
                    CircularProgressIndicator(modifier = Modifier.size(28.dp))
                }
            }
            is DeliverablesUiState.Error -> item {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text("No fue posible cargar los entregables", fontWeight = FontWeight.Bold)
                        Text(deliverablesState.message, style = MaterialTheme.typography.bodyMedium)
                        OutlinedButton(onClick = onRetryDeliverables) {
                            Icon(Icons.Default.Refresh, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Reintentar entregables")
                        }
                    }
                }
            }
            is DeliverablesUiState.Loaded -> if (deliverablesState.items.isEmpty()) {
            item {
                EmptyStateCard("No hay entregables publicados para este proyecto.")
            }
        } else {
            items(deliverablesState.items) { deliverable ->
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(deliverable.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        if (!deliverable.description.isNullOrEmpty()) {
                            Text(deliverable.description, style = MaterialTheme.typography.bodyMedium)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Versiones publicadas: ${deliverable.versions.size}", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)
                        deliverable.versions.forEach { version ->
                            HorizontalDivider(modifier = Modifier.padding(vertical = 12.dp))
                            Text("Versión ${version.versionNumber} · ${version.reviewStatus}", fontWeight = FontWeight.Bold)
                            Text(version.fileName, style = MaterialTheme.typography.bodySmall, color = Muted)
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedButton(onClick = { onDownloadVersion(deliverable.id, version.id) }) {
                                    Icon(Icons.Default.Download, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Descargar")
                                }
                                Button(
                                    onClick = { onRespondDeliverable(deliverable.id, version.id, "APPROVE", null) {} },
                                    enabled = !actionInProgress
                                ) {
                                    Text("Proponer aprobación")
                                }
                            }
                            TextButton(onClick = { respondingVersionId = version.id }) { Text("Solicitar correcciones") }
                            version.responses.firstOrNull()?.let { response ->
                                Text("Última respuesta: ${response.decision}", style = MaterialTheme.typography.labelMedium)
                                response.comment?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                            }
                            if (respondingVersionId == version.id) {
                                OutlinedTextField(
                                    value = commentText,
                                    onValueChange = { commentText = it },
                                    label = { Text("Describa las correcciones necesarias") },
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                                    TextButton(onClick = { respondingVersionId = null }) { Text("Cancelar") }
                                    Button(
                                        onClick = {
                                            onRespondDeliverable(
                                                deliverable.id,
                                                version.id,
                                                "REQUEST_CORRECTION",
                                                commentText
                                            ) {
                                                respondingVersionId = null
                                                commentText = ""
                                            }
                                        },
                                        enabled = commentText.isNotBlank() && !actionInProgress
                                    ) { Text("Enviar corrección") }
                                }
                            }
                        }
                    }
                }
            }
        }
        }
    }
}

@Composable
fun RequestsScreen(
    requests: List<ClientRequestDto>,
    onCreateRequest: () -> Unit,
    onRequestClick: (String) -> Unit
) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                Text("Solicitudes", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text("Atención y seguimiento corporativo", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
            }
            Button(onClick = onCreateRequest, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp), shape = RoundedCornerShape(12.dp)) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Nueva", fontWeight = FontWeight.Bold)
            }
        }
        Spacer(modifier = Modifier.height(16.dp))

        if (requests.isEmpty()) {
            EmptyStateCard("No ha registrado ninguna solicitud.")
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(requests) { req ->
                    Card(
                        modifier = Modifier.fillMaxWidth().clickable { onRequestClick(req.id) }
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text(req.subject, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                StatusChip(req.status)
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(req.description, style = MaterialTheme.typography.bodyMedium, maxLines = 2)
                            Spacer(modifier = Modifier.height(8.dp))
                            Text("Última actualización: ${formatDateTime(req.updatedAt)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ProjectSelector(
    projects: List<ProjectDto>,
    selectedProjectId: String?,
    onSelected: (String) -> Unit,
    label: String = "Proyecto autorizado"
) {
    var expanded by remember { mutableStateOf(false) }
    val selected = projects.firstOrNull { it.id == selectedProjectId }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(label, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold)
        Box(modifier = Modifier.fillMaxWidth()) {
            OutlinedCard(
                modifier = Modifier.fillMaxWidth().clickable(enabled = projects.isNotEmpty()) { expanded = true },
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(selected?.name ?: if (projects.isEmpty()) "No hay proyectos disponibles" else "Selecciona un proyecto", modifier = Modifier.weight(1f))
                    Icon(Icons.Default.ArrowDropDown, contentDescription = "Abrir selector de proyecto")
                }
            }
            DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }, modifier = Modifier.fillMaxWidth(0.9f)) {
                projects.forEach { project ->
                    DropdownMenuItem(
                        text = { Text(project.name) },
                        onClick = { onSelected(project.id); expanded = false },
                        leadingIcon = { if (project.id == selectedProjectId) Icon(Icons.Default.Check, contentDescription = null) }
                    )
                }
            }
        }
    }
}

@Composable
fun CreateRequestScreen(
    projects: List<ProjectDto>,
    viewModel: SinertegiaViewModel,
    isLoading: Boolean,
    onSuccess: () -> Unit
) {
    var subject by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var selectedProjectId by remember { mutableStateOf<String?>(null) }

    Column(modifier = Modifier.fillMaxWidth().padding(24.dp)) {
        Text("Nueva Solicitud Corporativa", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("Ingrese el asunto y descripción detallada", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
        Spacer(modifier = Modifier.height(24.dp))

        ProjectSelector(projects, selectedProjectId, { selectedProjectId = it })
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = subject,
            onValueChange = { subject = it },
            label = { Text("Asunto") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = description,
            onValueChange = { description = it },
            label = { Text("Descripción de la solicitud") },
            modifier = Modifier.fillMaxWidth(),
            minLines = 4
        )
        Spacer(modifier = Modifier.height(24.dp))

        Button(
            onClick = {
                if (subject.isNotBlank() && description.isNotBlank() && selectedProjectId != null) {
                    viewModel.createRequest(subject, description, selectedProjectId) {
                        onSuccess()
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            enabled = !isLoading && subject.isNotBlank() && description.isNotBlank() && selectedProjectId != null
        ) {
            if (isLoading) CircularProgressIndicator(modifier = Modifier.size(24.dp))
            else Text("Enviar Solicitud")
        }
    }
}

@Composable
fun RequestDetailScreen(
    request: ClientRequestDto,
    commentSubmitting: Boolean,
    onAddComment: (String, String, (Boolean) -> Unit) -> Unit
) {
    var commentInput by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(request.subject, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                        StatusChip(request.status)
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(request.description, style = MaterialTheme.typography.bodyLarge)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("Última actualización: ${formatDateTime(request.updatedAt)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
                }
            }
        }

        item {
            Text("Historial de Comentarios", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        }

        if (request.comments.isEmpty()) {
            item {
                EmptyStateCard("No hay comentarios registrados en esta solicitud.")
            }
        } else {
            items(request.comments) { comment ->
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)
                ) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text(comment.authorName, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(comment.content, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }

        item {
            Spacer(modifier = Modifier.height(8.dp))
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Agregar Comentario", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedTextField(
                        value = commentInput,
                        onValueChange = { commentInput = it },
                        label = { Text("Escriba su mensaje...") },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 2
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = {
                            if (commentInput.isNotBlank()) {
                                onAddComment(request.id, commentInput) { success ->
                                    if (success) commentInput = ""
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        enabled = commentInput.isNotBlank() && !commentSubmitting
                    ) {
                        if (commentSubmitting) {
                            CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                        } else {
                            Text("Enviar Comentario")
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun MeetingsScreen(
    meetings: List<MeetingDto>,
    onPropose: () -> Unit,
    onRespondAlternative: (String) -> Unit
) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                Text("Reuniones Virtuales", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text("Coordinación y alternativas de horario", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
            }
            Button(onClick = onPropose, contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp), shape = RoundedCornerShape(12.dp)) {
                Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(4.dp))
                Text("Proponer", fontWeight = FontWeight.Bold)
            }
        }
        Spacer(modifier = Modifier.height(16.dp))

        if (meetings.isEmpty()) {
            EmptyStateCard("No hay reuniones programadas.")
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(meetings) { meeting ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text(meeting.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                                StatusChip(meeting.status)
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Text("Proyecto: ${meeting.projectName}", style = MaterialTheme.typography.bodySmall, color = Muted)
                            Text("Inicio: ${formatDateTime(meeting.proposedStart)}", style = MaterialTheme.typography.bodyMedium)
                            Text("Fin: ${formatDateTime(meeting.proposedEnd)}", style = MaterialTheme.typography.bodyMedium)

                            if (!meeting.alternativeStart.isNullOrEmpty() && !meeting.alternativeEnd.isNullOrEmpty()) {
                                Spacer(modifier = Modifier.height(8.dp))
                                Surface(
                                    color = MaterialTheme.colorScheme.secondaryContainer,
                                    shape = RoundedCornerShape(8.dp)
                                ) {
                                    Column(modifier = Modifier.padding(12.dp)) {
                                        Text("Contrapropuesta Staff:", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSecondaryContainer)
                                        Text("Inicio: ${formatDateTime(meeting.alternativeStart)}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSecondaryContainer)
                                        Text("Fin: ${formatDateTime(meeting.alternativeEnd)}", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSecondaryContainer)
                                        Spacer(modifier = Modifier.height(8.dp))
                                        Button(
                                            onClick = { onRespondAlternative(meeting.id) },
                                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                                        ) {
                                            Text("Aceptar Alternativa")
                                        }
                                    }
                                }
                            }

                            if (!meeting.virtualLink.isNullOrEmpty()) {
                                Spacer(modifier = Modifier.height(8.dp))
                                Text("Enlace virtual: ${meeting.virtualLink}", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Medium)
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MeetingDatePickerDialog(
    initialSelectedDateMillis: Long?,
    onDismiss: () -> Unit,
    onConfirm: (Long) -> Unit
) {
    val datePickerState = rememberDatePickerState(initialSelectedDateMillis = initialSelectedDateMillis)
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            Button(
                onClick = { datePickerState.selectedDateMillis?.let(onConfirm) },
                enabled = datePickerState.selectedDateMillis != null
            ) {
                Text("Confirmar fecha")
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    ) {
        DatePicker(state = datePickerState, modifier = Modifier.fillMaxWidth())
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MeetingTimePickerDialog(
    initialHour: Int,
    initialMinute: Int,
    onDismiss: () -> Unit,
    onConfirm: (Int, Int) -> Unit
) {
    val timePickerState = rememberTimePickerState(
        initialHour = initialHour,
        initialMinute = initialMinute,
        is24Hour = false
    )
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Seleccione la hora", fontWeight = FontWeight.Bold) },
        text = {
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                TimePicker(state = timePickerState)
            }
        },
        confirmButton = {
            Button(onClick = { onConfirm(timePickerState.hour, timePickerState.minute) }) {
                Text("Confirmar hora")
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancelar") } }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProposeMeetingScreen(
    projects: List<ProjectDto>,
    viewModel: SinertegiaViewModel,
    isLoading: Boolean,
    onSuccess: () -> Unit
) {
    var title by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var startSelection by remember { mutableStateOf(MeetingStartSelection()) }
    var durationMinutes by remember { mutableIntStateOf(60) }
    var durationMenuExpanded by remember { mutableStateOf(false) }
    var selectedProjectId by remember { mutableStateOf<String?>(null) }
    var showDatePicker by remember { mutableStateOf(false) }
    var showTimePicker by remember { mutableStateOf(false) }
    val durationOptions = remember {
        listOf(
            30 to "30 minutos",
            60 to "1 hora",
            90 to "1 hora y 30 minutos",
            120 to "2 horas"
        )
    }
    val start = remember(startSelection) {
        runCatching { startSelection.toIso().orEmpty() }.getOrDefault("")
    }
    val end = remember(start, durationMinutes) {
        start.takeIf { it.isNotBlank() }?.let {
            runCatching { meetingEndFromStart(it, durationMinutes) }.getOrDefault("")
        }.orEmpty()
    }
    val startIsNotPast = start.isNotBlank() && meetingStartIsNotPast(start)
    val validInterval = startIsNotPast && end.isNotBlank() && meetingEndIsAfterStart(start, end)

    if (showDatePicker) {
        MeetingDatePickerDialog(
            initialSelectedDateMillis = startSelection.selectedDateMillis,
            onDismiss = { showDatePicker = false },
            onConfirm = { selectedDateMillis ->
                startSelection = startSelection.withDate(selectedDateMillis)
                showDatePicker = false
            }
        )
    }

    if (showTimePicker) {
        MeetingTimePickerDialog(
            initialHour = startSelection.hour ?: 10,
            initialMinute = startSelection.minute ?: 0,
            onDismiss = { showTimePicker = false },
            onConfirm = { hour, minute ->
                startSelection = startSelection.withTime(hour, minute)
                showTimePicker = false
            }
        )
    }

    Column(modifier = Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp)) {
        Text("Proponer Reunión Virtual", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("Solicite fecha y hora para sesión con personal de Sinertegia", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
        Spacer(modifier = Modifier.height(24.dp))

        ProjectSelector(projects, selectedProjectId, { selectedProjectId = it })
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            label = { Text("Título / Motivo de la reunión") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = description,
            onValueChange = { description = it },
            label = { Text("Descripción opcional") },
            modifier = Modifier.fillMaxWidth(),
            minLines = 2
        )
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = startSelection.selectedDateMillis?.let(::formatDatePickerDate).orEmpty(),
            onValueChange = {},
            label = { Text("Fecha de inicio") },
            placeholder = { Text("Selecciona una fecha") },
            modifier = Modifier
                .fillMaxWidth()
                .clickable { showDatePicker = true },
            readOnly = true,
            trailingIcon = {
                IconButton(onClick = { showDatePicker = true }) {
                    Icon(Icons.Default.Event, contentDescription = "Seleccionar fecha de inicio")
                }
            },
            singleLine = true
        )
        Spacer(modifier = Modifier.height(12.dp))
        OutlinedTextField(
            value = if (startSelection.hour != null && startSelection.minute != null) {
                formatTime(startSelection.hour!!, startSelection.minute!!)
            } else {
                ""
            },
            onValueChange = {},
            label = { Text("Hora de inicio") },
            placeholder = { Text("Selecciona una hora") },
            modifier = Modifier
                .fillMaxWidth()
                .clickable { showTimePicker = true },
            readOnly = true,
            trailingIcon = {
                IconButton(onClick = { showTimePicker = true }) {
                    Icon(Icons.Default.Schedule, contentDescription = "Seleccionar hora de inicio")
                }
            },
            singleLine = true
        )
        if (startSelection.selectedDateMillis != null && startSelection.hour != null && start.isBlank()) {
            Text(
                "El horario seleccionado no es válido en tu zona horaria.",
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodySmall
            )
        }
        if (start.isNotBlank() && !startIsNotPast) {
            Text(
                "Selecciona una fecha y hora futuras.",
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodySmall
            )
        }
        Spacer(modifier = Modifier.height(16.dp))

        ExposedDropdownMenuBox(
            expanded = durationMenuExpanded,
            onExpandedChange = { durationMenuExpanded = it }
        ) {
            OutlinedTextField(
                value = durationOptions.first { it.first == durationMinutes }.second,
                onValueChange = {},
                readOnly = true,
                label = { Text("Duración") },
                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(durationMenuExpanded) },
                modifier = Modifier.fillMaxWidth().menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable),
                singleLine = true
            )
            ExposedDropdownMenu(
                expanded = durationMenuExpanded,
                onDismissRequest = { durationMenuExpanded = false }
            ) {
                durationOptions.forEach { (minutes, label) ->
                    DropdownMenuItem(
                        text = { Text(label) },
                        onClick = {
                            durationMinutes = minutes
                            durationMenuExpanded = false
                        },
                        leadingIcon = {
                            if (durationMinutes == minutes) {
                                Icon(Icons.Default.Check, contentDescription = null)
                            }
                        }
                    )
                }
            }
        }
        Spacer(modifier = Modifier.height(12.dp))

        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(12.dp),
            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.22f))
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Icon(Icons.Default.Schedule, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Text(
                    text = if (end.isBlank()) "Finaliza: selecciona el inicio" else "Finaliza: ${formatDateTime(end)}",
                    style = MaterialTheme.typography.bodyMedium,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
        Spacer(modifier = Modifier.height(24.dp))

        Button(
            onClick = {
                if (title.isNotBlank() && validInterval && selectedProjectId != null) {
                    viewModel.proposeMeeting(title, description.ifBlank { null }, start, end, selectedProjectId) {
                        onSuccess()
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            enabled = !isLoading && title.isNotBlank() && selectedProjectId != null && validInterval
        ) {
            if (isLoading) CircularProgressIndicator(modifier = Modifier.size(24.dp))
            else Text("Enviar Propuesta")
        }
    }
}

@Composable
fun NotificationsScreen(
    notifications: List<NotificationDto>,
    isLoading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onMarkRead: (String) -> Unit
) {
    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item {
            Text("Bandeja de Notificaciones", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text("Avisos y actualizaciones del sistema", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
            Spacer(modifier = Modifier.height(8.dp))
        }

        if (isLoading && notifications.isEmpty()) {
            item {
                Box(modifier = Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            }
        } else if (error != null && notifications.isEmpty()) {
            item {
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("No se pudieron cargar las notificaciones", fontWeight = FontWeight.Bold)
                        Text(error, style = MaterialTheme.typography.bodyMedium)
                        OutlinedButton(onClick = onRetry) {
                            Icon(Icons.Default.Refresh, contentDescription = null)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Reintentar")
                        }
                    }
                }
            }
        } else if (notifications.isEmpty()) {
            item {
                EmptyStateCard("No tiene notificaciones pendientes.")
            }
        } else {
            items(notifications) { notif ->
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(
                        containerColor = if (notif.isRead) MaterialTheme.colorScheme.surfaceVariant else MaterialTheme.colorScheme.primaryContainer
                    )
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(notif.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                            if (!notif.isRead) {
                                Surface(color = MaterialTheme.colorScheme.primary, shape = RoundedCornerShape(4.dp)) {
                                    Text("Nuevo", modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onPrimary)
                                }
                            }
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(notif.message, style = MaterialTheme.typography.bodyMedium)
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text(formatDateTime(notif.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
                            if (!notif.isRead) {
                                TextButton(onClick = { onMarkRead(notif.id) }) {
                                    Text("Marcar leído")
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AccountScreen(
    viewModel: SinertegiaViewModel,
    onLogout: () -> Unit
) {
    Column(
        modifier = Modifier.fillMaxSize().padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Icon(Icons.Default.Business, contentDescription = null, modifier = Modifier.size(80.dp), tint = MaterialTheme.colorScheme.primary)
        Spacer(modifier = Modifier.height(16.dp))
        Text("Portal de Clientes Sinertegia", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("Acceso verificado por invitación corporativa", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.outline)
        Spacer(modifier = Modifier.height(32.dp))

        Card(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Seguridad y Privacidad", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text("Sus credenciales se encuentran protegidas mediante almacenamiento cifrado. La sesión requiere conexión activa con el servidor API.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        Spacer(modifier = Modifier.height(24.dp))
        Button(
            onClick = {
                viewModel.logout()
                onLogout()
            },
            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error),
            modifier = Modifier.fillMaxWidth()
        ) {
            Icon(Icons.Default.ExitToApp, contentDescription = null)
            Spacer(modifier = Modifier.width(8.dp))
            Text("Cerrar Sesión")
        }
    }
}
