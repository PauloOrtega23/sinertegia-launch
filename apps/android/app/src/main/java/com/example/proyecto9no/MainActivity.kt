package com.example.proyecto9no

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.proyecto9no.ui.screens.AuthRootScreen
import com.example.proyecto9no.ui.screens.MainAppScreen
import com.example.proyecto9no.ui.feedback.GlobalSnackbarHost
import com.example.proyecto9no.ui.feedback.UiMessageKind
import com.example.proyecto9no.ui.theme.PROYECTO9NOTheme
import com.example.proyecto9no.ui.viewmodel.SinertegiaViewModel
import kotlinx.coroutines.flow.collect

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            PROYECTO9NOTheme {
                val viewModel: SinertegiaViewModel = viewModel()
                val isLoggedIn by viewModel.sessionActive.collectAsState()
                val snackbarHostState = remember { SnackbarHostState() }
                var activeMessageKind by remember { mutableStateOf(UiMessageKind.INFO) }

                LaunchedEffect(viewModel) {
                    viewModel.uiMessages.collect { message ->
                        if (message.sessionGeneration != viewModel.messageSessionGeneration.value) {
                            return@collect
                        }
                        activeMessageKind = message.kind
                        snackbarHostState.showSnackbar(
                            message = message.text,
                            actionLabel = "Cerrar",
                            withDismissAction = true,
                            duration = when (message.kind) {
                                UiMessageKind.ERROR, UiMessageKind.WARNING -> SnackbarDuration.Long
                                UiMessageKind.SUCCESS, UiMessageKind.INFO -> SnackbarDuration.Short
                            }
                        )
                    }
                }

                Box(modifier = Modifier.fillMaxSize()) {
                    if (isLoggedIn) {
                        MainAppScreen(
                            viewModel = viewModel,
                            onLogout = {
                                snackbarHostState.currentSnackbarData?.dismiss()
                                viewModel.logout()
                            }
                        )
                    } else {
                        AuthRootScreen(
                            viewModel = viewModel,
                            onLoggedIn = { /* sessionActive cambia al completar el login */ }
                        )
                    }

                    GlobalSnackbarHost(
                        hostState = snackbarHostState,
                        kind = activeMessageKind,
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .windowInsetsPadding(WindowInsets.navigationBars)
                            .padding(bottom = if (isLoggedIn) 76.dp else 12.dp)
                    )
                }
            }
        }
    }
}
