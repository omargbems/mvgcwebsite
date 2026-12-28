const $ = (id) => document.getElementById(id);
const isUrl = (u) => /^https:\/\//.test(u || '');
const isLink = (u) => /^(https:\/\/|mailto:)/.test(u || '');
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// ----- Links -----
document.querySelectorAll('.js-register').forEach((a) => (a.href = CONFIG.registerUrl));
document.querySelectorAll('.js-wa').forEach((a) => (a.href = CONFIG.whatsappGroup));
document.querySelectorAll('.js-web').forEach((a) => (a.href = CONFIG.webAppUrl));
let apkShown = 0;
[['apk64', 'arm64'], ['apk32', 'arm32'], ['apkAll', 'both']].forEach(([id, k]) => {
  const c = (CONFIG.androidApk || {})[k];
  if (!c || !isUrl(c.url)) return;
  const a = $(id);
  a.href = c.url;
  a.querySelector('small').textContent = c.size || '';
  a.hidden = false;
  apkShown++;
});
if (apkShown) { $('apkBlock').hidden = false; }
else if (isUrl(CONFIG.androidApkUrl)) { $('apkBtn').href = CONFIG.androidApkUrl; $('apkBtn').hidden = false; }
else { $('apkSoon').hidden = false; }
if (isUrl(CONFIG.mapUrl)) { $('mapLink').href = CONFIG.mapUrl; $('mapLink').hidden = false; }

const socials = CONFIG.socials.filter((s) => isLink(s.url));
if (socials.length) {
  $('follow').hidden = false;
  socials.forEach((s) => {
    const a = el('a', 'btn small', s.name);
    a.href = s.url;
    if (isUrl(s.url)) { a.target = '_blank'; a.rel = 'noopener'; }
    $('socialList').appendChild(a);
  });
}

CONFIG.phones.forEach((p) => {
  const li = el('li');
  li.appendChild(el('span', 'num', p.replace(/^\+234(\d{3})(\d{3})(\d{4})$/, '+234 $1 $2 $3')));
  const call = el('a', 'btn small', 'Call'); call.href = 'tel:' + p;
  const wa = el('a', 'btn small', 'WhatsApp'); wa.href = 'https://wa.me/' + p.replace('+', ''); wa.target = '_blank'; wa.rel = 'noopener';
  li.append(call, wa);
  $('phoneList').appendChild(li);
});

// ----- Countdown to Dec 26 (Lagos time) -----
(function () {
  const start = new Date(CONFIG.eventStart).getTime();
  const end = new Date(CONFIG.eventEnd).getTime();
  const pad = (n) => String(n).padStart(2, '0');
  function tick() {
    const now = Date.now();
    if (now >= end || now >= start) {
      $('count').hidden = true;
      $('countNote').hidden = false;
      $('countNote').textContent = now >= end
        ? 'Thank you for being part of New Wine 2026.'
        : 'It’s happening now. Day ' + Math.min(3, Math.floor((now - start) / 86400000) + 1) + ' of 3. Join us in the auditorium.';
      return;
    }
    let s = Math.floor((start - now) / 1000);
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    $('cd-d').textContent = d;
    $('cd-h').textContent = pad(h);
    $('cd-m').textContent = pad(m);
    $('cd-s').textContent = pad(s);
  }
  tick();
  setInterval(tick, 1000);
})();

// ----- Celebrations (read live from Supabase) -----
const REST = `${CONFIG.supabaseUrl}/rest/v1`;
const AUTH = { apikey: CONFIG.supabaseKey, Authorization: 'Bearer ' + CONFIG.supabaseKey };

const pick = (row, keys) => {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return '';
};
const isHidden = (r) =>
  r.is_published === false || r.published === false || r.is_active === false ||
  r.active === false || r.hidden === true || r.is_hidden === true;

function normalize(r) {
  const photo = String(pick(r, ['photo_url', 'image_url', 'photo', 'image', 'picture_url', 'media_url']));
  const dateRaw = pick(r, ['celebration_date', 'occasion_date', 'event_date', 'date']);
  return {
    id: String(pick(r, ['id', 'uuid'])),
    title: String(pick(r, ['title', 'headline', 'name', 'heading'])),
    message: String(pick(r, ['message', 'body', 'description', 'details', 'note', 'text'])),
    tag: String(pick(r, ['occasion', 'type', 'kind', 'category'])),
    photo: isUrl(photo) ? photo : '',
    dateRaw,
    ts: Date.parse(pick(r, ['created_at', 'updated_at']) || dateRaw) || 0,
  };
}
function emojiFor(c) {
  const t = (c.tag + ' ' + c.title).toLowerCase();
  if (/birth/.test(t)) return '🎂';
  if (/wedding|anniv/.test(t)) return '💍';
  if (/win|contest|quiz|champ/.test(t)) return '🏆';
  return '🎉';
}
// Day and month only, so a birthday never shows someone's age.
function fmtDate(raw) {
  const t = Date.parse(raw);
  return t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '';
}

// ----- Wishes: anyone can leave one under a celebration -----
const WISH_GAP_MS = 20000; // one wish per device every 20 seconds
const NO_LINKS = /(https?:\/\/|www\.)/i;
function store(fn) { try { return fn(); } catch (_) { return null; } }
function wishLabel(n) { return n ? 'Read and leave wishes (' + n + ')' : 'Leave a wish'; }

function wishItem(w) {
  const li = el('li', 'wish');
  li.appendChild(el('strong', null, w.author_name || w.name || 'Someone'));
  li.appendChild(el('p', null, w.message || w.wish || w.body || ''));
  return li;
}

