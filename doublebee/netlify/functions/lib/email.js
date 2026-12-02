// Confirmation e-mails (customer + operations team), sent through Resend.
const { CONFIG, quote, fmt, vat } = require("../../../public/js/pricing.js");

const GOLD = "#A6792F";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function niceDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function paxText(b) {
  const p = [`${b.adults} adult${b.adults > 1 ? "s" : ""}`];
  if (b.children) p.push(`${b.children} child${b.children > 1 ? "ren" : ""}`);
  if (b.infants) p.push(`${b.infants} infant${b.infants > 1 ? "s" : ""} (under 2 — no charge)`);
  return p.join(", ");
}

function row(k, v) {
  return `<tr><td style="padding:7px 0;color:#7a7266;width:42%;vertical-align:top">${esc(k)}</td><td style="padding:7px 0;color:#1f1b16;font-weight:600">${v}</td></tr>`;
}

function serviceNotes(service) {
  if (service === "arrival")
    return "Our staff will welcome you with a <b>name sign at the arrival area before immigration</b>. Please switch your phone on after landing; we track your flight and will adjust to delays.";
  if (service === "departure")
    return "Please <b>call or message our hotline about 15 minutes before you reach the airport</b>. Our staff will wait at the departure drop-off holding a name sign.";
  if (service === "combo")
    return "<b>Arrival:</b> our staff welcome you with a name sign in the arrival area before immigration.<br><b>Departure:</b> call or message our hotline about 15 minutes before you reach the airport; your host waits at the drop-off with a name sign.";
  return "After completing airline check-in, please proceed to the <b>reception counter</b> given in your pre-arrival message. Our staff will take you through fast-track immigration.";
}

