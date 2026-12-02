// POST /api/stripe-webhook  (Stripe -> us). On successful payment, e-mails
// the customer their confirmation and the ops team the booking details.
const Stripe = require("stripe");
const { fromMetadata } = require("./lib/booking");
const { customerEmail, opsEmail, sendMail } = require("./lib/email");
const { CONFIG } = require("../../public/js/pricing.js");

exports.handler = async (event) => {
  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64") : event.body;
  const sig = event.headers["stripe-signature"];
  let evt;
  try {
    evt = stripe.webhooks.constructEvent(raw, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    console.error("bad signature", e.message);
    return { statusCode: 400, body: "Bad signature" };
  }

  const paidNow =
    (evt.type === "checkout.session.completed" && evt.data.object.payment_status === "paid") ||
    evt.type === "checkout.session.async_payment_succeeded";
  if (!paidNow) return { statusCode: 200, body: "ignored" };

  const s = evt.data.object;
  if (!s.metadata || !s.metadata.booking_id) return { statusCode: 200, body: "not ours" };
  const b = fromMetadata(s.metadata);
  b.total = Math.round((s.amount_total || 0) / 100) || b.total;
  const site = (process.env.SITE_URL || process.env.URL || "").replace(/\/$/, "");
  const ops = (process.env.OPS_EMAIL || CONFIG.contact.email).split(",").map((x) => x.trim()).filter(Boolean);

  try {
    // Idempotency keys stop duplicate e-mails if Stripe retries the webhook.
    const c = customerEmail(b, site);
    await sendMail({ to: b.email, subject: c.subject, html: c.html, text: c.text, replyTo: CONFIG.contact.email, idempotencyKey: `${b.id}-customer` });
    const o = opsEmail(b, { paymentIntent: s.payment_intent });
    await sendMail({ to: ops, subject: o.subject, text: o.text, replyTo: b.email, idempotencyKey: `${b.id}-ops` });
  } catch (e) {
    console.error("email failed", e);
    return { statusCode: 500, body: "email failed" }; // Stripe will retry
  }
  return { statusCode: 200, body: "ok" };
};
