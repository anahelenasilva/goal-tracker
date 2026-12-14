package com.anahelena.goaltracker.watch

import androidx.concurrent.futures.SuspendToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DeviceParametersBuilders.DeviceParameters
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders.Clickable
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material.Chip
import androidx.wear.protolayout.material.ChipColors
import androidx.wear.protolayout.material.Text
import androidx.wear.protolayout.material.Typography
import androidx.wear.protolayout.material.layouts.PrimaryLayout
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import java.time.Duration
import java.time.ZonedDateTime

private const val RESOURCES_VERSION = "1"

/**
 * The tile. Both buttons open LogActivity: "Exercise done" with the exercise extra, which
 * queues the entry and closes at once, and "Treadmill" with no extra, which shows the
 * minutes picker. The top line says how many entries wait for Wi-Fi. LogActivity and
 * SyncWorker call [refreshTile] after they change the queue.
 */
class GoalTileService : TileService() {
    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
        SuspendToFutureAdapter.launchFuture {
            val queue = EntryQueue(goalStore)
            val waiting = queue.entries().size
            val status = if (waiting > 0) "$waiting waiting to sync" else queue.note() ?: "All synced"
            TileBuilders.Tile.Builder()
                .setResourcesVersion(RESOURCES_VERSION)
                // Ask again at midnight, when a note from the day before stops showing.
                .setFreshnessIntervalMillis(millisUntilMidnight())
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(layout(requestParams.deviceConfiguration, status)))
                .build()
        }

    override fun onTileResourcesRequest(requestParams: RequestBuilders.ResourcesRequest): ListenableFuture<ResourceBuilders.Resources> =
        SuspendToFutureAdapter.launchFuture {
            ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build()
        }

    private fun layout(device: DeviceParameters, status: String): LayoutElementBuilders.LayoutElement {
        val buttons = LayoutElementBuilders.Column.Builder()
            .addContent(chip(device, "exercise", "Exercise done", GoalType.EXERCISE))
            .addContent(LayoutElementBuilders.Spacer.Builder().setHeight(dp(6f)).build())
            .addContent(chip(device, "treadmill", "Treadmill", null))
            .build()

        return PrimaryLayout.Builder(device)
            // The status is the primary label: on the Galaxy Watch8 the two chips fill the
            // content area, and text under them (or as the secondary label) is clipped.
            .setPrimaryLabelTextContent(text(status, Typography.TYPOGRAPHY_CAPTION1))
            .setContent(buttons)
            .build()
    }

    /** A button that opens LogActivity, with [quickLog] as the EXTRA_QUICK_LOG extra when set. */
    private fun chip(device: DeviceParameters, id: String, label: String, quickLog: GoalType?): LayoutElementBuilders.LayoutElement {
        val activity = ActionBuilders.AndroidActivity.Builder()
            .setPackageName(packageName)
            .setClassName(LogActivity::class.java.name)
        if (quickLog != null) {
            activity.addKeyToExtraMapping(
                LogActivity.EXTRA_QUICK_LOG,
                ActionBuilders.AndroidStringExtra.Builder().setValue(quickLog.name).build(),
            )
        }
        val clickable = Clickable.Builder()
            .setId(id)
            .setOnClick(ActionBuilders.LaunchAction.Builder().setAndroidActivity(activity.build()).build())
            .build()
        return Chip.Builder(this, clickable, device)
            .setPrimaryLabelContent(label)
            .setChipColors(ChipColors(WebsiteColors.BLUE_600.toInt(), WebsiteColors.WHITE.toInt()))
            .build()
    }

    private fun text(value: String, typography: Int) =
        Text.Builder(this, value).setTypography(typography).setColor(argb(WebsiteColors.GRAY_400.toInt())).build()
}

private fun millisUntilMidnight(): Long {
    val now = ZonedDateTime.now()
    return Duration.between(now, now.toLocalDate().plusDays(1).atStartOfDay(now.zone)).toMillis()
}

/** Asks Wear OS to call [GoalTileService.onTileRequest] again so the status line is current. */
fun android.content.Context.refreshTile() {
    TileService.getUpdater(this).requestUpdate(GoalTileService::class.java)
}
