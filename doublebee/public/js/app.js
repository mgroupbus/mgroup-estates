(function () {
  var C = DBC.CONFIG, fmt = DBC.fmt;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var counts = { adults: 1, children: 0, infants: 0, bags: 2, pets: 0 };
  var bagsTouched = false;

  // ---- render services, airports, contacts from the shared config
  $("svcGrid").innerHTML = C.services.map(function (s) {
    return '<article class="svc"><span class="tag">' + esc(s.scope) + "</span><h3>" + esc(s.name) + "</h3><p>" + esc(s.summary) +
      "</p><ul>" + s.includes.map(function (i) { return "<li>" + esc(i) + "</li>"; }).join("") +
      '</ul><div class="price"><div><b>' + fmt(s.adult) + '</b><br><small>per adult · child ' + fmt(s.child) +
      '</small></div><a class="btn ghost" href="#book" data-pick="' + s.id + '">Book</a></div></article>';
  }).join("");

  $("svcOpts").innerHTML = C.services.map(function (s, i) {
    return '<label class="opt"><input type="radio" name="service" value="' + s.id + '"' + (i === 0 ? " checked" : "") +
      "><div><b>" + esc(s.name) + "</b><small>" + fmt(s.adult) + " / adult</small></div></label>";
  }).join("");

  $("airport").innerHTML = '<option value="">Select airport…</option>' + C.airports.map(function (a) {
    return '<option value="' + a.code + '">' + esc(a.city) + " — " + esc(a.name) + " (" + a.code + ")</option>";
  }).join("");

  $("apGrid").innerHTML = C.airports.map(function (a) {
    return '<div class="ap"><b>' + a.code + "</b><span>" + esc(a.city) + "</span><small>" + esc(a.name) + "</small></div>";
  }).join("");

  var ct = C.contact;
  $("contactCtas").innerHTML =
    '<a class="btn" href="https://wa.me/' + ct.whatsapp + '" target="_blank" rel="noopener">WhatsApp ' + esc(ct.phone) + "</a>" +
    '<a class="btn light" href="https://line.me/R/ti/p/' + encodeURIComponent(ct.line) + '" target="_blank" rel="noopener">LINE ' + esc(ct.line) + "</a>" +
    '<a class="btn light" href="mailto:' + ct.email + '">' + esc(ct.email) + "</a>";
  $("yr").textContent = new Date().getFullYear();
  $("co").textContent = C.company.name;
  $("bagHint").textContent = C.extras.bagsIncludedPerPax + " per person included";
  $("petHint").textContent = fmt(C.extras.pet) + " each";

  // earliest bookable date = tomorrow in Thai time (server enforces 24 h exactly)
  var thNow = new Date(Date.now() + 7 * 3600e3);
  var minD = new Date(thNow.getTime() + 864e5).toISOString().slice(0, 10);
  $("date").min = minD;

  // pre-select service from service cards
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-pick]");
    if (a) { var r = document.querySelector('input[name=service][value="' + a.dataset.pick + '"]'); if (r) { r.checked = true; update(); } }
  });

  // steppers
  var MIN = { adults: 1 }, MAX = { adults: C.limits.maxAdults, children: C.limits.maxChildren, infants: C.limits.maxInfants, bags: C.limits.maxBags, pets: C.limits.maxPets };
  document.querySelectorAll(".stepper button").forEach(function (b) {
    b.addEventListener("click", function () {
      var k = b.dataset.k, d = +b.dataset.d;
      counts[k] = Math.max(MIN[k] || 0, Math.min(MAX[k], counts[k] + d));
      if (k === "bags") bagsTouched = true;
      // keep luggage in step with passengers until the guest sets it
      if (!bagsTouched && (k === "adults" || k === "children")) counts.bags = (counts.adults + counts.children) * C.extras.bagsIncludedPerPax;
      update();
    });
  });

  function data() {
    var f = $("bookForm");
    var svc = f.querySelector("input[name=service]:checked");
    return {
      service: svc ? svc.value : "", airport: f.airport.value, flightNo: f.flightNo.value, date: f.date.value, time: f.time.value,
      route: f.route.value, retFlightNo: f.retFlightNo.value, retDate: f.retDate.value, retTime: f.retTime.value, adults: counts.adults, children: counts.children, infants: counts.infants, bags: counts.bags, pets: counts.pets,
      name: f.name.value, email: f.email.value, phone: f.phone.value, hotel: f.hotel.value, notes: f.notes.value
    };
  }

  function update() {
    Object.keys(counts).forEach(function (k) { $(k).textContent = counts[k]; });
    var d = data(), q = DBC.quote(d);
    var svc = C.services.filter(function (s) { return s.id === d.service; })[0];
    var isArr = d.service === "arrival" || d.service === "combo";
    var rt = !!(svc && svc.roundTrip);
    $("retLeg").hidden = !rt;
    ["retFlightNo", "retDate", "retTime"].forEach(function (k) { $(k).required = rt; });
    if (d.date) $("retDate").min = d.date;
    $("dateLbl").textContent = isArr ? "Landing date" : "Departure date";
    $("timeLbl").textContent = isArr ? "Landing time" : "Departure time";
    $("flightLbl").textContent = svc ? svc.flightLabel : "Flight number";
    var ap = C.airports.filter(function (a) { return a.code === d.airport; })[0];
    $("sumMeta").innerHTML = svc ? esc(svc.name) + "<br>" + (ap ? esc(ap.city) + " (" + ap.code + ")" : "Airport —") +
      (d.date ? " · " + esc(d.date) : "") + (d.time ? " " + esc(d.time) : "") + (d.flightNo ? " · " + esc(d.flightNo.toUpperCase()) : "") +
      (rt && d.retDate ? "<br>Return " + esc(d.retDate) + " " + esc(d.retTime) + " · " + esc(d.retFlightNo.toUpperCase()) : "") : "Choose a service to begin.";
    if (!q.ok) { $("sumLines").innerHTML = ""; $("sumTotal").textContent = fmt(0); return; }
    $("sumLines").innerHTML = q.lines.map(function (l) {
      return "<tr><td>" + esc(l.label.replace(svc.name + " — ", "")) + " × " + l.qty + "</td><td>" + (l.amount ? fmt(l.amount) : "Free") + "</td></tr>";
    }).join("");
    $("sumTotal").textContent = fmt(q.total);
  }

  $("bookForm").addEventListener("input", update);
  $("bookForm").addEventListener("change", update);
  update();

  function showErr(msg) { var e = $("err"); e.textContent = msg; e.classList.toggle("on", !!msg); }

  $("bookForm").addEventListener("submit", function (ev) {
    ev.preventDefault();
    showErr("");
    var f = ev.target;
    // first invalid native field
    var bad = Array.prototype.filter.call(f.querySelectorAll("[required]"), function (el) {
      return el.type === "checkbox" ? !el.checked : !el.value.trim() || (el.validity && !el.validity.valid);
    })[0];
    if (bad) {
      showErr(bad.id === "agree" ? "Please accept the terms to continue." : "Please complete: " + (f.querySelector('label[for="' + bad.id + '"]') || { textContent: bad.name }).textContent);
      bad.focus();
      return;
    }
    var btn = $("payBtn");
    btn.disabled = true; btn.textContent = "Opening secure payment…";
    fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data()) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok && res.j.url) { window.location.href = res.j.url; return; }
        throw new Error(res.j.error || "Something went wrong.");
      })
      .catch(function (e) {
        showErr(e.message && e.message !== "Failed to fetch" ? e.message : "Connection problem, please try again.");
        btn.disabled = false; btn.innerHTML = "Pay &amp; confirm";
      });
  });
})();
