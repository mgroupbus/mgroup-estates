// POST /api/checkout  -> validates + prices the booking, opens Stripe Checkout.
const Stripe = require("stripe");
const { validate, newBookingId, toMetadata } = require("./lib/booking");

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  let body;
  try { body = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Bad request" }); }

  const v = validate(body);
  if (!v.ok) return json(422, { error: v.error });

  const site = (process.env.SITE_URL || process.env.URL || "").replace(/\/$/, "");
  const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
  const id = newBookingId();
  const bk = v.booking;
  const meta = toMetadata(id, bk);

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: bk.email,
      client_reference_id: id,
      line_items: v.quote.lines.filter((l) => l.amount > 0).map((l) => ({
        quantity: l.qty,
        price_data: {
          currency: "thb",
          unit_amount: l.unit * 100, // satang
          product_data: { name: l.label, description: `${bk.airport} · ${bk.flightNo} · ${bk.date} ${bk.time}` }
        }
      })),
      metadata: meta,
      payment_intent_data: { metadata: meta, description: `${id} ${bk.serviceName} ${bk.airport} ${bk.date}` },
      success_url: `${site}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${site}/booking?cancelled=1`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60 // 1 h to pay
    });
    return json(200, { url: session.url, bookingId: id });
  } catch (e) {
    console.error("stripe checkout error", e);
    return json(502, { error: "Payment page could not be opened. Please try again or contact us." });
  }
};
