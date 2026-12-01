/* The Fernando Mendoza Experience — game engine.
   All dialogue, roster, scenarios and overlay positions live in /data/*.json. */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const wait = ms => new Promise(r => setTimeout(r, ms));
let rand = Math.random;
const R = (a, b) => Math.floor(rand() * (b - a + 1)) + a;
const pick = a => a[Math.floor(rand() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 50;

// ---------------------------------------------------------------- data
const D = {};
async function loadData() {
  const names = ['config', 'roster', 'mom', 'media', 'situations', 'events', 'commentary', 'scenes', 'social', 'variety', 'nights', 'faith', 'circle', 'guide'];
  await Promise.all(names.map(async n => { const r = await fetch(`data/${n}.json`); D[n] = await r.json(); }));
  D.rosterBuiltIn = D.roster;
  applyRoster(loadRosterOverride());
  PT.player = D.config.player.portrait;
  const imgs = new Set(); Object.values(D.scenes).forEach(sc => { if (sc && sc.img) { imgs.add(sc.img); ['variants', 'moods'].forEach(k => sc[k] && Object.entries(sc[k]).forEach(([n, v]) => n !== '_help' && imgs.add(v))); } });
  imgs.forEach(src => { const im = new Image(); im.src = src; });
}
// ---------------------------------------------------------------- roster (built-in, or pasted from nfl.com in Settings)
const ROSTERKEY = 'fme-roster-v1';
function loadRosterOverride() { try { return JSON.parse(localStorage.getItem(ROSTERKEY) || 'null'); } catch (e) { return null; } }
function applyRoster(override) {
  const base = D.rosterBuiltIn.players;
  let list = base.map(p => ({ ...p }));
  if (override && override.players && override.players.length) {
    const byName = Object.fromEntries(base.map(p => [p.name.toLowerCase(), p]));
    list = override.players.map(p => {
      const known = byName[p.name.toLowerCase()];
      if (known) return { ...known, number: p.number, portrait: { card: { number: p.number, pos: known.position } } };
      return { id: p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name: p.name, number: p.number, position: p.position, portrait: { card: { number: p.number, pos: p.position } }, starter: false, featured: false };
    });
    // keep the sim and locker room working even if a starter left the team
    const has = pos => list.some(p => p.starter !== false && p.position === pos);
    if (!list.some(p => p.position === 'RB')) list.push({ ...base.find(p => p.position === 'RB') });
    ['WR', 'TE'].forEach(pos => { if (!has(pos)) { const p = list.find(x => x.position === pos); if (p) { p.starter = true; p.featured = true; } } });
    ['left', 'center', 'right'].forEach(slot => { if (!list.some(p => p.lockerSlot === slot)) { const p = list.find(x => /WR|TE/.test(x.position) && !x.lockerSlot) || list[0]; p.lockerSlot = slot; } });
    list.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  }
  D.roster = list.filter(p => p.name !== D.config.player.name);
  D.rosterInfo = override ? { source: 'pasted', date: override.date, count: D.roster.length } : { source: 'built-in', date: D.rosterBuiltIn.updated, count: D.roster.length };
  D.roster.forEach(m => { m.img = portraitSrc(m.portrait); m.imgHidden = m.portrait.card ? jerseyCard({ ...m.portrait.card, number: '?' }) : m.img; m.first = m.name.split(' ')[0]; });
}
// Parses text copied from nfl.com/teams/<team>/roster (select the table, copy, paste). Tab, pipe or space separated.
function parseRoster(text) {
  const POS = 'QB|RB|FB|WR|TE|OT|OG|G|C|T|OL|DE|DT|NT|DL|LB|ILB|OLB|MLB|CB|S|SAF|FS|SS|DB|K|P|LS|KR|PR';
  const re = new RegExp(`^\\s*([A-Za-z][A-Za-z.'’\\- ]*?[A-Za-z.])\\s*[\\t|, ]\\s*(\\d{1,2}|—|-)?\\s*[\\t|, ]?\\s*(${POS})\\b(?:\\s*[\\t|, ]\\s*([A-Z]{2,4}))?`);
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.replace(/\s{2,}/g, '\t').match(re); if (!m) continue;
    const [, name, num, pos, status] = m; if (!num || !/\d/.test(num)) continue;
    if (status && status !== 'ACT') continue;
    if (/^(player|name)$/i.test(name)) continue;
    if (out.some(p => p.name === name.trim())) continue;
    out.push({ name: name.trim(), number: +num, position: pos });
  }
  return out;
}
const PT = { mom: 'img/portraits/mom.webp', reporter: 'img/portraits/reporter.webp', player: '' };

// pixel-face generator for roster entries without painted portraits
function pixelFace(o) {
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
  const P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const H = o.hair;
  P(0, 0, 16, 16, o.bg || '#5a46a8');
  if (o.style === 'locs') { P(3, 2, 10, 3, H); P(2, 4, 2, 9, H); P(12, 4, 2, 9, H); }
  P(2, 13, 12, 3, '#18181c'); P(3, 13, 2, 1, '#c9c6dc'); P(11, 13, 2, 1, '#c9c6dc');
  P(6, 11, 4, 2, o.skin); P(4, 3, 8, 9, o.skin); P(3, 6, 1, 3, o.skin); P(12, 6, 1, 3, o.skin);
  const st = { short: () => { P(4, 2, 8, 2, H); P(4, 4, 1, 1, H); P(11, 4, 1, 1, H); }, headband: () => { P(4, 2, 8, 2, H); P(4, 4, 8, 1, '#f0f0f0'); },
    locs: () => P(4, 2, 8, 1, H), cap: () => { P(3, 1, 10, 3, o.hat || '#1b1b1b'); P(10, 4, 5, 1, o.hat || '#1b1b1b'); P(6, 2, 3, 1, '#c9c6dc'); } };
  (st[o.style] || st.short)();
  P(5, 6, 2, 1, '#2a1a10'); P(9, 6, 2, 1, '#2a1a10'); P(6, 7, 1, 1, '#111'); P(9, 7, 1, 1, '#111');
  P(6, 9, 4, 1, '#8a3030'); P(5, 8, 1, 1, '#8a3030'); P(10, 8, 1, 1, '#8a3030');
  return c.toDataURL();
}
function jerseyCard(c) {
  const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d');
  g.fillStyle = '#4a2f8c'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5b3aa6'; for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 64, 2);
  g.fillStyle = '#121216'; g.fillRect(10, 18, 44, 46); g.fillRect(2, 20, 12, 16); g.fillRect(50, 20, 12, 16);
  g.fillStyle = '#c9c6dc'; g.fillRect(2, 30, 12, 3); g.fillRect(50, 30, 12, 3); g.fillRect(24, 18, 16, 3); g.fillRect(27, 21, 10, 3); g.fillRect(30, 24, 4, 2);
  g.fillStyle = '#e3dcff'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(c.number), 32, 44);
  g.fillStyle = '#ffc62b'; g.font = 'bold 8px monospace'; g.fillText(c.pos, 32, 8);
  return k.toDataURL();
}
const portraitSrc = p => typeof p === 'string' ? p : p.card ? jerseyCard(p.card) : pixelFace(p.pixel || p);
const COACH = () => PT.coach || (PT.coach = D.config.coachPortrait || pixelFace({ skin: '#c98d68', hair: '#333', style: 'cap', bg: '#3b2f7a' }));

// ---------------------------------------------------------------- variety: remembers what you've seen across seasons
const HISTKEY = 'fme-history-v1';
let HIST = {}; try { HIST = JSON.parse(localStorage.getItem(HISTKEY) || '{}'); } catch (e) { }
function seen(id) { HIST[id] = (HIST[id] || 0) + 1; try { localStorage.setItem(HISTKEY, JSON.stringify(HIST)); } catch (e) { } }
// pick n items, preferring the ones seen least often in this and past seasons
function freshPick(items, n, prefix, idOf = x => x.id || x) {
  const scored = shuffle(items).map(x => ({ x, s: (HIST[prefix + ':' + idOf(x)] || 0) + rand() * .5 }));
  scored.sort((a, b) => a.s - b.s);
  const out = scored.slice(0, n).map(o => o.x); out.forEach(x => seen(prefix + ':' + idOf(x))); return out;
}
const freshOne = (items, prefix, idOf) => freshPick(items, 1, prefix, idOf)[0];
const twist = () => (S && S.twist && D.variety.twists.find(t => t.id === S.twist)) || {};
const mods = () => (S && S.mods) || {};

// ---------------------------------------------------------------- settings, sound
const SETKEY = 'fme-settings-v1', SAVEKEY = 'fme-save-v1';
let settings = { instant: false, reduced: false, muted: false, music: true, vol: 35 };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETKEY) || '{}')); } catch (e) { }
function saveSettings() { try { localStorage.setItem(SETKEY, JSON.stringify(settings)); } catch (e) { } document.body.classList.toggle('rm', settings.reduced); }
let ac = null;
const SFX = {
  blip: [[880], .02, 'square', .018], select: [[660, 990], .09, 'square', .045], next: [[520], .05, 'square', .035],
  up: [[660, 880, 1100], .16, 'square', .04], down: [[330, 247], .2, 'square', .04], tick: [[1250], .03, 'square', .025],
  ring: [[740, 988, 740, 988, 740, 988], .6, 'triangle', .06], whistle: [[1900, 2300, 1900], .35, 'sine', .04],
  td: [[523, 659, 784, 1047], .55, 'square', .05], hang: [[440, 330], .18, 'square', .035], cheer: [[300, 380, 300, 420], .5, 'sawtooth', .02]
};
function sfx(n) {
  if (settings.muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const [fr, dur, type, vol] = SFX[n]; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; const t0 = ac.currentTime;
    fr.forEach((f, i) => o.frequency.setValueAtTime(f, t0 + i * dur / fr.length));
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + dur + .02);
  } catch (e) { }
}

// ---------------------------------------------------------------- music (starts on the first tap; browsers block autoplay)
const MUSIC = document.getElementById('music');
function musicUpdate() {
  if (!MUSIC) return;
  MUSIC.volume = Math.max(0, Math.min(1, (settings.vol ?? 35) / 100));
  if (settings.music && !document.hidden) { const p = MUSIC.play(); if (p && p.catch) p.catch(() => { }); }
  else MUSIC.pause();
  const pb = document.getElementById('pMusic'); if (pb) pb.textContent = `🎵 MUSIC: ${settings.music ? 'ON' : 'OFF'}`;
}
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, function first() { musicUpdate(); document.removeEventListener(ev, first); }, { once: true }));
document.addEventListener('visibilitychange', musicUpdate);

