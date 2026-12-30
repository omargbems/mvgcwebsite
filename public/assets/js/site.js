const byId = (id) => document.getElementById(id);
const make = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());

let featured = false;
for (const e of EVENTS) {
  const over = e.end && e.end < today;
  const li = make('li', '', over ? 'over' : '');
  li.append(make('h3', e.name), make('p', [e.when, e.note, over ? 'ended' : ''].filter(Boolean).join(', ')));
  byId('eventList').append(li);
  if (!over && !featured) {
    featured = true;
    byId('next').textContent = `${e.start && e.start <= today ? 'Happening now' : 'Coming next'}: ${e.name}, ${e.when}.`;
  }
}

const headers = { apikey: CONFIG.supabaseKey, 'content-type': 'application/json' };
async function get(path, options) {
  const res = await fetch(`${CONFIG.supabaseUrl}/rest/v1/${path}`, { headers, ...options });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

get('ministers?select=*&is_published=eq.true&order=sort_order.asc,created_at.asc').then((rows) => {
  const items = rows.filter((m) => m.full_name).map((m) => {
    const li = make('li');
    if (String(m.photo_url).startsWith('https://')) {
      const img = make('img');
      img.src = m.photo_url; img.alt = ''; img.loading = 'lazy';
      li.append(img);
    }
    li.append(make('h3', m.full_name), make('p', [m.role_label, m.ministry, m.city].filter(Boolean).join(', ')));
    return li;
  });
  byId('ministerList').replaceChildren(...(items.length ? items : [make('li', 'Ministers will be listed here soon.')]));
}).catch(() => byId('ministerList').replaceChildren(make('li', 'Could not load ministers. Reload to try again.')));

get('rpc/get_active_notices', { method: 'POST', body: '{}' }).then((rows) => {
  if (!rows.length) return;
  byId('notices').hidden = false;
  for (const n of rows.slice(0, 3)) byId('notices').lastElementChild.append(make('h3', n.title), make('p', n.body));
}).catch(() => {});

// The database only returns the theme after its reveal time, so it cannot leak early.
const quote = (box, text, ref) => { box.replaceChildren(make('p', text), make('cite', `${ref} (KJV)`)); };

get('year_themes?select=*&year=eq.2027').then(([t]) => {
  if (!t) return;
  byId('themeText').textContent = [t.theme, t.watchword].filter(Boolean).join(': ');
  byId('themeText').className = 'next';
  if (t.anchor_text) { byId('anchor').hidden = false; quote(byId('anchor'), t.anchor_text, t.anchor_ref); }
}).catch(() => {});

get(`daily_verses?select=*&verse_date=eq.${today}`).then(([v]) => {
  if (!v) return;
  byId('verse').hidden = false;
  quote(byId('verse').lastElementChild, v.verse_text, v.reference);
}).catch(() => {});
