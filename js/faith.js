/* Faith & Reflection: an optional, sincere routine. No score, no "approval" meter:
   just a private journal and small human effects (composure, perspective, rest).
   Prayer never guarantees results; a loss never means anything about faith.
   Content in data/faith.json. Loaded last; shares globals with the other scripts. */
'use strict';
const FJ = () => D.faith;
const PASTOR = () => PT.pastor || (PT.pastor = pixelFace({ ...FJ().church.pastorLook, bg: '#5a3a2a' }));
function F() {
  if (!S.faith) S.faith = { routine: {}, journal: [], intention: null, weekComp: 0, lived: {} };
  return S.faith;
}
const dayLabel = () => S.phase === 'sunday' ? 'Sunday' : cap(D.config.days[S.day] || 'Sunday');
function journal(text) {
  const f = F(); f.journal.push({ w: (opp().week || S.week + 1), d: dayLabel(), text });
  if (f.journal.length > 80) f.journal = f.journal.slice(-80);
}
function faithComp(n) { const f = F(); const room = FJ().weeklyComposureCap - f.weekComp; const add = Math.max(0, Math.min(n, room)); if (add) { f.weekComp += add; S.composure += add; } }
// called from across the game when you actually do something an intention is about
function logDay(tag) {
  if (!tag || !S) return; const f = F();
  f.today = f.today || []; if (!f.today.includes(tag)) f.today.push(tag);
  if (f.intention === tag && !f.livedToday) {
    f.livedToday = true; journal('✔ ' + FJ().lived[tag]); faithComp(.5);
    setTimeout(() => popup([{ t: 'INTENTION KEPT', c: 'gold' }]), 400);
  }
}

// ---------------------------------------------------------------- morning prayer
async function morningPrayer() {
  const f = F(), M = FJ().morning;
  if (f.routine.morning === undefined) {
    scene('prayer');
    const c = await say({ text: M.invite, choices: [{ text: 'Yes, make it part of my routine.', v: true }, { text: 'Not right now.', v: false }] });
    f.routine.morning = c.v; if (!c.v) return;
  }
  if (!f.routine.morning) return;
  scene('prayer');
  const c = await say({ text: pick(M.prompts), choices: M.choices.map(x => ({ text: x.text, x })) });
  if (c.x.skip) return;
  f.intention = c.x.intention; f.livedToday = false;
  if (c.x.effects) fx(c.x.effects, [], true);
  journal(c.x.journal); faithComp(.5);
  popup([{ t: 'CENTERED', c: 'gold' }]);
}

// ---------------------------------------------------------------- scripture, journal, routine
async function reflectMenu() {
  const f = F(); const key = `${S.week}-${S.day}`;
  scene('prayer');
  for (;;) {
    const c = await say({ speaker: 'FAITH & REFLECTION', text: f.intention ? `Today's intention: ${FJ().lived[f.intention].replace(/^You /, '').replace(/\.$/, '')}.` : 'A quiet corner, a lamp, and a few minutes.', choices: [
      { text: f.passageKey === key ? '📖 Today\'s passage (read)' : '📖 Read today\'s passage', v: 'read', disabled: f.passageKey === key },
      { text: '📓 Open my journal', v: 'journal' },
      { text: `☀ Morning prayer: ${f.routine.morning ? 'ON' : 'OFF'}`, v: 'm' },
      { text: `🌙 Evening reflection: ${f.routine.evening !== false ? 'ON' : 'OFF'}`, v: 'e' },
      { text: '◀ Back', v: 'back' }] });
    if (c.v === 'back') return false;
    if (c.v === 'm') f.routine.morning = !f.routine.morning;
    if (c.v === 'e') f.routine.evening = f.routine.evening === false;
    if (c.v === 'journal') await showJournal();
    if (c.v === 'read') {
      f.passageKey = key;
      const p = freshOne(FJ().passages, 'verse');
      const z = zone([SC.w * .14, SC.h * .12, SC.w * .86, SC.h * .62], 'panel verse', `<small>${esc(p.ref)} · ${esc(FJ().church.translation)}</small><p>${esc(p.text)}</p>`);
      await say({ text: `"${p.text}" (${p.ref})` });
      const a = await say({ text: `How do you want to live that out today?`, choices: [...p.apply.map(x => ({ text: x.text, x })), { text: 'Just sit with it for now.', x: null }] });
      z.remove();
      if (a.x) { f.intention = a.x.tag; f.livedToday = false; journal(`Read ${p.ref}. Intention: ${a.x.text}`); popup([{ t: 'INTENTION SET', c: 'gold' }]); }
      else journal(`Read ${p.ref} and sat with it.`);
      faithComp(.5); (f.today || []).includes(f.intention) && logDay(f.intention);
    }
    save();
  }
}
async function showJournal() {
  const f = F();
  const rows = f.journal.slice().reverse().slice(0, 40).map(e => `<li><b>Wk ${e.w} · ${esc(e.d)}</b>${esc(e.text)}</li>`).join('') || '<li>Your journal is empty. That\'s okay. Start whenever.</li>';
  const z = zone([SC.w * .1, SC.h * .06, SC.w * .9, SC.h * .94], 'journal', `<h3>FAITH &amp; REFLECTION</h3><ul>${rows}</ul>`);
  z.addEventListener('click', e => e.stopPropagation());
  await say({ text: 'Your private journal. No scores, just a record of the days.', choices: [{ text: 'Close the journal' }] });
  z.remove();
}

