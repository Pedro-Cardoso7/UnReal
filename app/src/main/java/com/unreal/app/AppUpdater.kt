package com.unreal.app

import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.SystemClock
import android.util.Log
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Checks GitHub Releases of [repo] ("owner/name") for a newer APK, asks the user,
 * downloads it into the cache and hands it to the system package installer.
 * Does nothing when [repo] is blank (e.g. local builds without a configured repo).
 */
class AppUpdater(
    private val activity: Activity,
    private val repo: String,
    private val currentVersionCode: Int,
) {
    private data class Release(val tag: String, val apkUrl: String)

    private val executor = Executors.newSingleThreadExecutor()
    private var lastCheckAt = 0L
    private var dialogShowing = false

    /** Safe to call on every resume: runs at most once per [MIN_CHECK_INTERVAL_MS]. */
    fun checkAsync() {
        if (repo.isBlank() || dialogShowing) return
        val now = SystemClock.elapsedRealtime()
        if (lastCheckAt != 0L && now - lastCheckAt < MIN_CHECK_INTERVAL_MS) return
        lastCheckAt = now
        executor.execute {
            val release = try {
                fetchLatest()
            } catch (e: Exception) {
                Log.w(TAG, "Update check failed", e)
                null
            }
            if (release != null && UpdateCheck.isNewer(release.tag, currentVersionCode)) {
                activity.runOnUiThread { prompt(release) }
            }
        }
    }

    /**
     * Reads the latest tag from the redirect of the public releases page instead of the
     * GitHub API: the API allows only 60 unauthenticated requests per hour per IP, shared by
     * every device on the same network.
     */
    private fun fetchLatest(): Release? {
        val conn = open("https://github.com/$repo/releases/latest")
        conn.instanceFollowRedirects = false
        try {
            if (conn.responseCode !in 300..399) return null
            val tag = UpdateCheck.tagFromRedirect(conn.getHeaderField("Location")) ?: return null
            return Release(tag, UpdateCheck.apkUrl(repo, tag))
        } finally {
            conn.disconnect()
        }
    }

    private fun prompt(release: Release) {
        if (activity.isFinishing || activity.isDestroyed || dialogShowing) return
        dialogShowing = true
        AlertDialog.Builder(activity)
            .setTitle("Update available")
            .setMessage("UnReal ${release.tag} is available. Download and install it now?")
            .setPositiveButton("Update") { _, _ -> download(release) }
            .setNegativeButton("Later", null)
            .setOnDismissListener { dialogShowing = false }
            .show()
    }

    private fun download(release: Release) {
        toast("Downloading update…")
        executor.execute {
            try {
                val dir = File(activity.cacheDir, UPDATE_DIR).apply { mkdirs() }
                val file = File(dir, "UnReal-update.apk")
                val conn = open(release.apkUrl)
                try {
                    if (conn.responseCode != HttpURLConnection.HTTP_OK) {
                        throw IllegalStateException("HTTP ${conn.responseCode}")
                    }
                    conn.inputStream.use { input -> file.outputStream().use { input.copyTo(it) } }
                } finally {
                    conn.disconnect()
                }
                activity.runOnUiThread { install(file) }
            } catch (e: Exception) {
                Log.w(TAG, "Update download failed", e)
                activity.runOnUiThread { toast("Update download failed") }
            }
        }
    }

    private fun install(file: File) {
        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.updates", file)
        val intent = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            activity.startActivity(intent)
        } catch (e: ActivityNotFoundException) {
            toast("No installer available")
        }
    }

    private fun open(url: String): HttpURLConnection =
        (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000
            readTimeout = 30_000
            instanceFollowRedirects = true
            setRequestProperty("User-Agent", "UnReal-updater")
        }

    private fun toast(message: String) {
        Toast.makeText(activity, message, Toast.LENGTH_SHORT).show()
    }

    private companion object {
        const val TAG = "UnRealUpdater"
        const val UPDATE_DIR = "updates"
        const val MIN_CHECK_INTERVAL_MS = 10 * 60 * 1000L
    }
}
