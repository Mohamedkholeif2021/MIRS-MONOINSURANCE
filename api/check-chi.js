// Vercel Serverless Function: /api/check-chi
// Proxies CHI Insurance Policy Check without leaving the MIRS page.
// Note: If CHI's portal enforces CAPTCHA/WAF, this endpoint reports it cleanly
// so you can plug in an official NPHIES / CHI API key via Vercel Env Vars.

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { nationalId, policyNumber } = req.body || {};
  if (!nationalId && !policyNumber) {
    return res.status(400).json({ error: 'nationalId or policyNumber is required' });
  }

  // If you set an official/licensed API endpoint in Vercel Environment Variables:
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

  // Otherwise, attempt CHI portal probe and detect SharePoint/CAPTCHA/WAF protection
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
}
