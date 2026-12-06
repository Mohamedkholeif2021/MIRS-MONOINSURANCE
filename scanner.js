// ============================================================================
// MIRS — Triple-Engine Grouped QR / DataMatrix Scanner (V9 Pro)
// Extracted & upgraded from offersgit.html (without offers)
// Groups multiple QRs under the same Drug (Trade Name + Active Ingredient)
// ============================================================================

window.productsDB = [];
window.masterProductsMap = new Map();
window.masterBarcodeMap = new Map();
window.customGtinMappings = JSON.parse(localStorage.getItem('mirs_custom_gtin_mappings') || '{}');

// Scanner Session State
window.scannerSession = {
  invoiceNumber: '',
  nationalId: '',
  targetType: 'standalone', // 'standalone' | 'form' | 'patient'
  targetPatientId: null,
  groups: [] // [{ key, code, gtin, name, activeIngredient, qrs: [{ raw, exp, lot, sn, scannedAt }] }]
};

window.scannerInputMode = 'code'; // 'code' | 'search'
let html5QrScanner = null;
let zxingReader = null;
let boostIntervalId = null;
let activeVideoTrack = null;
let isTorchOn = false;
let currentZoom = 1.0;
let lastScanLock = { text: '', time: 0 };

// ==================== 1. Load Master Products & Drugs DB ====================
async function initScannerDatabases() {
  const decodeURL = (str) => atob(str.split('').reverse().join(''));
  const url1 = decodeURL("u92cq5SMwITJSVEVTFUTwITJEVEVBREUV9ibpFWbvMHZhVGavMnZlJ3LyVGdzFWbkVGdhRGc19iclJWej1iMyATMyEDZl1WYo9WbsFmcl12Lt92YuQnblRnbvNmclNXdiVHa0l2ZucXYy9yL6MHc0RHa");
  const url2 = decodeURL("u92cq5iMwITJSVEVTFUTwITJEVEVBREUV9ibpFWbvMHZhVGavMnZlJ3LyVGdzFWbkVGdhRGc19iclJWej1iMyATMyEDZl1WYo9WbsFmcl12Lt92YuQnblRnbvNmclNXdiVHa0l2ZucXYy9yL6MHc0RHa");
  const url3 = decodeURL("u92cq5yMwITJSVEVTFUTwITJEVEVBREUV9ibpFWbvMHZhVGavMnZlJ3LyVGdzFWbkVGdhRGc19iclJWej1iMyATMyEDZl1WYo9WbsFmcl12Lt92YuQnblRnbvNmclNXdiVHa0l2ZucXYy9yL6MHc0RHa");

  const safeFetchJson = async (url) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return [];
      const text = await res.text();
      const s = text.indexOf('[');
      const e = text.lastIndexOf(']');
      if (s !== -1 && e !== -1 && s < e) return JSON.parse(text.slice(s, e + 1));
      return JSON.parse(text);
    } catch {
      return [];
    }
  };

  // Load local drugs.json first (fast offline) and populate productsDB immediately
  const localDrugs = await safeFetchJson('drugs.json');
  window.DRUGS_DB = Array.isArray(localDrugs) ? localDrugs : [];
  if (typeof initDrugsFuse === 'function') initDrugsFuse();
  window.productsDB = window.DRUGS_DB.map(d => ({
    Code: String(d.Code || '').trim(),
    GTIN: '',
    Barcode: '',
    Name: d['Item Name'] || '',
    NameAr: '',
    ActiveIngredient: '',
    Brand: '',
    imageUrl: ''
  }));
  buildMasterBarcodeIndex();

  // Load Master 1, 2, 3 in background (non-blocking) for GTIN + Active Ingredient + Images
  Promise.allSettled([safeFetchJson(url1), safeFetchJson(url2), safeFetchJson(url3)]).then((results) => {
    const combined = results.flatMap(r => (r.status === 'fulfilled' && Array.isArray(r.value)) ? r.value : []);
    if (combined.length > 0) {
      window.productsDB = combined.map(p => ({
        Code: String(p?.Code ?? p?.code ?? '').trim(),
        GTIN: p?.GTIN ?? p?.gtin ?? p?.Gtin ?? '',
        Barcode: p?.Barcode ?? p?.barcode ?? '',
        Name: String(p?.['Item Description English'] || p?.['Item Description'] || p?.item_description || p?.['أسم المنتج'] || ''),
        NameAr: String(p?.['أسم المنتج'] || ''),
        ActiveIngredient: String(p?.['Active Ingredient'] || p?.active_ingredient || p?.['المادة الفعالة'] || ''),
        Brand: String(p?.Brand || p?.brand || ''),
        imageUrl: (typeof formatAlDawaaMediaUrl === 'function' ? formatAlDawaaMediaUrl(p?.itemurl || p?.ItemURL || p?.image_url || '') : String(p?.itemurl || p?.ItemURL || p?.image_url || ''))
      })).filter(p => p.Code || p.Name);
      buildMasterBarcodeIndex();
      if (typeof refreshAllViews === 'function') refreshAllViews();
      if (typeof renderScannedGroups === 'function' && window.scannerSession?.groups?.length) renderScannedGroups();
      if (window.scannerInputMode === 'search') handleScannerManualInput();
      console.log(`✅ MIRS Scanner Master DB Ready: ${window.productsDB.length} products indexed.`);
    }
  });
}