// ---------------------------------------------------------------- church & pastor
async function churchService(kind) {
  const C = FJ().church; const f = F();
  scene('church');
  zone([SC.w * .2, 40, SC.w * .8, 150], 'panel titlepop', '⛪ ' + esc((kind === 'chapel' ? C.chapelName : C.midweekName).toUpperCase()));
  fx({ energy: 5 }, [], true);
  const last = S.results.at(-1);
  const pool = FJ().sermons.filter(s => !(last && !last.win) || s.theme !== 'gratitude');
  const sermon = freshOne(pool, 'sermon', s => s.theme);
  await say({ text: sermon.text });
  journal(`${kind === 'chapel' ? C.chapelName : C.midweekName}: ${sermon.theme}.`);
  faithComp(1); S.flags.wentChurch = true; if (!S.tags.includes('church')) S.tags.push('church');
  const stay = await say({ text: `${kind === 'chapel' ? 'Afterward, the team chaplain' : `Afterward, ${C.pastor}`} catches you by the door.`, choices: [{ text: 'Stay and talk.', v: 1 }, { text: 'Head home.', v: 0 }] });
  if (stay.v) await pastorTalk();
  return true;
}
async function pastorTalk() {
  const C = FJ().church; const last = S.results.at(-1);
  const topics = FJ().pastorTopics.filter(t => (!t.afterLoss || (last && !last.win)) && (!t.afterWin || (last && last.win)));
  const opener = pick(['Everyone knows your number. How are you doing when the jersey comes off?', 'How\'s your heart this week? Not your arm. Your heart.', 'Vegas is a lot. How are you really?']);
  const c = await say({ speaker: C.pastorTitle, portrait: PASTOR(), text: opener, keys: true, choices: shuffle(topics).slice(0, 4).map(t => ({ text: t.label, t })) });
  const t = c.t;
  const r = await say({ speaker: C.pastorTitle, portrait: PASTOR(), text: t.reply, choices: t.choices.map(x => ({ text: x.text, x })) });
  const x = r.x;
  if (x.effects) fx(x.effects, [], true);
  if (x.composure) faithComp(x.composure);
  if (x.intention) { F().intention = x.intention; F().livedToday = false; }
  journal(x.journal || `Talked with ${C.pastor}: ${t.label.replace(/["“”]/g, '')}`);
  await say({ speaker: C.pastorTitle, portrait: PASTOR(), text: x.reply });
  popup([{ t: 'PERSPECTIVE', c: 'gold' }]);
}

// ---------------------------------------------------------------- service
function serviceOffer() {
  if (!S || S.phase !== 'week' || S.slot > 1 || S.day < 1) return null;
  const f = F(); const key = `${S.week}-${S.day}`;
  if (f.serveKey !== key) { f.serveKey = key; f.serve = rand() < .3 && f.servedWeek !== S.week ? freshOne(FJ().service, 'serve').id : null; }
  return f.serve ? FJ().service.find(s => s.id === f.serve) : null;
}
async function doService(s) {
  scene('church');
  zone([SC.w * .2, 40, SC.w * .8, 150], 'panel titlepop', '🤝 ' + esc(s.title.toUpperCase()));
  await say({ text: s.text });
  fx(s.effects); faithComp(s.composure || 0); journal(s.journal); logDay('service');
  F().servedWeek = S.week; F().serve = null;
  const P = FJ().servicePost;
  const c = await say({ text: P.ask, choices: [{ text: P.quiet.text, v: 'q' }, { text: P.post.text, v: 'p' }] });
  if (c.v === 'q') journal(P.quiet.journal);
  else { fx(P.post.effects); S.headline = P.post.headline; }
  return true;
}

