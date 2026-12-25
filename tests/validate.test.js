'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateLead, normalizePhone, SLOTS } = require('../lib/validate');

// Fixed clock: 2026-12-26 10:00 IST.
const NOW = new Date('2026-12-26T04:30:00.000Z');
const good = {
  name: '  Rohit   Sharma ',
  phone: '+91 98765 43210',
  service: 'shirts',
  preferredDate: '2026-12-27',
  preferredSlot: SLOTS[2],
  area: 'Wagholi',
  message: 'Slim fit, please.',
};

test('valid lead is normalised for the DB', () => {
  const r = validateLead(good, NOW);
  assert.equal(r.ok, true);
  assert.deepEqual(r.lead, {
    name: 'Rohit Sharma',
    phone: '9876543210',
    service: 'shirts',
    preferred_date: '2026-12-27',
    preferred_slot: SLOTS[2],
    area: 'Wagholi',
    message: 'Slim fit, please.',
    source: 'website',
    status: 'new',
  });
});

test('optional area/message become null', () => {
  const r = validateLead({ ...good, area: ' ', message: '' }, NOW);
  assert.equal(r.ok, true);
  assert.equal(r.lead.area, null);
  assert.equal(r.lead.message, null);
});

test('phone normalisation', () => {
  assert.equal(normalizePhone('9876543210'), '9876543210');
  assert.equal(normalizePhone('09876543210'), '9876543210');
  assert.equal(normalizePhone('+91-98765-43210'), '9876543210');
  assert.equal(normalizePhone('1234567890'), null); // must start 6-9
  assert.equal(normalizePhone('98765'), null);
  assert.equal(normalizePhone(9876543210), null);
  assert.equal(normalizePhone(undefined), null);
});

test('rejects bad name, phone, service, slot', () => {
  const r = validateLead({ ...good, name: 'R', phone: '123', service: 'shoes', preferredSlot: 'Midnight' }, NOW);
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ['name', 'phone', 'preferredSlot', 'service']);
});

test('rejects past, malformed and far-future dates; allows today (IST)', () => {
  assert.equal(validateLead({ ...good, preferredDate: '2026-12-25' }, NOW).ok, false);
  assert.equal(validateLead({ ...good, preferredDate: '2026-02-30' }, NOW).ok, false);
  assert.equal(validateLead({ ...good, preferredDate: '27-12-2026' }, NOW).ok, false);
  assert.equal(validateLead({ ...good, preferredDate: '2028-01-01' }, NOW).ok, false);
  assert.equal(validateLead({ ...good, preferredDate: '2026-12-26' }, NOW).ok, true);
});

test('rejects overlong area/message and non-object input', () => {
  assert.equal(validateLead({ ...good, area: 'x'.repeat(201) }, NOW).ok, false);
  assert.equal(validateLead({ ...good, message: 'x'.repeat(1001) }, NOW).ok, false);
  assert.equal(validateLead(null, NOW).ok, false);
  assert.equal(validateLead('nope', NOW).ok, false);
});
