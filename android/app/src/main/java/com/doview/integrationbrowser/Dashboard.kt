package com.doview.integrationbrowser

import android.os.Bundle
import android.os.SystemClock
import android.text.format.DateFormat
import androidx.compose.runtime.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

class Dashboard : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = Color(0xff78ebce))) {
                Surface(Modifier.fillMaxSize()) {
                    Column(Modifier.safeDrawingPadding().verticalScroll(rememberScrollState()).padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                        Text("Integration Browser", style = MaterialTheme.typography.headlineMedium)
                        Card(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(if (BuildConfig.HAS_WORK) "Reminenow" else "No integrations installed",
                                    style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
                                Text(when {
                                    !BuildConfig.HAS_WORK -> "This build has no registered workflows."
                                    BuildConfig.PORTAL_HOST == "portal.invalid" -> "Test build · Work portal unconfigured"
                                    else -> "Choose Start work in Reminenow. To remove site data, use Clear work sign-in in Work settings."
                                })
                            }
                        }
                        if (BuildConfig.HAS_WORK) SessionControls()
                        Text("Version " + BuildConfig.VERSION_NAME, style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
    }
}

@Composable
private fun Dashboard.SessionControls() {
    var enabled by remember { mutableStateOf(BrowserSessionService.enabled(this)) }
    val deadline = BrowserSessionService.until.longValue
    Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
        Text("Keep work browser available", Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
        Switch(checked = enabled, onCheckedChange = {
            enabled = it
            BrowserSessionService.setEnabled(this@SessionControls, it)
        })
    }
    Text("After each desktop download, keep the browser in memory for about five hours. Your organization can still require sign-in.")
    if (deadline != 0L) {
        val end = System.currentTimeMillis() + deadline - SystemClock.elapsedRealtime()
        Text("Active until about " + DateFormat.getTimeFormat(this).format(java.util.Date(end)),
            color = MaterialTheme.colorScheme.primary)
        OutlinedButton(onClick = { BrowserSessionService.stop(this) }) { Text("Stop for now") }
    }
    if (enabled && android.os.Build.VERSION.SDK_INT >= 33) {
        val permission = android.Manifest.permission.POST_NOTIFICATIONS
        var granted by remember { mutableStateOf(checkSelfPermission(permission) == android.content.pm.PackageManager.PERMISSION_GRANTED) }
        val request = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it }
        if (!granted) TextButton(onClick = { request.launch(permission) }) { Text("Show notification with Stop button") }
    }
}
