// Vercel Serverless Function: /api/share
// Serves Open Graph metadata (attachment -> first drug image -> platform logo) for WhatsApp/Facebook/Telegram previews,
// and redirects human browsers directly to the highlighted patient card.

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toAbsoluteUrl(url, origin) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (u.startsWith('http://') || u.startsWith('https://')) return u;
  if (u.startsWith('//')) return `https:${u}`;
  if (u.startsWith('/')) return `${origin}${u}`;
  return `${origin}/${u}`;
}

function isImageAttachment(att) {
  const ft = String(att?.file_type || '').toLowerCase();
  const fn = String(att?.file_name || att?.file_url || '').toLowerCase();
  return ft.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)(\?|$)/i.test(fn);
}

module.exports = async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'monomirs.vercel.app';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = `${proto}://${host}`;

  const pid = String(req.query?.pid || '').trim();
  let ogTitle = String(req.query?.title || 'MIRS — Patient Insurance Card').trim();
  let ogDesc = String(req.query?.desc || 'View patient insurance refill details on MIRS').trim();
  let ogImage = toAbsoluteUrl(req.query?.img || '', origin) || `${origin}/og-logo.png`;

  const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (pid && SUPABASE_URL && SUPABASE_KEY) {
    const sbHeaders = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };
    try {
      const [attRes, ptRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/mirs_attachments?select=file_url,file_type,file_name&patient_id=eq.${encodeURIComponent(pid)}&order=created_at.desc`, { headers: sbHeaders }),
        fetch(`${SUPABASE_URL}/rest/v1/mirs_patients?select=patient_name,national_id,insurance_company,approval_number,drugs_list&id=eq.${encodeURIComponent(pid)}&limit=1`, { headers: sbHeaders })
      ]);

      let foundImage = '';
      if (attRes.ok) {
        const atts = await attRes.json();
        const imgAtt = Array.isArray(atts) ? atts.find(isImageAttachment) : null;
        if (imgAtt?.file_url) {
          foundImage = toAbsoluteUrl(imgAtt.file_url, origin);
        }
      }

      if (ptRes.ok) {
        const pts = await ptRes.json();
        const pt = Array.isArray(pts) ? pts[0] : null;
        if (pt) {
          const pName = pt.patient_name || pt.national_id || 'Patient';
          const comp = pt.insurance_company ? ` (${pt.insurance_company})` : '';
          ogTitle = `${pName}${comp} — MIRS`;
          ogDesc = [
            pt.national_id ? `ID: ${pt.national_id}` : '',
            pt.approval_number ? `Apr: ${pt.approval_number}` : '',
            Array.isArray(pt.drugs_list) && pt.drugs_list.length ? `${pt.drugs_list.length} item(s)` : ''
          ].filter(Boolean).join(' • ') || ogDesc;

          if (!foundImage && Array.isArray(pt.drugs_list)) {
            const firstDrugWithImg = pt.drugs_list.find(d => d && d.imageUrl);
            if (firstDrugWithImg?.imageUrl) {
              foundImage = toAbsoluteUrl(firstDrugWithImg.imageUrl, origin);
            }
          }
        }
      }

      if (foundImage) ogImage = foundImage;
    } catch (_) {}
  }

  const targetUrl = pid
    ? `${origin}/?tab=patients&filter=all&pid=${encodeURIComponent(pid)}`
    : `${origin}/`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escHtml(ogTitle)}</title>
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="MIRS Insurance" />
  <meta property="og:title" content="${escHtml(ogTitle)}" />
  <meta property="og:description" content="${escHtml(ogDesc)}" />
  <meta property="og:url" content="${escHtml(origin + (req.url || ''))}" />
  <meta property="og:image" content="${escHtml(ogImage)}" />
  <meta property="og:image:secure_url" content="${escHtml(ogImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escHtml(ogTitle)}" />
  <meta name="twitter:description" content="${escHtml(ogDesc)}" />
  <meta name="twitter:image" content="${escHtml(ogImage)}" />
  <meta http-equiv="refresh" content="0;url=${escHtml(targetUrl)}" />
</head>
<body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f4f8fb;color:#0f294a;">
  <p>Redirecting to MIRS card... <a href="${escHtml(targetUrl)}">Open Card</a></p>
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
</body>
</html>`);
};
