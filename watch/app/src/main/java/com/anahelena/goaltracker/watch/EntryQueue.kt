package com.anahelena.goaltracker.watch

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID
import kotlinx.coroutines.flow.first

/** The app's one DataStore file: the entry queue, the last sync note and the server URL. */
val Context.goalStore: DataStore<Preferences> by preferencesDataStore("goal_tracker")

/** The two daily goals the watch logs. [apiType] matches `Goal.type` from `GET /goals`. */
enum class GoalType(val apiType: String, val label: String) {
    EXERCISE("exercise", "Exercise"),
    TREADMILL("treadmill", "Treadmill"),
}

/** One tap, waiting to be sent. [createdAt] is the tap time, so a gym entry keeps its gym time. */
data class QueuedEntry(
    val id: String,
    val goal: GoalType,
    val minutes: Int?,
    val createdAt: String,
) {
    companion object {
        fun now(goal: GoalType, minutes: Int? = null) = QueuedEntry(
            id = UUID.randomUUID().toString(),
            goal = goal,
            minutes = minutes,
            createdAt = Instant.now().truncatedTo(ChronoUnit.MILLIS).toString(),
        )
    }
}

/**
 * Taps that have not reached the API yet. The tile and LogActivity call [add], SyncWorker
 * reads [entries] and calls [remove] once the API has the entry. Each change is one atomic
 * DataStore edit, so a tap during a sync is never lost.
 */
class EntryQueue(private val store: DataStore<Preferences>) {
    suspend fun add(entry: QueuedEntry) {
        store.edit { it[QUEUE] = encode(decode(it[QUEUE]) + entry) }
    }

    suspend fun entries(): List<QueuedEntry> = decode(store.data.first()[QUEUE])

    suspend fun remove(id: String) {
        store.edit { prefs -> prefs[QUEUE] = encode(decode(prefs[QUEUE]).filterNot { it.id == id }) }
    }

    /**
     * The line the tile shows when nothing is waiting, such as "Exercise already logged today".
     * Null once [today] is past the day the note was set, so "today" never shows a day late.
     */
    suspend fun note(today: LocalDate = LocalDate.now()): String? {
        val prefs = store.data.first()
        return prefs[NOTE]?.takeIf { prefs[NOTE_DAY] == today.toString() }
    }

    suspend fun setNote(note: String, today: LocalDate = LocalDate.now()) {
        store.edit {
            it[NOTE] = note
            it[NOTE_DAY] = today.toString()
        }
    }

    private companion object {
        val QUEUE = stringPreferencesKey("queue")
        val NOTE = stringPreferencesKey("note")
        val NOTE_DAY = stringPreferencesKey("note_day")

        // One entry per line: id,goal,minutes,createdAt. No field can hold a comma or a newline.
        fun encode(entries: List<QueuedEntry>): String = entries.joinToString("\n") {
            "${it.id},${it.goal.name},${it.minutes ?: ""},${it.createdAt}"
        }

        fun decode(text: String?): List<QueuedEntry> = text.orEmpty().lines()
            .filter { it.isNotBlank() }
            .map { line ->
                val (id, goal, minutes, createdAt) = line.split(",")
                QueuedEntry(id, GoalType.valueOf(goal), minutes.toIntOrNull(), createdAt)
            }
    }
}
