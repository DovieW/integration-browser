// One service worker owns all entry points. Only reserve routes exclusive
// to this integration in the dedicated profile.
const pending = new Map();

export function ensurePinned(role, windowId) {
  if (!role.name || !role.matches(role.url)) throw new Error("Invalid pinned role");
  if (!pending.has(role.name)) {
    pending.set(role.name, reconcile(role, windowId).finally(() => pending.delete(role.name)));
  }
  return pending.get(role.name);
}

async function reconcile(role, windowId) {
  const key = "pinned:" + role.name;
  const id = (await chrome.storage.session.get(key))[key];
  const tabs = await chrome.tabs.query({});
  const matches = tabs.filter(t => role.matches(t.pendingUrl || t.url || ""));
  const known = tabs.find(t => t.id === id);
  if (matches.length > 1 || (known && known !== matches[0])) {
    throw new Error("Conflicting tabs or sign-in in progress");
  }
  let tab = matches[0];
  if (tab && tab.groupId >= 0) throw new Error("Reserved route in another group");
  if (!tab) {
    tab = await chrome.tabs.create({windowId, url: role.url, pinned: true, active: false});
  }
  await chrome.storage.session.set({[key]: tab.id});
  if (!tab.pinned) {
    const current = await chrome.tabs.get(tab.id);
    if (current.groupId >= 0 || !role.matches(current.pendingUrl || current.url || "")) {
      throw new Error("Tab changed during reconciliation");
    }
    tab = await chrome.tabs.update(tab.id, {pinned: true});
  }
  return tab;
}