function buildMasterBarcodeIndex() {
  window.masterProductsMap.clear();
  window.masterBarcodeMap.clear();

  const addKey = (key, prod, force = false) => {
    const k = String(key || '').trim();
    if (!k) return;
    if (force || !window.masterBarcodeMap.has(k)) window.masterBarcodeMap.set(k, prod);
    const noZero = k.replace(/^0+/, '');
    if (noZero && (force || !window.masterBarcodeMap.has(noZero))) window.masterBarcodeMap.set(noZero, prod);
    if (k.length === 13 && (force || !window.masterBarcodeMap.has('0' + k))) window.masterBarcodeMap.set('0' + k, prod);
    if (k.length === 14 && k.startsWith('0') && (force || !window.masterBarcodeMap.has(k.slice(1)))) window.masterBarcodeMap.set(k.slice(1), prod);
  };

  for (const p of window.productsDB) {
    if (p.Code) {
      window.masterProductsMap.set(p.Code, p);
      addKey(p.Code, p);
    }
    if (Array.isArray(p.GTIN)) {
      p.GTIN.forEach(g => addKey(g, p));
    } else if (p.GTIN) {
      String(p.GTIN).split(/[,;\s]+/).forEach(g => addKey(g, p));
    }
    if (p.Barcode) addKey(p.Barcode, p);
  }

  // Apply custom user GTIN mappings (force priority over master defaults)
  for (const [gtin, mapped] of Object.entries(window.customGtinMappings)) {
    addKey(gtin, mapped, true);
  }
}

