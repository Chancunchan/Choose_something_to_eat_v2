/* order.js - Integrates Choose Something to Eat v2 form with Apps Script.
   Add <script src="order.js"></script> before </body> of index.html.
*/
(function () {
  'use strict';

  const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxt7UCgp0P7LNOW51IsF_ZEYs-5Qp3neRpHvYoDkHfz-9MM82sEytswCTLbYHjU9TayTw/exec';

  function fieldByLabel(text) {
    const norm = s => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const t = norm(text);
    const labels = [...document.querySelectorAll('label')];
    for (const lb of labels) {
      if (!norm(lb.textContent).startsWith(t)) continue;
      if (lb.htmlFor) {
        const el = document.getElementById(lb.htmlFor);
        if (el) return el;
      }
      const inside = lb.querySelector('input,select,textarea');
      if (inside) return inside;
      let sib = lb.nextElementSibling;
      while (sib) {
        const el = sib.matches && sib.matches('input,select,textarea')
          ? sib
          : (sib.querySelector && sib.querySelector('input,select,textarea'));
        if (el) return el;
        sib = sib.nextElementSibling;
      }
    }
    return [...document.querySelectorAll('input,select,textarea')]
      .find(el =>
        norm(el.placeholder).includes(t) ||
        norm(el.name).includes(t.replace(/\s+/g, '')) ||
        norm(el.getAttribute('aria-label')).includes(t)
      ) || null;
  }

  function findSubmitButton() {
    return [...document.querySelectorAll('button, input[type="submit"], a')]
      .find(b => /send.*order|order.*request/i.test(b.textContent || b.value || ''));
  }

  function parseDish(text) {
    if (!text) return { name: '', price: 0 };
    const m = text.match(/(.*?)\s*\(\s*\$?([\d.,]+)\s*\)/);
    if (m) return { name: m[1].trim(), price: Number(m[2].replace(/[^\d.]/g, '')) || 0 };
    return { name: text.trim(), price: 0 };
  }

  function collectOrder() {
    const name = (fieldByLabel('Your Name') || {}).value || '';
    const phone = (fieldByLabel('Phone') || {}).value || '';
    const email = (fieldByLabel('Email') || {}).value || '';
    const date = (fieldByLabel('Date') || {}).value || '';
    const dishSel = fieldByLabel('Dish');
    const dishTxt = (dishSel && dishSel.selectedOptions && dishSel.selectedOptions[0] && dishSel.selectedOptions[0].textContent)
      || (dishSel && dishSel.value) || '';
    const message = ((fieldByLabel('Message') || fieldByLabel('Your Message')) || {}).value || '';

    let time = '18:00';
    const m24 = message.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    const m12 = message.match(/\b(1[0-2]|0?\d)\s*(AM|PM|am|pm)\b/);
    if (m24) time = m24[0];
    else if (m12) {
      let h = +m12[1];
      if (/pm/i.test(m12[2]) && h !== 12) h += 12;
      if (/am/i.test(m12[2]) && h === 12) h = 0;
      time = String(h).padStart(2, '0') + ':00';
    }

    const dish = parseDish(dishTxt);
    const items = dish.name && !/select a dish/i.test(dish.name)
      ? [{ name: dish.name, qty: 1, price: dish.price }]
      : [];

    return {
      name: name, phone: phone, email: email, date: date, time: time,
      guests: 1, items: items, note: message,
      source: 'choose-something-to-eat-v2'
    };
  }

  async function sendOrder(payload) {
    if (!WEB_APP_URL || WEB_APP_URL.indexOf('PASTE') === 0) {
      console.warn('[order.js] WEB_APP_URL not configured');
      console.table(payload);
      return { ok: true, simulated: true };
    }
    await fetch(WEB_APP_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    return { ok: true };
  }

  function showSuccessUI(payload) {
    const overlay = document.querySelector('[class*="success" i], [id*="success" i]');
    if (overlay) {
      overlay.style.display = 'flex';
      overlay.scrollIntoView({ behavior: 'smooth', block: 'center' });
      [...overlay.querySelectorAll('span,p,em,strong')].forEach(el => {
        if (/confirm your booking at/i.test(el.textContent)) {
          el.innerHTML = el.innerHTML.replace(
            /confirm your booking at\s*<\/?[^>]*>?\s*/i,
            'confirm your booking at <strong>' + (payload.email || payload.name) + '</strong> '
          );
        }
      });
    } else {
      alert('Order sent! We will confirm within 24 hours.');
    }
  }

  function init() {
    const btn = findSubmitButton();
    const form = (btn && btn.closest('form')) || document.querySelector('form');
    if (!btn && !form) {
      console.warn('[order.js] No form/button found.');
      return;
    }
    const handler = async (e) => {
      e.preventDefault();
      const payload = collectOrder();
      if (!payload.name) return alert('Please enter Your Name.');
      if (!payload.email && !payload.phone) return alert('Please enter Email or Phone.');
      try {
        await sendOrder(payload);
        showSuccessUI(payload);
        if (form) form.reset();
      } catch (err) {
        console.error(err);
        alert('Order send failed, please retry.');
      }
    };
    if (form) form.addEventListener('submit', handler);
    if (btn) btn.addEventListener('click', handler);
    console.log('[order.js] ready, posting to', WEB_APP_URL);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
