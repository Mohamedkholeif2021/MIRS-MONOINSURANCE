// Vercel Serverless Proxy: /api/sb (CommonJS for zero-config Vercel static+API deployments)
// Keeps SUPABASE_URL and SUPABASE_ANON_KEY 100% hidden inside Vercel Environment Variables.

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    return res.status(500).json({ error: 'Supabase env vars not configured on Vercel' });
  }

  // GET: Proxy file download/preview from Supabase Storage without exposing SUPABASE_URL
  if (req.method === 'GET' && req.query && req.query.file === '1') {
    const bucket = String(req.query.bucket || 'mirs_attachments');
    const filePath = String(req.query.path || '');
    if (!filePath || filePath.includes('..')) return res.status(400).send('Invalid path');
    const fileUrl = `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${filePath}`;
    const fRes = await fetch(fileUrl);
    if (!fRes.ok) return res.status(fRes.status).send('File not found');
    const ct = fRes.headers.get('content-type') || 'application/octet-stream';
    res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buf = Buffer.from(await fRes.arrayBuffer());
    return res.status(200).send(buf);
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { table, action, data, match, select = '*', order, limit, gte, inFilter, bucket, path, base64, contentType } = req.body || {};

  // Storage Upload
  if (action === 'storage_upload') {
    const bkt = bucket || 'mirs_attachments';
    const buffer = Buffer.from(base64, 'base64');
    const upRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${bkt}/${path}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': contentType || 'application/octet-stream'
      },
      body: buffer
    });
    const txt = await upRes.text();
    if (!upRes.ok) return res.status(upRes.status).send(txt);
    const proxyUrl = `/api/sb?file=1&bucket=${encodeURIComponent(bkt)}&path=${encodeURIComponent(path)}`;
    return res.status(200).json({ publicUrl: proxyUrl });
  }

  // Storage Remove
  if (action === 'storage_remove') {
    const bkt = bucket || 'mirs_attachments';
    const rmRes = await fetch(`${SUPABASE_URL}/storage/v1/object/${bkt}/${path}`, {
      method: 'DELETE',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    });
    return res.status(rmRes.status).json({ ok: rmRes.ok });
  }

  const allowedTables = ['mirs_pharmacies', 'mirs_patients', 'mirs_queue_history', 'mirs_qr_sessions', 'mirs_attachments'];
  if (!allowedTables.includes(table)) {
    return res.status(403).json({ error: 'Table not allowed' });
  }

  const params = new URLSearchParams();
  if (select) params.set('select', select);
  if (match && typeof match === 'object') {
    for (const [k, v] of Object.entries(match)) {
      params.set(k, `eq.${v}`);
    }
  }
  if (gte && typeof gte === 'object') {
    for (const [k, v] of Object.entries(gte)) {
      params.append(k, `gte.${v}`);
    }
  }
  if (inFilter && typeof inFilter === 'object') {
    for (const [k, arr] of Object.entries(inFilter)) {
      if (Array.isArray(arr) && arr.length) {
        const list = arr.map(v => `"${String(v).replace(/"/g, '\\"')}"`).join(',');
        params.append(k, `in.(${list})`);
      }
    }
  }
  if (order) params.set('order', order);
  if (limit) params.set('limit', String(limit));

  const url = `${SUPABASE_URL}/rest/v1/${table}?${params.toString()}`;
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: action === 'upsert' ? 'resolution=merge-duplicates,return=representation' : 'return=representation'
  };

  let method = 'GET';
  let body = undefined;
  if (action === 'insert' || action === 'upsert') {
    method = 'POST';
    body = JSON.stringify(data);
  } else if (action === 'update') {
    method = 'PATCH';
    body = JSON.stringify(data);
  } else if (action === 'delete') {
    method = 'DELETE';
  }

  try {
    const sbRes = await fetch(url, { method, headers, body });
    const text = await sbRes.text();
    res.status(sbRes.status).send(text);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
};