// ==================== 2. GS1 DataMatrix / QR Parser ====================
function parseBarcodeGS1(rawText) {
  const raw = String(rawText || '').trim();
  // Strip symbology identifiers like ]d2, ]Q3, ]C1, ]e0
  let clean = raw.replace(/^\][A-Za-z][0-9]/, '');
  // Normalize FNC1 / ASCII 29-31 to '|'
  clean = clean.replace(/[\x1d\x1e\x1f]/g, '|');

  let gtin = '';
  let exp = '';
  let lot = '';
  let sn = '';

  // 1. GS1 Digital Link URL: /01/06281102240123
  const urlMatch = clean.match(/\/01\/(\d{14})/);
  if (urlMatch) gtin = urlMatch[1];

  // 2. Parenthesized AI format: (01)...(17)...(10)...(21)...
  if (!gtin && clean.includes('(01)')) {
    const m01 = clean.match(/\(01\)(\d{14})/);
    if (m01) gtin = m01[1];
    const m17 = clean.match(/\(17\)(\d{6})/);
    if (m17) exp = m17[1];
    const m10 = clean.match(/\(10\)([^\(|]+)/);
    if (m10) lot = m10[1];
    const m21 = clean.match(/\(21\)([^\(|]+)/);
    if (m21) sn = m21[1];
  }

  // 3. Concatenated SFDA DataMatrix: 01 + 14 digits
  if (!gtin && clean.startsWith('01') && /^\d{16}/.test(clean)) {
    gtin = clean.slice(2, 16);
    let rest = clean.slice(16).replace(/^\|+/, '');
    // Try extracting 17 (6 digits), 10 (up to | or 21), 21
    const expMatch = rest.match(/17(\d{6})/);
    if (expMatch) exp = expMatch[1];
    const parts = rest.split('|');
    for (const part of parts) {
      if (part.startsWith('10') && !lot) lot = part.slice(2);
      else if (part.startsWith('21') && !sn) sn = part.slice(2);
    }
  }

  // 4. Embedded 01(\d{14}) or raw digits
  if (!gtin) {
    const emb = clean.match(/01(\d{14})/);
    if (emb) gtin = emb[1];
    else {
      const digits = clean.replace(/\D/g, '');
      if (digits.length >= 8) gtin = digits;
    }
  }

  const gtin14 = gtin.length === 13 ? '0' + gtin : gtin;
  const gtin13 = gtin.length === 14 && gtin.startsWith('0') ? gtin.slice(1) : gtin;
  const digitsOnly = clean.replace(/\D/g, '');

  // Format YYMMDD -> YYYY-MM-DD
  let expFormatted = exp;
  if (exp && exp.length === 6) {
    expFormatted = `20${exp.slice(0, 2)}-${exp.slice(2, 4)}-${exp.slice(4, 6)}`;
  }

  return { gtin, gtin14, gtin13, digitsOnly, exp: expFormatted, lot, sn, raw };
}

function findProductByCodeOrGTIN(searchCode, rawCode) {
  const parsed = parseBarcodeGS1(rawCode || searchCode);
  const candidates = [
    searchCode,
    parsed.gtin,
    parsed.gtin14,
    parsed.gtin13,
    parsed.digitsOnly,
    String(parsed.gtin || '').replace(/^0+/, '')
  ].filter(Boolean);

  for (const c of candidates) {
    if (window.masterProductsMap.has(c)) return { product: window.masterProductsMap.get(c), parsed };
    if (window.masterBarcodeMap.has(c)) return { product: window.masterBarcodeMap.get(c), parsed };
  }
  return { product: null, parsed };
}

// ==================== 3. Scanner Prompt & Open / Close ====================
function promptAndOpenScanner(targetType = 'standalone', prefill = {}) {
  window.scannerSession.targetType = targetType;
  window.scannerSession.targetPatientId = prefill.patientId || null;
  window.scannerSession.groups = [];
  lastScanLock = { text: '', time: 0 };
  localStorage.removeItem('mirs_scanner_groups');

  // If opened from a specific patient card or form, bind directly & skip the generic prompt!
  if (targetType === 'patient' || targetType === 'form') {
    window.scannerSession.invoiceNumber = prefill.invoiceNumber || '';
    window.scannerSession.nationalId = prefill.nationalId || '';
    openBarcodeScanner();
    return;
  }

  const invInput = document.getElementById('promptInvoiceInput');
  const idInput = document.getElementById('promptNationalIdInput');
  if (invInput) invInput.value = '';
  if (idInput) idInput.value = '';

  document.getElementById('scannerPromptModal').classList.add('open');
}

function confirmOpenScanner(skipMeta = false) {
  if (!skipMeta) {
    window.scannerSession.invoiceNumber = (document.getElementById('promptInvoiceInput')?.value || '').trim();
    window.scannerSession.nationalId = (document.getElementById('promptNationalIdInput')?.value || '').trim();
  } else {
    window.scannerSession.invoiceNumber = '';
    window.scannerSession.nationalId = '';
  }
  window.scannerSession.groups = [];
  lastScanLock = { text: '', time: 0 };
  localStorage.removeItem('mirs_scanner_groups');
  closeModal('scannerPromptModal');
  openBarcodeScanner();
}

function editScannerMeta() {
  const inv = prompt('رقم الفاتورة (اختياري):', window.scannerSession.invoiceNumber || '');
  if (inv !== null) window.scannerSession.invoiceNumber = inv.trim();
  const nid = prompt('رقم الهوية (اختياري):', window.scannerSession.nationalId || '');
  if (nid !== null) window.scannerSession.nationalId = nid.trim();
  updateScannerMetaUI();
}

function updateScannerMetaUI() {
  document.getElementById('scannerMetaInvoice').textContent = window.scannerSession.invoiceNumber || '—';
  document.getElementById('scannerMetaId').textContent = window.scannerSession.nationalId || '—';
}

function openBarcodeScanner() {
  const overlay = document.getElementById('scannerModalOverlay');
  overlay.classList.add('open');
  updateScannerMetaUI();

  renderScannedGroups();
  setTimeout(() => launchScannerCamera(), 150);
}

async function closeBarcodeScanner() {
  await destroyScannerInstance();
  document.getElementById('scannerModalOverlay').classList.remove('open');
}

// ==================== 4. Camera Engine (Html5Qrcode + ZXing + BarcodeDetector) ====================
async function destroyScannerInstance() {
  stopNativeBarcodeBoost();
  activeVideoTrack = null;
  isTorchOn = false;
  currentZoom = 1.0;

  if (html5QrScanner) {
    try {
      if (html5QrScanner.isScanning) await html5QrScanner.stop();
    } catch {}
    try { html5QrScanner.clear(); } catch {}
    html5QrScanner = null;
  }
  const readerEl = document.getElementById('reader');
  if (readerEl) readerEl.innerHTML = '';
}

async function launchScannerCamera() {
  await destroyScannerInstance();
  const statusEl = document.getElementById('scannerStatusBanner');

  if (typeof Html5Qrcode === 'undefined') {
    if (statusEl) statusEl.textContent = '⚠️ مكتبة الكاميرا غير محملة — يمكنك استخدام الإدخال اليدوي.';
    return;
  }

  html5QrScanner = new Html5Qrcode('reader', {
    experimentalFeatures: { useBarCodeDetectorIfSupported: true },
    verbose: false
  });

  const config = {
    fps: 30,
    qrbox: (w, h) => ({ width: Math.floor(w * 0.9), height: Math.floor(h * 0.85) }),
    formatsToSupport: [
      Html5QrcodeSupportedFormats.DATA_MATRIX,
      Html5QrcodeSupportedFormats.QR_CODE,
      Html5QrcodeSupportedFormats.CODE_128,
      Html5QrcodeSupportedFormats.CODE_39,
      Html5QrcodeSupportedFormats.EAN_13,
      Html5QrcodeSupportedFormats.EAN_8,
      Html5QrcodeSupportedFormats.UPC_A,
      Html5QrcodeSupportedFormats.UPC_E
    ]
  };

  const onDecode = (decodedText) => handleCameraScanCandidate(decodedText);

  let started = false;
  try {
    const cams = await Html5Qrcode.getCameras();
    const rear = cams.find(c => /back|rear|environment/i.test(c.label) && !/ultra|wide|0\.5/i.test(c.label))
      || cams.find(c => /back|rear|environment/i.test(c.label))
      || cams[cams.length - 1];
    if (rear) {
      await html5QrScanner.start(rear.id, config, onDecode, () => {});
      started = true;
    }
  } catch {}

  if (!started) {
    try {
      await html5QrScanner.start({ facingMode: 'environment' }, config, onDecode, () => {});
      started = true;
    } catch {
      try {
        await html5QrScanner.start({ facingMode: 'user' }, config, onDecode, () => {});
        started = true;
      } catch (err) {
        if (statusEl) statusEl.textContent = '⚠️ تعذر تشغيل الكاميرا (تأكد من الأذونات أو استخدم قارئ USB / الإدخال اليدوي).';
      }
    }
  }

  if (started) {
    if (statusEl) statusEl.textContent = '✅ الكاميرا نشطة (محرك V9 الثلاثي 360° يعمل)...';
    detectCameraCapabilities();
    startNativeBarcodeBoost(onDecode);
  }
}

function restartCameraStream(e) {
  if (e) e.stopPropagation();
  launchScannerCamera();
}

function detectCameraCapabilities() {
  setTimeout(() => {
    const video = document.querySelector('#reader video');
    if (!video || !video.srcObject) return;
    const track = video.srcObject.getVideoTracks()[0];
    if (!track) return;
    activeVideoTrack = track;

    try {
      track.applyConstraints({ advanced: [{ focusMode: 'continuous' }, { exposureMode: 'continuous' }] }).catch(() => {});
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      const torchBtn = document.getElementById('cameraOverlayTorch');
      const zoomBtn = document.getElementById('cameraOverlayZoom');
      if (torchBtn) torchBtn.style.display = caps.torch ? 'inline-block' : 'none';
      if (zoomBtn) zoomBtn.style.display = caps.zoom ? 'inline-block' : 'none';
    } catch {}
  }, 400);
}

function toggleScannerTorch(e) {
  if (e) e.stopPropagation();
  if (!activeVideoTrack) return;
  isTorchOn = !isTorchOn;
  activeVideoTrack.applyConstraints({ advanced: [{ torch: isTorchOn }] }).catch(() => {});
  const btn = document.getElementById('cameraOverlayTorch');
  if (btn) btn.textContent = isTorchOn ? '🔦 إطفاء' : '🔦 فلاش';
}

function cycleScannerZoom(e) {
  if (e) e.stopPropagation();
  if (!activeVideoTrack) return;
  const levels = [1.0, 1.5, 2.0];
  const idx = levels.indexOf(currentZoom);
  currentZoom = levels[(idx + 1) % levels.length];
  activeVideoTrack.applyConstraints({ advanced: [{ zoom: currentZoom }] }).catch(() => {});
  const btn = document.getElementById('cameraOverlayZoom');
  if (btn) btn.textContent = `🔍 ${currentZoom.toFixed(1)}x`;
}

function handleCameraTapFocus(e, box) {
  if (!activeVideoTrack) return;
  try {
    activeVideoTrack.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] })
      .then(() => setTimeout(() => activeVideoTrack?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}), 800))
      .catch(() => {});
  } catch {}
  showToast('🎯 إعادة ضبط التركيز...');
}

