package com.anahelena.goaltracker.watch

import android.app.RemoteInput
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.lifecycle.lifecycleScope
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.Colors
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import androidx.wear.input.RemoteInputIntentHelper
import kotlinx.coroutines.launch

/**
 * Opened from the tile or the app list. With EXTRA_QUICK_LOG it queues that goal and closes
 * without showing anything. Without it, it shows an "Exercise done" button, the Treadmill
 * minutes picker and the server URL setting.
 */
class LogActivity : ComponentActivity() {
    private val serverUrl = mutableStateOf(DEFAULT_SERVER_URL)
    private val waiting = mutableIntStateOf(0)

    private val serverInput = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val typed = result.data?.let { RemoteInput.getResultsFromIntent(it) }?.getCharSequence(KEY_SERVER)?.toString()
        if (!typed.isNullOrBlank()) {
            lifecycleScope.launch {
                goalStore.setServerUrl(typed)
                serverUrl.value = goalStore.serverUrl()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val quickLog = intent.getStringExtra(EXTRA_QUICK_LOG)?.let { name -> GoalType.entries.firstOrNull { it.name == name } }
        if (quickLog != null) {
            if (savedInstanceState == null) log(QueuedEntry.now(quickLog)) else finish()
            return
        }

        lifecycleScope.launch {
            serverUrl.value = goalStore.serverUrl()
            waiting.intValue = EntryQueue(goalStore).entries().size
            // Opening the app at home is also a way to send what the gym left behind.
            if (waiting.intValue > 0) SyncWorker.enqueue(this@LogActivity)
        }
        setContent {
            MaterialTheme(colors = websiteTheme) {
                GoalsScreen(
                    serverUrl = serverUrl.value,
                    waiting = waiting.intValue,
                    onExercise = { log(QueuedEntry.now(GoalType.EXERCISE)) },
                    onLog = { minutes -> log(QueuedEntry.now(GoalType.TREADMILL, minutes)) },
                    onEditServer = ::editServer,
                )
            }
        }
    }

    private fun log(entry: QueuedEntry) {
        lifecycleScope.launch {
            val queue = EntryQueue(goalStore)
            queue.add(entry)
            queue.setNote("${entry.goal.label} saved")
            SyncWorker.enqueue(this@LogActivity)
            refreshTile()
            Toast.makeText(this@LogActivity, "${entry.goal.label} saved", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    private fun editServer() {
        val intent = RemoteInputIntentHelper.createActionRemoteInputIntent()
        RemoteInputIntentHelper.putRemoteInputsExtra(
            intent,
            listOf(RemoteInput.Builder(KEY_SERVER).setLabel("Server URL").build()),
        )
        serverInput.launch(intent)
    }

    companion object {
        /** A [GoalType] name. The tile's "Exercise done" button sets it to EXERCISE. */
        const val EXTRA_QUICK_LOG = "quick_log"
        private const val KEY_SERVER = "server_url"
    }
}

private const val MINUTES_STEP = 5
private const val MAX_MINUTES = 180

/** Primary chips and buttons take the website's blue, secondary ones its gray-800. */
private val websiteTheme = Colors(
    primary = Color(WebsiteColors.BLUE_600),
    onPrimary = Color(WebsiteColors.WHITE),
    background = Color(WebsiteColors.GRAY_950),
    onBackground = Color(WebsiteColors.WHITE),
    surface = Color(WebsiteColors.GRAY_800),
    onSurface = Color(WebsiteColors.WHITE),
    onSurfaceVariant = Color(WebsiteColors.GRAY_400),
)

@Composable
private fun GoalsScreen(
    serverUrl: String,
    waiting: Int,
    onExercise: () -> Unit,
    onLog: (Int) -> Unit,
    onEditServer: () -> Unit,
) {
    var minutes by rememberSaveable { mutableIntStateOf(30) }
    val stepColors = ButtonDefaults.secondaryButtonColors()
    ScalingLazyColumn(
        modifier = Modifier.fillMaxSize().background(MaterialTheme.colors.background),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        item { Chip(onClick = onExercise, label = { Text("Exercise done") }) }
        item { Text("Treadmill", modifier = Modifier.padding(top = 8.dp)) }
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Button(onClick = { minutes = (minutes - MINUTES_STEP).coerceAtLeast(MINUTES_STEP) }, colors = stepColors) { Text("-") }
                Text("$minutes min", modifier = Modifier.padding(horizontal = 8.dp))
                Button(onClick = { minutes = (minutes + MINUTES_STEP).coerceAtMost(MAX_MINUTES) }, colors = stepColors) { Text("+") }
            }
        }
        item { Chip(onClick = { onLog(minutes) }, label = { Text("Log $minutes min") }) }
        if (waiting > 0) {
            item { Text("$waiting waiting to sync", color = MaterialTheme.colors.onSurfaceVariant) }
        }
        item {
            Chip(
                onClick = onEditServer,
                label = { Text("Server") },
                secondaryLabel = { Text(serverUrl) },
                colors = ChipDefaults.secondaryChipColors(secondaryContentColor = MaterialTheme.colors.onSurfaceVariant),
            )
        }
    }
}
