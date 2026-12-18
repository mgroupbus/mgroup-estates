/* ── MGROUP Estates — measurement ──────────────────────────────────
   Loaded before app.js on the public marketing pages only. The owner
   and guest portals deliberately do not load it: what happens in them
   is somebody's booking and payout history, not marketing.

   Nothing here runs until MG_GTM_ID is filled in, and nothing is sent
   to Google until the visitor accepts cookies. Those are two separate
   switches on purpose — the first is ours, the second is theirs.

   To switch measurement on, put the GTM container id below. One line,
   one file; every tag after that is configured inside GTM and needs no
   deploy. Create it at tagmanager.google.com, then add GA4 to it.      */

var MG_GTM_ID = 'GTM-NDSW89ZQ';   /* e.g. 'GTM-XXXXXXX' — empty means measurement off */

(function () {
  'use strict';

  var CONSENT_KEY  = 'mg_consent';
  var CONSENT_VER  = 2;          /* bump when the policy text changes */
  var ATTR_KEY     = 'mg_attribution';

  /* ── what the visitor decided ──────────────────────────────────── */

  function readConsent() {
    try {
      var raw = localStorage.getItem(CONSENT_KEY);
      if (!raw) return null;
      var c = JSON.parse(raw);
      return c && c.version === CONSENT_VER ? c : null;   /* new policy, ask again */
    } catch (e) { return null; }
  }

  function writeConsent(granted) {
    /* PDPA wants us to be able to show WHEN someone agreed and to WHAT,
       so the timestamp and the policy version are part of the record. */
    try {
      localStorage.setItem(CONSENT_KEY, JSON.stringify({
        analytics: granted,
        marketing: granted,   /* v2: advertising measurement + remarketing, same single choice */
        version:   CONSENT_VER,
        at:        new Date().toISOString()
      }));
    } catch (e) {}
  }

  /* ── where this visit came from ────────────────────────────────── */

  /* Captured once per session, on the first page. By the time somebody
     fills in a form they are three clicks deep and the campaign that
     brought them is long gone from the URL — so we keep it here and
     attach it to the enquiry, which is how a lead can later be traced
     back to the keyword that produced it. */
  function captureAttribution() {
    try {
      if (sessionStorage.getItem(ATTR_KEY)) return;
      var q = new URLSearchParams(location.search);
      var attr = {
        source:   q.get('utm_source')   || '',
        medium:   q.get('utm_medium')   || '',
        campaign: q.get('utm_campaign') || '',
        term:     q.get('utm_term')     || '',
        content:  q.get('utm_content')  || '',
        gclid:    q.get('gclid')        || '',
        fbclid:   q.get('fbclid')       || '',
        landing:  location.pathname,
        referrer: document.referrer || '',
        at:       new Date().toISOString()
      };
      sessionStorage.setItem(ATTR_KEY, JSON.stringify(attr));
    } catch (e) {}
  }

  function attribution() {
    try { return JSON.parse(sessionStorage.getItem(ATTR_KEY) || '{}'); }
    catch (e) { return {}; }
  }

  /* ── loading GTM ───────────────────────────────────────────────── */

  var loaded = false;

  function loadGTM() {
    if (loaded || !MG_GTM_ID) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(MG_GTM_ID);
    document.head.appendChild(s);
  }

  /* Events raised before consent (or before the container is set) are
     kept, not dropped: if someone accepts on the way out we still want
     to know what they looked at. */
  var pending = [];

  function track(name, params) {
    var ev = {};
    for (var k in (params || {})) if (params.hasOwnProperty(k)) ev[k] = params[k];
    ev.event = name;

    var c = readConsent();
    if (!c || !c.analytics || !MG_GTM_ID) { pending.push(ev); return; }

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(ev);
  }

  function flush() {
    window.dataLayer = window.dataLayer || [];
    while (pending.length) window.dataLayer.push(pending.shift());
  }

  /* ── the banner ────────────────────────────────────────────────── */

  /* It used to live in index.html, where Decline and Accept All ran the
     same two statements — hide yourself, set a flag — so declining did
     nothing at all, and no other page asked the question in the first
     place. Now it is one banner, on every page that measures, and the
     two buttons differ. */

  var BANNER_ID = 'cookieBanner';

  var BANNER_TEXT = {
    en: { t: 'We value your privacy',
          p: 'We are committed to protecting your personal data in accordance with the Personal Data Protection Act ' +
             '(PDPA) of Thailand. With your consent we use cookies to analyze website traffic, measure our advertising ' +
             'on Instagram, Facebook, YouTube and WhatsApp, and show you relevant ads (remarketing). ' +
             'Tracking stays off until you accept, and declining keeps the site working exactly as it is.',
          l: 'Privacy Policy', no: 'Decline', yes: 'Accept' },
    th: { t: 'เราใส่ใจความเป็นส่วนตัวของคุณ',
          p: 'เรามุ่งมั่นปกป้องข้อมูลส่วนบุคคลของคุณตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล (PDPA) ของประเทศไทย ' +
             'เมื่อได้รับความยินยอม เราจะใช้คุกกี้เพื่อวิเคราะห์การเข้าชมเว็บไซต์ วัดผลโฆษณาบน Instagram, Facebook, ' +
             'YouTube และ WhatsApp และแสดงโฆษณาที่เกี่ยวข้องกับคุณ (รีมาร์เก็ตติ้ง) ' +
             'โดยจะไม่เปิดใช้การติดตามจนกว่าคุณจะกดยอมรับ และหากปฏิเสธ เว็บไซต์ยังใช้งานได้ตามปกติ',
          l: 'นโยบายความเป็นส่วนตัว', no: 'ปฏิเสธ', yes: 'ยอมรับ' },
    ru: { t: 'Мы ценим вашу конфиденциальность',
          p: 'Мы защищаем ваши персональные данные в соответствии с Законом Таиланда о защите персональных данных ' +
             '(PDPA). С вашего согласия мы используем cookie для анализа посещаемости, оценки эффективности рекламы ' +
             'в Instagram, Facebook, YouTube и WhatsApp и показа релевантной рекламы (ремаркетинг). ' +
             'Отслеживание отключено, пока вы не согласитесь; отказ не влияет на работу сайта.',
          l: 'Политика конфиденциальности', no: 'Отклонить', yes: 'Принять' }
  };

  function bannerLang() {
    var l = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
    return BANNER_TEXT[l] ? l : 'en';
  }

  function applyBannerLang() {
    var el = document.getElementById(BANNER_ID);
    if (!el) return;
    var T = BANNER_TEXT[bannerLang()];
    el.querySelector('.mgcb-t').textContent = T.t;
    el.querySelector('.mgcb-pt').textContent = T.p;
    el.querySelector('.mgcb-p a').textContent = T.l;
    el.querySelector('.mgcb-no').textContent = T.no;
    el.querySelector('.mgcb-yes').textContent = T.yes;
  }

  function buildBanner() {
    /* Floating frosted card in the site's espresso / sand palette.
       Hover and small-screen rules live in one scoped <style>. */
    var css = document.createElement('style');
    css.textContent =
      '#' + BANNER_ID + '{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);' +
      'z-index:9999;width:min(760px,calc(100% - 32px));box-sizing:border-box;' +
      'background:rgba(51,41,31,0.84);-webkit-backdrop-filter:blur(18px) saturate(1.2);' +
      'backdrop-filter:blur(18px) saturate(1.2);border:1px solid rgba(189,173,154,0.28);' +
      'box-shadow:0 18px 50px rgba(20,14,8,0.35);padding:20px 26px;display:flex;' +
      'align-items:center;justify-content:space-between;gap:24px;' +
      "font-family:'Figtree','Noto Sans Thai',sans-serif;animation:mgcb .5s ease both}" +
      '@keyframes mgcb{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}' +
      '#' + BANNER_ID + ' .mgcb-t{font-family:"Cormorant Garamond",Georgia,serif;font-style:italic;' +
      'font-size:20px;line-height:1.1;color:#F7F3ED;margin:0 0 6px}' +
      '#' + BANNER_ID + ' .mgcb-p{font-size:12px;line-height:1.7;font-weight:300;color:rgba(247,243,237,0.72);margin:0}' +
      '#' + BANNER_ID + ' .mgcb-p a{color:#BDAD9A;text-decoration:none;border-bottom:1px solid rgba(189,173,154,0.5);margin-left:4px}' +
      '#' + BANNER_ID + ' .mgcb-b{display:flex;gap:10px;flex-shrink:0}' +
      '#' + BANNER_ID + ' button{font-family:inherit;font-size:10px;letter-spacing:0.18em;' +
      'text-transform:uppercase;cursor:pointer;padding:11px 22px;transition:all .25s}' +
      '#' + BANNER_ID + ' .mgcb-no{background:transparent;border:1px solid rgba(189,173,154,0.45);color:#E6DED3}' +
      '#' + BANNER_ID + ' .mgcb-no:hover{border-color:#E6DED3;color:#fff}' +
      '#' + BANNER_ID + ' .mgcb-yes{background:#BDAD9A;border:1px solid #BDAD9A;color:#33291F;font-weight:600}' +
      '#' + BANNER_ID + ' .mgcb-yes:hover{background:#E6DED3;border-color:#E6DED3}' +
      'html[lang=th] #' + BANNER_ID + ' button{letter-spacing:.04em;font-size:12px}' +
      'html[lang=th] #' + BANNER_ID + ' .mgcb-t{font-family:"Noto Serif Thai",Georgia,serif;font-style:normal;font-size:17px}' +
      'html[lang=th] #' + BANNER_ID + ' .mgcb-p{font-size:13px;line-height:1.8}' +
      'html[lang=ru] #' + BANNER_ID + ' button{letter-spacing:.08em}' +
      '@media(max-width:620px){#' + BANNER_ID + '{flex-direction:column;align-items:stretch;' +
      'gap:16px;bottom:12px;padding:18px}#' + BANNER_ID + ' .mgcb-b button{flex:1}}';

    var wrap = document.createElement('div');
    wrap.id = BANNER_ID;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Cookie preferences');
    wrap.appendChild(css);

    var copy = document.createElement('div');
    var h = document.createElement('p');
    h.className = 'mgcb-t';
    h.textContent = 'Your privacy';
    var para = document.createElement('p');
    para.className = 'mgcb-p';
    var ptxt = document.createElement('span');
    ptxt.className = 'mgcb-pt';
    para.appendChild(ptxt);

    var link = document.createElement('a');
    link.href = '/privacy';   /* pages without the in-page privacy modal just open the policy page */
    link.onclick = function (e) {
      if (typeof window.openPrivacy === 'function') { e.preventDefault(); window.openPrivacy(); }
    };
    para.appendChild(link);
    copy.appendChild(h);
    copy.appendChild(para);

    var btns = document.createElement('div');
    btns.className = 'mgcb-b';

    var no = document.createElement('button');
    no.className = 'mgcb-no';
    no.textContent = 'Decline';
    no.onclick = function () { decide(false); };

    var yes = document.createElement('button');
    yes.className = 'mgcb-yes';
    yes.textContent = 'Accept';
    yes.onclick = function () { decide(true); };

    btns.appendChild(no);
    btns.appendChild(yes);
    wrap.appendChild(copy);
    wrap.appendChild(btns);
    return wrap;
  }

  function decide(granted) {
    writeConsent(granted);
    var el = document.getElementById(BANNER_ID);
    if (el) el.style.display = 'none';
    if (granted) { loadGTM(); flush(); }
    else pending.length = 0;   /* they said no — forget what we were holding */
  }

  function showBannerIfNeeded() {
    if (!MG_GTM_ID) return;          /* nothing to consent to yet */
    if (readConsent()) return;       /* already answered */
    var existing = document.getElementById(BANNER_ID);
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
    document.body.appendChild(buildBanner());
    applyBannerLang();
    /* the visitor can switch language while the banner is open */
    try {
      new MutationObserver(applyBannerLang)
        .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (e) {}
  }

  /* ── start ─────────────────────────────────────────────────────── */

  captureAttribution();

  var c = readConsent();
  if (c && c.analytics) { loadGTM(); flush(); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', showBannerIfNeeded);
  } else {
    showBannerIfNeeded();
  }

  /* ── contact clicks ────────────────────────────────────────────
     WhatsApp, phone and email links are how most enquiries start, and
     they never touch a form. One listener for the whole page: it only
     says WHICH channel and on WHICH page — never the number or address.
     GTM turns these into GA4 events and, later, ad conversions. */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var h = (a.getAttribute('href') || '').toLowerCase();
    var ch = '';
    if (h.indexOf('wa.me/') > -1 || h.indexOf('api.whatsapp.com') > -1 || h.indexOf('whatsapp://') === 0) ch = 'whatsapp';
    else if (h.indexOf('tel:') === 0) ch = 'phone';
    else if (h.indexOf('mailto:') === 0) ch = 'email';
    if (!ch) return;
    track(ch + '_click', { contact_channel: ch, page_path: location.pathname });
  }, true);

  /* ── what the rest of the site calls ───────────────────────────── */

  window.mgTrack       = track;
  window.mgAttribution = attribution;
  window.mgConsent     = {
    accept: function () { decide(true); },
    reject: function () { decide(false); },
    state:  readConsent
  };
})();
