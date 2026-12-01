/* Phone feed: fictional accounts react to interviews, Mom, teammates and Sunday results.
   Content lives in data/social.json. Loaded after game.js and shares its globals. */
'use strict';
const ICON = n => `img/icons/${n}.webp`;
const SOC = () => D.social;
const feedKey = () => `${S.week}-${S.day}`;
let feedResolve = null;

// ---------------------------------------------------------------- build the day's feed
function socialVars(extra = {}) {
  return { opponent: opp().opponent, record: record(), headline: S.headline, ...extra };
}
function fillDeep(v, vars) {
  if (typeof v === 'string') return fill(v, vars);
  if (Array.isArray(v)) return v.map(x => fillDeep(x, vars));
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = fillDeep(v[k], vars); return o; }
  return v;
}
function makePost(key, vars = {}, mateId = null) {
  const t = SOC().posts[key]; if (!t) return null;
  const vv = socialVars(vars); const acc = SOC().accounts[t.who] || {};
  const big = acc.verified ? 8 : 1;
  const replies = (t.replies || []).map(r => {
    const rr = fillDeep(r, vv);
    if (r.knownText && mateId && !known(mateId)) rr.text = fill(r.knownText, vv);
    return rr;
  });
  return { id: key + '-' + Math.floor(rand() * 1e9), key, who: t.who, text: fill(t.text, vv), like: t.like || {}, repost: t.repost || {}, replies, mom: !!t.mom, art: !!t.art,
    mateId, counts: { l: R(12, 400) * big, r: R(2, 60) * big, p: R(1, 40) * big }, ago: `${R(1, 11)}h`, liked: false, reposted: false, replied: false, muted: false, thread: [] };
}
function buildFeed() {
  const out = []; const add = (k, v, m) => { const p = makePost(k, v, m); if (p) out.push(p); };
  (S.nightNews || []).slice(0, 2).forEach(n => add(n.good ? 'nightGood' : 'nightBad', { text: n.text.charAt(0) + n.text.slice(1).toLowerCase() })); S.nightNews = [];
  if (S.pendingScreenshot) { add('screenshot', { quote: S.pendingScreenshot }); S.pendingScreenshot = null; }
  const last = S.results.at(-1);
  if (last && S.feedResults !== S.results.length) {
    S.feedResults = S.results.length;
    const v = { us: last.us, them: last.them, yds: last.st.yds, td: last.st.td, int: last.st.int, opponent: (D.config.season[last.week] || {}).opponent || 'them' };
    if (last.win) { add('winRecap', v); add('winHype', v); }
    else {
      add('lossRecap', v);
      if (S.socialQuotes.length) add('resurface', { ...v, quote: pick(S.socialQuotes) }); else add('lossTroll', v);
      add('lossSupport', v);
    }
  }
  if (S.headline && S.feedHeadline !== S.headline) { if (S.feedHeadline !== undefined) add('sportsTake'); S.feedHeadline = S.headline; }
  if (S.wrongNames.length > (S.feedWrong || 0)) {
    const w = S.wrongNames.at(-1); const m = mate(w.id); S.feedWrong = S.wrongNames.length;
    if (m) add('wrongName', { num: m.number, said: w.said, name: m.name }, m.id);
  }
  const q = S.quotes.filter(x => x.week === S.week).at(-1);
  if (q && rand() < .45) add('reporterQuote', { quote: q.text });
  if (S.missed >= 2) add('momMissed'); else if (S.day % 2 === 0) add('momProud');
  if (rand() < .65) {
    const feat = D.roster.filter(m => m.featured && m.position !== 'QB');
    const worked = feat.filter(m => S.extra[m.id]);
    const m = pick(worked.length ? worked : feat);
    if (m) add('teammatePhoto', { mate: m.name, mateFirst: m.first, num: m.number }, m.id);
  }
  if (S.day >= 4) add('pregame');
  const recent = S.feedRecent || [];
  const fillers = freshPick(SOC().fillers.filter(k => !recent.includes(k) && !out.some(p => p.key === k)), 8, 'post');
  while (out.length < 6 && fillers.length) add(fillers.shift());
  S.feedRecent = out.map(p => p.key);
  const head = out.filter(p => /Recap|screenshot/.test(p.key)), rest = shuffle(out.filter(p => !head.includes(p)));
  return [...head, ...rest];
}
function ensureFeed() { if (S.feedKey !== feedKey() || !S.feed) { S.feed = buildFeed(); S.feedKey = feedKey(); save(); } }
function feedBadge() {
  if (!S) return '';
  if (S.feedKey !== feedKey()) return 'NEW POSTS';
  const n = (S.feed || []).filter(p => !p.seen).length; return n ? `${n} NEW` : 'FEED';
}

