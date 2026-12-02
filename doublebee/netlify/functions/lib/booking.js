// Server-side validation of a booking request. Never trust the browser:
// everything that ends up on the invoice is re-checked and re-priced here.
const { CONFIG, quote } = require("../../../public/js/pricing.js");

const TH_OFFSET_MIN = 7 * 60; // Thailand is UTC+7, no DST

function clean(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, max);
}

/** "2026-12-14" + "08:00" (Thai local time) -> Date (UTC instant) */
function thaiToDate(dateStr, timeStr) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || "");
  const t = /^(\d{2}):(\d{2})$/.exec(timeStr || "");
  if (!d || !t) return null;
  const ms = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]) - TH_OFFSET_MIN * 60000;
  const date = new Date(ms);
  return isNaN(date) ? null : date;
}

function validate(body, now = new Date()) {
  const b = body || {};
  const q = quote(b);
  if (!q.ok) return { ok: false, error: q.error };

  const airport = CONFIG.airports.find((a) => a.code === b.airport);
  if (!airport) return { ok: false, error: "Please choose an airport." };

  const flightNo = clean(b.flightNo, 12).toUpperCase().replace(/\s+/g, "");
  if (!/^[A-Z0-9]{2}\d{1,5}[A-Z]?$/.test(flightNo)) return { ok: false, error: "Please enter a valid flight number (e.g. TG915)." };

  const flightAt = thaiToDate(b.date, b.time);
  if (!flightAt) return { ok: false, error: "Please enter the flight date and time." };
  if (flightAt - now < CONFIG.minHoursAhead * 3600e3)
    return { ok: false, error: `Bookings must be made at least ${CONFIG.minHoursAhead} hours before the flight. Please contact us for urgent requests.` };
  if (flightAt - now > 365 * 864e5) return { ok: false, error: "Bookings open up to 12 months ahead." };

  const name = clean(b.name, 80);
  const email = clean(b.email, 120).toLowerCase();
  const phone = clean(b.phone, 30);
  if (name.length < 2) return { ok: false, error: "Please enter the lead passenger's name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: "Please enter a valid email address." };
  if (!/^\+?[\d\s()-]{7,}$/.test(phone)) return { ok: false, error: "Please enter a phone number with country code." };

  return {
    ok: true,
    quote: q,
    booking: {
      service: q.service.id,
      serviceName: q.service.name,
      airport: airport.code,
      airportName: airport.name,
      date: b.date,
      time: b.time,
      flightNo,
      route: clean(b.route, 80),
      adults: +b.adults || 0,
      children: +b.children || 0,
      infants: +b.infants || 0,
      bags: +b.bags || 0,
      pets: +b.pets || 0,
      name,
      email,
      phone,
      hotel: clean(b.hotel, 120),
      notes: clean(b.notes, 400),
      total: q.total
    }
  };
}

function newBookingId() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  const bytes = require("crypto").randomBytes(6);
  for (const x of bytes) s += abc[x % abc.length];
  return "DB-" + s;
}

// Stripe metadata: max 50 keys, 500 chars each, string values.
function toMetadata(id, bk) {
  const m = { booking_id: id };
  for (const [k, v] of Object.entries(bk)) m[k] = String(v).slice(0, 490);
  return m;
}

function fromMetadata(m) {
  const n = (k) => parseInt(m[k], 10) || 0;
  return {
    id: m.booking_id,
    service: m.service, serviceName: m.serviceName,
    airport: m.airport, airportName: m.airportName,
    date: m.date, time: m.time, flightNo: m.flightNo, route: m.route || "",
    adults: n("adults"), children: n("children"), infants: n("infants"), bags: n("bags"), pets: n("pets"),
    name: m.name, email: m.email, phone: m.phone, hotel: m.hotel || "", notes: m.notes || "",
    total: n("total")
  };
}

module.exports = { validate, newBookingId, toMetadata, fromMetadata, thaiToDate };