// ---------------------------------------------------------------- state
let S = null;
function newState() {
  const C = D.config;
  return { v: 1, week: 0, day: 0, slot: 0, phase: 'week', stats: { ...C.startStats }, missed: 1, contactToday: false, textedToday: false, studiedToday: false,
    lastAction: null, lateSlot: false, momTopic: null, usedTopics: [], promise: false, callback: null, flags: {}, known: [], facts: [], trust: {}, extra: {},
    quotes: [], tags: [], usedFollow: [], usedQ: [], lastStyles: [], mateAsked: [], headline: pick(D.variety.openingHeadlines),
    weekEvents: freshPick(D.events.events.map(e => e.id), 6, 'ev'), morningDone: false, introDone: false, results: [], wrongNames: [], composure: 0,
    socialQuotes: [], pbLevel: 0, energyLog: [C.startStats.energy], lastOpener: null, styleCount: {}, gameSeed: null, seasonTitles: [] };
}
function save() { try { if (S) localStorage.setItem(SAVEKEY, JSON.stringify(S)); } catch (e) { } }
function loadSave() { try { const s = JSON.parse(localStorage.getItem(SAVEKEY) || 'null'); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
const known = id => S.known.includes(id);
const learn = id => { if (!known(id)) S.known.push(id); };
const mate = id => D.roster.find(m => m.id === id);
const opp = () => D.config.season[Math.min(S.week, D.config.season.length - 1)];
const record = () => { const w = S.results.filter(r => r.win).length; return `${w}-${S.results.length - w}`; };

// conditions: "mom>=60", "missed==0&&lastWin", "knows:marcus-reed", "!flag"
function cond(str, ctx = {}) {
  if (!str) return true;
  return str.split('&&').every(term => {
    term = term.trim();
    if (term.startsWith('knows:')) return known(term.slice(6));
    const m = term.match(/^(!?)(\w+)\s*(>=|<=|==|>|<)?\s*(-?\d+)?$/); if (!m) return false;
    const [, neg, k, op, num] = m;
    let v = k in ctx ? ctx[k] : k in S.stats ? S.stats[k] : k === 'missed' ? S.missed : k === 'day' ? S.day : k === 'week' ? S.week : !!S.flags[k];
    let r = op ? ({ '>=': v >= +num, '<=': v <= +num, '==': v == +num, '>': v > +num, '<': v < +num })[op] : !!v;
    return neg ? !r : r;
  });
}
function fill(str, v = {}) {
  const o = opp(); const last = S.results.at(-1);
  const base = { player: D.config.player.name, opponent: o.opponent, missed: S.missed, lastScore: last ? `a ${last.us}-${last.them} ${last.win ? 'win' : 'loss'}` : 'that practice', ...v };
  return String(str).replace(/\{(\w+)\}/g, (m, k) => k in base ? base[k] : m);
}

// ---------------------------------------------------------------- HUD, scenes, overlays, popups
const LBL = { pr: 'PR', mom: 'MOM', study: 'STUDY', chem: 'CHEMISTRY', energy: 'ENERGY' };
const SHORT = { pr: 'PR', mom: 'MOM', study: 'STUDY', chem: 'CHEM', energy: 'NRG' };
const seg = (v, n = 5) => { const k = Math.round(v / 100 * n); let s = ''; for (let i = 0; i < n; i++) s += `<i class="${i < k ? 'on' : ''}"></i>`; return `<span class="seg ${v < 25 ? 'low' : ''}">${s}</span>`; };
function hud() {
  const h = $('#hud');
  const tools = `<span class="tools"><button id="bPause" aria-label="Pause menu">⏸</button><button id="bHelp" aria-label="How to play">?</button><button id="bSnd" aria-label="Toggle sound">${settings.muted ? '🔇' : '🔊'}</button><button id="bSet" aria-label="Settings">⚙</button></span>`;
  if (!S) { h.innerHTML = `<span class="when">LAS VEGAS</span>${tools}`; }
  else {
    const wk = String(opp().week || S.week + 1).padStart(2, '0');
    const when = S.phase === 'sunday' ? `<b>SUNDAY</b><span class="sep"></span><b>GAME DAY</b>` : `${D.config.days[S.day]}<span class="sep"></span><b>${D.config.slots[Math.min(S.slot, 2)]}</b>`;
    const m = ['pr', 'mom', 'study', 'chem', 'energy'].map(k => `<span class="meter"><span class="full">${LBL[k]}</span><span class="short">${SHORT[k]}</span> ${seg(S.stats[k])}</span>`).join('');
    h.innerHTML = `<span class="when">WEEK ${wk}<span class="sep"></span>${when}</span><span class="meters">${m}</span>${tools}`;
  }
  $('#bSnd').onclick = e => { e.stopPropagation(); settings.muted = !settings.muted; saveSettings(); hud(); sfx('select'); };
  $('#bSet').onclick = e => { e.stopPropagation(); openSettings(); };
  $('#bHelp').onclick = e => { e.stopPropagation(); openGuide(); };
  $('#bPause').onclick = e => { e.stopPropagation(); openPause(); };
}
let SC = null, SCKEY = '';
function sceneImg(key, variant) {
  const sc = D.scenes[key];
  if (key === 'home' && sc.variants) return sc.variants[variant ?? (S ? S.slot : 2)] || sc.img;
  if (key === 'call' && sc.moods && S) return sc.moods[moodLabel()] || sc.img;
  return sc.img;
}
function setBg(src) { const bg = $('#bg'); if (!bg.src.endsWith(src)) bg.src = src; }
function scene(key, variant) {
  SCKEY = key; SC = D.scenes[key];
  setBg(sceneImg(key, variant));
  $('#stage').style.setProperty('--ar', `${SC.w}/${SC.h}`); $('#stage').style.setProperty('--arn', SC.w / SC.h);
  $('#ov').innerHTML = ''; $('#pops').innerHTML = '';
  const cv = $('#cv'); cv.hidden = true; stopAnim();
  applyZoom();
  hud();
}
function applyZoom() {
  const w = $('#world'), st = $('#stage'); w.style.transform = ''; st.classList.remove('zoomed');
  if (!SC || !SC.zoom || st.clientWidth >= 640) return;
  const [x0, y0, x1, y1] = SC.zoom; const s = SC.w / (x1 - x0); const cy = (y0 + y1) / 2;
  let ty = SC.h / 2 - cy * s; ty = Math.min(0, Math.max(SC.h - SC.h * s, ty));
  w.style.transform = `translate(${-x0 * s / SC.w * 100}%, ${ty / SC.h * 100}%) scale(${s})`; st.classList.add('zoomed');
}
window.addEventListener('resize', () => SC && applyZoom());
function box(b) { return `left:${b[0] / SC.w * 100}%;top:${b[1] / SC.h * 100}%;width:${(b[2] - b[0]) / SC.w * 100}%;height:${(b[3] - b[1]) / SC.h * 100}%`; }
function zone(b, cls = '', html = '', tag = 'div') { const el = document.createElement(tag); el.className = 'z ' + cls; el.style.cssText = box(b); el.innerHTML = html; $('#ov').appendChild(el); return el; }
function polyZone(pts, cls, html = '') {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const el = zone(b, cls, html); const w = b[2] - b[0], h = b[3] - b[1];
  el.style.clipPath = `polygon(${pts.map(p => `${(p[0] - b[0]) / w * 100}% ${(p[1] - b[1]) / h * 100}%`).join(',')})`; return el;
}
function popup(items) {
  if (!items.length || !SC) return;
  const b = SC.popups || [SC.w * .3, 20, SC.w * .7, 120];
  const el = document.createElement('div'); el.className = 'pop'; el.style.cssText = box(b);
  items.forEach((it, i) => { const s = document.createElement('span'); s.className = it.c || 'gold'; s.textContent = it.t; s.style.animationDelay = (i * .12) + 's'; el.appendChild(s); });
  $('#pops').appendChild(el); setTimeout(() => el.remove(), 2800);
}
// apply stat effects with popups
function fx(eff = {}, extra = [], silent = false) {
  const items = []; const M = mods(), T = twist();
  eff = { ...eff };
  for (const k in eff) {
    if (typeof eff[k] !== 'number' || !(k in (S ? S.stats : {}))) continue;
    let v = eff[k];
    if (v > 0) v *= (M.gain || {})[k] || 1; else v *= (M.loss || {})[k] || 1;
    v *= (T.mult || {})[k] || 1; if (v < 0) v *= (T.loss || {})[k] || 1;
    if (k === 'energy' && v < 0) v *= T.energyCostMult || 1;
    eff[k] = Math.round(v);
  }
  for (const k in eff) {
    const v = typeof eff[k] === 'number' ? eff[k] : 0; if (!v) continue;
    if (k === 'composure') { S.composure += v; continue; }
    if (!(k in S.stats)) continue;
    S.stats[k] = clamp(S.stats[k] + v);
    items.push({ t: `${LBL[k]} ${v > 0 ? '+' : ''}${v}`, c: v > 0 ? 'up' : 'down' });
  }
  extra.filter(Boolean).forEach(t => items.push({ t, c: 'gold' }));
  if (!silent) { popup(items); if (items.some(i => i.c === 'up')) sfx('up'); else if (items.some(i => i.c === 'down')) sfx('down'); }
  hud(); if (SCKEY === 'call') refreshCall(); if (SCKEY === 'media') refreshMedia(); save();
}

// ---------------------------------------------------------------- dialogue (typewriter)
let sayToken = 0, typeIv = null, timerIv = null, tapHandler = null;
function clearTimer() { clearInterval(timerIv); timerIv = null; $('#tm').hidden = true; const st = document.querySelector('.sceneTimer'); if (st) st.style.visibility = 'hidden'; }
function startTimer(secs, onEnd) {
  const tm = $('#tm'); const st = $('#stage').classList.contains('zoomed') ? null : document.querySelector('.sceneTimer'); let left = secs;
  const draw = () => { const t = `0:${String(left).padStart(2, '0')}`; tm.innerHTML = `TIMER<b>${t}</b>`; tm.classList.toggle('hot', left <= 3); if (st) { st.style.visibility = 'visible'; st.innerHTML = `${st.dataset.label || 'TIMER'}<b>${t}</b>`; st.classList.toggle('hot', left <= 3); } };
  tm.hidden = !!st; draw();
  window._timerEnd = () => { clearTimer(); onEnd(); };
  timerIv = setInterval(() => { left--; draw(); if (left <= 3 && left > 0) sfx('tick'); if (left <= 0) { clearTimer(); onEnd(); } }, 1000);
}
function say(o) {
  return new Promise(resolve => {
    const tok = ++sayToken; clearInterval(typeIv); clearTimer();
    $('#nm').textContent = o.speaker ? o.speaker + ':' : '';
    const pt = $('#pt'); if (o.portrait) { pt.src = o.portrait; pt.hidden = false; } else pt.hidden = true;
    const ch = $('#ch'); ch.innerHTML = ''; ch.className = o.grid ? 'grid' : o.wrap ? 'wrap' : '';
    const more = $('#more'); more.hidden = true;
    const tx = $('#tx'); const full = o.text || ''; let i = 0, done = false, locked = false;
    tx.textContent = '';
    const finish = () => {
      if (done || tok !== sayToken) return; done = true; clearInterval(typeIv); tx.textContent = full;
      if (o.note) tx.insertAdjacentHTML('beforeend', `<span class="note">${esc(o.note)}</span>`);
      if (!o.choices || !o.choices.length) { if (o.noWait) { tapHandler = null; return; } more.hidden = false; return; }
      o.choices.forEach((c, idx) => {
        const b = document.createElement('button'); b.className = 'btn' + (c.cls ? ' ' + c.cls : ''); if (c.id) b.dataset.id = c.id;
        b.innerHTML = c.html || `${o.keys ? `<span class="k">${'ABCDEF'[idx]}</span>` : ''}<span>${esc(c.text)}</span>${c.sub ? `<span class="sub">${esc(c.sub)}</span>` : ''}`;
        b.disabled = !!c.disabled;
        b.onclick = e => {
          e.stopPropagation(); if (locked || tok !== sayToken) return; locked = true;
          [...ch.children].forEach(x => x.disabled = true); b.classList.add('pick'); sfx('select'); clearTimer();
          c._btn = b; setTimeout(() => resolve(c), settings.reduced ? 40 : 170);
        };
        ch.appendChild(b);
      });
      if (o.timer) startTimer(o.timer, () => { if (locked || tok !== sayToken) return; locked = true; [...ch.children].forEach(x => x.disabled = true); resolve({ timeout: true }); });
    };
    tapHandler = () => {
      if (tok !== sayToken) return;
      if (!done) { finish(); return; }
      if (!o.choices || !o.choices.length) { if (o.noWait) return; tapHandler = null; sfx('next'); resolve(null); }
    };
    if (settings.instant || !full) finish();
    else {
      const cps = D.config.typewriterCps || 30;
      typeIv = setInterval(() => { if (tok !== sayToken) { clearInterval(typeIv); return; } i++; tx.textContent = full.slice(0, i); if (i % 3 === 0) sfx('blip'); if (i >= full.length) finish(); }, 1000 / cps);
    }
    if (o.noWait) resolve(null);
  });
}
$('#dlg').addEventListener('click', () => tapHandler && tapHandler());
document.addEventListener('keydown', e => {
  if (!$('#modal').hidden) { if (e.key === 'Escape') closeSettings(); return; }
  if (!$('#guide').hidden || !$('#pause').hidden) return;
  if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement && document.activeElement.classList.contains('btn')) return; e.preventDefault(); tapHandler && tapHandler(); }
  const k = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5 }[e.key.toLowerCase()];
  if (k !== undefined) { const b = $('#ch').children[k]; if (b && !b.disabled) b.click(); }
});
const flash = (btn, ok) => btn && btn.classList.add(ok ? 'right' : 'wrong');

// ---------------------------------------------------------------- settings modal
function openSettings() {
  $('#setMusic').checked = settings.music !== false; $('#setVol').value = settings.vol ?? 35;
  $('#setInstant').checked = settings.instant; $('#setReduced').checked = settings.reduced; $('#setSound').checked = !settings.muted;
  $('#modal').hidden = false; rosterStatus(); $('#setClose').focus();
}
function closeSettings() { $('#modal').hidden = true; }
$('#setInstant').onchange = e => { settings.instant = e.target.checked; saveSettings(); };
$('#setReduced').onchange = e => { settings.reduced = e.target.checked; saveSettings(); };
$('#setSound').onchange = e => { settings.muted = !e.target.checked; saveSettings(); hud(); };
$('#setMusic').onchange = e => { settings.music = e.target.checked; saveSettings(); musicUpdate(); };
$('#setVol').oninput = e => { settings.vol = +e.target.value; saveSettings(); musicUpdate(); };
$('#setClose').onclick = closeSettings;
function rosterStatus() { const r = D.rosterInfo; if (!r) return; $('#rosterStatus').textContent = `Roster: ${r.source === 'pasted' ? 'pasted from NFL.com' : 'built in'} · ${r.count} players${r.date ? ' · ' + r.date : ''}`; }
$('#rosterUse').onclick = () => {
  const players = parseRoster($('#rosterPaste').value);
  if (players.length < 15) { $('#rosterStatus').textContent = `Found only ${players.length} players. Copy the whole roster table and paste again.`; return; }
  const ov = { date: new Date().toISOString().slice(0, 10), players };
  try { localStorage.setItem(ROSTERKEY, JSON.stringify(ov)); } catch (e) { }
  applyRoster(ov); $('#rosterPaste').value = ''; rosterStatus(); sfx('up');
};
$('#rosterReset').onclick = () => { try { localStorage.removeItem(ROSTERKEY); } catch (e) { } applyRoster(null); rosterStatus(); };
$('#setReset').onclick = () => { if ($('#setReset').dataset.sure) { try { localStorage.removeItem(SAVEKEY); } catch (e) { } location.reload(); } else { $('#setReset').dataset.sure = 1; $('#setReset').textContent = 'Tap again to erase everything'; } };
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeSettings(); });