// ---------------------------------------------------------------- render
function avatar(who) {
  const a = SOC().accounts[who] || {};
  return `<span class="av" style="background:${a.color || '#555'}"><img src="${a.portrait || ICON(a.icon || 'profile')}" alt=""></span>`;
}
const fmt = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'K' : String(n);
function postHtml(p) {
  const a = SOC().accounts[p.who] || {};
  if (p.muted) return `<div class="post muted" data-id="${p.id}"><img src="${ICON('mute')}" alt=""> Muted ${esc(a.handle)}</div>`;
  const th = p.thread.map((t, i) => {
    const ta = SOC().accounts[t.who] || {};
    const del = t.who === 'you' && t.risky && !t.deleted ? `<button class="ib del" data-act="delete" data-i="${i}" aria-label="Delete reply"><img src="${ICON('trash')}" alt=""></button>` : '';
    const rep = t.replies && !t.answered ? `<button class="ib sm" data-act="threadReply" data-i="${i}"><img src="${ICON('reply')}" alt="">Reply</button>` : '';
    return `<div class="th ${t.who === 'you' ? 'you' : ''}">${avatar(t.who)}<div><b>${esc(ta.name)}</b>${ta.verified ? `<img class="vf" src="${ICON('verified')}" alt="verified">` : ''} ${esc(t.text)}${rep}</div>${del}</div>`;
  }).join('');
  return `<div class="post ${p.seen ? '' : 'new'}" data-id="${p.id}">
    <div class="ph">${avatar(p.who)}<div class="who"><b>${esc(a.name)}</b>${a.verified ? `<img class="vf" src="${ICON('verified')}" alt="verified">` : ''}<span>${esc(a.handle)} · ${p.ago}</span></div></div>
    <div class="pt">${esc(p.text)}</div>
    ${p.art ? `<div class="artbox"><img src="${PT.player}" alt="Fan art"></div>` : ''}
    ${th}
    <div class="pa">
      <button class="ib ${p.liked ? 'on' : ''}" data-act="like" ${p.liked ? 'disabled' : ''}><img src="${ICON('like')}" alt="Like">${fmt(p.counts.l)}</button>
      <button class="ib" data-act="reply" ${p.replied ? 'disabled' : ''}><img src="${ICON('reply')}" alt="Reply">${fmt(p.counts.r)}</button>
      <button class="ib ${p.reposted ? 'on' : ''}" data-act="repost" ${p.reposted ? 'disabled' : ''}><img src="${ICON('repost')}" alt="Repost">${fmt(p.counts.p)}</button>
    </div></div>`;
}
function mountFeed(posts, title = 'FEED') {
  const host = document.createElement('div'); host.className = 'feed-ui'; host.id = 'feedUI';
  const unread = posts.filter(p => !p.seen).length;
  host.innerHTML = `<div class="fh"><img src="${ICON('home')}" alt=""><span>${title}</span><img src="${ICON('search')}" alt=""><span class="bell"><img src="${ICON('bell')}" alt="">${unread ? `<i>${unread}</i>` : ''}</span><button class="ib x" data-act="close" aria-label="Put the phone down"><img src="${ICON('close')}" alt=""></button></div><div class="fl">${posts.map(postHtml).join('')}<div class="end">You're all caught up. Put the phone down. 📵</div></div>`;
  host.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b || b.disabled) return; e.stopPropagation();
    const card = b.closest('.post'); const post = card ? posts.find(p => p.id === card.dataset.id) : null;
    sfx('select'); if (feedResolve) { const r = feedResolve; feedResolve = null; r({ act: b.dataset.act, post, i: +b.dataset.i }); }
  });
  const wide = $('#stage').clientWidth >= 640;
  $('#feedSlot').innerHTML = '';
  if (wide) zone(SC.screen, 'feedZone').appendChild(host);
  else {
    zone(SC.screen, 'feedZone mini', `<div class="mini"><img src="${ICON('bell')}" alt=""><b>${unread || ''}</b><span>SCROLL BELOW ▼</span></div>`);
    $('#feedSlot').appendChild(host);
  }
  return host;
}
function refreshPost(host, posts, post) {
  const el = host.querySelector(`.post[data-id="${post.id}"]`); if (!el) return;
  const tmp = document.createElement('div'); tmp.innerHTML = postHtml(post); el.replaceWith(tmp.firstElementChild);
}

