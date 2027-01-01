plugins {
    id("com.android.application")
    kotlin("plugin.compose")
}

val abi = providers.gradleProperty("abi").orElse("arm64-v8a").get()
require(abi in setOf("arm64-v8a", "x86_64"))
val work = providers.gradleProperty("reminenow").orNull?.let { file(it) }
val portal = providers.environmentVariable("REMINENOW_PORTAL_HOST").orElse("portal.invalid").get()
require(Regex("[a-z0-9-]+(\\.[a-z0-9-]+)+").matches(portal))

android {
    namespace = "com.doview.integrationbrowser"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    defaultConfig {
        applicationId = "com.doview.integrationbrowser"
        versionCode = 2
        versionName = "0.1.1"
        minSdk = 26
        targetSdk = 36
        ndk { abiFilters += abi }
        buildConfigField("String", "PORTAL_HOST", "\"$portal\"")
        buildConfigField("boolean", "HAS_WORK", (work != null).toString())
        manifestPlaceholders["client"] = "com.doview.reminenow"
    }
    buildFeatures { compose = true; buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            manifestPlaceholders["client"] = "com.doview.reminenow.debug"
        }
    }
    if (work != null) {
        require(work.resolve("integration/AndroidManifest.xml").isFile)
        val sources = tasks.register<Sync>("workSources") {
            from(work.resolve("integration/src"))
            from(work.resolve("app/src/main/java/com/doview/reminenow")) {
                include("WorkPortal.kt", "PortalScreen.kt", "WorkBrowser.kt", "WorkSettings.kt",
                    "RdpFile.kt", "SignInHistory.kt", "WorkLink.kt")
            }
            into(layout.buildDirectory.dir("generated/portal"))
        }
        val portalAssets = tasks.register<Sync>("workAssets") {
            inputs.property("host", portal)
            from(work.resolve("app/src/work")) {
                filter { line: String -> line.replace("portal.invalid", portal) }
            }
            into(layout.buildDirectory.dir("generated/assets/work"))
        }
        sourceSets.named("main") {
            kotlin.directories.add(layout.buildDirectory.dir("generated/portal").get().asFile.absolutePath)
            assets.srcDir(layout.buildDirectory.dir("generated/assets").get().asFile)
        }
        listOf("debug", "release").forEach { name ->
            sourceSets.named(name) { manifest.srcFile(work.resolve("integration/AndroidManifest.xml")) }
        }
        tasks.named("preBuild") { dependsOn(sources, portalAssets) }
    }
}
dependencies {
    implementation(platform("androidx.compose:compose-bom:2026.03.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.activity:activity-compose:1.13.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.10.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.10.0")
    implementation("androidx.core:core-ktx:1.18.0")
    implementation("org.mozilla.geckoview:geckoview:162.0.20261218144139")
    testImplementation("junit:junit:4.13.2")
}
