(() => {
  if (window.__mirsIaContentLoaded) return;
  window.__mirsIaContentLoaded = true;

  let lastSentSignature = '';

  function getPageText() {
    return String(document.body?.innerText || document.body?.textContent || '').trim();
  }

  function toAsciiDigits(str) {
    return String(str || '')
      .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, ch => String(ch.charCodeAt(0) - 0x06F0));
  }

  function pickLabeledDigits(txt, labels) {
    const lines = toAsciiDigits(txt).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const lbl of labels) {
        if (line === lbl || line.startsWith(lbl + ':') || line.startsWith(lbl + ' :')) {
          const inlineVal = line.slice(lbl.length).replace(/^[\s:]+/, '').trim();
          const val = inlineVal || (lines[i + 1] || '');
          const digits = val.replace(/\D/g, '');
          if (digits.length >= 6) return digits;
        }
      }
    }
    return '';
  }

  function extractResultNationalId(txt) {
    return (
      pickLabeledDigits(txt, ['رقم الهوية', 'Identity Number', 'National ID']) ||
      pickLabeledDigits(txt, ['رقم المستفيد', 'Beneficiary Number'])
    );
  }

  function isResultIdMismatch(txt, expectedId) {
    if (!expectedId) return false;
    const hawiyaId = pickLabeledDigits(txt, ['رقم الهوية', 'Identity Number', 'National ID']);
    const benefId = pickLabeledDigits(txt, ['رقم المستفيد', 'Beneficiary Number']);
    if (hawiyaId && hawiyaId === expectedId) return false;
    if (benefId && benefId === expectedId) return false;
    if (toAsciiDigits(txt).includes(expectedId)) return false;
    return !!(hawiyaId || benefId);
  }

  function hasPolicyResultText(txt) {
    if (!txt) return false;
    const hasCore =
      (/رقم الوثيقة|Policy Number/i.test(txt)) &&
      (/شركة التأمين|Insurance Company/i.test(txt));
    if (!hasCore) return false;
    return /\d{3,}/.test(toAsciiDigits(txt));
  }

  function getExpectedNationalId() {
    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) { settled = true; resolve(''); }
      }, 300);
      try {
        chrome.runtime.sendMessage({ type: 'MIRS_GET_EXPECTED_ID' }, (res) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (chrome.runtime.lastError) return resolve('');
          resolve(String(res?.nationalId || '').replace(/\D/g, ''));
        });
      } catch {
        if (!settled) { settled = true; clearTimeout(timer); resolve(''); }
      }
    });
  }

  function showIaToast(msg, isWarn = false) {
    if (!document.body) return;
    let el = document.getElementById('mirs-ia-ext-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mirs-ia-ext-toast';
      Object.assign(el.style, {
        position: 'fixed',
        top: '14px',
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: '92vw',
        zIndex: '2147483647',
        color: '#ffffff',
        padding: '10px 16px',
        borderRadius: '12px',
        fontFamily: 'Cairo, Segoe UI, sans-serif',
        fontWeight: '800',
        fontSize: '13px',
        textAlign: 'center',
        boxShadow: '0 10px 25px rgba(0,0,0,0.28)'
      });
      document.body.appendChild(el);
    }
    el.style.background = isWarn
      ? 'linear-gradient(135deg, #d97706, #b45309)'
      : 'linear-gradient(135deg, #059669, #047857)';
    el.style.border = isWarn ? '1.5px solid #fde68a' : '1.5px solid #34d399';
    el.textContent = msg;
    el.style.display = 'block';
  }

  async function captureAndSendToMirs(closeAfter = true, forceManual = false) {
    const fullText = getPageText();
    if (!hasPolicyResultText(fullText)) return false;

    const expectedId = await getExpectedNationalId();
    const resultId = extractResultNationalId(fullText);

    if (isResultIdMismatch(fullText, expectedId)) {
      showIaToast(
        `⏳ النتيجة المعروضة تخص هوية (${resultId}) — في انتظار الاستعلام عن الهوية المطلوبة (${expectedId})`,
        true
      );
      if (!forceManual) return false;
    }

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

    showIaToast('✅ تم نسخ النتيجة وإرسالها لـ MIRS — جاري إغلاق التاب...', false);
    if (closeAfter) {
      setTimeout(() => {
        try { window.close(); } catch {}
      }, 250);
    }
    return true;
  }

  function renderFloatingButtonSync(txt) {
    if (!document.body) return null;
    let btn = document.getElementById('mirs-ia-send-btn');
    if (!hasPolicyResultText(txt)) {
      if (btn) btn.style.display = 'none';
      return null;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'mirs-ia-send-btn';
      btn.type = 'button';
      btn.textContent = '📋 نسخ وإرسال لـ MIRS وإغلاق التاب';
      Object.assign(btn.style, {
        position: 'fixed',
        bottom: '18px',
        left: '50%',
        transform: 'translateX(-50%)',
        maxWidth: '92vw',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        zIndex: '2147483647',
        background: 'linear-gradient(135deg, #ea580c, #c2410c)',
        color: '#ffffff',
        border: '2px solid #ffffff',
        borderRadius: '999px',
        padding: '11px 18px',
        fontFamily: 'Cairo, Segoe UI, sans-serif',
        fontWeight: '900',
        fontSize: '14px',
        cursor: 'pointer',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.38)'
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        captureAndSendToMirs(true, true);
      });
      document.body.appendChild(btn);
    }
    btn.style.display = 'inline-block';
    return btn;
  }

  async function ensureFloatingButtonAndAutoCapture() {
    const txt = getPageText();
    const btn = renderFloatingButtonSync(txt);
    if (!btn) return;

    const expectedId = await getExpectedNationalId();
    const resultId = extractResultNationalId(txt);
    const isMismatch = isResultIdMismatch(txt, expectedId);

    if (isMismatch) {
      btn.textContent = `⏳ نتيجة قديمة (${resultId}) — مطلوب (${expectedId})`;
      btn.style.background = 'linear-gradient(135deg, #d97706, #b45309)';
      showIaToast(`⏳ النتيجة المعروضة تخص هوية (${resultId}) — اضغط استعلام جديد وأدخل (${expectedId})`, true);
      return;
    }

    btn.textContent = '📋 نسخ وإرسال لـ MIRS وإغلاق التاب';
    btn.style.background = 'linear-gradient(135deg, #ea580c, #c2410c)';

    const sig = `${resultId}|${txt.slice(0, 260)}|${txt.length}`;
    if (sig !== lastSentSignature) {
      lastSentSignature = sig;
      setTimeout(() => {
        captureAndSendToMirs(true, false);
      }, 220);
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest('button, a, input, select, textarea') && e.target.id !== 'mirs-ia-send-btn') {
      return;
    }
    const txt = getPageText();
    if (hasPolicyResultText(txt)) {
      captureAndSendToMirs(true, false);
    }
  }, true);

  const startObserver = () => {
    if (!document.body) return;
    const obs = new MutationObserver(() => ensureFloatingButtonAndAutoCapture());
    obs.observe(document.body, { childList: true, subtree: true });
    setInterval(ensureFloatingButtonAndAutoCapture, 250);
    window.addEventListener('pageshow', ensureFloatingButtonAndAutoCapture);
    document.addEventListener('visibilitychange', ensureFloatingButtonAndAutoCapture);
    ensureFloatingButtonAndAutoCapture();
  };

  if (document.body) startObserver();
  else document.addEventListener('DOMContentLoaded', startObserver);
})();