// 360° Hybrid Boost Loop (BarcodeDetector + Inverted + ZXing Multi-Angle)
function stopNativeBarcodeBoost() {
  if (boostIntervalId) {
    clearInterval(boostIntervalId);
    boostIntervalId = null;
  }
}

function startNativeBarcodeBoost(onSuccess) {
  stopNativeBarcodeBoost();
  const hasNative = 'BarcodeDetector' in window;
  let detector = null;
  if (hasNative) {
    try {
      detector = new BarcodeDetector({ formats: ['data_matrix', 'qr_code', 'code_128', 'ean_13'] });
    } catch {}
  }

  if (!zxingReader && typeof ZXing !== 'undefined') {
    try {
      const hints = new Map();
      hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
      zxingReader = new ZXing.MultiFormatReader();
      zxingReader.setHints(hints);
    } catch {}
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let tick = 0;

  boostIntervalId = setInterval(async () => {
    const video = document.querySelector('#reader video');
    if (!video || video.readyState < 2 || !video.videoWidth) return;
    tick++;

    // Path 1: Native BarcodeDetector (fast, supports DataMatrix/QR/EAN-13/Code128)
    if (detector) {
      try {
        const codes = await detector.detect(video);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          onSuccess(codes[0].rawValue);
          return;
        }
      } catch {}
    }

    // Path 2: ZXing Multi-angle (0°, 90°, 180°, 270°) every 3rd tick for tilted/inverted boxes
    if (zxingReader && tick % 3 === 0) {
      try {
        const angleIdx = Math.floor(tick / 3) % 4;
        const w = Math.min(video.videoWidth, 720);
        const h = Math.floor((video.videoHeight / video.videoWidth) * w);
        if (angleIdx === 1 || angleIdx === 3) {
          canvas.width = h;
          canvas.height = w;
        } else {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.save();
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((angleIdx * Math.PI) / 2);
        ctx.drawImage(video, -w / 2, -h / 2, w, h);
        ctx.restore();

        const lum = new ZXing.HTMLCanvasElementLuminanceSource(canvas);
        const bin = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(lum));
        const res = zxingReader.decode(bin);
        if (res && res.getText()) onSuccess(res.getText());
      } catch {}
    }
  }, 60);
}

// ==================== 5. Audio & Vibration Feedback ====================
function playScannerFeedback(type = 'success') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.value = 320;
        gain.gain.value = 0.14;
        osc.start();
        osc.stop(ctx.currentTime + 0.16);
        if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
      } else if (type === 'duplicate') {
        osc.type = 'sine';
        osc.frequency.value = 520;
        gain.gain.value = 0.12;
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
        if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
      } else {
        osc.type = 'sine';
        osc.frequency.value = 1100;
        gain.gain.value = 0.15;
        osc.start();
        osc.stop(ctx.currentTime + 0.11);
        if (navigator.vibrate) navigator.vibrate(90);
      }
    }
  } catch {}
}

// ==================== 6. Grouping Logic & Accuracy Verification ====================
function validateGs1CheckDigit(digits) {
  const s = String(digits || '').trim();
  if (!/^\d{8}$|^\d{12,14}$/.test(s)) return true; // Only validate standard GTIN/EAN/UPC lengths
  const body = s.slice(0, -1);
  const expected = Number(s[s.length - 1]);
  let sum = 0;
  for (let i = body.length - 1, pos = 0; i >= 0; i--, pos++) {
    const n = Number(body[i]);
    sum += (pos % 2 === 0) ? n * 3 : n;
  }
  const calc = (10 - (sum % 10)) % 10;
  return calc === expected;
}

const _camConsensus = { text: '', count: 0, time: 0 };
function handleCameraScanCandidate(rawText) {
  const raw = String(rawText || '').trim();
  if (!raw) return;

  // Reject single-frame misread 1D barcodes with invalid GS1 check digit
  if (/^\d+$/.test(raw) && !validateGs1CheckDigit(raw)) return;

  // Reject GS1 DataMatrix with corrupted GTIN-14 check digit
  const m01 = raw.match(/^(?:\][A-Za-z][0-9])?(?:\(01\)|01)(\d{14})/);
  if (m01 && !validateGs1CheckDigit(m01[1])) return;

  const now = Date.now();
  if (_camConsensus.text === raw && now - _camConsensus.time < 900) {
    _camConsensus.count++;
    _camConsensus.time = now;
  } else {
    _camConsensus.text = raw;
    _camConsensus.count = 1;
    _camConsensus.time = now;
  }

  // Require 2 matching reads within 900ms to prevent tilt/glare/mirrored misreads
  if (_camConsensus.count >= 2) {
    _camConsensus.count = 0;
    handleRawScanDetection(raw);
  }
}

