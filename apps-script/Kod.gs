/**
 * Tréninkový deník 2026/27 – osobní přístup atletů na telefonu.
 * Skript patří k tabulce deníku (Rozšíření → Apps Script).
 * Atlet otevře svůj odkaz (…/exec?k=KLÍČ) bez přihlášení a bez Claude.
 * Zapisuje se jen do sloupců atleta: D Aktivita, E Délka, F Náročnost, H Poznámky,
 * I Ranní stav, J Spánek (a vzorec zatížení do G, když tam chybí).
 * Sloupce trenéra (B Zaměření, C Trénink, K a dál) skript nikdy nemění –
 * výjimka: trenér schválí zápis atleta v listu „Ke schválení“, pak se propíše i do C.
 */

var SKIP = ['Přehled', 'Šablona atleta', 'Rekordy (z plánu)', 'Přístupy', 'Cíle', 'Zpětná vazba', 'Ke schválení', 'Sprint 100 m'];
var ACT = ['SPLNĚNO', 'SAMA SPLNĚNO', 'SPLNĚNO ČÁSTEČNĚ', 'NESPLNĚNO', 'VOLNO', 'ZÁVOD'];
var ACCESS = 'Přístupy';
var COL = { date: 1, focus: 2, plan: 3, act: 4, min: 5, rpe: 6, load: 7, note: 8, morning: 9, sleep: 10, feedback: 11 };

/* ---------- menu ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Deník')
    .addItem('Přístupy atletů: vytvořit / doplnit odkazy', 'setupAccess')
    .addItem('Uvolnit tréninky atletům dopředu…', 'menuRelease')
    .addItem('Změnit adresu webové aplikace…', 'menuSetUrl')
    .addItem('Rychlý deník: zapnout / změnit…', 'menuFast')
    .addItem('Rychlý deník: vypnout (zpět na starý)', 'menuFastOff')
    .addSeparator()
    .addItem('Jak poslat odkaz atletovi', 'menuHelp')
    .addToUi();
}

function athleteSheets_() {
  return SpreadsheetApp.getActive().getSheets().filter(function (sh) {
    var n = sh.getName();
    if (SKIP.indexOf(n.trim()) >= 0 || SKIP.indexOf(n) >= 0) return false;
    return String(sh.getRange(1, 1).getDisplayValue()).trim().toLowerCase() === 'datum';
  });
}

function newKey_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 20); }

function setupAccess() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(ACCESS);
  if (!sh) {
    sh = ss.insertSheet(ACCESS);
    sh.getRange(1, 1, 1, 5).setValues([['Atlet (název listu)', 'Klíč', 'Osobní odkaz do deníku', 'Přístup (ANO/NE)', 'Poznámka']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 160); sh.setColumnWidth(2, 190); sh.setColumnWidth(3, 520); sh.setColumnWidth(4, 120);
  }
  var last = sh.getLastRow();
  var rows = last > 1 ? sh.getRange(2, 1, last - 1, 5).getValues() : [];
  var have = {};
  rows.forEach(function (r) { have[String(r[0])] = true; });
  athleteSheets_().forEach(function (a) {
    if (!have[a.getName()]) rows.push([a.getName(), newKey_(), '', 'ANO', '']);
  });
  var url = webAppUrl_(true);
  rows.forEach(function (r) {
    if (!r[1]) r[1] = newKey_();
    if (!r[3]) r[3] = 'ANO';
    r[2] = url ? linkFor_(url, r[1]) : '';
  });
  if (rows.length) sh.getRange(2, 1, rows.length, 5).setValues(rows);
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(['ANO', 'NE'], true).build();
  if (rows.length) sh.getRange(2, 4, rows.length, 1).setDataValidation(rule);
  ss.setActiveSheet(sh);
  SpreadsheetApp.getUi().alert(url
    ? 'Hotovo. V listu „Přístupy“ má každý atlet svůj osobní odkaz. Pošli mu ho (WhatsApp, SMS). Přístup vypneš přepnutím na NE, nový klíč vznikne smazáním klíče a novým spuštěním.'
    : 'Seznam atletů je připravený. Odkazy se doplní, až nasadíš webovou aplikaci (Nasadit → Nové nasazení → Webová aplikace) a spustíš tuhle položku znovu.');
}

/* adresa webové aplikace: uložená jednou, vždy ve tvaru …/macros/s/ID/exec */
function cleanUrl_(u) {
  u = String(u || '').trim().split('?')[0].split('#')[0];
  var m = u.match(/^https:\/\/script\.google\.com\/(?:a\/(?:macros\/)?([^\/]+)\/)?(?:macros\/)?(?:u\/\d+\/)?(?:a\/[^\/]+\/)?(?:macros\/)?s\/([A-Za-z0-9_-]{20,})\/(?:exec|dev)\/?$/);
  if (!m) return '';
  return m[1] ? 'https://script.google.com/a/macros/' + m[1] + '/s/' + m[2] + '/exec' : 'https://script.google.com/macros/s/' + m[2] + '/exec';
}
function webAppUrl_(ask) {
  var saved = props_().getProperty('WEBAPP_URL');
  if (saved) return saved;
  if (!ask) return '';
  return menuSetUrl(true) || '';
}
function menuSetUrl(quiet) {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Adresa webové aplikace',
    'Vlož adresu, která ti funguje (z Nasadit → Spravovat nasazení → Webová aplikace → URL, končí na /exec).\nStačí jednou, pak se odkazy atletů skládají samy.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return '';
  var u = cleanUrl_(r.getResponseText());
  if (!u) { ui.alert('Tohle nevypadá jako adresa webové aplikace (https://script.google.com/macros/s/…/exec). Zkus to znovu.'); return ''; }
  props_().setProperty('WEBAPP_URL', u);
  if (quiet !== true) { setupAccess(); }
  return u;
}

/* ---------- rychlý deník: stránka na rychlém webu, data přes doPost ---------- */
var FAST_DEFAULT = 'https://jansadil.github.io/Draha---denik/denik/';
function fastUrl_() { return props_().getProperty('FAST_URL') || ''; }
function depId_(url) { var m = String(url || '').match(/\/s\/([A-Za-z0-9_-]{20,})\/exec/); return m ? m[1] : ''; }
function linkFor_(url, k) {
  var f = fastUrl_(), d = depId_(url);
  return f && d ? f + '?d=' + d + '&k=' + k : url + '?k=' + k;
}
function menuFast() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Rychlý deník', 'Adresa rychlého deníku (nech prázdné pro výchozí):\n' + FAST_DEFAULT + '\nOdkazy v listu Přístupy se přepíšou na nové a staré odkazy budou atlety přesměrovávat.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var u = String(r.getResponseText() || '').trim() || FAST_DEFAULT;
  if (!/^https:\/\//.test(u)) { ui.alert('Adresa musí začínat https://'); return; }
  if (!/\/$/.test(u) && !/\.html$/.test(u)) u += '/';
  props_().setProperty('FAST_URL', u);
  setupAccess();
}
function menuFastOff() { props_().deleteProperty('FAST_URL'); setupAccess(); }