// ---------------------------------------------------------------- how to play
let guideTab = 'basics';
function openGuide(tab) {
  if (!D.guide) return; if (tab) guideTab = tab;
  const secs = D.guide.sections;
  $('#gTabs').innerHTML = secs.map(s => `<button data-t="${s.id}" class="${s.id === guideTab ? 'on' : ''}">${s.icon} ${esc(s.title)}</button>`).join('');
  const s = secs.find(x => x.id === guideTab) || secs[0];
  $('#gBody').innerHTML = `${s.intro ? `<p class="gi">${esc(s.intro)}</p>` : ''}<dl>${s.items.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
  $('#gBody').scrollTop = 0;
  $('#guide').hidden = false;
}
$('#gTabs').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) { guideTab = b.dataset.t; openGuide(); b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } });
$('#gClose').onclick = () => { $('#guide').hidden = true; };
$('#guide').addEventListener('click', e => { if (e.target.id === 'guide') $('#guide').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#guide').hidden) $('#guide').hidden = true; }, true);

// ---------------------------------------------------------------- pause menu (the game waits while it's open: nothing advances without a tap)
let pausedTimer = null;
function openPause() {
  $('#pJournal').hidden = !(S && S.faith && S.faith.journal && S.faith.journal.length);
  $('#pQuit').hidden = !S;
  $('#pInfo').textContent = S ? `Week ${String(opp().week).padStart(2, '0')} · ${S.phase === 'sunday' ? 'Sunday' : cap(D.config.days[S.day] || '')} · Record ${record()} · Progress is saved.` : 'Progress saves automatically.';
  // freeze any running countdown
  if (timerIv) { pausedTimer = timerIv; clearInterval(timerIv); timerIv = null; window._resumeTimer = true; }
  $('#pause').hidden = false; $('#pResume').focus(); sfx('select');
}
function closePause() {
  $('#pause').hidden = true; sfx('next');
  const tv = document.querySelector('#tm b, .sceneTimer b');
  if (window._resumeTimer && tv) {
    window._resumeTimer = false;
    let left = parseInt((tv.textContent.split(':')[1]) || '5', 10);
    timerIv = setInterval(() => { left--; document.querySelectorAll('#tm b, .sceneTimer b').forEach(e => e.textContent = '0:' + String(Math.max(0, left)).padStart(2, '0')); if (left <= 0) { clearInterval(timerIv); timerIv = null; if (window._timerEnd) window._timerEnd(); } }, 1000);
  }
}
$('#pResume').onclick = closePause;
$('#pMusic').onclick = () => { settings.music = !settings.music; saveSettings(); musicUpdate(); };
$('#pHelp').onclick = () => openGuide();
$('#pSet').onclick = () => openSettings();
$('#pJournal').onclick = () => {
  const j = (S.faith.journal || []).slice().reverse().slice(0, 40);
  $('#pInfo').innerHTML = `<div id="jView">${j.map(e => `<div><b>Wk ${e.w} · ${esc(e.d)}</b>${esc(e.text)}</div>`).join('')}</div>`;
};
$('#pQuit').onclick = () => { save(); location.reload(); };
$('#pause').addEventListener('click', e => { if (e.target.id === 'pause') closePause(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return;
  if (!$('#guide').hidden || !$('#modal').hidden) return;
  if (e.key !== 'Escape' && document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName)) return;
  e.preventDefault(); $('#pause').hidden ? openPause() : closePause();
});

// ---------------------------------------------------------------- title & main loop
let pressedStart = false;
function pressStart() {
  if (pressedStart) return Promise.resolve();
  const el = $('#press'); el.style.setProperty('--ps-art', `url("${D.scenes.title.img}")`); el.hidden = false; el.focus();
  return new Promise(res => {
    const go = e => {
      if (e && e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
      if (e) { e.preventDefault(); e.stopPropagation(); }
      el.removeEventListener('click', go); document.removeEventListener('keydown', go, true);
      pressedStart = true; sfx('up'); if (typeof musicUpdate === 'function') musicUpdate();
      el.classList.add('out'); setTimeout(() => { el.hidden = true; el.classList.remove('out'); res(); }, settings.reduced ? 0 : 450);
    };
    el.addEventListener('click', go); document.addEventListener('keydown', go, true);
  });
}
async function title() {
  await pressStart();
  S = null; scene('title');
  zone(SC.logo, 'title', `<h1>THE FERNANDO<br>MENDOZA<br>EXPERIENCE</h1><p>A QB LIFE SIM · LAS VEGAS</p>`);
  const saved = loadSave();
  const ch = [];
  if (saved) ch.push({ text: `CONTINUE · WEEK ${String((D.config.season[saved.week] || {}).week || saved.week + 1).padStart(2, '0')} · ${saved.phase === 'sunday' ? 'SUNDAY' : D.config.days[saved.day] || ''}`, v: 'cont' });
  ch.push({ text: saved ? 'NEW SEASON' : 'START SEASON', v: 'new' }, { text: 'HOW TO PLAY', v: 'help' }, { text: 'SETTINGS', v: 'set' });
  for (;;) {
    const c = await say({ text: `You're ${D.config.player.name}, starting quarterback in Las Vegas. Every week: the media, Mom, and the playbook all want your time. Sunday, it all counts.`, choices: ch });
    if (c.v === 'set') { openSettings(); continue; }
    if (c.v === 'help') { openGuide('basics'); continue; }
    S = c.v === 'cont' ? saved : newState(); S.socialQuotes = S.socialQuotes || []; if (c.v === 'new') await seasonSetup(); save(); break;
  }
  await play();
}
async function seasonSetup() {
  scene('title');
  const V = D.variety, j = V.startJitter || 0;
  for (const k of ['pr', 'mom', 'study', 'chem']) S.stats[k] = clamp(S.stats[k] + R(-j, j), 10, 90);
  S.missed = R(0, 2);
  const offers = freshPick(V.archetypes, 3, 'arch');
  zone([0, 0, SC.w, SC.h], 'title', `<h1>PICK YOUR<br>ROOKIE STYLE</h1><p>A DIFFERENT 3 EVERY SEASON</p>`);
  const c = await say({ text: 'Every rookie has a style. It changes how your season plays.', choices: offers.map(a => ({ text: a.title, sub: '', a, html: `<span><b class="arch-t">${esc(a.title)}</b><br><span class="arch-d">${esc(a.text)}</span></span>` })) });
  const a = c.a;
  S.archetype = a.id; S.mods = { gain: a.gain || {}, loss: a.loss || {}, overnight: a.overnight || 0, nightOwl: !!a.nightOwl };
  for (const k in (a.start || {})) S.stats[k] = clamp(S.stats[k] + a.start[k]);
  if (a.missed !== undefined) S.missed = a.missed;
  S.energyLog = [S.stats.energy];
}
async function play() {
  while (S.week < D.config.season.length) {
    if (S.phase === 'week') { await weekDays(); S.phase = 'sunday'; save(); }
    if (S.phase === 'sunday') await sunday();
  }
  await seasonEnd();
}
async function weekDays() {
  if (!S.introDone) { await weekIntro(); S.introDone = true; save(); }
  while (S.day < 6) {
    if (S.slot === 0 && !S.morningDone) { S.morningDone = true; save(); await morning(); save(); }
    while (S.slot < 3) { await hubTurn(); save(); }
    await night(); save();
  }
}
async function weekIntro() {
  scene('home');
  if (!S.twist) {
    const t = freshOne(D.variety.twists.filter(x => x.id !== S.lastTwist), 'tw');
    S.twist = t.id; S.lastTwist = t.id; ['momVisit', 'viralWeek'].forEach(f => S.flags[f] = false); if (t.flag) S.flags[t.flag] = true;
    if (t.start) fx(t.start, [], true);
    if (t.skipMonday) { S.day = 1; S.morningDone = false; }
    save();
  }
  const o = opp();
  const text = S.week === 0
    ? `Welcome to Vegas, ${D.config.player.short}. You start Sunday ${o.home ? 'at home against' : 'on the road at'} the ${o.opponent}. Learn the playbook. Learn your teammates' NAMES. And don't say anything weird to the media.`
    : `Week ${o.week}. We're ${record()}${S.week > 0 && D.config.season[S.week - 1].week + 1 < o.week ? ', coming off the bye' : ''}. Next up: the ${o.opponent}, ${o.home ? 'at Allegiant' : 'on the road'}. They're ${o.strength > 60 ? 'tough' : 'beatable'}. Prepare like it.`;
  await say({ speaker: D.config.coachName || 'COACH', portrait: COACH(), text });
  const T = twist();
  if (T.title) { zone([SC.w * .18, 60, SC.w * .82, 190], 'panel titlepop', '⚡ ' + esc(T.title)); sfx('select'); await say({ text: `This week: ${T.title}. ${T.text}` }); }
}

