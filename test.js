// OpenInsurance seam tests. `node test.js` (offline) or `node test.js --live` (also checks the deployed site).
// Fails if a dissection loses a source or truth label, cites a non-official source as official, puts an
// unlabelled number in prose, goes stale, drifts between EN and 繁中; if the page stops loading or
// rendering the pack; or if STATUS drifts from what shipped.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const D = require('./dissections.js');

let failed = 0, passed = 0;
function ok(cond, name) { if (cond) passed++; else { failed++; console.error('FAIL ' + name); } }
const NOW = new Date();

// --- rules on fixtures (prove the guards bite) ---------------------------------
const good = JSON.parse(JSON.stringify(D.DISSECTIONS.find(d => d.id === 'why-claims-are-refused')));
ok(D.dissectionProblems(good, NOW).length === 0, 'fixture: a good dissection passes');
const mut = f => { const d = JSON.parse(JSON.stringify(good)); f(d); return D.dissectionProblems(d, NOW); };
ok(mut(d => { d.sources = []; }).length > 0, 'unsourced dissection is rejected');
ok(mut(d => { d.sources[0].url = 'https://insurance-blog.example/x'; }).length > 0, 'source on a non-allowed host is rejected');
ok(mut(d => { d.sources[0].url = 'http://www.icb.org.hk/en/faq.html'; }).length > 0, 'non-https source is rejected');
ok(mut(d => { d.sources[0].url = 'https://icb.org.hk.evil.example/x'; }).length > 0, 'look-alike host is rejected');
ok(mut(d => { d.sources[0].url += '?utm_source=agent'; }).length > 0, 'tracking/affiliate params are rejected');
ok(mut(d => { d.sources[0].kind = 'market'; }).length > 0, 'official host passed off as market / official figure on non-official source is rejected');
ok(mut(d => { d.figures[0].src = 'nope'; }).length > 0, 'figure citing a missing source is rejected');
ok(mut(d => { delete d.figures[0].src; }).length > 0, 'official figure without a source is rejected');
ok(mut(d => { d.figures[2].src = 'icb'; }).length > 0, 'unverified figure claiming a source is rejected');
ok(mut(d => { d.figures[0].label = 'trust-me'; }).length > 0, 'unknown truth label is rejected');
ok(mut(d => { d.figures = []; }).length > 0, 'dissection with no labelled figure is rejected');
ok(mut(d => { d.en.body.push('Claims are refused 30% of the time.'); d.zh.body.push('x'); }).some(p => /prose carries a number/.test(p)), 'unlabelled % in prose is rejected');
ok(mut(d => { d.zh.gist += ' HK$1,000'; }).some(p => /prose carries a number/.test(p)), 'unlabelled HK$ in 繁中 prose is rejected');
ok(mut(d => { d.en.gist += ' Buy now!'; }).some(p => /sales/.test(p)), 'sales language is rejected');
ok(mut(d => { d.zh.deeper.pop(); }).some(p => /same number/.test(p)), 'EN / 繁中 drift is rejected');
ok(mut(d => { delete d.zh; }).length > 0, 'dissection missing 繁中 is rejected');
ok(mut(d => { d.jur = ['mars']; }).length > 0, 'unknown jurisdiction is rejected');
ok(mut(d => { d.checked = '2020-01-01'; }).some(p => /stale/.test(p)), 'stale dissection is rejected');
ok(mut(d => { d.figures.push({ label: 'market', src: 'icb', en: 'a', zh: 'b' }); }).length > 0, 'market figure citing an official source is rejected');
ok(D.hostAllowed('https://www.vhis.gov.hk/x', 'official') && !D.hostAllowed('https://vhis.gov.hk.example/x', 'official') && !D.hostAllowed('https://www.bowtie.com.hk/x', 'official'), 'host allow-list match');