/* JSON API pro rychlý deník: POST {fn, args} → {ok, r} */
function apiMap_() { return { apiInit: apiInit, apiWeek: apiWeek, apiSave: apiSave, apiStats: apiStats, apiTests: apiTests, apiSetGoal: apiSetGoal, apiSetSeason: apiSetSeason, apiAddTest: apiAddTest, apiGroup: apiGroup, apiRaces: apiRaces, apiReact: apiReact, apiFeedbackList: apiFeedbackList, apiFeedback: apiFeedback, apiProposals: apiProposals, apiPropose: apiPropose, apiSprint: apiSprint, apiSprintStart: apiSprintStart, apiSprintEnd: apiSprintEnd }; }
function doPost(e) {
  var out;
  try {
    var q = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var F = apiMap_()[q.fn];
    if (!F) throw new Error('Neznámá operace.');
    out = { ok: true, r: F.apply(null, q.args || []) };
  } catch (err) { out = { ok: false, e: err && err.message ? err.message : String(err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function redirectPage_(to) {
  var j = JSON.stringify(to).replace(/</g, '\\u003c');
  return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width,initial-scale=1"><div style="font:17px system-ui;padding:28px;max-width:420px;margin:auto;text-align:center"><p>Deník se přestěhoval na rychlejší adresu.</p><p><a target="_top" href="' + to.replace(/"/g, '&quot;') + '" style="display:inline-block;background:#494fdf;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:700">Otevřít deník</a></p><p style="color:#777;font-size:14px">Pak si ho ulož na plochu znovu (Sdílet → Přidat na plochu).</p></div><script>try{window.top.location.href=' + j + '}catch(e){}</script>')
    .setTitle('Deník').addMetaTag('viewport', 'width=device-width, initial-scale=1').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function menuHelp() {
  SpreadsheetApp.getUi().alert('Odkaz najdeš v listu „Přístupy“ ve sloupci C. Atlet si ho otevře v telefonu a dá „Přidat na plochu“, pak se mu deník otevírá jako aplikace. Nepotřebuje účet Google ani Claude. Kdo má odkaz, vidí a vyplňuje jen svůj list.');
}

/* ---------- uvolnění tréninků dopředu ---------- */
function props_() { return PropertiesService.getDocumentProperties(); }
function tz_() { return SpreadsheetApp.getActive().getSpreadsheetTimeZone() || 'Europe/Prague'; }
function isoOf_(d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); }
function todayIso_() { return isoOf_(new Date()); }
function releasedUntil_() { return props_().getProperty('RELEASED_UNTIL') || ''; }
/** Co atlet uvidí u dnešních a budoucích tréninků: 'vse' (celý trénink), 'zamereni' (jen zaměření), 'nic'. Nastavuje trenér. */
function showMode_() { var m = String(props_().getProperty('SHOW_PLAN') || 'vse'); return m === 'nic' || m === 'zamereni' ? m : 'vse'; }
function visibleUntil_() { var r = releasedUntil_(), t = todayIso_(); return r > t ? r : t; }

function baseYear_() {
  var m = SpreadsheetApp.getActive().getName().match(/(20\d\d)\s*\/\s*\d\d/);
  if (m) return +m[1];
  var d = new Date(); return d.getMonth() < 7 ? d.getFullYear() - 1 : d.getFullYear();
}
function parseDm_(s) {
  var m = String(s || '').trim().match(/^(\d{1,2})\.\s*(\d{1,2})\.?\s*(\d{4})?$/);
  if (!m) return '';
  var mo = +m[2], y = m[3] ? +m[3] : (mo >= 8 ? baseYear_() : baseYear_() + 1);
  return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}

function menuRelease() {
  var ui = SpreadsheetApp.getUi();
  var cur = releasedUntil_();
  var r = ui.prompt('Uvolnit tréninky dopředu',
    'Do kterého dne mají atleti vidět své tréninky (sloupce Zaměření a Trénink)? Napiš datum, např. 13.12.\nPrázdné = vidí jen do dneška.' + (cur ? '\nTeď uvolněno do: ' + cur.split('-').reverse().join('. ') : ''),
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var t = r.getResponseText().trim();
  if (!t) { props_().deleteProperty('RELEASED_UNTIL'); ui.alert('Atleti teď vidí tréninky jen do dneška.'); return; }
  var iso = parseDm_(t);
  if (!iso) { ui.alert('Datum jsem nepoznal. Zkus třeba 13.12.'); return; }
  props_().setProperty('RELEASED_UNTIL', iso);
  ui.alert('Hotovo. Atleti vidí tréninky do ' + iso.split('-').reverse().join('. ') + '.');
}

/* ---------- webová aplikace ---------- */
function doGet(e) {
  var k = (e && e.parameter && e.parameter.k) || '';
  var a = athlete_(k);
  if (!a) {
    return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width,initial-scale=1"><div style="font:16px system-ui;padding:24px;max-width:420px;margin:auto"><h2>Odkaz neplatí</h2><p>Tenhle odkaz do deníku nefunguje nebo byl vypnutý. Napiš trenérovi o nový.</p></div>').setTitle('Tréninkový deník');
  }
  var fu = fastUrl_(), dep = depId_(webAppUrl_(false));
  if (fu && dep && !(e.parameter && e.parameter.stary)) return redirectPage_(fu + '?d=' + dep + '&k=' + k);
  var t = HtmlService.createTemplateFromFile('Denik');
  t.key = k;
  /* data hned v načtené stránce: telefon nečeká na další dotazy na server */
  var boot = null;
  try { boot = initFor_(a); } catch (err) { boot = null; }
  t.boot = boot;
  return t.evaluate().setTitle('Deník · ' + a.label).addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

function athlete_(k) {
  if (!k || !/^[a-f0-9]{12,40}$/i.test(k)) return null;
  var sh = SpreadsheetApp.getActive().getSheetByName(ACCESS);
  if (!sh || sh.getLastRow() < 2) return null;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
  for (var i = 0; i < v.length; i++) {
    if (String(v[i][1]) === k && /^ano$/i.test(String(v[i][3]).trim())) {
      var tab = SpreadsheetApp.getActive().getSheetByName(String(v[i][0]));
      if (!tab) return null;
      return { sheet: tab, label: String(v[i][0]).trim() };
    }
  }
  return null;
}

function must_(k) { var a = athlete_(k); if (!a) throw new Error('Odkaz neplatí nebo byl vypnutý.'); return a; }

/* řádky listu atleta s datem → {iso: číslo řádku} */
function readTab_(sh) {
  var n = Math.max(sh.getLastRow(), 2);
  var v = sh.getRange(1, 1, n, 11).getValues();
  var out = [];
  for (var r = 1; r < v.length; r++) {
    var a = v[r][0], iso = '';
    if (a instanceof Date) iso = isoOf_(a); else iso = parseDm_(a);
    if (!iso) continue;
    out.push({ iso: iso, row: r + 1, v: v[r] });
  }
  return out;
}

function numOrEmpty_(x) { return x === '' || x === null ? '' : Number(x); }

function rowOut_(x, vis) {
  var v = x.v, show = x.iso <= vis, md = x.iso >= todayIso_() && !/^\s*(volno|vánoční)/i.test(String(v[2] || '') + String(v[1] || '')) ? showMode_() : 'vse';
  var hasF = !!String(v[1] || ''), hasP = !!String(v[2] || '');
  return {
    iso: x.iso,
    focus: show && md !== 'nic' ? String(v[1] || '') : '',
    plan: show && md === 'vse' ? String(v[2] || '') : '',
    hidden: !show && (hasF || hasP),
    veil: show && md !== 'vse' && (hasF || hasP) && !(md === 'zamereni' && !hasP) ? md : '',
    act: String(v[3] || ''),
    min: numOrEmpty_(v[4]), rpe: numOrEmpty_(v[5]),
    note: String(v[7] || ''),
    morning: numOrEmpty_(v[8]), sleep: numOrEmpty_(v[9]),
    coach: String(v[10] || '')
  };
}

function apiInit(k) { return initFor_(must_(k)); }

function initFor_(a) {
  var sh = a.sheet;
  var fb = String(sh.getRange(1, COL.feedback).getDisplayValue() || '').trim();
  var rows = readTab_(sh), t = todayIso_(), vis = visibleUntil_();
  var DONE = ['SPLNĚNO', 'SAMA SPLNĚNO', 'SPLNĚNO ČÁSTEČNĚ', 'ZÁVOD'];
  var empty = function (x) { return x === '' || x === null || x === undefined; };
  /* co chybí doplnit: posledních 21 dní, dnešek jen ranní stav a spánek */
  var todo = [];
  rows.forEach(function (x) {
    if (x.iso > t || x.iso < addDays_(t, -20)) return;
    var v = x.v, s = String(v[3] || '').trim(), miss = [];
    if (x.iso < t) {
      if (!s) miss.push('trénink');
      else if (DONE.indexOf(s) >= 0) { if (empty(v[4])) miss.push('minuty'); if (empty(v[5])) miss.push('náročnost'); }
    }
    if (empty(v[8])) miss.push('ráno');
    if (empty(v[9])) miss.push('spánek');
    if (miss.length) todo.push({ iso: x.iso, miss: miss });
  });
  todo.reverse();
  var missing = todo.filter(function (m) { return m.miss.indexOf('trénink') >= 0; }).map(function (m) { return m.iso; });
  /* série: kolik dní v řadě (do včerejška) má vyplněnou aktivitu */
  var streak = 0;
  var grace = addDays_(t, -1); /* včerejšek může být ještě nevyplněný */
  for (var i = rows.length - 1; i >= 0; i--) {
    if (rows[i].iso >= t) continue;
    if (String(rows[i].v[3] || '').trim()) streak++;
    else if (rows[i].iso === grace && !streak) continue;
    else break;
  }
  var month = t.slice(0, 7), mins = 0, ses = 0, done = 0, all = 0, sl = [], wk = addDays_(t, -6), wmin = 0;
  rows.forEach(function (x) {
    var s = String(x.v[3] || '');
    if (x.iso.slice(0, 7) === month) { mins += Number(x.v[4]) || 0; if (DONE.indexOf(s) >= 0) ses++; }
    if (x.iso >= wk && x.iso <= t) { wmin += Number(x.v[4]) || 0; if (!empty(x.v[9])) sl.push(Number(String(x.v[9]).replace(',', '.'))); }
    if (x.iso <= t && s && s !== 'VOLNO') { all++; if (/SPLNĚNO/.test(s) && s !== 'NESPLNĚNO') done += /ČÁSTEČNĚ/.test(s) ? 0.5 : 1; else if (s === 'ZÁVOD') done++; }
  });
  sl = sl.filter(function (n) { return isFinite(n); });
  return {
    name: a.label, feedback: fb, today: t, showGroup: String(props_().getProperty('SHOW_GROUP') || 'ano') !== 'ne', visibleUntil: vis, acts: ACT, missing: missing, todo: todo,
    first: rows.length ? rows[0].iso : t, last: rows.length ? rows[rows.length - 1].iso : t,
    rows: rows.map(function (x) { return rowOut_(x, vis); }),
    records: records_(a.label),
    proposals: myProposals_(a.label.trim()),
    season: seasonGoals_(a.label),
    reactions: reactions_(a.label),
    stats: { minutesMonth: mins, sessionsMonth: ses, donePct: all ? Math.round(100 * done / all) : null, streak: streak,
      minutesWeek: wmin, sleep7: sl.length ? Math.round(10 * sl.reduce(function (p, q) { return p + q; }, 0) / sl.length) / 10 : null }
  };
}

/* osobní rekordy z listu „Rekordy (z plánu)“ (jen čtení) */
function records_(label) {
  var sh = SpreadsheetApp.getActive().getSheetByName('Rekordy (z plánu)');
  if (!sh || sh.getLastRow() < 2) return [];
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, 8).getDisplayValues(), me = String(label).trim();
  return v.filter(function (r) { return String(r[0]).trim() === me && String(r[1]).trim(); })
    .map(function (r) { return { test: String(r[1]).trim(), rec: String(r[6] || (r[3] + ' ' + r[2])).trim(), imp: String(r[7] || '').trim(), n: Number(r[5]) || 1 }; });
}

function addDays_(iso, n) { var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n, 12); return isoOf_(d); }

function apiWeek(k, mon) {
  var a = must_(k), vis = visibleUntil_(), end = addDays_(mon, 6);
  var rows = readTab_(a.sheet).filter(function (x) { return x.iso >= mon && x.iso <= end; });
  return { mon: mon, days: rows.map(function (x) { return rowOut_(x, vis); }) };
}

function apiSave(k, iso, f) {
  var a = must_(k), t = todayIso_();
  if (!/^\d{4}-\d\d-\d\d$/.test(iso)) throw new Error('Špatné datum.');
  if (iso > t) throw new Error('Dopředu se deník nevyplňuje.');
  var lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var x = readTab_(a.sheet).filter(function (r) { return r.iso === iso; })[0];
    if (!x) throw new Error('Tenhle den v deníku není. Napiš trenérovi.');
    var sh = a.sheet, r = x.row;
    if ('act' in f) { var s = String(f.act || ''); if (s && ACT.indexOf(s) < 0) throw new Error('Neznámý stav.'); sh.getRange(r, COL.act).setValue(s); }
    if ('min' in f) { var m = f.min === '' ? '' : Math.round(Number(f.min)); if (m !== '' && !(m >= 0 && m <= 600)) throw new Error('Délka musí být 0–600 minut.'); sh.getRange(r, COL.min).setValue(m); }
    if ('rpe' in f) { var p = f.rpe === '' ? '' : Math.round(Number(f.rpe)); if (p !== '' && !(p >= 1 && p <= 10)) throw new Error('Náročnost je 1–10.'); sh.getRange(r, COL.rpe).setValue(p); }
    if ('note' in f) sh.getRange(r, COL.note).setValue(String(f.note || '').slice(0, 1500));
    if ('morning' in f) { var mo = f.morning === '' ? '' : Math.round(Number(f.morning)); if (mo !== '' && !(mo >= 1 && mo <= 10)) throw new Error('Ranní stav je 1–10.'); sh.getRange(r, COL.morning).setValue(mo); }
    if ('sleep' in f) { var sl = f.sleep === '' ? '' : Number(String(f.sleep).replace(',', '.')); if (sl !== '' && !(sl >= 0 && sl <= 16)) throw new Error('Spánek je 0–16 hodin.'); sh.getRange(r, COL.sleep).setValue(sl); }
    var g = sh.getRange(r, COL.load);
    if (!g.getFormula() && g.getValue() === '') g.setFormula('=SUM(E' + r + '*F' + r + ')');
    SpreadsheetApp.flush();
    cacheDrop_(['st_' + a.label.trim() + '_7', 'st_' + a.label.trim() + '_28', 'st_' + a.label.trim() + '_90', 'st_' + a.label.trim() + '_0', 'grp_' + mondayOf_(iso)]);
    return rowOut_(readTab_(sh).filter(function (q) { return q.row === r; })[0], visibleUntil_());
  } finally { lock.releaseLock(); }
}

/* ---------- přehledy pro atleta: srovnání se skupinou (bez jmen) ---------- */
var PLAN_ID = '1EeCreP27eaAyLz2eipqQXqr7XOjMiENzEVfTE_4MBuo';
var DONE_ = ['SPLNĚNO', 'SAMA SPLNĚNO', 'SPLNĚNO ČÁSTEČNĚ', 'ZÁVOD'];

function statsOf_(rows, from, to) {
  var S = { ses: 0, miss: 0, min: 0, load: 0, full: 0, part: 0, days: 0, filled: 0, sl: [], mo: [], rp: [] };
  rows.forEach(function (x) {
    if (x.iso < from || x.iso > to) return;
    var v = x.v, s = String(v[3] || '').trim();
    S.days++; if (s) S.filled++;
    if (DONE_.indexOf(s) >= 0) { S.ses++; if (/ČÁSTEČNĚ/.test(s)) S.part++; else S.full++; }
    else if (s === 'NESPLNĚNO') S.miss++;
    var m = Number(v[4]) || 0, r = Number(v[5]) || 0; S.min += m; S.load += m * r; if (r) S.rp.push(r);
    var sl = Number(String(v[9]).replace(',', '.')), mo = Number(v[8]);
    if (v[9] !== '' && isFinite(sl)) S.sl.push(sl); if (v[8] !== '' && isFinite(mo)) S.mo.push(mo);
  });
  var avg = function (a) { return a.length ? Math.round(10 * a.reduce(function (p, q) { return p + q; }, 0) / a.length) / 10 : null; };
  var base = S.ses + S.miss;
  return { ses: S.ses, min: S.min, load: Math.round(S.load), pct: base ? Math.round(100 * (S.full + 0.5 * S.part) / base) : null,
    sleep: avg(S.sl), morning: avg(S.mo), rpe: avg(S.rp), fill: S.days ? Math.round(100 * S.filled / S.days) : null,
    full: S.full, part: S.part, miss: S.miss };
}

/* krátká mezipaměť (Google CacheService), aby se přehledy neskládaly pořád znovu */
function cacheGet_(key) { try { var v = CacheService.getScriptCache().get(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function cachePut_(key, val, sec) { try { var s = JSON.stringify(val); if (s.length < 90000) CacheService.getScriptCache().put(key, s, sec); } catch (e) {} }
function cacheDrop_(keys) { try { CacheService.getScriptCache().removeAll(keys); } catch (e) {} }
function mondayOf_(iso) { var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2], 12); return addDays_(iso, -((d.getDay() + 6) % 7)); }

function apiStats(k, days, from, to) {
  var me = must_(k);
  days = Number(days) || 0;
  var rx = /^\d{4}-\d\d-\d\d$/, rng = rx.test(String(from)) && rx.test(String(to)) && from <= to;
  var key = 'st_' + me.label.trim() + '_' + (rng ? from + '_' + to : days), hit = cacheGet_(key);
  if (hit) return hit;
  var res = rng ? statsRange_(me, from, to) : statsFor_(me, days);
  cachePut_(key, res, 300);
  return res;
}

function statsFor_(me, days) {
  var t = todayIso_();
  var all = athleteSheets_().map(function (sh) { return { label: sh.getName().trim(), rows: readTab_(sh) }; });
  var mine = all.filter(function (a) { return a.label === me.label.trim(); })[0] || { rows: readTab_(me.sheet) };
  var first = mine.rows.length ? mine.rows[0].iso : t, from = days ? addDays_(t, -(days - 1)) : first;
  var each = all.map(function (a) { return statsOf_(a.rows, from, t); }), my = statsOf_(mine.rows, from, t);
  var keys = ['ses', 'min', 'load', 'rpe', 'pct', 'sleep', 'morning', 'fill'], group = {}, rank = {};
  keys.forEach(function (key) {
    var vals = each.map(function (s) { return s[key]; }).filter(function (v) { return v !== null; });
    group[key] = vals.length ? Math.round(10 * vals.reduce(function (p, q) { return p + q; }, 0) / vals.length) / 10 : null;
    if (my[key] !== null) {
      var low = key === 'morning';
      rank[key] = 1 + vals.filter(function (v) { return low ? v < my[key] : v > my[key]; }).length;
    }
  });
  /* 8 týdnů: moje tréninky a minuty, průměr skupiny */
  var mon = addDays_(t, -((new Date(t.replace(/-/g, '/')).getDay() + 6) % 7)), weeks = [];
  for (var i = 7; i >= 0; i--) {
    var m0 = addDays_(mon, -7 * i), m1 = addDays_(m0, 6);
    var mm = statsOf_(mine.rows, m0, m1), gg = all.map(function (a) { return statsOf_(a.rows, m0, m1); });
    var gs = gg.reduce(function (p, s) { return p + s.ses; }, 0) / (gg.length || 1), gm = gg.reduce(function (p, s) { return p + s.min; }, 0) / (gg.length || 1);
    weeks.push({ mon: m0, ses: mm.ses, min: mm.min, sleep: mm.sleep, morning: mm.morning, gses: Math.round(10 * gs) / 10, gmin: Math.round(gm) });
  }
  return { days: days, from: from, me: my, group: group, rank: rank, n: all.length, weeks: weeks };
}

/* přehled za libovolné období (Týden | Měsíc | Rok | Vlastní): souhrn + průběh po dnech / týdnech / měsících */
function statsRange_(me, from, to) {
  var t = todayIso_(), end = to < t ? to : t;
  var all = athleteSheets_().map(function (sh) { return { label: sh.getName().trim(), rows: readTab_(sh) }; });
  var mine = all.filter(function (a) { return a.label === me.label.trim(); })[0] || { rows: readTab_(me.sheet) };
  var each = all.map(function (a) { return statsOf_(a.rows, from, end); }), my = statsOf_(mine.rows, from, end);
  var keys = ['ses', 'min', 'load', 'rpe', 'pct', 'sleep', 'morning', 'fill'], group = {};
  keys.forEach(function (key) {
    var vals = each.map(function (s) { return s[key]; }).filter(function (v) { return v !== null; });
    group[key] = vals.length ? Math.round(10 * vals.reduce(function (p, q) { return p + q; }, 0) / vals.length) / 10 : null;
  });
  var len = Math.round((new Date(to.replace(/-/g, '/')) - new Date(from.replace(/-/g, '/'))) / 864e5) + 1;
  var unit = len <= 10 ? 'den' : len <= 100 ? 'týden' : 'měsíc', B = [], a = unit === 'týden' ? mondayOf_(from) : from;
  while (a <= to && B.length < 60) {
    var b = unit === 'den' ? a : unit === 'týden' ? addDays_(a, 6) : (function () { var p = a.split('-'), d = new Date(+p[0], +p[1], 0, 12); return isoOf_(d); })();
    if (unit === 'měsíc' && a.slice(8) !== '01') a = a.slice(0, 8) + '01';
    var x0 = a < from ? from : a, x1 = b > to ? to : b;
    if (x0 <= t) {
      var mm = statsOf_(mine.rows, x0, x1 > t ? t : x1), gg = all.map(function (q) { return statsOf_(q.rows, x0, x1 > t ? t : x1); });
      B.push({ a: x0, b: x1, ses: mm.ses, min: mm.min, full: mm.full, part: mm.part, miss: mm.miss, sleep: mm.sleep, morning: mm.morning,
        gmin: Math.round(gg.reduce(function (p, s) { return p + s.min; }, 0) / (gg.length || 1)) });
    } else B.push({ a: x0, b: x1, future: true });
    a = addDays_(b, 1);
  }
  return { from: from, to: to, unit: unit, me: my, group: group, n: all.length, buckets: B };
}

/* testy: moje historie + pořadí ve skupině (bez jmen ostatních) */
function apiTests(k) {
  var me = must_(k), label = me.label.trim();
  var group = athleteSheets_().map(function (sh) { return sh.getName().trim(); });
  var recs = [], info = {}, pc = cacheGet_('plan_tests');
  if (pc) { recs = pc.recs; info = pc.info; }
  else try {
    var ps = SpreadsheetApp.openById(PLAN_ID);
    var L = ps.getSheetByName('Seznam testů'), Z = ps.getSheetByName('Záznamy testů');
    if (L && L.getLastRow() > 1) L.getRange(2, 1, L.getLastRow() - 1, 8).getValues().forEach(function (r) {
      if (String(r[0]).trim()) info[String(r[0]).trim()] = { u: String(r[1] || '').trim(), low: /niž/i.test(String(r[2])), offer: /^ano$/i.test(String(r[7]).trim()) };
    });
    if (Z && Z.getLastRow() > 1) Z.getRange(2, 1, Z.getLastRow() - 1, 5).getValues().forEach(function (r) {
      var d = r[0], iso = d instanceof Date ? isoOf_(d) : parseDm_(String(d));
      var v = Number(String(r[3]).replace(',', '.'));
      if (!iso || r[3] === '' || !isFinite(v)) return;
      recs.push({ iso: iso, ath: String(r[1]).trim(), test: String(r[2]).trim(), v: v, u: String(r[4] || '').trim() });
    });
    cachePut_('plan_tests', { recs: recs, info: info }, 600);
  } catch (e) { return { ok: false, records: records_(label), tests: [] }; }
  var tests = {};
  recs.filter(function (r) { return r.ath === label; }).forEach(function (r) { (tests[r.test] = tests[r.test] || []).push(r); });
  var out = Object.keys(tests).map(function (tn) {
    var I = info[tn] || { u: tests[tn][0].u, low: false }, h = tests[tn].sort(function (a, b) { return a.iso < b.iso ? -1 : 1; });
    var better = function (a, b) { return I.low ? a < b : a > b; };
    var pbOf = function (rs) { return rs.reduce(function (p, r) { return p === null || better(r.v, p) ? r.v : p; }, null); };
    var pb = pbOf(h);
    var others = group.map(function (g) { return pbOf(recs.filter(function (r) { return r.ath === g && r.test === tn; })); }).filter(function (v) { return v !== null; });
    var rank = 1 + others.filter(function (v) { return better(v, pb); }).length;
    var best = others.reduce(function (p, v) { return p === null || better(v, p) ? v : p; }, null);
    return { test: tn, u: I.u || h[0].u, low: I.low, pb: pb, first: h[0].v, hist: h.map(function (r) { return [r.iso, r.v]; }), rank: rank, of: others.length, best: best,
      groupAvg: others.length ? others.reduce(function (p, q) { return p + q; }, 0) / others.length : null };
  }).sort(function (a, b) { return a.hist[a.hist.length - 1][0] < b.hist[b.hist.length - 1][0] ? 1 : -1; });
  var G = goals_(label);
  out.forEach(function (t) { if (G[t.test]) { t.goal = G[t.test]; t.byCoach = !!G['\u0001' + t.test]; } });
  /* cíle u testů, které ještě nemá změřené */
  Object.keys(G).forEach(function (tn) { if (tn.charAt(0) !== '\u0001' && !tests[tn]) { var I = info[tn] || { u: '', low: false }; out.push({ test: tn, u: I.u, low: I.low, pb: null, hist: [], goal: G[tn], byCoach: !!G['\u0001' + tn], rank: null, of: 0 }); } });
  /* nabídka testů pro atlety: ty, které mají v Seznamu testů ve sloupci H „Ano“ (když nemá žádný, nabídnou se všechny) */
  var names = Object.keys(info), offered = names.filter(function (n) { return info[n].offer; });
  return { ok: true, tests: out, available: (offered.length ? offered : names).map(function (n) { return { test: n, u: info[n].u, low: info[n].low }; }) };
}


/* ---------- cíle na sezónu (list „Cíle“: Atlet | Test | Cíl | Nastaveno | Poznámka) ---------- */
var GOALS = 'Cíle';
function goalsSheet_(create) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(GOALS);
  if (!sh && create) {
    sh = ss.insertSheet(GOALS);
    sh.getRange(1, 1, 1, 6).setValues([['Atlet', 'Test / Sezóna', 'Cíl', 'Nastaveno', 'Kdo nastavil', 'Disciplína']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function goals_(label) {
  var sh = goalsSheet_(false), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().forEach(function (r) {
    var v = Number(String(r[2]).replace(',', '.'));
    if (String(r[0]).trim() === String(label).trim() && String(r[1]).trim() && !/^Sezóna:/i.test(String(r[1]).trim()) && r[2] !== '' && isFinite(v)) { out[String(r[1]).trim()] = v; if (/trenér/i.test(String(r[4]))) out['\u0001' + String(r[1]).trim()] = 1; }
  });
  return out;
}
/* ---------- reakce atleta na zprávy od trenéra (list „Reakce“: Kdy | Atlet | Klíč zprávy | Datum zprávy | Zpráva | Reakce) ----------
   Trenér tak vidí, že atlet zprávu četl (✓) nebo jak na ni reagoval. */
function reactSheet_(create) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('Reakce');
  if (!sh && create) { sh = ss.insertSheet('Reakce'); sh.getRange(1, 1, 1, 6).setValues([['Kdy', 'Atlet', 'Klíč zprávy', 'Datum zprávy', 'Zpráva', 'Reakce']]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function reactions_(label) {
  var sh = reactSheet_(false), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(function (r) { if (String(r[1]).trim() === String(label).trim() && String(r[2])) out[String(r[2])] = String(r[5]); });
  return out;
}
function apiReact(k, key, iso, text, emoji) {
  var a = must_(k), label = a.label.trim();
  key = String(key || '').slice(0, 120); emoji = String(emoji || '').slice(0, 8);
  if (!key) throw new Error('Chybí zpráva.');
  var lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var sh = reactSheet_(true), n = sh.getLastRow(), rows = n > 1 ? sh.getRange(2, 1, n - 1, 3).getValues() : [], row = 0;
    for (var i = 0; i < rows.length; i++) if (String(rows[i][1]).trim() === label && String(rows[i][2]) === key) { row = i + 2; break; }
    if (!row) row = n + 1;
    sh.getRange(row, 1, 1, 6).setValues([[new Date(), label, key, String(iso || ''), String(text || '').slice(0, 300), emoji]]);
    return reactions_(label);
  } finally { lock.releaseLock(); }
}

/* cíle sezóny: libovolný počet řádků, list „Cíle“: A Atlet | B „Sezóna: hala“ / „Sezóna: venku“ | C výkon (text, např. „7,85 s“) | D Nastaveno | E Kdo nastavil | F Disciplína */
function seasonGoals_(label) {
  var sh = goalsSheet_(false), out = [];
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(function (r) {
    var m = String(r[1]).trim().match(/^Sezóna:\s*(hala|venku)$/i);
    if (String(r[0]).trim() !== String(label).trim() || !m || !String(r[2]).trim()) return;
    out.push({ season: m[1].toLowerCase(), event: String(r[5] || '').trim(), target: String(r[2]).trim(), coach: /trenér/i.test(String(r[4])) });
  });
  return out;
}
function apiSetSeason(k, list) {
  var a = must_(k), label = a.label.trim();
  list = (list || []).filter(function (g) { return g && String(g.target || '').trim(); }).slice(0, 20).map(function (g) {
    return [label, 'Sezóna: ' + (g.season === 'venku' ? 'venku' : 'hala'), String(g.target).trim().slice(0, 60), new Date(), g.coach ? 'upravil trenér' : 'nastavil atlet', String(g.event || '').trim().slice(0, 40)];
  });
  var lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var sh = goalsSheet_(true), n = sh.getLastRow(), rows = n > 1 ? sh.getRange(2, 1, n - 1, 2).getValues() : [], mine = [];
    for (var i = 0; i < rows.length; i++) if (String(rows[i][0]).trim() === label && /^Sezóna:/i.test(String(rows[i][1]).trim())) mine.push(i + 2);
    list.forEach(function (row, ix) { var r = ix < mine.length ? mine[ix] : sh.getLastRow() + 1; sh.getRange(r, 1, 1, 6).setValues([row]); });
    for (var x = list.length; x < mine.length; x++) sh.getRange(mine[x], 1, 1, 6).setValues([['', '', '', '', '', '']]);
    return seasonGoals_(label);
  } finally { lock.releaseLock(); }
}

/* ---------- MOJE ZÁVODY: data přijdou z aplikace Dráha ----------
   DRÁHA: tady napojit kalendář závodů a výsledky atleta z Dráhy (přihlášky, termínovka, výsledky ze svazu).
   Očekávaný tvar: { source: 'Dráha', upcoming: [{ iso, name, place, events: ['100 m'] }], results: [{ iso, name, event, result, unit, place, pb }] }
   V ukázce se čte list „Závody (z Dráhy)“: Datum | Závod | Místo | Disciplína | Výsledek | Jednotka | Umístění | Osobák (ano) */
function apiRaces(k) {
  var a = must_(k), label = a.label.trim(), t = todayIso_(), out = { source: 'Dráha', upcoming: [], results: [] };
  var sh = SpreadsheetApp.getActive().getSheetByName('Závody (z Dráhy)');
  if (!sh || sh.getLastRow() < 2) return out;
  var up = {};
  sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues().forEach(function (r) {
    if (String(r[8] || label).trim() !== label) return;
    var d = r[0], iso = d instanceof Date ? isoOf_(d) : parseDm_(String(d));
    if (!iso) return;
    if (iso >= t) { var key = iso + '|' + r[1]; (up[key] = up[key] || { iso: iso, name: String(r[1]), place: String(r[2]), events: [] }).events.push(String(r[3])); }
    else if (r[4] !== '') out.results.push({ iso: iso, name: String(r[1]), place: String(r[2]), event: String(r[3]), result: String(r[4]), unit: String(r[5]), rank: String(r[6]), pb: /ano/i.test(String(r[7])) });
  });
  out.upcoming = Object.keys(up).sort().map(function (k2) { return up[k2]; });
  out.results.sort(function (x, y) { return x.iso < y.iso ? 1 : -1; });
  return out;
}

function apiSetGoal(k, test, value) {
  var a = must_(k), label = a.label.trim();
  test = String(test || '').trim().slice(0, 80);
  if (!test) throw new Error('Chybí test.');
  var v = value === '' || value === null ? '' : Number(String(value).replace(',', '.'));
  if (v !== '' && !(isFinite(v) && v > 0 && v < 100000)) throw new Error('Cíl musí být číslo.');
  var lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var sh = goalsSheet_(true), n = sh.getLastRow(), rows = n > 1 ? sh.getRange(2, 1, n - 1, 2).getValues() : [], row = 0;
    for (var i = 0; i < rows.length; i++) if (String(rows[i][0]).trim() === label && String(rows[i][1]).trim() === test) { row = i + 2; break; }
    if (!row) { if (v === '') return { test: test, goal: null }; row = n + 1; }
    sh.getRange(row, 1, 1, 5).setValues([[label, test, v, v === '' ? '' : new Date(), 'nastavil atlet']]);
    return { test: test, goal: v === '' ? null : v };
  } finally { lock.releaseLock(); }
}


/* ---------- atlet si sám zapíše výsledek testu (do Záznamů testů v plánu) ---------- */
function apiAddTest(k, test, iso, value) {
  var a = must_(k), label = a.label.trim(), t = todayIso_();
  test = String(test || '').trim();
  if (!/^\d{4}-\d\d-\d\d$/.test(String(iso)) || iso > t || iso < addDays_(t, -60)) throw new Error('Datum může být nejvýš 60 dní zpátky a ne dopředu.');
  var v = Number(String(value).replace(',', '.'));
  if (!(isFinite(v) && v > 0 && v < 100000)) throw new Error('Výsledek musí být číslo.');
  var ps = SpreadsheetApp.openById(PLAN_ID), L = ps.getSheetByName('Seznam testů'), Z = ps.getSheetByName('Záznamy testů');
  if (!L || !Z) throw new Error('Testy teď nejdou zapsat. Napiš trenérovi.');
  var unit = null;
  L.getRange(2, 1, Math.max(1, L.getLastRow() - 1), 2).getValues().forEach(function (r) { if (String(r[0]).trim() === test) unit = String(r[1] || '').trim(); });
  if (unit === null) throw new Error('Tenhle test v seznamu není.');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var row = Z.getLastRow() + 1, p = iso.split('-');
    Z.getRange(row, 1, 1, 6).setValues([[new Date(+p[0], +p[1] - 1, +p[2]), label, test, v, unit, 'Zapsal(a) atlet v deníku']]);
  } finally { lock.releaseLock(); }
  cacheDrop_(['plan_tests']);
  return apiTests(k);
}

/* Spusť jednou v editoru (▷ Spustit), aby Google povolil čtení tabulky s plánem kvůli testům. */
function povolitPristup() {
  var n = SpreadsheetApp.openById(PLAN_ID).getName();
  goalsSheet_(false);
  Logger.log('Hotovo, přístup k tabulce „' + n + '“ je povolený.');
}


/* ---------- deníky ostatních (jen čtení: trénink, jak proběhl, minuty, náročnost) ----------
 * Bez poznámek, ranního stavu a spánku. Kdo nechce být vidět, má v listu Přístupy ve sloupci F „NE“. */
function sharing_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(ACCESS), off = {};
  if (!sh || sh.getLastRow() < 2) return off;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(function (r) {
    if (/^ne$/i.test(String(r[5]).trim()) || /^ne$/i.test(String(r[3]).trim())) off[String(r[0]).trim()] = true;
  });
  return off;
}
function apiGroup(k, mon) {
  var me = must_(k);
  if (!/^\d{4}-\d\d-\d\d$/.test(String(mon))) mon = mondayOf_(todayIso_());
  var key = 'grp_' + mon, hit = cacheGet_(key);
  if (!hit) {
    var end = addDays_(mon, 6), vis = visibleUntil_(), off = sharing_();
    hit = athleteSheets_().filter(function (sh) { return !off[sh.getName().trim()]; }).map(function (sh) {
      var days = readTab_(sh).filter(function (x) { return x.iso >= mon && x.iso <= end; }).map(function (x) {
        var o = rowOut_(x, vis);
        return { iso: o.iso, focus: o.focus, plan: o.plan, hidden: o.hidden, act: o.act, min: o.min, rpe: o.rpe };
      });
      return { name: sh.getName().trim(), days: days };
    });
    cachePut_(key, hit, 120);
  }
  var mine = me.label.trim();
  return { mon: mon, me: mine, people: hit.filter(function (p) { return p.name !== mine; }) };
}

/* ---------- zpětná vazba k aplikaci (list „Zpětná vazba“) ---------- */
var FEEDBACK = 'Zpětná vazba';
function feedbackSheet_(create) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(FEEDBACK);
  if (!sh && create) {
    sh = ss.insertSheet(FEEDBACK);
    sh.getRange(1, 1, 1, 5).setValues([['Kdy', 'Atlet', 'Typ', 'Text', 'Odpověď trenéra']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function myFeedback_(label) {
  var sh = feedbackSheet_(false);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().filter(function (r) { return String(r[1]).trim() === label && String(r[3]).trim(); })
    .map(function (r) { return { at: r[0] instanceof Date ? isoOf_(r[0]) : String(r[0]), type: String(r[2] || ''), text: String(r[3]), reply: String(r[4] || '') }; }).reverse();
}
function apiFeedbackList(k) { return myFeedback_(must_(k).label.trim()); }
function apiFeedback(k, type, text) {
  var a = must_(k), label = a.label.trim();
  text = String(text || '').trim().slice(0, 2000);
  type = ['Nefunguje', 'Chci změnit', 'Nápad', 'Líbí se mi'].indexOf(type) >= 0 ? type : 'Nápad';
  if (text.length < 2) throw new Error('Napiš aspoň pár slov.');
  var lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var sh = feedbackSheet_(true);
    sh.getRange(sh.getLastRow() + 1, 1, 1, 4).setValues([[new Date(), label, type, text]]);
  } finally { lock.releaseLock(); }
  return myFeedback_(label);
}


/* ---------- zápis atleta ke schválení (list „Ke schválení“) ----------
 * Trénink dává trenér. Atlet může navíc poslat vlastní trénink, změnu plánu nebo závod.
 * Do listu atleta se nic nezapíše, dokud trenér ve sloupci Stav nezvolí SCHVÁLENO nebo UPRAVENO.
 * Sloupce: A Odesláno | B Atlet | C Den | D Typ | E Trénink | F min | G náročnost | H pozn. atleta |
 *          I Stav | J Poznámka trenéra | K Vyřízeno | L ID (skrytý)
 */
var QUEUE = 'Ke schválení';
var PTYPES = ['Vlastní trénink', 'Změna plánu', 'Závod'];
var PACT = { 'Vlastní trénink': 'SAMA SPLNĚNO', 'Změna plánu': 'SPLNĚNO ČÁSTEČNĚ', 'Závod': 'ZÁVOD' };

function queueSheet_(create) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(QUEUE);
  if (!sh && create) {
    sh = ss.insertSheet(QUEUE, 1);
    sh.getRange(1, 1, 1, 12).setValues([['Odesláno', 'Atlet', 'Den tréninku', 'Typ', 'Trénink (napsal atlet)', 'Délka (min)', 'Náročnost 1–10', 'Poznámka atleta', 'Stav', 'Poznámka trenéra', 'Vyřízeno', 'ID']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(2, 9, 499, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['ČEKÁ', 'SCHVÁLENO', 'UPRAVENO', 'VRÁCENO'], true).build());
    sh.hideColumns(12);
  }
  return sh;
}

function myProposals_(label) {
  var sh = queueSheet_(false);
  if (!sh || sh.getLastRow() < 2) return [];
  var from = addDays_(todayIso_(), -60);
  return sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues()
    .filter(function (r) { return String(r[1]).trim() === label && r[2] instanceof Date && isoOf_(r[2]) >= from; })
    .map(function (r) { return { id: String(r[11]), iso: isoOf_(r[2]), type: String(r[3]), text: String(r[4]), min: numOrEmpty_(r[5]), rpe: numOrEmpty_(r[6]), note: String(r[7] || ''), state: String(r[8] || 'ČEKÁ'), reply: String(r[9] || '') }; })
    .reverse();
}

function apiProposals(k) { return myProposals_(must_(k).label.trim()); }

function apiPropose(k, iso, f) {
  var a = must_(k), label = a.label.trim(), t = todayIso_();
  f = f || {};
  if (!/^\d{4}-\d\d-\d\d$/.test(iso)) throw new Error('Špatné datum.');
  if (iso > t) throw new Error('Posílá se až po tréninku.');
  if (iso < addDays_(t, -30)) throw new Error('Jde poslat jen za posledních 30 dní.');
  var type = PTYPES.indexOf(f.type) >= 0 ? f.type : PTYPES[0];
  var text = String(f.text || '').trim().slice(0, 1500);
  if (text.length < 3) throw new Error('Napiš, co jsi trénoval(a).');
  var m = f.min === '' || f.min == null ? '' : Math.round(Number(f.min));
  if (m !== '' && !(m >= 0 && m <= 600)) throw new Error('Délka musí být 0–600 minut.');
  var p = f.rpe === '' || f.rpe == null ? '' : Math.round(Number(f.rpe));
  if (p !== '' && !(p >= 1 && p <= 10)) throw new Error('Náročnost je 1–10.');
  var pp = iso.split('-');
  var lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var sh = queueSheet_(true);
    sh.getRange(sh.getLastRow() + 1, 1, 1, 12).setValues([[new Date(), label, new Date(+pp[0], +pp[1] - 1, +pp[2], 12), type, text, m, p, String(f.note || '').slice(0, 1000), 'ČEKÁ', '', '', newKey_()]]);
  } finally { lock.releaseLock(); }
  return myProposals_(label);
}

/* trenér změní Stav v listu „Ke schválení“ → propsání do listu atleta */
function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet();
    if (sh.getName() !== QUEUE || e.range.getColumn() > 9 || e.range.getLastColumn() < 9 || e.range.getRow() < 2) return;
    for (var r = Math.max(2, e.range.getRow()); r <= e.range.getLastRow(); r++) handleDecision_(sh, r);
  } catch (err) { /* chyba se zapíše do Poznámky trenéra v handleDecision_ */ }
}

function handleDecision_(sh, r) {
  var v = sh.getRange(r, 1, 1, 12).getValues()[0], state = String(v[8] || '').trim();
  if (String(v[10]) !== '' ) return; /* už vyřízeno */
  if (state === 'VRÁCENO') { sh.getRange(r, 11).setValue(new Date()); return; }
  if (state !== 'SCHVÁLENO' && state !== 'UPRAVENO') return;
  var res = applyProposal_(v);
  if (res !== true) { sh.getRange(r, 10).setValue('⚠ ' + res + (v[9] ? ' · ' + v[9] : '')); sh.getRange(r, 9).setValue('ČEKÁ'); return; }
  sh.getRange(r, 11).setValue(new Date());
}

/* zapíše schválený zápis do listu atleta; vrací true nebo text chyby */
function applyProposal_(v) {
  var ss = SpreadsheetApp.getActive(), label = String(v[1]).trim();
  var tab = ss.getSheetByName(label) || ss.getSheets().filter(function (x) { return x.getName().trim() === label; })[0];
  if (!tab) return 'List atleta „' + label + '“ nenalezen.';
  if (!(v[2] instanceof Date)) return 'Chybí den tréninku.';
  var iso = isoOf_(v[2]);
  var x = readTab_(tab).filter(function (q) { return q.iso === iso; })[0];
  if (!x) return 'Den ' + iso + ' v listu atleta není.';
  var row = x.row, type = String(v[3]), text = String(v[4] || '').trim(), note = String(v[7] || '').trim();
  var plan = String(tab.getRange(row, COL.plan).getValue() || '').trim();
  if (!plan) tab.getRange(row, COL.plan).setValue('✍ ' + text);
  else note = (type === 'Změna plánu' ? 'Změna: ' : 'Navíc: ') + text + (note ? ' · ' + note : '');
  tab.getRange(row, COL.act).setValue(PACT[type] || 'SAMA SPLNĚNO');
  if (v[5] !== '') tab.getRange(row, COL.min).setValue(Number(v[5]));
  if (v[6] !== '') tab.getRange(row, COL.rpe).setValue(Number(v[6]));
  if (note) {
    var old = String(tab.getRange(row, COL.note).getValue() || '').trim();
    if (old.indexOf(note) < 0) tab.getRange(row, COL.note).setValue(old ? old + ' · ' + note : note);
  }
  var g = tab.getRange(row, COL.load);
  if (!g.getFormula() && g.getValue() === '') g.setFormula('=SUM(E' + row + '*F' + row + ')');
  cacheDrop_(['st_' + label + '_7', 'st_' + label + '_28', 'st_' + label + '_90', 'st_' + label + '_0', 'grp_' + mondayOf_(iso)]);
  return true;
}

/* pro trenérskou appku: čekající zápisy všech atletů a rozhodnutí */
function queueList_() {
  var sh = queueSheet_(false);
  if (!sh || sh.getLastRow() < 2) return [];
  var ss = SpreadsheetApp.getActive(), tabs = {};
  var planOf = function (label, iso) {
    if (!(label in tabs)) { var t = ss.getSheetByName(label) || ss.getSheets().filter(function (x) { return x.getName().trim() === label; })[0]; tabs[label] = t ? readTab_(t) : []; }
    var x = tabs[label].filter(function (q) { return q.iso === iso; })[0];
    return x ? { focus: String(x.v[1] || ''), plan: String(x.v[2] || ''), act: String(x.v[3] || '') } : { focus: '', plan: '', act: '' };
  };
  return sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().map(function (r, i) {
    var lab = String(r[1]).trim(), iso = r[2] instanceof Date ? isoOf_(r[2]) : '', pl = iso ? planOf(lab, iso) : {};
    return { row: i + 2, coachFocus: pl.focus || '', coachPlan: pl.plan || '', done: r[10] instanceof Date ? isoOf_(r[10]) : '', id: String(r[11]), sent: r[0] instanceof Date ? r[0].toISOString() : '', athlete: String(r[1]).trim(), iso: r[2] instanceof Date ? isoOf_(r[2]) : '', type: String(r[3]), text: String(r[4]), min: numOrEmpty_(r[5]), rpe: numOrEmpty_(r[6]), note: String(r[7] || ''), state: String(r[8] || ''), reply: String(r[9] || '') };
  });
}
function decide_(id, state, reply, edits) {
  if (['SCHVÁLENO', 'UPRAVENO', 'VRÁCENO'].indexOf(state) < 0) throw new Error('Neznámé rozhodnutí.');
  var sh = queueSheet_(false); if (!sh) throw new Error('List Ke schválení chybí.');
  var ids = sh.getRange(2, 12, Math.max(sh.getLastRow() - 1, 1), 1).getValues().map(function (r) { return String(r[0]); });
  var i = ids.indexOf(String(id)); if (i < 0) throw new Error('Zápis nenalezen.');
  var r = i + 2;
  if (edits) { if ('text' in edits) sh.getRange(r, 5).setValue(edits.text); if ('min' in edits) sh.getRange(r, 6).setValue(edits.min); if ('rpe' in edits) sh.getRange(r, 7).setValue(edits.rpe); }
  if (reply != null) sh.getRange(r, 10).setValue(String(reply).slice(0, 1000));
  sh.getRange(r, 9).setValue(state);
  handleDecision_(sh, r);
  return queueList_();
}

/* ---------- minihra „Sprint na 100 m“ (list „Sprint 100 m“) ----------
 * Sloupce: A Kdy | B Kdo | C Čas (s) | D Reakce (s) | E Stav (OK / ulitý start / nedoběhl / běží) | F Kdo hraje (atlet / trenér)
 * Pokus se zapíše už při startu (Stav „běží“), takže zavřít appku uprostřed běhu pokus nevrátí.
 * Pokusy: 3 denně, +3 když atlet nemá v posledních 7 dnech (bez dneška) žádný den bez zápisu tréninku.
 * Trenér hraje z trenérské appky a zapisuje do stejného listu (Kdo = „Trenér“).
 */
var SPRINT = 'Sprint 100 m', SPRINT_BASE = 3, SPRINT_BONUS = 3, SPRINT_MIN = 7;
function sprintSheet_(create) {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(SPRINT);
  if (!sh && create) {
    sh = ss.insertSheet(SPRINT);
    sh.getRange(1, 1, 1, 6).setValues([['Kdy', 'Kdo', 'Čas (s)', 'Reakce (s)', 'Stav', 'Kdo hraje']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function sprintIso_(x) {
  if (x instanceof Date) return isoOf_(x);
  var s = String(x || '').trim(), m = s.match(/^(\d{4})-(\d\d)-(\d\d)/);
  if (m) return m[0];
  m = s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
function sprintNum_(x) { var n = typeof x === 'number' ? x : parseFloat(String(x || '').replace(',', '.')); return isFinite(n) ? n : null; }
function sprintRows_() {
  var sh = sprintSheet_(false);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().map(function (r, i) {
    return { row: i + 2, at: r[0], iso: sprintIso_(r[0]), n: String(r[1] || '').trim(), t: sprintNum_(r[2]), st: String(r[4] || '').trim() };
  });
}
function sprintBonus_(a) {
  var t = todayIso_(), from = addDays_(t, -7), seen = 0, miss = 0;
  readTab_(a.sheet).forEach(function (x) {
    if (x.iso < from || x.iso >= t) return;
    seen++;
    if (!String(x.v[3] || '').trim()) miss++;
  });
  return seen > 0 && miss === 0;
}
function sprintState_(a, rows) {
  var me = a.label.trim(), t = todayIso_(), mon = mondayOf_(t), W = {}, Al = {}, used = 0;
  rows.forEach(function (r) {
    if (r.n === me && r.iso === t) used++;
    if (r.st !== 'OK' || !(r.t >= SPRINT_MIN)) return;
    if (!(r.n in Al) || r.t < Al[r.n]) Al[r.n] = r.t;
    if (r.iso >= mon && r.iso <= t && (!(r.n in W) || r.t < W[r.n])) W[r.n] = r.t;
  });
  var srt = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (x, y) { return x[1] - y[1]; }); };
  var bonus = sprintBonus_(a);
  return { me: me, limit: SPRINT_BASE + (bonus ? SPRINT_BONUS : 0), used: used, bonus: bonus, bonusN: SPRINT_BONUS, pb: Al[me] || null, week: srt(W), all: srt(Al) };
}
function apiSprint(k) { return sprintState_(must_(k), sprintRows_()); }
function apiSprintStart(k) {
  var a = must_(k), lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var s = sprintState_(a, sprintRows_());
    if (s.used >= s.limit) throw new Error('Pokusy na dnešek došly. Zítra zase!');
    var sh = sprintSheet_(true), r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, 6).setValues([[new Date(), a.label.trim(), '', '', 'běží', 'atlet']]);
    return r;
  } finally { lock.releaseLock(); }
}
function apiSprintEnd(k, row, t, react, st) {
  var a = must_(k), me = a.label.trim(), lock = LockService.getDocumentLock(); lock.waitLock(10000);
  try {
    var sh = sprintSheet_(false);
    row = Number(row);
    if (!sh || !(row >= 2) || row > sh.getLastRow()) throw new Error('Pokus nenalezen.');
    var v = sh.getRange(row, 1, 1, 5).getValues()[0];
    if (String(v[1]).trim() !== me || String(v[4]) !== 'běží') throw new Error('Pokus už je uložený.');
    var age = v[0] instanceof Date ? (new Date() - v[0]) / 1000 : 0;
    st = ['OK', 'ulitý start', 'nedoběhl'].indexOf(st) >= 0 ? st : 'nedoběhl';
    t = sprintNum_(t); react = sprintNum_(react);
    /* nesmyslný čas (rychlejší než fyzika hry dovolí nebo delší, než pokus trval) se nepočítá */
    if (st === 'OK' && (!(t >= SPRINT_MIN) || t > 60 || (age && t > age + 5))) st = 'neplatný';
    sh.getRange(row, 3, 1, 3).setValues([[st === 'OK' ? Math.round(t * 100) / 100 : '', react != null && react >= 0 && react < 10 ? Math.round(react * 1000) / 1000 : '', st]]);
  } finally { lock.releaseLock(); }
  return sprintState_(a, sprintRows_());
}
