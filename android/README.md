# Integration Browser for Android

The browser runs foreground workflows for trusted applications. Open its
launcher to see which adapter was built in. Start a job from its owning app.
There is no URL bar, general link handler or background polling service.

## Build

Use JDK 21, the Android SDK for API 37.2 and the checked-in Gradle wrapper.
Run from this directory. The default build has an empty dashboard and
requires no other repository.

```sh
./gradlew :app:assembleDebug
```

The first adapter lives with the client that owns the automation. Point
Gradle at the absolute path of a trusted Reminenow Android source tree.
Build both debug apps with the same debug identity and portal configuration.
Use the client's private packaging tools for device releases.

```sh
./gradlew -Pabi=x86_64 -Preminenow="$CLIENT_ANDROID" :app:assembleDebug
```

The unconfigured host is portal.invalid. For private builds supply
`REMINENOW_PORTAL_HOST` locally. Keep private builds, addresses, keys and
generated assets outside version control. The APK contains the configured
hostname. Never distribute a personal build as a generic browser.

## Lifecycle and trust

Each integration supplies a dedicated activity, an explicit client package,
a signature permission and a versioned request contract. IntegrationActivity
checks the calling package and signature and closes when the caller dies.
The sender verifies the installed host and supplies a one-use Binder channel.
Only compile trusted adapters. Code in the same APK would share a UID and
browser data. Use a separate package and profile for a new trust boundary.

The Reminenow adapter reuses the client's portal automation at build time.
The installed packages update independently. Changes to the portal adapter
or GeckoView require a browser update. Keep the engine current for security
fixes. Updating the RDP client alone normally leaves the browser process
alive. Android may reclaim it and the provider controls expiration. An
interrupted request must be started again. Sessions and cookies are never
copied between apps.

Run the client's `tests/integration_browser.py` on its disposable test AVD
to exercise the handoff, client replacement, clearing and standalone fallback.
