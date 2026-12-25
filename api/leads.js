'use strict';

const { validateLead } = require('../lib/validate');
const { dbConfigured } = require('../lib/config');

// Basic in-memory rate limit (per warm instance): 5 submissions / 10 min / IP.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map();

function rateLimited(ip, now = Date.now()) {
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (!times.some((t) => now - t < WINDOW_MS)) hits.delete(key);
    }
  }
  return false;
}

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  // Honeypot: real visitors never fill the hidden "website" field.
  // Pretend success so bots learn nothing, store nothing.
  if (typeof body.website === 'string' && body.website.trim()) {
    return res.status(201).json({ ok: true });
  }

  if (rateLimited(clientIp(req))) {
    return res.status(429).json({ error: 'Too many requests. Please wait a few minutes and try again.' });
  }

  const result = validateLead(body);
  if (!result.ok) {
    return res.status(400).json({ error: 'Please check the form.', fields: result.errors });
  }

  if (!dbConfigured()) {
    // Honest failure — never pretend a lead was saved when it was not.
    return res.status(503).json({
      error: 'Online booking is not live yet. Please reach us on WhatsApp or try again shortly.',
    });
  }

  try {
    const base = process.env.SUPABASE_URL.replace(/\/+$/, '');
    const response = await fetch(`${base}/rest/v1/suitsafari_leads`, {
      method: 'POST',
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(result.lead),
    });
    if (!response.ok) {
      console.error('suitsafari lead insert failed', response.status);
      return res.status(502).json({ error: 'Could not save your booking. Please try WhatsApp instead.' });
    }
  } catch (err) {
    console.error('suitsafari lead insert error', err && err.message);
    return res.status(502).json({ error: 'Could not save your booking. Please try WhatsApp instead.' });
  }

  return res.status(201).json({ ok: true });
};

// Exposed for tests.
module.exports.rateLimited = rateLimited;
module.exports._hits = hits;
