// Bundle in the site worker. Only trusted worker code supplies origin and route.
async function loginDocument(tabId, url, origin, allowed, expectedId) {
  if (!Number.isInteger(tabId) || typeof url !== 'string' ||
      !origin.startsWith('https://') || new URL(url).origin !== origin || !allowed(url)) return;
  const [frame] = await chrome.scripting.executeScript({
    target: {tabId, frameIds:[0]},
    func: () => location.href,
    world: 'ISOLATED'
  });
  if (frame?.frameId !== 0 || !frame.documentId || frame.result !== url ||
      (expectedId !== undefined && frame.documentId !== expectedId)) return;
  const tab = await chrome.tabs.get(tabId);
  if (tab.pendingUrl || tab.url !== url || tab.status !== 'complete') return;
  return frame.documentId;
}

function sameLoginSender(sender, request, origin) {
  // Chromium can report the initial URL after history.replaceState.
  // Never use a stale sender path as proof of the current page.
  return sender.id === chrome.runtime.id && sender.frameId === 0 &&
    sender.tab?.id === request.id && sender.origin === origin &&
    !!request.documentId && sender.documentId === request.documentId &&
    (!sender.documentLifecycle || sender.documentLifecycle === 'active');
}
