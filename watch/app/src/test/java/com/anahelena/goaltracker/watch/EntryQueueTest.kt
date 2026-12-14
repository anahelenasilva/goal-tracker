package com.anahelena.goaltracker.watch

import java.time.LocalDate
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Rule
import org.junit.Test

class EntryQueueTest {
    @get:Rule
    val testQueue = TestQueue()

    private val exercise = QueuedEntry("a", GoalType.EXERCISE, null, "2026-12-13T18:01:02.123Z")
    private val treadmill = QueuedEntry("b", GoalType.TREADMILL, 25, "2026-12-13T18:30:00Z")

    @Test
    fun `entries come back in the order they were added, with value and tap time`() = runBlocking {
        testQueue.queue.add(exercise)
        testQueue.queue.add(treadmill)

        assertEquals(listOf(exercise, treadmill), testQueue.queue.entries())
    }

    @Test
    fun `remove drops only the entry with that id`() = runBlocking {
        testQueue.queue.add(exercise)
        testQueue.queue.add(treadmill)

        testQueue.queue.remove("a")

        assertEquals(listOf(treadmill), testQueue.queue.entries())
    }

    @Test
    fun `a note set on an earlier day is not shown`() = runBlocking {
        testQueue.queue.setNote("Exercise already logged today", LocalDate.of(2026, 12, 13))

        assertNull(testQueue.queue.note(LocalDate.of(2026, 12, 14)))
    }
}