// ---------------------------------------------------------------- home hub
function homeOverlays() {
  if (S.missed > 0) notify(PT.mom, 'MOM:', `${S.missed} MISSED CALL${S.missed > 1 ? 'S' : ''}`);
  else if (S.callback && S.callback.week === S.week && S.callback.day === S.day && !S.contactToday) notify(PT.mom, 'MOM:', 'CALL ME BACK TODAY!');
  else if (S.slot === 0 && S.headline) notify(PT.reporter, 'HEADLINE:', S.headline.length > 40 ? S.headline.slice(0, 38) + '…' : S.headline);
  else if (typeof nightInvite === 'function' && nightInvite()) notify('img/icons/mail.webp', 'INVITE:', nightInvite().title.toUpperCase());
  else if (S.day === 5) notify(COACH(), 'COACH:', 'GAME TOMORROW. REST UP.');
  else notify(COACH(), 'COACH:', pick(['FILM AT 9. BE EARLY.', 'KNOW YOUR GUYS.', 'NO WEIRD QUOTES.', 'HYDRATE, ROOKIE.']));
}
function notify(img, a, b) {
  const el = zone(SC.notify, 'panel notify', `<img src="${img}" alt=""><div class="nt"><b>${esc(a)}</b>${esc(b)}</div>`);
  if (S.missed > 0 && a === 'MOM:') sfx('ring');
  return el;
}
function availableActions() {
  const A = D.config.availability; const ok = id => { const a = A[id]; return (!a.slots || a.slots.includes(S.slot)) && (!a.days || a.days.includes(S.day) || (id === 'media' && twist().mediaDaily)); };
  const list = [];
  if (ok('call') && !S.contactToday) list.push({ id: 'call', text: 'CALL MOM', sub: moodLabel() });
  else if (!S.contactToday && !S.textedToday) list.push({ id: 'text', text: 'TEXT MOM', sub: 'FREE' });
  list.push({ id: 'study', text: 'STUDY PLAYBOOK', sub: `-${D.config.energyCost.study} ENERGY` });
  if (ok('team')) list.push({ id: 'team', text: 'TEAM CHECK-IN', sub: `-${D.config.energyCost.team} ENERGY` });
  if (ok('media')) list.push({ id: 'media', text: 'MEDIA', sub: 'PRESS AVAILABILITY' });
  if (typeof nightInvite === 'function') { const inv = nightInvite(); if (inv) list.push({ id: 'night', text: '🌃 NIGHT OUT', sub: inv.short }); }
  if (typeof faithActions === 'function') list.push(...faithActions());
  if (typeof openFeed === 'function') list.push({ id: 'phone', text: 'CHECK PHONE', sub: feedBadge() });
  if (ok('rest')) list.push({ id: 'rest', text: S.slot === 2 ? 'REST (EARLY NIGHT)' : 'REST', sub: `+${D.config.restEnergy} ENERGY` });
  return list;
}
async function hubTurn() {
  scene('home'); homeOverlays();
  const acts = availableActions();
  const map = { call: ['photo'], text: ['photo'], phone: ['call'], study: ['study'], team: ['team'], media: ['media'], rest: ['rest'] };
  acts.forEach(a => (map[a.id] || []).forEach(h => {
    const b = SC.hotspots[h]; if (!b) return;
    const el = zone(b, 'hot' + (a.id === 'call' && S.missed ? ' pulse' : ''), `<span>${esc(a.text)}</span>`, 'button');
    el.setAttribute('aria-label', a.text);
    el.onclick = e => { e.stopPropagation(); if (tapHandler) tapHandler(); setTimeout(() => { const btn = $(`#ch [data-id="${a.id}"]`); if (btn) btn.click(); }, 0); };
  }));
  const notes = [];
  if (S.slot === 1 && !S.contactToday) notes.push(D.config.availability.call.note);
  if (S.stats.energy < 25) notes.push('You are exhausted. Everything is harder.');
  const left = 3 - S.slot;
  const c = await say({ text: `${cap(D.config.days[S.day])}, ${D.config.slots[S.slot]}. ${left} time slot${left > 1 ? 's' : ''} left today. What do you handle next?`, note: notes.join(' '), choices: acts, wrap: true });
  const used = await ACTIONS[c.id]();
  if (used) {
    S.slot++;
    if (S.slot < 3 && !S.contactToday && !twist().noMissedCalls && rand() < D.config.momMissedCallChance) { S.missed++; fx({ mom: -3 }, [], true); }
  }
}
const cap = s => s.charAt(0) + s.slice(1).toLowerCase();
const ACTIONS = {
  call: async () => { await callMom(); return true; },
  text: async () => { await textMom(); return false; },
  study: async () => studyMenu(),
  team: async () => teamCheckin(),
  media: async () => { await media(); return true; },
  rest: async () => {
    S.lastAction = 'rest'; S.lateSlot = S.slot === 2; if (typeof logDay === 'function') logDay('rest');
    fx({ energy: D.config.restEnergy });
    await say({ text: pick(['You nap. It is glorious.', 'You lie on the couch and stare at the ceiling. Recharged.', 'Power nap. You dream about slant routes.']) });
    return true;
  }
};
async function morning() {
  if (S.day === 0 && !twist().mondayEvent) return;
  const id = S.weekEvents[S.day === 0 ? 5 : S.day - 1]; const ev = D.events.events.find(e => e.id === id); if (!ev) return;
  scene('home'); homeOverlays();
  const who = ev.who === 'coach' ? [COACH(), D.config.coachName || 'COACH'] : ev.who === 'reporter' ? [PT.reporter, 'TV CREW'] : mate(ev.who) ? [mate(ev.who).img, mate(ev.who).name.toUpperCase()] : [null, '📱 PHONE'];
  zone([SC.w * .3, 30, SC.w * .7, 120], 'panel titlepop', '⚡ CURVEBALL');
  const c = await say({ speaker: who[1], portrait: who[0], text: ev.text, choices: ev.choices.map(ch => ({ text: ch.text, ch })) });
  let o = c.ch;
  if ((o.if && !cond(o.if)) || (o.chance && rand() > o.chance)) o = { ...o, ...(o.else || {}), effects: (o.else || {}).effects, headline: (o.else || {}).headline };
  if (o.flag) S.flags[o.flag] = true;
  if (o.learn) learn(o.learn);
  if (o.trust) for (const k in o.trust) S.trust[k] = (S.trust[k] || 40) + o.trust[k];
  if (o.headline) S.headline = o.headline;
  if (c.ch.action === 'media') { await media({ ambush: true }); S.slot++; return; }
  if (c.ch.action === 'callMom') { fx(c.ch.effects || {}); await callMom({ bday: true }); S.slot++; return; }
  fx(o.effects || {});
  if (c.ch.action === 'useSlot') S.slot++;
  if (o.result) await say({ text: o.result });
}
async function night() {
  scene('home', 'night');
  const lines = [];
  if (!S.contactToday) {
    if (S.textedToday) { fx({ mom: -3 }, [], true); lines.push('You texted Mom but never called. She sent a thumbs-up. Just the thumbs-up.'); }
    else { S.missed++; fx({ mom: -8 }, [], true); lines.push("Mom called at 10:47 PM. You didn't pick up. No voicemail. That's worse."); }
  }
  if (S.callback && S.callback.week === S.week && S.callback.day === S.day && !S.contactToday) { S.flags.brokeCallback = true; S.callback = null; fx({ mom: -6 }, [], true); lines.push('You promised to call her back today. You didn\'t.'); }
  if (S.flags.quizToday && !S.studiedToday) { fx({ study: -8 }, [], true); lines.push('You skipped the playbook quiz. Coach noticed. Coach always notices.'); }
  S.flags.quizToday = false;
  if (twist().studyEveryDay && !S.studiedToday) { fx({ study: -5 }, [], true); lines.push('Coach Kubiak noticed you skipped film today.'); }
  let rec = D.config.overnightEnergy + (mods().overnight || 0) + (twist().overnight || 0) - (S.nightLate || 0);
  if (S.wentOutToday) lines.push(S.nightLate > 12 ? 'You crash into bed still wearing one shoe.' : 'Home from your night out. Not too late.');
  if (S.lastAction === 'rest' && S.lateSlot) { rec += 12; lines.push('Early night. Your body thanks you.'); }
  else if (S.lastAction === 'study' && S.lateSlot && S.stats.energy < 45 && !mods().nightOwl) { rec = D.config.lateNightEnergy; S.flags.lateNights = (S.flags.lateNights || 0) + 1; lines.push('Late night with the playbook. Tomorrow-you is going to feel it.'); }
  if (!lines.length) lines.push('Quiet night. You read your own headlines for forty minutes. Bad idea.');
  zone([SC.w * .25, 30, SC.w * .75, 120], 'panel titlepop', '🌙 LIGHTS OUT');
  await say({ text: lines.join(' ') });
  S.stats.energy = clamp(S.stats.energy + rec); S.energyLog.push(S.stats.energy);
  S.day++; S.slot = 0; S.nightLate = 0; S.wentOutToday = false; S.contactToday = S.textedToday = S.studiedToday = false; S.lastAction = null; S.lateSlot = false; S.morningDone = false;
}

// ---------------------------------------------------------------- mom
function moodLabel() { if (S.missed >= 3) return 'MAD'; const m = S.stats.mom; return m >= 80 ? 'PROUD' : m >= 60 ? 'HAPPY' : m >= 40 ? 'WORRIED' : m >= 20 ? 'SAD' : 'MAD'; }
const MOOD_EMO = { PROUD: '🥹', HAPPY: '😊', WORRIED: '😟', SAD: '😢', MAD: '😤' };
const HEART = 'M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1z';
const heartSvg = on => `<svg viewBox="-.5 -.5 10 9" shape-rendering="crispEdges"><path d="${HEART}" fill="${on ? '#ff4fa8' : '#2a2f66'}" stroke="#fff" stroke-width=".45"/>${on ? '<path d="M2 1h1v1H2z" fill="#fff"/>' : ''}</svg>`;
function callOverlays() {
  zone(SC.hearts, 'panel hearts callHearts');
  zone(SC.mood, 'panel chip callMood');
  refreshCall();
}
function refreshCall() {
  const h = document.querySelector('.callHearts'), m = document.querySelector('.callMood'); if (!h) return;
  const n = Math.round(S.stats.mom / 20); h.innerHTML = [0, 1, 2, 3, 4].map(i => heartSvg(i < n)).join('');
  const md = moodLabel(); m.innerHTML = `<span>${MOOD_EMO[md]}</span><span>${md}</span>`;
  if (SCKEY === 'call') setBg(sceneImg('call'));
}
const momSay = (text, choices) => say({ speaker: 'MOM', portrait: PT.mom, text, choices, keys: !!choices });
async function callMom(o = {}) {
  scene('call'); callOverlays(); sfx('ring');
  fx({ energy: -D.config.energyCost.call }, [], true);
  const M = D.mom;
  const ctx = { firstCall: !S.flags.calledOnce, lastWin: S.results.at(-1)?.win === true, lastLoss: S.results.at(-1)?.win === false };
  if (S.callback && S.callback.week === S.week && S.callback.day === S.day) { ctx.keptCallback = true; S.callback = null; if (typeof logDay === 'function') logDay('promise'); fx({ mom: 6 }, ['CALLED BACK']); }
  let greet = M.greetings.find(g => cond(g.if, ctx)).text;
  if (o.bday) greet = "You REMEMBERED! …It's not my birthday, mijo. But you called, so I'll pretend.";
  if (o.interrupt && S.missed >= 2) greet = 'Oh, you picked up. Should I call the newspapers?';
  if (o.postgame) greet = o.postgame;
  S.flags.brokePromise = false; S.flags.brokeCallback = false; S.flags.momPostIgnored = false; S.flags.momPostReplied = false; S.flags.momSawPhoto = false; S.flags.wentChurch = false; S.flags.calledOnce = true;
  const openers = M.openers.filter(x => cond(x.if, ctx));
  const c = await momSay(fill(greet), openers.map(x => ({ text: x.text, x })));
  const op = c.x; let eff = op.effects, pop = op.popup, reply = op.reply || '';
  if (op.repeat && S.lastOpener === op.text) { reply = op.repeat.reply; eff = op.repeat.effects; pop = null; }
  if (op.if_low && S.stats.mom < op.if_low.mom) reply = op.if_low.reply;
  S.lastOpener = op.text;
  fx(eff, [pop]);
  S.missed = 0; S.contactToday = true;
  if (op.next && !(op.repeat && reply === op.repeat.reply)) {
    const node = M.nodes[op.next]; const chs = node.choices.filter(x => cond(x.requires));
    const r = await momSay((reply ? reply + ' ' : '') + node.text, chs.map(x => ({ text: x.text, x })));
    fx(r.x.effects); if (r.x.setCallback) S.callback = { week: S.week, day: S.day + 1 }; reply = r.x.reply;
  }
  if (S.momTopic) {
    const t = M.topics.find(x => x.id === S.momTopic); S.momTopic = null;
    if (t) {
      const wrongs = shuffle(M.topics.filter(x => x !== t)).slice(0, 2).map(x => ({ text: x.ask, ok: false }));
      const chs = shuffle([{ text: t.ask, ok: true }, ...wrongs]); chs.push({ text: M.memory.skipText, skip: true });
      const r = await momSay(reply + ' ' + M.memory.ask, chs);
      if (r.skip) { fx(M.memory.skipEffects); reply = M.memory.skip; }
      else if (r.ok) { flash(r._btn, true); fx(M.memory.rightEffects, [M.memory.rightPopup]); reply = M.memory.rightPrefix + t.reply; }
      else { flash(r._btn, false); fx(M.memory.wrongEffects); reply = M.memory.wrong; }
      await wait(350);
    }
  }
  if (!o.postgame) {
    const pool = M.topics.filter(x => !S.usedTopics.includes(x.id)); const t = freshOne(pool.length ? pool : M.topics, 'mt');
    S.usedTopics.push(t.id); S.momTopic = t.id;
    const r = await momSay(reply + ' Oh! ' + t.tell, M.tellResponses.map(x => ({ text: x.text, x })));
    fx(r.x.effects); reply = r.x.reply;
    if (S.day === 5 && !S.promise && S.phase === 'week') {
      const p = M.promise;
      const q = await momSay(reply + ' ' + p.ask, [{ text: p.yes.text, y: 1 }, { text: p.no.text, y: 0 }]);
      const pp = q.y ? p.yes : p.no; if (q.y) { S.promise = true; if (typeof logDay === 'function') logDay('promise'); } fx(pp.effects, [q.y ? 'PROMISE MADE' : null]); reply = pp.reply;
    }
  }
  await momSay(reply + ' ' + pick(M.goodbyes), [{ text: 'Love you too.  ▶ Hang up' }]);
  sfx('hang');
}
async function textMom() {
  S.textedToday = true;
  const cold = S.missed >= 2; const T = D.mom.texts;
  fx({ mom: cold ? 1 : 3 });
  await say({ speaker: 'MOM (TEXT)', portrait: PT.mom, text: cold ? T.cold : T.warm, note: cold ? T.coldNote : '' });
}

