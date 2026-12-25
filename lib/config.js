'use strict';

/**
 * SuitSafari public configuration.
 * Nothing here is invented: defaults are founder-confirmed values;
 * env vars override them. Unpriced services stay null => the site says
 * "Ask on WhatsApp for price" / falls back to the booking form.
 */

const SERVICES = [
  { id: 'shirts', label: 'Custom Shirts', blurb: 'Made to your measurements — collar, cuff, fit and fabric chosen by you.' },
  { id: 'trousers', label: 'Custom Trousers', blurb: 'Formal and casual trousers cut for your waist, length and preferred taper.' },
  { id: 'kurtas', label: 'Kurtas', blurb: 'Everyday and festive kurtas stitched to fit, not picked off a rack.' },
  { id: 'suits-blazers', label: 'Suits & Blazers', blurb: 'Occasion and office suits and blazers, measured, trialled and finished to fit.' },
  { id: 'alterations', label: 'Alterations & Fitting', blurb: 'Bring a garment that almost fits — we adjust it so it fits properly.' },
];

const SERVICE_IDS = SERVICES.map((s) => s.id);

/** Normalise a WhatsApp number to digits-only international form, or null. */
function normalizeWhatsapp(raw) {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/[^\d]/g, '');
  // Accept a bare 10-digit Indian mobile by prefixing the country code.
  if (/^[6-9]\d{9}$/.test(digits)) return '91' + digits;
  // Accept full international form (country code + number), 11–15 digits.
  if (/^\d{11,15}$/.test(digits)) return digits;
  return null;
}

/**
 * Parse PRICES_JSON: a JSON map of service id -> price string,
 * e.g. {"shirts":"₹800 onwards"}. Unknown ids and non-string/empty
 * values are ignored. Anything unparsable yields all-null prices —
 * the site then asks visitors to enquire instead of showing a guess.
 */
// Founder-confirmed stitching prices. Suits/blazers and alterations have
// no confirmed rate yet — they stay null ("Ask on WhatsApp for price").
const DEFAULT_PRICES = { shirts: '₹400', trousers: '₹600', kurtas: '₹500' };

function parsePrices(raw) {
  const prices = {};
  for (const id of SERVICE_IDS) prices[id] = DEFAULT_PRICES[id] || null;
  if (typeof raw !== 'string' || !raw.trim()) return prices;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return prices;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return prices;
  for (const id of SERVICE_IDS) {
    const value = parsed[id];
    if (value === null) prices[id] = null; // explicit null hides a default
    else if (typeof value === 'string' && value.trim()) prices[id] = value.trim().slice(0, 80);
  }
  return prices;
}

// Founder-provided operating details (intended for customers).
const DEFAULT_WHATSAPP = '919579171771';
const ADDRESS = 'Flat No 202, Navkaar Building, Siddhi Park Society, Awhalwadi Road, Wagholi, Pune';

function getConfig(env = process.env) {
  const prices = parsePrices(env.PRICES_JSON);
  return {
    business: {
      name: 'SuitSafari',
      tagline: 'Custom menswear tailoring in Wagholi, Pune',
      locality: 'Wagholi',
      city: 'Pune',
      region: 'Maharashtra',
      country: 'IN',
      rootsSince: 1995,
      address: ADDRESS,
      phoneDisplay: '+91 95791 71771',
      phoneHref: 'tel:+919579171771',
      mapsUrl: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(ADDRESS),
    },
    // WHATSAPP_NUMBER env overrides; founder's number is the default so
    // WhatsApp CTAs work immediately.
    whatsappNumber: normalizeWhatsapp(env.WHATSAPP_NUMBER) || DEFAULT_WHATSAPP,
    services: SERVICES.map((s) => ({ ...s, price: prices[s.id] })),
    prices,
  };
}

function dbConfigured(env = process.env) {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}

module.exports = { SERVICES, SERVICE_IDS, DEFAULT_WHATSAPP, DEFAULT_PRICES, ADDRESS, normalizeWhatsapp, parsePrices, getConfig, dbConfigured };
