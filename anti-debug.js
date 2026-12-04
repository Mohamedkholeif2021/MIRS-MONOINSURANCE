// MIRS Anti-Debug & DevTools Deterrent (Active on Production HTTPS)
(function () {
  const host = window.location.hostname;
  if (!host || host === 'localhost' || host === '127.0.0.1' || window.location.protocol === 'file:') {
    return;
  }

  // Disable right-click context menu
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // Block F12, Ctrl+Shift+I/J/C, Ctrl+U
  document.addEventListener('keydown', (e) => {
    const k = (e.key || '').toUpperCase();
    if (
      k === 'F12' ||
      (e.ctrlKey && e.shiftKey && (k === 'I' || k === 'J' || k === 'C')) ||
      (e.ctrlKey && k === 'U')
    ) {
      e.preventDefault();
      return false;
    }
  });

  // Periodic debugger trap when DevTools is open
  setInterval(() => {
    const t0 = performance.now();
    // eslint-disable-next-line no-debugger
    debugger;
    if (performance.now() - t0 > 120) {
      document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;color:#0f294a;font-weight:900;"><h2>⚠️ Developer Tools Disabled</h2></div>';
    }
  }, 2500);
})();
