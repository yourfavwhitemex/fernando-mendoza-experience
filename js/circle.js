/* Vegas Circle: fictional nightlife contacts. Not dating: Fernando learns to handle
   attention, invitations, visibility and boundaries like a pro. Content: data/circle.json. */
'use strict';
const CJ = () => D.circle;
function VC() { if (!S.vc) S.vc = { people: {}, invite: null }; return S.vc; }
function person(id) { const v = VC(); return v.people[id] || (v.people[id] = { pushes: 0, gaveIn: 0, distanced: false, met: false, respect: 0, network: 0, attended: 0, rain: null, history: [], paid: false }); }
function note(id, text) { const p = person(id); p.history.push({ w: opp().week, text }); if (p.history.length > 20) p.history.shift(); }

async function dm(id, text, choices) {
  const P = CJ().people[id];
  scene('phone');
  zone(SC.screen, 'feedZone', `<div class="dm"><div class="dmh"><img src="${P.portrait}" alt=""><div><b>${esc(P.name)}</b><span>${esc(P.role)}</span></div></div><div class="bub">${esc(text)}</div></div>`);
  return say({ speaker: `📱 DM · ${P.name.toUpperCase()}`, portrait: P.portrait, text, choices });
}
// morning: a contact may DM you
async function circleMorning() {
  if (S.day < 1 || S.day > 5 || rand() > CJ().dmChance) return;
  const v = VC(); const ids = Object.keys(CJ().people);
  // rain checks come due first
  const due = ids.find(id => person(id).rain === S.week && S.day >= 3);
  const live = ids.filter(k => !person(k).distanced);
  if (!live.length && !due) return;
  if (S.flags.owesBlair && !person('blair').distanced) { S.flags.owesBlair = false; const O = CJ().owesBlair; const c0 = await dm('blair', O.text, O.choices.map(x => ({ text: x.text, x }))); fx(c0.x.effects || {}); if (c0.x.flag) S.flags[c0.x.flag] = true; await say({ text: c0.x.reply }); return; }
  const id = due || freshOne(live, 'vc'); const P = CJ().people[id]; const p = person(id);
  if (p.met && P.pressure && p.attended + p.pushes >= 1 && rand() < (P.influence === 'bad' ? .6 : .4)) return pressureDM(id);
  if (!p.met) {
    p.met = true;
    const c = await dm(id, P.intro, [{ text: 'Friendly reply. Nice to meet you!', v: 'warm' }, { text: 'Thanks! I keep my schedule pretty tight in season.', v: 'clear' }, { text: 'Leave it on read.', v: 'read' }]);
    if (c.v === 'warm') { p.respect += 1; note(id, 'Replied to the first DM.'); }
    if (c.v === 'clear') { p.respect += 2; note(id, 'Was upfront about his schedule.'); if (typeof logDay === 'function') logDay('boundary'); }
    if (c.v === 'read') note(id, 'Left the first DM on read.');
    save(); return;
  }
  let text = pick(P.invites);
  if (due) { text = `You said off day. Holding you to it! ${text}`; p.rain = null; }
  const opts = CJ().replies.map(r => ({ text: r.text, sub: r.tag, r }));
  if (P.influence !== 'good' && p.pushes) opts.push({ text: fill(CJ().distance.text, { name: P.name.split(' ')[0] }), sub: CJ().distance.tag, r: { v: 'distance', respect: 0, boundary: true } });
  const c = await dm(id, text, opts);
  if (c.r.v === 'distance') return stepBack(id);
  const r = c.r; p.respect += r.respect;
  if (due && (r.v === 'go' || r.v === 'short')) { p.respect += 2; note(id, 'Followed through on a rain check.'); if (typeof logDay === 'function') logDay('promise'); }
  if (due && r.v !== 'go' && r.v !== 'short') { p.respect -= 2; note(id, 'Rain-checked, then bailed again.'); }
  if (r.boundary && typeof logDay === 'function') logDay('boundary');
  const reply = CJ().reactions[P.style][r.v];
  if (r.v === 'go' || r.v === 'short') { v.invite = { id, day: S.day, week: S.week, short: r.v === 'short' }; note(id, r.v === 'short' ? 'Accepted for one hour.' : 'Accepted an invite.'); }
  if (r.v === 'later') { p.rain = S.week + 1; note(id, 'Offered a rain check.'); }
  if (r.v === 'no') note(id, 'Politely declined.');
  await dm(id, reply, []);
  if (r.respect >= 2) popup([{ t: `${P.name.split(' ')[0].toUpperCase()}: RESPECT +`, c: 'gold' }]);
  save();
}
async function pressureDM(id) {
  const P = CJ().people[id]; const p = person(id);
  const pr = P.pressure[p.pushes % P.pressure.length]; p.pushes++;
  const c = await dm(id, pr.text, [{ text: pr.hold, v: 'hold', sub: 'HOLD THE LINE' }, { text: pr.give.text, v: 'give', sub: 'GIVE IN' }, { text: fill(CJ().distance.text, { name: P.name.split(' ')[0] }), v: 'distance', sub: 'STEP BACK' }]);
  if (c.v === 'distance') return stepBack(id);
  if (c.v === 'hold') {
    note(id, 'Held the line under pressure.'); if (typeof logDay === 'function') logDay('boundary');
    popup([{ t: 'HELD THE LINE', c: 'up' }]); fx({ energy: 3 }, [], true);
    if (pr.holdReply) await dm(id, pr.holdReply, []);
  } else {
    const g = pr.give; p.gaveIn++; note(id, 'Gave in to pressure.');
    fx(g.effects || {}); if (g.flag) S.flags[g.flag] = true; if (g.late) S.nightLate = (S.nightLate || 0) + Math.round(g.late / 8);
    if (g.flag === 'integrityRisk') S.flags.reportedIntegrity = true;
    if (g.flag === 'skippedPractice') S.flags.nightNoFilm = (S.flags.nightNoFilm || 0) + 1;
    if (g.public) S.nightNews = (S.nightNews || []).concat([{ text: 'MENDOZA SPOTTED SNEAKING OUT AFTER CURFEW', good: false }]);
    await say({ text: g.result });
  }
  save();
}
async function stepBack(id) {
  const P = CJ().people[id]; const p = person(id); const D0 = CJ().distance;
  p.distanced = true; note(id, 'Stepped back from the friendship.'); if (typeof logDay === 'function') logDay('boundary');
  await dm(id, fill(D0.reply[P.influence] || D0.reply.mixed, { name: P.name.split(' ')[0] }), []);
  fx({ energy: 4 }, ['BOUNDARY SET']);
  await say({ speaker: 'MARISOL', text: fill(D0.friend, { name: P.name.split(' ')[0] }).replace(/^Marisol texts: /, '') });
  save();
}
// tonight's invite from a contact replaces the generic one
{
  const _nightInvite = nightInvite;
  nightInvite = function () {
    const v = S && VC().invite;
    if (v && v.week === S.week && v.day === S.day && S.slot === 2 && !S.wentOutToday) {
      const P = CJ().people[v.id];
      return { id: 'vc-' + v.id, host: v.id, venue: P.venue, title: `${P.name}'s event`, short: `${P.name.split(' ')[0].toUpperCase()}'S EVENT`, vibe: 1.2, attention: P.style === 'attention' ? 1.6 : P.style === 'supportive' ? .7 : 1.3, shortPromise: v.short };
    }
    return _nightInvite();
  };
  // the host appears in the venue as your "friend"
  const _chooseFriend = chooseFriend;
  chooseFriend = async function (inv) {
    if (!inv.host) return _chooseFriend(inv);
    const P = CJ().people[inv.host]; const key = 'vc:' + inv.host;
    NJ().circle[key] = { name: P.name, role: P.role, portrait: P.portrait, grounded: P.style === 'supportive', chaos: P.style === 'lifestyle', look: { skin: '#c98d68', hair: '#2a1a10', style: 'short', shirt: '#7a3a8a' }, lines: ['Glad you came.'], oneMore: `${P.name}: "Everyone's heading to one more spot. Coming?"`, ride: `${P.name} has a car waiting for you out front. "Go get some sleep."` };
    VC().tonight = inv.host; return key;
  };
  const _faceOf = faceOf;
  faceOf = (key, look) => (NJ().circle[key] && NJ().circle[key].portrait) || _faceOf(key, look);
  const _friendTalk = friendTalk;
  friendTalk = async function (N) {
    if (!N.friend || !N.friend.startsWith('vc:')) return _friendTalk(N);
    const id = N.friend.slice(3); const P = CJ().people[id]; const p = person(id); const M = CJ().nightMoments;
    const keys = Object.keys(M).filter(k => !M[k].lifestyleOnly || P.style === 'lifestyle');
    const bad = (CJ().badMoments || {})[id];
    const m = bad && !N.badDone && rand() < .7 ? (N.badDone = true, pick(bad)) : M[pick(keys)];
    const c = await say({ speaker: P.name.toUpperCase(), portrait: P.portrait, text: fill(m.text, { name: P.name.split(' ')[0], time: clock(N.t) }), choices: m.choices.map(x => ({ text: x.text, x })) });
    const x = c.x;
    if (x.respect) p.respect += x.respect; if (x.network) p.network += x.network;
    if (x.effects) nightFx(N, x.effects);
    if (x.late) N.t += x.late; if (x.flag) S.flags[x.flag] = true;
    if (x.boundary && typeof logDay === 'function') logDay('boundary');
    const pub = rollPublic(N, { ...x, good: x.good && fill(x.good, { NAMEUP: P.name.toUpperCase() }), bad: x.bad && fill(x.bad, { OPP: opp().opponent.toUpperCase() }) });
    if (pub) VC().photo = id;
    if (x.reply) await say({ speaker: P.name.toUpperCase(), portrait: P.portrait, text: x.reply });
    if (P.style !== 'supportive' && !x.boundary) N.t += 10;
    nightHud(N); save();
  };
  const _finishNight = finishNight;
  finishNight = async function (N, skippedFilm) {
    const host = VC().tonight; VC().tonight = null;
    if (host) {
      const p = person(host); const P = CJ().people[host]; p.attended++;
      const home = N.t + 20;
      if (N.inv.shortPromise) {
        if (home <= NJ().startMinutes + 90) { p.respect += 2; note(host, 'Said one hour, meant one hour.'); popup([{ t: 'KEPT YOUR WORD', c: 'up' }]); if (typeof logDay === 'function') logDay('promise'); }
        else { p.respect -= 1; note(host, 'Said one hour. Stayed much longer.'); }
      }
      if (N.public.length) VC().photo = host;
      if (VC().photo && !S.tags.includes('vc:' + host)) {
        S.tags.push('vc:' + host);
        const q = JSON.parse(JSON.stringify(CJ().media)); q.requires = 'vc:' + host; q.q = q.q.replace('{name}', P.name);
        D.media.followups.push(q);
      }
      delete NJ().circle['vc:' + host];
    }
    return _finishNight(N, skippedFilm);
  };
  // network payoffs, once per contact, when respect is earned
  const _morning = morning;
  morning = async function () {
    const r = await _morning();
    if (S.phase === 'week' && S.slot === 0) {
      const id = Object.keys(CJ().people).find(k => { const p = person(k); return !p.paid && p.attended >= 1 && p.respect + p.network >= 5; });
      if (id) {
        const P = CJ().people[id]; person(id).paid = true; scene('home');
        zone([SC.w * .2, 60, SC.w * .8, 180], 'panel titlepop', '🤝 CONNECTION');
        fx(P.networkEffects); await say({ speaker: P.name.toUpperCase(), portrait: P.portrait, text: P.network });
      } else await circleMorning();
    }
    return r;
  };
  // media followups need to exist after a reload
  const _media = media;
  media = async function (o) {
    S.tags.filter(t => t.startsWith('vc:')).forEach(t => {
      if (!D.media.followups.some(f => f.requires === t)) { const P = CJ().people[t.slice(3)]; const q = JSON.parse(JSON.stringify(CJ().media)); q.requires = t; q.q = q.q.replace('{name}', P.name); D.media.followups.push(q); }
    });
    return _media(o);
  };
  // Mom asks about the photo
  const _callMom = callMom;
  callMom = async function (o = {}) {
    if (VC().photo && !o.postgame) {
      const M = CJ().mom; VC().photo = null;
      scene('call'); callOverlays();
      const c = await say({ speaker: 'MOM', portrait: PT.mom, text: M.ask, choices: M.choices.map(x => ({ text: x.text, x })) });
      fx(c.x.effects); await say({ speaker: 'MOM', portrait: PT.mom, text: c.x.reply });
    }
    return _callMom(o);
  };
}
