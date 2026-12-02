/*
 * Double Bee Concierge — services, airports and prices.
 * ONE file used by the browser (shows the price) AND by the server
 * (recomputes the price before charging), so the customer can never
 * change what they pay. Edit prices here only.
 *
 * Prices are THB per person. Child = 2–11 years. Infant (under 2) = free.
 */
(function (root) {
  var CONFIG = {
    brand: "Double Bee Concierge",
    company: {
      name: "M GROUP BUSINESS CO., LTD",
      addr: "63/202 Thepkasattri Road, Kohkaew, Muang, Phuket 83000",
      taxId: "" // >>> EDIT: add your 13-digit tax ID to show it on receipts
    },
    vatRate: 0.07, // prices below INCLUDE 7% VAT; e-mails show the split
    // >>> EDIT: your real contact details (shown on the site and in emails)
    contact: {
      email: "booking@doublebeeconcierge.com",
      phone: "+66 00 000 0000",
      whatsapp: "66000000000", // digits only, used for wa.me link
      line: "@doublebee"
    },
    currency: "THB",
    minHoursAhead: 24, // bookings must be at least 24 h before service time

    services: [
      {
        id: "arrival",
        dir: "arrival",
        tier: "vip",
        name: "VIP Arrival Fast Track",
        nameTh: "บริการ VIP ขาเข้า (Fast Track)",
        scope: "International Arrival",
        adult: 2500,
        child: 1600,
        flightLabel: "Arrival flight",
        summary:
          "Met by name sign at the aerobridge/arrival hall before immigration, escorted through the fast-track immigration lane, help at baggage claim and porter to your car.",
        includes: [
          "Personal greeting with name sign before immigration",
          "Fast-track immigration lane",
          "Assistance at baggage claim & customs",
          "Porter (2 bags per passenger)",
          "Escort to your driver / taxi"
        ]
      },
      {
        id: "departure",
        dir: "departure",
        tier: "vip",
        name: "VIP Departure Fast Track",
        nameTh: "บริการ VIP ขาออก (Fast Track)",
        scope: "International Departure",
        adult: 2500,
        child: 1600,
        flightLabel: "Departure flight",
        summary:
          "Met at the drop-off curb, porter and check-in assistance, then escorted through fast-track immigration and security to your gate area.",
        includes: [
          "Meet & greet at departure drop-off",
          "Porter (2 bags per passenger)",
          "Check-in assistance (subject to airline rules)",
          "Fast-track immigration & security",
          "Escort toward your gate"
        ]
      },
      {
        id: "combo",
        dir: "round",
        tier: "round",
        name: "VIP Round Trip",
        nameTh: "บริการ VIP ไป-กลับ",
        scope: "Arrival + Departure",
        adult: 4800,
        child: 3000,
        flightLabel: "Arrival flight",
        roundTrip: true,
        summary:
          "VIP Arrival on the way in and VIP Departure on the way out — one booking, one coordinator, one payment.",
        includes: [
          "Everything in VIP Arrival Fast Track",
          "Everything in VIP Departure Fast Track",
          "One coordinator for both legs",
          "Save THB 200 per adult vs. booking separately"
        ]
      },
      {
        id: "departure-ft",
        dir: "departure",
        tier: "std",
        name: "Departure Fast Track Only",
        nameTh: "Fast Track ขาออก (หลังเช็คอิน)",
        scope: "International Departure",
        adult: 1500,
        child: 1000,
        flightLabel: "Departure flight",
        summary:
          "After you check in yourself, meet our team at the reception counter and skip the queue through fast-track immigration.",
        includes: [
          "Meet at the reception counter after check-in",
          "Fast-track immigration lane",
          "Staff assistance to airside"
        ]
      }
    ],

    airports: [
      { code: "BKK", name: "Suvarnabhumi International Airport", city: "Bangkok", photo: "/assets/img/bkk-suvarnabhumi.jpg", tint: "#57534E", emoji: "🏙️" },
      { code: "DMK", name: "Don Mueang International Airport", city: "Bangkok", tint: "#44403C", emoji: "✈️" },
      { code: "HKT", name: "Phuket International Airport", city: "Phuket", photo: "/assets/img/hkt-laem-promthep.jpg", tint: "#9A6B2F", emoji: "🏖️" },
      { code: "CNX", name: "Chiang Mai International Airport", city: "Chiang Mai", tint: "#4D5B3A", emoji: "⛰️" },
      { code: "CEI", name: "Mae Fah Luang – Chiang Rai International Airport", city: "Chiang Rai", tint: "#3F5A4E", emoji: "🍃" },
      { code: "HDY", name: "Hat Yai International Airport", city: "Hat Yai", tint: "#5B4A3A", emoji: "🌴" },
      { code: "UTH", name: "Udon Thani International Airport", city: "Udon Thani", tint: "#4A4E5B", emoji: "🌾" }
    ],

    extras: {
      bagsIncludedPerPax: 2, // adults + children (infants carry none)
      extraBag: 200, // THB per bag above the allowance
      pet: 1000 // THB per pet (Pet Assistant)
    },

    limits: { maxAdults: 20, maxChildren: 20, maxInfants: 10, maxBags: 80, maxPets: 5 }
  };

  function toInt(v) {
    var n = parseInt(v, 10);
    return isFinite(n) && n > 0 ? n : 0;
  }

  /** Returns {ok, error?, lines[], total} for a booking request. */
  function quote(req) {
    req = req || {};
    var svc = CONFIG.services.filter(function (s) { return s.id === req.service; })[0];
    if (!svc) return { ok: false, error: "Please choose a service." };
    var L = CONFIG.limits;
    var adults = toInt(req.adults), children = toInt(req.children), infants = toInt(req.infants);
    var bags = toInt(req.bags), pets = toInt(req.pets);
    if (adults < 1) return { ok: false, error: "At least one adult is required." };
    if (adults > L.maxAdults || children > L.maxChildren || infants > L.maxInfants || bags > L.maxBags || pets > L.maxPets)
      return { ok: false, error: "For large groups please contact us directly." };

    var lines = [];
    lines.push({ label: svc.name + " — Adult", qty: adults, unit: svc.adult, amount: adults * svc.adult });
    if (children) lines.push({ label: svc.name + " — Child (2–11)", qty: children, unit: svc.child, amount: children * svc.child });
    if (infants) lines.push({ label: "Infant (under 2)", qty: infants, unit: 0, amount: 0 });

    var allowance = (adults + children) * CONFIG.extras.bagsIncludedPerPax;
    var extraBags = Math.max(0, bags - allowance);
    if (extraBags) lines.push({ label: "Extra luggage (over " + allowance + " bags)", qty: extraBags, unit: CONFIG.extras.extraBag, amount: extraBags * CONFIG.extras.extraBag });
    if (pets) lines.push({ label: "Pet assistant", qty: pets, unit: CONFIG.extras.pet, amount: pets * CONFIG.extras.pet });

    var total = lines.reduce(function (s, l) { return s + l.amount; }, 0);
    return { ok: true, service: svc, lines: lines, total: total, extraBags: extraBags };
  }

  /** {net, vat} of a VAT-inclusive amount */
  function vat(total) {
    var net = Math.round((total / (1 + CONFIG.vatRate)) * 100) / 100;
    return { net: net, vat: Math.round((total - net) * 100) / 100 };
  }

  function fmt(n) {
    return "THB " + Number(n).toLocaleString("en-US");
  }

  var api = { CONFIG: CONFIG, quote: quote, fmt: fmt, vat: vat };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DBC = api;
})(this);
