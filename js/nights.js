/* Vegas nights out: invites by fame, your circle, a walkable venue map, public attention,
   rides home, the morning after, and effects on Sunday. Content in data/nights.json.
   Loaded after game.js and social.js and shares their globals. */
'use strict';
const NJ = () => D.nights;
const TILE = 32, COLS = 12, ROWS = 8;
const WALK = new Set(['.', 'D', 'V', 'E']);
const clock = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = m % 60; return `${(h % 12) || 12}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// ---------------------------------------------------------------- fame & invites
function fameTier() {
  const wins = S.results.filter(r => r.win).length;
  const f = S.stats.pr / 25 + wins * .3 + S.week * .12 + (S.flags.viralWeek ? .6 : 0);
  return f < 2.3 ? 0 : f < 3.2 ? 1 : f < 4.1 ? 2 : 3;
}
function nightInvite() {
  if (!S || S.phase !== 'week' || S.slot !== 2 || S.day < 1 || S.wentOutToday) return null;
  const key = `${S.week}-${S.day}`;
  if (S.inviteKey !== key) {
    S.inviteKey = key; S.invite = null;
    const tier = fameTier();
    if (rand() < NJ().inviteChance[tier] + (S.contacts || []).length * .03) {
      const pool = NJ().invites.filter(i => i.tier <= tier);
      const top = pool.filter(i => i.tier >= tier - 1);
      S.invite = freshOne(top.length ? top : pool, 'inv').id;
    }
    save();
  }
  return S.invite ? NJ().invites.find(i => i.id === S.invite) : null;
}

// ---------------------------------------------------------------- drawing
const FACE_CACHE = {};
let faceOf = (key, look) => FACE_CACHE[key] || (FACE_CACHE[key] = pixelFace({ ...look, bg: '#3b2f7a' }));
function drawPerson(g, x, y, o, t, bob = 0, step = 0) {
  x = Math.round(x); y = Math.round(y + bob); const P = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a, y + b, w, h); };
  const L = step ? (Math.floor(step) % 2 ? 2 : -2) : 0, pants = o.pants || '#2a2a3a', shirt = o.shirt || '#18181c', edge = '#07040f';
  g.fillStyle = '#0007'; g.fillRect(x - 7, y + 11 - bob, 14, 3);
  P(-6, 3, 5, 9 + Math.min(0, L), edge); P(1, 3, 5, 9 + Math.min(0, -L), edge); P(-5, 4, 3, 7 + Math.min(0, L), pants); P(2, 4, 3, 7 + Math.min(0, -L), pants);
  P(-9, -6, 18, 10, edge); P(-7, -5, 14, 9, shirt); P(-7, -5, 14, 2, '#ffffff22'); P(3, -3, 4, 7, '#0003');           // body, light, shade
  P(-8, -4, 2, 7 + (L > 0 ? -2 : 0), o.skin); P(6, -4, 2, 7 + (L < 0 ? -2 : 0), o.skin);
  P(-6, -18, 12, 14, edge); P(-5, -14, 10, 9, o.skin); P(3, -13, 2, 8, '#0002');
  P(-5, -17, 10, 4, o.hair); P(-5, -14, 1, 3, o.hair); P(4, -14, 1, 3, o.hair); P(-3, -17, 4, 1, '#ffffff33');
  if (o.curly) { P(-6, -16, 2, 5, o.hair); P(4, -16, 2, 5, o.hair); P(-4, -19, 8, 2, o.hair); P(-2, -18, 2, 1, '#9a5a30'); }
  if (o.hat) { P(-6, -18, 12, 4, o.hat); P(-7, -14, 14, 1, edge); }
  if (o.num) { P(-3, -3, 1, 5, '#e3dcff'); P(0, -3, 3, 1, '#e3dcff'); P(0, -1, 3, 1, '#e3dcff'); P(0, 1, 3, 1, '#e3dcff'); P(0, -2, 1, 1, '#e3dcff'); P(2, 0, 1, 1, '#e3dcff'); }
  P(-3, -11, 2, 2, '#fff'); P(1, -11, 2, 2, '#fff'); P(-2, -11, 1, 2, '#1a0e1a'); P(2, -11, 1, 2, '#1a0e1a'); P(-1, -7, 3, 1, '#8a3a3a');
}
const PLAYER_LOOK = { skin: '#d39a72', hair: '#6b3a1c', curly: true, shirt: '#18181c', pants: '#9c98b4', num: true };
function drawVenue(N, t) {
  const g = N.g, V = N.venue, map = N.map;
  g.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = map[r][c], x = c * TILE, y = r * TILE;
    g.fillStyle = (r + c) % 2 ? V.floor : V.floor2; g.fillRect(x, y, TILE, TILE);
    if (ch === '#') { g.fillStyle = V.wall; g.fillRect(x, y, TILE, TILE); if (r === 0) { g.fillStyle = V.neon[c % V.neon.length]; g.fillRect(x, y + TILE - 4, TILE, 2); } }
    if (ch === 'R') {
      g.fillStyle = '#0b0820'; g.fillRect(x, y, TILE, TILE);
      if (r === 0) { const h = 8 + ((c * 37) % 18); g.fillStyle = '#1d1840'; g.fillRect(x + 4, y + TILE - h, 18, h); g.fillStyle = (c + Math.floor(t / 600)) % 3 ? '#ffd25a' : '#ff4fa8'; g.fillRect(x + 8, y + TILE - h + 4, 2, 2); g.fillRect(x + 14, y + TILE - h + 8, 2, 2); g.fillStyle = '#fff'; if ((c * 13 + Math.floor(t / 900)) % 4 === 0) g.fillRect(x + 26, y + 5, 1, 1); }
      g.fillStyle = '#9b97e6'; g.fillRect(x, r === 0 ? y + TILE - 3 : y, r === 0 ? TILE : 3, r === 0 ? 3 : TILE);
    }
    if (ch === 'D') { const k = Math.floor(t / 400 + r + c) % V.neon.length; g.fillStyle = V.neon[k] + '55'; g.fillRect(x + 1, y + 1, TILE - 2, TILE - 2); }
    if (ch === 'V') { g.fillStyle = '#5b2a8a'; g.fillRect(x, y, TILE, TILE); g.fillStyle = '#ffc62b'; g.fillRect(x, y, 2, 2); g.fillRect(x + TILE - 2, y, 2, 2); }
    if (ch === 'B') { g.fillStyle = '#3a2416'; g.fillRect(x, y + 10, TILE, 18); g.fillStyle = '#6a4426'; g.fillRect(x, y + 10, TILE, 3); ['#62e391', '#ff6b6b', '#4bd1ff', '#ffc62b'].forEach((col, i) => { g.fillStyle = col; g.fillRect(x + 4 + i * 7, y + 2, 3, 8); }); }
    if (ch === 'K') { g.fillStyle = '#121216'; g.fillRect(x + 2, y + 8, TILE - 4, 20); g.fillStyle = '#444'; g.fillRect(x + 5, y + 11, 9, 9); g.fillRect(x + 18, y + 11, 9, 9); g.fillStyle = V.neon[Math.floor(t / 250) % V.neon.length]; g.fillRect(x + 2, y + 26, TILE - 4, 2); }
    if (ch === 'S') { g.fillStyle = '#2a2a3a'; g.fillRect(x + 6, y + 2, 20, 28); g.fillStyle = (Math.floor(t / 300) + c) % 2 ? '#ffc62b' : '#ff6b3a'; g.fillRect(x + 9, y + 6, 14, 9); g.fillStyle = '#c42a2a'; g.fillRect(x + 25, y + 6, 3, 6); }
    if (ch === 'G') { g.fillStyle = '#1f6a3a'; g.fillRect(x, y + 4, TILE, 24); g.fillStyle = '#c9a050'; g.fillRect(x, y + 4, TILE, 2); g.fillStyle = '#fff'; g.fillRect(x + 8, y + 14, 4, 3); g.fillStyle = '#ff6b6b'; g.fillRect(x + 18, y + 16, 4, 3); }
    if (ch === 'P') { g.fillStyle = '#2f7bd8'; g.fillRect(x, y, TILE, TILE); g.fillStyle = '#9fd0ff'; g.fillRect(x + ((Math.floor(t / 300) + r * 5) % 24), y + 8 + (c % 3) * 6, 6, 1); }
    if (ch === 'L') { g.fillStyle = '#6a3a8a'; g.fillRect(x + 2, y + 8, TILE - 4, 18); g.fillStyle = '#8a5ab0'; g.fillRect(x + 2, y + 8, TILE - 4, 5); }
    if (ch === 'T') { g.fillStyle = '#5a4060'; g.fillRect(x + 6, y + 8, 20, 16); g.fillStyle = '#ffc62b'; g.fillRect(x + 14, y + 12, 3, 4); }
    if (ch === 'E') { g.fillStyle = '#121216'; g.fillRect(x + 4, y, TILE - 8, TILE); g.fillStyle = '#62e391'; g.fillRect(x + 6, y + 2, TILE - 12, 6); g.fillStyle = '#0b2a16'; g.font = 'bold 6px monospace'; g.fillText('EXIT', x + 9, y + 7); }
  }
  // light beams
  if (/club|rooftop/.test(N.venueId)) {
    g.save(); g.globalAlpha = .1; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) { const a = t / 1400 + i * 2.1; g.fillStyle = V.neon[i % V.neon.length]; g.beginPath(); g.moveTo(COLS * TILE / 2, 0); g.lineTo(COLS * TILE / 2 + Math.cos(a) * 260 - 30, ROWS * TILE); g.lineTo(COLS * TILE / 2 + Math.cos(a) * 260 + 30, ROWS * TILE); g.fill(); }
    g.restore();
  }
  // crowd dancers
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (map[r][c] === 'D' && !(N.pos.r === r && N.pos.c === c) && !N.npcs.some(n => n.r === r && n.c === c)) {
    const s = (r * 7 + c * 13) % 5; const shirt = ['#ff4fa8', '#4bd1ff', '#ffc62b', '#62e391', '#c9c6dc'][s];
    drawPerson(g, c * TILE + 10, r * TILE + 16, { skin: ['#e0b08a', '#8a5534', '#c98d68', '#f0c39b', '#5b3620'][s], hair: '#2a1a10', shirt, pants: '#222' }, t, Math.sin(t / 180 + r + c) > 0 ? -1 : 0);
    drawPerson(g, c * TILE + 23, r * TILE + 20, { skin: ['#5b3620', '#f0c39b', '#8a5534', '#e0b08a', '#c98d68'][s], hair: '#140d09', shirt: ['#c43bd6', '#ff6b3a', '#2f6df0', '#ffc62b', '#ff4fa8'][s], pants: '#222' }, t, Math.sin(t / 160 + r * 2 + c) > 0 ? -1 : 0);
  }
  // NPCs
  N.npcs.forEach(n => {
    const x = n.c * TILE + 16, y = n.r * TILE + 16;
    if (n.friend) { g.strokeStyle = '#62e391'; g.lineWidth = 2; g.strokeRect(x - 10, y + 9, 20, 6); }
    drawPerson(g, x, y, { ...n.look, curly: false, shirt: n.friend ? '#2f8a4a' : n.look.shirt || '#4a3a7a' }, t, 0);
  });
  // you
  const gx = N.pos.c * TILE + 16, gy = N.pos.r * TILE + 16; if (N.vx === undefined || Math.abs(N.vx - gx) + Math.abs(N.vy - gy) > TILE * 3 || settings.reduced) { N.vx = gx; N.vy = gy; }
  const dt = Math.min(50, t - (N.vt || t)); N.vt = t; const mv = dt * .26; N.walking = Math.abs(gx - N.vx) + Math.abs(gy - N.vy) > 1;
  N.vx += clamp(gx - N.vx, -mv, mv); N.vy += clamp(gy - N.vy, -mv, mv); const px = N.vx, py = N.vy;
  g.strokeStyle = '#ffc62b'; g.lineWidth = 2; g.strokeRect(px - 10, py + 9, 20, 6);
  drawPerson(g, px, py, PLAYER_LOOK, t, 0, N.walking ? t / 110 : 0);
  lightVenue(N, g, t, px, py);
}
// pools of coloured light over a darkened room, drawn small and scaled up so it stays chunky
const LM = document.createElement('canvas');
function lightVenue(N, g, t, px, py) {
  const w = COLS * 8, h = ROWS * 8; if (LM.width !== w) { LM.width = w; LM.height = h; }
  const k = LM.getContext('2d'); k.globalCompositeOperation = 'source-over'; k.fillStyle = /lounge/.test(N.venueId) ? '#9a8ab4' : /casino/.test(N.venueId) ? '#b0909c' : '#a79de0'; k.fillRect(0, 0, w, h); k.globalCompositeOperation = 'lighter';
  const pool = (x, y, r, c, a) => { const q = k.createRadialGradient(x / 4, y / 4, 0, x / 4, y / 4, r / 4); q.addColorStop(0, c); q.addColorStop(1, '#0000'); k.globalAlpha = a; k.fillStyle = q; k.fillRect(0, 0, w, h); };
  const V = N.venue; pool(px, py - 4, 54, '#ffe6b8', .75);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const ch = N.map[r][c], x = c * TILE + 16, y = r * TILE + 16;
    if (ch === 'D' && (r + c) % 2) pool(x, y, 40, V.neon[(Math.floor(t / 400) + r + c) % V.neon.length], .45);
    if (ch === 'B' && c % 2) pool(x, y, 52, '#ffb84a', .55); if (ch === 'K') pool(x, y, 70, V.neon[Math.floor(t / 250) % V.neon.length], .8);
    if (ch === 'S') pool(x, y, 34, '#ffb03a', .5); if (ch === 'T') pool(x, y, 34, '#ffc98a', .55); if (ch === 'V') pool(x, y, 30, '#c46aff', .35); if (ch === 'P') pool(x, y, 40, '#6ac8ff', .6); if (ch === 'E') pool(x, y - 10, 34, '#62e391', .8); if (ch === 'G') pool(x, y, 34, '#9affb0', .35); }
  N.npcs.forEach(n => pool(n.c * TILE + 16, n.r * TILE + 8, 34, n.friend ? '#8affb0' : '#ffe08a', .55));
  k.globalAlpha = 1; g.save(); g.imageSmoothingEnabled = false; g.globalCompositeOperation = 'multiply'; g.drawImage(LM, 0, 0, COLS * TILE, ROWS * TILE); g.restore();
  // markers stay bright
  N.npcs.forEach(n => { const x = n.c * TILE + 16, y = n.r * TILE + 16, b = Math.sin(t / 250) > 0 ? 0 : -2; g.fillStyle = '#07040f'; g.fillRect(x - 6, y - 34 + b, 12, 13); g.fillStyle = n.friend ? '#62e391' : '#ffc62b'; g.fillRect(x - 5, y - 33 + b, 10, 11); g.fillStyle = '#141a4a'; g.fillRect(x - 1, y - 31 + b, 2, 4); g.fillRect(x - 1, y - 26 + b, 2, 2); });
}

// ---------------------------------------------------------------- the night
function setupVenue(N, venueId, count) {
  N.venueId = venueId; N.venue = NJ().venues[venueId]; N.map = N.venue.map;
  const er = N.map.findIndex(row => row.includes('E')); const ec = N.map[er].indexOf('E');
  N.exit = { r: er, c: ec }; N.pos = { r: er - 1, c: ec };
  const free = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (WALK.has(N.map[r][c]) && N.map[r][c] !== 'E' && Math.abs(r - N.pos.r) + Math.abs(c - N.pos.c) > 2) free.push({ r, c });
  const near = type => free.filter(p => N.map[p.r][p.c] === type || [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => (N.map[p.r + a] || '')[p.c + b] === type));
  const ids = freshPick(NJ().venueEncounters[venueId].filter(id => !N.usedEnc.includes(id)), count, 'enc');
  N.npcs = [];
  const taken = p => N.npcs.some(n => n.r === p.r && n.c === p.c);
  ids.forEach(id => {
    const e = NJ().encounters[id]; let spots = (e.where ? near(e.where) : free).filter(p => !taken(p)); if (!spots.length) spots = free.filter(p => !taken(p));
    const p = pick(spots); if (p) { N.npcs.push({ id, ...p, look: e.look, name: e.name }); N.usedEnc.push(id); }
  });
  if (N.friend) {
    const f = NJ().circle[N.friend]; const spots = free.filter(p => !taken(p) && Math.abs(p.r - N.pos.r) + Math.abs(p.c - N.pos.c) <= 5);
    const p = pick(spots.length ? spots : free); N.npcs.push({ id: 'friend', friend: true, ...p, look: f.look, name: f.name });
  }
}
function bfs(N, to) {
  const key = p => p.r * COLS + p.c; const prev = new Map([[key(N.pos), null]]); const q = [N.pos];
  while (q.length) {
    const cur = q.shift(); if (cur.r === to.r && cur.c === to.c) break;
    for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const n = { r: cur.r + a, c: cur.c + b }; if (n.r < 0 || n.c < 0 || n.r >= ROWS || n.c >= COLS || prev.has(key(n))) continue;
      if (!WALK.has(N.map[n.r][n.c])) continue; prev.set(key(n), cur); q.push(n);
    }
  }
  if (!prev.has(key(to))) return null;
  const path = []; let c = to; while (c && !(c.r === N.pos.r && c.c === N.pos.c)) { path.unshift(c); c = prev.get(key(c)); } return path;
}
function nightHud(N) {
  const el = document.querySelector('.nightHud'); if (!el) return;
  const v = Math.round(clamp(N.vibe, 0, 20) / 4);
  el.innerHTML = `<span>🕐 <b>${clock(N.t)}</b></span><span>VIBE ${'■'.repeat(v)}${'□'.repeat(5 - v)}</span><span>👁 ${'★'.repeat(N.tier + 1)}</span>${N.friend ? `<span>👥 ${esc(NJ().circle[N.friend].name)}</span>` : ''}`;
}
function rollPublic(N, ch) {
  if (!ch.public) return null;
  const p = Math.min(.95, ch.public * NJ().attentionMult[N.tier] * (N.inv.attention || 1) * (N.chaos ? 1.2 : 1));
  if (rand() > p) return null;
  const bad = ch.bad && (!ch.good || rand() < (ch.badChance ?? 1));
  const m = { text: bad ? ch.bad : ch.good, good: !bad, t: N.t };
  N.public.push(m);
  popup([{ t: bad ? '📸 CAUGHT ON CAMERA' : '📸 GOING VIRAL (GOOD)', c: bad ? 'down' : 'up' }]);
  return m;
}
function nightFx(N, eff = {}) {
  const e = { ...eff };
  if (e.vibe) { N.vibe += Math.round(e.vibe * (N.inv.vibe || 1) * (N.chaos ? 1.2 : 1)); popup([{ t: `VIBE ${e.vibe > 0 ? '+' : ''}${e.vibe}`, c: e.vibe > 0 ? 'up' : 'down' }]); delete e.vibe; }
  if (Object.keys(e).length) fx(e);
  nightHud(N);
}
async function encounter(N, npc) {
  if (npc.friend) return friendTalk(N);
  const e = NJ().encounters[npc.id]; const face = faceOf(npc.id, e.look);
  N.npcs = N.npcs.filter(n => n !== npc);
  const c = await say({ speaker: `${e.name}${e.role ? ' · ' + e.role : ''}`.toUpperCase(), portrait: face, text: fill(e.text), keys: true, timer: e.timer, choices: e.choices.map(ch => ({ text: ch.text, ch })) });
  if (c.timeout) {
    const m = rollPublic(N, { public: .8, bad: 'MENDOZA FREEZES ON CAMERA OUTSIDE CLUB', good: null, badChance: 1 });
    await say({ text: m ? 'You froze. Someone got it on video.' : 'You froze. Luckily, nobody posted it.' }); return;
  }
  let ch = c.ch;
  if (ch.check !== undefined) ch = { ...ch, ...(rand() < ch.check ? ch.pass : ch.fail) };
  nightFx(N, ch.effects); if (ch.budget) N.budget += ch.budget;
  if (ch.flag) S.flags[ch.flag] = true;
  if (ch.meet && e.contact) N.met.push({ id: npc.id, contact: e.contact, name: e.name, role: e.role });
  const pub = rollPublic(N, ch);
  if (ch.result) await say({ text: ch.result });
  if (ch.thread) {
    const t2 = await say({ text: 'What do you do?', choices: ch.thread.map(x => ({ text: x.text, x })) });
    nightFx(N, t2.x.effects); if (t2.x.flag) S.flags[t2.x.flag] = true; if (t2.x.result) await say({ text: t2.x.result });
  }
  if (pub && !ch.result) await say({ text: pub.good ? `Someone filmed that. It's already going around, in a good way: "${pub.text}"` : `Someone filmed that. Tomorrow's headline: "${pub.text}"` });
}
async function friendTalk(N) {
  const f = NJ().circle[N.friend]; const face = faceOf(N.friend, f.look); const line = fill(pick(f.lines), { time: clock(N.t) });
  if (f.grounded) {
    const c = await say({ speaker: `${f.name.toUpperCase()} · ${f.role.toUpperCase()}`, portrait: face, text: line, choices: [{ text: 'Yeah. Get us out of here.', v: 1 }, { text: 'Ten more minutes.', v: 0 }] });
    if (c.v) { S.circle[N.friend] = (S.circle[N.friend] || 0) + 2; N.leaving = 'friend'; } else N.t += 10;
  } else {
    const c = await say({ speaker: `${f.name.toUpperCase()} · ${f.role.toUpperCase()}`, portrait: face, text: line, choices: [{ text: 'Dance floor. Let\'s go.', v: 1 }, { text: 'I\'m pacing myself tonight.', v: 0 }] });
    if (c.v) { N.t += 15; nightFx(N, { vibe: 4, energy: -4 }); S.circle[N.friend] = (S.circle[N.friend] || 0) + 1; }
  }
  nightHud(N);
}
async function chooseFriend(inv) {
  if (inv.friend) return inv.friend;
  const tier = fameTier();
  const avail = Object.entries(NJ().circle).filter(([id, f]) => (f.minTier || 0) <= tier);
  const offer = shuffle(avail).slice(0, 3);
  const c = await say({ speaker: '📱 GROUP CHAT', text: `${inv.title}. Who's coming with you?`, choices: [...offer.map(([id, f]) => ({ text: `${f.name}`, sub: f.grounded ? 'KEEPS YOU GROUNDED' : 'ALWAYS ONE MORE STOP', id })), { text: 'Go solo', sub: 'NO BACKUP', id: null }] });
  return c.id;
}
async function rideHome(N) {
  if (N.friend && NJ().circle[N.friend].grounded) { await say({ text: NJ().circle[N.friend].ride }); return; }
  const R0 = NJ().ride; const color = pick(R0.colors);
  const plate = () => 'NV ' + String.fromCharCode(65 + R(0, 25)) + R(1, 9) + String.fromCharCode(65 + R(0, 25)) + R(10, 99);
  const real = plate();
  const sign = zone([SC.w * .25, SC.h * .3, SC.w * .75, SC.h * .62], 'panel titlepop', `<div style="text-align:center;line-height:1.4">🚗 ${esc(color.toUpperCase())}<br><span style="font-size:1.6em;color:#fff">${real}</span></div>`);
  say({ text: 'Ride booked. Remember the plate. It\'s 2 AM on the Strip and every car looks the same.', noWait: true });
  await wait(settings.reduced ? 4000 : 3200); sign.remove();
  let opts = shuffle([real, real.slice(0, 3) + real[4] + real[3] + real.slice(5), real.slice(0, 6) + String((+real.slice(6) + 7) % 90 + 10)]);
  for (let tries = 0; tries < 3; tries++) {
    const c = await say({ text: `Three ${color}s pull up. Which one is yours?`, keys: true, choices: opts.map(p => ({ text: p, p })) });
    if (c.p === real) { flash(c._btn, true); popup([{ t: 'RIDE FOUND', c: 'up' }]); return; }
    flash(c._btn, false); N.t += 15; opts = opts.filter(p => p !== c.p); await say({ text: R0.wrong });
  }
}
async function memoryQuiz(N) {
  const met = N.met.filter((m, i, a) => a.findIndex(x => x.contact === m.contact) === i).slice(0, 2);
  for (const m of met) {
    const decoys = shuffle(Object.values(NJ().encounters).filter(e => e.name !== m.name && e.role).map(e => e.name)).slice(0, 2);
    const c = await say({ speaker: 'REMEMBER WHO YOU MET?', portrait: faceOf(m.id, NJ().encounters[m.id].look), text: `Who was the ${m.role}?`, keys: true, choices: shuffle([m.name, ...decoys]).map(n => ({ text: n, n })) });
    if (c.n === m.name) { flash(c._btn, true); if (!S.contacts.includes(m.contact)) S.contacts.push(m.contact); fx({}, ['NEW CONNECTION']); }
    else { flash(c._btn, false); await say({ text: `You text "great meeting you, ${c.n.split(' ')[0]}!" It's ${m.name}. Connection lost.` }); }
  }
}
async function runNight(inv) {
  S.contacts = S.contacts || []; S.circle = S.circle || {};
  const tier = fameTier();
  scene('night'); FX.night(true);
  zone([SC.w * .04, SC.h * .04, SC.w * .96, SC.h * .42], 'title neon', `<h1>${esc(inv.short)}</h1><p>${esc(inv.title.toUpperCase())}</p>`);
  const friend = await chooseFriend(inv);
  const lb = await say({ text: 'Before you go: set a leave time?', choices: [{ text: 'Home by 11:30.', v: 1410 }, { text: 'Home by 12:30.', v: 1470 }, { text: 'No plan. See how it goes.', v: null }] });
  const N = { inv, tier, friend, chaos: friend && NJ().circle[friend].chaos, t: NJ().startMinutes, vibe: 0, budget: 0, leaveBy: lb.v, met: [], public: [], usedEnc: [], leaving: null, followed: 0 };
  if (friend) S.circle[friend] = (S.circle[friend] || 0) + 1;
  window._night = N;
  const skippedFilm = !S.studiedToday;
  const mount = () => {
    scene('night');
    const z = zone([0, 0, SC.w, SC.h], 'nightMap'); const cv = document.createElement('canvas'); cv.width = COLS * TILE; cv.height = ROWS * TILE; z.appendChild(cv); N.g = cv.getContext('2d'); N.cv = cv;
    zone([SC.w * .02, 8, SC.w * .98, 70], 'panel chip nightHud'); nightHud(N);
    cv.addEventListener('click', e => {
      const r = cv.getBoundingClientRect(); const c = Math.floor((e.clientX - r.left) / r.width * COLS), rr = Math.floor((e.clientY - r.top) / r.height * ROWS);
      if (N.resolve) { const f = N.resolve; N.resolve = null; f({ to: { r: rr, c } }); }
    });
    let raf; const loop = t => { raf = requestAnimationFrame(loop); if (!document.body.contains(cv)) { cancelAnimationFrame(raf); return; } drawVenue(N, settings.reduced ? 0 : t); }; raf = requestAnimationFrame(loop);
  };
  setupVenue(N, inv.venue, 4); mount();
  const keyNav = e => { const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]; if (d && N.resolve) { e.preventDefault(); const f = N.resolve; N.resolve = null; f({ to: { r: N.pos.r + d[0], c: N.pos.c + d[1] } }); } };
  document.addEventListener('keydown', keyNav);
  await say({ text: `${NJ().venues[inv.venue].name}, ${clock(N.t)}. Tap the floor to walk. Talk to people (!), find your friend, and decide when to leave. The dance floor is slow, and people recognize you there.` });
  // ---- main loop
  outer: for (;;) {
    if (N.t >= NJ().closeMinutes) { await say({ text: 'The lights come on. Closing time. Everyone files out to the curb.' }); break; }
    if (N.leaving) break;
    const act = await new Promise(res => {
      N.resolve = res;
      say({ text: `${clock(N.t)}. ${N.npcs.length ? 'Tap a spot to walk there.' : 'You\'ve talked to everyone. Maybe it\'s time.'}`, choices: [{ text: '🚪 Head for the exit', v: 'exit' }] })
        .then(c => { if (c && c.v === 'exit' && N.resolve === res) { N.resolve = null; res({ to: N.exit }); } });
    });
    const path = bfs(N, act.to); if (!path || !path.length) continue;
    for (const step of path) {
      const npc = N.npcs.find(n => n.r === step.r && n.c === step.c);
      if (npc) { await encounter(N, npc); continue outer; }
      N.pos = step; const ch = N.map[step.r][step.c];
      N.t += ch === 'D' ? NJ().crowdMinutes : NJ().stepMinutes; nightHud(N);
      if (ch === 'D') { N.vibe += .5; if (rand() < NJ().recognizeChance * NJ().attentionMult[tier]) { N.spotted = (N.spotted || 0) + 1; popup([{ t: '👀 SPOTTED', c: 'gold' }]); if (tier >= 1 && rand() < .35) N.public.push({ text: 'MENDOZA SPOTTED ON THE DANCE FLOOR', good: rand() < .6, t: N.t }); } }
      await wait(settings.reduced ? 20 : 120);
      if (ch === 'E') {
        const c = await say({ text: `It's ${clock(N.t)}. Call it a night?`, choices: [{ text: 'Head home.', v: 1 }, { text: 'Not yet.', v: 0 }] });
        if (c.v) { N.leaving = 'exit'; break outer; }
        N.pos = { r: step.r - 1, c: step.c }; continue outer;
      }
      if (N.t >= NJ().closeMinutes) continue outer;
    }
  }
  // ---- one more spot
  if (N.chaos && N.leaving !== 'friend' && N.t < NJ().closeMinutes - 30) {
    const f = NJ().circle[N.friend];
    const c = await say({ speaker: f.name.toUpperCase(), portrait: faceOf(N.friend, f.look), text: f.oneMore, choices: [{ text: 'Head home.', v: 'home', sub: 'SLEEP' }, { text: 'Fifteen minutes, then home.', v: 'short', sub: 'MAYBE' }, { text: 'Follow the group.', v: 'go', sub: 'ANOTHER VENUE' }] });
    if (c.v === 'home') { S.circle[N.friend] = Math.max(0, (S.circle[N.friend] || 0) - 1); await say({ text: `${f.name}: "Booooo. …Okay, fine. Sleep well, QB."` }); }
    if (c.v === 'short') { const m = R(15, 75); N.t += m; nightFx(N, { vibe: 2, energy: -3 }); await say({ text: m > 30 ? `"Fifteen minutes" was ${m} minutes. It's ${clock(N.t)}.` : `Actually fifteen minutes. Personal growth.` }); }
    if (c.v === 'go') {
      N.followed++; N.t += 15; nightFx(N, { vibe: 3, energy: -4 });
      const next = pick(Object.keys(NJ().venues).filter(v => v !== N.venueId && v !== 'lounge'));
      setupVenue(N, next, 2); N.leaving = null; mount();
      await say({ text: `${NJ().venues[next].name}, ${clock(N.t)}. "One more spot." Sure.` });
      for (;;) {
        if (N.t >= NJ().closeMinutes || N.leaving) break;
        const act = await new Promise(res => { N.resolve = res; say({ text: `${clock(N.t)}. Second spot.`, choices: [{ text: '🚪 Head for the exit', v: 'exit' }] }).then(c2 => { if (c2 && c2.v === 'exit' && N.resolve === res) { N.resolve = null; res({ to: N.exit }); } }); });
        const path = bfs(N, act.to); if (!path) continue;
        let brk = false;
        for (const step of path) {
          const npc = N.npcs.find(n => n.r === step.r && n.c === step.c); if (npc) { await encounter(N, npc); break; }
          N.pos = step; N.t += N.map[step.r][step.c] === 'D' ? NJ().crowdMinutes : NJ().stepMinutes; nightHud(N); await wait(settings.reduced ? 20 : 120);
          if (N.map[step.r][step.c] === 'E') { brk = true; break; }
        }
        if (brk) break;
      }
    }
  }
  document.removeEventListener('keydown', keyNav);
  await rideHome(N);
  await finishNight(N, skippedFilm);
}
async function finishNight(N, skippedFilm) {
  const home = N.t + 20;
  scene('night'); FX.night(true);
  const vibe = Math.round(clamp(N.vibe, 0, 20));
  const good = N.public.filter(p => p.good), bad = N.public.filter(p => !p.good);
  zone([SC.w * .1, SC.h * .1, SC.w * .9, SC.h * .9], 'stats', `<div class="h">NIGHT RECAP</div><span>HOME AT</span><b>${clock(home)}</b><span>VIBE</span><b>${vibe}/20</b><span>PEOPLE MET</span><b>${N.met.length}</b><span>PHOTOS & CLIPS</span><b>${N.public.length + (N.spotted || 0)}</b>${N.public.length ? `<div class="titles">${N.public.slice(0, 3).map(p => `<span style="border-color:${p.good ? 'var(--good)' : 'var(--bad)'};color:${p.good ? 'var(--good)' : 'var(--bad)'}">${esc(p.text)}</span>`).join('')}</div>` : ''}`);
  await say({ text: home >= 1500 ? 'Late one. Tomorrow-you is not going to be thrilled.' : vibe >= 8 ? 'A good night, and you got home at a reasonable hour. Rare.' : 'A quiet night out. Sometimes that\'s the win.' });
  if (N.met.length) await memoryQuiz(N);
  // ---- apply
  const late = Math.max(0, home - 1380) / 60;
  S.nightLate = Math.min(28, Math.round(late * 7));
  if (home >= 1500) S.flags.morningAfter = clock(home);
  const inv = N.inv; const bonus = {};
  if (vibe >= 4) bonus.chem = Math.round(vibe / 3) + (inv.chem || 0);
  if (inv.mom) bonus.mom = inv.mom; if (inv.pr) bonus.pr = inv.pr;
  good.forEach(() => bonus.pr = (bonus.pr || 0) + 3); bad.forEach(() => bonus.pr = (bonus.pr || 0) - 4);
  fx(bonus);
  if (vibe >= 8) { const m = home < 1470 ? 2 : 1; S.nightMorale = (S.nightMorale || 0) + m; S.composure += m; }
  if (N.leaveBy && home <= N.leaveBy + 10) { if (typeof logDay === 'function') logDay('boundary'); popup([{ t: 'KEPT YOUR LEAVE TIME', c: 'up' }]); }
  if (skippedFilm) S.flags.nightNoFilm = (S.flags.nightNoFilm || 0) + 1;
  if (bad.length) { S.flags.nightScandal = true; S.headline = bad[0].text; }
  else if (good.length) S.headline = good[0].text;
  if (N.public.some(p => p.t >= 1440 || !p.good)) S.flags.momSawPhoto = true;
  S.nightNews = (S.nightNews || []).concat(N.public.slice(0, 2));
  S.wentOutToday = true; S.lastAction = 'night'; S.lateSlot = false;
  save();
}

