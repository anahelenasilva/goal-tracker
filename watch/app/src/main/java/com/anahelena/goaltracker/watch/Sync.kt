package com.anahelena.goaltracker.watch

/** The two calls the watch makes to the goal tracker API. HttpGoalApi is the real one. */
interface GoalApi {
    /** `GET /goals`, as goal type to goal id. */
    suspend fun goalIds(): Map<GoalType, String>

    /** `POST /goals/:id/entries`. Returns the HTTP status. */
    suspend fun postEntry(goalId: String, minutes: Int?, createdAt: String): Int
}

data class SyncReport(val sent: Int, val alreadyLogged: List<GoalType>, val waiting: Int) {
    /** What the tile says after this sync, or null when there is nothing new to say. */
    fun note(): String? = when {
        alreadyLogged.isNotEmpty() ->
            alreadyLogged.distinct().joinToString(" and ") { it.label } + " already logged today"
        sent > 0 -> "Synced $sent"
        else -> null
    }
}

private const val CREATED = 201
private const val CONFLICT = 409 // the API allows one entry per goal per day

/**
 * Sends every queued entry. 201 and 409 drop the entry: the API has an entry for that day
 * either way. Any other status keeps it for the next run. An IOException from [api] stops the
 * run and reaches the caller, and the entries not sent yet stay queued.
 */
suspend fun syncQueue(queue: EntryQueue, api: GoalApi): SyncReport {
    val entries = queue.entries()
    if (entries.isEmpty()) return SyncReport(0, emptyList(), 0)

    val goalIds = api.goalIds()
    var sent = 0
    val alreadyLogged = mutableListOf<GoalType>()
    for (entry in entries) {
        val goalId = goalIds[entry.goal] ?: continue
        when (api.postEntry(goalId, entry.minutes, entry.createdAt)) {
            CREATED -> {
                queue.remove(entry.id)
                sent++
            }
            CONFLICT -> {
                queue.remove(entry.id)
                alreadyLogged += entry.goal
            }
        }
    }
    return SyncReport(sent, alreadyLogged, queue.entries().size)
}
