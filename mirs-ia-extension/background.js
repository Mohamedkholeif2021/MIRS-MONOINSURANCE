chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'MIRS_IA_RESULT_CAPTURED' && msg.text) {
    chrome.storage.local.set({ mirsLastIaResult: { text: msg.text, ts: Date.now() } });
    chrome.tabs.query({}, (tabs) => {
      for (const tab of tabs) {
        if (!tab.id || !tab.url) continue;
        if (
          tab.url.includes('monomirs.vercel.app') ||
          tab.url.startsWith('http://localhost') ||
          tab.url.startsWith('http://127.0.0.1')
        ) {
          chrome.tabs.sendMessage(tab.id, { type: 'MIRS_IA_RESULT_CAPTURED', text: msg.text }).catch(() => {});
        }
      }
    });
    sendResponse({ ok: true });
  }
  return true;
});
