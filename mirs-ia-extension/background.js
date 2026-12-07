chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'MIRS_IA_RESULT_CAPTURED' && msg.text) {
    chrome.storage.local.set({ mirsLastIaResult: { text: msg.text, ts: Date.now() } });
    chrome.tabs.query({}, (tabs) => {
      let targetMirsTab = null;
      for (const tab of tabs) {
        if (!tab.id || !tab.url) continue;
        if (
          tab.url.includes('monomirs.vercel.app') ||
          tab.url.startsWith('http://localhost') ||
          tab.url.startsWith('http://127.0.0.1')
        ) {
          targetMirsTab = tab;
          chrome.tabs.sendMessage(tab.id, { type: 'MIRS_IA_RESULT_CAPTURED', text: msg.text }).catch(() => {});
        }
      }
      if (msg.closeTab && sender?.tab?.id) {
        setTimeout(() => {
          if (targetMirsTab?.id) {
            chrome.tabs.update(targetMirsTab.id, { active: true }).catch(() => {});
          }
          chrome.tabs.remove(sender.tab.id).catch(() => {});
        }, 450);
      }
    });
    sendResponse({ ok: true });
  }
  return true;
});
