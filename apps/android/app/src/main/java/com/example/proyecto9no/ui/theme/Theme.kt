package com.example.proyecto9no.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext

private val DarkColorScheme = darkColorScheme(
    primary = Gold500,
    onPrimary = Navy900,
    primaryContainer = Navy700,
    onPrimaryContainer = SinertegiaWhite,
    secondary = Gold400,
    onSecondary = Navy900,
    secondaryContainer = Navy700,
    onSecondaryContainer = SinertegiaWhite,
    tertiary = Gold400,
    onTertiary = Navy900,
    background = Navy900,
    onBackground = SinertegiaWhite,
    surface = Navy800,
    onSurface = SinertegiaWhite,
    surfaceVariant = DarkSurfaceVariant,
    onSurfaceVariant = DarkOnSurfaceVariant,
    outline = DarkOutline,
    error = DarkError,
    onError = Navy900,
    errorContainer = DarkErrorContainer,
    onErrorContainer = SinertegiaWhite
)

private val LightColorScheme = lightColorScheme(
    primary = Navy900,
    onPrimary = SinertegiaWhite,
    primaryContainer = LightSurfaceVariant,
    onPrimaryContainer = Ink,
    secondary = Gold500,
    onSecondary = Navy900,
    secondaryContainer = Color(0xFFF4E7C8),
    onSecondaryContainer = Ink,
    tertiary = Navy700,
    background = Canvas,
    onBackground = Ink,
    surface = Surface,
    onSurface = Ink,
    surfaceVariant = LightSurfaceVariant,
    onSurfaceVariant = Muted,
    outline = Muted,
    error = Error,
    onError = SinertegiaWhite,
    errorContainer = Color(0xFFFFDAD6),
    onErrorContainer = Color(0xFF410002)
)

@Composable
fun PROYECTO9NOTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    dynamicColor: Boolean = false,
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
