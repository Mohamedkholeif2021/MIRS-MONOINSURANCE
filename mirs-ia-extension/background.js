let expectedIdState = { id: '', ts: 0, freshPending: false };

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'MIRS_SET_EXPECTED_ID') {
    expectedIdState = {
      id: String(msg.nationalId || '').trim(),
      ts: Date.now(),
      freshPending: true
    };
    chrome.storage.local.set({ mirsExpectedId: expectedIdState });
    sendResponse({ ok: true });
    return true;
  }

  if (msg && msg.type === 'MIRS_CLEAR_FRESH_INQUIRY') {
    expectedIdState.freshPending = false;
    chrome.storage.local.set({ mirsExpectedId: expectedIdState });
    sendResponse({ ok: true });
    return true;
  }

  if (msg && msg.type === 'MIRS_GET_EXPECTED_ID') {
    if (expectedIdState.id && Date.now() - expectedIdState.ts < 15 * 60 * 1000) {
      sendResponse({
        nationalId: expectedIdState.id,
        freshPending: !!expectedIdState.freshPending
      });
    } else {
      chrome.storage.local.get(['mirsExpectedId'], (res) => {
        const st = res?.mirsExpectedId;
        const valid = st && st.id && (Date.now() - (st.ts || 0) < 15 * 60 * 1000);
        sendResponse({
          nationalId: valid ? st.id : '',
          freshPending: valid ? !!st.freshPending : false
        });
      });
    }
    return true;
  }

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
      if (msg.closeTab !== false && sender?.tab?.id) {
        const senderTabId = sender.tab.id;
        setTimeout(() => {
          if (targetMirsTab?.id) {
            chrome.tabs.update(targetMirsTab.id, { active: true }).catch(() => {});
            if (targetMirsTab.windowId) {
              chrome.windows.update(targetMirsTab.windowId, { focused: true }).catch(() => {});
            }
          }
          chrome.tabs.remove(senderTabId).catch(() => {});
        }, 180);
      }
    });
    sendResponse({ ok: true });
  }
  return true;
});