// ---------------------------------------------------------------- media
function mediaOverlays() {
  zone(SC.meter, 'panel chip mediaPR');
  const t = zone(SC.timer, 'panel timer sceneTimer'); t.dataset.label = 'TIMER'; t.style.visibility = 'hidden';
  refreshMedia();
}
function refreshMedia() { const m = document.querySelector('.mediaPR'); if (m) m.innerHTML = `<span>PR</span>${seg(S.stats.pr)}`; }
async function media(o = {}) {
  scene('media'); mediaOverlays();
  fx({ energy: -D.config.energyCost.media }, [], true); S.lastAction = 'media';
  const M = D.media; const heads = [];
  const general = () => { const pool = M.questions.filter(q => !S.usedQ.includes(q.id)); const q = freshOne(pool.length ? pool : M.questions, 'mq'); S.usedQ.push(q.id); return q; };
  const plan = [{ k: 'q', q: o.postgame || general() }];
  if (!o.postgame) {
    const fu = M.followups.find(f => S.tags.includes(f.requires) && !S.usedFollow.includes(f.requires));
    if (fu) { S.usedFollow.push(fu.requires); plan.push({ k: 'q', q: fu }); }
    else if (S.quotes.length && rand() < .45) plan.push({ k: 'mis' });
    else if (D.roster.some(m => m.featured && !S.mateAsked.includes(m.id)) && rand() < .65) plan.push({ k: 'shout' });
    else plan.push({ k: 'q', q: general() });
  }
  const secs = Math.max(5, D.config.mediaTimerSeconds - (S.stats.energy < 25 ? 3 : 0));
  const react = async (r, headline) => {
    if (headline) heads.push(headline);
    await say({ speaker: 'REPORTER', portrait: PT.reporter, text: r });
  };
  const timeout = async () => { fx(M.timeout.effects); await react(M.timeout.reaction, M.timeout.headline); };
  for (const step of plan) {
    if (step.k === 'q') {
      const q = step.q; const lt = S.lastStyles; const canned = lt.length >= 2 && lt.at(-1) === lt.at(-2);
      const c = await say({ speaker: 'REPORTER', portrait: PT.reporter, text: (canned ? M.canned.prefix : '') + fill(q.q), keys: true, timer: secs, choices: shuffle(q.answers).map(a => ({ text: fill(a.text), a })) });
      if (c.timeout) { await timeout(); continue; }
      const a = c.a; const alt = a.alt && cond(a.alt.if, { lastWin: S.results.at(-1)?.win === true, lastLoss: S.results.at(-1)?.win === false });
      const eff = { ...(alt ? a.alt.effects : a.effects) }; let note = '';
      const same = lt.length >= 2 && lt.at(-1) === a.style && lt.at(-2) === a.style;
      if (same) { eff.pr = (eff.pr || 0) + M.canned.effects.pr; note = M.canned.note; }
      lt.push(a.style); S.styleCount[a.style] = (S.styleCount[a.style] || 0) + 1; if (typeof logDay === 'function') logDay({ humble: 'credit', honest: 'truth' }[a.style]);
      if (a.tag && !S.tags.includes(a.tag)) S.tags.push(a.tag);
      if (a.flag) S.flags[a.flag] = true;
      if (q.id) S.quotes.push({ text: a.text, week: S.week, day: S.day, alts: q.answers.filter(x => x !== a).map(x => x.text) });
      fx(eff);
      await say({ speaker: 'REPORTER', portrait: PT.reporter, text: (alt && a.alt.reaction) || a.reaction, note });
      if (a.headline) heads.push(fill(a.headline, { OPPONENT: opp().opponent.toUpperCase() }));
    } else if (step.k === 'mis') {
      const Q = pick(S.quotes.filter(q => q.alts.length)); if (!Q) continue; const MQ = M.misquote; const real = rand() < MQ.realChance;
      const when = Q.week === S.week && Q.day === S.day ? 'Earlier today' : Q.week === S.week ? `On ${cap(D.config.days[Q.day])}` : `Back in week ${D.config.season[Q.week].week}`;
      const c = await say({ speaker: 'REPORTER', portrait: PT.reporter, text: fill(MQ.ask, { when, quote: real ? Q.text : pick(Q.alts) }), keys: true, timer: secs,
        choices: shuffle([{ text: MQ.stand, v: 'stand' }, { text: MQ.deny, v: 'deny' }, { text: MQ.dodge, v: 'dodge' }]) });
      if (c.timeout) { await timeout(); continue; }
      const res = c.v === 'dodge' ? MQ.dodgeAny : MQ[c.v + (real ? 'Real' : 'Fake')];
      fx(res.effects); await react(res.reaction, res.headline);
    } else if (step.k === 'shout') {
      const pool = D.roster.filter(m => m.featured && !S.mateAsked.includes(m.id)); const m = pick(pool); S.mateAsked.push(m.id); const SH = M.shoutout;
      const opts = shuffle([m, ...shuffle(D.roster.filter(x => x !== m)).slice(0, 2)]);
      const c = await say({ speaker: 'REPORTER', portrait: PT.reporter, text: fill(SH.ask, { number: m.number }), keys: true, timer: secs, choices: opts.map(x => ({ text: x.name, x })) });
      if (c.timeout) { await timeout(); continue; }
      const ok = c.x === m; flash(c._btn, ok);
      const v = { number: m.number, name: m.name, NAME: m.name.toUpperCase(), said: c.x.name, saidNumber: c.x.number, SAIDFIRST: c.x.first.toUpperCase() };
      if (ok) { learn(m.id); S.trust[m.id] = (S.trust[m.id] || 40) + 10; fx(SH.right.effects); await react(fill(SH.right.reaction, v), fill(SH.right.headline, v)); }
      else { S.wrongNames.push({ id: m.id, said: c.x.name }); S.trust[m.id] = (S.trust[m.id] || 40) - 15; fx(SH.wrong.effects); await react(fill(SH.wrong.reaction, v), fill(SH.wrong.headline, v)); }
    }
  }
  const hl = heads.find(h => /VOID|NEVER SAID|DENIES|LIVE TV|BLAMES|FLUNKS/.test(h)) || heads.at(-1);
  if (hl) {
    S.headline = hl; sfx('select');
    zone(SC.headline, 'hl', `<small><span>THE VEGAS DAILY</span><span>SPORTS</span></small><strong>${esc(hl)}</strong>`);
    await say({ text: o.postgame ? 'The postgame headline is out.' : "Tomorrow's headline is already written." });
  }
}

