// ---------- SETTINGS (edit here) ----------
const SUPABASE_URL = CONFIG.supabaseUrl;
const SUPABASE_ANON_KEY = CONFIG.supabaseKey;
const WHATSAPP_GROUP = CONFIG.whatsappGroup;
const APP_URL = CONFIG.appUrl;
const CLOSES_TEXT = CONFIG.registrationClosesText;
// ------------------------------------------

const $ = (id) => document.getElementById(id);
const referredBy = (new URLSearchParams(location.search).get('ref') || '').slice(0, 60) || null;

// ----- Countdown (event starts Dec 26, Lagos time) -----
(function () {
  const start = new Date('2026-12-26T00:00:00+01:00');
  const end = new Date('2026-12-29T00:00:00+01:00');
  const now = new Date();
  const el = $('countdown');
  if (now >= end) { el.textContent = 'Thank you for being part of New Wine 2026.'; }
  else if (now >= start) { el.textContent = 'Happening now'; }
  else {
    const days = Math.ceil((start - now) / 86400000);
    el.innerHTML = '<strong>' + days + '</strong> ' + (days === 1 ? 'day' : 'days') + ' to go';
  }
  $('closes').textContent = CLOSES_TEXT;
  $('closes').hidden = !CLOSES_TEXT;
})();

// ----- Links on the success screen -----
$('joinBtn').href = WHATSAPP_GROUP;
if (APP_URL) { $('appBtn').href = APP_URL; $('appBtn').hidden = false; }
$('shareBtn').href = 'https://wa.me/?text=' + encodeURIComponent(
  'Join me at New Wine, Youth Congress 2026 (Dec 26 to 28). Register here: ' +
  location.origin + location.pathname);

// ----- Tappable choices: highlight when ticked -----
document.querySelectorAll('.pick input, .chip input').forEach((inp) => {
  const sync = () => inp.closest('label').classList.toggle('on', inp.checked);
  inp.addEventListener('change', sync);
  sync();
});
function toggleBox(boxId, checkboxId) { $(boxId).classList.toggle('show', $(checkboxId).checked); }
$('evConvention').addEventListener('change', () => toggleBox('daysBox', 'evConvention'));
$('needsTransport').addEventListener('change', () => toggleBox('transportBox', 'needsTransport'));

// ----- Helpers -----
// Turns 0803 123 4567, 234803..., +234 803... into one format, so the same person
// can't register twice by typing their number differently.
function normalizePhone(raw) {
  const p = raw.replace(/[^0-9+]/g, '');
  if (p.startsWith('+')) return p;
  if (p.startsWith('00')) return '+' + p.slice(2);
  if (p.startsWith('234')) return '+' + p;
  if (p.startsWith('0') && p.length === 11) return '+234' + p.slice(1);
  return p;
}
function setErr(key, msg) {
  const el = $('err-' + key);
  if (el) el.textContent = msg || '';
  const field = $(key);
  if (field) field.setAttribute('aria-invalid', msg ? 'true' : 'false');
}
function showError(msg) { $('error').textContent = msg; }

async function post(table, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let detail = '';
    try { detail = await res.text(); } catch (_) {}
    console.error('Supabase error', table, res.status, detail);
    throw { status: res.status };
  }
}

function showDone(text, offerCalendar) {
  $('doneText').textContent = text;
  $('calBtn').hidden = !offerCalendar;
  $('formView').hidden = true;
  $('doneView').hidden = false;
  window.scrollTo(0, 0);
}

// ----- Add to calendar (a small .ics file, all-day Dec 26 to 28) -----
$('calBtn').addEventListener('click', () => {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Operation PUSH 2026//EN',
    'BEGIN:VEVENT',
    'UID:push2026-' + Date.now() + '@operationpush2026',
    'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:20261226',
    'DTEND;VALUE=DATE:20261229',
    'SUMMARY:New Wine: Youth Congress 2026',
    'DESCRIPTION:72 hours with God, Operation PUSH.',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'operation-push-2026.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
});

// ----- Submit -----
let savedId = null; // set once the person is saved, so a retry only repeats the events step

$('regForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  ['fullName', 'phone', 'events', 'days'].forEach((k) => setErr(k, ''));
  showError('');

  if ($('website').value) return; // hidden field filled in = a bot

  const fullName = $('fullName').value.trim();
  const phone = normalizePhone($('phone').value);
  const wantsConvention = $('evConvention').checked;
  const wantsPicnic = $('evPicnic').checked;
  const days = wantsConvention
    ? [...document.querySelectorAll('input[name=day]:checked')].map((d) => Number(d.value))
    : [];
  const departments = [...document.querySelectorAll('input[name=dept]:checked')].map((d) => d.value);

  let firstBad = null;
  if (fullName.length < 2) { setErr('fullName', 'Enter your full name.'); firstBad = firstBad || $('fullName'); }
  if (!/^[0-9+]{7,16}$/.test(phone)) { setErr('phone', 'Enter a valid phone number, for example 0803 123 4567.'); firstBad = firstBad || $('phone'); }
  if (!wantsConvention && !wantsPicnic) { setErr('events', 'Choose at least one event.'); firstBad = firstBad || $('evConvention'); }
  if (wantsConvention && days.length === 0) { setErr('days', 'Choose at least one day.'); firstBad = firstBad || document.querySelector('input[name=day]'); }
  if (firstBad) { firstBad.focus(); return; }

  $('submitBtn').disabled = true;
  $('submitBtn').textContent = 'Registering...';

  try {
    const id = savedId || crypto.randomUUID();
    if (!savedId) {
      await post('guest_registrations', {
        id,
        full_name: fullName,
        phone,
        email: $('email').value.trim() || null,
        age_group: $('ageGroup').value || null,
        how_heard: $('howHeard').value.trim() || null,
        referred_by: referredBy,
        convention_days: days,
        needs_transport: $('needsTransport').checked,
        transport_from: $('needsTransport').checked ? ($('transportFrom').value.trim() || null) : null,
        dietary_note: $('dietary').value.trim() || null,
        departments,
      });
      savedId = id;
    }

    const events = [];
    if (wantsConvention) events.push({ registration_id: id, event_slug: 'convention' });
    if (wantsPicnic) events.push({ registration_id: id, event_slug: 'picnic' });
    await post('guest_registration_events', events);

    const picked = [wantsConvention && 'New Wine', wantsPicnic && 'the Picnic'].filter(Boolean).join(' and ');
    showDone('Thank you, ' + fullName.split(' ')[0] + '. We have you down for ' + picked + '.', wantsConvention);
  } catch (err) {
    if (err.status === 409) {
      showDone('This number is already registered, so you are already on the list.', wantsConvention);
      return;
    }
    showError('We couldn’t complete your registration (error ' + (err.status || 'no connection') +
              '). Check your connection and try again.');
    $('submitBtn').disabled = false;
    $('submitBtn').textContent = 'Register for New Wine';
  }
});