// ---------------------------------------------------------------- interactions
function applyEffects(eff = {}, post, extra = []) {
  const e = { ...eff }; const tr = e.trust; delete e.trust;
  if (tr && post && post.mateId) S.trust[post.mateId] = (S.trust[post.mateId] || 40) + tr;
  fx(e, extra);
}
function applyReply(post, r) {
  applyEffects({ ...(r.effects || {}), trust: r.trust }, post, [r.popup]);
  if (r.flag) S.flags[r.flag] = true;
  if (r.coach) S.flags.coachAnnoyed = true;
  if (typeof logDay === 'function') logDay({ 'LAUGH IT OFF': 'patience', 'PROTECT YOUR PEACE': 'patience', 'PUT THE PHONE DOWN': 'boundary', 'OWN IT': 'truth', 'APOLOGIZE': 'truth', 'MAKE IT RIGHT': 'truth', 'HYPE HIM UP': 'credit', 'HUMBLE': 'credit', 'THANK THEM': 'gratitude', 'SHOW UP': 'service', 'AFFECTIONATE': 'promise' }[r.tag]);
  if (r.quote && r.text) { S.socialQuotes.push(r.text); S.socialQuotes = S.socialQuotes.slice(-6); }
}
function tickDoomscroll() {
  S.feedActions = (S.feedActions || 0) + 1;
  if (S.feedActions > SOC().doomscrollAfter) fx({ energy: -3 }, ['DOOMSCROLLING']);
}
async function chooseReply(post, replies, who) {
  const a = SOC().accounts[who] || {};
  const ch = replies.map(r => ({ text: r.mute ? `Mute ${a.handle}` : r.text, sub: r.tag, r }));
  ch.push({ text: '◀ Keep scrolling', r: null });
  const c = await say({ speaker: `REPLY TO ${a.handle}`, portrait: PT.player, text: `"${post.text}"`, choices: ch, keys: true });
  return c && c.r;
}
async function handleReply(host, posts, post, replies, who, threadItem) {
  const r = await chooseReply(post, replies, who);
  if (!r) return;
  tickDoomscroll();
  if (threadItem) threadItem.answered = true; else post.replied = true;
  if (r.mute) { post.muted = true; applyReply(post, r); refreshPost(host, posts, post); save(); return; }
  post.counts.r++;
  post.thread.push({ who: 'you', text: r.text, risky: !!r.risky });
  applyReply(post, r); refreshPost(host, posts, post); save();
  if (r.thread) {
    await say({ text: 'Typing…', noWait: true });
    await wait(settings.reduced ? 200 : 900);
    post.thread.push({ who: r.thread.who, text: r.thread.text, replies: r.thread.replies || null, answered: false });
    sfx('blip'); refreshPost(host, posts, post); save();
  }
}
async function runFeed(posts, opts = {}) {
  scene('phone');
  const host = mountFeed(posts, opts.title);
  posts.forEach(p => p.seen = true); save();
  for (;;) {
    const action = await new Promise(res => {
      feedResolve = res;
      say({ text: opts.intro || 'Scroll the feed. Tap ♥ to like, 💬 to reply, ⇄ to repost — or just keep scrolling.', choices: [{ text: '📵 PUT THE PHONE DOWN', v: 'close' }] })
        .then(c => { if (c && c.v === 'close' && feedResolve === res) { feedResolve = null; res({ act: 'close' }); } });
    });
    const { act, post, i } = action;
    if (act === 'close') break;
    if (act === 'like' && !post.liked) { post.liked = true; post.counts.l++; applyEffects(post.like, post); tickDoomscroll(); }
    if (act === 'repost' && !post.reposted) { post.reposted = true; post.counts.p++; applyEffects(post.repost, post, ['REPOSTED']); tickDoomscroll(); }
    if (act === 'reply' && !post.replied) await handleReply(host, posts, post, post.replies, post.who, null);
    if (act === 'threadReply') { const t = post.thread[i]; if (t && t.replies && !t.answered) await handleReply(host, posts, post, t.replies, t.who, t); }
    if (act === 'delete') {
      const t = post.thread[i];
      if (t && !t.deleted) {
        post.thread.splice(i, 1);
        if (post.thread[i] && post.thread[i].who !== 'you') post.thread.splice(i, 1);
        const caught = rand() < SOC().screenshotChance;
        if (caught) S.pendingScreenshot = t.text;
        popup([{ t: caught ? 'SCREENSHOTTED 📸' : 'DELETED', c: caught ? 'down' : 'gold' }]);
        await say({ text: caught ? SOC().deleteCaught : SOC().deleteSafe });
      }
    }
    refreshPost(host, posts, post || {}); save();
  }
  // Mom notices when you scroll past her post
  posts.forEach(p => {
    if (p.mom && !p.momChecked) { p.momChecked = true; if (!p.liked && !p.replied && !p.reposted) { S.flags.momPostIgnored = true; fx({ mom: -3 }, ['MOM NOTICED'], true); } }
  });
  $('#feedSlot').innerHTML = ''; save();
}
async function openFeed() { ensureFeed(); await runFeed(S.feed); }

