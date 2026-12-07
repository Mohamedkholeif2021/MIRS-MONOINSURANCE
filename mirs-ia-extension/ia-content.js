(() => {
  if (window.__mirsIaContentLoaded) return;
  window.__mirsIaContentLoaded = true;

  let lastSentSignature = '';

  function hasPolicyResultText(txt) {
    if (!txt) return false;
    const hasLabels =
      (/رقم الوثيقة|Policy Number/i.test(txt)) &&
      (/شركة التأمين|Insurance Company/i.test(txt)) &&
      (/تاريخ الانتهاء|تاريخ الإصدار|Expiry Date|Start Date/i.test(txt));
    if (!hasLabels) return false;
    // Ensure actual policy numbers/dates exist, not just empty skeleton
    return /\d{3,}/.test(txt);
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
  }

  async function captureAndSendToMirs(closeAfter = true) {
    const fullText = (document.body?.innerText || '').trim();
    if (!hasPolicyResultText(fullText)) return false;

    try {
      await navigator.clipboard.writeText(fullText);
    } catch {}

    try {
      chrome.runtime.sendMessage({
        type: 'MIRS_IA_RESULT_CAPTURED',
        text: fullText,
        closeTab: closeAfter
      });
    } catch {}

    showIaToast('✅ تم نسخ النتيجة وإرسالها لـ MIRS — جاري إغلاق التاب...');
    return true;
  }

  function ensureFloatingButtonAndAutoCapture() {
    const txt = (document.body?.innerText || '').trim();
    let btn = document.getElementById('mirs-ia-send-btn');
    if (!hasPolicyResultText(txt)) {
      if (btn) btn.style.display = 'none';
      return;
    }

    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'mirs-ia-send-btn';
      btn.type = 'button';
      btn.textContent = '📋 نسخ وإرسال لـ MIRS وإغلاق التاب';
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
        captureAndSendToMirs(true);
      });
      document.body.appendChild(btn);
    }
    btn.style.display = 'inline-block';

    // Auto-copy, auto-send, and auto-close once per rendered result
    const sig = txt.slice(0, 300) + '|' + txt.length;
    if (sig !== lastSentSignature) {
      lastSentSignature = sig;
      setTimeout(() => {
        captureAndSendToMirs(true);
      }, 350);
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest('button, a, input, select, textarea') && e.target.id !== 'mirs-ia-send-btn') {
      return;
    }
    const txt = document.body?.innerText || '';
    if (hasPolicyResultText(txt)) {
      captureAndSendToMirs(true);
    }
  }, true);

  const startObserver = () => {
    if (!document.body) return;
    const obs = new MutationObserver(() => ensureFloatingButtonAndAutoCapture());
    obs.observe(document.body, { childList: true, subtree: true });
    ensureFloatingButtonAndAutoCapture();
  };

  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver);
})();
