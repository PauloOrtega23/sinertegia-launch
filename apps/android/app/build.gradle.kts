
plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
}

// Configuración central de la API de Sinertegia Launch.
// La propiedad Gradle tiene prioridad, seguida de la variable de entorno.
// Sin sobrescrituras, cualquier clon del repositorio consume Railway staging.
val sinertegiaApiUrl = providers
    .gradleProperty("sinertegiaApiBaseUrl")
    .orElse(providers.environmentVariable("SINERTEGIA_API_BASE_URL"))
    .orElse("https://sinertegia-launch-staging.up.railway.app/api/v1/")
    .map { it.trim() }
    .get()

// Validaciones generales de la URL.
require(sinertegiaApiUrl.endsWith("/api/v1/")) {
    "API base URL debe terminar en /api/v1/"
}

require(
    sinertegiaApiUrl.startsWith("https://") ||
        sinertegiaApiUrl.startsWith("http://10.0.2.2:")
) {
    "API URL debe ser HTTPS excepto emulador local"
}

android {
    namespace = "com.example.proyecto9no"

    compileSdk {
        version = release(37)
    }

    defaultConfig {
        applicationId = "com.example.proyecto9no"

        minSdk = 24
        targetSdk = 37

        versionCode = 1
        versionName = "1.0"

        // Dirección de la API disponible desde Kotlin.
        buildConfigField(
            "String",
            "API_BASE_URL",
            "\"${sinertegiaApiUrl.replace("\\", "\\\\").replace("\"", "\\\"")}\""
        )

        testInstrumentationRunner =
            "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        debug {
            // Permite usar la API local del emulador.
            isDebuggable = true
        }

        release {
            // Mantener la configuración original de Release.
            optimization {
                enable = false
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    buildFeatures {
        buildConfig = true
        compose = true
    }
}

// La protección HTTPS se comprueba al construir Release.
val verificarHttpsRelease = tasks.register("verificarHttpsRelease") {
    inputs.property("apiBaseUrl", sinertegiaApiUrl)

    doLast {
        val apiUrl = inputs.properties["apiBaseUrl"] as String

        require(apiUrl.startsWith("https://")) {
            "Release requiere API HTTPS. Configura SINERTEGIA_API_BASE_URL con una URL HTTPS válida."
        }
    }
}

// Vincular la validación al proceso de compilación Release.
tasks.matching {
    it.name == "preReleaseBuild"
}.configureEach {
    dependsOn(verificarHttpsRelease)
}

dependencies {
    implementation(platform(libs.androidx.compose.bom))

    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)

    // Navegación y ViewModel.
    implementation("androidx.navigation:navigation-compose:2.8.5")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")

    // Almacenamiento seguro.
    implementation("androidx.security:security-crypto:1.1.0-alpha06")

    // Iconos.
    implementation("androidx.compose.material:material-icons-extended")

    // Comunicación con NestJS.
    implementation("com.squareup.retrofit2:retrofit:2.11.0")
    implementation("com.squareup.retrofit2:converter-gson:2.11.0")

    // Cliente HTTP.
    implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")

    // Pruebas.
    testImplementation(libs.junit)
    testImplementation("com.squareup.okhttp3:mockwebserver:4.12.0")

    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.junit)

    // Herramientas de depuración.
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    debugImplementation(libs.androidx.compose.ui.tooling)
}