// ---------------------------------------------------------------- hooks
ACTIONS.night = async () => { const inv = nightInvite(); if (!inv) return false; await runNight(inv); return true; };
function nightSundayNotes() {
  const J = NJ().sunday, out = [];
  if (S.flags.nightNoFilm) out.push(J.noFilm); if (S.flags.nightScandal) out.push(J.scandal);
  if ((S.nightMorale || 0) >= 2) out.push(J.morale); if (S.flags.reportedIntegrity) out.push(J.integrity);
  return out;
}
{
  const _morning = morning;
  morning = async function () {
    if (S.flags.morningAfter) {
      const MA = NJ().morningAfter; const time = S.flags.morningAfter; S.flags.morningAfter = null;
      scene('home', 0);
      const c = await say({ text: fill(MA.text, { time }), choices: MA.choices.map(x => ({ text: x.text, x })) });
      fx(c.x.effects || {}); if (c.x.loseSlot) S.slot++; if (c.x.result) await say({ text: c.x.result });
      if (c.x.loseSlot) return;
    }
    if (S.flags.reportedIntegrity && !S.flags.integrityThanked) {
      S.flags.integrityThanked = true; scene('home');
      fx({ chem: 3 }); await say({ speaker: D.config.coachName || 'COACH', portrait: COACH(), text: 'Team security told me what you did. That\'s how a pro handles it. Proud of you.' });
    }
    if ((S.contacts || []).length && rand() < .3 && S.day > 0) {
      S.contactPaid = S.contactPaid || {};
      const ready = S.contacts.filter(c => (S.contactPaid[c] ?? -9) < S.week - 1);
      if (ready.length) {
        const c = pick(ready); const P = NJ().connections[c]; S.contactPaid[c] = S.week; scene('home');
        zone([SC.w * .2, 60, SC.w * .8, 180], 'panel titlepop', '🤝 CONNECTION');
        fx(P.effects || {}); if (P.headline) S.headline = P.headline;
        await say({ text: P.text });
      }
    }
    return _morning();
  };
}