function wishesBlock(c, wishes) {
  let count = wishes.length;
  const box = el('details', 'wishes');
  const sum = el('summary', null, wishLabel(count));
  const list = el('ul', 'wish-list');
  wishes.forEach((w) => list.appendChild(wishItem(w)));

  const form = el('form', 'wish-form');
  form.noValidate = true;

  const hp = document.createElement('input'); // bots fill this in, people never see it
  hp.type = 'text'; hp.className = 'wish-hp'; hp.tabIndex = -1; hp.autocomplete = 'off';
  hp.setAttribute('aria-hidden', 'true');

  const name = document.createElement('input');
  name.type = 'text'; name.maxLength = 60; name.placeholder = 'Your name'; name.autocomplete = 'name';
  name.setAttribute('aria-label', 'Your name');
  name.value = store(() => localStorage.getItem('wishName')) || '';

  const msg = document.createElement('textarea');
  msg.rows = 3; msg.maxLength = 280; msg.placeholder = 'Write your wish';
  msg.setAttribute('aria-label', 'Your wish');

  const btn = el('button', 'btn small primary', 'Send wish');
  btn.type = 'submit';
  const note = el('p', 'wish-note');
  note.setAttribute('aria-live', 'polite');
  const say = (text, bad) => { note.textContent = text; note.classList.toggle('bad', !!bad); };

  form.append(hp, name, msg, btn, note);
  box.append(sum, list, form);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    say('');
    if (hp.value) return;
    const nm = name.value.trim();
    const tx = msg.value.trim();
    if (!nm) { say('Please add your name.', true); name.focus(); return; }
    if (tx.length < 2) { say('Please write your wish.', true); msg.focus(); return; }
    if (NO_LINKS.test(nm) || NO_LINKS.test(tx)) { say('Please leave your wish without links.', true); return; }
    const last = Number(store(() => localStorage.getItem('wishAt')) || 0);
    if (Date.now() - last < WISH_GAP_MS) { say('Please wait a few seconds before sending another wish.', true); return; }

    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
      const res = await fetch(`${REST}/celebration_wishes`, {
        method: 'POST',
        headers: { ...AUTH, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ celebration_id: c.id, author_name: nm, message: tx }),
      });
      if (!res.ok) { console.error('Wish failed', res.status, await res.text()); throw new Error(String(res.status)); }
      store(() => { localStorage.setItem('wishAt', String(Date.now())); localStorage.setItem('wishName', nm); });
      count += 1;
      sum.textContent = wishLabel(count);
      list.prepend(wishItem({ author_name: nm, message: tx }));
      msg.value = '';
      say('Thank you! Your wish has been sent.', false);
    } catch (_) {
      say('We couldn’t send your wish. Check your connection and try again.', true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send wish';
    }
  });
  return box;
}

function celebrationCard(c, feature, wishes) {
  const card = el('article', 'cel' + (feature ? ' feature' : ''));
  const media = el('div', 'cel-media');
  if (c.photo) {
    const img = document.createElement('img');
    img.src = c.photo; img.alt = ''; img.loading = 'lazy';
    img.onerror = () => { media.textContent = emojiFor(c); };
    media.appendChild(img);
  } else {
    media.textContent = emojiFor(c);
  }
  const body = el('div', 'cel-body');
  if (c.tag) body.appendChild(el('p', 'cel-tag', c.tag));
  body.appendChild(el('h3', null, c.title || 'A moment to celebrate'));
  if (c.message) {
    const p = el('p', 'cel-msg', c.message);
    const more = el('button', 'read-more', 'Read more');
    more.type = 'button';
    more.hidden = true; // shown by markClamped() only when the note is actually cut off
    more.setAttribute('aria-expanded', 'false');
    more.addEventListener('click', () => {
      const open = p.classList.toggle('open');
      more.textContent = open ? 'Show less' : 'Read more';
      more.setAttribute('aria-expanded', String(open));
    });
    body.append(p, more);
  }
  const d = fmtDate(c.dateRaw);
  if (d) body.appendChild(el('p', 'cel-date', d));
  if (wishes && c.id) body.appendChild(wishesBlock(c, wishes.slice()));
  card.append(media, body);
  return card;
}
function showNote(msg) {
  const box = $('cels');
  box.textContent = '';
  box.appendChild(el('p', 'note', msg));
}

// Returns { celebrationId: [wish, wish, ...] } with the newest first.
async function loadWishes(ids) {
  const by = {};
  if (!ids.length) return by;
  const url = `${REST}/celebration_wishes?select=*&celebration_id=in.(${ids.join(',')})&limit=300`;
  const res = await fetch(url, { headers: AUTH });
  if (!res.ok) { console.error('Wishes request failed', res.status, await res.text()); throw new Error(String(res.status)); }
  (await res.json())
    .filter((w) => w.is_visible !== false && w.is_approved !== false && w.approved !== false &&
                   w.hidden !== true && w.is_hidden !== true)
    .sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0))
    .forEach((w) => {
      const k = String(w.celebration_id);
      if (!by[k]) by[k] = [];
      by[k].push(w);
    });
  return by;
}

async function loadCelebrations() {
  const base = `${REST}/${CONFIG.celebrationsTable}?select=*&limit=40`;
  try {
    // Newest first if the table has created_at; otherwise fall back to unordered.
    let res = await fetch(base + '&order=created_at.desc', { headers: AUTH });
    if (res.status === 400) res = await fetch(base, { headers: AUTH });
    if (!res.ok) {
      console.error('Celebrations request failed', res.status, await res.text());
      throw new Error(String(res.status));
    }
    const rows = await res.json();
    const items = rows.filter((r) => !isHidden(r)).map(normalize)
      .filter((c) => c.title || c.message)
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 7);
    if (!items.length) return showNote('Nothing to celebrate just yet. Check back soon.');

    // Wishes are optional: if that table isn't set up yet, the cards still show.
    let wishesBy = null;
    try { wishesBy = await loadWishes(items.map((c) => c.id).filter(Boolean)); }
    catch (e) { console.error('Wishes unavailable', e); }

    const box = $('cels');
    box.textContent = '';
    items.forEach((c, i) =>
      box.appendChild(celebrationCard(c, i === 0, wishesBy ? (wishesBy[c.id] || []) : null)));
    markClamped();
  } catch (e) {
    showNote('We couldn’t load the celebrations right now. Please refresh in a moment.');
  }
}
loadCelebrations();

