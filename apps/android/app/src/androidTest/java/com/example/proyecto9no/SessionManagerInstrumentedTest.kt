package com.example.proyecto9no

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.example.proyecto9no.data.model.ClientSessionCredentials
import com.example.proyecto9no.data.repository.SessionManager
import com.example.proyecto9no.data.repository.StoredClientSession
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class SessionManagerInstrumentedTest {
    @Test
    fun encryptedSessionSurvivesManagerRecreationAndCanBeCleared() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val first = SessionManager(context)
        first.clearSession()
        assertTrue(first.secureStorageAvailable)

        val expires = System.currentTimeMillis() + 86_400_000
        assertTrue(first.saveSession(StoredClientSession(
            credentials = ClientSessionCredentials(
                accessToken = "instrumented-access",
                refreshToken = "instrumented-refresh",
                accessTokenExpiresAtEpochMs = expires - 60_000,
                refreshTokenExpiresAtEpochMs = expires
            ),
            userEmail = "qa-instrumented@example.test",
            userName = "QA Instrumented"
        )))

        val restored = SessionManager(context).loadSession()
        assertEquals("instrumented-access", restored?.credentials?.accessToken)
        assertEquals("instrumented-refresh", restored?.credentials?.refreshToken)
        assertEquals("QA Instrumented", restored?.userName)

        assertTrue(SessionManager(context).clearSession())
        assertNull(SessionManager(context).loadSession())
    }
}
