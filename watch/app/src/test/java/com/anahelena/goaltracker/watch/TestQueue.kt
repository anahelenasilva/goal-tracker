package com.anahelena.goaltracker.watch

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import org.junit.rules.ExternalResource
import org.junit.rules.TemporaryFolder

/** A JUnit rule that gives each test an [EntryQueue] backed by a real DataStore file in a temp folder. */
class TestQueue : ExternalResource() {
    private val folder = TemporaryFolder()
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    lateinit var queue: EntryQueue

    override fun before() {
        folder.create()
        val store = PreferenceDataStoreFactory.create(scope = scope) {
            File(folder.root, "queue.preferences_pb")
        }
        queue = EntryQueue(store)
    }

    override fun after() {
        scope.cancel()
        folder.delete()
    }
}
