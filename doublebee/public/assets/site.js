/* Shared chrome for every page: nav, mobile drawer, footer, scroll reveal.
   Pages put <div id="navSlot"></div> and <div id="footSlot"></div>
   where these belong. Contact details come from js/pricing.js. */
(function () {
  var C = DBC.CONFIG, ct = C.contact, co = C.company;
  var here = location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/";
  var links = [
    ["/booking", "Book", "Start a booking"],
    ["/#airports", "Airports", C.airports.length + " Thai airports"],
    ["/#services", "Services", "Packages & prices"],
    ["/#how", "How it works", "Before, arrival, departure"],
    ["/track", "Track booking", "Check your reservation"],
    ["/#contact", "Contact", "WhatsApp, LINE, e-mail"]
  ];
  function a(l, extra) {
    return "<a href='" + l[0] + "'" + (here === l[0] ? " class='is-on'" : "") + (extra || "") + ">" + l[1] + "</a>";
  }
  var nav = document.getElementById("navSlot");
  if (nav) nav.outerHTML =
    '<nav class="nav" id="nav"><div class="nav__in">' +
    "<a class='nav__mark' href='/'><img src='/img/mark.png' alt=''><div>Double Bee<small>Concierge</small></div></a>" +
    '<div class="nav__links">' + links.slice(1).map(function (l) { return a(l); }).join("") + "</div>" +
    "<a class='btn nav__cta' href='/booking'>Book now</a>" +
    '<button class="ham" id="ham" aria-label="Menu"><i></i><i></i><i></i></button></div></nav>' +
    '<div class="drawer" id="drawer"><button class="drawer__close" id="drawerX" aria-label="Close">&#10005;</button>' +
    links.map(function (l) { return "<a href='" + l[0] + "' data-close>" + l[1] + "<small>" + l[2] + "</small></a>"; }).join("") + "</div>";

  var foot = document.getElementById("footSlot");
  if (foot) foot.outerHTML =
    '<footer class="foot"><div class="shell"><div class="foot__grid">' +
    '<div><img class="foot__mark" src="/img/logo.png" alt="Double Bee"><h4>Double Bee Concierge</h4>' +
    "<p>VIP airport meet &amp; greet and fast-track immigration at " + C.airports.length + " airports across Thailand.</p></div>" +
    "<div><h4>Airports</h4>" + C.airports.map(function (x) { return "<p>" + x.city + " — " + x.code + "</p>"; }).join("") + "</div>" +
    "<div><h4>Contact</h4><p><a href='mailto:" + ct.email + "'>" + ct.email + "</a></p>" +
    "<p><a href='https://wa.me/" + ct.whatsapp + "'>WhatsApp " + ct.phone + "</a></p><p>LINE " + ct.line + "</p>" +
    '<p style="margin-top:14px;color:var(--ivory)">' + co.name + "</p><p>" + co.addr + "</p>" +
    "<p style='margin-top:14px'><a href='/terms'>Terms &amp; cancellation</a> · <a href='/track'>Track booking</a></p></div></div>" +
    '<div class="foot__legal">© ' + new Date().getFullYear() + " " + co.name + ". All rights reserved. Prices include 7% VAT. Service delivery subject to airport authority approval.<br>" +
    "Destination photography via Wikimedia Commons — Laem Phromthep by Mark Fischer (CC BY 2.0) · Suvarnabhumi Terminal by Kwanchai Khammuean (CC BY 4.0).</div></div></footer>";

  function mob(open) {
    var d = document.getElementById("drawer"), h = document.getElementById("ham");
    if (!d) return;
    d.classList.toggle("is-open", !!open);
    h.classList.toggle("is-x", !!open);
    document.body.style.overflow = open ? "hidden" : "";
  }
  var ham = document.getElementById("ham");
  if (ham) {
    ham.onclick = function () { mob(!document.getElementById("drawer").classList.contains("is-open")); };
    document.getElementById("drawerX").onclick = function () { mob(0); };
    document.querySelectorAll("[data-close]").forEach(function (x) { x.addEventListener("click", function () { mob(0); }); });
  }
  addEventListener("keydown", function (e) { if (e.key === "Escape") mob(0); });

  var n = document.getElementById("nav");
  if (n) addEventListener("scroll", function () { n.classList.toggle("is-stuck", scrollY > 10); }, { passive: true });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    document.querySelectorAll(".rise").forEach(function (el) { io.observe(el); });
  } else document.querySelectorAll(".rise").forEach(function (el) { el.classList.add("is-in"); });

  window.DBC.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  window.DBC.portBg = function (x) {
    return (x.photo ? "url('" + x.photo + "'), " : "") + "linear-gradient(160deg, " + x.tint + ", #1B1B1F)";
  };
})();