function handleRawScanDetection(rawText) {
  const raw = String(rawText || '').trim();
  if (!raw) return;

  const now = Date.now();
  if (lastScanLock.text === raw && now - lastScanLock.time < 1800) return;
  lastScanLock = { text: raw, time: now };

  processScannedCode(raw);
}

function processScannedCode(rawInput, directProduct = null) {
  const { product, parsed } = directProduct
    ? { product: directProduct, parsed: parseBarcodeGS1(rawInput) }
    : findProductByCodeOrGTIN(rawInput, rawInput);

  const rawLine = parsed.raw || rawInput;
  const gtinKey = parsed.gtin13 || parsed.gtin14 || parsed.gtin || rawLine;

  if (!product) {
    playScannerFeedback('error');
    addUnregisteredGroup(gtinKey, rawLine, parsed);
    showToast('⚠️ صنف غير مسجل — يمكنك ربطه بالضغط على "ربط GTIN"');
    return;
  }

  // Group key: prefer Code, fallback to Name+ActiveIngredient
  const groupKey = product.Code || `${product.Name}__${product.ActiveIngredient}`;
  let existingGroup = window.scannerSession.groups.find(g => g.key === groupKey);

  if (!existingGroup) {
    existingGroup = {
      key: groupKey,
      code: product.Code || gtinKey,
      gtin: gtinKey,
      name: product.Name || product.NameAr || 'صنف غير مسمى',
      nameAr: product.NameAr || '',
      activeIngredient: product.ActiveIngredient || 'غير محددة',
      imageUrl: product.imageUrl || '',
      qrs: []
    };
    window.scannerSession.groups.unshift(existingGroup);
  } else {
    // Move updated group to top so user sees it immediately
    window.scannerSession.groups = [
      existingGroup,
      ...window.scannerSession.groups.filter(g => g.key !== groupKey)
    ];
  }

  // Check if exact same raw QR is already recorded under this item
  const alreadyHasExactQR = existingGroup.qrs.some(q => q.raw === rawLine);
  if (alreadyHasExactQR) {
    playScannerFeedback('duplicate');
    showToast(`ℹ️ هذا الـ QR مسجل بالفعل تحت ${existingGroup.name}`);
  } else {
    existingGroup.qrs.unshift({
      raw: rawLine,
      exp: parsed.exp || '',
      lot: parsed.lot || '',
      sn: parsed.sn || '',
      scannedAt: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    });
    playScannerFeedback('success');
    showToast(`✅ تم إضافة QR تحت: ${existingGroup.name}`);
  }

  persistScannerGroups();
  renderScannedGroups(groupKey);
}

function addUnregisteredGroup(gtinKey, rawLine, parsed) {
  const groupKey = `UNREG_${gtinKey}`;
  let grp = window.scannerSession.groups.find(g => g.key === groupKey);
  if (!grp) {
    grp = {
      key: groupKey,
      unregistered: true,
      code: gtinKey,
      gtin: gtinKey,
      name: `صنف غير مسجل (${gtinKey})`,
      activeIngredient: 'اضغط "ربط بصنف" لتحديد الاسم والمادة الفعالة',
      qrs: []
    };
    window.scannerSession.groups.unshift(grp);
  }
  if (!grp.qrs.some(q => q.raw === rawLine)) {
    grp.qrs.unshift({ raw: rawLine, exp: parsed.exp || '', lot: parsed.lot || '', sn: parsed.sn || '' });
  }
  persistScannerGroups();
  renderScannedGroups(groupKey);
}

function persistScannerGroups() {
  // In-memory only during active scan; saved directly to Supabase on Save Session.
}

