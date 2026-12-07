(() => {
  if (window.__mirsBridgeLoaded) return;
  window.__mirsBridgeLoaded = true;

  try {
    const ver = chrome.runtime?.getManifest?.()?.version || '1.2.0';
    document.documentElement.dataset.mirsExtActive = '1';
    document.documentElement.dataset.mirsExtVersion = ver;
    window.dispatchEvent(new CustomEvent('MIRS_EXT_READY', { detail: { version: ver } }));
  } catch {}

  window.addEventListener('message', (event) => {
    if (event?.source !== window) return;
    if (event?.data?.type === 'MIRS_SET_EXPECTED_ID') {
      try {
        chrome.runtime.sendMessage({
          type: 'MIRS_SET_EXPECTED_ID',
          nationalId: String(event.data.nationalId || '').trim()
        });
      } catch {}
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'MIRS_IA_RESULT_CAPTURED' && msg.text) {
      window.postMessage({ type: 'MIRS_IA_RESULT_CAPTURED', text: msg.text }, '*');
    }
  });
})();
