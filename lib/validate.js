'use strict';

/** Pure lead validation — shared shape between the form and the API. */

const { SERVICE_IDS } = require('./config');

const SLOTS = [
  'Morning (10 am – 12 pm)',
  'Afternoon (12 – 4 pm)',
  'Evening (4 – 7 pm)',
  'Evening (7 – 9 pm)',
  'Flexible — call me',
];

/** Normalise an Indian mobile to 10 digits, or return null. */
function normalizePhone(raw) {
  if (typeof raw !== 'string') return null;
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/**
 * Validate a measurement-booking lead.
 * @param {object} input raw request body
 * @param {Date} [now] injectable clock for tests (date compared in IST)
 * @returns {{ok:true, lead:object} | {ok:false, errors:Object<string,string>}}
 */
function validateLead(input, now = new Date()) {
  const errors = {};
  const body = input && typeof input === 'object' ? input : {};

  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 80) errors.name = 'Please enter your name.';

  const phone = normalizePhone(body.phone);
  if (!phone) errors.phone = 'Please enter a valid 10-digit mobile number.';

  const service = typeof body.service === 'string' ? body.service.trim() : '';
  if (!SERVICE_IDS.includes(service)) errors.service = 'Please choose a service.';

  const preferredDate = typeof body.preferredDate === 'string' ? body.preferredDate.trim() : '';
  if (!isValidDateString(preferredDate)) {
    errors.preferredDate = 'Please pick a preferred date.';
  } else {
    // Compare against today in Asia/Kolkata so a late-evening booking for
    // "today" is not rejected by a UTC date rollover.
    const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
    const max = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000);
    const maxIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(max);
    if (preferredDate < todayIst) errors.preferredDate = 'Please pick a date from today onwards.';
    else if (preferredDate > maxIst) errors.preferredDate = 'Please pick a date within the next 6 months.';
  }

  const preferredSlot = typeof body.preferredSlot === 'string' ? body.preferredSlot.trim() : '';
  if (!SLOTS.includes(preferredSlot)) errors.preferredSlot = 'Please choose a time slot.';

  const area = typeof body.area === 'string' ? body.area.trim().replace(/\s+/g, ' ') : '';
  if (area.length > 200) errors.area = 'Area note is too long (200 characters max).';

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (message.length > 1000) errors.message = 'Message is too long (1000 characters max).';

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    lead: {
      name,
      phone,
      service,
      preferred_date: preferredDate,
      preferred_slot: preferredSlot,
      area: area || null,
      message: message || null,
      source: 'website',
      status: 'new',
    },
  };
}

module.exports = { SLOTS, normalizePhone, isValidDateString, validateLead };
