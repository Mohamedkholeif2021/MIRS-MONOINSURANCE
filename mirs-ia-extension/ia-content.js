(() => {
  if (window.__mirsIaContentLoaded) return;
  window.__mirsIaContentLoaded = true;

  function hasPolicyResultText(txt) {
    return /رقم الوثيقة|شركة التأمين|تاريخ الانتهاء|Policy Number/i.test(txt || '');
  }

  function showIaToast(msg) {
    let el = document.getElementById('mirs-ia-ext-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mirs-ia-ext-toast';
      Object.assign(el.style, {
        position: 'fixed',
        bottom: '20px',
        left: '20px',
        zIndex: '2147483647',
        background: 'linear-gradient(135deg, #059669, #047857)',
        color: '#ffffff',
        padding: '12px 18px',
        borderRadius: '12px',
        fontFamily: 'Cairo, Segoe UI, sans-serif',
        fontWeight: '800',
        fontSize: '14px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.28)',
        border: '1.5px solid #34d399'
      });
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(window.__mirsIaToastTimer);
    window.__mirsIaToastTimer = setTimeout(() => {
      el.style.display = 'none';
    }, 3200);
  }

  async function captureAndSendToMirs() {
    const fullText = (document.body?.innerText || '').trim();
    if (!hasPolicyResultText(fullText)) return false;

    try {
      await navigator.clipboard.writeText(fullText);
    } catch {}

    try {
      chrome.runtime.sendMessage({ type: 'MIRS_IA_RESULT_CAPTURED', text: fullText });
    } catch {}

    showIaToast('✅ تم نسخ النتيجة وإرسالها تلقائياً إلى MIRS!');
    return true;
  }

  function ensureFloatingButton() {
    const txt = document.body?.innerText || '';
    let btn = document.getElementById('mirs-ia-send-btn');
    if (!hasPolicyResultText(txt)) {
      if (btn) btn.style.display = 'none';
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'mirs-ia-send-btn';
      btn.type = 'button';
      btn.textContent = '📋 نسخ وإرسال النتيجة لـ MIRS تلقائياً';
      Object.assign(btn.style, {
        position: 'fixed',
        top: '16px',
        left: '16px',
        zIndex: '2147483647',
        background: 'linear-gradient(135deg, #ea580c, #c2410c)',
        color: '#ffffff',
        border: '2px solid #ffffff',
        borderRadius: '12px',
        padding: '10px 16px',
        fontFamily: 'Cairo, Segoe UI, sans-serif',
        fontWeight: '900',
        fontSize: '14px',
        cursor: 'pointer',
        boxShadow: '0 8px 22px rgba(234, 88, 12, 0.45)'
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        captureAndSendToMirs();
      });
      document.body.appendChild(btn);
    }
    btn.style.display = 'inline-block';
  }

  // Click anywhere on the result card / page when results are visible -> copy & send!
  document.addEventListener('click', (e) => {
    if (e.target && (e.target.closest('button, a, input, select, textarea') && e.target.id !== 'mirs-ia-send-btn')) {
      return;
    }
    const txt = document.body?.innerText || '';
    if (hasPolicyResultText(txt)) {
      captureAndSendToMirs();
    }
  }, true);

  const obs = new MutationObserver(() => ensureFloatingButton());
  obs.observe(document.body, { childList: true, subtree: true });
  ensureFloatingButton();
})();
