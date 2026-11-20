package com.example.proyecto9no

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.*
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.proyecto9no.ui.screens.AuthRootScreen
import com.example.proyecto9no.ui.screens.MainAppScreen
import com.example.proyecto9no.ui.theme.PROYECTO9NOTheme
import com.example.proyecto9no.ui.viewmodel.SinertegiaViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            PROYECTO9NOTheme {
                val viewModel: SinertegiaViewModel = viewModel()
                val isLoggedIn by viewModel.sessionActive.collectAsState()

                if (isLoggedIn) {
                    MainAppScreen(
                        viewModel = viewModel,
                        onLogout = { viewModel.logout() }
                    )
                } else {
                    AuthRootScreen(
                        viewModel = viewModel,
                        onLoggedIn = { /* sessionActive cambia al completar el login */ }
                    )
                }
            }
        }
    }
}
