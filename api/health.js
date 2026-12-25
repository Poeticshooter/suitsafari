'use strict';

const { dbConfigured, getConfig } = require('../lib/config');

module.exports = (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  // Booleans only — never echo env values.
  return res.status(200).json({
    ok: true,
    dbConfigured: dbConfigured(),
    whatsappConfigured: Boolean(getConfig().whatsappNumber),
  });
};
