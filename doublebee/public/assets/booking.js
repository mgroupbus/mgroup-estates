/* Double Bee booking wizard: 1 Service · 2 Flight · 3 Contact · 4 Review · 5 Stripe.
   Prices shown here come from js/pricing.js; the server re-prices before charging. */
(function () {
  var C = DBC.CONFIG, esc = DBC.esc, fmt = DBC.fmt;
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "dbc-booking";
  var DIR_OF = {}; C.services.forEach(function (s) { DIR_OF[s.id] = s.dir; });

  var st = { step: 1, port: "", dir: "arrival", svc: "", n: { adults: 1, children: 0, infants: 0, bags: 2, pets: 0 }, bagsTouched: false, f: {} };

  // restore an unfinished booking (e.g. back from the Stripe page), then apply links like ?port=HKT&svc=combo
  try { var saved = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (saved) { st = Object.assign(st, saved); st.step = Math.min(st.step, 4); } } catch (e) {}
  var qs = new URLSearchParams(location.search);
  if (qs.get("port") && C.airports.some(function (a) { return a.code === qs.get("port"); })) st.port = qs.get("port");
  if (qs.get("svc") && DIR_OF[qs.get("svc")]) { st.svc = qs.get("svc"); st.dir = DIR_OF[st.svc]; }
  if (!st.port) st.port = C.airports.filter(function (a) { return a.code === "HKT"; })[0] ? "HKT" : C.airports[0].code;

  var FIELDS = ["fFlight", "fRoute", "fDate", "fTime", "fFlight2", "fDate2", "fTime2", "fHotel", "fNotes", "fName", "fEmail", "fPhone"];
  FIELDS.forEach(function (id) { if (st.f[id]) $(id).value = st.f[id]; });

  // earliest bookable date = tomorrow, Thai time (server enforces the exact 24 h)
  var minD = new Date(Date.now() + 7 * 3600e3 + 864e5).toISOString().slice(0, 10);
  $("fDate").min = minD; $("fDate2").min = minD;
  $("nPorts").textContent = C.airports.length;

  /* ── step 1 builders ── */
  $("ports").innerHTML = C.airports.map(function (a) {
    return '<button type="button" data-port="' + a.code + '"><div class="seg__t">' + esc(a.city) + '</div><div class="seg__d">' + a.code + "</div></button>";
  }).join("");

  function ticket(k, t, p, max) {
    var v = st.n[k], min = k === "adults" ? 1 : 0;
    return '<div class="tk"><div class="tk__l"><div class="tk__t">' + t + '</div><div class="tk__p">' + p + "</div></div>" +
      '<div class="tk__ctl"><button type="button" class="tk__btn" data-k="' + k + '" data-d="-1"' + (v <= min ? " disabled" : "") + ' aria-label="Fewer">−</button>' +
      '<span class="tk__v">' + v + '</span><button type="button" class="tk__btn" data-k="' + k + '" data-d="1"' + (v >= max ? " disabled" : "") + ' aria-label="More">+</button></div></div>';
  }

  function data() {
    var v = function (id) { return $(id).value; };
    return {
      service: st.svc, airport: st.port, flightNo: v("fFlight"), route: v("fRoute"), date: v("fDate"), time: v("fTime"),
      retFlightNo: v("fFlight2"), retDate: v("fDate2"), retTime: v("fTime2"), hotel: v("fHotel"), notes: v("fNotes"),
      name: v("fName"), email: v("fEmail"), phone: v("fPhone"),
      adults: st.n.adults, children: st.n.children, infants: st.n.infants, bags: st.n.bags, pets: st.n.pets
    };
  }

  function renderPkgs() {
    var L = C.limits, E = C.extras;
    $("pkgs").innerHTML = C.services.map(function (s) {
      var on = s.id === st.svc, q = on ? DBC.quote(data()) : null;
      return '<div class="opt' + (on ? " is-on" : "") + (s.dir !== st.dir ? " is-off" : "") + '" data-svc="' + s.id + '">' +
        '<button type="button" class="opt__head"><span class="opt__radio"></span><span class="opt__l"><span class="opt__t">' + esc(s.name) + '</span><span class="opt__d">' + esc(s.summary) + "</span></span>" +
        '<span class="opt__p"><b>' + fmt(s.adult) + "</b><span>per adult</span></span></button>" +
        (on ? '<div class="opt__body"><ul class="inc">' + s.includes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
          ticket("adults", "Adult", "12+ years · " + fmt(s.adult), L.maxAdults) +
          ticket("children", "Child", "2–11 years · " + fmt(s.child), L.maxChildren) +
          ticket("infants", "Infant", "Under 2 · free", L.maxInfants) +
          '<div class="addon__lbl">Luggage &amp; extras</div>' +
          ticket("bags", "Luggage pieces", E.bagsIncludedPerPax + " per guest included · extra " + fmt(E.extraBag), L.maxBags) +
          ticket("pets", "Pet assistant", fmt(E.pet) + " per pet", L.maxPets) +
          '<div class="subtot"><span>Subtotal</span><b>' + (q && q.ok ? fmt(q.total) : "—") + "</b></div></div>" : "") +
        "</div>";
    }).join("");
  }

  function render() {
    var a = C.airports.filter(function (x) { return x.code === st.port; })[0];
    $("banner").style.backgroundImage = DBC.portBg(a);
    $("banner").innerHTML = '<div class="banner__code">' + esc(a.city) + '</div><div class="banner__place">' + esc(a.name) + " (" + a.code + ")</div>";
    document.querySelectorAll("#ports button").forEach(function (b) { b.classList.toggle("is-on", b.dataset.port === st.port); });
    document.querySelectorAll("#dirs button").forEach(function (b) { b.classList.toggle("is-on", b.dataset.dir === st.dir); });
    renderPkgs();

    var svc = C.services.filter(function (s) { return s.id === st.svc; })[0];
    var dep = st.dir === "departure";
    $("lFlight").textContent = dep ? "Departure flight" : "Arrival flight";
    $("lDate").textContent = dep ? "Departure date" : "Landing date";
    $("lTime").textContent = dep ? "Departure time" : "Landing time";
    $("leg2").hidden = !(svc && svc.roundTrip);

    var q = DBC.quote(data());
    $("barTotal").textContent = q.ok ? fmt(q.total) : fmt(0);
    $("barNote").textContent = svc ? svc.name + " · " + a.city + " · " + paxText() : "Choose a package";

    document.querySelectorAll(".screen").forEach(function (s) { s.classList.toggle("is-on", +s.dataset.s === st.step); });
    document.querySelectorAll(".rail__step").forEach(function (r, i) {
      r.classList.toggle("is-on", i + 1 === st.step);
      r.classList.toggle("is-done", i + 1 < st.step);
    });
    $("btnBack").style.display = st.step > 1 && st.step < 5 ? "" : "none";
    $("btnNext").disabled = !svc || st.step === 5;
    $("btnNext").textContent = st.step === 4 ? "Pay securely" : "Continue";
    $("bar").classList.toggle("is-up", st.step < 5);
    if (st.step === 4) review(q, svc, a);
    save();
  }

  function paxText() {
    var n = st.n, p = [n.adults + " adult" + (n.adults > 1 ? "s" : "")];
    if (n.children) p.push(n.children + " child" + (n.children > 1 ? "ren" : ""));
    if (n.infants) p.push(n.infants + " infant" + (n.infants > 1 ? "s" : ""));
    return p.join(", ");
  }

  function review(q, svc, a) {
    var d = data();
    var rows = [
      ["Service", svc.name], ["Airport", a.name + " (" + a.code + ")"],
      [st.dir === "departure" ? "Departure" : "Arrival", d.flightNo.toUpperCase() + " · " + d.date + " " + d.time + (d.route ? " · " + d.route : "")]
    ];
    if (svc.roundTrip) rows.push(["Return", d.retFlightNo.toUpperCase() + " · " + d.retDate + " " + d.retTime]);
    rows.push(["Guests", paxText()], ["Luggage", d.bags + " piece(s)"]);
    if (d.pets) rows.push(["Pets", d.pets]);
    rows.push(["Lead guest", d.name], ["E-mail", d.email], ["Mobile", d.phone]);
    if (d.hotel) rows.push(["Hotel", d.hotel]);
    if (d.notes) rows.push(["Notes", d.notes]);
    var html = rows.map(function (r) { return '<div class="rev__row"><span class="rev__k">' + esc(r[0]) + '</span><span class="rev__v">' + esc(r[1]) + "</span></div>"; }).join("");
    html += '<div style="height:10px"></div>' + q.lines.map(function (l) {
      return '<div class="rev__row money"><span class="rev__k">' + esc(l.label.replace(svc.name + " — ", "")) + " × " + l.qty + '</span><span class="rev__v">' + (l.amount ? fmt(l.amount) : "Free") + "</span></div>";
    }).join("");
    $("rev").innerHTML = html;
    $("revTotal").textContent = fmt(q.total);
    $("revVat").textContent = "THB " + DBC.vat(q.total).vat.toLocaleString("en-US", { minimumFractionDigits: 2 });
  }

  function save() {
    st.f = {}; FIELDS.forEach(function (id) { st.f[id] = $(id).value; });
    try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }

  /* ── events ── */
  $("ports").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { st.port = b.dataset.port; render(); } });
  $("dirs").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    st.dir = b.dataset.dir;
    if (DIR_OF[st.svc] !== st.dir) st.svc = (C.services.filter(function (s) { return s.dir === st.dir; })[0] || {}).id || "";
    render();
  });
  $("pkgs").addEventListener("click", function (e) {
    var t = e.target.closest(".tk__btn");
    if (t) {
      var k = t.dataset.k;
      st.n[k] = Math.max(k === "adults" ? 1 : 0, st.n[k] + +t.dataset.d);
      if (k === "bags") st.bagsTouched = true;
      if (!st.bagsTouched && (k === "adults" || k === "children")) st.n.bags = (st.n.adults + st.n.children) * C.extras.bagsIncludedPerPax;
      render(); return;
    }
    var h = e.target.closest(".opt__head");
    if (h) { st.svc = h.parentNode.dataset.svc; render(); }
  });
  document.querySelector(".wrap").addEventListener("input", function (e) {
    if (e.target.classList.contains("fld")) { e.target.classList.remove("is-bad"); save(); if (st.step === 4) render(); }
  });

  function fail(step, msg, id) {
    var el = $("err" + step); el.textContent = msg; el.classList.add("is-on");
    if (id) { $(id).classList.add("is-bad"); $(id).focus(); }
    return false;
  }
  function check(step) {
    var el = $("err" + step); if (el) el.classList.remove("is-on");
    var d = data(), svc = C.services.filter(function (s) { return s.id === st.svc; })[0];
    if (step === 2) {
      if (!/^[A-Z0-9]{2}\s*\d{1,5}[A-Z]?$/i.test(d.flightNo.trim())) return fail(2, "Please enter the flight number, e.g. TG915.", "fFlight");
      if (!d.date) return fail(2, "Please enter the flight date.", "fDate");
      if (!d.time) return fail(2, "Please enter the scheduled time.", "fTime");
      if (svc.roundTrip) {
        if (!/^[A-Z0-9]{2}\s*\d{1,5}[A-Z]?$/i.test(d.retFlightNo.trim())) return fail(2, "Please enter the departure flight for the return leg.", "fFlight2");
        if (!d.retDate || !d.retTime) return fail(2, "Please enter the return departure date and time.", d.retDate ? "fTime2" : "fDate2");
        if (d.retDate + d.retTime <= d.date + d.time) return fail(2, "The return flight must be after the arrival flight.", "fDate2");
      }
    }
    if (step === 3) {
      if (d.name.trim().length < 2) return fail(3, "Please enter the lead guest's name.", "fName");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) return fail(3, "Please enter a valid e-mail address.", "fEmail");
      if (!/^\+?[\d\s()-]{7,}$/.test(d.phone.trim())) return fail(3, "Please enter a mobile number with country code.", "fPhone");
    }
    if (step === 4 && !$("fAgree").checked) return fail(4, "Please accept the terms to continue.");
    return true;
  }

  function go(n) { st.step = n; render(); scrollTo({ top: 0, behavior: "smooth" }); }
  $("btnBack").onclick = function () { go(st.step - 1); };
  $("btnNext").onclick = function () {
    if (!check(st.step)) return;
    if (st.step < 4) return go(st.step + 1);
    pay();
  };

  function pay() {
    go(5);
    fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data()) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok && res.j.url) { location.href = res.j.url; return; }
        throw new Error(res.j.error || "Something went wrong.");
      })
      .catch(function (e) {
        st.step = 4; render();
        fail(4, e.message && e.message !== "Failed to fetch" ? e.message : "Connection problem, please try again.");
      });
  }

  if (qs.get("cancelled")) st.step = 4;
  if (st.svc && DIR_OF[st.svc] !== st.dir) st.dir = DIR_OF[st.svc];
  if (!st.svc) st.svc = (C.services.filter(function (s) { return s.dir === st.dir; })[0] || {}).id || "";
  $("fAgree").addEventListener("change", function () { $("err4").classList.remove("is-on"); });
  render();
})();