function renderScannedGroups(highlightKey = null) {
  const listEl = document.getElementById('scannedItemsList');
  if (!listEl) return;

  const groups = window.scannerSession.groups;
  const totalQrs = groups.reduce((acc, g) => acc + g.qrs.length, 0);
  document.getElementById('scannedItemsCount').textContent = groups.length;
  document.getElementById('scannedQrsTotalCount').textContent = totalQrs;

  if (groups.length === 0) {
    const emptyTitle = (typeof currentLang !== 'undefined' && currentLang === 'en') ? 'No scanned items yet' : 'لا توجد أصناف ممسوحة بعد';
    const emptyDesc = typeof t === 'function' ? t('scannerEmptyList') : 'امسح أي باركود أو DataMatrix ليظهر اسم الصنف ومادته الفعالة وتحته جميع الـ QRs الخاصة به.';
    listEl.innerHTML = `
      <div class="card" style="text-align:center; padding:36px; color:var(--text-muted);">
        <i class="fa-solid fa-qrcode fa-3x" style="color:var(--orange-500); margin-bottom:10px;"></i>
        <p style="font-weight:700;">${emptyTitle}</p>
        <p style="font-size:0.82rem;">${emptyDesc}</p>
      </div>`;
    return;
  }

  window._lbGalleries = window._lbGalleries || {};
  window._lbGalleries['scanner'] = groups.map(grp => ({
    url: grp.imageUrl ? (typeof formatAlDawaaMediaUrl === 'function' ? formatAlDawaaMediaUrl(grp.imageUrl) : grp.imageUrl) : '',
    name: grp.name || 'Product',
    qty: (grp.qrs || []).length || 1
  }));

  listEl.innerHTML = groups.map((grp, grpIdx) => {
    const isFlash = grp.key === highlightKey ? 'flash-update' : '';
    const borderCol = grp.unregistered ? 'var(--red-600)' : 'var(--navy-900)';
    return `
      <div class="qr-item-group-card ${isFlash}" style="border-inline-start-color:${borderCol};">
        <div class="qr-item-header">
          <div style="display:flex; gap:12px; align-items:flex-start;">
            <div class="product-thumb-box large" ${grp.imageUrl ? `onclick="openImageLightbox('${escapeAttr(grp.imageUrl)}', '${escapeAttr(grp.name)}', { galleryKey: 'scanner', index: ${grpIdx}, qty: ${(grp.qrs || []).length || 1} })" title="اضغط للتكبير والزوم"` : ''}>
              ${grp.imageUrl
                ? `<img src="${escapeAttr(grp.imageUrl)}" alt="${escapeAttr(grp.name)}" onerror="this.outerHTML='<i class=\\'fa-solid fa-pills fa-2x\\' style=\\'color:var(--navy-900);\\'></i>'" />`
                : `<i class="fa-solid fa-pills fa-2x" style="color:var(--navy-900);"></i>`}
            </div>
            <div>
              <div class="qr-item-title bidi-text">${escapeHtml(grp.name)}</div>
              <div class="qr-item-active bidi-text">
                <i class="fa-solid fa-flask"></i> ${escapeHtml(grp.activeIngredient || 'N/A')}
              </div>
              <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">
                Code: <span class="ltr-code">${escapeHtml(grp.code)}</span>
                ${grp.gtin ? ` | GTIN: <span class="ltr-code">${escapeHtml(grp.gtin)}</span>` : ''}
              </div>
            </div>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <span class="badge badge-orange">${grp.qrs.length} QR</span>
            ${grp.unregistered ? `<button class="btn btn-sm btn-orange" onclick="openLinkGtinModal('${escapeAttr(grp.gtin)}')">🔗 ربط</button>` : ''}
            <button class="btn btn-sm btn-orange" onclick="showProductQrModal('${escapeAttr(grp.qrs[0]?.raw || grp.gtin || grp.code)}', '${escapeAttr(grp.name)}', '${escapeAttr(grp.activeIngredient)}')" title="عرض QR قابل للمسح">
              <i class="fa-solid fa-qrcode"></i>
            </button>
            <button class="btn btn-sm btn-outline" onclick="copyGroupQrs('${escapeAttr(grp.key)}')" title="نسخ كل QRs هذا الصنف">
              <i class="fa-solid fa-copy"></i>
            </button>
            <button class="btn btn-sm btn-danger" onclick="removeScannerGroup('${escapeAttr(grp.key)}')" title="حذف الصنف">✕</button>
          </div>
        </div>

        <div class="qr-lines-list">
          ${grp.qrs.map((q, idx) => `
            <div class="qr-line-row">
              <div style="flex:1; min-width:0;">
                <div class="qr-line-raw compact" title="${escapeAttr(q.raw)}">${escapeHtml(q.raw)}</div>
                ${(q.exp || q.lot || q.sn) ? `
                  <div class="qr-meta-chips ltr-code">
                    ${q.exp ? `<span class="badge badge-navy">EXP: ${escapeHtml(q.exp)}</span>` : ''}
                    ${q.lot ? `<span class="badge badge-navy">LOT: ${escapeHtml(q.lot)}</span>` : ''}
                    ${q.sn ? `<span class="badge badge-navy">SN: ${escapeHtml(q.sn)}</span>` : ''}
                  </div>` : ''}
              </div>
              <div style="display:flex; gap:4px; flex-shrink:0;">
                <button class="btn btn-sm btn-orange" onclick="showProductQrModal('${escapeAttr(q.raw)}', '${escapeAttr(grp.name)}', '${escapeAttr(grp.activeIngredient)}')" title="عرض QR">
                  <i class="fa-solid fa-qrcode"></i> QR
                </button>
                <button class="btn btn-sm btn-primary" onclick="copyTextToClipboard('${escapeAttr(q.raw)}')">
                  <i class="fa-solid fa-copy"></i> ${typeof t === 'function' ? t('btnCopy') : 'نسخ'}
                </button>
                <button class="btn btn-sm btn-danger" onclick="removeSingleQr('${escapeAttr(grp.key)}', ${idx})">✕</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
  }).join('');
}

async function removeScannerGroup(key) {
  const ok = await showCssArtConfirm('Delete Scanned Item', 'تأكيد حذف هذا الصنف وجميع الـ QRs الخاصة به؟\nConfirm delete this item & its QRs?');
  if (!ok) return;
  window.scannerSession.groups = window.scannerSession.groups.filter(g => g.key !== key);
  persistScannerGroups();
  renderScannedGroups();
  showToast('🗑️ تم حذف الصنف');
}

async function removeSingleQr(groupKey, idx) {
  const ok = await showCssArtConfirm('Delete QR Line', 'تأكيد حذف سطر الـ QR هذا؟\nConfirm delete this QR line?');
  if (!ok) return;
  const grp = window.scannerSession.groups.find(g => g.key === groupKey);
  if (!grp) return;
  grp.qrs.splice(idx, 1);
  if (grp.qrs.length === 0) {
    window.scannerSession.groups = window.scannerSession.groups.filter(g => g.key !== groupKey);
  }
  persistScannerGroups();
  renderScannedGroups();
  showToast('🗑️ تم حذف الـ QR');
}

function copyGroupQrs(groupKey) {
  const grp = window.scannerSession.groups.find(g => g.key === groupKey);
  if (!grp) return;
  copyTextToClipboard(grp.qrs.map(q => q.raw).join('\n'));
}

function copyAllScannedQrs() {
  const lines = [];
  window.scannerSession.groups.forEach(g => {
    lines.push(`=== ${g.name} (${g.activeIngredient}) ===`);
    g.qrs.forEach(q => lines.push(q.raw));
  });
  if (lines.length === 0) return showToast('لا توجد QRs لنسخها');
  copyTextToClipboard(lines.join('\n'));
}

