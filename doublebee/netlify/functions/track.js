// POST /api/track {id, email} -> booking status, if the e-mail matches.
const Stripe = require("stripe");
const { fromMetadata } = require("./lib/booking");

const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });
const NOT_FOUND = { error: "No booking matches this ID and e-mail. Check both, or contact us." };

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });
  let b;
  try { b = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Bad request" }); }
  const id = String(b.id || "").trim().toUpperCase();
  const email = String(b.email || "").trim().toLowerCase();
  if (!/^DB-[A-Z0-9]{6}$/.test(id) || !email) return json(422, NOT_FOUND);

  try {
    const stripe = Stripe(process.env.STRIPE_SECRET_KEY);
    const res = await stripe.paymentIntents.search({ query: `metadata['booking_id']:'${id}'`, limit: 5, expand: ["data.latest_charge"] });
    const pi = res.data.find((p) => (p.metadata.email || "").toLowerCase() === email);
    if (!pi) return json(404, NOT_FOUND);
    const bk = fromMetadata(pi.metadata);
    const refunded = pi.latest_charge && typeof pi.latest_charge === "object" ? pi.latest_charge.refunded : false;
    const status = refunded ? "cancelled" : pi.status === "succeeded" ? "confirmed" : pi.status === "processing" ? "processing" : "unpaid";
    return json(200, {
      status, id: bk.id, serviceName: bk.serviceName, airport: bk.airport, airportName: bk.airportName,
      date: bk.date, time: bk.time, flightNo: bk.flightNo, retFlightNo: bk.retFlightNo, retDate: bk.retDate, retTime: bk.retTime,
      name: bk.name, adults: bk.adults, children: bk.children, infants: bk.infants, bags: bk.bags,
      total: Math.round(pi.amount / 100)
    });
  } catch (e) {
    console.error("track error", e);
    return json(502, { error: "Lookup is unavailable right now. Please try again shortly." });
  }
};
