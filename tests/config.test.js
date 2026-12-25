'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { getConfig, parsePrices, normalizeWhatsapp, dbConfigured } = require('../lib/config');
const { tokenMatches } = require('../api/admin-leads');
const { rateLimited, _hits } = require('../api/leads');

test('defaults: founder WhatsApp + confirmed prices, rest ask-on-WhatsApp', () => {
  const cfg = getConfig({});
  assert.equal(cfg.whatsappNumber, '919579171771');
  assert.deepEqual(cfg.prices, {
    shirts: '₹400',
    trousers: '₹600',
    kurtas: '₹500',
    'suits-blazers': null,
    alterations: null,
  });
  assert.match(cfg.business.address, /Navkaar Building.*Wagholi/);
  assert.match(cfg.business.mapsUrl, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  assert.equal(cfg.business.phoneHref, 'tel:+919579171771');
  assert.equal(cfg.services.length, 5);
  assert.equal(cfg.services[0].price, '₹400');
});

test('WHATSAPP_NUMBER env overrides the default; invalid falls back', () => {
  assert.equal(getConfig({ WHATSAPP_NUMBER: '98765 43210' }).whatsappNumber, '919876543210');
  assert.equal(getConfig({ WHATSAPP_NUMBER: 'not-a-number' }).whatsappNumber, '919579171771');
  assert.equal(normalizeWhatsapp('+91 95791 71771'), '919579171771');
  assert.equal(normalizeWhatsapp('123'), null);
  assert.equal(normalizeWhatsapp(undefined), null);
});

test('PRICES_JSON overrides defaults, can price suits, null hides a price', () => {
  const prices = parsePrices('{"shirts":"₹450","suits-blazers":"Ask in store","kurtas":null,"bogus":"₹1"}');
  assert.equal(prices.shirts, '₹450');
  assert.equal(prices.trousers, '₹600'); // untouched default
  assert.equal(prices.kurtas, null); // explicitly hidden
  assert.equal(prices['suits-blazers'], 'Ask in store');
  assert.equal('bogus' in prices, false);
});

test('broken PRICES_JSON falls back to founder defaults, never throws', () => {
  for (const raw of ['{oops', '[1,2]', '"str"', '', undefined, 42]) {
    assert.equal(parsePrices(raw).shirts, '₹400');
  }
});

test('dbConfigured needs both Supabase env vars', () => {
  assert.equal(dbConfigured({}), false);
  assert.equal(dbConfigured({ SUPABASE_URL: 'x' }), false);
  assert.equal(dbConfigured({ SUPABASE_URL: 'x', SUPABASE_SERVICE_ROLE_KEY: 'y' }), true);
});

test('owner token compare is exact', () => {
  assert.equal(tokenMatches('secret-token', 'secret-token'), true);
  assert.equal(tokenMatches('secret-tokem', 'secret-token'), false);
  assert.equal(tokenMatches('', 'secret-token'), false);
  assert.equal(tokenMatches(undefined, 'secret-token'), false);
  assert.equal(tokenMatches('anything', ''), false);
});

test('rate limit allows 5 then blocks within the window', () => {
  _hits.clear();
  const now = 1_000_000;
  for (let i = 0; i < 5; i++) assert.equal(rateLimited('1.2.3.4', now + i), false);
  assert.equal(rateLimited('1.2.3.4', now + 10), true);
  assert.equal(rateLimited('5.6.7.8', now + 10), false); // other IP unaffected
  assert.equal(rateLimited('1.2.3.4', now + 11 * 60 * 1000), false); // window passed
});
