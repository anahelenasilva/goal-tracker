package com.anahelena.goaltracker.watch

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine

/**
 * Sends the queue to the Pi. It asks for Wi-Fi first: at home the watch joins it and the
 * entries go out; at the gym there is no known Wi-Fi, the request times out and WorkManager
 * runs the job again later. Start it with [SyncWorker.enqueue].
 */
class SyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val store = applicationContext.goalStore
        val queue = EntryQueue(store)
        if (queue.entries().isEmpty()) return Result.success()

        val wifi = requestWifi(applicationContext) ?: return Result.retry()
        return try {
            val report = syncQueue(queue, HttpGoalApi(store.serverUrl(), wifi.network))
            report.note()?.let { queue.setNote(it) }
            if (report.waiting > 0) Result.retry() else Result.success()
        } catch (e: IOException) {
            Result.retry()
        } finally {
            wifi.release()
            applicationContext.refreshTile()
        }
    }

    companion object {
        private const val WORK_NAME = "sync"

        /** Runs a sync now if the watch has any network, and replaces a sync waiting to retry. */
        fun enqueue(context: Context) {
            val request = OneTimeWorkRequestBuilder<SyncWorker>()
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.LINEAR, 10, TimeUnit.MINUTES)
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork(WORK_NAME, ExistingWorkPolicy.REPLACE, request)
        }
    }
}

/** A Wi-Fi network the system brought up for us. Call [release] so the radio can go back to sleep. */
private class WifiLease(
    val network: Network,
    private val connectivity: ConnectivityManager,
    private val callback: ConnectivityManager.NetworkCallback,
) {
    fun release() = connectivity.unregisterNetworkCallback(callback)
}

private const val WIFI_TIMEOUT_MS = 30_000

/** Asks Wear OS for Wi-Fi instead of the phone's Bluetooth proxy. Returns null when none comes up in time. */
private suspend fun requestWifi(context: Context): WifiLease? = suspendCancellableCoroutine { cont ->
    val connectivity = context.getSystemService(ConnectivityManager::class.java)
    val request = NetworkRequest.Builder()
        .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
        .build()
    val callback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            if (cont.isActive) cont.resume(WifiLease(network, connectivity, this))
        }

        override fun onUnavailable() {
            // Each gym retry registers a new callback, and an app may hold only 100.
            // runCatching: the system may have released the timed-out request already.
            runCatching { connectivity.unregisterNetworkCallback(this) }
            if (cont.isActive) cont.resume(null)
        }
    }
    connectivity.requestNetwork(request, callback, WIFI_TIMEOUT_MS)
    cont.invokeOnCancellation { connectivity.unregisterNetworkCallback(callback) }
}
