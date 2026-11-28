// The Winter Day – booking web app (Google Apps Script, bound to the "Bookings" Google Sheet)
// Version 2 (Unit 28, CR3): cart bookings for workshops, the marathon (30 + reserve list) and the movie,
// a ticket code (shown as a QR code in the app) for every booking, ticket look-up and an organiser view with check-in.
// The Unit 22 requests (no "v" parameter, slots w1-1 … w4-2) still work, so the old site keeps working.

// ---------- Unit 22 (legacy) ----------
const CAP = 10;
const SLOTS = {
  'w1-1': '10:00', 'w1-2': '11:15',
  'w2-1': '10:00', 'w2-2': '11:15',
  'w3-1': '10:00', 'w3-2': '11:15',
  'w4-1': '10:00', 'w4-2': '11:15',
};
const EVENT_DATE = '2026-12-17';
const TZ_OFFSET = '+03:00';

// ---------- Unit 28 (version 2) – real event data from the client Excel ----------
const EVENT_DATE_2 = '2026-12-03';
const WS_TIMES = [['09:20', '10:20'], ['10:30', '11:30']];
const SLOTS_2 = (function () {
  const s = {};
  [['ghaim', 10], ['hsart', 10], ['pottery', 10], ['vinyl', 15], ['lego', 15]].forEach(function (w) {
    WS_TIMES.forEach(function (t, i) { s[w[0] + '-' + (i + 1)] = { ws: w[0], cap: w[1], reserve: 0, start: t[0], end: t[1] }; });
  });
  s.marathon = { cap: 30, reserve: 20, start: '08:30', end: '09:30' };
  s.movie = { cap: 200, reserve: 0, start: '10:00', end: '11:35' };
  return s;
})();
const COLS = ['Time', 'Slot', 'Name', 'Device', 'Status', 'Ticket', 'CheckedIn'];

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Bookings');
  if (!sh) {
    sh = ss.insertSheet('Bookings');
    sh.appendRow(COLS);
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < COLS.length) {
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]);
  }
  return sh;
}

function rows_(sh) {
  const n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, COLS.length).getValues();
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function device_(v) {
  v = String(v || '');
  return /^WD-[A-Z0-9]{4,12}$/.test(v) ? v : '';
}

function code_(v) {
  v = String(v || '').toUpperCase().trim();
  return /^WD-[A-Z0-9]{6}$/.test(v) ? v : '';
}

// Organiser code: made once and kept in Script Properties; also shown in the "Settings" tab of the sheet.
function adminKey_() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('ADMIN_KEY');
  if (!key) {
    key = 'EL-' + Math.random().toString(36).slice(2, 8).toUpperCase();
    props.setProperty('ADMIN_KEY', key);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const st = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
    st.getRange(1, 1, 1, 2).setValues([['Organiser code (Winter Day app)', key]]);
  }
  return key;
}

// ---------- legacy state ----------
function state_(rows, device) {
  const booked = {};
  Object.keys(SLOTS).forEach(function (s) { booked[s] = 0; });
  const mine = [];
  rows.forEach(function (r) {
    if (r[4] !== 'booked' || !(r[1] in booked)) return;
    booked[r[1]]++;
    if (device && r[3] === device) mine.push(r[1]);
  });
  return { cap: CAP, booked: booked, mine: mine };
}

// ---------- version 2 state ----------
function ticket_(r) {
  return { code: r[5], slot: r[1], name: r[2], status: r[4], checkedIn: r[6] ? String(r[6]) : '' };
}
function state2_(rows, device) {
  const booked = {}, reserve = {};
  Object.keys(SLOTS_2).forEach(function (s) { booked[s] = 0; reserve[s] = 0; });
  const mine = [];
  rows.forEach(function (r) {
    if (!(r[1] in SLOTS_2) || r[4] === 'cancelled') return;
    if (r[4] === 'reserve') reserve[r[1]]++; else booked[r[1]]++;
    if (device && r[3] === device) mine.push(ticket_(r));
  });
  return { v: 2, booked: booked, reserve: reserve, mine: mine };
}
function toMin_(t) { const p = t.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function closed2_(slot) { return new Date() >= new Date(EVENT_DATE_2 + 'T' + SLOTS_2[slot].start + ':00' + TZ_OFFSET); }
function newCode_(rows) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const used = {};
  rows.forEach(function (r) { if (r[5]) used[r[5]] = true; });
  let c;
  do {
    c = 'WD-';
    for (let i = 0; i < 6; i++) c += abc.charAt(Math.floor(Math.random() * abc.length));
  } while (used[c]);
  return c;
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.v !== '2') return out_(state_(rows_(sheet_()), device_(p.device)));
  const rows = rows_(sheet_());
  if (p.ticket) {
    const code = code_(p.ticket);
    const r = rows.filter(function (x) { return x[5] === code; })[0];
    return out_({ v: 2, ok: !!r, ticket: r ? ticket_(r) : null });
  }
  if (p.admin) {
    if (String(p.admin) !== adminKey_()) return out_({ v: 2, ok: false, error: 'key' });
    return out_({ v: 2, ok: true, rows: rows.filter(function (r) { return r[1] in SLOTS_2; }).map(function (r) {
      const t = ticket_(r); t.time = String(r[0]); return t;
    }) });
  }
  return out_(state2_(rows, device_(p.device)));
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    let d = {};
    try { d = JSON.parse(e.postData.contents); } catch (err) { d = {}; }
    return Number(d.v) === 2 ? post2_(d) : postLegacy_(d);
  } finally {
    lock.releaseLock();
  }
}

