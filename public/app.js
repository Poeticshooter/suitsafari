'use strict';
(function () {
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  var dateInput = document.getElementById('preferredDate');
  if (dateInput) {
    var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    dateInput.min = today;
  }

  function waLink(number, text) {
    return 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
  }

  // Wire WhatsApp buttons + prices from /api/config. HTML already carries
  // working wa.me links, so the page works even if this fetch fails.
  // If the API ever returns no number, buttons fall back to the booking form.
  fetch('/api/config')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (cfg) {
      if (!cfg) return;
      document.querySelectorAll('[data-wa]').forEach(function (el) {
        if (cfg.whatsappNumber) {
          el.href = waLink(cfg.whatsappNumber, el.getAttribute('data-wa'));
          el.target = '_blank';
          el.rel = 'noopener';
        } else {
          el.href = '#book';
          el.removeAttribute('target');
          if (el.classList.contains('btn')) el.textContent = 'Book measurement';
        }
      });
      var list = document.getElementById('priceList');
      if (list && Array.isArray(cfg.services)) {
        var msgs = {
          shirts: 'Hi SuitSafari, I want a custom shirt stitched. Please book my measurement.',
          trousers: 'Hi SuitSafari, I want custom trousers stitched. Please book my measurement.',
          kurtas: 'Hi SuitSafari, I want a kurta stitched. Please book my measurement.',
          'suits-blazers': 'Hi SuitSafari! I want a suit / blazer stitched. Please share details and price.',
          alterations: 'Hi SuitSafari! I need an alteration. Please share details and price.'
        };
        list.innerHTML = '<table class="price-table"><tbody>' + cfg.services.map(function (s) {
          var price = s.price
            ? '<td class="pt-price">' + escapeHtml(s.price) + '</td>'
            : '<td class="pt-price ask">On enquiry</td>';
          var href = cfg.whatsappNumber
            ? waLink(cfg.whatsappNumber, msgs[s.id] || ('Hi SuitSafari! I want to enquire about ' + s.label + '.'))
            : '#book';
          var label = s.price ? 'Book \u2192' : 'Ask \u2192';
          return '<tr><td>' + escapeHtml(s.label) + '</td>' + price +
            '<td class="pt-link"><a href="' + href + '"' + (cfg.whatsappNumber ? ' target="_blank" rel="noopener"' : '') + '>' + label + '</a></td></tr>';
        }).join('') + '</tbody></table>';
      }
    })
    .catch(function () { /* static fallback stays */ });

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }


  // Scroll-reveal animations (respect reduced motion via CSS).
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el, i) {
      el.style.transitionDelay = (Math.min(i % 5, 4) * 70) + 'ms';
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  var form = document.getElementById('leadForm');
  if (!form) return;
  var msg = document.getElementById('formMsg');
  var submitBtn = document.getElementById('submitBtn');

  function showMsg(kind, text) {
    msg.className = 'form-msg ' + kind;
    msg.textContent = text;
    msg.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function fieldErrors(errors) {
    document.querySelectorAll('[data-err]').forEach(function (el) {
      var text = errors && errors[el.getAttribute('data-err')];
      el.textContent = text || '';
      el.style.display = text ? 'block' : 'none';
    });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    fieldErrors(null);
    var data = Object.fromEntries(new FormData(form).entries());

    // Client-side checks mirror lib/validate.js (server re-validates).
    var errors = {};
    if (!data.name || data.name.trim().length < 2) errors.name = 'Please enter your name.';
    var digits = String(data.phone || '').replace(/[^\d]/g, '');
    if (digits.length === 12 && digits.indexOf('91') === 0) digits = digits.slice(2);
    if (!/^[6-9]\d{9}$/.test(digits)) errors.phone = 'Please enter a valid 10-digit mobile number.';
    if (!data.service) errors.service = 'Please choose a service.';
    if (!data.preferredDate) errors.preferredDate = 'Please pick a preferred date.';
    if (!data.preferredSlot) errors.preferredSlot = 'Please choose a time slot.';
    if (Object.keys(errors).length) {
      fieldErrors(errors);
      showMsg('err', 'Please check the highlighted fields.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (body) {
          return { status: r.status, body: body };
        });
      })
      .then(function (result) {
        if (result.status === 201) {
          form.reset();
          showMsg('ok', 'Thank you! Your measurement request is received. We will call or WhatsApp you to confirm your slot.');
        } else if (result.body && result.body.fields) {
          fieldErrors(result.body.fields);
          showMsg('err', result.body.error || 'Please check the form.');
        } else {
          showMsg('err', (result.body && result.body.error) ||
            'Something went wrong. Please WhatsApp us on +91 95791 71771 instead.');
        }
      })
      .catch(function () {
        showMsg('err', 'Network problem. Please WhatsApp us on +91 95791 71771 instead.');
      })
      .finally(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Request appointment';
      });
  });
})();
