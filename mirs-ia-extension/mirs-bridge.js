(() => {
  if (window.__mirsBridgeLoaded) return;
  window.__mirsBridgeLoaded = true;

  try {
    document.documentElement.dataset.mirsExtActive = '1';
    window.dispatchEvent(new CustomEvent('MIRS_EXT_READY'));
  } catch {}

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'MIRS_IA_RESULT_CAPTURED' && msg.text) {
      window.postMessage({ type: 'MIRS_IA_RESULT_CAPTURED', text: msg.text }, '*');
    }
  });
})();
