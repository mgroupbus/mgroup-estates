/* Double Bee homepage. Airports, packages and contacts all come from js/pricing.js. */
var C = DBC.CONFIG, esc = DBC.esc, fmt = DBC.fmt;

/* ── hero: airports that have a photo ── */
var HERO = C.airports.filter(function (a) { return a.photo; });
document.getElementById('slides').innerHTML = HERO.map(function (a, i) {
  return '<div class="hero__slide' + (i ? '' : ' is-on') + '" style="background-image:' + DBC.portBg(a) + '"></div>';
}).join('');

/* ── airport cards: photo airports large, the rest on their tint ── */
/* lead with Phuket as the one wide card, so seven cards fill two rows of four */
var LEAD = 'HKT';
var PORTS = C.airports.filter(function (a) { return a.code === LEAD; }).concat(C.airports.filter(function (a) { return a.code !== LEAD; }));
document.getElementById('ports').innerHTML = PORTS.map(function (a) {
  return '<a class="port' + (a.code === LEAD ? ' port--lg' : '') + '" href="/booking?port=' + a.code + '" style="background-image:' + DBC.portBg(a) + '">'
    + '<div class="port__code">' + esc(a.city) + '<small>' + a.code + '</small></div>'
    + '<div class="port__name">' + esc(a.name) + '</div>'
    + '<div class="port__go">Book this airport ›</div></a>';
}).join('');

/* ── packages ── */
var TAG = { arrival: 'Arrival', departure: 'Departure', round: 'Round trip' };
document.getElementById('pkgs').innerHTML = C.services.map(function (s, i) {
  return '<article class="pkg" data-tier="' + s.tier + '" data-dir="' + s.dir + '">'
    + '<div class="pkg__no">0' + (i + 1) + '</div>'
    + '<div class="pkg__tags"><span class="tag tag--' + s.tier + '">' + TAG[s.dir] + '</span><span class="tag">' + esc(s.scope) + '</span></div>'
    + '<h3>' + esc(s.name) + '</h3>'
    + '<div class="pkg__price"><b>' + fmt(s.adult) + '</b><span>per adult</span></div>'
    + '<p class="pkg__blurb">' + esc(s.summary) + '</p>'
    + '<button class="pkg__toggle" type="button">What is included <b class="pkg__chev">▾</b></button>'
    + '<div class="pkg__more"><div><ul class="pkg__list">' + s.includes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>'
    + '<div class="pkg__foot"><span class="pkg__child">Child 2–11: ' + fmt(s.child) + ' · Infant: free</span>'
    + '<a class="btn" href="/booking?svc=' + s.id + '">Book</a></div></article>';
}).join('');
document.querySelectorAll('.pkg__toggle').forEach(function (b) {
  b.onclick = function () { b.closest('.pkg').classList.toggle('is-open'); };
});
(function () {
  var chips = document.querySelectorAll('#filter .chip');
  chips.forEach(function (c) {
    c.onclick = function () {
      chips.forEach(function (x) { x.classList.toggle('is-on', x === c); });
      document.querySelectorAll('.pkg').forEach(function (p) {
        p.classList.toggle('is-hidden', c.dataset.f !== 'all' && p.dataset.dir !== c.dataset.f);
      });
    };
  });
})();

/* ── contact channels ── */
var ct = C.contact;
document.getElementById('ccards').innerHTML = [
  ['💬', 'WhatsApp', 'Fastest reply. Send your flight number and we take it from there.', 'https://wa.me/' + ct.whatsapp, ct.phone],
  ['🟢', 'LINE', 'Add us on LINE: popular with Thai and Japanese guests.', 'https://line.me/R/ti/p/' + encodeURIComponent(ct.line), ct.line],
  ['✉️', 'E-mail', 'Changes, invoices and group bookings.', 'mailto:' + ct.email, ct.email],
  ['📞', 'Hotline', 'On the day of travel. Call about 15 minutes before you reach the airport for departures.', 'tel:' + ct.phone.replace(/\s/g, ''), ct.phone]
].map(function (r) {
  return '<div class="crow"><div class="cflag">' + r[0] + '</div><div class="cname">' + r[1] + '</div>'
    + '<div class="cwhere">' + esc(r[2]) + '</div><a class="ctel" href="' + r[3] + '" target="_blank" rel="noopener">' + esc(r[4]) + '</a></div>';
}).join('');
document.getElementById('ctaWa').href = 'https://wa.me/' + ct.whatsapp;

