// Bundle once in a Manifest V3 service worker. The caller supplies trusted
// role definitions, never URLs or predicates taken from page messages.
let queue = Promise.resolve();
function serial(work) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

export function temporaryTabs(title) {
  if (!title?.trim()) throw new Error("Name the integration and task");
  const key = "temporary:" + title;
  const read = async () => (await chrome.storage.session.get(key))[key] ?? {};
  const save = roles => chrome.storage.session.set({[key]: roles});
  const live = id => chrome.tabs.get(id).catch(() => undefined);
  const matches = (tab, role) => role.matches(tab.pendingUrl || tab.url || "");

  return {
    open(role, windowId) {
      return serial(async () => {
        if (!role.matches(role.url) || !role.name || role.name in Object.prototype) throw new Error("Invalid tab role");
        const roles = await read();
        const tabs = await chrome.tabs.query({});
        const existing = tabs.find(t => t.id === roles[role.name]);
        const others = tabs.filter(t => t !== existing && matches(t, role));
        if (others.length || (existing && (existing.windowId !== windowId ||
            existing.pinned || !matches(existing, role)))) {
          throw new Error("Resolve conflicting or restored tab before opening");
        }
        const peer = tabs.find(t => t.windowId === windowId && !t.pinned &&
          t.groupId >= 0 && Object.values(roles).includes(t.id));
        if (peer) {
          const group = await chrome.tabGroups.get(peer.groupId);
          if (group.title !== title || tabs.some(t => t.groupId === group.id &&
              !Object.values(roles).includes(t.id))) throw new Error("Group ownership changed");
        }
        const tab = existing ?? await chrome.tabs.create({
          windowId, url: role.url, pinned: false, active: false
        });
        roles[role.name] = tab.id;
        await save(roles);
        if (peer) {
          if (tab.groupId !== peer.groupId) await chrome.tabs.group({groupId: peer.groupId, tabIds:[tab.id]});
        } else {
          const groupId = await chrome.tabs.group({tabIds:[tab.id], createProperties:{windowId}});
          await chrome.tabGroups.update(groupId, {title});
        }
        return chrome.tabs.get(tab.id);
      });
    },
    close(role) {
      return serial(async () => {
        const roles = await read();
        const id = roles[role.name];
        if (id == null) return false;
        const tab = await live(id);
        if (tab) {
          if (tab.active || tab.pinned || tab.audible || tab.pendingUrl ||
              tab.groupId < 0 || !matches(tab, role) ||
              (await chrome.tabGroups.get(tab.groupId)).title !== title ||
              !await role.idle(tab)) return false;
          const current = await live(id);
          if (!current || current.active || current.pinned || current.audible ||
              current.pendingUrl || current.url !== tab.url || current.groupId !== tab.groupId) return false;
          await chrome.tabs.remove(id);
        }
        delete roles[role.name];
        await save(roles);
        return !!tab;
      });
    }
  };
}
