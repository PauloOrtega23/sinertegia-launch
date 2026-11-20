package com.example.proyecto9no.ui.screens

import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.proyecto9no.R
import com.example.proyecto9no.ui.theme.*
import com.example.proyecto9no.ui.viewmodel.SinertegiaViewModel

@Composable
fun AuthRootScreen(
    viewModel: SinertegiaViewModel,
    onLoggedIn: () -> Unit
) {
    var isActivationMode by remember { mutableStateOf(false) }
    var isRecoveryMode by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Canvas),
        contentAlignment = Alignment.Center
    ) {
        // Top Institutional Gradient Background
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(Navy900, Navy800, Canvas),
                        startY = 0f,
                        endY = 1000f
                    )
                )
        )

        // Top Brand Header
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 24.dp, vertical = 48.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Top
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = Gold500.copy(alpha = 0.2f),
                    modifier = Modifier.size(40.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            painter = painterResource(id = R.drawable.ic_launcher_foreground),
                            contentDescription = null,
                            modifier = Modifier.size(24.dp),
                            tint = Color.Unspecified
                        )
                    }
                }
                Column {
                    Text(
                        "SINERTEGIA LAUNCH",
                        style = MaterialTheme.typography.labelSmall,
                        color = Gold500,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.5.sp
                    )
                    Text(
                        "Portal Exclusivo de Clientes",
                        style = MaterialTheme.typography.bodySmall,
                        color = SinertegiaWhite.copy(alpha = 0.8f)
                    )
                }
            }
        }

        // Animated Content Container
        AnimatedContent(
            targetState = Triple(isRecoveryMode, isActivationMode, viewModel),
            transitionSpec = {
                (fadeIn(animationSpec = tween(300)) + scaleIn(initialScale = 0.95f, animationSpec = tween(300))) togetherWith
                        (fadeOut(animationSpec = tween(300)) + scaleOut(targetScale = 1.05f, animationSpec = tween(300)))
            },
            label = "AuthTransition",
            modifier = Modifier.fillMaxSize()
        ) { (recovery, activation, vm) ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 24.dp, vertical = 100.dp),
                contentAlignment = Alignment.Center
            ) {
                if (recovery) {
                    RecoveryScreen(viewModel = vm, onBack = { isRecoveryMode = false })
                } else if (activation) {
                    ActivationScreen(viewModel = vm, onSuccess = { onLoggedIn() }, onSwitchToLogin = { isActivationMode = false })
                } else {
                    LoginScreen(
                        viewModel = vm,
                        onSuccess = { onLoggedIn() },
                        onSwitchToActivation = { isActivationMode = true },
                        onSwitchToRecovery = { isRecoveryMode = true }
                    )
                }
            }
        }
    }
}

@Composable
fun LoginScreen(
    viewModel: SinertegiaViewModel,
    onSuccess: () -> Unit,
    onSwitchToActivation: () -> Unit,
    onSwitchToRecovery: () -> Unit
) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    val errorMessage by viewModel.errorMessage.collectAsState()
    val successMessage by viewModel.successMessage.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(elevation = 12.dp, shape = RoundedCornerShape(24.dp)),
        color = Surface,
        shape = RoundedCornerShape(24.dp),
        border = BorderStroke(1.dp, Border)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = Navy900,
                modifier = Modifier.size(56.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_launcher_foreground),
                        contentDescription = null,
                        modifier = Modifier.size(36.dp),
                        tint = Color.Unspecified
                    )
                }
            }

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    "Iniciar Sesión",
                    style = MaterialTheme.typography.headlineLarge,
                    fontWeight = FontWeight.Bold,
                    color = Ink
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    "Portal Exclusivo de Clientes",
                    style = MaterialTheme.typography.bodySmall,
                    color = Muted
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("Correo electrónico", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = Ink)
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = { Text("cliente@empresa.com", color = Muted) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = Navy900) },
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Navy900,
                        unfocusedBorderColor = Border,
                        focusedContainerColor = SinertegiaWhite,
                        unfocusedContainerColor = SinertegiaWhite
                    )
                )
            }

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("Contraseña", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = Ink)
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = { Text("••••••••", color = Muted) },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null, tint = Navy900) },
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Navy900,
                        unfocusedBorderColor = Border,
                        focusedContainerColor = SinertegiaWhite,
                        unfocusedContainerColor = SinertegiaWhite
                    )
                )
            }

            if (errorMessage != null) {
                Text(
                    text = errorMessage!!,
                    color = Error,
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Medium
                )
            }

            if (successMessage != null) {
                Text(
                    text = successMessage!!,
                    color = Success,
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Medium
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Button(
                onClick = {
                    viewModel.login(email, password) { success ->
                        if (success) onSuccess()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Navy900)
            ) {
                if (isLoading) {
                    CircularProgressIndicator(modifier = Modifier.size(24.dp), color = SinertegiaWhite)
                } else {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("Ingresar al Portal", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = SinertegiaWhite)
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null, tint = Gold500, modifier = Modifier.size(18.dp))
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextButton(onClick = onSwitchToActivation) {
                    Text("¿Tiene invitación?", color = Navy900, fontWeight = FontWeight.SemiBold)
                }
                TextButton(onClick = onSwitchToRecovery) {
                    Text("¿Olvidó contraseña?", color = Muted)
                }
            }
        }
    }
}