// --- the shipped pack ------------------------------------------------------------
ok(D.DISSECTIONS.length === 8, 'seed pack has the eight dissections (STATUS says eight): ' + D.DISSECTIONS.length);
D.DISSECTIONS.forEach(d => ok(D.dissectionProblems(d, NOW).length === 0, 'dissection ' + d.id + ' valid: ' + D.dissectionProblems(d, NOW).join('; ')));
const ids = D.DISSECTIONS.map(d => d.id);
ok(new Set(ids).size === ids.length, 'dissection ids unique');
['hk', 'ab'].forEach(j => ok(D.DISSECTIONS.some(d => d.jur.includes(j)), 'jurisdiction ' + j + ' is covered'));
const txt = id => { const d = D.DISSECTIONS.find(x => x.id === id); return d.figures.map(f => f.en).join(' '); };
// verified facts, pinned (checked 2026-12-06 against the cited pages)
ok(/HK\$1,500,000/.test(txt('why-claims-are-refused')) && !/1,200,000|1\.2 million/.test(txt('why-claims-are-refused')), 'ICB limit is HK$1.5M (corrected from 1.2M)');
ok(/2 years/.test(txt('why-claims-are-refused')) && /652/.test(txt('why-claims-are-refused')), 'Alberta 2-year incontestability cites ss. 652–653');
ok(/11 February 2006/.test(txt('legacy-beneficiaries')), 'HK estate duty abolition date');
ok(/s\. 666/.test(txt('legacy-beneficiaries')), 'Alberta s. 666 (not part of estate / exempt from seizure)');
ok(/up to age 100/.test(txt('medical-fine-print')) && /25%.*50%/.test(txt('medical-fine-print')), 'VHIS renewal to 100 and the 0/25/50/100 phase-in');
ok(/8 to 22 times/.test(txt('term-vs-whole')) && !/6 to 18/.test(txt('term-vs-whole')), 'term vs whole ratio is the verified 8–22× (draft 6–18× dropped)');
ok(/10\.3%/.test(txt('medical-fine-print')) && D.DISSECTIONS.find(d => d.id === 'medical-fine-print').figures.find(f => /10\.3%/.test(f.en)).label === 'reported', 'medical inflation is labelled reported (second-hand), not official');
ok(/HK\$8,300,000/.test(txt('how-much-cover')) && 420000 * 15 + 2400000 + 500000 - 300000 - 600000 === 8300000, 'worked-family arithmetic adds up');
const uv = D.unverifiedList(NOW);
ok(uv.length === D.DISSECTIONS.reduce((n, d) => n + d.figures.filter(f => f.label === 'unverified').length, 0) && uv.length >= 5, 'every unverified figure is listed in Not verified: ' + uv.length);

