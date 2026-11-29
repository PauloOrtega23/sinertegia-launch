package com.example.proyecto9no.data.repository

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.example.proyecto9no.data.model.ClientSessionCredentials

data class StoredClientSession(
    val credentials: ClientSessionCredentials,
    val userEmail: String?,
    val userName: String?
)

interface ClientSessionStore {
    val secureStorageAvailable: Boolean
    fun loadSession(): StoredClientSession?
    fun saveSession(session: StoredClientSession): Boolean
    fun clearSession(): Boolean
}

/** Almacenamiento cifrado. Nunca cae a SharedPreferences de texto plano. */
class SessionManager(context: Context) : ClientSessionStore {
    private val prefs: SharedPreferences? = runCatching {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "sinertegia_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    }.getOrNull()

    override val secureStorageAvailable: Boolean get() = prefs != null

    companion object {
        private const val KEY_ACCESS_TOKEN = "auth_token"
        private const val KEY_REFRESH_TOKEN = "refresh_token"
        private const val KEY_ACCESS_EXPIRES_AT = "access_expires_at"
        private const val KEY_REFRESH_EXPIRES_AT = "refresh_expires_at"
        private const val KEY_USER_EMAIL = "user_email"
        private const val KEY_USER_NAME = "user_name"
    }

    override fun loadSession(): StoredClientSession? {
        val securePrefs = prefs ?: return null
        return runCatching {
            val accessToken = securePrefs.getString(KEY_ACCESS_TOKEN, null)
                ?.takeIf(String::isNotBlank) ?: return null
            val refreshToken = securePrefs.getString(KEY_REFRESH_TOKEN, null)
                ?.takeIf(String::isNotBlank) ?: return null
            val accessExpiresAt = securePrefs.getLong(KEY_ACCESS_EXPIRES_AT, 0L)
            val refreshExpiresAt = securePrefs.getLong(KEY_REFRESH_EXPIRES_AT, 0L)
            if (refreshExpiresAt <= System.currentTimeMillis()) {
                clearSession()
                return null
            }
            StoredClientSession(
                credentials = ClientSessionCredentials(
                    accessToken = accessToken,
                    refreshToken = refreshToken,
                    accessTokenExpiresAtEpochMs = accessExpiresAt,
                    refreshTokenExpiresAtEpochMs = refreshExpiresAt
                ),
                userEmail = securePrefs.getString(KEY_USER_EMAIL, null),
                userName = securePrefs.getString(KEY_USER_NAME, null)
            )
        }.getOrNull()
    }

    override fun saveSession(session: StoredClientSession): Boolean {
        val securePrefs = prefs ?: return false
        return runCatching {
            securePrefs.edit()
                .putString(KEY_ACCESS_TOKEN, session.credentials.accessToken)
                .putString(KEY_REFRESH_TOKEN, session.credentials.refreshToken)
                .putLong(
                    KEY_ACCESS_EXPIRES_AT,
                    session.credentials.accessTokenExpiresAtEpochMs
                )
                .putLong(
                    KEY_REFRESH_EXPIRES_AT,
                    session.credentials.refreshTokenExpiresAtEpochMs
                )
                .putString(KEY_USER_EMAIL, session.userEmail)
                .putString(KEY_USER_NAME, session.userName)
                .commit()
        }.getOrDefault(false)
    }

    val authToken: String? get() = loadSession()?.credentials?.accessToken
    val refreshToken: String? get() = loadSession()?.credentials?.refreshToken
    val userEmail: String? get() = loadSession()?.userEmail
    val userName: String? get() = loadSession()?.userName

    fun hasRecoverableSession(): Boolean = loadSession() != null

    override fun clearSession(): Boolean = runCatching {
        prefs?.edit()?.clear()?.commit() ?: true
    }.getOrDefault(false)
}
