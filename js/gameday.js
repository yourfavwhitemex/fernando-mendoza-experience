/* Sunday: the seeded game simulation, your big-play calls, and the on-field playback.
   Commentary lives in data/commentary.json. Shares game.js globals. */
'use strict';
// ---------------------------------------------------------------- game simulation (seeded, so skipping resolves the same game)
// `calls` holds the big plays you called so far. When the game reaches a big play with no call yet, it stops there
// and returns `pending`. Replaying with one more call gives the same game up to that point. auto = Coach calls the rest.
function simulate(seed, Rt, o, calls = [], auto = true) {
  const rnd = mulberry32(seed); const C = D.commentary; const used = {};
  const line = (k, v = {}) => { const a = C[k]; if (!a) return null; used[k] = (used[k] || 0) + 1; return fill(Array.isArray(a) ? a[Math.floor(rnd() * a.length)] : a, v); };
  const limited = (k, max, v) => (used[k] || 0) < max ? line(k, v) : null;
  const recv = D.roster.filter(m => /WR|TE/.test(m.position) && m.starter !== false); const rb = D.roster.find(m => m.position === 'RB');
  const pickTarget = () => { const w = recv.map(m => Math.max(10, S.trust[m.id] || 40) + (S.extra[m.id] || 0) * 15); let x = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < recv.length; i++) { x -= w[i]; if (x <= 0) return recv[i]; } return recv[0]; };
  const ev = []; const st = { att: 0, cmp: 0, yds: 0, td: 0, int: 0, calls: 0, good: 0 }; let nCall = 0, lastCall = -400;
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
    // ---- a big play: your call
    let call = null, look = null;
    if (poss === 'lv' && nCall < 7) {
      const gap = t - lastCall, endgame = t > 3420 && margin < 0 && margin >= -8;
      const kind4 = down === 4 && (100 - ball + 17 <= 55 || (togo <= 5 && ball > 45));
      if ((endgame && gap > 45) || (gap > 260 && (kind4 || (down === 3 && togo >= 4 && (ball >= 55 || t > 1500)) || (down >= 2 && ball >= 90)))) {
        look = ['blitz', 'box', 'zone'][Math.floor(rnd() * 3)]; const read = rnd() < .3 + Rt.read * .0065;
        const type = down === 4 ? 'fourth' : ball >= 90 ? 'goal' : endgame ? 'endgame' : 'third'; lastCall = t;
        if (nCall < calls.length) call = calls[nCall];
        else if (!auto) return { ev, st, lv, op, pending: { type, look, read, down, togo, ball, from, t, lv, op, fg: 100 - ball + 17 } };
        nCall++;
      }
    }
    if (call && call !== 'coach') st.calls++; else call = null;
    if (down === 4 && !(call && call !== 'fg' && call !== 'punt')) {
      const dist = 100 - ball + 17;
      const mustGo = late && margin < -3;
      if (call === 'fg' || (!call && !mustGo && dist <= 52)) {
        const p = (dist <= 35 ? .93 : dist <= 45 ? .82 : dist <= 52 ? .6 : .45) - (WX.kick || 0); const good = rnd() < p; t += 5;
        if (good) { if (poss === 'lv') lv += 3; else op += 3; }
        push({ kind: 'fg', from, to: poss === 'lv' ? 100 : 0, good, text: line(good ? 'fgGood' : 'fgMiss', { yards: dist }), score: good, call: call ? { good } : null }); if (call && good) st.good++;
        if (good) kick(); else turnover(ball); continue;
      }
      if (call === 'punt' || (!call && !mustGo && !(togo <= 2 && ball > 45 && rnd() < .45))) {
        const net = R2(rnd, 34, 48); const spot = ball + net; t += 8;
        push({ kind: 'punt', from, to: abs(Math.min(spot, 80)), text: line('punt'), call: call ? { good: true } : null }); if (call) st.good++;
        turnover(spot >= 100 ? 80 : spot); continue;
      }
    }
    let yards = 0, kind, text = '', comment = null, target = null, td = false;
    if (poss === 'lv') {
      if (rattled > 0) rattled--;
      const passP = (togo > 7 ? .72 : togo <= 2 ? .38 : .58) - (WX.run || 0) + (late && margin < 0 ? .25 : 0);
      // how your call matches what the defense is really doing
      const fit = call ? { quick: { blitz: .2, box: 0, zone: -.14 }, deep: { blitz: -.16, box: .16, zone: -.14 }, run: { blitz: 1, box: -3, zone: 6 } }[call][look] : 0;
      if (call ? call !== 'run' : rnd() < passP) {
        const blitz = call ? look === 'blitz' && call === 'deep' : rnd() < .18; let pc = .47 - (WX.pass || 0) + Rt.read * .0012 + Rt.chem * .0016 + (Rt.comp - 50) * .001 + (t > 2700 ? (Rt.stam - 60) * .002 : (Rt.stam - 60) * .0006) - (rattled ? .08 : 0) + (call ? fit + (call === 'quick' ? .1 : -.2) : 0);
        const pint = Math.max(.008, .028 + (60 - Rt.read) * .0004 + (t > 2700 && Rt.stam < 50 ? .015 : 0) + (rattled ? .015 : 0)) * (call === 'deep' ? (fit < 0 ? 2.6 : 1.2) : call === 'quick' ? .6 : 1);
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
            yards = call === 'deep' ? 17 + Math.floor(rnd() * 24) : call === 'quick' ? 4 + Math.floor(rnd() * 7) + (rnd() < .12 ? 8 + Math.floor(rnd() * 20) : 0) : 3 + Math.floor(rnd() * 12) + (rnd() < .1 + Rt.chem * .0008 ? 12 + Math.floor(rnd() * 30) : 0);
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
        kind = 'run'; yards = -1 + Math.floor(rnd() * 8) + (rnd() < .06 ? 12 + Math.floor(rnd() * 25) : 0) + (call ? fit : 0);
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
    const won = kind !== 'int' && (td || yards >= togo || (down < 3 && yards >= togo / 2)); const mark = call ? { good: won, look, play: call } : null; if (call && won) st.good++;
    if (call && !comment) comment = line(won ? 'callGood' : 'callBad');
    if (kind === 'int') { t += 10; const spot = ball + R2(rnd, 5, 20); push({ kind, from, to: abs(Math.min(spot, 95)), text, comment, target: target?.id, call: mark }); turnover(Math.min(spot, 95)); continue; }
    ball = clamp(ball + yards, 1, 100); t += kind === 'inc' ? 6 : R2(rnd, 24, 40);
    if (td) { if (poss === 'lv') { lv += 7; st.td += kind === 'comp' ? 1 : 0; } else op += 7; push({ kind, from, to: abs(100), text, comment, target: target?.id, score: true, td: true, call: mark }); kick(); continue; }
    if (yards >= togo) { down = 1; togo = Math.min(10, 100 - ball); } else { down++; togo -= yards; }
    push({ kind, from, to: abs(ball), text, comment, target: target?.id, call: mark });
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

// ---------------------------------------------------------------- your call: the big plays
const LOOKS = { blitz: ['BLITZ', 'They are bringing extra rushers. A quick throw beats it.'], box: ['STACKED BOX', 'Everybody is up near the line. There is room deep.'], zone: ['SOFT ZONE', 'They are sitting back. There is room to run underneath.'] };
async function bigCall(P, o) {
  const at = P.ball > 50 ? `the ${o.short} ${100 - P.ball}` : P.ball === 50 ? 'midfield' : `our own ${P.ball}`;
  const q = Math.min(4, Math.floor(P.t / 900) + 1), left = Math.round(q * 900 - P.t), diff = P.lv - P.op;
  const nth = ['', '1st', '2nd', '3rd', '4th'][P.down], goal = P.togo >= 100 - P.ball;
  const text = `${nth} & ${goal ? 'goal' : P.togo} at ${at}. ${diff === 0 ? 'Tied' : diff > 0 ? `Up ${diff}` : `Down ${-diff}`}, ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left in the ${['', '1st', '2nd', '3rd', '4th'][q]}.`;
  const note = P.read ? `YOUR READ: ${LOOKS[P.look].join('. ')}` : 'YOUR READ: They are disguising it. More film study gives you clearer reads.';
  const plays = [{ text: P.ball >= 90 ? 'Quick slant' : 'Quick pass', sub: 'SAFE', v: 'quick' }, { text: P.ball >= 88 ? 'Fade to the corner' : 'Go deep', sub: 'BIG RISK', v: 'deep' }, { text: 'Hand it off', sub: 'GROUND', v: 'run' }];
  const kicks = []; if (P.type === 'fourth') { if (P.fg <= 55) kicks.push({ text: `Kick the ${P.fg}-yard field goal`, sub: '3 POINTS', v: 'fg' }); else kicks.push({ text: 'Punt it away', sub: 'FIELD POSITION', v: 'punt' }); }
  const c = await say({ speaker: P.type === 'endgame' ? 'TWO-MINUTE DRILL' : 'YOUR CALL', portrait: PT.player, text, note, keys: true, timer: 15, choices: [...plays, ...kicks] });
  return c.timeout ? 'coach' : c.v;
}

// ---------------------------------------------------------------- game playback
function playGame(seed, Rt, o, setSB) {
  S.gameCalls = S.gameCalls || [];
  const calls = S.gameCalls; let G = simulate(seed, Rt, o, calls, false);
  return new Promise(resolve => {
    const cv = $('#cv'); cv.hidden = false; cv.width = 724; cv.height = 543; const g = cv.getContext('2d');
    const F = SC; const X = a => (F.goalLeft + a * (F.goalRight - F.goalLeft) / 100) / 2; const TOP = F.top / 2, BOT = F.bottom / 2, MID = (TOP + BOT) / 2;
    let i = -1, start = 0, speed = 1, dur = 1000, finished = false, asking = false, hold = null; const feed = [];
    const team = { lv: { j: D.config.team.jersey, h: D.config.team.trim, p: '#c9c6dc', n: '#fff' }, op: { j: o.jersey, h: o.trim, p: '#f4f4f4', n: o.trim } };
    // the scoreboard moves to the glass so it stays readable while the camera moves
    const sb = document.querySelector('.sb'); if (sb) { sb.className = 'sb live'; sb.style.cssText = ''; $('#pops').appendChild(sb); }
    const world = $('#world'); let cx = 50, cz = 1; const Z = () => settings.reduced ? 1 : $('#stage').clientWidth < 640 ? 2.3 : 2;
    const camera = (tx, tz) => {
      cx += (tx - cx) * .07; cz += (tz - cz) * .07; const px = X(cx) * 2 / SC.w, py = .51;
      const lim = (v, z) => Math.min(0, Math.max(1 - z, .5 - v * z)); world.style.transform = `translate(${lim(px, cz) * 100}%,${lim(py, cz) * 100}%) scale(${cz})`;
    };
    const ch = $('#ch');
    const panel = () => {
      sayToken++; clearInterval(typeIv); clearTimer(); tapHandler = null; $('#nm').textContent = 'COMMENTARY'; $('#pt').hidden = true; $('#more').hidden = true; ch.className = 'grid'; ctrl(); showFeed();
    };
    const ctrl = () => {
      ch.innerHTML = '';
      [['WATCH', 1], ['2× SPEED', 2], ['SKIP', 0]].forEach(([l, s]) => {
        const b = document.createElement('button'); b.className = 'btn ctrl' + (s && s === speed ? ' pick' : ''); b.textContent = l;
        b.onclick = e => { e.stopPropagation(); sfx('select'); if (s) { speed = s; ctrl(); } else skip(); }; ch.appendChild(b);
      });
    };
    const qc = t => { const q = Math.min(4, Math.floor(t / 900) + 1); const left = t >= 3600 ? 0 : Math.round(q * 900 - t); return [['1ST', '2ND', '3RD', '4TH'][q - 1], `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`]; };
    const ord = n => ['', '1ST', '2ND', '3RD', '4TH'][n] || '4TH';
    const showFeed = () => { $('#tx').innerHTML = `<div class="feed">${feed.slice(0, 4).map(f => `<div>${esc(f)}</div>`).join('')}</div>`; };
    const card = (cls, html, ms) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; $('#pops').appendChild(el); setTimeout(() => el.remove(), ms); };
    const apply = e => {
      const [q, cl] = qc(e.t), b = i > 0 ? G.ev[i - 1] : e; setSB(b.lv, b.op, q, cl, e.final ? 'FINAL' : e.kind === 'note' ? '' : `${e.poss === 'lv' ? 'LV' : o.short} · ${ord(e.down)} & ${e.togo}`);
    };
    // what lands when the play ends, not when it starts
    const payoff = e => {
      if (e.lv !== shown[0] || e.op !== shown[1]) { shown = [e.lv, e.op]; const b = document.querySelectorAll('.sb b'); if (b.length > 1) { b[0].textContent = e.lv; b[1].textContent = e.op; } }
      if (e.text) feed.unshift(e.text); if (e.comment) feed.unshift('🎙 ' + e.comment); showFeed();
      const items = []; if (e.comment) items.push({ t: e.comment, c: 'gold' });
      if (e.kind === 'int') items.push({ t: e.poss === 'lv' ? 'INTERCEPTION' : 'TURNOVER!', c: e.poss === 'lv' ? 'down' : 'up' });
      if (e.td && e.poss !== 'lv') items.push({ t: `${o.short} TOUCHDOWN`, c: 'down' });
      if (items.length) popup(items);
      if (e.td && e.poss === 'lv') { card('tdcard', '<b>TOUCHDOWN!</b>', 1500); FX.confetti(140); FX.shake(); sfx('td'); crowd(.09, 2.4); }
      else if (e.kind === 'int' || e.kind === 'sack') { FX.shake(); sfx(e.poss === 'lv' ? 'down' : 'up'); if (e.poss !== 'lv') crowd(.05); }
      else if (e.kind === 'fg' && e.good) { sfx('up'); if (e.poss === 'lv') crowd(.06); }
      else if (e.kind === 'note' && !e.final) sfx('whistle');
      else if (e.poss === 'lv' && Math.abs(e.to - e.from) >= 15) crowd(.045);
      if (e.call) card('callcard', `<span>${e.call.good ? 'GOOD CALL' : 'NO GOOD'}</span>`, 1300);
    };
    let paid = -1, shown = [0, 0];
    const next = now => {
      i++;
      if (i >= G.ev.length) { if (G.pending) { ask(); return; } finish(); return; }
      const e = G.ev[i]; apply(e);
      dur = (e.kind === 'note' ? (e.comment ? 1500 : 800) : e.poss === 'lv' ? 1900 : 750) / speed; if (e.comment || e.td || e.call) dur += 700 / speed; if (e.kind === 'note') { paid = i; payoff(e); }
      start = now;
    };
    const ask = async () => {
      asking = true; const P = G.pending; hold = { kind: 'set', poss: 'lv', from: P.from, to: P.from, look: P.read ? P.look : 'zone', down: P.down, togo: P.togo };
      const [q, cl] = qc(P.t); setSB(P.lv, P.op, q, cl, `LV · ${ord(P.down)} & ${P.togo}`);
      card('callcard', `<span>${P.type === 'endgame' ? 'TWO-MINUTE DRILL' : 'YOUR CALL'}</span>`, 1600); sfx('whistle'); crowd(.05, 2);
      const v = await bigCall(P, o); calls.push(v); save();
      G = simulate(seed, Rt, o, calls, false); i--; asking = false; hold = null; start = 0; dur = 0; panel(); if (v !== 'coach') FX.wipe();
    };
    const finish = () => {
      if (finished) return; finished = true; stopAnim();
      const e = G.ev.at(-1); setSB(e.lv, e.op, '4TH', '0:00', 'FINAL'); world.classList.add('glide'); world.style.transform = ''; draw(e, 1);
      ch.innerHTML = ''; ch.className = '';
      const b = document.createElement('button'); b.className = 'btn ctrl'; b.textContent = '▶ SEE THE STATS'; b.onclick = e2 => { e2.stopPropagation(); sfx('select'); world.classList.remove('glide'); resolve(G); }; ch.appendChild(b);
      tapHandler = null;
    };
    const skip = () => { if (asking) return; G = simulate(seed, Rt, o, calls, true); for (let k = paid + 1; k < G.ev.length; k++) { const e = G.ev[k]; if (e.text) feed.unshift(e.text); if (e.comment) feed.unshift('🎙 ' + e.comment); } i = G.ev.length - 1; showFeed(); finish(); };
    // ---- players: 13 x 17 pixels, facing the way they are going
    const R0 = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const sprite = (x, y, tm, dir, run = 0, o2 = {}) => {
      x = Math.round(x); y = Math.round(y);
      if (o2.down) { g.fillStyle = '#0005'; g.fillRect(x - 8, y + 2, 16, 3); R0(x - 7, y - 3, 14, 6, '#0b0a16'); R0(x - 6, y - 2, 4, 4, tm.p); R0(x - 2, y - 2, 6, 4, tm.j); R0(x + 3, y - 3, 5, 5, tm.h); return; }
      const st = run ? Math.floor(run) % 2 : -1; const fx2 = (a, w) => dir > 0 ? x + a : x - a - w;
      g.fillStyle = '#0005'; g.fillRect(x - 6, y + 6, 12, 3);
      R0(x - 5, y - 11, 10, 18, '#0b0a16');                                    // outline
      const l1 = st === 0 ? 3 : st === 1 ? -1 : 0, l2 = st === 0 ? -1 : st === 1 ? 3 : 0;
      R0(fx2(-4 + (st < 0 ? 0 : l1 - 1), 3), y + 1, 3, 6 - (st === 1 ? 2 : 0), tm.p); R0(fx2(1 + (st < 0 ? 0 : l2 - 2), 3), y + 1, 3, 6 - (st === 0 ? 2 : 0), tm.p);
      R0(x - 4, y - 5, 8, 7, tm.j); R0(x - 6, y - 5, 2, 4, tm.j); R0(x + 4, y - 5, 2, 4, tm.j); R0(x - 4, y + 1, 8, 1, tm.h); // jersey, sleeves, belt
      R0(x - 1, y - 3, 2, 3, tm.n); R0(fx2(5, 2), y - (o2.arm ? 9 : 2), 2, 3, '#c98d68');           // number, hand
      R0(x - 4, y - 11, 8, 6, tm.h); R0(x - 1, y - 11, 2, 3, tm.j); R0(fx2(2, 3), y - 8, 3, 2, '#1a1a22'); R0(fx2(4, 1), y - 9, 1, 4, '#8a8a9a'); // helmet, stripe, mask
      if (o2.star) { const b = Math.sin(performance.now() / 180) > 0 ? 0 : 1; R0(x - 3, y - 18 - b, 7, 2, '#ffc62b'); R0(x - 2, y - 16 - b, 5, 1, '#ffc62b'); R0(x, y - 15 - b, 1, 1, '#ffc62b'); }
    };
    const ball = (x, y, z = 0) => { x = Math.round(x); y = Math.round(y); if (z > 2) { g.fillStyle = '#0005'; g.fillRect(x - 2, y + 5, 5, 2); } R0(x - 4, y - z - 2, 9, 5, '#2a1208'); R0(x - 3, y - z - 1, 7, 3, '#a0522d'); R0(x - 1, y - z, 3, 1, '#fff'); };
    const draw = (e, p) => {
      g.clearRect(0, 0, 724, 543); if (!e) return;
      const dir = e.poss === 'lv' ? 1 : -1; const lx = X(e.from), ex = X(e.kind === 'inc' ? clamp(e.from + dir * (e.call && e.call.play === 'deep' ? 30 : 8 + (e.t % 3) * 5), 2, 98) : e.to); const now = performance.now();
      if (e.kind === 'note') { g.clearRect(0, 0, 724, 543); return; }
      const set = e.kind === 'set'; const a = set ? 0 : settings.reduced ? (p > .5 ? 1 : 0) : clamp((p - .14) / .6, 0, 1); const ph = a > 0 && a < 1 ? now / 90 : 0;
      g.fillStyle = '#3b7bffcc'; g.fillRect(Math.round(lx), TOP, 2, BOT - TOP);
      if (e.togo && Math.abs(e.togo) < 100) { const fx1 = X(clamp(e.from + dir * e.togo)); if (fx1 > X(0) + 2 && fx1 < X(100) - 2) { g.fillStyle = '#ffd400cc'; g.fillRect(Math.round(fx1), TOP, 2, BOT - TOP); } }
      const off = team[e.poss], def = team[e.poss === 'lv' ? 'op' : 'lv'];
      const kickPlay = e.kind === 'punt' || e.kind === 'fg', pass = ['comp', 'inc', 'int'].includes(e.kind), run = e.kind === 'run', sack = e.kind === 'sack';
      const qbx = lx - dir * (26 + (pass || sack ? Math.min(1, a * 2.4) * 16 : 0)), qby = MID;
      const ti = e.target ? D.roster.findIndex(m => m.id === e.target) : 0; const side = ti % 2 ? 1 : -1;
      const tgtY = MID + (e.target ? side * (34 + (e.target.length % 4) * 22) : 52);
      const cat = .56; let carrier = [qbx, qby];
      if (run) carrier = [lx - dir * 28 + (ex - lx + dir * 28) * a, MID + 12 + Math.sin(a * 5) * 14];
      if (pass && a > cat) { const k = (a - cat) / (1 - cat); const cxx = lx + (ex - lx) * .72; carrier = [cxx + (ex - cxx) * k, tgtY]; }
      const done = p > .8 && !e.td && !set;
      const P2 = [];                                                            // draw order by depth
      const add = (x, y, tm, d, r, o2) => P2.push([x, y, tm, d, r, o2]);
      [-42, -21, 0, 21, 42].forEach((dd, k) => add(lx - dir * (6 - a * 8), MID + dd, off, dir, ph && ph + k, null));
      if (!kickPlay) add(qbx, qby, off, dir, ph && a < .4 ? ph : 0, { star: e.poss === 'lv', arm: pass && a > .22 && a < .4, down: sack && done });
      add(run ? carrier[0] : lx - dir * (32 - a * 6), run ? carrier[1] : MID + 26, off, dir, run ? ph : 0, { down: run && done });
      [-104, 104, -70, 62].forEach((dd, k) => {
        const isT = pass && k === (side > 0 ? 1 : 0); const depth = (34 + k * 22) * a;
        let x = lx - dir * 6 + dir * depth, y = MID + dd; if (isT) { const k2 = Math.min(1, a / cat), cxx = lx + (ex - lx) * .72; x = a < cat ? lx - dir * 6 + (cxx - lx + dir * 6) * k2 : carrier[0]; y = MID + dd + (tgtY - MID - dd) * k2; }
        add(x, y, off, dir, ph && ph + k * .5, isT ? { down: done && e.kind === 'comp' } : null);
      });
      const lk = e.look || (e.call && e.call.look);
      const back = lk === 'blitz' ? 12 : lk === 'box' ? 18 : 34;
      const dpos = [[9, -32], [9, -11], [9, 11], [9, 32], [back, -50], [back, 0], [back, 50], [lk === 'box' ? 14 : 24, -106], [lk === 'box' ? 14 : 24, 106], [lk === 'zone' ? 92 : 66, -56], [lk === 'zone' ? 92 : 66, 58]];
      dpos.forEach(([dx, dy], k) => { const sx = lx + dir * dx, sy = MID + dy; const near = dx > 20 ? .92 : .62; const q = kickPlay ? 0 : a * near; const jx = (k % 3 - 1) * 9, jy = (k % 4 - 1.5) * 8; add(sx + (carrier[0] + jx + dir * 8 - sx) * q, sy + (carrier[1] + jy - sy) * q * .85, def, -dir, ph && ph + k * .37, { down: done && k % 5 === 1 && !kickPlay }); });
      P2.sort((m, n) => m[1] - n[1]).forEach(q => sprite(q[0], q[1], q[2], q[3], q[4], q[5] || {}));
      // ball
      let bx = carrier[0] + dir * 6, by = carrier[1] - 1, bz = 0;
      if (pass && a > .32 && a <= cat) { const k = (a - .32) / (cat - .32); const cxx = lx + (ex - lx) * .72; bx = qbx + (cxx - qbx) * k; by = qby + (tgtY - qby) * k; bz = Math.sin(k * Math.PI) * Math.min(60, 14 + Math.abs(cxx - qbx) * .28); for (let q = 1; q < 5; q++) { const k3 = Math.max(0, k - q * .05); g.globalAlpha = .4 - q * .08; R0(qbx + (cxx - qbx) * k3, qby + (tgtY - qby) * k3 - Math.sin(k3 * Math.PI) * Math.min(60, 14 + Math.abs(cxx - qbx) * .28), 4, 2, '#fff'); } g.globalAlpha = 1; }
      if (e.kind === 'inc' && a > cat) { bx = lx + (ex - lx) * .72 + dir * 16; by = tgtY + 8; }
      if (kickPlay) { bx = lx + (ex - lx) * a; by = MID; bz = Math.sin(a * Math.PI) * 90; }
      if (set) { bx = lx; by = MID + 4; }
      ball(bx, by, bz);
      // name tag on the catch
      if (e.poss === 'lv' && e.kind === 'comp' && a > cat && e.target) { const m = mate(e.target); if (m) { const s = m.name.split(' ').slice(-1)[0].toUpperCase(); g.font = "8px 'Silkscreen',monospace"; g.textAlign = 'center'; const w = g.measureText(s).width + 6; R0(carrier[0] - w / 2, carrier[1] - 27, w, 11, '#121848'); g.fillStyle = '#ffc62b'; g.fillText(s, carrier[0], carrier[1] - 18); } }
      return e.from + ((e.kind === 'inc' ? (ex - lx) / (X(100) - X(0)) * 100 : e.to - e.from)) * (set ? 0 : a) + dir * 4;
    };
    let lastNow = 0;
    const loop = now => {
      anim.raf = requestAnimationFrame(loop);
      if (!$('#pause').hidden || !$('#guide').hidden || !$('#modal').hidden) { if (lastNow && start) start += now - lastNow; lastNow = now; return; }
      lastNow = now;
      if (asking) { const f = draw(hold, 0); camera(f ?? 50, Z() * 1.12); return; }
      if (!start) start = now;
      if (i < 0 || now - start >= dur) next(now);
      if (finished || asking) return;
      const e = G.ev[i]; const p = Math.min(1, (now - start) / dur); const f = draw(e, p);
      if (paid < i && p > .62) { paid = i; payoff(e); }
      camera(e.kind === 'note' ? 50 : f ?? 50, e.kind === 'note' ? 1 : Z());
    };
    panel(); stopAnim(); anim = { raf: requestAnimationFrame(loop) };
  });
}