// --- rendering ---------------------------------------------------------------------
['en', 'zh'].forEach(l => {
  const html = D.renderHTML(l, NOW);
  ok((html.match(/<article class="card dx" id="d-/g) || []).length === 9, l + ': 8 dissections + Not verified render');
  ids.forEach(id => ok(html.includes('id="d-' + id + '"') && html.includes('href="#d-' + id + '"'), l + ': anchor + index link d-' + id));
  ok((html.match(/<details>/g) || []).length === 8, l + ': every dissection has Go deeper');
  ok((html.match(/class="dx-src"/g) || []).length === 8, l + ': every dissection lists sources');
  Object.keys(D.LABELS).forEach(k => ok(html.includes('class="tl ' + D.LABELS[k].cls + '"'), l + ': label ' + k + ' renders'));
  ok(!/<script/i.test(html), l + ': rendered pack contains no script');
});
ok(/保險究竟係咩/.test(D.renderHTML('zh', NOW)) && /What is insurance, really/.test(D.renderHTML('en', NOW)), 'language switch changes the pack text');
const stale = JSON.parse(JSON.stringify(D.DISSECTIONS[0])); stale.id = 'stale-fixture'; stale.checked = '2019-01-01';
D.DISSECTIONS.push(stale);
ok(!D.renderHTML('en', NOW).includes('d-stale-fixture'), 'a stale dissection is never rendered');
D.DISSECTIONS.pop();
const future = new Date(Date.parse('2026-12-06') + 400 * 864e5);
ok(D.live(future).length === 0, 'the whole pack goes dark (and CI red) if not re-checked within a year');

// --- the shared Dawn Space module: load the exact pinned bytes, or fail loudly ---------------
// The Space is https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js (repo dawn-studio). This pin turns red
// the moment the shared copy changes, so every change there is re-read here before it is called fine.
// DAWN_SPACE_FILE=<path> tests against a local checkout; DAWN_SPACE_URL=<url> against a preview.
const SHARED_URL = 'https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js';
const SHARED_MD5 = '49692b9e6639cc562293aa41bde9fea5';
function loadShared() {
  let src;
  if (process.env.DAWN_SPACE_FILE) src = fs.readFileSync(process.env.DAWN_SPACE_FILE);
  else src = require('child_process').execFileSync(process.execPath, ['-e',
    'fetch(process.argv[1],{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.arrayBuffer()}).then(b=>process.stdout.write(Buffer.from(b))).catch(e=>{console.error(e.message);process.exit(1)})',
    (process.env.DAWN_SPACE_URL || SHARED_URL) + '?v=' + Date.now()]);
  const md5 = crypto.createHash('md5').update(src).digest('hex');
  ok(md5 === SHARED_MD5, 'shared Dawn Space md5 ' + md5 + ' == pinned ' + SHARED_MD5);
  const m = { exports: {} };
  new Function('module', 'window', src.toString('utf8'))(m, undefined);
  return m.exports;
}
global.DawnSpace = loadShared();

// --- the Space (roadmap step 2) ---------------------------------------------------------
const SP = require('./space.js');
const spSrc = fs.readFileSync(path.join(__dirname, 'space.js'), 'utf8');
ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bDA\.|posthog|navigator\.|document\.cookie|import\s*\(/i.test(spSrc.replace(/\/\*[\s\S]*?\*\//, '')), 'privacy: space.js makes no network call and never touches analytics or cookies');
const packIds = D.live(NOW).map(d => d.id);
const pack = l => D.live(NOW).map(d => ({ id: d.id, title: d[l].title }));
// one source: the Space carries no dissection text of its own
D.DISSECTIONS.forEach(d => ok(!spSrc.includes(d.en.title) && !spSrc.includes(d.zh.title) && !spSrc.includes("'" + d.id + "'"), 'one source: space.js holds no copy of ' + d.id));
// model
let st = SP.empty();
SP.setDone(st, packIds[0], true); SP.setNote(st, packIds[1], 'talk to mum'); SP.setNumber(st, 'income', '420,000'); SP.setNumber(st, 'years', '15');
ok(SP.progress(st, packIds).done === 1 && SP.progress(st, packIds).total === 8, 'progress counts done dissections');
ok(st.numbers.income === 420000 && st.numbers.years === 15, 'numbers parse with thousands separators');
SP.setNumber(st, 'income', '-5'); ok(st.numbers.income === 420000, 'negative number refused, old value kept');
SP.setNumber(st, 'income', 'abc'); ok(st.numbers.income === 420000, 'garbage number refused, old value kept');
SP.setNumber(st, 'bogus', '1'); ok(!('bogus' in st.numbers), 'unknown number field refused');
SP.setNumber(st, 'years', ''); ok(!('years' in st.numbers), 'clearing a number removes it');
SP.setNote(st, packIds[1], ''); ok(!(packIds[1] in st.progress), 'empty entry is tidied away');
ok(SP.setNote(SP.empty(), 'x', 'y'.repeat(5000)).progress.x.note.length === 2000, 'notes are capped');
// round trip + import guard
const rt = SP.parse(SP.serialize(st)); ok(!rt.error && JSON.stringify(rt.state) === JSON.stringify(st), 'export -> import round-trips exactly');
['nope', '[]', '{"v":2,"progress":{},"numbers":{}}', '{"v":1}', '{"v":1,"progress":{"Bad Id":{}},"numbers":{}}',
 '{"v":1,"progress":{},"numbers":{"income":-1}}', '{"v":1,"progress":{},"numbers":{"income":"1"}}', '{"v":1,"progress":{},"numbers":{"salary":1}}',
 '{"v":1,"progress":{"a":{"done":"yes"}},"numbers":{}}', '{"v":1,"progress":{},"numbers":{},"currency":"BTC"}'
].forEach(bad => ok(!!SP.parse(bad).error && !SP.parse(bad).state, 'malformed import refused whole: ' + bad));
// orphans kept, counted
const orph = SP.parse('{"v":1,"progress":{"retired-dissection":{"done":true,"note":"kept"}},"numbers":{}}').state;
ok(orph && SP.progress(orph, packIds).orphans === 1 && orph.progress['retired-dissection'].note === 'kept', 'entries for unpublished dissections are kept and counted, not dropped');
// storage: fails soft and says so
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const ls = mem(); const store = SP.store(ls);
ok(store.persistent && store.save(st) && JSON.stringify(SP.store(ls).load()) === JSON.stringify(st), 'store saves and reloads');
ls.m[SP.KEY] = '{corrupt'; const cs = SP.store(ls); ok(JSON.stringify(cs.load()) === JSON.stringify(SP.empty()) && cs.bad, 'corrupt storage loads an empty Space, flagged, never throws');
ok(cs.save(SP.setDone(SP.empty(), packIds[0], true)) === false && ls.m[SP.KEY] === '{corrupt', 'no silent loss: a tick never overwrites unreadable stored data');
ok(SP.renderHTML('en', SP.empty(), pack('en'), { persistent: true, bad: true }).includes('sp-bad'), 'the page says when the stored Space could not be read');
store.clear(); ok(!(SP.KEY in ls.m), 'forget erases the stored Space');
const dead = SP.store({ getItem() { throw new Error('x'); }, setItem() { throw new Error('blocked'); }, removeItem() {} });
ok(!dead.persistent && dead.save(st) === false && JSON.stringify(dead.load()) === JSON.stringify(SP.empty()), 'blocked storage is detected, not silently assumed');
ok(SP.renderHTML('en', st, pack('en'), false).includes('class="sp-warn"') && !SP.renderHTML('en', st, pack('en'), true).includes('class="sp-warn"'), 'the page warns when the browser keeps nothing');
// render
['en', 'zh'].forEach(l => {
  const html = SP.renderHTML(l, st, pack(l), true);
  ok((html.match(/class="sp-row"/g) || []).length === 8, l + ': one Space row per published dissection');
  packIds.forEach(id => ok(html.includes('href="#d-' + id + '"'), l + ': Space row links to #d-' + id));
  ok(SP.NUMBERS.every(n => html.includes('data-num="' + n.id + '"')), l + ': every private number field renders');
  ok(SP.BRIDGES.every(b => html.includes('href="' + b.url + '"')), l + ': bridges to OpenLaw and OpenHealth render');
  ok(!/<script|data-cta/i.test(html), l + ': Space has no script and no analytics hooks');
  ok(/ checked>/.test(html) && html.includes('420000'), l + ': saved state is shown back');
});
ok(SP.renderHTML('en', SP.empty(), pack('en'), true).includes('<strong id="sp-done">0</strong>'), 'empty Space renders 0 done');
const xss = SP.setNote(SP.empty(), packIds[0], '</textarea><img src=x onerror=alert(1)>');
ok(!SP.renderHTML('en', xss, pack('en'), true).includes('<img'), 'family notes are escaped');
ok(Object.keys(SP.UI.en).every(k => SP.UI.zh[k]), 'every Space string has 繁中');
ok(SP.BRIDGES.some(b => /openlaw\.dawnstudio\.app/.test(b.url) && /will/.test(b.anchor)) && SP.BRIDGES.some(b => /openhealth\.dawnstudio\.app/.test(b.url) && b.anchor === 'hall-si'), 'triad bridges named: OpenLaw wills, OpenHealth 死 hall');

// --- page wiring + STATUS ------------------------------------------------------------
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
ok(/<script src="\/dissections\.js"><\/script>/.test(page), 'page loads dissections.js');
ok(/OpenInsuranceDissections\.renderHTML\(l/.test(page), 'page renders the pack on language switch');
ok(/id="dissections"/.test(page) && /id="dx"/.test(page), 'page has the dissections section');
ok(/<script src="\/space\.js"><\/script>/.test(page) && page.indexOf('/dissections.js') < page.indexOf('/space.js'), 'page loads space.js after the pack');
ok(page.includes('<script src="' + SHARED_URL + '"></script>') && page.indexOf(SHARED_URL) < page.indexOf('src="/space.js"'), 'page loads the one shared Dawn Space module (by URL, never a copy) before space.js');
ok(SP.KEY === 'openinsurance-space-v1', 'storage key unchanged since step 2: no family loses its Space');
ok(!/function parse|getItem|setItem|createObjectURL/.test(spSrc), 'space.js is config only: the storage / import / export rules live in the shared module');
ok(/getElementById\('sp'\)/.test(spSrc) && /could not load/.test(spSrc), 'if the shared module fails to load, the Space section says so');
ok(/OpenInsuranceSpace\.mount\(sp,l,OpenInsuranceDissections\.live\(/.test(page), 'page mounts the Space from the live pack on language switch');
ok(/id="space"/.test(page) && /id="sp"/.test(page), 'page has the Space section (#space deep link)');
ok(/URLSearchParams\(location\.search\)\.get\('lang'\)/.test(page), 'URL = state: ?lang= is read');
ok(/history\.replaceState/.test(page), 'URL = state: language is written to the URL');
ok(/scrollIntoView/.test(page), 'URL = state: #d-<id> deep link scrolls after render');
const lMatch = /const L=(\{.*?\});function setLang/s.exec(page);
ok(!!lMatch, 'i18n block found');
const L = lMatch ? JSON.parse(lMatch[1]) : {};
ok(Object.values(L).every(v => Array.isArray(v) && v.length === 2 && v[0] && v[1]), 'every i18n key has EN and 繁中');
ok(/eight dissections/.test(L.k7[0]) && /八篇拆解/.test(L.k7[1]), 'STATUS pill matches the shipped pack');
ok(/step 1 done \(2026-12-06\)/.test(L.k13[0]) && /第一步已完成/.test(L.k13[1]), 'STATUS body records step 1 done');
ok(!/first release in preparation/.test(page) && !/No features are live yet/.test(page), 'STATUS no longer claims nothing is live');
ok(/Done 2026-12-06/.test(page), 'ROADMAP marks step 1 done');
ok(/Prototype live 2026-12-06/.test(page), 'ROADMAP marks step 2 prototype live');
ok(/Space prototype live/.test(L.k7[0]) && /Space 原型已上線/.test(L.k7[1]), 'STATUS pill names the Space');
ok(/step 2 prototype live \(2026-12-06\)/.test(L.k13[0]) && /第二步原型已上線/.test(L.k13[1]) && /no account yet/.test(L.k13[0]), 'STATUS body records step 2 and says there is no account yet');
ok(!/not live yet: the Space/.test(L.k13[0]), 'STATUS no longer lists the Space as not live');
ok(/k10/.test(page) && /continuity triad/.test(page), 'founding END GOAL kept');
ok(/property="og:image" content="https:\/\/openinsurance\.dawnstudio\.app\/og\.png"/.test(page) && fs.existsSync(path.join(__dirname, 'og.png')), 'media card (og.png) linked and present');
ok(/rel="canonical"/.test(page), 'canonical link present');

// --- live --------------------------------------------------------------------------------
async function live() {
  const md5 = b => crypto.createHash('md5').update(b).digest('hex');
  const base = 'https://openinsurance.dawnstudio.app/';
  for (const f of ['index.html', 'dissections.js', 'space.js']) {
    const r = await fetch(base + (f === 'index.html' ? '' : f) + '?v=' + Date.now(), { cache: 'no-store' });
    const body = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200, 'live ' + f + ' 200: ' + r.status);
    const local = md5(fs.readFileSync(path.join(__dirname, f)));
    ok(md5(body) === local, 'live ' + f + ' md5 ' + md5(body) + ' == repo ' + local);
  }
  { const r = await fetch(SHARED_URL + '?v=' + Date.now(), { cache: 'no-store' }); const b = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200 && md5(b) === SHARED_MD5, 'live shared Dawn Space ' + r.status + ' md5 ' + md5(b) + ' == pinned ' + SHARED_MD5); }
  // bridges: the sibling anchors the Space links to must exist on the live sibling sites
  const get = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' }); if (r.ok) return await r.text(); } catch (e) {} } return ''; };
  for (const b of require('./space.js').BRIDGES) {
    const body = await get(b.url.split('#')[0]);
    let found = body.includes('id="' + b.anchor + '"');
    if (!found && b.anchor === 'hall-si') { // OpenHealth renders its halls from cards.js
      const cards = await get('https://openhealth.dawnstudio.app/cards.js');
      found = body.includes('href="#hall-si"') && /id: 'si'/.test(cards) && /id="hall-' \+ h\.id/.test(cards);
    }
    ok(found, 'live bridge ' + b.id + ': #' + b.anchor + ' exists at ' + b.url);
  }
}

(process.argv.includes('--live') ? live() : Promise.resolve()).catch(e => ok(false, 'live: ' + e.message)).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
});
