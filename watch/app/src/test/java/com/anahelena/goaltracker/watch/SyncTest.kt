package com.anahelena.goaltracker.watch

import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Rule
import org.junit.Test

class SyncTest {
    @get:Rule
    val testQueue = TestQueue()

    private val exercise = QueuedEntry("a", GoalType.EXERCISE, null, "2026-12-13T18:01:02.123Z")
    private val treadmill = QueuedEntry("b", GoalType.TREADMILL, 25, "2026-12-13T18:30:00Z")

    /** Answers each POST with the next status in [statuses] and records what was sent. */
    private class FakeApi(vararg statuses: Int) : GoalApi {
        private val replies = ArrayDeque(statuses.toList())
        val posts = mutableListOf<Triple<String, Int?, String>>()
        var goalsError: IOException? = null

        override suspend fun goalIds(): Map<GoalType, String> {
            goalsError?.let { throw it }
            return mapOf(GoalType.EXERCISE to "exercise-id", GoalType.TREADMILL to "treadmill-id")
        }

        override suspend fun postEntry(goalId: String, minutes: Int?, createdAt: String): Int {
            posts += Triple(goalId, minutes, createdAt)
            return replies.removeFirst()
        }
    }

    @Test
    fun `posts each entry to its goal with the minutes and the tap time`() = runBlocking {
        testQueue.queue.add(exercise)
        testQueue.queue.add(treadmill)
        val api = FakeApi(201, 201)

        syncQueue(testQueue.queue, api)

        assertEquals(
            listOf(
                Triple("exercise-id", null, "2026-12-13T18:01:02.123Z"),
                Triple("treadmill-id", 25, "2026-12-13T18:30:00Z"),
            ),
            api.posts,
        )
    }

    @Test
    fun `201 drops the entry from the queue`() = runBlocking {
        testQueue.queue.add(exercise)

        val report = syncQueue(testQueue.queue, FakeApi(201))

        assertEquals(emptyList<QueuedEntry>(), testQueue.queue.entries())
        assertEquals(SyncReport(sent = 1, alreadyLogged = emptyList(), waiting = 0), report)
    }

    @Test
    fun `409 drops the entry and reports the goal as already logged today`() = runBlocking {
        testQueue.queue.add(exercise)

        val report = syncQueue(testQueue.queue, FakeApi(409))

        assertEquals(emptyList<QueuedEntry>(), testQueue.queue.entries())
        assertEquals(listOf(GoalType.EXERCISE), report.alreadyLogged)
        assertEquals("Exercise already logged today", report.note())
    }

    @Test
    fun `any other status keeps the entry for the next sync`() = runBlocking {
        testQueue.queue.add(exercise)
        testQueue.queue.add(treadmill)

        val report = syncQueue(testQueue.queue, FakeApi(500, 201))

        assertEquals(listOf(exercise), testQueue.queue.entries())
        assertEquals(1, report.waiting)
    }

    @Test
    fun `a network error keeps every entry and reaches the caller`() {
        runBlocking { testQueue.queue.add(exercise) }
        val api = FakeApi().apply { goalsError = IOException("no route to host") }

        assertThrows(IOException::class.java) { runBlocking { syncQueue(testQueue.queue, api) } }
        assertEquals(listOf(exercise), runBlocking { testQueue.queue.entries() })
    }
}
