package com.example.proyecto9no.ui.feedback

import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.example.proyecto9no.ui.theme.Gold400
import com.example.proyecto9no.ui.theme.Navy800

private val SuccessContainer = Color(0xFF145A3A)
private val ErrorContainer = Color(0xFF7D2020)
private val WarningContainer = Color(0xFF6A430A)

@Composable
fun GlobalSnackbarHost(
    hostState: SnackbarHostState,
    kind: UiMessageKind,
    modifier: Modifier = Modifier
) {
    val containerColor = when (kind) {
        UiMessageKind.SUCCESS -> SuccessContainer
        UiMessageKind.ERROR -> ErrorContainer
        UiMessageKind.WARNING -> WarningContainer
        UiMessageKind.INFO -> Navy800
    }

    SnackbarHost(
        hostState = hostState,
        modifier = modifier
            .padding(horizontal = 16.dp)
            .widthIn(max = 600.dp)
    ) { data ->
        Snackbar(
            snackbarData = data,
            shape = RoundedCornerShape(14.dp),
            containerColor = containerColor,
            contentColor = Color.White,
            actionColor = Gold400,
            dismissActionContentColor = Color.White
        )
    }
}