// ----- Ministers (read live from Supabase, shown as sliders) -----
const MIN_GROUPS = [
  { key: 'guest', title: 'Special Guests', fallbackTag: 'Special Guest' },
  { key: 'home',  title: 'Home Ministers and Hosts', fallbackTag: 'Home Minister' },
];
const TITLE_WORDS = /^(pastor|apostle|apst\.?|chap\.?|dcn\.?|deacon|mrs\.?|mr\.?|dr\.?|rev\.?|prof\.?|elder|evang\.?|bishop|prophet|prophetess|and|&)$/i;
function initialsOf(name) {
  const words = name.split(/\s+/).filter((w) => w && !TITLE_WORDS.test(w));
  return (words.length ? words : name.split(/\s+/)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

function ministerCard(m, fallbackTag) {
  const card = el('article', 'min-card');
  const photo = el('div', 'min-photo');
  const badge = () => { photo.textContent = ''; photo.appendChild(el('span', 'min-badge', initialsOf(m.full_name))); };
  if (isUrl(m.photo_url)) {
    const img = document.createElement('img');
    img.src = m.photo_url; img.alt = m.full_name; img.loading = 'lazy';
    img.onerror = badge;
    photo.appendChild(img);
  } else { badge(); }
  const body = el('div', 'min-body');
  body.appendChild(el('p', 'min-tag', m.role_label || fallbackTag));
  body.appendChild(el('h4', null, m.full_name));
  if (m.ministry) body.appendChild(el('p', 'min-sub', m.ministry));
  if (m.city) body.appendChild(el('p', 'min-sub', m.city));
  if (m.topic) {
    const t = el('p', 'min-topic', m.topic);
    if (m.bible_reference) t.appendChild(el('span', null, m.bible_reference));
    body.appendChild(t);
  }
  card.append(photo, body);
  return card;
}

function ministerSlider(group, items) {
  const wrap = el('div', 'min-group');
  const head = el('div', 'min-head');
  head.appendChild(el('h3', null, group.title));
  const nav = el('div', 'min-nav');
  const prev = el('button', null, '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous');
  const next = el('button', null, '›'); next.type = 'button'; next.setAttribute('aria-label', 'Next');
  nav.append(prev, next);
  head.appendChild(nav);

  const track = el('div', 'min-track');
  track.tabIndex = 0;
  track.setAttribute('role', 'region');
  track.setAttribute('aria-label', group.title);
  items.forEach((m) => track.appendChild(ministerCard(m, group.fallbackTag)));
  wrap.append(head, track);

  const step = () => (track.firstElementChild ? track.firstElementChild.offsetWidth + 16 : 280);
  const atEnd = () => track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  const move = (dir) => {
    if (dir > 0 && atEnd()) track.scrollTo({ left: 0, behavior: 'smooth' });
    else track.scrollBy({ left: dir * step(), behavior: 'smooth' });
  };
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));

  // Arrows only when there is more than one screen of cards.
  const fit = () => { nav.hidden = track.scrollWidth <= track.clientWidth + 4; };
  window.addEventListener('resize', fit);
  setTimeout(fit, 0);

  // Gentle auto-slide; stops when someone touches, hovers or focuses it, or prefers reduced motion.
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let paused = false;
    ['pointerenter', 'focusin', 'touchstart'].forEach((ev) => wrap.addEventListener(ev, () => (paused = true), { passive: true }));
    ['pointerleave', 'focusout'].forEach((ev) => wrap.addEventListener(ev, () => (paused = false)));
    setInterval(() => { if (!paused && !document.hidden && !nav.hidden) move(1); }, 4500);
  }
  return wrap;
}

async function loadMinisters() {
  try {
    const res = await fetch(`${REST}/ministers?select=*&is_published=eq.true&order=sort_order.asc,created_at.asc`, { headers: AUTH });
    if (!res.ok) throw new Error(String(res.status));
    const rows = (await res.json()).filter((m) => m.full_name);
    const box = $('minGroups');
    MIN_GROUPS.forEach((g) => {
      const items = rows.filter((m) => m.group_type === g.key);
      if (items.length) box.appendChild(ministerSlider(g, items));
    });
    if (box.children.length) $('ministers').hidden = false;   // no ministers yet: the section stays hidden
  } catch (e) { console.error('Ministers unavailable', e); }
}
loadMinisters();

// Phone menu: close it after a link is tapped.
document.querySelectorAll('#jump a').forEach((a) => a.addEventListener('click', () => { $('jump').open = false; }));

