# Integration Browser

Run several trusted Chrome extensions in one dedicated Chrome for Testing profile on Linux. Each integration owns its pages. The launcher restores the session and loads registered extensions without opening extra URLs.

## Install

Use a Wayland desktop with Python 3, Bash, systemd user services and a trusted Chrome for Testing build. Keep the browser runtime, profile, extension builds, credentials and machine settings outside this checkout. Use an absolute path for each. The browser shares sign-in state across extensions. Use separate profiles for separate trust boundaries.

```sh
./install browser "$CHROME" "$PROFILE"
./install extension inventory "$INVENTORY_EXTENSION"
systemctl --user start integration-browser.service
systemctl --user is-active integration-browser.service
```

Use the **Integration Browser** application launcher to show the running browser. The service starts minimized and restarts on exit. Registration creates links in `~/.local/share/integration-browser/extensions/`. A service restart affects every integration. Coordinate with running jobs before restarting to load a change. To unregister, unlink just the named registration and restart. To stop using the service, run `systemctl --user disable --now integration-browser.service`. Keep the profile for recovery.

## Build an integration

Follow the [extension standard](EXTENSIONS.md). Package the helpers you need with your Manifest V3 module service worker. The launcher does not inject code or control other extensions. Registration alone cannot enforce tab behavior. Test each integration before enrolling it.

## Verify

Run `python3 -m unittest discover -s tests` here. For the browser test, set `ROOT=$PWD` here, then run these commands in a disposable directory with Node.js and npm.

```sh
npm install --no-save @playwright/test
npx playwright install chromium
node "$ROOT/tests/integration-browser-tabs.mjs"
```

The test uses an isolated profile and synthetic pages. It checks concurrent opens, restored pins, named groups, ownership loss and safe cleanup.

## Integration Hub

The optional [companion extension](HUB.md) checks registered workers once a minute. Open **Extensions → Integration Hub** for last attempts, verified results, coverage and status history. Pin its toolbar icon to see the number of integrations needing attention. Use the extension options page for a larger dashboard. Checks and reports stay inside the dedicated profile.

Run `node tests/health.mjs` here and `node "$ROOT/tests/hub.mjs"` from the disposable Playwright directory described above.

## Android

The [Android application](android/README.md) hosts trusted GeckoView workflows
in a separate Android package. The first optional adapter handles Start work
for Reminenow. Linux installation and extension registration are unchanged.
