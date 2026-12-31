package com.doview.integrationbrowser

import android.os.Bundle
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
                    Column(Modifier.safeDrawingPadding().padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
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
                        Text("Version " + BuildConfig.VERSION_NAME, style = MaterialTheme.typography.labelMedium)
                    }
                }
            }
        }
    }
}
