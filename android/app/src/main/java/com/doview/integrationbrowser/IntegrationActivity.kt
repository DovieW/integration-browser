package com.doview.integrationbrowser

import android.content.pm.PackageManager
import android.os.Bundle
import android.os.IBinder
import androidx.activity.ComponentActivity

/** One foreground request from one registered owner. No URL or external deep link routing. */
abstract class IntegrationActivity : ComponentActivity() {
    protected abstract val owner: String
    protected abstract fun launch(channel: IBinder, restored: Boolean)
    private var channel: IBinder? = null
    private val death = IBinder.DeathRecipient { runOnUiThread { finish() } }

    final override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val caller = callingPackage
        if (caller != owner || packageManager.checkSignatures(packageName, caller) != PackageManager.SIGNATURE_MATCH ||
            intent.flags and android.content.Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return finish()
        val link = intent.extras?.getBinder("channel") ?: return finish()
        if (runCatching { link.linkToDeath(death, 0) }.isFailure) return finish()
        channel = link
        launch(link, savedInstanceState != null)
    }

    override fun onDestroy() {
        runCatching { channel?.unlinkToDeath(death, 0) }
        super.onDestroy()
    }
}
