/* OpenInsurance Space — roadmap step 2 prototype: the family's own home for working through the pack.
 * Rules (test.js fails if any breaks):
 *  - One source for the pack: the Space reads dissection ids and titles from OpenInsuranceDissections.live().
 *    It stores only ids plus the family's own entries — never a copy of dissection text.
 *  - The family's numbers stay private: everything lives in this browser (localStorage). This file makes no
 *    network call and never touches analytics. Export / import is a local JSON file; Forget wipes it.
 *  - Nothing the family wrote is lost silently: entries for a dissection that is no longer published are kept
 *    and counted; a malformed import is refused with a reason, never half-applied.
 *  - No calculator yet (roadmap step 3). The numbers are a private notebook, not advice.
 * Bridges (the continuity triad): OpenLaw wills, OpenHealth 死 hall. One Dawn account (@dawn-studio/auth)
 * sync is named, not built: until it exists the Space is device-local by design.
 * Plain script, no build, no deps. Exposes window.OpenInsuranceSpace and module.exports for tests.
 */
(function (root) {
  'use strict';

  var KEY = 'openinsurance-space-v1';
  var VERSION = 1;
  var NOTE_MAX = 2000;

  // The family's numbers: a private notebook. Kept as entered (non-negative numbers), never sent anywhere.
  var NUMBERS = [
    { id: 'income',   en: 'Yearly income the family depends on', zh: '家庭依靠嘅每年收入' },
    { id: 'years',    en: 'Years until the youngest is independent', zh: '仲有幾多年最細嗰個先獨立' },
    { id: 'debts',    en: 'Debts (mortgage, loans)', zh: '債務（按揭、貸款）' },
    { id: 'cover',    en: 'Cover you already hold', zh: '而家已經有嘅保額' },
    { id: 'premium',  en: 'Premiums you pay each month', zh: '每月供緊嘅保費' }
  ];
  var CURRENCIES = ['HKD', 'CAD', 'USD'];

  var BRIDGES = [
    { id: 'openlaw-hk-will', url: 'https://openlaw.dawnstudio.app/?place=hk#hk-will', anchor: 'hk-will', product: 'OpenLaw',
      en: 'Make a will (Hong Kong) — who receives what your policy pays.', zh: '立遺囑（香港）——保單賠出嚟嘅錢最後去邊個。' },
    { id: 'openlaw-ab-will', url: 'https://openlaw.dawnstudio.app/?place=ab#ab-will', anchor: 'ab-will', product: 'OpenLaw',
      en: 'Make a will (Alberta) — pairs with naming a beneficiary.', zh: '立遺囑（Alberta）——同指定受益人一齊諗。' },
    { id: 'openhealth-si', url: 'https://openhealth.dawnstudio.app/#hall-si', anchor: 'hall-si', product: 'OpenHealth',
      en: 'The 死 hall — the end of life, planned with the family.', zh: '死 廳——人生最後一段，同家人一齊計劃。' }
  ];

  var UI = {
    en: {
      privacy: 'Your Space lives only in this browser. Nothing you tick, write or enter here is sent to Dawn or anyone else — not even to our anonymous page analytics. No account needed.',
      progress: 'worked through', of: 'of', notePh: 'What this means for our family…', noteLabel: 'Family note',
      done: 'We have worked through this', read: 'Read it',
      numbers: 'Our numbers (private)', numbersLead: 'A private notebook for the figures the dissections ask about. No sum, no verdict yet: the teaching calculator is roadmap step 3. This is not advice.',
      currency: 'Currency',
      tools: 'Keep or move your Space', exp: 'Download a copy', imp: 'Load a copy', forget: 'Forget everything on this device',
      forgetConfirm: 'Erase your Space from this browser? Download a copy first if you want to keep it.',
      saved: 'Saved in this browser.', forgotten: 'Erased from this browser.', loaded: 'Copy loaded.',
      noStorage: 'This browser is not keeping data (private mode or blocked storage). Your entries last until you close the tab — download a copy to keep them.',
      badFile: 'That file is not an OpenInsurance Space copy: ', orphans: 'entries kept for dissections no longer published',
      bridges: 'Next, in the continuity triad', account: 'One Dawn account to carry your Space across devices is planned, not built. Until then, move it with a downloaded copy.'
    },
    zh: {
      privacy: '你嘅 Space 只存喺呢個瀏覽器。你喺度剔嘅、寫嘅、填嘅，一樣都唔會傳去 Dawn 或者任何人——連我哋匿名嘅網頁分析都唔會收到。唔使開帳戶。',
      progress: '已經睇通', of: '／', notePh: '對我哋屋企嚟講代表乜……', noteLabel: '家庭筆記',
      done: '我哋已經睇通呢篇', read: '去睇',
      numbers: '我哋嘅數字（私人）', numbersLead: '拆解會問到嘅數字，喺呢度私人記低。暫時唔計總數、唔落結論：教學計算機係路線圖第三步。呢個唔係建議。',
      currency: '貨幣',
      tools: '保存或者搬走你嘅 Space', exp: '下載一份副本', imp: '載入副本', forget: '喺呢部機忘記晒',
      forgetConfirm: '喺呢個瀏覽器刪走你嘅 Space？想保留嘅話，先下載一份副本。',
      saved: '已存喺呢個瀏覽器。', forgotten: '已喺呢個瀏覽器刪走。', loaded: '副本已載入。',
      noStorage: '呢個瀏覽器唔保存資料（私密模式或者儲存被封鎖）。你填嘅嘢只保留到閂分頁為止——想保留就下載副本。',
      badFile: '呢個檔案唔係 OpenInsurance Space 副本：', orphans: '條記錄屬於已下架嘅拆解，照樣保留',
      bridges: '延續三合一嘅下一步', account: '用一個 Dawn 帳戶喺唔同裝置帶住你嘅 Space——已計劃，未起好。未有之前，用下載副本搬。'
    }
  };

  // ---------------------------------------------------------------- model (pure)
  function empty() { return { v: VERSION, progress: {}, numbers: {}, currency: 'HKD' }; }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  var ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

  // Returns { state } or { error }. Never partially applies: either the whole input is valid or nothing is.
  function parse(input) {
    var o;
    try { o = typeof input === 'string' ? JSON.parse(input) : input; } catch (e) { return { error: 'not JSON' }; }
    if (!isObj(o)) return { error: 'not an object' };
    if (o.v !== VERSION) return { error: 'unknown version ' + o.v };
    if (!isObj(o.progress) || !isObj(o.numbers)) return { error: 'missing progress or numbers' };
    var s = empty(), k;
    for (k in o.progress) {
      if (!Object.prototype.hasOwnProperty.call(o.progress, k)) continue;
      var p = o.progress[k];
      if (!ID.test(k) || !isObj(p)) return { error: 'bad entry ' + k };
      if (p.done !== undefined && typeof p.done !== 'boolean') return { error: 'bad done flag on ' + k };
      if (p.note !== undefined && (typeof p.note !== 'string' || p.note.length > NOTE_MAX)) return { error: 'bad note on ' + k };
      s.progress[k] = { done: !!p.done, note: p.note || '' };
    }
    for (k in o.numbers) {
      if (!Object.prototype.hasOwnProperty.call(o.numbers, k)) continue;
      if (!NUMBERS.some(function (n) { return n.id === k; })) return { error: 'unknown number ' + k };
      var v = o.numbers[k];
      if (typeof v !== 'number' || !isFinite(v) || v < 0) return { error: 'bad number ' + k };
      s.numbers[k] = v;
    }
    if (o.currency !== undefined) {
      if (CURRENCIES.indexOf(o.currency) < 0) return { error: 'unknown currency' };
      s.currency = o.currency;
    }
    return { state: s };
  }
  function serialize(s) { return JSON.stringify(s); }

  function entry(s, id) { return s.progress[id] || (s.progress[id] = { done: false, note: '' }); }
  function tidy(s, id) { var p = s.progress[id]; if (p && !p.done && !p.note) delete s.progress[id]; }
  function setDone(s, id, done) { if (!ID.test(id)) return s; entry(s, id).done = !!done; tidy(s, id); return s; }
  function setNote(s, id, note) { if (!ID.test(id)) return s; entry(s, id).note = String(note || '').slice(0, NOTE_MAX); tidy(s, id); return s; }
  function setNumber(s, id, raw) {
    if (!NUMBERS.some(function (n) { return n.id === id; })) return s;
    var str = String(raw == null ? '' : raw).replace(/[,\s]/g, '');
    if (str === '') { delete s.numbers[id]; return s; }
    var v = Number(str);
    if (isFinite(v) && v >= 0) s.numbers[id] = v;
    return s;
  }
  function setCurrency(s, c) { if (CURRENCIES.indexOf(c) >= 0) s.currency = c; return s; }

  // ids: the currently published dissection ids (from the pack). Orphans are kept, only counted.
  function progress(s, ids) {
    var done = ids.filter(function (id) { return s.progress[id] && s.progress[id].done; }).length;
    var orphans = Object.keys(s.progress).filter(function (id) { return ids.indexOf(id) < 0; }).length;
    return { done: done, total: ids.length, orphans: orphans };
  }

  // ---------------------------------------------------------------- storage (fails soft, says so)
  function store(ls) {
    var ok = true;
    try { var t = '__oi_probe'; ls.setItem(t, '1'); ls.removeItem(t); } catch (e) { ok = false; }
    return {
      persistent: ok,
      load: function () {
        if (!ok) return empty();
        var raw; try { raw = ls.getItem(KEY); } catch (e) { return empty(); }
        if (!raw) return empty();
        var r = parse(raw);
        return r.state || empty();
      },
      save: function (s) { if (!ok) return false; try { ls.setItem(KEY, serialize(s)); return true; } catch (e) { return false; } },
      clear: function () { try { ls.removeItem(KEY); } catch (e) {} }
    };
  }

  // ---------------------------------------------------------------- render
  function esc(x) { return String(x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // pack: { id, title } list from the pack in the current language.
  function renderHTML(lang, s, pack, persistent) {
    var l = lang === 'zh' ? 'zh' : 'en', u = UI[l], h = [];
    var pr = progress(s, pack.map(function (d) { return d.id; }));
    h.push('<p class="sp-private">' + esc(u.privacy) + '</p>');
    if (!persistent) h.push('<p class="sp-warn" role="status">' + esc(u.noStorage) + '</p>');
    h.push('<p class="sp-count"><strong id="sp-done">' + pr.done + '</strong> ' + esc(u.of) + ' ' + pr.total + ' ' + esc(u.progress) +
      (pr.orphans ? ' · ' + pr.orphans + ' ' + esc(u.orphans) : '') + '</p>');
    h.push('<ol class="sp-list">');
    pack.forEach(function (d) {
      var p = s.progress[d.id] || { done: false, note: '' };
      h.push('<li class="sp-row" data-id="' + esc(d.id) + '">' +
        '<div class="sp-head"><label class="sp-check"><input type="checkbox" data-sp="done"' + (p.done ? ' checked' : '') + '> <span>' + esc(u.done) + '</span></label>' +
        '<a class="sp-title" href="#d-' + esc(d.id) + '">' + esc(d.title) + '</a></div>' +
        '<label class="sp-note"><span class="sr">' + esc(u.noteLabel) + ' — ' + esc(d.title) + '</span>' +
        '<textarea data-sp="note" rows="2" maxlength="' + NOTE_MAX + '" placeholder="' + esc(u.notePh) + '">' + esc(p.note) + '</textarea></label></li>');
    });
    h.push('</ol>');
    h.push('<h3>' + esc(u.numbers) + '</h3><p class="sp-lead">' + esc(u.numbersLead) + '</p><div class="sp-nums">');
    h.push('<label><span>' + esc(u.currency) + '</span><select data-sp="currency">' + CURRENCIES.map(function (c) {
      return '<option' + (s.currency === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>');
    NUMBERS.forEach(function (n) {
      var v = s.numbers[n.id];
      h.push('<label><span>' + esc(n[l]) + '</span><input type="text" inputmode="decimal" autocomplete="off" data-sp="num" data-num="' + n.id + '" value="' +
        (v === undefined ? '' : esc(v)) + '"></label>');
    });
    h.push('</div>');
    h.push('<h3>' + esc(u.tools) + '</h3><div class="sp-tools">' +
      '<button type="button" data-sp="export">' + esc(u.exp) + '</button>' +
      '<label class="sp-file"><input type="file" accept="application/json,.json" data-sp="import"><span>' + esc(u.imp) + '</span></label>' +
      '<button type="button" class="sp-danger" data-sp="forget">' + esc(u.forget) + '</button></div>');
    h.push('<p class="sp-status" role="status" aria-live="polite" id="sp-status"></p>');
    h.push('<h3>' + esc(u.bridges) + '</h3><ul class="sp-bridges">' + BRIDGES.map(function (b) {
      return '<li><a href="' + esc(b.url) + '" rel="noopener">' + esc(b.product) + '</a> — ' + esc(b[l]) + '</li>'; }).join('') + '</ul>');
    h.push('<p class="sp-lead">' + esc(u.account) + '</p>');
    return h.join('');
  }

  // ---------------------------------------------------------------- browser wiring (thin: every change goes through the pure model)
  var mounted = null;
  function mount(el, lang, pack, ls, doc) {
    var st = mounted ? mounted.st : store(ls);
    var s = mounted ? mounted.s : st.load();
    mounted = { st: st, s: s };
    var u = UI[lang === 'zh' ? 'zh' : 'en'];
    function draw() { el.innerHTML = renderHTML(lang, mounted.s, pack, st.persistent); }
    function say(msg) { var x = el.querySelector('#sp-status'); if (x) x.textContent = msg; }
    function commit(msg) {
      st.save(mounted.s);
      var c = el.querySelector('#sp-done');
      if (c) c.textContent = progress(mounted.s, pack.map(function (d) { return d.id; })).done;
      say(msg || (st.persistent ? u.saved : ''));
    }
    draw();
    el.oninput = el.onchange = function (ev) {
      var t = ev.target, kind = t.getAttribute('data-sp'), row = t.closest('[data-id]');
      if (kind === 'done' && ev.type === 'change') { setDone(mounted.s, row.getAttribute('data-id'), t.checked); commit(); }
      else if (kind === 'note' && ev.type === 'input') { setNote(mounted.s, row.getAttribute('data-id'), t.value); commit(); }
      else if (kind === 'num' && ev.type === 'change') { setNumber(mounted.s, t.getAttribute('data-num'), t.value); var v = mounted.s.numbers[t.getAttribute('data-num')]; t.value = v === undefined ? '' : v; commit(); }
      else if (kind === 'currency' && ev.type === 'change') { setCurrency(mounted.s, t.value); commit(); }
      else if (kind === 'import' && ev.type === 'change' && t.files && t.files[0]) {
        t.files[0].text().then(function (txt) {
          var r = parse(txt);
          if (r.error) { say(u.badFile + r.error); return; }
          mounted.s = r.state; st.save(mounted.s); draw(); say(u.loaded);
        });
      }
    };
    el.onclick = function (ev) {
      var kind = ev.target.getAttribute && ev.target.getAttribute('data-sp');
      if (kind === 'export') {
        var a = doc.createElement('a');
        a.href = URL.createObjectURL(new Blob([serialize(mounted.s)], { type: 'application/json' }));
        a.download = 'openinsurance-space.json';
        doc.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      } else if (kind === 'forget') {
        if (!root.confirm || root.confirm(u.forgetConfirm)) { st.clear(); mounted.s = empty(); draw(); say(u.forgotten); }
      }
    };
  }

  var api = {
    KEY: KEY, VERSION: VERSION, NUMBERS: NUMBERS, CURRENCIES: CURRENCIES, BRIDGES: BRIDGES, UI: UI,
    empty: empty, parse: parse, serialize: serialize, setDone: setDone, setNote: setNote, setNumber: setNumber,
    setCurrency: setCurrency, progress: progress, store: store, renderHTML: renderHTML, mount: mount
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenInsuranceSpace = api;
})(typeof window !== 'undefined' ? window : null);
