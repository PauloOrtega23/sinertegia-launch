package com.example.proyecto9no.ui.theme

import android.app.Activity
import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext

private val DarkColorScheme = darkColorScheme(
    primary = DarkCorporatePrimary,
    secondary = DarkCorporateSecondary,
    background = DarkCorporateBackground,
    surface = DarkCorporateSurface
)

private val LightColorScheme = lightColorScheme(
    primary = CorporatePrimary,
    secondary = CorporateSecondary,
    tertiary = CorporateTertiary,
    background = CorporateBackground,
    surface = CorporateSurface,
    onPrimary = CorporateOnPrimary,
    onSurface = CorporateOnSurface,
    error = CorporateError
)

@Composable
fun PROYECTO9NOTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    dynamicColor: Boolean = false, // Use corporate branding by default
    content: @Composable () -> Unit
) {
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            val context = LocalContext.current
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        darkTheme -> DarkColorScheme
        else -> LightColorScheme
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        content = content
    )
}