function customerEmail(b, siteUrl) {
  const q = quote(b);
  const c = CONFIG.contact;
  const lines = q.lines.map((l) => `<tr><td style="padding:5px 0;color:#4a443c">${esc(l.label)} × ${l.qty}</td><td style="padding:5px 0;text-align:right;color:#1f1b16">${l.amount ? fmt(l.amount) : "Free"}</td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f6f2ea;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f2ea;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:6px;overflow:hidden">
<tr><td style="padding:30px 36px 18px;text-align:center;border-bottom:1px solid #eee3cf">
<img src="${esc(siteUrl)}/img/logo.png" width="170" alt="Double Bee" style="display:inline-block;width:170px;height:auto">
<div style="letter-spacing:4px;font-size:11px;color:${GOLD};margin-top:6px">CONCIERGE</div></td></tr>
<tr><td style="padding:28px 36px 6px">
<div style="font-size:12px;letter-spacing:2px;color:${GOLD}">BOOKING CONFIRMED · PAID</div>
<h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:8px 0 4px;color:#1f1b16">Thank you, ${esc(b.name)}</h1>
<p style="color:#4a443c;line-height:1.6;margin:0">Your ${esc(b.serviceName)} is confirmed. Please keep this e-mail — show it to our staff if asked.</p></td></tr>
<tr><td style="padding:18px 36px"><table width="100%" style="font-size:14px;border-collapse:collapse">
${row("Booking ID", `<span style="color:${GOLD};font-size:16px">${esc(b.id)}</span>`)}
${row("Service", esc(b.serviceName))}
${row("Airport", esc(b.airportName) + " (" + esc(b.airport) + ")")}
${row("Flight", esc(b.flightNo) + (b.route ? " · " + esc(b.route) : ""))}
${row(b.service === "arrival" || b.service === "combo" ? "Landing" : "Departure", esc(niceDate(b.date)) + " · " + esc(b.time) + " (Thai time)")}
${b.retFlightNo ? row("Return flight", esc(b.retFlightNo) + " · " + esc(niceDate(b.retDate)) + " · " + esc(b.retTime) + " (Thai time)") : ""}
${row("Passengers", esc(paxText(b)))}
${row("Luggage", esc(b.bags) + " piece(s)")}
${b.pets ? row("Pets", esc(b.pets)) : ""}
${row("Contact", esc(b.phone))}
${b.hotel ? row("Hotel / address", esc(b.hotel)) : ""}
${b.notes ? row("Notes", esc(b.notes)) : ""}
</table></td></tr>
<tr><td style="padding:0 36px 18px"><table width="100%" style="font-size:14px;border-top:1px solid #eee3cf;border-bottom:1px solid #eee3cf;padding:8px 0">${lines}
<tr><td style="padding:10px 0 0;color:#7a7266;font-size:12px">Incl. VAT ${Math.round(CONFIG.vatRate * 100)}%</td><td style="padding:10px 0 0;text-align:right;color:#7a7266;font-size:12px">THB ${vat(q.total).vat.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td></tr>
<tr><td style="padding:4px 0 4px;font-weight:700">Total paid</td><td style="padding:10px 0 4px;text-align:right;font-weight:700;color:${GOLD};font-size:17px">${fmt(q.total)}</td></tr></table></td></tr>
<tr><td style="padding:0 36px 8px;color:#4a443c;font-size:14px;line-height:1.6">
<p style="background:#faf5ea;border-left:3px solid ${GOLD};padding:12px 14px;margin:0 0 16px">${serviceNotes(b.service)}</p>
<h3 style="font-family:Georgia,serif;font-weight:normal;color:#1f1b16;margin:18px 0 6px">Before you travel</h3>
<ul style="padding-left:18px;margin:0">
<li>All foreign passengers must complete the <b>Thailand Digital Arrival Card (TDAC)</b> before arrival.</li>
<li>Porter service covers ${CONFIG.extras.bagsIncludedPerPax} bags per passenger. Extra or oversize bags (over 56×36×23 cm) are ${fmt(CONFIG.extras.extraBag)} per bag.</li>
<li>Airline check-in, customs inspection and VAT refund remain the passenger's responsibility; our team assists where possible.</li>
<li>Pet assistant service: ${fmt(CONFIG.extras.pet)} per pet.</li></ul>
<h3 style="font-family:Georgia,serif;font-weight:normal;color:#1f1b16;margin:18px 0 6px">Changes &amp; cancellation</h3>
<ul style="padding-left:18px;margin:0">
<li>Free changes or cancellation up to 24 hours before your flight — just reply to this e-mail.</li>
<li>Cancellations within 24 hours of the flight are charged 100%. No-shows are non-refundable.</li></ul></td></tr>
<tr><td style="padding:20px 36px 30px;text-align:center;font-size:13px;color:#7a7266;border-top:1px solid #eee3cf">
Hotline / WhatsApp <a href="https://wa.me/${esc(c.whatsapp)}" style="color:${GOLD}">${esc(c.phone)}</a> · LINE ${esc(c.line)}<br>
<a href="mailto:${esc(c.email)}" style="color:${GOLD}">${esc(c.email)}</a> · <a href="${esc(siteUrl)}/track?id=${esc(b.id)}" style="color:${GOLD}">View booking online</a>
<div style="margin-top:14px;font-size:11px;color:#a39a8c">${esc(CONFIG.company.name)} · ${esc(CONFIG.company.addr)}${CONFIG.company.taxId ? " · Tax ID " + esc(CONFIG.company.taxId) : ""}</div></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `BOOKING CONFIRMED — ${b.id}`,
    `${b.serviceName} · ${b.airportName} (${b.airport})`,
    `Flight ${b.flightNo} ${b.route} — ${b.date} ${b.time} (Thai time)`,
    b.retFlightNo ? `Return flight ${b.retFlightNo} — ${b.retDate} ${b.retTime} (Thai time)` : null,
    `Passengers: ${paxText(b)} · Luggage: ${b.bags}`,
    `Total paid: ${fmt(q.total)}`,
    "",
    "All passengers must complete the Thailand Digital Arrival Card (TDAC) before arrival.",
    "Cancellations within 24 hours of the flight are charged 100%. No-shows are non-refundable.",
    `Hotline: ${c.phone} · LINE ${c.line} · ${c.email}`
  ].filter((x) => x !== null).join("\n");

  return { subject: `Booking confirmed ${b.id} — ${b.serviceName}, ${b.airport} ${b.date}`, html, text };
}

// Plain internal notice for the ops team: everything needed to book the
// ground handler, in the same order as their form.
function opsEmail(b, extra) {
  const L = [
    `NEW PAID BOOKING ${b.id}`,
    "",
    `Client name : ${b.name}`,
    `Client tel. : ${b.phone}`,
    `Client email: ${b.email}`,
    `Number of client : ${paxText(b)}`,
    `Number of luggage : ${b.bags}`,
    b.pets ? `Pets : ${b.pets}` : null,
    `Service type : ${b.serviceName}`,
    `Airport : ${b.airportName} (${b.airport})`,
    `Date : ${b.date}`,
    `Flight : ${b.flightNo}`,
    `Flight route : ${b.route || "-"}`,
    `Flight time : ${b.time}`,
    b.retFlightNo ? `Return (departure) : ${b.retFlightNo} on ${b.retDate} at ${b.retTime}` : null,
    b.hotel ? `Hotel / address : ${b.hotel}` : null,
    b.notes ? `Notes : ${b.notes}` : null,
    "",
    `Total paid : ${fmt(b.total)}`,
    extra && extra.paymentIntent ? `Stripe payment : https://dashboard.stripe.com/payments/${extra.paymentIntent}` : null,
    "",
    "ACTION: book with the ground handler and reply to the client if anything changes."
  ].filter((x) => x !== null);
  return { subject: `[NEW] ${b.id} ${b.airport} ${b.date} ${b.time} — ${b.name}`, text: L.join("\n") };
}

async function sendMail({ to, subject, html, text, replyTo, idempotencyKey }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {})
    },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: Array.isArray(to) ? to : [to], subject, html, text, reply_to: replyTo })
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return res.json();
}

module.exports = { customerEmail, opsEmail, sendMail };
