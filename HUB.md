# Integration Hub

The Hub is a local monitor in the shared profile. A service worker polls each enrolled integration every minute, one at a time, with a four-second response limit. **Check now** refreshes health reports only. The toolbar badge counts integrations with problems. Paused and standby integrations are neutral. The dashboard shows at most 20 changes of state per integration. It requires only alarms and storage permissions. Closing the browser stops the monitor.

## Enroll a worker

1. Run `./install hub --id` on the target machine. The installer derives the unpacked extension ID from its absolute Linux path. Keep that path stable and use a profile with mutually trusted extensions.
2. In the **private build** of each participating extension set `"externally_connectable": {"ids": ["HUB_ID"]}` with the actual ID. Do not add website matches. The installer supports unpacked extensions without a manifest key.
3. Add a listener like the one below. Register each unpacked extension with `./install extension NAME ABSOLUTE_DIRECTORY`.
4. Run `./install hub inventory orders` with the **complete** roster of registered names. This creates a local build with only those extension IDs and names. Use non-sensitive labels. Rebuild after changes to names, paths or membership.
5. After running jobs finish, restart the service and verify a status for each worker. Verify the source application separately. Removing a registration alone leaves a missing worker alert until the roster changes. To disable monitoring unlink the hub registration and restart. To roll back, restore the previous build printed by the installer to the original hub path before restart.

## Protocol 1

```js
chrome.runtime.onMessageExternal.addListener((message, sender, respond) => {
  const id = chrome.runtime.getManifest().externally_connectable?.ids?.[0];
  if (!id || sender.id !== id || sender.tab || message?.type !== 'integration-health' ||
      message.protocol !== 1 || Object.keys(message).length !== 2) return;
  readLocalHealth().then(({state, attempt, verified}) => {
    respond({protocol: 1, version: chrome.runtime.getManifest().version,
      state, attempt, verified});
  }, () => respond(null));
  return true;
});
```

Implement readLocalHealth with an explicit projection of trusted local state. The request may wake a worker and let it restore missing scheduled alarms. It must never trigger a sign-in, launch a job or invoke a native command. Keep credential enrollment, sign-in and recovery under each integration's own policies. Never use the Hub ID as a credential.

| Field | Meaning |
| --- | --- |
| protocol, version | Integer 1 and the integration manifest version |
| state | ready, paused, standby, auth, unpaired or error |
| attempt | Most recent actual scheduled check |
| verified | Last successful result acknowledged by the destination |
| empty | Optional last verified empty result |
| week, range | Optional last completed seven-day and six-week scans |

Times are integer Unix milliseconds. Zero means no result yet. Omit optional scans that do not apply. This version supports frequent readers. Attempts and verified results expire after 10 minutes, week coverage after 25 minutes and six-week coverage after 390 minutes. An optional empty observation counts as a result only when explicitly confirmed. Timestamps over one minute ahead invalidate a report. The Hub keeps the last known timestamps during outages and never promotes a heartbeat to verification.