// ---------------------------------------------------------------- study
async function studyMenu() {
  const c = await say({ text: 'Pick a drill. Each one burns a time slot.', choices: [
    { text: 'PLAYBOOK RECALL', sub: 'MEMORIZE ROUTES', v: playbook }, { text: 'KNOW YOUR TEAM', sub: 'NAMES & NUMBERS', v: knowTeam },
    { text: 'READ THE SITUATION', sub: 'GAME DECISIONS', v: situation }, { text: '◀ BACK', v: null }] });
  if (!c.v) return false;
  fx({ energy: -D.config.energyCost.study }, [], true); S.lastAction = 'study'; S.lateSlot = S.slot === 2;
  let mode = {};
  if (!S.contactToday && rand() < D.config.momInterruptChance) {
    const I = D.mom.interrupt; sfx('ring');
    const n = notify(PT.mom, 'MOM:', 'INCOMING CALL'); n.style.zIndex = 5;
    const r = await say({ speaker: '📱 MOM CALLING', portrait: PT.mom, text: I.text, choices: [{ text: I.answer, v: 'a' }, { text: I.ignore, v: 'i', sub: 'MOM -5' }, { text: I.multitask, v: 'm', sub: 'HARDER DRILL' }] });
    if (r.v === 'a') await callMom({ interrupt: true });
    else if (r.v === 'i') { S.missed++; fx({ mom: -5 }); }
    else { mode.multitask = true; S.contactToday = true; S.missed = 0; }
  }
  const [score, max] = await c.v(mode);
  if (S.flags.quizToday && !S.studiedToday) { fx({ study: 8 }, ['QUIZ PASSED']); }
  S.studiedToday = true;
  let note = '';
  if (mode.multitask) { if (score === max) { fx({ mom: 5 }); note = D.mom.interrupt.multitaskGood; } else { fx({ mom: -3 }); note = D.mom.interrupt.multitaskBad; } }
  await say({ text: `Drill complete: ${score}/${max}.`, note });
  return true;
}
// ---- playbook recall
const ROUTE = {
  go: s => [[0, 0], [0, -130]], slant: s => [[0, 0], [0, -30], [-s * 55, -95]], out: s => [[0, 0], [0, -80], [s * 45, -80]], in: s => [[0, 0], [0, -80], [-s * 50, -80]],
  post: s => [[0, 0], [0, -70], [-s * 40, -135]], corner: s => [[0, 0], [0, -70], [s * 40, -135]], curl: s => [[0, 0], [0, -95], [-s * 14, -80]],
  flat: s => [[0, 0], [s * 10, -14], [s * 50, -18]], comeback: s => [[0, 0], [0, -100], [s * 16, -86]]
};
const RX = [30, 82, 135, 188, 240], RCOL = ['#e8322e', '#2f6df0', '#22b04a', '#d99a00', '#c43bd6'];
const SLOTS_FOR = { 2: [0, 4], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] };
function routeSvg(play, show = true, uid = '') {
  let s = `<svg viewBox="0 0 270 200" xmlns="http://www.w3.org/2000/svg"><defs>${RCOL.map((c, i) => `<marker id="a${uid}${i}" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0,0L6,3L0,6z" fill="${c}"/></marker>`).join('')}</defs>`;
  if (show) play.forEach(r => {
    const x0 = RX[r.slot], s0 = x0 < 135 ? -1 : 1;
    const pts = ROUTE[r.route](s0).map(([dx, dy]) => [clamp(x0 + dx, 10, 260), 170 + dy]);
    s += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${RCOL[r.slot]}" stroke-width="7" stroke-linejoin="miter" stroke-linecap="square" marker-end="url(#a${uid}${r.slot})"/>`;
  });
  RX.forEach(x => s += `<rect x="${x - 9}" y="${170 - 9}" width="18" height="18" rx="9" fill="#fff" stroke="#1a1a1a" stroke-width="4"/>`);
  return s + '</svg>';
}
async function playbook(mode) {
  scene('playbook');
  if (SC.leftPage) { polyZone(SC.leftPage, 'page'); polyZone(SC.rightPage, 'page'); }
  const rb = zone(SC.routeBox, 'routes'), rr = zone(SC.rightBox, 'routes');
  const tm = zone(SC.timer, 'panel timer sceneTimer'); tm.dataset.label = 'MEMORIZE';
  const tp = zone(SC.title, 'panel titlepop', 'PLAYBOOK RECALL'); setTimeout(() => tp.remove(), 1800);
  let score = 0; const N = 3;
  for (let round = 0; round < N; round++) {
    const lvl = S.pbLevel;
    const n = Math.min(5, 2 + Math.floor(lvl / 2)); let secs = Math.max(2, 5 - Math.floor(lvl / 3));
    if (mode.multitask) secs = Math.max(2, secs - 2); if (S.stats.energy < 25) secs = Math.max(2, secs - 1);
    const routes = shuffle(Object.keys(ROUTE)); const play = SLOTS_FOR[n].map((slot, i) => ({ slot, route: routes[i] }));
    rb.innerHTML = routeSvg(play, true, 'p'); rr.innerHTML = `<div class="titlepop" style="color:#7a5a3a;height:100%">ROUND ${round + 1}/${N}</div>`;
    say({ text: `Study the routes. You have ${['', 'one', 'two', 'three', 'four', 'five'][secs]} second${secs > 1 ? 's' : ''}.`, note: mode.multitask ? pick(['Mom (on speaker): "…and then Tía Rosa says to me…"', 'Mom (on speaker): "Are you eating vegetables?"', 'Mom (on speaker): "Did I tell you about the dog?"']) : '', noWait: true });
    await new Promise(res => startTimer(secs, res));
    rb.innerHTML = routeSvg(play, false); rr.innerHTML = `<div class="titlepop" style="color:#7a5a3a;height:100%;font-size:max(18px,6cqw)">?</div>`;
    const opts = [play];
    let guard = 0;
    while (opts.length < 3 && guard++ < 50) { const d = play.map(r => ({ ...r })); const k = R(0, d.length - 1); d[k].route = pick(Object.keys(ROUTE).filter(x => x !== play[k].route)); if (!opts.some(o => JSON.stringify(o) === JSON.stringify(d))) opts.push(d); }
    const sh = shuffle(opts);
    const c = await say({ text: 'Which routes did you see?', grid: true, choices: sh.map((o, i) => ({ html: `<span class="k">${'ABC'[i]}</span>${routeSvg(o, true, 'o' + i)}`, o })) });
    const ok = c.o === play;
    if (ok) { score++; S.pbLevel++; flash(c._btn, true); fx({ study: 5 }, []); popup([{ t: 'PLAYBOOK +5', c: 'up' }]); }
    else { flash(c._btn, false); $('#ch').children[sh.indexOf(play)].classList.add('right'); rb.innerHTML = routeSvg(play, true, 'r'); }
    await say({ speaker: 'YOU', portrait: PT.player, text: ok ? 'Locked in.' : 'Back to the film room.', note: ok ? '' : 'The correct routes are back on the page.' });
  }
  if (score === N) { S.flags.routesSharp = true; }
  return [score, N];
}
// ---- know your team
function lockerHighlight(m, hideNum) {
  $('#ov').innerHTML = '';
  if (SC.numbers) {
    for (const slot of ['left', 'center', 'right']) {
      const who = D.roster.find(x => x.lockerSlot === slot); if (!who) continue;
      if (SC.paintedPortraits) zone(SC.numbers[slot], 'jnum' + (slot === 'center' ? ' big' : ''), hideNum ? '??' : String(who.number));
      else zone(SC.frames[slot], 'lcard', `<img src="${hideNum ? who.imgHidden : who.img}" alt=""><b>${hideNum ? '#??' : '#' + who.number}</b>`);
    }
    for (const s of ['left', 'right']) zone(SC.jerseys[s], 'jnum small', hideNum ? '??' : String(SC.jerseyNumbers[s]));
  }
  if (m) for (const slot of ['left', 'center', 'right']) { if (m.lockerSlot === slot) zone(SC.frames[slot], 'glow'); else zone(SC.frames[slot], 'dim'); }
  if (m && !m.lockerSlot) zone(SC.frames.center, 'lcard', `<img src="${hideNum ? m.imgHidden : m.img}" alt=""><b>${hideNum ? '#??' : '#' + m.number}</b>`);
  if (hideNum && !SC.numbers) { for (const slot of ['left', 'center', 'right']) zone(SC.plates[slot], 'plate', '#??'); for (const s of ['left', 'right']) zone(SC.jerseys[s], 'plate', '??'); }
}
async function knowTeam(mode) {
  scene('locker');
  const qs = [];
  const feat = D.roster.filter(m => m.featured), rest = D.roster.filter(m => !m.featured);
  const pool = [...shuffle(feat).slice(0, 3), ...shuffle(rest).slice(0, 1)];
  pool.forEach(m => { qs.push({ m, t: pick(['name', 'name', 'pos', 'num']) }); });
  const facts = shuffle(qs.filter(q => q.t === 'fact')).slice(0, 1);
  const chosen = qs.slice(0, 4);
  let score = 0;
  for (const q of shuffle(chosen)) {
    const m = q.m; lockerHighlight(m, q.t === 'num');
    let text, opts, right;
    if (q.t === 'name') { text = `Who wears #${m.number}?`; opts = shuffle([m, ...shuffle(D.roster.filter(x => x !== m)).slice(0, 2)]).map(x => ({ text: x.name.toUpperCase(), ok: x === m, x })); }
    else if (q.t === 'num') { text = `What number does ${m.name} wear?`; opts = shuffle([m, ...shuffle(D.roster.filter(x => x !== m)).slice(0, 2)]).map(x => ({ text: '#' + x.number, ok: x === m, x })); }
    else if (q.t === 'pos') { const ps = [...new Set(D.roster.map(x => x.position))].filter(p => p !== m.position); text = `What position does ${m.name} play?`; opts = shuffle([m.position, ...shuffle(ps).slice(0, 2)]).map(p => ({ text: p, ok: p === m.position })); }
    else { text = q.f.question; opts = shuffle([q.f.answer, ...q.f.wrong]).map(a => ({ text: a, ok: a === q.f.answer })); }
    const c = await say({ text, keys: true, timer: mode.multitask ? 6 : 10, choices: opts });
    const ok = !c.timeout && c.ok; flash(c._btn, ok);
    if (!ok && !c.timeout) [...$('#ch').children].forEach((b, i) => { if (opts[i].ok) b.classList.add('right'); });
    if (ok) { score++; learn(m.id); S.trust[m.id] = (S.trust[m.id] || 40) + 4; fx({ chem: 4 }); await say({ text: "That's your guy." }); }
    else {
      const said = !c.timeout && q.t === 'name' ? c.x.first : null;
      await say({ speaker: m.name.toUpperCase(), portrait: m.img, text: said ? `He heard you call him ${said}.` : c.timeout ? 'Too slow. He noticed.' : 'Not quite.', note: `It's ${m.name}. #${m.number}, ${m.position}.` });
    }
  }
  fx({ study: 2 }, [], true);
  return [score, chosen.length];
}
// ---- read the situation
function drawTv(cv, sc) {
  const g = cv.getContext('2d'); const W = cv.width, H = cv.height;
  const yd = W / 40; const x0 = sc.ballOn - 15; const X = a => (a - x0) * yd;
  for (let i = 0; i < 40; i++) { g.fillStyle = (Math.floor((x0 + i) / 5) % 2) ? '#2f8a3a' : '#34973f'; g.fillRect(i * yd, 0, yd + 1, H); }
  g.fillStyle = '#e8f5e8';
  for (let a = Math.ceil(x0 / 5) * 5; a < x0 + 40; a += 5) { g.fillRect(X(a), 0, 1, H); }
  for (let a = Math.ceil(x0); a < x0 + 40; a++) { g.fillRect(X(a), H * .3, 1, 2); g.fillRect(X(a), H * .7, 1, 2); }
  g.fillStyle = '#fff'; g.font = '7px monospace';
  for (let a = Math.ceil(x0 / 10) * 10; a < x0 + 40; a += 10) if (a > 0 && a < 100) { g.fillText(String(a > 50 ? 100 - a : a), X(a) - 4, 10); }
  g.fillStyle = '#3b7bff'; g.fillRect(X(sc.ballOn), 0, 2, H); g.fillStyle = '#ffd400'; g.fillRect(X(Math.min(100, sc.ballOn + sc.toGo)), 0, 2, H);
  const dot = (x, y, c, t) => { g.fillStyle = t; g.fillRect(x - 2, y - 4, 4, 2); g.fillStyle = c; g.fillRect(x - 2, y - 2, 4, 4); };
  [-14, -7, 0, 7, 14].forEach(d => dot(X(sc.ballOn) - 3, H / 2 + d, '#18181c', '#c9c6dc'));
  dot(X(sc.ballOn) - 14, H / 2, '#18181c', '#c9c6dc'); dot(X(sc.ballOn) - 3, H / 2 - 30, '#18181c', '#c9c6dc'); dot(X(sc.ballOn) - 3, H / 2 + 30, '#18181c', '#c9c6dc');
  [-10, -3, 4, 11].forEach(d => dot(X(sc.ballOn) + 4, H / 2 + d, '#f4f4f4', '#7a4ad8'));
  const blitz = sc.tag === 'blitz';
  [-20, 0, 20].forEach(d => dot(X(sc.ballOn) + (blitz ? 6 : 14), H / 2 + d, '#f4f4f4', '#7a4ad8'));
  [-30, 30].forEach(d => dot(X(sc.ballOn) + 26, H / 2 + d, '#f4f4f4', '#7a4ad8'));
}
async function situation(mode) {
  scene('film');
  const list = freshPick(D.situations.scenarios, 3, 'sit'); let score = 0, max = 0;
  for (const sc of list) {
    $('#ov').innerHTML = '';
    const tv = zone(SC.tv, ''); const cv = document.createElement('canvas'); cv.width = 240; cv.height = 166; cv.style.cssText = 'width:100%;height:100%;image-rendering:pixelated;display:block'; tv.appendChild(cv); drawTv(cv, sc);
    zone(SC.board, 'board', `<div>${esc(sc.quarter)}<b>${esc(sc.clock)}</b></div><div><b>${esc(sc.score)}</b></div><div class="dd"><b>${esc(sc.down)}</b></div><div>${esc(sc.ballText)}</div><div>${esc(sc.timeouts)}</div>`);
    const best = Math.max(...sc.choices.map(x => x.score)); max += 1;
    const c = await say({ speaker: 'YOU', portrait: PT.player, text: sc.prompt, keys: true, timer: mode.multitask ? 7 : 12, choices: sc.choices.map(x => ({ text: x.text, x })) });
    const btns = [...$('#ch').children];
    sc.choices.forEach((x, i) => { if (x.score === best) btns[i].classList.add('right'); });
    let why;
    if (c.timeout) why = 'Delay of game. The play clock hit zero.';
    else { if (c.x.score !== best) flash(c._btn, false); why = c.x.score === best ? sc.choices.find(x => x.score === best).why : c.x.why; }
    const pts = c.timeout ? 0 : c.x.score;
    if (pts === best) { score++; if (sc.tag === 'blitz') S.flags.blitz = true; fx({ study: 4 }); }
    else if (pts > 0) { fx({ study: 2 }, ['DECENT CALL']); }
    S.flags.sitScore = (S.flags.sitScore || 0) + pts;
    await say({ speaker: D.config.coachName || 'COACH', portrait: COACH(), text: why, note: pts === best ? '' : `Best call: ${sc.choices.find(x => x.score === best).text}` });
  }
  return [score, max];
}

// ---------------------------------------------------------------- team check-in
async function teamCheckin() {
  scene('locker'); lockerHighlight(null);
  const pool = D.roster.filter(m => m.featured && m.position !== 'QB');
  const c = await say({ text: 'Who do you want to check in with?', wrap: true, choices: [...pool.map(m => ({ text: known(m.id) ? m.name : `#${m.number} (name?)`, sub: m.position, m })), { text: '◀ BACK', m: null }] });
  if (!c.m) return false;
  const m = c.m; lockerHighlight(m); fx({ energy: -D.config.energyCost.team }, [], true); S.lastAction = 'team'; S.lateSlot = S.slot === 2;
  if (!known(m.id)) { await say({ text: `Awkward. You walk up to #${m.number} and realize you don't know his name. It's ${m.name}. Write it down.` }); learn(m.id); fx({ chem: 1 }); }
  const skill = /WR|TE|RB|FB/.test(m.position);
  const r = await say({ text: `${m.name}, #${m.number}, ${m.position}. What do you work on?`, choices: skill
    ? [{ text: 'Extra routes after practice', v: 'reps', sub: 'TIMING' }, { text: 'Walk through the game plan', v: 'talk', sub: 'STUDY' }, { text: 'Grab lunch together', v: 'lunch', sub: 'CHEM' }]
    : [{ text: 'Go over protection calls', v: 'talk', sub: 'STUDY' }, { text: 'Grab lunch together', v: 'lunch', sub: 'CHEM' }] });
  if (r.v === 'reps') { S.extra[m.id] = (S.extra[m.id] || 0) + 1; S.trust[m.id] = (S.trust[m.id] || 40) + 15; fx({ chem: 5 }, ['TIMING UP']); await say({ text: `You and ${m.name} run routes until the lights go off. The timing is getting sharper.` }); }
  else if (r.v === 'talk') { fx({ study: 3, chem: 2 }); await say({ text: skill ? `You and ${m.name} walk through Sunday's game plan, route by route.` : `You and ${m.name} go over every protection call. Sunday, your blind side is covered.` }); }
  else { S.trust[m.id] = (S.trust[m.id] || 40) + 8; fx({ chem: 4 }); await say({ text: `Lunch with ${m.name}. You talk about everything except football. It helps.` }); }
  if (typeof logDay === 'function') logDay('friend');
  return true;
}

// ---------------------------------------------------------------- Sunday
function ratings() {
  const stam = avg(S.energyLog);
  const comp = clamp(S.stats.pr * .45 + 22 + S.composure * 4 + (S.flags.pep === 2 ? 16 : S.flags.pep === 1 ? 6 : 0) - (S.flags.tense ? 16 : 0) - (S.wrongNames.length ? 5 : 0));
  const b = twist().sunday || {};
  const nf = (S.flags.nightNoFilm || 0) * 4, sc = S.flags.nightScandal ? 6 : 0;
  return { read: clamp(S.stats.study + (b.read || 0) - nf), chem: clamp(S.stats.chem + (b.chem || 0)), comp: clamp(comp + (b.comp || 0) - sc), stam };
}
async function sunday() {
  const o = opp();
  const setSB = (lv, op, q, clock, dd) => { const el = document.querySelector('.sb'); if (el) el.innerHTML = `<span>LAS VEGAS <b>${lv}</b></span><i></i><span>${esc(o.short)} <b>${op}</b></span><i></i><span>${q} <b>${clock}</b></span><i></i><span>${dd || ''}</span>`; };
  const fieldScene = () => { scene('field'); fieldMarks(o); zone(SC.scoreboard, 'sb'); setSB(0, 0, '1ST', '15:00', 'KICKOFF'); };
  fieldScene();
  if (!S.flags.preDone) {
    if (typeof faithPregame === 'function') { await faithPregame(); fieldScene(); }
    const big = zone([SC.w * .2, 300, SC.w * .8, 760], 'big', `<div class="t1">SUNDAY</div><div class="t2">GAME DAY</div><div class="t3">${o.home === false ? `LAS VEGAS @ ${esc(o.opponent.toUpperCase())}` : `LAS VEGAS vs ${esc(o.opponent.toUpperCase())}`}</div>`);
    sfx('whistle');
    const c = await say({ text: `Game day ${o.home === false ? 'at' : 'vs.'} the ${o.opponent}. Kickoff in two hours.`, note: S.promise ? 'You promised Mom a postgame call.' : '', choices: [{ text: 'Call Mom for a pep talk', v: 1 }, { text: 'Stay locked in. No calls.', v: 0 }] });
    big.remove();
    if (c.v) {
      scene('call'); callOverlays(); sfx('ring'); const P = D.mom.pregame;
      if (S.stats.mom >= 60) { S.flags.pep = 2; fx({}, ['COMPOSURE BOOST']); await momSay(P.high); }
      else if (S.stats.mom >= 35) { S.flags.pep = 1; await momSay(P.mid); }
      else { S.flags.tense = true; await momSay(P.low); }
      sfx('hang'); fieldScene();
    }
    S.flags.preDone = true; save();
  }
  const r = ratings();
  const row = (l, v) => `<div class="r"><span>${l}</span><div class="bar"><i style="width:${Math.round(v)}%"></i></div><span>${Math.round(v)}</span></div>`;
  const rt = zone([SC.w * .12, 270, SC.w * .88, 850], 'ratings', `${row('READS', r.read)}${row('TIMING', r.chem)}${row('COMPOSURE', r.comp)}${row('STAMINA', r.stam)}<small>OPPONENT STRENGTH ${o.strength} · PREP HELPS, NOTHING IS GUARANTEED</small>`);
  await say({ text: 'Your week, translated to Sunday. Reads come from the playbook, timing from your receivers, composure from PR and Mom, stamina from sleep.', choices: [{ text: '▶ KICK OFF' }] });
  rt.remove();
  if (!S.gameSeed) {
    S.gameSeed = Math.floor(Math.random() * 2 ** 31);
    const V = D.variety.weather; S.gameWeather = null;
    if (o.home === false && V.outdoor.includes(o.short)) {
      const late = o.week >= 11; const kinds = V.kinds.filter(k => late || !k.lateOnly);
      let x = Math.random() * kinds.reduce((a, k) => a + k.weight, 0); S.gameWeather = kinds.find(k => (x -= k.weight) < 0) || kinds[0];
    }
    save();
  }
  const G = simulate(S.gameSeed, r, o);
  await playGame(G, setSB, o);
  const win = G.lv > G.op;
  S.results.push({ week: S.week, opp: o.short, us: G.lv, them: G.op, win, st: G.st });
  S.flags.mentionedMom = false; save();
  // stats screen
  const st = G.st; const pct = st.att ? Math.round(st.cmp / st.att * 100) : 0;
  const titles = weekTitles(st, win);
  zone([SC.w * .1, 230, SC.w * .9, 870], 'stats', `<div class="h">${win ? 'VICTORY' : 'DEFEAT'}</div><span>FINAL SCORE</span><b>LV ${G.lv} – ${esc(o.short)} ${G.op}</b><span>PASSING YARDS</span><b>${st.yds}</b><span>TOUCHDOWNS</span><b>${st.td}</b><span>INTERCEPTIONS</span><b>${st.int}</b><span>COMPLETION %</span><b>${pct}% (${st.cmp}/${st.att})</b><span>SEASON RECORD</span><b>${record()}</b><div class="titles">${titles.map(t => `<span>${esc(t)}</span>`).join('')}</div>`);
  sfx(win ? 'td' : 'down');
  await say({ text: win ? `Final: Las Vegas ${G.lv}, ${o.opponent} ${G.op}. The locker room is LOUD.` : `Final: ${o.opponent} ${G.op}, Las Vegas ${G.lv}. Quiet bus ride.`, choices: [{ text: '▶ POSTGAME INTERVIEW' }] });
  await media({ postgame: win ? D.media.postgame.win : D.media.postgame.loss });
  // mom postgame
  scene(win ? 'lockerWin' : 'postgame'); notify(PT.mom, 'MOM:', S.promise ? 'YOU PROMISED 📞' : 'CALLING…'); sfx('ring');
  const P = D.mom.postgame;
  const c = await say({ text: S.promise ? 'Your phone buzzes in the locker room. You promised Mom you would call.' : "Your phone buzzes in the locker room. It's Mom.", choices: [{ text: 'CALL MOM', v: 1 }, { text: win ? 'Celebrate with the team first' : 'Sit with the team first', v: 0 }] });
  if (c.v) {
    let g = S.flags.mentionedMom ? P.mentionedMom : win ? P.win : P.loss; if (S.promise) { fx({ mom: 6 }, ['PROMISE KEPT']); g = g + ' ' + P.promisedNote; }
    fx({ mom: 8 }, [], true);
    await callMom({ postgame: g });
  } else {
    if (S.promise) { S.flags.brokePromise = true; fx({ mom: -15 }, ['PROMISE BROKEN']); }
    await say({ speaker: 'MOM (TEXT)', portrait: PT.mom, text: S.promise ? P.skipPromised : P.skipUnpromised });
  }
  if (typeof faithPostgame === 'function') await faithPostgame(win);
  S.seasonTitles.push(...titles);
  // advance week
  S.week++; S.day = 0; S.slot = 0; S.phase = 'week'; S.introDone = false; S.morningDone = false; S.promise = false; S.gameSeed = null; S.composure = 0;
  S.nightMorale = 0; ['nightNoFilm', 'nightScandal', 'reportedIntegrity', 'integrityThanked', 'pep', 'tense', 'blitz', 'preDone', 'routesSharp', 'sitScore', 'lateNights', 'quizToday'].forEach(k => delete S.flags[k]);
  S.stats.study = Math.round(S.stats.study * (D.config.weeklyCarry?.study ?? .65)); S.stats.chem = Math.round(S.stats.chem * (D.config.weeklyCarry?.chem ?? .85)); S.stats.energy = Math.max(S.stats.energy, D.config.startStats.energy); S.energyLog = [S.stats.energy]; S.contactToday = false; S.textedToday = false;
  S.weekEvents = freshPick(D.events.events.map(e => e.id), 6, 'ev'); S.twist = null; S.mateAsked = []; S.usedQ = S.usedQ.slice(-4);
  save();
}
function fieldMarks(o) {
  const F = SC; const yx = y => F.goalLeft + y * (F.goalRight - F.goalLeft) / 100;
  if (F.endzoneLeft) { zone(F.endzoneLeft, 'ez', 'LAS VEGAS'); zone(F.endzoneRight, 'ez r', esc(o.short)); }
  if (F.numbersTop) for (let y = 10; y <= 90; y += 10) {
    const n = y > 50 ? 100 - y : y; const x = yx(y);
    zone([x - 50, F.numbersTop[0], x + 50, F.numbersTop[1]], 'ynum flip', String(n));
    zone([x - 50, F.numbersBottom[0], x + 50, F.numbersBottom[1]], 'ynum', String(n));
  }
}
function weekTitles(st, win) {
  const t = []; const s = S.stats;
  if (s.pr >= 75) t.push('MEDIA DARLING'); if (s.pr < 35) t.push('TABLOID REGULAR');
  if (s.chem >= 75) t.push('LOCKER ROOM FAVORITE'); if (S.wrongNames.length) t.push(`WHO IS #${mate(S.wrongNames.at(-1).id).number}?`);
  if (s.study >= 75) t.push('PLAYBOOK GENIUS');
  if (s.mom >= 80) t.push("MOM'S FAVORITE SON… FOR NOW"); if (s.mom < 35) t.push('OWES MOM A CALL');
  if (avg(S.energyLog) < 50) t.push('RUNNING ON FUMES');
  if (st.td >= 3) t.push('TD MACHINE'); if (st.int >= 3) t.push('PICKMAGNET');
  if (!t.length) t.push(win ? 'GETTING IT DONE' : 'ROOKIE IN PROGRESS');
  return t.slice(0, 4);
}
async function seasonEnd() {
  scene('home');
  const w = S.results.filter(r => r.win).length; const tot = S.results.reduce((a, r) => ({ yds: a.yds + r.st.yds, td: a.td + r.st.td, int: a.int + r.st.int }), { yds: 0, td: 0, int: 0 });
  const counts = {}; S.seasonTitles.forEach(t => counts[t] = (counts[t] || 0) + 1); const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
  zone([SC.w * .12, 120, SC.w * .88, 800], 'stats', `<div class="h">SEASON COMPLETE</div><span>RECORD</span><b>${record()}</b><span>PASSING YARDS</span><b>${tot.yds}</b><span>TOUCHDOWNS</span><b>${tot.td}</b><span>INTERCEPTIONS</span><b>${tot.int}</b><span>MOM</span><b>${moodLabel()}</b><div class="titles">${top.map(t => `<span>${esc(t)}</span>`).join('')}</div>`);
  const end = w === S.results.length ? 'Undefeated. Vegas is building you a statue. Mom wants one too.' : w > S.results.length / 2 ? 'A winning season. Next year, the playoffs.' : 'A rough first season. Every great quarterback has one.';
  await say({ text: end, choices: [{ text: 'NEW SEASON' }] });
  try { localStorage.removeItem(SAVEKEY); } catch (e) { }
  S = newState(); await seasonSetup(); save(); await play();
}

// ---------------------------------------------------------------- game simulation (seeded, so skipping resolves the same game)
function simulate(seed, Rt, o) {
  const rnd = mulberry32(seed); const C = D.commentary; const used = {};
  const line = (k, v = {}) => { const a = C[k]; if (!a) return null; used[k] = (used[k] || 0) + 1; return fill(Array.isArray(a) ? a[Math.floor(rnd() * a.length)] : a, v); };
  const limited = (k, max, v) => (used[k] || 0) < max ? line(k, v) : null;
  const recv = D.roster.filter(m => /WR|TE/.test(m.position) && m.starter !== false); const rb = D.roster.find(m => m.position === 'RB');
  const pickTarget = () => { const w = recv.map(m => Math.max(10, S.trust[m.id] || 40) + (S.extra[m.id] || 0) * 15); let x = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < recv.length; i++) { x -= w[i]; if (x <= 0) return recv[i]; } return recv[0]; };
  const ev = []; const st = { att: 0, cmp: 0, yds: 0, td: 0, int: 0 };
  let lv = 0, op = 0, t = 0, poss = rnd() < .5 ? 'lv' : 'op'; const first = poss; let ball = 25, down = 1, togo = 10, rattled = 0, afterInt = false, half2 = false;
  const abs = b => poss === 'lv' ? b : 100 - b;
  const push = (o2) => ev.push({ t: Math.min(t, 3600), lv, op, poss, down, togo, ...o2 });
  const turnover = (spot) => { poss = poss === 'lv' ? 'op' : 'lv'; ball = clamp(100 - spot, 5, 95); down = 1; togo = 10; };
  const kick = () => { poss = poss === 'lv' ? 'op' : 'lv'; ball = 25; down = 1; togo = 10; };
  push({ kind: 'note', text: line('kickoff', { opponent: o.opponent }), from: 25, to: 25 });
  if (S.flags.pep === 2) push({ kind: 'note', comment: line('momPep'), from: 25, to: 25 });
  if (S.flags.tense) push({ kind: 'note', comment: line('momTense'), from: 25, to: 25 });
  if (S.tags.includes('guarantee')) push({ kind: 'note', comment: line('guarantee'), from: 25, to: 25 });
  const edge = (o.strength - D.config.team.defense) / 100;
  const WX = S.gameWeather || {};
  if (typeof nightSundayNotes === 'function') nightSundayNotes().forEach(c => push({ kind: 'note', comment: c, from: 25, to: 25 }));
  if (WX.text) push({ kind: 'note', comment: WX.text, from: 25, to: 25 });
  let safety = 0;
  while (t < 3600 && safety++ < 400) {
    if (!half2 && t >= 1800) { half2 = true; poss = first === 'lv' ? 'op' : 'lv'; ball = 25; down = 1; togo = 10; push({ kind: 'note', text: C.halftime, from: abs(ball), to: abs(ball) }); }
    const margin = poss === 'lv' ? lv - op : op - lv; const late = t > 3240;
    const from = abs(ball);
    if (down === 4) {
      const dist = 100 - ball + 17;
      const mustGo = late && margin < -3;
      if (!mustGo && dist <= 52) {
        const p = (dist <= 35 ? .93 : dist <= 45 ? .82 : .6) - (WX.kick || 0); const good = rnd() < p; t += 5;
        if (good) { if (poss === 'lv') lv += 3; else op += 3; }
        push({ kind: 'fg', from, to: poss === 'lv' ? 100 : 0, good, text: line(good ? 'fgGood' : 'fgMiss', { yards: dist }), score: good });
        if (good) kick(); else turnover(ball); continue;
      }
      if (!mustGo && !(togo <= 2 && ball > 45 && rnd() < .45)) {
        const net = R2(rnd, 34, 48); const spot = ball + net; t += 8;
        push({ kind: 'punt', from, to: abs(Math.min(spot, 80)), text: line('punt') });
        turnover(spot >= 100 ? 80 : spot); continue;
      }
    }
    let yards = 0, kind, text = '', comment = null, target = null, td = false;
    if (poss === 'lv') {
      if (rattled > 0) rattled--;
      const passP = (togo > 7 ? .72 : togo <= 2 ? .38 : .58) - (WX.run || 0) + (late && margin < 0 ? .25 : 0);
      if (rnd() < passP) {
        const blitz = rnd() < .18; let pc = .47 - (WX.pass || 0) + Rt.read * .0012 + Rt.chem * .0016 + (Rt.comp - 50) * .001 + (t > 2700 ? (Rt.stam - 60) * .002 : (Rt.stam - 60) * .0006) - (rattled ? .08 : 0);
        const pint = Math.max(.008, .028 + (60 - Rt.read) * .0004 + (t > 2700 && Rt.stam < 50 ? .015 : 0) + (rattled ? .015 : 0));
        if (blitz) {
          if (rnd() < .15 + Rt.read * .0085) { pc += .14; comment = limited('blitzRead', 2); }
          else if (rnd() < .55) { yards = -R2(rnd, 3, 8); kind = 'sack'; text = `${line('sack')} Loss of ${-yards}.`; comment = limited('blitzMiss', 1); }
        }
        if (!kind) {
          target = pickTarget(); st.att++; kind = 'pass';
          if (S.extra[target.id]) pc += .05;
          const wrong = S.wrongNames.find(w => w.id === target.id); if (wrong) pc -= .05;
          if (rnd() < pint) {
            kind = 'int'; st.int++; text = `${line('int')} Intended for ${target.name}.`;
            if (t > 2700 && Rt.stam < 50) comment = limited('tired', 1); else if (wrong) comment = limited('nameMix', 1, { receiver: target.name });
            rattled = Rt.comp < 55 ? 3 : 0; afterInt = true;
          } else if (rnd() < pc) {
            yards = 3 + Math.floor(rnd() * 12) + (rnd() < .1 + Rt.chem * .0008 ? 12 + Math.floor(rnd() * 30) : 0);
            if (ball + yards >= 100) { yards = 100 - ball; td = true; }
            st.cmp++; st.yds += yards; kind = 'comp';
            text = td ? line('td', { receiver: target.name }) : `${D.config.player.short} to ${target.name}, ${yards} yards.`;
            if (afterInt && Rt.comp >= 55) { comment = line('shakeOff'); afterInt = false; }
            else if (S.extra[target.id] && rnd() < .4) comment = limited('extraWork', 2, { receiver: target.name });
            else if (Rt.chem >= 65 && rnd() < .12) comment = limited('timing', 1, { receiver: target.name });
          } else {
            kind = 'inc'; text = `Incomplete, intended for ${target.first}.`;
            if (t > 2700 && Rt.stam < 50 && rnd() < .4) comment = limited('tired', 2);
            else if (wrong && rnd() < .5) comment = limited('nameMix', 1, { receiver: target.name });
            else if (rattled && rnd() < .5) comment = limited('rattled', 1);
          }
        }
      } else {
        kind = 'run'; yards = -1 + Math.floor(rnd() * 8) + (rnd() < .06 ? 12 + Math.floor(rnd() * 25) : 0);
        if (ball + yards >= 100) { yards = 100 - ball; td = true; }
        text = td ? line('rushTd', { rb: rb.name }) : `${rb.name.split(' ').slice(-1)[0]} runs for ${yards}.`;
      }
    } else {
      const r = rnd();
      if (r < .022) { kind = 'int'; text = 'Las Vegas defense takes it away!'; }
      else if (r < .07) { kind = 'sack'; yards = -R2(rnd, 3, 7); text = `${o.short} quarterback sacked!`; }
      else {
        kind = rnd() < .55 ? 'comp' : 'run'; yards = Math.floor(-0.4 + rnd() * 9 + edge * 9 + (rnd() < .08 + edge * .12 ? 12 + rnd() * 25 : 0));
        if (ball + yards >= 100) { yards = 100 - ball; td = true; }
        text = td ? line('oppTd', { opponent: o.opponent }) : `${o.short} ${kind === 'run' ? 'runs' : 'completes one'} for ${yards}.`;
      }
    }
    // resolve
    if (kind === 'int') { t += 10; const spot = ball + R2(rnd, 5, 20); push({ kind, from, to: abs(Math.min(spot, 95)), text, comment, target: target?.id }); turnover(Math.min(spot, 95)); continue; }
    ball = clamp(ball + yards, 1, 100); t += kind === 'inc' ? 6 : R2(rnd, 24, 40);
    if (td) { if (poss === 'lv') { lv += 7; st.td += kind === 'comp' ? 1 : 0; } else op += 7; push({ kind, from, to: abs(100), text, comment, target: target?.id, score: true, td: true }); kick(); continue; }
    if (yards >= togo) { down = 1; togo = Math.min(10, 100 - ball); } else { down++; togo -= yards; }
    push({ kind, from, to: abs(ball), text, comment, target: target?.id });
    if (ball <= 0) { if (poss === 'lv') op += 2; else lv += 2; kick(); }
  }
  if (lv === op) {
    const win = rnd() < .5 + ((Rt.read + Rt.chem + Rt.comp + Rt.stam) / 4 - o.strength) / 200;
    if (win) lv += 3; else op += 3;
    push({ kind: 'fg', from: 70, to: win ? 100 : 0, poss: win ? 'lv' : 'op', text: `OVERTIME! ${win ? 'Las Vegas' : o.short} kicks the winning field goal!`, good: true, score: true });
  }
  push({ kind: 'note', text: C.final, from: 50, to: 50, final: true });
  return { ev, st, lv, op };
}
function R2(rnd, a, b) { return Math.floor(rnd() * (b - a + 1)) + a; }