/* ── how it works: three tracks, drawn ── */
var TRACKS = {
  book: [
    ['24 h ahead','Book online','Flight number, date, how many of you.'],
    ['Two minutes','Pay securely','Card, Apple Pay, Google Pay or PromptPay.'],
    ['On payment','Confirmation e-mail','Booking ID and your meeting point.'],
    ['Before you fly','Complete your TDAC','Thailand Digital Arrival Card, online.'],
    ['On the day','We watch the flight','The airline moves, your host moves.','wait'],
    ['On the day','Host in position','Name sign at the meeting point.','end']
  ],
  arr: [
    ['On landing','Met before immigration','Name sign in the arrival area.'],
    ['5-15 min','Fast-track immigration','Priority lane, host alongside.'],
    ['10-45 min','Baggage claim','Host and porter collect your bags.'],
    ['3-5 min','Customs','You clear customs, host alongside.'],
    ['2 bags each','Porter to the kerb','Extra bags THB 200 each.','wait'],
    ['Door to door','Escorted to your car','Handed over to your driver or taxi.','end']
  ],
  dep: [
    ['15 min out','Message the hotline','We meet you as you pull in.'],
    ['At the kerb','Met at drop-off','Name sign, porter takes the bags.'],
    ['5-15 min','Check-in assistance','Subject to your airline’s rules.'],
    ['5-10 min','Fast-track immigration','Priority lane through to airside.','wait'],
    ['Airside','Escorted onward','Walked toward your gate area.'],
    ['Boarding','On your way','Relaxed, with time to spare.','end']
  ]
};

var DG_COLOR = {'':'#A6792F', wait:'#00A69C', end:'#12A150'};

