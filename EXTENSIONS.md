# Extension standard

## Declare ownership before opening pages

1. Give each integration a unique registration name and one service worker. List its allowed origins, account scope, long-lived roles, temporary roles and health check in its own README. Reserve each route for one owner. Coordinate integrations that use the same site before installation.
2. Give each role a stable name and a narrow URL matcher. Include the account or resource when it distinguishes jobs. Treat reloads, pending navigation, redirects and sign-in as part of the existing job. Never create a second tab to work around a failed load.
3. Use only the host and API permissions needed. Keep credentials, cookies and page contents out of diagnostics. Treat page events as untrusted input. Never accept arbitrary URLs, tab IDs or browser commands from a page.

## Tabs

- Pin each permanent home or connection tab. Keep one per role across alarms, worker restarts and session restore. Serialize competing opens. Reuse the existing tab even if another window contains it. Open in the background without stealing focus.
- Temporary work stays unpinned. Group those tabs from the first one, including when a pinned home exists. Give each group a short, recognizable integration and task name such as **Inventory · Stock checks**. Keep pinned tabs outside the group. Never put personal data in titles.
- Track IDs in extension session storage. A matching title, origin or pin alone does not establish ownership. When ownership is unclear, stop and report the conflict. Never take over another integration's group.
- On completion, failure or cancellation, close only temporary tabs owned by this job after verifying the page is idle and unchanged. Protect active tabs, forms, dialogs, edits and navigation. Recheck on the next wake after interruption. Leave ambiguous restored tabs for inspection.
- Keep the browser running. Recover a failed page locally. Report the last verified result separately from the last attempt.

## Minimal worker pattern

Bundle [pinned-tabs.mjs](pinned-tabs.mjs) and, if needed, [temporary-tabs.mjs](temporary-tabs.mjs) into the extension. Use `storage` and narrow host permissions. The temporary helper also needs `tabGroups`. Use static role definitions and a unique group title per job family. The example assumes an exclusive, read-only endpoint without redirects.

```js
import {ensurePinned} from './pinned-tabs.mjs';
import {temporaryTabs} from './temporary-tabs.mjs';

function route(name) {
  const url = 'https://example.org/' + name;
  return {name, url, matches: value => value === url};
}

const checks = temporaryTabs('Inventory · Stock checks');
export async function check(windowId, readStock, verifyIdle) {
  const home = await ensurePinned(route('inventory'), windowId);
  const role = {...route('stock'), idle: verifyIdle};
  try {
    const tab = await checks.open(role, home.windowId);
    await readStock(tab.id);
  } finally {
    await checks.close(role);
  }
}
```

Coalesce concurrent requests for the same job around the entire operation. The helpers serialize tab creation only. Implement page readiness, idle verification, job recovery and error reporting in the integration. If two jobs need independent temporary pages, give them distinct roles and matchers.

## Before registration

Verify repeated triggers and simultaneous startup create one tab per role. Restart the worker and browser, exercise sign-in and a failed request, and verify pins, group names and cleanup. Include another integration and an unrelated tab. Confirm neither changes. Test denied permissions and stale results. Record a rollback path and check the first successful job after installation.

## Health reporting

Implement the [Hub protocol](HUB.md) for monitored integrations. Keep scheduling and recovery local to the worker. Report actual verification separately from a successful poll. Never pass a password, cookie, token, URL, screenshot, personal record, raw error or arbitrary command through the companion. Keep an independent monitor outside the browser for browser or workstation outages.

## Sign-in and same-document navigation

The Hub reports authentication health. Only the site worker handles sign-in. Bundle [login-document.js](login-document.js) in a desktop worker with scripting and narrowly scoped host access. Use the following checks for any unattended sign-in.

1. Require an enrolled account, an enabled integration, one owned tab and an approved HTTPS login route. Reject ambiguous forms, user edits, challenges and cross-origin form actions.
2. Call loginDocument with the tab ID, intended URL, trusted origin and a worker-defined route predicate. Require a document ID. Target only that document with a single-use random challenge.
3. Require a matching challenge and sameLoginSender before requesting anything from the site's private helper. A single-page app can change the current path without updating the sender URL. Validate the live URL and document identity independently.
4. Call loginDocument again with the original document ID before and after the lookup. Fail closed on errors or changes. Return data only over the original channel. Recheck the exact form and location before filling and submitting. Bound attempts and honor pauses.
5. Never store or forward secrets to the Hub. Verify with synthetic data, including same-document redirects, page replacement, wrong frame, origin mismatch, paused state and a route change during lookup.