// Show "Read more" only on notes that are really cut off at 5 lines.
function markClamped() {
  document.querySelectorAll('.cel-msg').forEach((p) => {
    const btn = p.nextElementSibling;
    if (!btn || !btn.classList.contains('read-more')) return;
    if (p.classList.contains('open')) { btn.hidden = false; return; }
    btn.hidden = !(p.scrollHeight > p.clientHeight + 1);
  });
}
let clampTimer;
window.addEventListener('resize', () => { clearTimeout(clampTimer); clampTimer = setTimeout(markClamped, 150); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(markClamped);

// ----- How many have registered -----
// Counts everyone who used the registration form (members and guests alike) for Operation PUSH.
// With countMembers: true it also adds app members, using a small public_member_count() function.
async function loadRegisteredCount() {
  try {
    const res = await fetch(`${REST}/event_headcounts?select=registered&slug=eq.convention`, { headers: AUTH });
    if (!res.ok) throw new Error(String(res.status));
    const rows = await res.json();
    let n = rows.length ? Number(rows[0].registered) || 0 : 0;
    if (CONFIG.countMembers) {
      const r2 = await fetch(`${REST}/rpc/public_member_count`, {
        method: 'POST', headers: { ...AUTH, 'Content-Type': 'application/json' }, body: '{}',
      });
      if (r2.ok) n += Number(await r2.json()) || 0;
      else console.error('Member count failed', r2.status, await r2.text());
    }
    const box = $('regCount');
    box.textContent = '';
    if (n > 0) {
      box.appendChild(el('b', null, String(n)));
      box.appendChild(document.createTextNode(n === 1 ? ' person has registered so far.' : ' people have registered so far.'));
    } else {
      box.textContent = 'Be among the first to register.';
    }
    box.hidden = false;
  } catch (e) {
    console.error('Registered count unavailable', e); // the page works fine without it
  }
}
loadRegisteredCount();

// =====================================================================
// CHURCH HOME: find your place, this week, last meeting, coming up
// =====================================================================
const CHURCH = {
  // Branches are recognised by these words in the services table, so
  // "Headquarter" and "Headquartes" both count as Headquarters. A service
  // with no branch, or naming several, is shown to everyone.
  branches: [
    { key: 'headquarters', label: 'Headquarters', match: /head\s*qu/i },
    { key: 'alagbede', label: 'Alagbede', match: /alag/i },
    { key: 'ori-oke-aanu', label: 'Ori Oke Aanu', match: /ori\s*oke/i },
    { key: 'online', label: 'Online', match: /online/i },
  ],
  audiences: [
    { key: 'visitor', label: 'Visitor', arm: null, title: 'You are welcome here',
      text: 'Come as you are. Choose your branch to see where and when we meet this week, or register for New Wine.',
      links: [['Register for New Wine', 'register'], ['See this week', 'week']] },
    { key: 'parent', label: 'Parent', arm: 'children', title: 'For parents',
      text: 'The children’s programmes for your branch are marked on the schedule below. For anything about your child, call any of the numbers under Contact.',
      links: [['See this week', 'week'], ['Contact us', 'contact']] },
    { key: 'teen', label: 'Teen', arm: 'teens', title: 'For teens',
      text: 'Programmes for teens are marked on the schedule below. Join the community on WhatsApp and get the app to follow your own attendance.',
      links: [['Join on WhatsApp', 'whatsapp'], ['Get the app', 'app']] },
    { key: 'youth', label: 'Youth', arm: 'youths', title: 'For youths',
      text: 'New Wine is our big moment this year. Register, then keep your consistency going all through the month with the app.',
      links: [['Register for New Wine', 'register'], ['Get the app', 'app']] },
    { key: 'member', label: 'Member', arm: 'members', title: 'For members',
      text: 'Catch up on what was shared at the last meeting, see this week’s programmes and plan ahead for what is coming up.',
      links: [['Last meeting', 'notes'], ['Coming up', 'upcoming']] },
  ],
  // Shown under "Our weekly rhythm". Edit freely; add time: '5:00 PM' to show one.
  rhythm: [
    { day: 'Sunday', name: 'Sunday service', where: 'every branch', branch: null },
    { day: 'Tuesday', name: 'Mountain Program', where: '', branch: null },
    { day: 'Wednesday', name: 'Revival Hour', where: 'Alagbede branch', branch: 'alagbede' },
    { day: 'Thursday', name: 'Bible study', where: 'Headquarters', branch: 'headquarters' },
    { day: 'Friday', name: 'Vigils', where: 'different groups and branches', branch: null },
  ],
};
const BR = CHURCH.branches;
const LINKS = { register: CONFIG.registerUrl, whatsapp: CONFIG.whatsappGroup, week: '#week', notes: '#notes',
                upcoming: '#upcoming', app: '#app', contact: '#contact' };
const ARM_LABEL = { children: 'Children', teens: 'Teens', youths: 'Youths', members: 'Members' };
const DAY = 86400e3;

const lagos = (ms, o) => new Date(ms).toLocaleDateString('en-GB', Object.assign({ timeZone: 'Africa/Lagos' }, o));
const t12 = (hm) => {
  const [h, m] = hm.split(':').map(Number);
  return ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
};
const branchOf = (txt) => {
  if (!txt) return null;
  const m = BR.filter((b) => b.match.test(txt));
  return m.length === 1 ? m[0].key : null;
};
function linkBtn(label, href, cls) {
  const a = el('a', 'btn small' + (cls ? ' ' + cls : ''), label);
  a.href = href;
  if (isUrl(href)) { a.target = '_blank'; a.rel = 'noopener'; }
  return a;
}
const add = (box, label, href, cls) => { if (isUrl(href)) box.appendChild(linkBtn(label, href, cls)); };

// ----- What the visitor chose (remembered on this device) -----
const sel = { aud: store(() => localStorage.getItem('aud')), branch: store(() => localStorage.getItem('branch')) };
if (!CHURCH.audiences.some((a) => a.key === sel.aud)) sel.aud = 'visitor';
if (sel.branch !== 'all' && !BR.some((b) => b.key === sel.branch)) sel.branch = 'all';
const save = () => store(() => { localStorage.setItem('aud', sel.aud); localStorage.setItem('branch', sel.branch); });
const armOf = () => CHURCH.audiences.find((a) => a.key === sel.aud).arm;

// Children's programmes only show for parents; other arms see their own plus anything for everyone.
function visible(it) {
  if (sel.branch !== 'all' && it.branch && it.branch !== sel.branch) return false;
  const a = armOf();
  if (it.arm === 'children' && a !== 'children') return false;
  if (it.arm && a && it.arm !== a) return false;
  return true;
}

let SVC = null;   // null = loading, 'error' = failed, otherwise an array
let NOTES = null;

function svcOf(r) {
  const hm = String(r.start_time || '09:00').slice(0, 5);
  return {
    name: r.name || 'Programme', hm, ts: Date.parse(r.service_date + 'T' + hm + ':00+01:00') || 0,
    branchText: r.branch || '', branch: branchOf(r.branch), arm: r.arm || null, kind: r.kind || '',
    convention: !!r.is_convention, place: r.location_address || '', map: r.map_url || '',
    stream: r.stream_url || '', flier: r.flier_url || '',
  };
}
function noteOf(r) {
  const tk = r.takeaways;
  const list = (Array.isArray(tk) ? tk : String(tk || '').split('\n')).map((t) => String(t).trim()).filter(Boolean);
  return {
    date: pick(r, ['session_date', 'date', 'created_at']), title: String(pick(r, ['title', 'topic'])),
    programme: String(pick(r, ['programme', 'service_name'])), preacher: String(pick(r, ['preacher', 'speaker'])),
    scripture: String(pick(r, ['scripture', 'scripture_ref'])), summary: String(pick(r, ['summary', 'excerpt'])),
    takeaways: list, media: String(pick(r, ['media_url', 'stream_url'])), notesUrl: String(pick(r, ['notes_url'])),
    branchText: String(r.branch || ''), branch: branchOf(r.branch), arm: r.arm || null,
  };
}

// ----- Pieces -----
function progRow(s) {
  const li = el('li', 'prog');
  const d = el('div', 'prog-day');
  d.append(el('b', null, lagos(s.ts, { day: 'numeric' })), el('span', null, lagos(s.ts, { weekday: 'short' })));
  const body = el('div');
  const h = el('h3', null, s.name);
  if (s.arm) h.appendChild(el('span', 'tag', ARM_LABEL[s.arm] || s.arm));
  body.append(h, el('p', 'meta', t12(s.hm) + ' · ' + (s.branchText || 'All branches') + (s.place ? ' · ' + s.place : '')));
  const a = el('div', 'acts');
  if (s.convention) add(a, 'Register', CONFIG.registerUrl, 'primary');
  add(a, 'Watch live', s.stream);
  add(a, 'Map', s.map);
  if (a.children.length) body.appendChild(a);
  li.append(d, body);
  return li;
}
function upCard(s) {
  const card = el('article', 'cel up');
  const media = el('div', 'cel-media');
  if (isUrl(s.flier)) {
    const img = document.createElement('img');
    img.src = s.flier; img.alt = s.name + ' flier'; img.loading = 'lazy';
    img.onerror = () => { img.remove(); media.textContent = '📅'; };
    media.appendChild(img);
  } else { media.textContent = '📅'; }
  const body = el('div', 'cel-body');
  body.append(
    el('p', 'cel-tag', s.convention ? 'Convention' : 'Special programme'),
    el('h3', null, s.name),
    el('p', 'cel-date', lagos(s.ts, { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + t12(s.hm)),
    el('p', 'meta', (s.branchText || 'All branches') + (s.place ? ' · ' + s.place : '')));
  const a = el('div', 'acts');
  if (s.convention) add(a, 'Register', CONFIG.registerUrl, 'primary');
  add(a, 'Watch live', s.stream);
  add(a, 'Map', s.map);
  if (a.children.length) body.appendChild(a);
  card.append(media, body);
  return card;
}
function noteCard(n) {
  const c = el('article', 'nt');
  c.appendChild(el('p', 'when', [fmtDate(n.date), n.programme, n.branchText].filter(Boolean).join(' · ')));
  c.appendChild(el('h3', null, n.title || n.programme || 'Message'));
  if (n.preacher) c.appendChild(el('p', 'by', 'Shared by ' + n.preacher));
  if (n.scripture) c.appendChild(el('p', 'ref', n.scripture));
  if (n.summary) c.appendChild(el('p', 'sum', n.summary));
  if (n.takeaways.length) {
    const d = el('details');
    const ul = el('ul');
    n.takeaways.forEach((t) => ul.appendChild(el('li', null, t)));
    d.append(el('summary', null, 'Key takeaways'), ul);
    c.appendChild(d);
  }
  const a = el('div', 'acts');
  add(a, 'Watch or listen', n.media, 'primary');
  add(a, 'Notes', n.notesUrl);
  if (a.children.length) c.appendChild(a);
  return c;
}
function say(box, text) { box.textContent = ''; box.appendChild(el('p', 'note', text)); }

// ----- Sections -----
function renderPanel() {
  $('audChips').querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === sel.aud)));
  const a = CHURCH.audiences.find((x) => x.key === sel.aud);
  const box = $('forYou');
  box.textContent = '';
  const cta = el('div', 'cta');
  a.links.forEach(([label, key], i) => cta.appendChild(linkBtn(label, LINKS[key], i === 0 ? 'primary' : '')));
  box.append(el('h3', null, a.title), el('p', null, a.text), cta);
}
function renderWeek() {
  const box = $('weekList');
  const br = BR.find((b) => b.key === sel.branch);
  $('weekIntro').textContent = 'What is on in the next seven days' + (br ? ' at ' + br.label : '') + '.';
  if (SVC === null) return say(box, 'Loading this week’s programmes...');
  if (SVC === 'error') return say(box, 'We couldn’t load this week’s programmes right now. Our weekly rhythm is below.');
  const now = Date.now();
  const rows = SVC.filter((s) => visible(s) && s.ts + 3 * 3600e3 >= now && s.ts < now + 7 * DAY);
  if (!rows.length) return say(box, 'Nothing is listed for the next seven days for your choice yet. See our weekly rhythm below.');
  const ul = el('ul', 'week');
  rows.forEach((s) => ul.appendChild(progRow(s)));
  box.textContent = '';
  box.appendChild(ul);
}
function renderNext() {
  const box = $('nextUp');
  const now = Date.now();
  const s = Array.isArray(SVC) ? SVC.find((x) => visible(x) && x.ts > now) : null;
  if (!s) { box.hidden = true; return; }
  const m = Math.max(1, Math.round((s.ts - now) / 60000));
  const when = m >= 2880 ? Math.floor(m / 1440) + ' days' : m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min';
  box.textContent = '';
  box.append('Next: ', el('b', null, s.name), ' in ', el('b', null, when));
  box.hidden = false;
}
function renderRhythm() {
  const ul = $('rhythm');
  ul.textContent = '';
  CHURCH.rhythm.filter((r) => sel.branch === 'all' || !r.branch || r.branch === sel.branch).forEach((r) => {
    const li = el('li');
    li.append(el('b', null, r.day), el('span', null, [r.name, r.where, r.time].filter(Boolean).join(' · ')));
    ul.appendChild(li);
  });
}
function renderNotes() {
  const box = $('notesList');
  if (NOTES === null) return say(box, 'Loading...');
  if (NOTES === 'error') return say(box, 'Notes from our meetings will be posted here soon.');
  const rows = NOTES.filter(visible).slice(0, 3);
  if (!rows.length) return say(box, 'No notes for your choice yet. Check back after the next meeting.');
  box.textContent = '';
  rows.forEach((n) => box.appendChild(noteCard(n)));
}
function renderUp() {
  const box = $('upList');
  if (SVC === null) return say(box, 'Loading...');
  if (SVC === 'error') return say(box, 'We couldn’t load upcoming programmes right now.');
  const t = Date.now() + 7 * DAY;
  const rows = SVC.filter((s) => visible(s) && s.ts >= t && (s.convention || s.kind === 'special' || s.flier)).slice(0, 6);
  if (!rows.length) return say(box, 'No special programmes are listed yet. Check back soon.');
  box.textContent = '';
  rows.forEach((s) => box.appendChild(upCard(s)));
}
function renderAll() { renderPanel(); renderWeek(); renderNext(); renderRhythm(); renderNotes(); renderGallery(); renderUp(); renderDday(); }

// ----- Load -----
async function loadServices() {
  const from = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
  const to = new Date(Date.now() + 3600e3 + 90 * DAY).toISOString().slice(0, 10);
  try {
    const res = await fetch(`${REST}/services?select=*&service_date=gte.${from}&service_date=lte.${to}&order=service_date.asc,start_time.asc&limit=120`, { headers: AUTH });
    if (!res.ok) throw new Error(String(res.status));
    SVC = (await res.json()).map(svcOf).filter((s) => s.ts).sort((a, b) => a.ts - b.ts);
  } catch (e) { console.error('Programmes unavailable', e); SVC = 'error'; }
  renderWeek(); renderNext(); renderUp(); renderDday();
}
async function loadNotes() {
  try {
    const res = await fetch(`${REST}/session_notes?select=*&is_published=eq.true&order=session_date.desc&limit=12`, { headers: AUTH });
    if (!res.ok) throw new Error(String(res.status));
    NOTES = (await res.json()).map(noteOf);
  } catch (e) { console.error('Meeting notes unavailable', e); NOTES = 'error'; }
  renderNotes();
}

// ----- Gallery (approved photos from services, newest first, grouped by month) -----
let PHOTOS = null;   // null = loading, 'error' = failed, otherwise an array
let galleryShown = 12;
let lbList = [];
let lbIndex = 0;
const lb = $('lightbox');
const closeLb = () => (typeof lb.close === 'function' ? lb.close() : lb.removeAttribute('open'));

const fmtL = (raw, o) => {
  const t = Date.parse(raw);
  return t ? new Date(t).toLocaleDateString('en-GB', Object.assign({ timeZone: 'Africa/Lagos' }, o)) : '';
};
const shortDate = (raw) => fmtL(raw, { day: 'numeric', month: 'short', year: 'numeric' });
const longDate = (raw) => fmtL(raw, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const monthLabel = (raw) => fmtL(raw, { month: 'long', year: 'numeric' });

// ----- Reactions (need photo_reactions.sql; hidden until it is installed) -----
const REACTIONS = [['love', '❤️', 'Love'], ['pray', '🙏', 'Praying'], ['praise', '🙌', 'Praise God'], ['fire', '🔥', 'On fire'], ['smile', '😊', 'Joy']];
const REACT = new Map();   // photo key -> { counts, mine }
let REACT_OK = false;
let VOTER = null;
const jsonHeaders = () => Object.assign({ 'Content-Type': 'application/json' }, AUTH);
const reactOf = (k) => REACT.get(k) || { counts: {}, mine: null };
const reactTotal = (k) => Object.values(reactOf(k).counts).reduce((a, b) => a + b, 0);
function topEmoji(k) {
  const c = reactOf(k).counts;
  return REACTIONS.slice().sort((a, b) => (c[b[0]] || 0) - (c[a[0]] || 0))[0][1];
}
function voterId() {
  if (VOTER) return VOTER;
  let v = store(() => localStorage.getItem('voter'));
  if (!v || !/^[a-f0-9]{16,64}$/.test(v)) {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    v = Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
    store(() => localStorage.setItem('voter', v));
  }
  VOTER = v;
  return v;
}
async function loadReactions() {
  const keys = (Array.isArray(PHOTOS) ? PHOTOS : []).map((p) => p.key).filter(Boolean).slice(0, 100);
  if (!keys.length) return;
  try {
    const res = await fetch(`${REST}/rpc/photo_reactions`, {
      method: 'POST', headers: jsonHeaders(), body: JSON.stringify({ p_keys: keys, p_voter: voterId() }),
    });
    if (!res.ok) throw new Error(String(res.status));
    REACT_OK = true;
    (await res.json()).forEach((r) => {
      const o = REACT.get(r.photo_key) || { counts: {}, mine: null };
      o.counts[r.emoji] = Number(r.n);
      if (r.mine) o.mine = r.emoji;
      REACT.set(r.photo_key, o);
    });
  } catch (e) { console.error('Reactions unavailable', e); }
  renderGallery();
}
async function react(p, k) {
  const cur = reactOf(p.key);
  const next = cur.mine === k ? '' : k;
  const counts = Object.assign({}, cur.counts);   // show the change straight away
  if (cur.mine) counts[cur.mine] = Math.max(0, (counts[cur.mine] || 0) - 1);
  if (next) counts[next] = (counts[next] || 0) + 1;
  REACT.set(p.key, { counts, mine: next || null });
  renderReactBar(); renderGallery();
  try {
    const res = await fetch(`${REST}/rpc/react_to_photo`, {
      method: 'POST', headers: jsonHeaders(), body: JSON.stringify({ p_key: p.key, p_voter: voterId(), p_emoji: next }),
    });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    REACT.set(p.key, { counts: d.counts || {}, mine: d.mine || null });
  } catch (e) { console.error('Reaction not saved', e); REACT.set(p.key, cur); }
  renderReactBar(); renderGallery();
}
function renderReactBar() {
  const bar = $('lbReact');
  const p = lbList[lbIndex];
  bar.textContent = '';
  if (!REACT_OK || !p || !p.key) return;
  const r = reactOf(p.key);
  REACTIONS.forEach(([k, emoji, label], i) => {
    const n = r.counts[k] || 0;
    const b = el('button', 'lb-r', emoji + (n ? ' ' + n : ''));
    b.type = 'button';
    b.setAttribute('aria-pressed', String(r.mine === k));
    b.setAttribute('aria-label', label + (n ? ', ' + n : ''));
    b.addEventListener('click', () => react(p, k).then(() => { const x = bar.children[i]; if (x) x.focus(); }));
    bar.appendChild(b);
  });
}

function photoOf(r, past) {
  const sv = past.get(String(r.service_id || ''));
  const bt = sv ? sv.branch : r.branch;
  const url = String(pick(r, ['photo_url', 'url', 'image_url']));
  const kp = url.split('/object/public/');
  const when = sv ? sv.service_date : pick(r, ['service_date', 'created_at']);
  return {
    url, key: kp.length === 2 && kp[1].length <= 300 ? kp[1] : '',
    caption: String(pick(r, ['caption'])),
    when, ts: Date.parse(when) || 0,
    program: sv ? String(sv.name || '') : String(pick(r, ['service_name', 'programme'])),
    branchText: String(bt || ''), branch: branchOf(bt),
    arm: sv ? (sv.arm || null) : (r.arm || null),
  };
}
function openPhoto(i) {
  lbIndex = (i + lbList.length) % lbList.length;
  const p = lbList[lbIndex];
  const img = $('lbImg');
  img.src = p.url;
  img.alt = p.caption || p.program || 'Photo from a service';
  const line = [p.program, p.branchText, p.when ? longDate(p.when) : ''].filter(Boolean).join(' · ');
  $('lbCap').textContent = [p.caption, line].filter(Boolean).join(' — ');
  renderReactBar();
  if (!lb.open) (typeof lb.showModal === 'function' ? lb.showModal() : lb.setAttribute('open', ''));
}
function renderGallery() {
  const grid = $('galleryGrid');
  const more = $('galleryMore');
  const br = BR.find((b) => b.key === sel.branch);
  $('galleryIntro').textContent = 'A look back at our services' + (br ? ' at ' + br.label : ' across the branches') + '.';
  more.hidden = true;
  if (PHOTOS === null) return say(grid, 'Loading photos...');
  // Photos from children's programmes are never shown on the public page.
  lbList = Array.isArray(PHOTOS)
    ? PHOTOS.filter((p) => p.arm !== 'children' && (sel.branch === 'all' || !p.branch || p.branch === sel.branch)).sort((a, b) => b.ts - a.ts)
    : [];
  if (!lbList.length) return say(grid, 'Photos from our services will appear here soon.');
  grid.textContent = '';
  let month = null;
  lbList.slice(0, galleryShown).forEach((p, i) => {
    const m = p.ts ? monthLabel(p.when) : 'More photos';
    if (m !== month) { month = m; grid.appendChild(el('h3', 'g-month', m)); }
    const b = el('button', 'g-item');
    b.type = 'button';
    const img = document.createElement('img');
    img.src = p.url; img.loading = 'lazy'; img.alt = p.caption || p.program || 'Photo from a service';
    img.onerror = () => b.remove();
    b.appendChild(img);
    const cap = [shortDate(p.when), p.branchText].filter(Boolean).join(' · ');
    if (cap) b.appendChild(el('span', 'g-cap', cap));
    if (REACT_OK && p.key && reactTotal(p.key)) b.appendChild(el('span', 'g-react', topEmoji(p.key) + ' ' + reactTotal(p.key)));
    b.addEventListener('click', () => openPhoto(i));
    grid.appendChild(b);
  });
  more.hidden = lbList.length <= galleryShown;
}
async function loadGallery() {
  const today = new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
  const past = new Map();
  try {
    const r = await fetch(`${REST}/services?select=*&service_date=lte.${today}&order=service_date.desc&limit=300`, { headers: AUTH });
    if (r.ok) (await r.json()).forEach((s) => past.set(String(s.id), s));
  } catch (e) { console.error('Past programmes unavailable', e); }
  try {
    const res = await fetch(`${REST}/rpc/get_approved_media`, {
      method: 'POST', headers: jsonHeaders(), body: JSON.stringify({ p_limit: 60 }),
    });
    if (!res.ok) throw new Error(String(res.status));
    PHOTOS = (await res.json()).map((r) => photoOf(r, past)).filter((p) => isUrl(p.url));
  } catch (e) { console.error('Gallery unavailable', e); PHOTOS = 'error'; }
  renderGallery();
  loadReactions();
}
$('galleryMore').addEventListener('click', () => { galleryShown += 12; renderGallery(); });
lb.querySelector('.lb-x').addEventListener('click', closeLb);
lb.querySelector('.lb-prev').addEventListener('click', () => openPhoto(lbIndex - 1));
lb.querySelector('.lb-next').addEventListener('click', () => openPhoto(lbIndex + 1));
lb.addEventListener('click', (e) => { if (e.target === lb) closeLb(); });
lb.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') openPhoto(lbIndex - 1);
  if (e.key === 'ArrowRight') openPhoto(lbIndex + 1);
});