async function clearAllScannerData() {
  if (window.scannerSession.groups.length > 0) {
    const ok = await showCssArtConfirm('Clear Scan Session', 'مسح جميع الأصناف والـ QRs الممسوحة في هذه الجلسة؟\nClear all scanned items?');
    if (!ok) return;
  }
  window.scannerSession.groups = [];
  lastScanLock = { text: '', time: 0 };
  localStorage.removeItem('mirs_scanner_groups');
  renderScannedGroups();
}

// ==================== 7. Manual Input & Name Search ====================
function toggleScannerSearchMode() {
  window.scannerInputMode = window.scannerInputMode === 'code' ? 'search' : 'code';
  const btn = document.getElementById('scannerSearchToggleBtn');
  const inp = document.getElementById('scannerManualCode');
  const leftCol = document.querySelector('.scanner-left-column');
  document.getElementById('scannerSearchSuggestions').innerHTML = '';
  const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
  if (window.scannerInputMode === 'search') {
    btn.classList.replace('btn-outline', 'btn-orange');
    if (leftCol) leftCol.classList.add('search-mode-active');
    inp.placeholder = isEn ? 'Search by drug name or active ingredient...' : 'ابحث باسم الدواء أو المادة الفعالة...';
    if ((inp.value || '').trim().length >= 2) handleScannerManualInput();
  } else {
    btn.classList.replace('btn-orange', 'btn-outline');
    if (leftCol) leftCol.classList.remove('search-mode-active');
    inp.placeholder = isEn ? 'Scan barcode or type Code / QR manually...' : 'امسح بالباركود أو اكتب الكود/الـ QR يدوياً...';
  }
  inp.focus();
}

function handleScannerManualInput() {
  if (window.scannerInputMode !== 'search') return;
  const q = (document.getElementById('scannerManualCode')?.value || '').trim().toLowerCase();
  const box = document.getElementById('scannerSearchSuggestions');
  if (!box) return;
  if (q.length < 2) { box.innerHTML = ''; return; }

  const qCompact = q.replace(/\s+/g, '');
  const tokens = q.split(/\s+/).filter(Boolean);

  const matchProduct = (name, nameAr, active, code) => {
    const hay = `${name} ${nameAr} ${active} ${code}`.toLowerCase();
    if (hay.includes(q)) return true;
    if (tokens.length > 1 && tokens.every(tk => hay.includes(tk))) return true;
    if (qCompact.length >= 3 && hay.replace(/\s+/g, '').includes(qCompact)) return true;
    return false;
  };

  let matches = (window.productsDB || []).filter(p =>
    matchProduct(p.Name || '', p.NameAr || '', p.ActiveIngredient || '', p.Code || '')
  ).slice(0, 15);

  if (matches.length === 0 && Array.isArray(window.DRUGS_DB)) {
    matches = window.DRUGS_DB.filter(d =>
      matchProduct(d['Item Name'] || '', '', '', String(d.Code || ''))
    ).slice(0, 15).map(d => ({
      Code: String(d.Code || ''),
      Name: d['Item Name'] || '',
      ActiveIngredient: '',
      imageUrl: ''
    }));
  }

  if (matches.length === 0) {
    box.innerHTML = `<div style="padding:8px 10px; font-size:0.8rem; color:var(--text-muted); text-align:center;">لا توجد نتائج مطابقة</div>`;
    return;
  }

  box.innerHTML = matches.map(p => `
    <div style="display:flex; align-items:center; gap:8px; padding:7px 10px; border:1px solid var(--border); border-radius:6px; margin-bottom:4px; cursor:pointer; background:#fff;"
         onclick='selectScannerSearchProduct(${JSON.stringify(p).replace(/'/g, "&#39;")})'>
      <div class="product-thumb-box" style="width:36px; height:36px;">
        ${p.imageUrl ? `<img src="${escapeAttr(p.imageUrl)}" onerror="this.outerHTML='<i class=\\'fa-solid fa-pills\\'></i>'" />` : `<i class="fa-solid fa-pills" style="color:var(--navy-900);"></i>`}
      </div>
      <div style="flex:1; min-width:0;">
        <div style="font-weight:700; font-size:0.84rem; color:var(--navy-900);">${escapeHtml(p.Name)}</div>
        <div style="font-size:0.75rem; color:var(--orange-600);">${escapeHtml(p.ActiveIngredient || '')} (${escapeHtml(p.Code)})</div>
      </div>
    </div>
  `).join('');
}

function selectScannerSearchProduct(prod) {
  document.getElementById('scannerSearchSuggestions').innerHTML = '';
  document.getElementById('scannerManualCode').value = '';
  processScannedCode(prod.Code || prod.Name, prod);
}

function handleScannerManualInputKey(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    processManualScannerCode();
  }
}

function processManualScannerCode() {
  const inp = document.getElementById('scannerManualCode');
  const val = (inp.value || '').trim();
  if (!val) return;
  if (window.scannerInputMode === 'search') {
    handleScannerManualInput();
    return;
  }
  processScannedCode(val);
  inp.value = '';
}

// ==================== 8. Link Unregistered GTIN Modal ====================
function openLinkGtinModal(gtinVal) {
  let prefill = (gtinVal || '').trim();
  if (!prefill) {
    const firstUnreg = (window.scannerSession?.groups || []).find(g => g.unregistered && g.gtin);
    if (firstUnreg) prefill = firstUnreg.gtin;
  }
  const gtinInp = document.getElementById('inputLinkGtinValue');
  gtinInp.value = prefill;
  gtinInp.readOnly = Boolean(prefill);
  document.getElementById('inputLinkItemSearchOrCode').value = '';
  document.getElementById('gtinLinkSuggestions').innerHTML = '';
  document.getElementById('chkNewItemEntry').checked = false;
  document.getElementById('boxNewItemFields').style.display = 'none';
  window._selectedLinkProduct = null;
  document.getElementById('modalLinkGtin').classList.add('open');
  setTimeout(() => document.getElementById('inputLinkItemSearchOrCode')?.focus(), 60);
}