// ---------------------------------------------------------------- game playback
let anim = null;
function stopAnim() { if (anim) { cancelAnimationFrame(anim.raf); anim = null; } }
function playGame(G, setSB, o) {
  return new Promise(resolve => {
    const cv = $('#cv'); cv.hidden = false; cv.width = 362; cv.height = 272; const g = cv.getContext('2d');
    const F = SC; const X = a => (F.goalLeft + a * (F.goalRight - F.goalLeft) / 100) / 4; const MID = (F.top + F.bottom) / 8;
    let i = -1, start = 0, speed = 1, dur = 1000, finished = false; const feed = [];
    const team = { lv: { j: D.config.team.jersey, h: D.config.team.trim }, op: { j: o.jersey, h: o.trim } };
    sayToken++; clearInterval(typeIv); clearTimer(); tapHandler = null;
    $('#nm').textContent = 'COMMENTARY'; $('#pt').hidden = true; $('#more').hidden = true;
    const ch = $('#ch'); ch.className = 'grid';
    const ctrl = () => {
      ch.innerHTML = '';
      [['WATCH', 1], ['2× SPEED', 2], ['SKIP TO RESULT', 0]].forEach(([l, s]) => {
        const b = document.createElement('button'); b.className = 'btn ctrl' + (s && s === speed ? ' pick' : ''); b.textContent = l;
        b.onclick = e => { e.stopPropagation(); sfx('select'); if (s) { speed = s; ctrl(); } else skip(); }; ch.appendChild(b);
      });
    };
    ctrl();
    const qc = t => { const q = Math.min(4, Math.floor(t / 900) + 1); const left = t >= 3600 ? 0 : Math.round(q * 900 - t); return [['1ST', '2ND', '3RD', '4TH'][q - 1], `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`]; };
    const ord = n => ['', '1ST', '2ND', '3RD', '4TH'][n] || '4TH';
    const showFeed = () => { $('#tx').innerHTML = `<div class="feed">${feed.slice(0, 3).map(f => `<div>${esc(f)}</div>`).join('')}</div>`; };
    const apply = (e, quiet) => {
      const [q, cl] = qc(e.t); setSB(e.lv, e.op, q, cl, e.final ? 'FINAL' : e.kind === 'note' ? '' : `${e.poss === 'lv' ? 'LV' : o.short} · ${ord(e.down)} & ${e.togo}`);
      if (e.text) feed.unshift(e.text); if (e.comment) feed.unshift('🎙 ' + e.comment); showFeed();
      if (quiet) return;
      const items = []; if (e.comment) items.push({ t: e.comment, c: 'gold' });
      if (e.td) items.push({ t: e.poss === 'lv' ? 'TOUCHDOWN!' : `${o.short} TOUCHDOWN`, c: e.poss === 'lv' ? 'up' : 'down' });
      if (e.kind === 'int') items.push({ t: e.poss === 'lv' ? 'INTERCEPTION' : 'TURNOVER!', c: e.poss === 'lv' ? 'down' : 'up' });
      if (items.length) popup(items);
      if (e.td && e.poss === 'lv') sfx('td'); else if (e.kind === 'int' || e.kind === 'sack') sfx(e.poss === 'lv' ? 'down' : 'up'); else if (e.kind === 'note' && !e.final) sfx('whistle');
    };
    const next = now => {
      i++; if (i >= G.ev.length) { finish(); return; }
      const e = G.ev[i]; apply(e);
      dur = (e.kind === 'note' ? (e.comment ? 1500 : 900) : e.poss === 'lv' ? 1500 : 800) / speed; if (e.comment || e.td) dur += 600 / speed;
      start = now;
    };
    const finish = () => {
      if (finished) return; finished = true; stopAnim();
      const e = G.ev.at(-1); setSB(e.lv, e.op, '4TH', '0:00', 'FINAL'); draw(e, 1);
      ch.innerHTML = '';
      const b = document.createElement('button'); b.className = 'btn ctrl'; b.textContent = '▶ SEE THE STATS'; b.onclick = e2 => { e2.stopPropagation(); sfx('select'); resolve(); }; ch.appendChild(b);
      tapHandler = null;
    };
    const skip = () => { for (let k = i + 1; k < G.ev.length; k++) { const e = G.ev[k]; if (e.text) feed.unshift(e.text); if (e.comment) feed.unshift('🎙 ' + e.comment); } i = G.ev.length - 1; showFeed(); finish(); };
    const sprite = (x, y, tm) => { x = Math.round(x); y = Math.round(y); g.fillStyle = '#0006'; g.fillRect(x - 2, y + 3, 5, 1); g.fillStyle = tm.h; g.fillRect(x - 1, y - 5, 3, 2); g.fillStyle = tm.j; g.fillRect(x - 2, y - 3, 5, 4); g.fillStyle = '#ddd'; g.fillRect(x - 2, y + 1, 2, 2); g.fillRect(x + 1, y + 1, 2, 2); };
    const draw = (e, p) => {
      g.clearRect(0, 0, 362, 272); if (!e) return;
      const dir = e.poss === 'lv' ? 1 : -1; const lx = X(e.from), ex = X(e.to);
      const a = settings.reduced ? (p > .5 ? 1 : 0) : clamp((p - .18) / .62, 0, 1);
      if (e.kind !== 'note') { g.fillStyle = '#3b7bffaa'; g.fillRect(Math.round(lx), F.top / 4, 1, (F.bottom - F.top) / 4); }
      const off = team[e.poss], def = team[e.poss === 'lv' ? 'op' : 'lv'];
      const kickPlay = e.kind === 'punt' || e.kind === 'fg';
      const pass = ['comp', 'inc', 'int'].includes(e.kind); const run = e.kind === 'run'; const sack = e.kind === 'sack';
      // carrier position
      const qbx = lx - dir * (6 + (pass || sack ? a * 6 : 0)), qby = MID;
      let tgtY = MID + (e.target ? ((D.roster.findIndex(m => m.id === e.target) % 2) ? 1 : -1) * (14 + (e.target.length % 3) * 9) : 18);
      let carrier = [qbx, qby];
      if (run) carrier = [lx - dir * 8 + (ex - lx + dir * 8) * a, MID + 4 - a * 4];
      if (pass && a > .55) { const k = (a - .55) / .45; carrier = [lx + (ex - lx) * Math.min(1, k * 1.2), tgtY]; }
      // offense
      [-14, -7, 0, 7, 14].forEach(d => sprite(lx - dir * 3 + dir * a * 3, MID + d, off));
      sprite(qbx, qby, off);
      sprite(run ? carrier[0] : lx - dir * 14, run ? carrier[1] : MID + 6, off);
      const wrs = [-48, 48, -30, 26];
      wrs.forEach((d, k) => { const depth = (pass && k === 0 && e.target) ? 0 : (12 + k * 7) * a; const isT = pass && k === 0; const y = isT ? MID + d + (tgtY - MID - d) * a : MID + d; const x = isT ? lx + (ex - lx) * Math.min(1, a * 1.1) : lx - dir * 3 + dir * depth; sprite(x, y, off); });
      // defense converges on carrier
      const dpos = [[4, -10], [4, -3], [4, 4], [4, 11], [14, -20], [14, 0], [14, 20], [9, -50], [9, 50], [30, -24], [30, 26]];
      dpos.forEach(([dx, dy]) => { const sx = lx + dir * dx, sy = MID + dy; const k = kickPlay ? 0 : a * .8; sprite(sx + (carrier[0] - sx) * k * (dx > 10 ? 1 : .6), sy + (carrier[1] - sy) * k * .7, def); });
      // ball
      let bx = carrier[0], by = carrier[1] - 1;
      if (pass && a > .3 && a <= .55) { const k = (a - .3) / .25; bx = qbx + (lx + (ex - lx) * .9 - qbx) * k; by = qby + (tgtY - qby) * k - Math.sin(k * Math.PI) * 10; }
      if (kickPlay) { bx = lx + (ex - lx) * a; by = MID - Math.sin(a * Math.PI) * 30; }
      if (e.kind === 'inc' && a > .55) { by = tgtY + 6; bx = lx + (ex - lx) * .9 + dir * 8; }
      if (e.kind !== 'note') { g.fillStyle = '#7a3e1c'; g.fillRect(Math.round(bx) - 1, Math.round(by), 3, 2); g.fillStyle = '#fff'; g.fillRect(Math.round(bx), Math.round(by), 1, 1); }
    };
    let lastNow = 0;
    const loop = now => {
      anim.raf = requestAnimationFrame(loop);
      if (!$('#pause').hidden || !$('#guide').hidden) { if (lastNow) start += now - lastNow; lastNow = now; return; }
      lastNow = now;
      if (!start) start = now;
      if (i < 0 || now - start >= dur) next(now);
      if (finished) return;
      const e = G.ev[i]; draw(e, Math.min(1, (now - start) / dur));
    };
    stopAnim(); anim = { raf: requestAnimationFrame(loop) };
  });
}

// ---------------------------------------------------------------- boot
(async function boot() {
  saveSettings(); hud();
  try { await loadData(); }
  catch (e) { $('#tx').textContent = 'Could not load the game data files. If you opened this from disk, run it from a web server.'; console.error(e); return; }
  document.title = D.config.title;
  await title();
})();