function post2_(d) {
  const sh = sheet_();
  const rows = rows_(sh);
  const device = device_(d.device);

  if (d.action === 'checkin') {
    if (String(d.key || '') !== adminKey_()) return out_({ v: 2, ok: false, error: 'key' });
    const code = code_(d.code);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][5] !== code || rows[i][4] === 'cancelled') continue;
      if (rows[i][6]) return out_({ v: 2, ok: false, error: 'already', name: rows[i][2] });
      sh.getRange(i + 2, 7).setValue(new Date());
      return out_({ v: 2, ok: true, name: rows[i][2], slot: rows[i][1] });
    }
    return out_({ v: 2, ok: false, error: 'notfound' });
  }

  if (!device) return out_({ v: 2, ok: false, error: 'bad' });

  if (d.action === 'cancel') {
    const code = code_(d.code);
    let slot = '', wasBooked = false;
    rows.forEach(function (r, i) {
      if (r[5] === code && r[3] === device && r[4] !== 'cancelled') {
        slot = r[1]; wasBooked = r[4] === 'booked';
        sh.getRange(i + 2, 5).setValue('cancelled');
        r[4] = 'cancelled';
      }
    });
    if (!slot) return out_(Object.assign({ ok: false, error: 'notfound' }, state2_(rows, device)));
    // a confirmed place is free again: the first person on the reserve list gets it
    if (wasBooked && SLOTS_2[slot] && SLOTS_2[slot].reserve) {
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][1] === slot && rows[i][4] === 'reserve') { sh.getRange(i + 2, 5).setValue('booked'); rows[i][4] = 'booked'; break; }
      }
    }
    return out_(Object.assign({ ok: true }, state2_(rows, device)));
  }

  if (d.action !== 'book') return out_({ v: 2, ok: false, error: 'bad' });
  let name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!name) return out_(Object.assign({ ok: false, error: 'name', results: [] }, state2_(rows, device)));
  if (/^[=+\-@]/.test(name)) name = "'" + name;
  const slots = (Array.isArray(d.slots) ? d.slots : []).map(String).slice(0, 12);
  const results = [];
  slots.forEach(function (slot) {
    const info = SLOTS_2[slot];
    if (!info) { results.push({ slot: slot, ok: false, error: 'bad' }); return; }
    if (closed2_(slot)) { results.push({ slot: slot, ok: false, error: 'closed' }); return; }
    const st = state2_(rows, device);
    const mine = st.mine.filter(function (t) { return t.status !== 'cancelled'; });
    if (mine.some(function (t) { return t.slot === slot; })) { results.push({ slot: slot, ok: false, error: 'mine' }); return; }
    if (info.ws && mine.some(function (t) { return SLOTS_2[t.slot] && SLOTS_2[t.slot].ws === info.ws; })) { results.push({ slot: slot, ok: false, error: 'same' }); return; }
    const clash = mine.some(function (t) {
      const o = SLOTS_2[t.slot];
      return o && toMin_(o.start) < toMin_(info.end) && toMin_(info.start) < toMin_(o.end);
    });
    if (clash) { results.push({ slot: slot, ok: false, error: 'clash' }); return; }
    let status = 'booked';
    if (st.booked[slot] >= info.cap) {
      if (st.reserve[slot] < info.reserve) status = 'reserve';
      else { results.push({ slot: slot, ok: false, error: 'full' }); return; }
    }
    const code = newCode_(rows);
    const row = [new Date(), slot, name, device, status, code, ''];
    sh.appendRow(row);
    rows.push(row);
    results.push({ slot: slot, ok: true, code: code, status: status });
  });
  return out_(Object.assign({ ok: true, results: results }, state2_(rows, device)));
}

function postLegacy_(d) {
  const slot = String(d.slot || '');
  const device = device_(d.device);
  const sh = sheet_();
  const rows = rows_(sh);
  if (!(slot in SLOTS) || !device) return out_(Object.assign({ ok: false, error: 'bad' }, state_(rows, device)));
  if (d.action === 'cancel') {
    rows.forEach(function (r, i) {
      if (r[1] === slot && r[3] === device && r[4] === 'booked') sh.getRange(i + 2, 5).setValue('cancelled');
    });
    return out_(Object.assign({ ok: true }, state_(rows_(sh), device)));
  }
  const st = state_(rows, device);
  if (st.mine.indexOf(slot) >= 0) return out_(Object.assign({ ok: true }, st));
  let name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!name) return out_(Object.assign({ ok: false, error: 'name' }, st));
  if (/^[=+\-@]/.test(name)) name = "'" + name;
  if (new Date() >= new Date(EVENT_DATE + 'T' + SLOTS[slot] + ':00' + TZ_OFFSET)) return out_(Object.assign({ ok: false, error: 'closed' }, st));
  const ws = slot.split('-')[0];
  if (st.mine.some(function (s) { return s.split('-')[0] === ws; })) return out_(Object.assign({ ok: false, error: 'same' }, st));
  if (st.mine.some(function (s) { return SLOTS[s] === SLOTS[slot]; })) return out_(Object.assign({ ok: false, error: 'clash' }, st));
  if (st.booked[slot] >= CAP) return out_(Object.assign({ ok: false, error: 'full' }, st));
  sh.appendRow([new Date(), slot, name, device, 'booked', '', '']);
  return out_(Object.assign({ ok: true }, state_(rows_(sh), device)));
}

// Run this once from the editor after pasting the code: it shows the organiser code in the Settings tab.
function setup() {
  sheet_();
  Logger.log('Organiser code: ' + adminKey_());
}
