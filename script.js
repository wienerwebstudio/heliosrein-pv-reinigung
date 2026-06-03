/* ===== HeliosRein — interactions ===== */
(function () {
  'use strict';

  var $ = function (s, ctx) { return (ctx || document).querySelector(s); };
  var fmtEur = function (n) { return '~ ' + Math.round(n).toLocaleString('de-AT') + ' €'; };

  /* ---------- Year ---------- */
  var y = $('#year'); if (y) y.textContent = new Date().getFullYear();

  /* ---------- Nav: scrolled state + mobile burger ---------- */
  var nav = $('#nav');
  var onScroll = function () { nav.classList.toggle('scrolled', window.scrollY > 8); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var burger = $('#burger');
  var links = $('.nav__links');
  if (burger && links) {
    burger.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        links.classList.remove('open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealTargets = document.querySelectorAll(
    '.sec-head, .card, .step, .quote, .stat, .split__text, .calc__form, .calc__result, .abo__text, .abo__card, .acc, .contact__text, .contact__form, .strip__inner'
  );
  revealTargets.forEach(function (el, i) {
    el.classList.add('reveal');
    el.style.transitionDelay = (Math.min(i % 4, 3) * 70) + 'ms';
  });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealTargets.forEach(function (el) { io.observe(el); });
  } else {
    revealTargets.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Hero panel: animate dirty bar in ---------- */
  var barDirty = $('#barDirty');
  if (barDirty) {
    window.addEventListener('load', function () {
      setTimeout(function () { barDirty.style.width = '90%'; }, 350);
    });
  }

  /* ---------- ROI Calculator ----------
     Model (honest, source-aligned):
     - Specific yield AT ~ 1000 kWh per kWp per year (conservative).
     - Soiling loss % chosen via location select (2.0 / 3.5 / 8.0 / 14.0).
     - Accumulation factor by "time since last cleaning" (longer = more buildup, capped).
     - Lost energy = yield * effectiveLoss%. Lost value = lostEnergy * price.
     - Cleaning cost estimate: max(129, area*2.2). area ~ kWp * 5.2 m2/kWp.
  */
  var YIELD_PER_KWP = 1000; // kWh/kWp/year (conservative AT)
  var M2_PER_KWP = 5.2;

  var kwp = $('#kwp'), kwpOut = $('#kwpOut'), loc = $('#loc'),
      price = $('#price'), last = $('#last');
  var resEur = $('#resEur'), resKwh = $('#resKwh'), resCost = $('#resCost'),
      resVerdict = $('#resVerdict'), resNote = $('#resNote'), resVerdictLabel = $('#resVerdictLabel');

  function setRangeFill(el) {
    var min = +el.min, max = +el.max, v = +el.value;
    var p = ((v - min) / (max - min)) * 100;
    el.style.setProperty('--p', p + '%');
  }

  function calc() {
    if (!kwp) return;
    var kWp = +kwp.value;
    var lossPct = +loc.value;            // base annual soiling loss for location
    var eurPerKwh = +price.value;
    var years = +last.value;

    // accumulation: more time without cleaning -> higher current loss, capped at 1.6x base
    var accum = Math.min(1 + (years - 1) * 0.3, 1.6);
    var effLoss = lossPct * accum;       // % currently lost
    if (effLoss > 35) effLoss = 35;      // sanity cap

    var annualYield = kWp * YIELD_PER_KWP;
    var lostKwh = annualYield * (effLoss / 100);
    var lostEur = lostKwh * eurPerKwh;

    var area = kWp * M2_PER_KWP;
    var cost = Math.max(129, area * 2.2);

    kwpOut.textContent = kWp + ' kWp';
    setRangeFill(kwp);

    resEur.textContent = fmtEur(lostEur);
    resKwh.textContent = Math.round(lostKwh).toLocaleString('de-AT');
    resCost.textContent = '~ ' + Math.round(cost).toLocaleString('de-AT') + ' €';

    // verdict: payback within how many months of saved value
    var ratio = lostEur / cost;
    if (ratio >= 1.0) {
      resVerdictLabel.textContent = 'Lohnt sich';
      resVerdict.textContent = 'klar';
      resNote.textContent = 'Der geschätzte jährliche Mehrertrag übersteigt die Reinigungskosten — eine Reinigung rechnet sich hier voraussichtlich schon im ersten Jahr.';
    } else if (ratio >= 0.5) {
      resVerdictLabel.textContent = 'Lohnt sich';
      resVerdict.textContent = 'über ~2 Jahre';
      resNote.textContent = 'Über zwei Jahre Verschmutzung gerechnet liegt der Mehrertrag im Bereich der Reinigungskosten — eine Reinigung alle ~2 Jahre ist sinnvoll.';
    } else {
      resVerdictLabel.textContent = 'Eher selten nötig';
      resVerdict.textContent = 'prüfen';
      resNote.textContent = 'Bei dieser Lage ist der Verschmutzungs-Verlust gering. Eine Reinigung lohnt sich eher bei sichtbarer Verschmutzung oder zum Werterhalt — wir beraten Sie ehrlich.';
    }
  }

  if (kwp) {
    ['input', 'change'].forEach(function (ev) {
      kwp.addEventListener(ev, calc);
      loc.addEventListener(ev, calc);
      price.addEventListener(ev, calc);
      last.addEventListener(ev, calc);
    });
    calc();
  }

  /* ---------- Lead form: validate + submit to Netlify Forms ---------- */
  var form = $('#leadForm');
  if (form) {
    var ok = $('#formOk');
    var showErr = function (id, msg) {
      var e = form.querySelector('.err[data-for="' + id + '"]');
      if (e) e.textContent = msg || '';
    };
    var encode = function (data) {
      return Object.keys(data).map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(data[k]);
      }).join('&');
    };
    var submitBtn = form.querySelector('button[type=submit]');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var valid = true;
      var name = $('#name'), email = $('#email'), consent = $('#consent');
      showErr('name', ''); showErr('email', ''); showErr('consent', '');
      if (!name.value.trim()) { showErr('name', 'Bitte geben Sie Ihren Namen an.'); valid = false; }
      var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRe.test(email.value.trim())) { showErr('email', 'Bitte eine gültige E-Mail angeben.'); valid = false; }
      if (consent && !consent.checked) { showErr('consent', 'Bitte stimmen Sie der Datenverarbeitung zu.'); valid = false; }
      if (!valid) return;

      // Collect all named fields for the Netlify submission.
      var payload = {};
      var fd = new FormData(form);
      fd.forEach(function (v, k) { payload[k] = v; });

      submitBtn.disabled = true;
      submitBtn.textContent = 'Wird gesendet …';

      var done = function () {
        ok.hidden = false;
        submitBtn.textContent = 'Gesendet ✓';
        ok.scrollIntoView({ behavior: 'smooth', block: 'center' });
        form.reset();
      };

      fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: encode(payload)
      }).then(function () {
        done();
      }).catch(function () {
        // Fallback: let the browser do a native POST so the lead is not lost.
        submitBtn.disabled = false;
        form.submit();
      });
    });
  }
})();
