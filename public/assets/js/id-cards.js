const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SAMPLE = [
  { no: 'NW26-0001', name: 'Sample Guest Name', depts: [], days: [26, 27, 28] },
  { no: 'NW26-0002', name: 'A Much Longer Sample Name To Test Fitting', depts: ['kitchen'], days: [26, 28] },
  { no: 'NW26-0003', name: 'Volunteer Example', depts: ['ushering', 'other'], days: [] },
  { no: 'NW26-0004', name: 'Participant Example', depts: [], days: [27] },
];

function qrSvg(text) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}
const prettyDept = (d) => (d === 'other' ? 'Any team' : d.charAt(0).toUpperCase() + d.slice(1));

function cardHtml(g) {
  const vol = g.depts.length > 0;
  const role = vol ? 'Volunteer · ' + g.depts.map(prettyDept).join(', ') : 'Participant';
  const days = g.days.length
    ? '<div class="days"><b>Days</b>' + [26, 27, 28].map((d) => '<i class="' + (g.days.includes(d) ? 'on' : '') + '">' + d + '</i>').join('') + '</div>'
    : '';
  return '<div class="card">' +
    '<div class="top"><div class="slot"></div><div class="church">Mountain of Victory Gospel Church</div><div class="event">New Wine</div><div class="sub">Youth Congress 2026</div></div>' +
    '<div class="dates">26 – 28 December 2026 · Church Auditorium</div>' +
    '<div class="role' + (vol ? ' vol' : '') + '">' + esc(role) + '</div>' +
    '<div class="name"><span>' + esc(g.name) + '</span></div>' + days +
    '<div class="qr">' + qrSvg(g.no) + '</div>' +
    '<div class="no">' + esc(g.no) + '</div>' +
    '<div class="foot">Wear this badge at all times.<br>Lost your badge? Please visit the registration desk.</div>' +
    '</div>';
}

// Shrink long names until they fit in two lines.
function fitNames() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;height:20mm;width:1px';
  document.body.appendChild(probe);
  const limit = probe.offsetHeight;
  probe.remove();
  document.querySelectorAll('.card .name').forEach((box) => {
    const s = box.firstElementChild;
    let size = 22;
    s.style.fontSize = size + 'pt';
    while (box.offsetHeight > limit + 1 && size > 10) { size -= 0.5; s.style.fontSize = size + 'pt'; }
  });
}

function render(list) {
  const root = $('pages');
  root.textContent = '';
  for (let i = 0; i < list.length; i += 4) {
    const page = document.createElement('section');
    page.className = 'page';
    page.innerHTML = list.slice(i, i + 4).map(cardHtml).join('');
    root.appendChild(page);
  }
  fitNames();
}

// ----- CSV reading (handles quotes and commas inside quotes) -----
function parseCsv(text) {
  const rows = [];
  let row = [], cur = '', q = false;
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

function guestsFromCsv(text) {
  const rows = parseCsv(text);
  if (!rows.length) throw new Error('The file is empty.');
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (names) => head.findIndex((h) => names.includes(h));
  const iNo = col(['reg_no', 'regno', 'registration_number', 'number']);
  const iName = col(['full_name', 'name']);
  const iDep = col(['departments', 'department']);
  const iDays = col(['convention_days', 'days']);
  if (iNo < 0 || iName < 0) throw new Error('The file needs reg_no and full_name columns.');
  const out = [];
  let skipped = 0;
  rows.slice(1).forEach((r) => {
    const no = (r[iNo] || '').trim();
    const name = (r[iName] || '').trim();
    if (!no || !name) { skipped++; return; }
    const depts = iDep < 0 ? [] : String(r[iDep] || '').replace(/[{}"]/g, '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    const days = iDays < 0 ? [] : (String(r[iDays] || '').match(/\d+/g) || []).map(Number);
    out.push({ no, name, depts, days });
  });
  return { list: out, skipped };
}

const status = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };

$('file').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const { list, skipped } = guestsFromCsv(String(rd.result));
      if (!list.length) throw new Error('No guests found in that file.');
      render(list);
      status(list.length + ' cards on ' + Math.ceil(list.length / 4) + ' pages.' + (skipped ? ' ' + skipped + ' rows skipped because the name or number was missing.' : ''));
    } catch (err) { status(err.message, true); }
  };
  rd.readAsText(f);
});
$('sampleBtn').addEventListener('click', () => { render(SAMPLE); status('Showing sample cards. Choose your CSV to make the real ones.'); });
$('printBtn').addEventListener('click', () => window.print());
render(SAMPLE);
