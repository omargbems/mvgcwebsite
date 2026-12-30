const form = document.getElementById('give');
const statusEl = document.getElementById('status');
const button = form.querySelector('button');
const say = (t) => { statusEl.textContent = t; };

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  button.disabled = true;
  say('Opening Paystack…');
  try {
    const res = await fetch('/api/give', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    location.assign(data.url);
  } catch (err) {
    say(err.message || 'Payment could not start. Check your connection and try again.');
    button.disabled = false;
  }
});

// Paystack sends the giver back here with ?reference=
const reference = new URLSearchParams(location.search).get('reference');
if (reference) {
  say('Confirming your payment…');
  fetch('/api/verify?reference=' + encodeURIComponent(reference))
    .then((r) => r.json())
    .then((d) => say(d.paid
      ? `Thank you. We received your gift. Reference: ${reference}`
      : `We have not confirmed this payment yet. If you were debited, do not pay again. Send this reference to the church office: ${reference}`))
    .catch(() => say(`Could not check the payment. Reload this page. Reference: ${reference}`));
}
