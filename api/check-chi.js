// Vercel Serverless Function: /api/check-chi (CommonJS)
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { nationalId, policyNumber } = req.body || {};
  if (!nationalId && !policyNumber) {
    return res.status(400).json({ error: 'nationalId or policyNumber is required' });
  }

  const upstreamUrl = process.env.CHI_UPSTREAM_API_URL;
  const upstreamKey = process.env.CHI_UPSTREAM_API_KEY;

  if (upstreamUrl) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (upstreamKey) headers['Authorization'] = `Bearer ${upstreamKey}`;
      const upRes = await fetch(upstreamUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ nationalId, policyNumber })
      });
      const data = await upRes.json();
      return res.status(upRes.status).json(data);
    } catch (err) {
      return res.status(502).json({ error: 'Upstream CHI API error', details: err.message });
    }
  }

  try {
    const iaRes = await fetch('https://www.ia.gov.sa/ar/CheckHealthInsurance', {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    const html = await iaRes.text();
    const hasCaptchaOrWaf = /recaptcha|grecaptcha|__VIEWSTATE|__doPostBack/i.test(html);

    return res.status(200).json({
      requiresPortalOrApi: true,
      portalUrl: 'https://www.ia.gov.sa/ar/CheckHealthInsurance',
      blockedBy: hasCaptchaOrWaf
        ? 'بوابة هيئة التأمين (ia.gov.sa) محمية بـ Google reCAPTCHA v3 — افتح البوابة للتحقق أو اربط API رسمي'
        : 'No CHI_UPSTREAM_API_URL configured',
      nationalId,
      policyNumber
    });
  } catch (err) {
    return res.status(200).json({
      requiresPortalOrApi: true,
      blockedBy: err.message,
      nationalId,
      policyNumber
    });
  }
};