/* SVG does not wrap text, so split greedily on character count. */
function wrap(text, max, lines){
  var words = text.split(' '), out = [], line = '';
  for(var i=0;i<words.length;i++){
    var test = line ? line + ' ' + words[i] : words[i];
    if(test.length > max && line){ out.push(line); line = words[i]; }
    else line = test;
  }
  if(line) out.push(line);
  if(out.length > lines){ out = out.slice(0, lines); out[lines-1] += '\u2026'; }
  return out;
}
function esc(t){ return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;'); }

function dgNode(cx, cy, i, step){
  var c = DG_COLOR[step[3] || ''];
  return '<circle cx="'+cx+'" cy="'+cy+'" r="21" fill="'+c+'"/>'
       + '<text class="dg-num" x="'+cx+'" y="'+(cy+6)+'" text-anchor="middle">'+(i+1)+'</text>';
}
function dgPill(x, y, label, step, anchorLeft){
  var c = DG_COLOR[step[3] || ''], w = label.length * 5.8 + 22;
  var rx = anchorLeft ? x : x - w/2;
  return '<rect x="'+rx+'" y="'+y+'" width="'+w+'" height="21" rx="10.5" fill="'+c+'"/>'
       + '<text class="dg-time" x="'+(rx + w/2)+'" y="'+(y + 14.5)+'" text-anchor="middle">'+esc(label)+'</text>';
}

function drawWide(steps){
  var cols=[200,560,920], r1=118, r2=330, out='';
  out += '<path class="dg-track" d="M 80 '+r1+' H 990 Q 1080 '+r1+' 1080 224 Q 1080 '+r2+' 990 '+r2+' H 80"/>';
  [[380,r1,0],[760,r1,0],[740,r2,180],[380,r2,180]].forEach(function(a){
    out += '<path class="dg-arrow" d="M '+a[0]+' '+(a[1]-6)+' l 11 6 l -11 6 z" transform="rotate('+a[2]+' '+a[0]+' '+a[1]+')"/>';
  });
  steps.forEach(function(st,i){
    var top = i < 3, cx = top ? cols[i] : cols[5-i], cy = top ? r1 : r2;
    out += dgPill(cx, cy-57, st[0], st, false);
    out += dgNode(cx, cy, i, st);
    var tl = wrap(st[1], 24, 2), ty = cy + 48;
    tl.forEach(function(l,n){ out += '<text class="dg-title" x="'+cx+'" y="'+(ty+n*19)+'" text-anchor="middle">'+esc(l)+'</text>'; });
    var dy = ty + tl.length*19 + 4;
    wrap(st[2], 33, 2).forEach(function(l,n){ out += '<text class="dg-desc" x="'+cx+'" y="'+(dy+n*16)+'" text-anchor="middle">'+esc(l)+'</text>'; });
  });
  return '<svg viewBox="0 0 1200 445" role="img">'+out+'</svg>';
}

function drawTall(steps){
  var gap=118, top=44, x=42, out='';
  out += '<path class="dg-track" d="M '+x+' '+top+' V '+(top+(steps.length-1)*gap)+'"/>';
  steps.forEach(function(st,i){
    var cy = top + i*gap, tx = x + 42;
    out += dgNode(x, cy, i, st);
    out += dgPill(tx, cy-34, st[0], st, true);
    var tl = wrap(st[1], 26, 2);
    tl.forEach(function(l,n){ out += '<text class="dg-title" x="'+tx+'" y="'+(cy+2+n*17)+'">'+esc(l)+'</text>'; });
    var dy = cy + 2 + tl.length*17 + 3;
    wrap(st[2], 38, 2).forEach(function(l,n){ out += '<text class="dg-desc" x="'+tx+'" y="'+(dy+n*15)+'">'+esc(l)+'</text>'; });
  });
  return '<svg viewBox="0 0 360 '+(top + steps.length*gap)+'" role="img">'+out+'</svg>';
}

function drawTracks(){
  var tall = innerWidth < 820;
  Object.keys(TRACKS).forEach(function(key){
    var box = document.getElementById('track' + key.charAt(0).toUpperCase() + key.slice(1));
    box.innerHTML = '<div class="diagram">' + (tall ? drawTall(TRACKS[key]) : drawWide(TRACKS[key])) + '</div>';
  });
}
drawTracks();
(function(){
  var wide = innerWidth >= 820, t;
  addEventListener('resize', function(){
    clearTimeout(t);
    t = setTimeout(function(){
      var now = innerWidth >= 820;
      if(now !== wide){ wide = now; drawTracks(); }
    }, 180);
  });
})();

(function(){
  var tabs = document.querySelectorAll('#howTabs .chip'), tracks = document.querySelectorAll('.track');
  tabs.forEach(function(t){
    t.onclick = function(){
      tabs.forEach(function(x){x.classList.remove('is-on')});
      t.classList.add('is-on');
      tracks.forEach(function(k){k.classList.toggle('is-on', k.dataset.h === t.dataset.h)});
    };
  });
})();


/* ── hero slider ── */
(function(){
  var slides=[].slice.call(document.querySelectorAll('.hero__slide')),
      dots=document.getElementById('dots'),i=0,cap=document.getElementById('heroCap');
  slides.forEach(function(_,n){
    var d=document.createElement('i'); if(!n)d.className='is-on';
    d.onclick=function(){go(n)}; dots.appendChild(d);
  });
  function go(n){
    i=n;
    slides.forEach(function(s,k){s.classList.toggle('is-on',k===n)});
    [].forEach.call(dots.children,function(d,k){d.classList.toggle('is-on',k===n)});
    cap.innerHTML='<b>'+esc(HERO[n].city)+'</b><span>'+esc(HERO[n].name)+'</span>';
  }
  if(slides.length){ go(0); if(slides.length>1) setInterval(function(){go((i+1)%slides.length)},6500); }
})();