@Composable
fun ActivationScreen(
    viewModel: SinertegiaViewModel,
    onSuccess: () -> Unit,
    onSwitchToLogin: () -> Unit
) {
    var code by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    val errorMessage by viewModel.errorMessage.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(elevation = 12.dp, shape = RoundedCornerShape(24.dp)),
        color = Surface,
        shape = RoundedCornerShape(24.dp),
        border = BorderStroke(1.dp, Border)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = Navy900,
                modifier = Modifier.size(56.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_launcher_foreground),
                        contentDescription = null,
                        modifier = Modifier.size(36.dp),
                        tint = Color.Unspecified
                    )
                }
            }

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    "Activación de Cuenta",
                    style = MaterialTheme.typography.headlineLarge,
                    fontWeight = FontWeight.Bold,
                    color = Ink
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    "Código de invitación (Vigencia 24 horas)",
                    style = MaterialTheme.typography.bodySmall,
                    color = Muted
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("Código de Invitación", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = Ink)
                OutlinedTextField(
                    value = code,
                    onValueChange = { code = it },
                    placeholder = { Text("SINER-XXXX", color = Muted) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.VpnKey, contentDescription = null, tint = Navy900) },
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Navy900,
                        unfocusedBorderColor = Border,
                        focusedContainerColor = SinertegiaWhite,
                        unfocusedContainerColor = SinertegiaWhite
                    )
                )
            }

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("Correo electrónico", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = Ink)
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = { Text("cliente@empresa.com", color = Muted) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = Navy900) },
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Navy900,
                        unfocusedBorderColor = Border,
                        focusedContainerColor = SinertegiaWhite,
                        unfocusedContainerColor = SinertegiaWhite
                    )
                )
            }

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("Nueva Contraseña", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = Ink)
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = { Text("••••••••", color = Muted) },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Lock, contentDescription = null, tint = Navy900) },
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Navy900,
                        unfocusedBorderColor = Border,
                        focusedContainerColor = SinertegiaWhite,
                        unfocusedContainerColor = SinertegiaWhite
                    )
                )
            }

            if (errorMessage != null) {
                Text(
                    text = errorMessage!!,
                    color = Error,
                    style = MaterialTheme.typography.bodySmall,
                    fontWeight = FontWeight.Medium
                )
            }

            Spacer(modifier = Modifier.height(8.dp))

            Button(
                onClick = {
                    viewModel.activateAccount(code, email, password) { success ->
                        if (success) onSuccess()
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Navy900)
            ) {
                if (isLoading) {
                    CircularProgressIndicator(modifier = Modifier.size(24.dp), color = SinertegiaWhite)
                } else {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("Activar y Entrar", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = SinertegiaWhite)
                        Icon(Icons.Default.Check, contentDescription = null, tint = Gold500, modifier = Modifier.size(18.dp))
                    }
                }
            }

            TextButton(onClick = onSwitchToLogin) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(16.dp), tint = Navy900)
                Spacer(modifier = Modifier.width(6.dp))
                Text("Volver al inicio de sesión", color = Navy900, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
fun RecoveryScreen(
    viewModel: SinertegiaViewModel,
    onBack: () -> Unit
) {
    var email by remember { mutableStateOf("") }
    val successMessage by viewModel.successMessage.collectAsState()
    val errorMessage by viewModel.errorMessage.collectAsState()
    val isLoading by viewModel.isLoading.collectAsState()

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(elevation = 12.dp, shape = RoundedCornerShape(24.dp)),
        color = Surface,
        shape = RoundedCornerShape(24.dp),
        border = BorderStroke(1.dp, Border)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(28.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = Navy900,
                modifier = Modifier.size(56.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        painter = painterResource(id = R.drawable.ic_launcher_foreground),
                        contentDescription = null,
                        modifier = Modifier.size(36.dp),
                        tint = Color.Unspecified
                    )
                }
            }

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    "Recuperar Acceso",
                    style = MaterialTheme.typography.headlineLarge,
                    fontWeight = FontWeight.Bold,
                    color = Ink
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    "Solicita instrucciones de recuperación sin revelar si la cuenta existe",
                    style = MaterialTheme.typography.bodySmall,
                    color = Muted
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text("Correo electrónico", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = Ink)
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = { Text("cliente@empresa.com", color = Muted) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Email, contentDescription = null, tint = Navy900) },
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = Navy900,
                        unfocusedBorderColor = Border,
                        focusedContainerColor = SinertegiaWhite,
                        unfocusedContainerColor = SinertegiaWhite
                    )
                )
            }

            if (successMessage != null) {
                Text(successMessage!!, color = Success, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)
            }
            if (errorMessage != null) {
                Text(errorMessage!!, color = Error, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)
            }

            Spacer(modifier = Modifier.height(8.dp))

            Button(
                onClick = { viewModel.recoverPassword(email) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Navy900)
            ) {
                if (isLoading) {
                    CircularProgressIndicator(modifier = Modifier.size(24.dp), color = SinertegiaWhite)
                } else {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("Solicitar instrucciones", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = SinertegiaWhite)
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = null, tint = Gold500, modifier = Modifier.size(18.dp))
                    }
                }
            }

            TextButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, modifier = Modifier.size(16.dp), tint = Navy900)
                Spacer(modifier = Modifier.width(6.dp))
                Text("Volver", color = Navy900, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}