// ---------------------------------------------------------------- evening reflection
async function eveningReflection() {
  const f = F(), E = FJ().evening;
  if (f.routine.evening === false) return;
  scene('prayer');
  const start = await say({ text: E.intro, choices: [{ text: 'Take a few minutes.', v: 1 }, { text: 'Skip tonight.', v: 0 }] });
  if (!start.v) return;
  if (rand() < .35) {
    const p = await say({ text: E.phoneInterrupt, choices: E.phoneChoices.map(x => ({ text: x.text, v: x.v })) });
    if (p.v === 'scroll') { journal(E.scrollJournal); fx({ energy: -3 }, [], true); return; }
    if (p.v === 'silence') S.phoneSilenced = true;
    if (p.v === 'one') S.phoneSilenced = true;
  } else S.phoneSilenced = true;
  const g = await say({ text: E.gratitude, wrap: true, choices: shuffle(E.gratitudeOptions).slice(0, 4).map(x => ({ text: x })) });
  const r = await say({ text: E.responsibility, choices: E.responsibilityOptions.map(x => ({ text: x.text, x })) });
  const i = await say({ text: E.intention, wrap: true, choices: E.intentionOptions.map(x => ({ text: x.text, x })) });
  journal(`Grateful for: ${g.text}.${r.x.tag ? ' Owning: ' + r.x.text.replace(/^I /, '') : ''} Tomorrow: ${i.x.text.toLowerCase()}.`);
  if (r.x.tag) logDay('truth');
  f.nextIntention = i.x.tag; faithComp(.5);
  popup([{ t: 'AT PEACE', c: 'gold' }]);
}

// ---------------------------------------------------------------- Sunday
async function faithPregame() {
  const O = FJ().sundayOptions; const f = F();
  scene('prayer');
  const ch = [];
  if (!f.chapelWeek || f.chapelWeek !== S.week) ch.push({ text: O.chapel.text, x: O.chapel, sub: '90 MIN BEFORE KICKOFF' });
  ch.push({ text: O.pray.text, x: O.pray }, { text: O.later.text, x: O.later, v: 'later' }, { text: O.skip.text, x: O.skip });
  const c = await say({ text: O.intro, note: O.chapelNote, choices: ch });
  if (c.x.journal && c.v !== 'later') journal(c.x.journal);
  if (c.x.composure) { faithComp(c.x.composure); popup([{ t: 'CENTERED', c: 'gold' }]); }
  if (c.v === 'later') f.lateService = S.week;
}
async function faithPostgame(win) {
  const P = FJ().postgame; const f = F();
  scene('prayer');
  const go = await say({ text: win ? P.win : P.loss, choices: [{ text: 'Take the minute.', v: 1 }, { text: 'Not tonight.', v: 0 }] });
  if (go.v) {
    const g = await say({ text: P.grateful, wrap: true, choices: shuffle(FJ().evening.gratitudeOptions).slice(0, 4).map(x => ({ text: x })) });
    const helpers = D.roster.filter(m => m.featured).sort((a, b) => (S.trust[b.id] || 40) - (S.trust[a.id] || 40)).slice(0, 2).map(m => m.name);
    const h = await say({ text: P.helped, wrap: true, choices: [...helpers, 'Mom', 'The offensive line', D.config.coachName ? 'Coach Kubiak' : 'Coach'].map(x => ({ text: x })) });
    const o = await say({ text: P.own, wrap: true, choices: P.ownOptions.map(x => ({ text: x })) });
    journal(`${win ? 'After a win' : 'After a loss'}: grateful for ${g.text.toLowerCase()}; ${h.text} helped me; ${o.text.toLowerCase()}.`);
    if (!win) { fx({ energy: 6 }, ['PERSPECTIVE']); }
    if (/Mom/.test(h.text) || /Mom/.test(g.text)) S.flags.thankMom = true;
  }
  if (f.lateService === S.week) { journal(FJ().sundayOptions.later.journal); S.flags.wentChurch = true; }
}

// ---------------------------------------------------------------- hooks
ACTIONS.reflect = async () => reflectMenu();
ACTIONS.church = async () => churchService(S.day === FJ().church.chapelDay ? 'chapel' : 'midweek').then(r => { if (S.day === FJ().church.chapelDay) F().chapelWeek = S.week; return r; });
ACTIONS.serve = async () => { const s = serviceOffer(); return s ? doService(s) : false; };
function faithActions() {
  const C = FJ().church; const out = [];
  if (S.slot === 2 && (S.day === C.midweekDay || S.day === C.chapelDay)) out.push({ id: 'church', text: S.day === C.chapelDay ? '⛪ TEAM CHAPEL' : '⛪ CHURCH', sub: S.day === C.chapelDay ? C.chapelName.toUpperCase() : C.midweekName.toUpperCase() });
  const s = serviceOffer(); if (s) out.push({ id: 'serve', text: '🤝 SERVE', sub: s.title.toUpperCase() });
  out.push({ id: 'reflect', text: '📖 REFLECT', sub: 'FREE' });
  return out;
}
{
  const _morning = morning;
  morning = async function () {
    const f = F();
    f.today = []; f.livedToday = false; S.phoneSilenced = false;
    if (f.nextIntention) { f.intention = f.nextIntention; f.nextIntention = null; } else f.intention = null;
    await morningPrayer();
    return _morning();
  };
  const _night = night;
  night = async function () { await eveningReflection(); return _night(); };
  const _weekIntro = weekIntro;
  weekIntro = async function () { F().weekComp = 0; S.flags.wentChurch = false; return _weekIntro(); };
  const _notes = nightSundayNotes;
  nightSundayNotes = function () { const o = _notes(); if (F().weekComp >= 2) o.push(FJ().sundayNote); return o; };
}
