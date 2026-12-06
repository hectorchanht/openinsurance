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

// --- page wiring + STATUS ------------------------------------------------------------
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
ok(/<script src="\/dissections\.js"><\/script>/.test(page), 'page loads dissections.js');
ok(/OpenInsuranceDissections\.renderHTML\(l/.test(page), 'page renders the pack on language switch');
ok(/id="dissections"/.test(page) && /id="dx"/.test(page), 'page has the dissections section');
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
ok(/k10/.test(page) && /continuity triad/.test(page), 'founding END GOAL kept');
ok(/property="og:image" content="https:\/\/openinsurance\.dawnstudio\.app\/og\.png"/.test(page) && fs.existsSync(path.join(__dirname, 'og.png')), 'media card (og.png) linked and present');
ok(/rel="canonical"/.test(page), 'canonical link present');

// --- live --------------------------------------------------------------------------------
async function live() {
  const md5 = b => crypto.createHash('md5').update(b).digest('hex');
  const base = 'https://openinsurance.dawnstudio.app/';
  for (const f of ['index.html', 'dissections.js']) {
    const r = await fetch(base + (f === 'index.html' ? '' : f) + '?v=' + Date.now(), { cache: 'no-store' });
    const body = Buffer.from(await r.arrayBuffer());
    ok(r.status === 200, 'live ' + f + ' 200: ' + r.status);
    const local = md5(fs.readFileSync(path.join(__dirname, f)));
    ok(md5(body) === local, 'live ' + f + ' md5 ' + md5(body) + ' == repo ' + local);
  }
}

(process.argv.includes('--live') ? live() : Promise.resolve()).catch(e => ok(false, 'live: ' + e.message)).then(() => {
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
});
