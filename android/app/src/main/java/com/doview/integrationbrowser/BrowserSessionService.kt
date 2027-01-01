package com.doview.integrationbrowser

import android.app.*
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import androidx.compose.runtime.mutableLongStateOf

/** Protect the existing Gecko runtime. Never refresh pages or restart a lost session. */
class BrowserSessionService : Service() {
    companion object {
        private const val CHANNEL = "browser-session"
        private const val DURATION = 5 * 60 * 60 * 1000L
        internal val until = mutableLongStateOf(0L)

        fun enabled(context: Context) =
            context.getSharedPreferences("browser", MODE_PRIVATE).getBoolean("keepSession", true)

        fun setEnabled(context: Context, value: Boolean) {
            context.getSharedPreferences("browser", MODE_PRIVATE).edit().putBoolean("keepSession", value).apply()
            if (!value) stop(context)
        }

        fun keep(context: Context) {
            if (!enabled(context)) return
            // The owner calls this while the verified workflow is still in front.
            // A platform restriction must never prevent the desktop handoff.
            runCatching { context.startForegroundService(Intent(context, BrowserSessionService::class.java)) }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, BrowserSessionService::class.java))
        }
    }

    private val stopAction by lazy {
        PendingIntent.getBroadcast(this, 0, Intent(this, StopSession::class.java), PendingIntent.FLAG_IMMUTABLE)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(CHANNEL, "Work browser", NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, Intent(this, Dashboard::class.java), PendingIntent.FLAG_IMMUTABLE)
        val notification = Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_session)
            .setContentTitle("Work browser is available")
            .setContentText("Keeping the browser open for repeat desktop launches.")
            .setContentIntent(open)
            .setOnlyAlertOnce(true)
            .setOngoing(true)
            .addAction(Notification.Action.Builder(null, "Stop", stopAction).build())
            .build()
        try {
            startForeground(1, notification)
            if (!enabled(this)) {
                stopSelf()
                return START_NOT_STICKY
            }
            val deadline = SystemClock.elapsedRealtime() + DURATION
            // One non-waking timer. Reusing the action replaces the previous deadline.
            getSystemService(AlarmManager::class.java).set(AlarmManager.ELAPSED_REALTIME, deadline, stopAction)
            until.longValue = deadline
        } catch (_: RuntimeException) {
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        until.longValue = 0L
        getSystemService(AlarmManager::class.java).cancel(stopAction)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?) = null
}

class StopSession : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) = BrowserSessionService.stop(context)
}
