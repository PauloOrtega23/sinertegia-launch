package com.example.proyecto9no.ui.screens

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
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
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
import com.example.proyecto9no.ui.viewmodel.SinertegiaViewModel
import androidx.compose.ui.res.painterResource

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
    val selectedProject by viewModel.selectedProject.collectAsState()
    val deliverables by viewModel.deliverables.collectAsState()
    val selectedRequest by viewModel.selectedRequest.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()
    val errorMessage by viewModel.errorMessage.collectAsState()
    val successMessage by viewModel.successMessage.collectAsState()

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
                            label = {
                                Text(
                                    screen.title,
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Medium,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    softWrap = false
                                )
                            },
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
            // Global banners for error or success
            Column(modifier = Modifier.fillMaxSize()) {
                if (errorMessage != null) {
                    Surface(
                        color = MaterialTheme.colorScheme.errorContainer,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.Error, contentDescription = null, tint = MaterialTheme.colorScheme.error)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(errorMessage!!, color = MaterialTheme.colorScheme.onErrorContainer, modifier = Modifier.weight(1f))
                            IconButton(onClick = { viewModel.clearMessages() }) {
                                Icon(Icons.Default.Close, contentDescription = "Cerrar", tint = MaterialTheme.colorScheme.onErrorContainer)
                            }
                        }
                    }
                }

                if (successMessage != null) {
                    Surface(
                        color = MaterialTheme.colorScheme.primaryContainer,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.CheckCircle, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(successMessage!!, color = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.weight(1f))
                            IconButton(onClick = { viewModel.clearMessages() }) {
                                Icon(Icons.Default.Close, contentDescription = "Cerrar", tint = MaterialTheme.colorScheme.onPrimaryContainer)
                            }
                        }
                    }
                }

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
                            showNotifications -> NotificationsScreen(notifications) { notifId ->
                                viewModel.markNotificationRead(notifId)
                            }
                            showAccount -> AccountScreen(viewModel, onLogout)
                            selectedProjectId != null -> {
                                if (selectedProject != null) {
                                    ProjectDetailScreen(selectedProject!!, deliverables, viewModel) { deliverableId, action, comment ->
                                        viewModel.respondDeliverable(deliverableId, action, comment) {}
                                    }
                                } else {
                                    LoadingIndicator()
                                }
                            }
                            selectedRequestId != null -> {
                                if (selectedRequest != null) {
                                    RequestDetailScreen(selectedRequest!!, viewModel) { reqId, comment ->
                                        viewModel.addComment(reqId, comment)
                                    }
                                } else {
                                    LoadingIndicator()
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

    val avgProgress = if (projects.isNotEmpty()) {
        projects.map { it.progress }.average().toFloat()
    } else {
        0.75f
    }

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
                                        Text("${(animatedProgress * 100).toInt()}%", style = MaterialTheme.typography.headlineLarge, fontWeight = FontWeight.Bold, color = Gold500)
                                        Text("Completado", style = MaterialTheme.typography.labelSmall, color = Muted)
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
                                    text = "${(animatedProgress * 100).toInt()}%",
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
        modifier = modifier
            .fillMaxWidth()
            .clickable { onClick() },
        colors = CardDefaults.cardColors(containerColor = Surface),
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, Border),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 14.dp, horizontal = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .background(Navy900.copy(alpha = 0.08f), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    icon,
                    contentDescription = null,
                    tint = Navy900,
                    modifier = Modifier.size(20.dp)
                )
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                color = Ink,
                maxLines = 1
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = title,
                style = MaterialTheme.typography.labelSmall,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                color = Muted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                textAlign = TextAlign.Center
            )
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
            LinearProgressIndicator(
                progress = { (project.progress / 100.0).toFloat().coerceIn(0f, 1f) },
                modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)),
            )
            Spacer(modifier = Modifier.height(4.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Avance general", style = MaterialTheme.typography.bodySmall)
                Text("${project.progress}%", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Bold)
            }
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
    deliverables: List<DeliverableDto>,
    viewModel: SinertegiaViewModel,
    onRespondDeliverable: (String, String, String?) -> Unit
) {
    var commentText by remember { mutableStateOf("") }
    var respondingDeliverableId by remember { mutableStateOf<String?>(null) }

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
                    Text("Avance del proyecto: ${project.progress}%", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(4.dp))
                    LinearProgressIndicator(
                        progress = { (project.progress / 100.0).toFloat().coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp))
                    )
                }
            }
        }

        item {
            Text("Entregables Autorizados", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text("Revise y apruebe versiones o solicite correcciones corporativas", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
        }

        if (deliverables.isEmpty()) {
            item {
                EmptyStateCard("No hay entregables publicados para este proyecto.")
            }
        } else {
            items(deliverables) { deliverable ->
                Card(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(deliverable.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        if (!deliverable.description.isNullOrEmpty()) {
                            Text(deliverable.description, style = MaterialTheme.typography.bodyMedium)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Versiones publicadas: ${deliverable.versions.size}", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)

                        Spacer(modifier = Modifier.height(12.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
                            Button(
                                onClick = { onRespondDeliverable(deliverable.id, "APPROVE", null) },
                                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary)
                            ) {
                                Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Aprobar")
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            OutlinedButton(onClick = { respondingDeliverableId = deliverable.id }) {
                                Text("Corrección")
                            }
                        }

                        if (respondingDeliverableId == deliverable.id) {
                            Spacer(modifier = Modifier.height(12.dp))
                            OutlinedTextField(
                                value = commentText,
                                onValueChange = { commentText = it },
                                label = { Text("Describa las correcciones necesarias") },
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                                TextButton(onClick = { respondingDeliverableId = null }) {
                                    Text("Cancelar")
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                Button(onClick = {
                                    onRespondDeliverable(deliverable.id, "REQUEST_CORRECTION", commentText)
                                    respondingDeliverableId = null
                                    commentText = ""
                                }) {
                                    Text("Enviar Corrección")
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
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                Text("Solicitudes", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text("Atención y seguimiento corporativo", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
            }
            Button(
                onClick = onCreateRequest,
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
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
                            Text("Última actualización: ${req.updatedAt}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
                        }
                    }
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
                if (subject.isNotBlank() && description.isNotBlank()) {
                    viewModel.createRequest(subject, description, selectedProjectId) {
                        onSuccess()
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            enabled = !isLoading && subject.isNotBlank() && description.isNotBlank()
        ) {
            if (isLoading) CircularProgressIndicator(modifier = Modifier.size(24.dp))
            else Text("Enviar Solicitud")
        }
    }
}

@Composable
fun RequestDetailScreen(
    request: ClientRequestDto,
    viewModel: SinertegiaViewModel,
    onAddComment: (String, String) -> Unit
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
                    Text("Última actualización: ${request.updatedAt}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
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
                                onAddComment(request.id, commentInput)
                                commentInput = ""
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        enabled = commentInput.isNotBlank()
                    ) {
                        Text("Enviar Comentario")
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
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                Text("Reuniones Virtuales", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text("Coordinación y alternativas de horario", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
            }
            Button(
                onClick = onPropose,
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                shape = RoundedCornerShape(12.dp)
            ) {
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
                            Text("Fecha propuesta: ${meeting.proposedDate}", style = MaterialTheme.typography.bodyMedium)

                            if (!meeting.alternativeDate.isNullOrEmpty()) {
                                Spacer(modifier = Modifier.height(8.dp))
                                Surface(
                                    color = MaterialTheme.colorScheme.secondaryContainer,
                                    shape = RoundedCornerShape(8.dp)
                                ) {
                                    Column(modifier = Modifier.padding(12.dp)) {
                                        Text("Contrapropuesta Staff:", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSecondaryContainer)
                                        Text(meeting.alternativeDate, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSecondaryContainer)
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

@Composable
fun WheelNumberPicker(
    items: List<String>,
    selectedItem: String,
    onItemSelected: (String) -> Unit,
    modifier: Modifier = Modifier,
    label: String
) {
    val listState = rememberLazyListState(
        initialFirstVisibleItemIndex = items.indexOf(selectedItem).coerceAtLeast(0)
    )

    LaunchedEffect(listState.isScrollInProgress) {
        if (!listState.isScrollInProgress) {
            val centerIndex = listState.firstVisibleItemIndex + 1
            if (centerIndex in items.indices) {
                onItemSelected(items[centerIndex])
            }
        }
    }

    Column(modifier = modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(8.dp))
        Box(
            modifier = Modifier
                .height(160.dp)
                .width(76.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant),
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
                    .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.15f), RoundedCornerShape(12.dp))
            )

            LazyColumn(
                state = listState,
                modifier = Modifier.fillMaxSize(),
                horizontalAlignment = Alignment.CenterHorizontally,
                contentPadding = PaddingValues(vertical = 56.dp)
            ) {
                items(items) { item ->
                    val isSelected = item == selectedItem
                    Box(
                        modifier = Modifier
                            .height(48.dp)
                            .fillMaxWidth()
                            .clickable { onItemSelected(item) },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = item,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                            color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = if (isSelected) 20.sp else 16.sp
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DateTimePickerDialog(
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    var step by remember { mutableStateOf(1) } // 1 = Date, 2 = Time
    val datePickerState = rememberDatePickerState()
    var selectedHour by remember { mutableStateOf("10") }
    var selectedMinute by remember { mutableStateOf("00") }
    var selectedAmPm by remember { mutableStateOf("AM") }

    val hoursList = remember { (1..12).map { String.format(java.util.Locale.getDefault(), "%02d", it) } }
    val minutesList = remember { (0..59).map { String.format(java.util.Locale.getDefault(), "%02d", it) } }
    val amPmList = remember { listOf("AM", "PM") }

    if (step == 1) {
        DatePickerDialog(
            onDismissRequest = onDismiss,
            confirmButton = {
                Button(
                    onClick = { step = 2 },
                    modifier = Modifier.height(44.dp)
                ) {
                    Text("Siguiente: Elegir Hora")
                }
            },
            dismissButton = {
                TextButton(onClick = onDismiss) {
                    Text("Cancelar")
                }
            }
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("Seleccione la Fecha de la Cita", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                Spacer(modifier = Modifier.height(16.dp))
                DatePicker(
                    state = datePickerState,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    } else {
        AlertDialog(
            onDismissRequest = onDismiss,
            title = {
                Column(modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp)) {
                    Text("Seleccione la Hora", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Deslice hacia arriba o abajo en las ruedas numéricas", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
                }
            },
            text = {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 16.dp),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    WheelNumberPicker(
                        items = hoursList,
                        selectedItem = selectedHour,
                        onItemSelected = { selectedHour = it },
                        label = "Hora"
                    )
                    Text(":", fontSize = 36.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                    WheelNumberPicker(
                        items = minutesList,
                        selectedItem = selectedMinute,
                        onItemSelected = { selectedMinute = it },
                        label = "Minuto"
                    )
                    WheelNumberPicker(
                        items = amPmList,
                        selectedItem = selectedAmPm,
                        onItemSelected = { selectedAmPm = it },
                        label = "AM/PM"
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val millis = datePickerState.selectedDateMillis
                        val dateStr = if (millis != null) {
                            val formatter = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.getDefault())
                            formatter.format(java.util.Date(millis))
                        } else {
                            "2026-11-15"
                        }

                        var hour24 = selectedHour.toIntOrNull() ?: 10
                        if (selectedAmPm.uppercase() == "PM" && hour24 < 12) hour24 += 12
                        if (selectedAmPm.uppercase() == "AM" && hour24 == 12) hour24 = 0

                        val hourFormatted = String.format(java.util.Locale.getDefault(), "%02d", hour24)
                        val minFormatted = selectedMinute.padStart(2, '0')

                        val isoDateTime = "${dateStr}T${hourFormatted}:${minFormatted}:00.000Z"
                        onConfirm(isoDateTime)
                    },
                    modifier = Modifier.height(44.dp)
                ) {
                    Text("Confirmar Cita")
                }
            },
            dismissButton = {
                TextButton(onClick = { step = 1 }) {
                    Text("Atrás")
                }
            }
        )
    }
}

@Composable
fun ProposeMeetingScreen(
    projects: List<ProjectDto>,
    viewModel: SinertegiaViewModel,
    isLoading: Boolean,
    onSuccess: () -> Unit
) {
    var title by remember { mutableStateOf("") }
    var date by remember { mutableStateOf("") }
    var selectedProjectId by remember { mutableStateOf<String?>(null) }
    var showDateTimePicker by remember { mutableStateOf(false) }

    if (showDateTimePicker) {
        DateTimePickerDialog(
            onDismiss = { showDateTimePicker = false },
            onConfirm = { selectedDateTime ->
                date = selectedDateTime
                showDateTimePicker = false
            }
        )
    }

    Column(modifier = Modifier.fillMaxWidth().padding(24.dp)) {
        Text("Proponer Reunión Virtual", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("Solicite fecha y hora para sesión con personal de Sinertegia", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
        Spacer(modifier = Modifier.height(24.dp))

        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            label = { Text("Título / Motivo de la reunión") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        Spacer(modifier = Modifier.height(16.dp))

        OutlinedTextField(
            value = date,
            onValueChange = { date = it },
            label = { Text("Fecha y Hora seleccionada") },
            placeholder = { Text("Toque para abrir calendario y hora") },
            modifier = Modifier
                .fillMaxWidth()
                .clickable { showDateTimePicker = true },
            enabled = true,
            readOnly = true,
            trailingIcon = {
                IconButton(onClick = { showDateTimePicker = true }) {
                    Icon(Icons.Default.Event, contentDescription = "Seleccionar fecha y hora")
                }
            },
            singleLine = true
        )
        Spacer(modifier = Modifier.height(24.dp))

        Button(
            onClick = {
                if (title.isNotBlank() && date.isNotBlank()) {
                    viewModel.proposeMeeting(title, date, selectedProjectId) {
                        onSuccess()
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            enabled = !isLoading && title.isNotBlank() && date.isNotBlank()
        ) {
            if (isLoading) CircularProgressIndicator(modifier = Modifier.size(24.dp))
            else Text("Enviar Propuesta")
        }
    }
}

@Composable
fun NotificationsScreen(
    notifications: List<NotificationDto>,
    onMarkRead: (String) -> Unit
) {
    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        item {
            Text("Bandeja de Notificaciones", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text("Avisos y actualizaciones del sistema", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
            Spacer(modifier = Modifier.height(8.dp))
        }

        if (notifications.isEmpty()) {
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
                            Text(notif.createdAt, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.outline)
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
