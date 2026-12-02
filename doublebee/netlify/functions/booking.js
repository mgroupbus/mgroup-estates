// GET /api/booking?session_id=cs_...  -> booking summary for the success page.
const Stripe = require("stripe");
const { fromMetadata } = require("./lib/booking");

exports.handler = async (event) => {
  const id = (event.queryStringParameters || {}).session_id || "";
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return { statusCode: 400, body: JSON.stringify({ error: "Invalid session" }) };
  try {
    const s = await Stripe(process.env.STRIPE_SECRET_KEY).checkout.sessions.retrieve(id);
    const b = fromMetadata(s.metadata || {});
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      body: JSON.stringify({
        paid: s.payment_status === "paid",
        status: s.payment_status,
        id: b.id, serviceName: b.serviceName, airport: b.airport, airportName: b.airportName,
        date: b.date, time: b.time, flightNo: b.flightNo, retFlightNo: b.retFlightNo, retDate: b.retDate, retTime: b.retTime, name: b.name, email: b.email,
        adults: b.adults, children: b.children, infants: b.infants,
        total: Math.round((s.amount_total || 0) / 100)
      })
    };
  } catch (e) {
    return { statusCode: 404, body: JSON.stringify({ error: "Booking not found" }) };
  }
};
