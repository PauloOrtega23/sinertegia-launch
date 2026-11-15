package com.example.proyecto9no.ui.theme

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
    primary = Gold500,
    secondary = Gold400,
    background = Navy900,
    surface = Navy800,
    onPrimary = Navy900,
    onSurface = SinertegiaWhite,
    error = Error
)

private val LightColorScheme = lightColorScheme(
    primary = Navy900,
    secondary = Gold500,
    tertiary = Navy700,
    background = Canvas,
    surface = Surface,
    onPrimary = SinertegiaWhite,
    onSurface = Ink,
    error = Error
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
