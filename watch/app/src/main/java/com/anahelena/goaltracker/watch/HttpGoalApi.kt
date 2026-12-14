package com.anahelena.goaltracker.watch

import android.net.Network
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/** The Pi's LAN address. network_security_config.xml allows cleartext HTTP to this host only. */
const val DEFAULT_SERVER_URL = "http://192.168.15.10:3005"

private val SERVER_URL = stringPreferencesKey("server_url")

suspend fun DataStore<Preferences>.serverUrl(): String = data.first()[SERVER_URL] ?: DEFAULT_SERVER_URL

suspend fun DataStore<Preferences>.setServerUrl(url: String) {
    edit { it[SERVER_URL] = url.trim().trimEnd('/') }
}

/** Calls the goal tracker API over [network], the Wi-Fi network SyncWorker asked for. */
class HttpGoalApi(private val baseUrl: String, private val network: Network) : GoalApi {
    override suspend fun goalIds(): Map<GoalType, String> = withContext(Dispatchers.IO) {
        val conn = open("/goals")
        try {
            if (conn.responseCode != 200) throw IOException("GET /goals returned ${conn.responseCode}")
            val goals = JSONArray(conn.inputStream.bufferedReader().use { it.readText() })
            buildMap {
                for (i in 0 until goals.length()) {
                    val goal = goals.getJSONObject(i)
                    val type = GoalType.entries.firstOrNull { it.apiType == goal.optString("type") } ?: continue
                    put(type, goal.getString("id"))
                }
            }
        } catch (e: JSONException) {
            // A wrong server URL can answer 200 with a web page. SyncWorker retries an IOException.
            throw IOException("GET /goals did not return goals JSON", e)
        } finally {
            conn.disconnect()
        }
    }

    override suspend fun postEntry(goalId: String, minutes: Int?, createdAt: String): Int =
        withContext(Dispatchers.IO) {
            val body = JSONObject().put("createdAt", createdAt)
            if (minutes != null) body.put("value", minutes)
            val conn = open("/goals/$goalId/entries")
            try {
                conn.requestMethod = "POST"
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json")
                conn.outputStream.use { it.write(body.toString().toByteArray()) }
                conn.responseCode
            } finally {
                conn.disconnect()
            }
        }

    private fun open(path: String): HttpURLConnection =
        (network.openConnection(URL(baseUrl + path)) as HttpURLConnection).apply {
            connectTimeout = 10_000
            readTimeout = 10_000
        }
}