// ---------------------------------------------------------------- "Put the phone down" (some nights)
async function midnightFeed() {
  const M = SOC().midnight;
  const p = { id: 'mid-' + Math.floor(rand() * 1e9), key: 'midnight', who: 'hottake', text: freshOne(M.takes, 'take', x => x.slice(0, 24)), like: { pr: -1 }, repost: { pr: -2, chem: 1 }, replies: M.replies, mom: false,
    counts: { l: R(200, 3000), r: R(80, 900), p: R(20, 300) }, ago: 'now', liked: false, reposted: false, replied: false, muted: false, thread: [] };
  sfx('ring');
  if (mods().nightOwl) p.replies = p.replies.map(r => r.effects && r.effects.energy < 0 ? { ...r, effects: { ...r.effects, energy: Math.round(r.effects.energy / 2) } } : r);
  await runFeed([p], { title: '12:04 AM', intro: M.intro });
  if (S.flags.lateArgue) { S.flags.lateArgue = false; S.flags.lateNights = (S.flags.lateNights || 0) + 1; }
}

// ---------------------------------------------------------------- hooks into the week
ACTIONS.phone = async () => { await openFeed(); return false; };
{
  const _morning = morning;
  morning = async function () {
    if (S.flags.coachAnnoyed) {
      S.flags.coachAnnoyed = false; scene('home');
      fx({ chem: -2 });
      await say({ speaker: D.config.coachName || 'COACH', portrait: COACH(), text: SOC().coachMorning });
    }
    return _morning();
  };
  const _night = night;
  night = async function () {
    if (S.day < 6 && !S.wentOutToday && !S.phoneSilenced && rand() < SOC().midnight.chance) await midnightFeed();
    return _night();
  };
}
