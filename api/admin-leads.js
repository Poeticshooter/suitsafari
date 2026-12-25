'use strict';

const crypto = require('crypto');
const { dbConfigured } = require('../lib/config');

/** Timing-safe token compare (hash first so length does not leak). */
function tokenMatches(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || !expected) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  res.setHeader('Cache-Control', 'no-store');

  if (!process.env.OWNER_TOKEN || !dbConfigured()) {
    return res.status(503).json({ error: 'Admin is not configured yet.' });
  }
  if (!tokenMatches(req.headers['x-owner-token'], process.env.OWNER_TOKEN)) {
    return res.status(401).json({ error: 'Invalid owner token.' });
  }

  try {
    const base = process.env.SUPABASE_URL.replace(/\/+$/, '');
    const url = `${base}/rest/v1/suitsafari_leads?select=*&order=created_at.desc&limit=100`;
    const response = await fetch(url, {
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });
    if (!response.ok) {
      console.error('suitsafari admin fetch failed', response.status);
      return res.status(502).json({ error: 'Could not load leads.' });
    }
    const leads = await response.json();
    return res.status(200).json({ ok: true, leads: Array.isArray(leads) ? leads : [] });
  } catch (err) {
    console.error('suitsafari admin fetch error', err && err.message);
    return res.status(502).json({ error: 'Could not load leads.' });
  }
};

module.exports.tokenMatches = tokenMatches;
