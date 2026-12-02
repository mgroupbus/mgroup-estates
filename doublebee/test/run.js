// node test/run.js — offline tests: pricing, validation, checkout, webhook + e-mails.
const assert = require("assert");
const path = require("path");
const fs = require("fs");
process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
process.env.RESEND_API_KEY = "re_test";
process.env.MAIL_FROM = "Double Bee Concierge <booking@example.com>";
process.env.OPS_EMAIL = "ops@example.com";
process.env.SITE_URL = "https://doublebee.example";

const realStripe = require("stripe");
let created = null, lastMeta = null;
const fake = Object.assign((key) => {
  const s = realStripe(key);
  s.paymentIntents = { search: async ({ query }) => ({ data: query.includes(lastMeta && lastMeta.booking_id) ? [{ status: "succeeded", amount: 660000, metadata: lastMeta, latest_charge: { refunded: false } }] : [] }) };
  s.checkout = { sessions: { create: async (p) => { created = p; return { url: "https://checkout.stripe.com/c/pay/x", id: "cs_test_1" }; } } };
  return s;
}, realStripe);
require.cache[require.resolve("stripe")].exports = fake;

const { quote } = require("../public/js/pricing.js");
const { validate } = require("../netlify/functions/lib/booking");
const checkout = require("../netlify/functions/checkout");
const webhook = require("../netlify/functions/stripe-webhook");

(async () => {
  // Pricing matches the Coral PNR-023189 example: 2 adults + 1 child + 1 infant, 6 bags = 6,600
  let q = quote({ service: "arrival", adults: 2, children: 1, infants: 1, bags: 6 });
  assert.equal(q.total, 6600);
  q = quote({ service: "arrival", adults: 1, bags: 4, pets: 1 });
  assert.equal(q.total, 2500 + 2 * 200 + 1000);
  assert.equal(quote({ service: "arrival", adults: 0 }).ok, false);
  assert.equal(quote({ service: "nope", adults: 1 }).ok, false);

  const now = new Date("2026-12-02T08:00:00Z"); // 15:00 Thai time
  const good = { service: "arrival", airport: "HKT", flightNo: "su 278", date: "2026-12-14", time: "08:00", route: "Moscow – Phuket",
    adults: 2, children: 1, infants: 1, bags: 6, name: "Test Guest", email: "guest@example.com", phone: "+66 89 972 3321", total: 1 };
  let v = validate(good, now);
  assert.ok(v.ok, v.error);
  assert.equal(v.booking.flightNo, "SU278");
  assert.equal(v.booking.total, 6600, "client total is ignored");
  assert.match(validate({ ...good, date: "2026-12-03", time: "14:00" }, now).error, /24 hours/);
  assert.ok(validate({ ...good, date: "2026-12-03", time: "15:30" }, now).ok);
  assert.match(validate({ ...good, email: "x" }, now).error, /email/);
  assert.match(validate({ ...good, airport: "XXX" }, now).error, /airport/);

  // checkout -> Stripe session (real "now", so use a date next year)
  const ok = await checkout.handler({ httpMethod: "POST", body: JSON.stringify({ ...good, date: "2027-06-01" }) });
  assert.equal(ok.statusCode, 200, ok.body);
  assert.equal(JSON.parse(ok.body).url, "https://checkout.stripe.com/c/pay/x");
  const sum = created.line_items.reduce((s, l) => s + l.price_data.unit_amount * l.quantity, 0);
  assert.equal(sum, 660000, "charged in satang");
  assert.equal(created.metadata.airport, "HKT");
  assert.match(created.success_url, /^https:\/\/doublebee\.example\/success\?session_id=\{CHECKOUT_SESSION_ID\}$/);
  lastMeta = created.metadata;

  // round trip: needs a later departure leg; priced as combo
  const combo = { ...good, service: "combo", date: "2027-06-01", retFlightNo: "TG916", retDate: "2027-06-10", retTime: "21:00" };
  assert.equal(quote(combo).total, 2 * 4800 + 3000);
  assert.ok(validate(combo).ok);
  assert.match(validate({ ...combo, retDate: "2027-05-30" }).error, /after the arrival/);
  assert.match(validate({ ...combo, retFlightNo: "" }).error, /return leg/);
  assert.equal(validate({ ...good, adults: "2.9abc" }, now).booking.adults, 2);

  // track booking: right id + e-mail finds it, wrong e-mail does not
  const track = require("../netlify/functions/track");
  let t = await track.handler({ httpMethod: "POST", body: JSON.stringify({ id: lastMeta.booking_id.toLowerCase(), email: "GUEST@example.com" }) });
  assert.equal(t.statusCode, 200, t.body);
  assert.equal(JSON.parse(t.body).status, "confirmed");
  t = await track.handler({ httpMethod: "POST", body: JSON.stringify({ id: lastMeta.booking_id, email: "someone@else.com" }) });
  assert.equal(t.statusCode, 404);
  t = await track.handler({ httpMethod: "POST", body: JSON.stringify({ id: "x' OR 1", email: "a@b.c" }) });
  assert.equal(t.statusCode, 422);

  const bad = await checkout.handler({ httpMethod: "POST", body: JSON.stringify({ ...good, adults: 0 }) });
  assert.equal(bad.statusCode, 422);

  // webhook: signed event -> 2 e-mails via Resend
  const sent = [];
  global.fetch = async (url, opt) => { sent.push({ url, opt, body: JSON.parse(opt.body) }); return { ok: true, json: async () => ({ id: "em_1" }) }; };
  const evt = { id: "evt_1", type: "checkout.session.completed", data: { object: { id: "cs_test_1", payment_status: "paid", amount_total: 660000, payment_intent: "pi_1", metadata: created.metadata } } };
  const payload = JSON.stringify(evt);
  const header = realStripe.webhooks.generateTestHeaderString({ payload, secret: "whsec_test" });
  const r = await webhook.handler({ body: payload, headers: { "stripe-signature": header } });
  assert.equal(r.statusCode, 200, r.body);
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0].body.to, ["guest@example.com"]);
  assert.match(sent[0].body.subject, /^Booking confirmed DB-/);
  assert.match(sent[0].body.html, /THB 6,600/);
  assert.match(sent[0].body.html, /Incl\. VAT 7%.*THB 431\.78/s);
  assert.match(sent[0].body.html, /M GROUP BUSINESS CO\., LTD/);
  assert.deepEqual(sent[1].body.to, ["ops@example.com"]);
  assert.match(sent[1].body.text, /Number of luggage : 6/);
  assert.ok(sent[0].opt.headers["Idempotency-Key"].endsWith("-customer"));
  fs.mkdirSync(path.join(__dirname, "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "out/customer-email.html"), sent[0].body.html);
  fs.writeFileSync(path.join(__dirname, "out/ops-email.txt"), sent[1].body.text);

  const forged = await webhook.handler({ body: payload, headers: { "stripe-signature": "t=1,v1=bad" } });
  assert.equal(forged.statusCode, 400);
  sent.length = 0;
  const unpaid = JSON.stringify({ ...evt, data: { object: { ...evt.data.object, payment_status: "unpaid" } } });
  await webhook.handler({ body: unpaid, headers: { "stripe-signature": realStripe.webhooks.generateTestHeaderString({ payload: unpaid, secret: "whsec_test" }) } });
  assert.equal(sent.length, 0, "no e-mail before payment");

  console.log("All tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