// ----- Make the journey: checklist and replies (replies need journey_replies.sql) -----
const PLAN = [
  ['plans', 'Make your plans', 'Clear your diary and let family, school or work know you will be away from 26 to 28 December.'],
  ['transport', 'Sort your transportation', 'Decide how you will get to the venue and who you will travel with.'],
  ['luggage', 'Prepare your luggage', 'Pack for 72 hours. Bring your Bible and a notebook.'],
  ['cost', 'Count the cost', 'Add up transport, feeding and anything else you will need, and set it aside now. (Luke 14:28)'],
];
let planDone = store(() => JSON.parse(localStorage.getItem('plan') || '[]'));
if (!Array.isArray(planDone)) planDone = [];
function planProgress() {
  const n = PLAN.filter(([k]) => planDone.includes(k)).length;
  $('planProg').textContent = n + ' of ' + PLAN.length + ' ready';
  $('planBar').style.width = (n / PLAN.length * 100) + '%';
  $('planDone').hidden = n < PLAN.length;
}
PLAN.forEach(([key, title, hint]) => {
  const li = el('li');
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = planDone.includes(key);
  box.addEventListener('change', () => {
    planDone = box.checked ? planDone.concat(key) : planDone.filter((k) => k !== key);
    store(() => localStorage.setItem('plan', JSON.stringify(planDone)));
    planProgress();
  });
  label.append(box, el('strong', null, title), el('span', null, hint));
  li.appendChild(label);
  $('planList').appendChild(li);
});
planProgress();

