package com.example.proyecto9no

import androidx.compose.ui.graphics.Color
import com.example.proyecto9no.ui.theme.Ink
import com.example.proyecto9no.ui.theme.Muted
import com.example.proyecto9no.ui.theme.Navy900
import com.example.proyecto9no.ui.theme.SinertegiaWhite
import java.io.File
import kotlin.math.max
import kotlin.math.min
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VisualIdentityTest {
    @Test
    fun `el nombre visible es Sinertegia Launch y conserva applicationId`() {
        val strings = projectFile("src/main/res/values/strings.xml").readText()
        val manifest = projectFile("src/main/AndroidManifest.xml").readText()
        val gradle = projectFile("build.gradle.kts").readText()

        assertTrue(strings.contains("<string name=\"app_name\">Sinertegia Launch</string>"))
        assertFalse(strings.contains("PROYECTO9NO"))
        assertTrue(manifest.contains("android:label=\"@string/app_name\""))
        assertTrue(gradle.contains("applicationId = \"com.example.proyecto9no\""))
    }

    @Test
    fun `textos de autenticacion superan contraste WCAG AA sobre blanco`() {
        assertTrue(contrastRatio(Ink, SinertegiaWhite) >= 4.5)
        assertTrue(contrastRatio(Muted, SinertegiaWhite) >= 4.5)
        assertTrue(contrastRatio(Navy900, SinertegiaWhite) >= 4.5)
    }

    @Test
    fun `campos de autenticacion fijan texto cursor y contenedor`() {
        val source = projectFile(
            "src/main/java/com/example/proyecto9no/ui/screens/AuthScreens.kt"
        ).readText()

        assertTrue(source.contains("focusedTextColor = Ink"))
        assertTrue(source.contains("unfocusedTextColor = Ink"))
        assertTrue(source.contains("cursorColor = Navy900"))
        assertTrue(source.contains("focusedContainerColor = SinertegiaWhite"))
    }

    @Test
    fun `el error de detalle de solicitud ofrece reintento y regreso`() {
        val source = projectFile(
            "src/main/java/com/example/proyecto9no/ui/screens/MainAppScreen.kt"
        ).readText()

        assertTrue(source.contains("RequestDetailUiState.Error"))
        assertTrue(source.contains("Text(\"Reintentar\")"))
        assertTrue(source.contains("Text(\"Volver a solicitudes\")"))
    }

    @Test
    fun `los errores de proyecto y entregables no mantienen una carga infinita`() {
        val source = projectFile(
            "src/main/java/com/example/proyecto9no/ui/screens/MainAppScreen.kt"
        ).readText()

        assertTrue(source.contains("ProjectDetailUiState.Error"))
        assertTrue(source.contains("Text(\"Volver a proyectos\")"))
        assertTrue(source.contains("DeliverablesUiState.Error"))
        assertTrue(source.contains("Text(\"Reintentar entregables\")"))
    }

    @Test
    fun `el comentario solo se limpia despues de confirmacion exitosa`() {
        val source = projectFile(
            "src/main/java/com/example/proyecto9no/ui/screens/MainAppScreen.kt"
        ).readText()

        assertTrue(source.contains("if (success) commentInput = \"\""))
        assertTrue(source.contains("enabled = commentInput.isNotBlank() && !commentSubmitting"))
    }

    private fun projectFile(relativePath: String): File = listOf(
        File(relativePath),
        File("app", relativePath),
        File("apps/android/app", relativePath)
    ).firstOrNull(File::isFile)
        ?: error("No se encontró $relativePath desde ${File(".").absolutePath}")

    private fun contrastRatio(first: Color, second: Color): Double {
        val lighter = max(luminance(first), luminance(second))
        val darker = min(luminance(first), luminance(second))
        return (lighter + 0.05) / (darker + 0.05)
    }

    private fun luminance(color: Color): Double {
        fun channel(value: Float): Double {
            val normalized = value.toDouble()
            return if (normalized <= 0.03928) {
                normalized / 12.92
            } else {
                Math.pow((normalized + 0.055) / 1.055, 2.4)
            }
        }

        return 0.2126 * channel(color.red) +
            0.7152 * channel(color.green) +
            0.0722 * channel(color.blue)
    }
}