function toggleNewGtinFields() {
  const checked = document.getElementById('chkNewItemEntry').checked;
  document.getElementById('boxNewItemFields').style.display = checked ? 'grid' : 'none';
}

function renderGtinLinkSuggestions() {
  const q = (document.getElementById('inputLinkItemSearchOrCode').value || '').trim().toLowerCase();
  const box = document.getElementById('gtinLinkSuggestions');
  if (q.length < 2) { box.innerHTML = ''; return; }
  const matches = window.productsDB.filter(p =>
    (p.Name && p.Name.toLowerCase().includes(q)) ||
    (p.NameAr && p.NameAr.toLowerCase().includes(q)) ||
    (p.ActiveIngredient && p.ActiveIngredient.toLowerCase().includes(q)) ||
    (p.Code && p.Code.toLowerCase().includes(q))
  ).slice(0, 12);

  if (matches.length === 0) {
    box.innerHTML = `<div style="padding:8px; font-size:0.8rem; color:var(--text-muted);">لا توجد نتائج مطابقة في قاعدة البيانات</div>`;
    return;
  }

  box.innerHTML = matches.map(p => `
    <div style="padding:7px 10px; border:1px solid var(--border); border-radius:8px; margin-bottom:4px; cursor:pointer; display:flex; align-items:center; gap:8px;"
         onclick='pickProductForGtinLink(${JSON.stringify(p).replace(/'/g, "&#39;")})'>
      ${p.imageUrl ? `<img src="${escapeAttr(p.imageUrl)}" style="width:34px; height:34px; object-fit:contain; border-radius:6px;" onerror="this.style.display='none'" />` : ''}
      <div style="min-width:0; flex:1;">
        <strong>${escapeHtml(p.Name)}</strong> <small class="ltr-code">(${escapeHtml(p.Code)})</small>
        <div style="font-size:0.75rem; color:var(--orange-600);">${escapeHtml(p.ActiveIngredient || '')}</div>
      </div>
    </div>
  `).join('');
}

function pickProductForGtinLink(prod) {
  window._selectedLinkProduct = prod;
  document.getElementById('inputLinkItemSearchOrCode').value = `${prod.Name} (${prod.Code})`;
  document.getElementById('gtinLinkSuggestions').innerHTML = `<span class="badge badge-emerald">تم اختيار: ${escapeHtml(prod.Name)}</span>`;
}

function saveGtinLink() {
  const gtin = document.getElementById('inputLinkGtinValue').value.trim();
  if (!gtin) return showToast('لا يوجد GTIN للربط');

  let prod = window._selectedLinkProduct;
  if (document.getElementById('chkNewItemEntry').checked) {
    const name = document.getElementById('newLinkItemNameEn').value.trim();
    const active = document.getElementById('newLinkItemActive').value.trim();
    const code = document.getElementById('newLinkItemCode').value.trim() || gtin;
    if (!name) return showToast('أدخل اسم الصنف الجديد');
    prod = { Code: code, GTIN: gtin, Name: name, NameAr: '', ActiveIngredient: active || 'غير محددة', imageUrl: '' };
    window.productsDB.unshift(prod);
  }

  if (!prod) return showToast('اختر صنفاً أو أنشئ صنفاً جديداً');

  // Auto-update in-memory master productsDB entry with this GTIN as well
  const masterItem = window.productsDB.find(p => p.Code === prod.Code && prod.Code);
  if (masterItem) {
    const existingGtins = Array.isArray(masterItem.GTIN)
      ? masterItem.GTIN.map(String)
      : String(masterItem.GTIN || '').split(/[,;\s]+/).filter(Boolean);
    if (!existingGtins.includes(gtin)) {
      existingGtins.push(gtin);
      masterItem.GTIN = existingGtins;
    }
  }

  window.customGtinMappings[gtin] = prod;
  localStorage.setItem('mirs_custom_gtin_mappings', JSON.stringify(window.customGtinMappings));
  buildMasterBarcodeIndex();

  // Re-resolve any unregistered group matching this GTIN (including 13/14-digit zero variants)
  const gtinVariants = new Set([gtin, gtin.replace(/^0+/, ''), gtin.length === 13 ? '0' + gtin : gtin, gtin.length === 14 && gtin.startsWith('0') ? gtin.slice(1) : gtin]);
  const unregGroups = window.scannerSession.groups.filter(g => g.unregistered && (gtinVariants.has(g.gtin) || gtinVariants.has(g.code)));
  if (unregGroups.length > 0) {
    const keysToRemove = new Set(unregGroups.map(g => g.key));
    const oldQrs = unregGroups.flatMap(g => g.qrs);
    window.scannerSession.groups = window.scannerSession.groups.filter(g => !keysToRemove.has(g.key));
    oldQrs.reverse().forEach(q => processScannedCode(q.raw, prod));
  }

  closeModal('modalLinkGtin');
  showToast('✅ تم ربط الـ GTIN بالصنف وتحديث الماستر بنجاح');
}

// ==================== 9. Save Scan Session to Form / Patient / Standalone ====================
function saveScannedSession() {
  if (typeof handleSaveScannedSessionToMirs === 'function') {
    handleSaveScannedSessionToMirs(window.scannerSession);
  } else {
    persistScannerGroups();
    showToast('✅ تم حفظ جلسة المسح');
    closeBarcodeScanner();
  }
}

// Utilities
function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast('📋 تم النسخ!')).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast('📋 تم النسخ!');
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function escapeAttr(str) {
  return String(str ?? '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}