const MODE_TEXT = { bus: 'travelling by bus or bike', car: 'driving', lift: 'travelling with friends or family',
                    church: 'travelling with group transport', near: 'lives close by' };
function renderJourney(data) {
  const n = Number(data.replies) || 0;
  const p = Number(data.places) || 0;
  const st = $('jrStats');
  st.textContent = '';
  if (n) {
    const parts = [el('b', null, String(n)), n === 1 ? ' person has replied' : ' people have replied'];
    if (p > 1) parts.push(', from ', el('b', null, String(p)), ' places');
    parts.push('.');
    st.append(...parts);
  } else { st.textContent = 'Be the first to tell us how you are travelling.'; }
  const list = $('jrList');
  list.textContent = '';
  (data.items || []).forEach((r) => {
    const li = el('li', 'jr-item');
    const head = el('div');
    head.append(el('strong', null, String(r.name)), el('span', null, ' from ' + r.place + ' · ' + (MODE_TEXT[r.mode] || '')));
    li.appendChild(head);
    if (r.message) li.appendChild(el('p', null, '“' + r.message + '”'));
    list.appendChild(li);
  });
}
async function loadJourney() {
  try {
    const res = await fetch(`${REST}/rpc/journey_board`, { method: 'POST', headers: jsonHeaders(), body: JSON.stringify({ p_limit: 12 }) });
    if (!res.ok) throw new Error(String(res.status));
    renderJourney(await res.json());
  } catch (e) {
    console.error('Replies unavailable', e);
    $('jrGrid').hidden = true;
    $('jrSoon').hidden = false;
  }
}
const jrSay = (text, bad) => { $('jrNote').textContent = text; $('jrNote').classList.toggle('bad', !!bad); };
function notRegistered() {
  const n = $('jrNote');
  n.classList.add('bad');
  n.textContent = 'We could not find a registration with that phone number. ';
  const a = el('a', null, 'Register first');
  a.href = CONFIG.registerUrl;
  n.appendChild(a);
  n.append(' and then reply.');
}
$('jrForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  jrSay('');
  const f = e.target;
  if (f.website.value) return;   // bots fill the hidden field, people never see it
  const name = f.jname.value.trim();
  const place = f.jplace.value.trim();
  const mode = f.jmode.value;
  const msg = f.jmsg.value.trim();
  const phone = f.jphone.value.trim();
  if (!name) { jrSay('Please add your first name.', true); f.jname.focus(); return; }
  if (phone.replace(/\D/g, '').length < 7) { jrSay('Please enter the phone number you registered with.', true); f.jphone.focus(); return; }
  if (place.length < 2) { jrSay('Please tell us where you are coming from.', true); f.jplace.focus(); return; }
  if (!mode) { jrSay('Please choose how you will travel.', true); f.jmode.focus(); return; }
  if (NO_LINKS.test(name + ' ' + place + ' ' + msg) || /@|\d{7,}/.test(name + ' ' + place + ' ' + msg)) {
    jrSay('Please leave out links, @handles and phone numbers.', true); return;
  }
  const last = Number(store(() => localStorage.getItem('jrAt')) || 0);
  if (Date.now() - last < WISH_GAP_MS) { jrSay('Please wait a few seconds before sending another reply.', true); return; }
  const btn = $('jrBtn');
  btn.disabled = true;
  btn.textContent = 'Sending...';
  try {
    const res = await fetch(`${REST}/rpc/submit_journey_reply`, {
      method: 'POST', headers: jsonHeaders(),
      body: JSON.stringify({ p_name: name, p_place: place, p_mode: mode, p_message: msg, p_phone: phone, p_voter: voterId() }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (String(err.message || '').includes('not registered')) { notRegistered(); return; }
      throw new Error(String(res.status));
    }
    const outcome = await res.json();
    store(() => localStorage.setItem('jrAt', String(Date.now())));
    f.jmsg.value = '';
    jrSay(outcome === 'updated' ? 'Your reply has been updated. It will appear here after a quick check.' : 'Thank you! Your reply will appear here after a quick check.', false);
  } catch (err) {
    console.error('Reply failed', err);
    jrSay('We could not send your reply. Check your connection and try again.', true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Send my reply';
  }
});

// ----- D-day mode: 26 to 28 December 2026, Lagos time. Add ?preview=dday to the address to preview it. -----
const EV_START = Date.parse(CONFIG.eventStart);
const EV_END = Date.parse(CONFIG.eventEnd);
const PREVIEW = /[?&]preview=dday\b/.test(location.search);
const ddayOn = () => PREVIEW || (Date.now() >= EV_START && Date.now() < EV_END);
const ddayNo = () => (Date.now() < EV_START ? 1 : Math.min(3, Math.floor((Date.now() - EV_START) / DAY) + 1));
const lagosHM = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Lagos' });

function heroDday() {
  const cta = document.querySelector('.hero .cta');
  if (!cta || $('ddHero')) return;
  const reg = cta.querySelector('.js-register');
  if (isUrl(CONFIG.webAppUrl)) {
    const b = el('a', 'btn primary', 'Mark my attendance');
    b.id = 'ddHero'; b.href = CONFIG.webAppUrl; b.target = '_blank'; b.rel = 'noopener';
    cta.insertBefore(b, cta.firstChild);
    if (reg) reg.classList.remove('primary');
  }
  if (reg) reg.textContent = 'Not registered yet? Register now';
}

function renderDday() {
  const on = ddayOn();
  $('dday').hidden = !on;
  $('navDday').hidden = !on;
  $('navDday2').hidden = !on;
  $('journey').hidden = on;        // people are here now, so the "make the journey" pages step aside
  $('travelplan').hidden = on;
  if (!on) return;
  heroDday();
  if (isUrl(CONFIG.webAppUrl)) $('ddApp').href = CONFIG.webAppUrl; else $('ddApp').hidden = true;
  const n = ddayNo();
  const dayStart = EV_START + (n - 1) * DAY;
  $('ddTitle').textContent = 'Day ' + n + ' of 3';
  $('ddDate').textContent = lagos(dayStart + 12 * 3600e3, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  $('ddWatch').hidden = true;
  const box = $('ddList');
  if (SVC === null) return say(box, 'Loading today’s programme...');
  const rows = Array.isArray(SVC) ? SVC.filter((s) => s.ts >= dayStart && s.ts < dayStart + DAY && visible(s)) : [];
  if (!rows.length) return say(box, 'Today’s programme is not listed here yet. Please ask an usher, or check the notice board in the app.');
  const live = rows.find((s) => isUrl(s.stream));
  if (live) { $('ddWatch').href = live.stream; $('ddWatch').hidden = false; }
  const now = Date.now();
  const ul = el('ul', 'dd-prog');
  rows.forEach((s) => {
    const open = s.ts - 30 * 60e3;
    const close = s.ts + 3 * 3600e3;
    const isOpen = now >= open && now <= close;
    const li = el('li', 'dd-row');
    li.appendChild(el('div', 'dd-time', t12(s.hm)));
    const body = el('div');
    const h = el('h4', null, s.name);
    if (s.arm) h.appendChild(el('span', 'tag', ARM_LABEL[s.arm] || s.arm));
    body.appendChild(h);
    body.appendChild(el('span', 'dd-state' + (isOpen ? ' open' : ''),
      now < open ? 'Check-in opens at ' + t12(lagosHM(open)) : isOpen ? 'Check-in is open now' : 'Check-in closed'));
    const acts = el('div', 'acts');
    if (isOpen && isUrl(CONFIG.webAppUrl)) acts.appendChild(linkBtn('Check in', CONFIG.webAppUrl, 'primary'));
    add(acts, 'Watch live', s.stream);
    if (acts.children.length) body.appendChild(acts);
    li.appendChild(body);
    ul.appendChild(li);
  });
  box.textContent = '';
  box.appendChild(ul);
}

// Live count from the same public headcount view the page already uses.
async function loadHeadcount() {
  if (!ddayOn()) return;
  try {
    const res = await fetch(`${REST}/event_headcounts?select=registered,checked_in&slug=eq.convention`, { headers: AUTH });
    if (!res.ok) throw new Error(String(res.status));
    const r = (await res.json())[0];
    const box = $('ddCount');
    if (!r) { box.hidden = true; return; }
    box.textContent = '';
    box.append(el('b', null, String(Number(r.checked_in) || 0)), ' checked in at the desk so far  ·  ',
               el('b', null, String(Number(r.registered) || 0)), ' registered');
    box.hidden = false;
  } catch (e) { console.error('Headcount unavailable', e); }
}

// ----- Start -----
CHURCH.audiences.forEach((a) => {
  const b = el('button', 'chip', a.label);
  b.type = 'button'; b.dataset.key = a.key;
  b.addEventListener('click', () => { sel.aud = a.key; save(); renderAll(); });
  $('audChips').appendChild(b);
});
const bsel = $('branchSel');
[['all', 'All branches']].concat(BR.map((b) => [b.key, b.label])).forEach(([v, t]) => {
  const o = el('option', null, t); o.value = v; bsel.appendChild(o);
});
bsel.value = sel.branch;
bsel.addEventListener('change', () => { sel.branch = bsel.value; save(); renderAll(); });
renderAll();
loadServices();
loadNotes();
loadGallery();
loadJourney();
loadHeadcount();
setInterval(renderNext, 30000);
setInterval(renderDday, 30000);
setInterval(loadHeadcount, 60000);