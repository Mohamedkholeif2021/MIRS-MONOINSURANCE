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
    const chiRes = await fetch('https://www.chi.gov.sa/servicesdirectory/pages/eservices-checkinsurance.aspx?servicename=checkinsurance', {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    const html = await chiRes.text();
    const hasCaptchaOrWaf = /captcha|recaptcha|turnstile|__REQUESTDIGEST|Access Denied/i.test(html);

    return res.status(200).json({
      requiresPortalOrApi: true,
      blockedBy: hasCaptchaOrWaf ? 'CHI Portal requires CAPTCHA / SharePoint session token' : 'No CHI_UPSTREAM_API_URL configured',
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
