/* Scene effects: pixel transitions, city lights, camera flashes, dust, steam, weather, confetti,
   the week strip, and text that always fits its box. All drawn by code. Shares game.js globals. */
'use strict';
const FX = (() => {
  const U = 4;                       // one effect pixel = 4 art pixels
  let key = '', W = 362, H = 272, lights = [], parts = [], weather = null, last = 0, flash = 0, flashAt = [0, 0], nextFlash = 0, skyline = false;
  const fc = () => $('#fxc'), r = (a, b) => a + Math.random() * (b - a);
  // where each painting has city lights to twinkle: [left, top, right, bottom] in art pixels
  const CITY = { title: [[0, 500, 760, 830], [1230, 380, 1448, 700]], call: [[180, 220, 560, 430]], home: [[560, 230, 1440, 480]], phone: [[430, 200, 850, 480]], playbook: [[370, 120, 1060, 350]], prayer: [[520, 330, 1170, 560]], field: [[0, 0, 1448, 130], [0, 960, 1448, 1086]] };
  const lightCache = {};
  function findLights(src, img) {   // sample the painting for its own bright pixels so the twinkle lines up
    const id = key + src; if (lightCache[id]) return lightCache[id];
    const out = []; if (!CITY[key]) return out;
    try {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
      for (const [x0, y0, x1, y1] of CITY[key]) {
        const w = Math.floor((x1 - x0) / U), h = Math.floor((y1 - y0) / U), d = g.getImageData(x0 / U | 0, y0 / U | 0, w, h).data;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 215 && d[i + 1] > 150 && d[i + 2] < 190 && Math.random() < .5) { const p = i / 4; out.push([(x0 / U | 0) + p % w, (y0 / U | 0) + Math.floor(p / w), Math.random() * 6.28, r(.6, 2.4)]); }
      }
    } catch (e) { }
    return (lightCache[id] = shuffle(out).slice(0, 260));
  }
  function scan() { const img = $('#bg'); lights = []; if (!CITY[key]) return; const k = key; const go = () => { if (key === k) lights = findLights(img.src.slice(-60), img); }; img.complete && img.naturalWidth ? go() : img.addEventListener('load', go, { once: true }); }
  function scene(k) {
    const changed = k !== key; key = k; skyline = false; parts = []; flash = 0; weather = null; nextFlash = performance.now() + 700;
    const c = fc(); W = Math.round(SC.w / U); H = Math.round(SC.h / U); c.width = W; c.height = H;
    if (k === 'field' && S && S.gameWeather && S.gameWeather.id) weather = S.gameWeather.id;
    scan(); amb(); if (changed) wipe(); weekStrip(); fitSoon();
  }
  function amb() { const u = $('#bg').getAttribute('src'); if (u && !/night-bg/.test(u)) $('#amb').style.backgroundImage = `url("${u}")`; }
  // ---- drawing
  const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  function burst(g, x, y, s) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < s; i++) px(g, x + dx * i - (dy ? 1 : 0), y + dy * i - (dx ? 1 : 0), dy ? 3 - (i > s / 2 ? 2 : 0) : 1, dx ? 3 - (i > s / 2 ? 2 : 0) : 1, '#fffbe0'); for (let i = 1; i < s * .55; i++) [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => px(g, x + a * i, y + b * i, 1, 1, '#fff1b0')); }
  function frame(t) {
    requestAnimationFrame(frame);
    if (t - last < 50 || !SC || document.hidden) return; const dt = Math.min(.1, (t - last) / 1000); last = t;
    const c = fc(), g = c.getContext('2d'); g.clearRect(0, 0, W, H);
    if (settings.reduced && !skyline) return;
    const T = t / 1000;
    if (skyline) drawSkyline(g, settings.reduced ? 0 : T);
    const day = key === 'home' && S && S.slot < 2 && !/night/.test($('#bg').src);
    if (!day) lights.forEach(l => { const v = Math.sin(T * l[3] + l[2]); if (v > .72) px(g, l[0], l[1], 1, 1, '#fff'); else if (v < -.72) px(g, l[0], l[1], 1, 1, key === 'field' ? '#2a1a4a' : '#5a2a7a'); });
    if ((key === 'media' || key === 'field' || key === 'title') && t > nextFlash) {
      const spots = key === 'media' ? [[66, 35], [314, 41]] : key === 'title' ? [[r(310, 360), r(105, 165)]] : [[r(4, 358), r(3, 28)], [r(4, 358), r(246, 268)]];
      flashAt = pick2(spots); flash = 1; nextFlash = t + (key === 'media' ? r(500, 2100) : key === 'field' ? r(90, 420) : r(400, 1500));
    }
    if (flash > 0) {
      if (key === 'media') { g.globalAlpha = flash * .16; px(g, 0, 0, W, H, '#fff'); g.globalAlpha = 1; burst(g, flashAt[0], flashAt[1], Math.round(8 + flash * 16)); }
      else burst(g, flashAt[0], flashAt[1], Math.round(1 + flash * 3));
      flash -= dt * (key === 'media' ? 4 : 7);
    }
    if (key === 'call' && Math.random() < .25) parts.push({ x: r(181, 188), y: 146, vx: 0, vy: -9, l: 1.6, m: 1.6, k: 'steam', o: r(0, 6) });
    if (key === 'church' && parts.length < 46) parts.push({ x: r(0, 190), y: r(20, 160), vx: r(1, 4), vy: r(1, 4), l: r(3, 6), m: 6, k: 'dust' });
    if (key === 'prayer' && parts.length < 22) parts.push({ x: r(30, 300), y: r(60, 220), vx: r(-1, 2), vy: r(-3, -1), l: r(3, 6), m: 6, k: 'dust' });
    if (key === 'church') [[270, 112], [321, 112]].forEach(([x, y], i) => { const f = Math.sin(T * 9 + i * 2) > 0 ? 1 : 0; g.globalAlpha = .14 + f * .05; px(g, x - 6, y - 6, 13, 12, '#ffd25a'); g.globalAlpha = 1; px(g, x, y - 2 - f, 1, 3 + f, '#fff1b0'); });
    if (weather === 'rain') for (let i = 0; i < 5; i++) parts.push({ x: r(0, W + 40), y: -4, vx: -50, vy: 260, l: 1.4, m: 1.4, k: 'rain' });
    if (weather === 'snow') for (let i = 0; i < 2; i++) parts.push({ x: r(0, W), y: -2, vx: r(-12, 6), vy: r(22, 44), l: 9, m: 9, k: 'snow' });
    if (weather === 'wind' && Math.random() < .3) parts.push({ x: -10, y: r(10, 250), vx: 210, vy: r(-6, 6), l: 2.2, m: 2.2, k: 'gust' });
    parts = parts.filter(p => (p.l -= dt) > 0 && p.y < H + 8 && p.x > -20 && p.x < W + 50);
    for (const p of parts) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'steam') { g.globalAlpha = p.l / p.m * .8; px(g, p.x + Math.sin(T * 3 + p.o) * 2, p.y, 1, 2, '#fff'); }
      else if (p.k === 'dust') { g.globalAlpha = Math.min(1, p.l) * (.35 + .35 * Math.sin(T * 2 + p.x)); px(g, p.x, p.y, 1, 1, '#ffe9b0'); }
      else if (p.k === 'rain') { g.globalAlpha = .55; px(g, p.x, p.y, 1, 5, '#a9c8ff'); }
      else if (p.k === 'snow') px(g, p.x, p.y, 1 + (p.vy > 34 ? 1 : 0), 1 + (p.vy > 34 ? 1 : 0), '#fff');
      else if (p.k === 'gust') { g.globalAlpha = .4; px(g, p.x, p.y, 12, 1, '#fff'); }
      else if (p.k === 'conf') { p.vy = Math.min(70, p.vy + 90 * dt); p.vx *= .97; px(g, p.x, p.y, Math.sin(T * 12 + p.o) > 0 ? 3 : 1, 2, p.c); }
      g.globalAlpha = 1;
    }
  }
  const pick2 = a => a[Math.floor(Math.random() * a.length)];
  function confetti(n = 120, cols = ['#ffc62b', '#ff4fa8', '#c9c6dc', '#4bd1ff', '#fff']) { if (settings.reduced) return; for (let i = 0; i < n; i++) { const L = i % 2; parts.push({ x: L ? -4 : W + 4, y: r(H * .2, H * .75), vx: (L ? 1 : -1) * r(30, 230), vy: r(-120, -10), l: r(1.6, 3.4), m: 3, k: 'conf', c: pick2(cols), o: r(0, 6) }); } }
  function shake() { if (settings.reduced) return; const s = $('#stage'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); setTimeout(() => s.classList.remove('shake'), 420); }
  // ---- pixel-diamond scene change
  let wipeId = 0;
  function wipe() {
    const c = $('#wipe'); if (settings.reduced || !c) return; const id = ++wipeId; const cw = 40, chh = 30, s = 8; c.width = cw * s; c.height = chh * s; c.hidden = false;
    const g = c.getContext('2d'); g.fillStyle = '#0a0d2a'; g.fillRect(0, 0, c.width, c.height); const t0 = performance.now();
    const step = now => {
      if (id !== wipeId) return; const p = (now - t0) / 380; if (p >= 1) { c.hidden = true; return; }
      g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#0a0d2a';
      for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++) { const k = Math.max(0, Math.min(1, 1.35 - p * 2.3 + (x + y) / (cw + chh) * .95)); if (k <= 0) continue; const q = Math.ceil(k * s); g.fillRect(x * s + (s - q) / 2, y * s + (s - q) / 2, q, q); }
      requestAnimationFrame(step);
    }; requestAnimationFrame(step);
  }
  // ---- the Strip at night, for nights out (384 x 256)
  let bld = null;
  function drawSkyline(g, T) {
    if (!bld) { const q = mulberry32(702); bld = { stars: Array.from({ length: 70 }, () => [q() * 384 | 0, q() * 110 | 0, q() * 6]), far: [], near: [] }; for (let x = -6; x < 384;) { const w = 14 + q() * 20 | 0; bld.far.push([x, w, 40 + q() * 46 | 0]); x += w; } for (let x = -4; x < 384;) { const w = 22 + q() * 30 | 0; bld.near.push([x, w, 34 + q() * 52 | 0, q() * 5 | 0, q() * 99 | 0]); x += w + (q() * 7 | 0); } }
    ['#0b0726', '#160b3a', '#250f52', '#3c1466', '#5e1c74', '#8a2a7c'].forEach((c, i) => px(g, 0, i * 32, 384, 33, c));
    bld.stars.forEach(([x, y, o]) => Math.sin(T * 2 + o) > -.4 && px(g, x, y, 1, 1, '#fff'));
    px(g, 320, 22, 14, 14, '#f4ecd0'); px(g, 317, 25, 20, 8, '#f4ecd0'); px(g, 324, 27, 3, 3, '#d8c8a0');
    bld.far.forEach(([x, w, h]) => { px(g, x, 190 - h, w, h, '#2a1352'); for (let yy = 194 - h; yy < 186; yy += 5) for (let xx = x + 2; xx < x + w - 2; xx += 4) if ((xx * 7 + yy * 3) % 5 < 2) px(g, xx, yy, 1, 2, '#9a4ab0'); });
    const beam = Math.sin(T) * 3; g.globalAlpha = .35; for (let i = 0; i < 120; i++) px(g, 96 + beam * i / 120 - i / 26, 128 - i, 2 + i / 13, 1, '#bfe8ff'); g.globalAlpha = 1;
    for (let i = 0; i < 62; i++) { px(g, 97 - i * .9, 128 + i, i * 1.8 + 1, 1, '#120a2c'); if (i % 9 === 0) px(g, 97 - i * .9, 128 + i, i * 1.8 + 1, 1, '#4bd1ff'); }
    px(g, 280, 66, 4, 124, '#c9b8e0'); px(g, 274, 60, 16, 5, '#e8dcff'); px(g, 271, 56, 22, 4, '#ff4fa8'); px(g, 281, 40, 2, 16, '#e8dcff'); if (Math.sin(T * 5) > 0) px(g, 280, 37, 4, 4, '#ff4040');
    const wx = 208, wy = 140, R0 = 30; for (let a = 0; a < 48; a++) { const q = a / 48 * 6.283 + T * .12; px(g, wx + Math.cos(q) * R0, wy + Math.sin(q) * R0, 2, 2, ['#ff4fa8', '#ffc62b', '#4bd1ff'][(a + Math.floor(T * 4)) % 3]); } for (let a = 0; a < 6; a++) for (let i = 4; i < R0; i += 3) { const q = a / 6 * 6.283 + T * .12; px(g, wx + Math.cos(q) * i, wy + Math.sin(q) * i, 1, 1, '#8a6ac0'); }
    bld.near.forEach(([x, w, h, k, sd]) => { const c = ['#ffc62b', '#ff4fa8', '#4bd1ff', '#c43bd6', '#ff8a3a'][k]; px(g, x, 206 - h, w, h, '#150a30'); px(g, x, 206 - h, w, 2, c); for (let yy = 212 - h; yy < 198; yy += 6) for (let xx = x + 3; xx < x + w - 3; xx += 5) if ((xx * 13 + yy * 7 + sd + Math.floor(T * .7) * 3) % 7 < 4) px(g, xx, yy, 2, 3, (xx + yy) % 3 ? '#ffd76a' : c); if (Math.floor(T * 3 + sd) % 5) { px(g, x + 3, 198, w - 6, 5, c); } });
    px(g, 0, 206, 384, 50, '#1a1030'); px(g, 0, 206, 384, 3, '#4a2a6a'); px(g, 0, 209, 384, 1, '#ff4fa8');
    for (let x = 0; x < 384; x += 24) px(g, x, 231, 12, 2, '#ffc62b');
    for (let i = 0; i < 6; i++) { const x = ((T * (38 + i * 7) + i * 90) % 440) - 30; px(g, x, 216, 18, 5, ['#c42a2a', '#2f6df0', '#e8e6f4', '#ffc62b', '#5b3aa6', '#1a1a22'][i]); px(g, x + 4, 212, 10, 4, '#0b0a16'); px(g, x + 18, 218, 7, 2, '#fff1b0'); const y = 412 - ((T * (30 + i * 9) + i * 70) % 440); px(g, y, 240, 20, 6, ['#5b3aa6', '#e8e6f4', '#c42a2a', '#1a1a22', '#ffc62b', '#2f6df0'][i]); px(g, y + 5, 236, 10, 4, '#0b0a16'); px(g, y + 20, 242, 3, 2, '#ff4040'); }
    for (let i = 0; i < 9; i++) { const x = 14 + i * 46; px(g, x, 178, 2, 30, '#0c0618'); [[-7, 0], [-5, -3], [4, -3], [6, 0], [-1, -5]].forEach(([a, b]) => px(g, x + a, 177 + b, 5, 2, '#0c0618')); }
  }
  // ---- keep labels inside their boxes, whatever the font or screen
  const FIT = '.chip,.titlepop,.timer,.board>div,.title,.sb,.jnum,.plate,.verse,.stats,.nt,.lcard,.hl,.ratings,.big';
  function fit() {
    document.querySelectorAll(FIT).forEach(el => {
      el.style.removeProperty('--f'); let f = 1, n = 0; const low = el.classList.contains('nt') ? .66 : .42;
      const over = () => { const kids = el.children.length ? [...el.children] : []; const b = el.getBoundingClientRect(); if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) return true; return kids.some(k => { const q = k.getBoundingClientRect(); return q.width > b.width + 1 || q.height > b.height + 1; }); };
      while (over() && f > low && n++ < 24) { f *= .94; el.style.setProperty('--f', f.toFixed(3)); }
    });
  }
  let fq = 0; function fitSoon() { if (fq) return; fq = requestAnimationFrame(() => { fq = 0; fit(); }); }
  // ---- week strip
  function weekStrip() {
    const el = $('#week'); if (!el) return; if (!S || !S.archetype) { el.innerHTML = ''; return; }
    const o = opp(), sun = S.phase === 'sunday';
    el.innerHTML = D.config.days.map((d, i) => { const now = !sun && i === S.day; return `<div class="${now ? 'now' : sun || i < S.day ? 'past' : ''}">${d.slice(0, 3)}<span>${[0, 1, 2].map(k => `<i class="${sun || i < S.day || (now && k < S.slot) ? 'x' : ''}"></i>`).join('')}</span></div>`; }).join('') + `<div class="sun ${sun ? 'now' : ''}">SUN<b>${o.home === false ? '@' : ''}${esc(o.short)}</b></div>`;
  }
  function start() {
    requestAnimationFrame(frame);
    new MutationObserver(fitSoon).observe($('#stage'), { childList: true, subtree: true });
    window.addEventListener('resize', fitSoon); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);
  }
  return { scene, confetti, shake, wipe, scan, amb, weekStrip, fitSoon, start, night: on => { skyline = on; } };
})();
// crowd noise, from filtered static
function crowd(vol = .05, dur = 1.4) {
  if (settings.muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .6; const g = ac.createGain(), t = ac.currentTime;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .2); g.gain.linearRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(ac.destination); s.start();
  } catch (e) { }
}
