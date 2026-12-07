/* OpenInsurance Space — roadmap step 2: the family's own home for working through the pack.
 * The Space itself is the shared Dawn Space module (https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js,
 * repo dawn-studio, owned by its seam suite lib/dawn-space/v1/dawn-space.test.js): device-local storage,
 * export / import (malformed refused whole), forget, orphans kept and counted, unreadable or blocked storage
 * said out loud, no network, no analytics. This file is only OpenInsurance's config for it:
 *  - Storage key `openinsurance-space-v1` (unchanged since step 2, so no family loses a tick).
 *  - Rows: the page passes OpenInsuranceDissections.live() (id + title) — this file holds no dissection text.
 *  - The family's numbers: a private notebook. The teaching calculator (calc.js, roadmap step 4) reads them in this
 *    browser and shows the pack's method line by line — a teaching example, never a verdict. Not advice.
 *  - Bridges (the continuity triad): OpenLaw wills, OpenHealth 死 hall.
 * One Dawn account (@dawn-studio/auth) sync is named, not built: until it exists the Space is device-local.
 * test.js pins the shared module's MD5. Exposes window.OpenInsuranceSpace and module.exports for tests.
 */
(function (root) {
  'use strict';
  var DS = (root && root.DawnSpace) || (typeof globalThis !== 'undefined' && globalThis.DawnSpace);
  if (!DS) { // the shared module did not load: say so where the Space would be, never fail silently
    var el = root && root.document && root.document.getElementById('sp');
    if (el) el.innerHTML = '<p class="sp-warn" role="status">The Space could not load (dawnstudio.app unreachable). Nothing on this device was changed — reload to try again. ／ Space 載入唔到（連唔到 dawnstudio.app）。呢部機上面嘅資料冇改過——重新載入再試。</p>';
    return;
  }

  var api = DS.checklist({
    key: 'openinsurance-space-v1',
    file: 'openinsurance-space.json',
    href: function (id) { return '#d-' + id; },
    checkFirst: true,
    numbers: [
      { id: 'income',   en: 'Yearly income the family depends on', zh: '家庭依靠嘅每年收入' },
      { id: 'years',    en: 'Years until the youngest is independent', zh: '仲有幾多年最細嗰個先獨立' },
      { id: 'debts',    en: 'Debts (mortgage, loans)', zh: '債務（按揭、貸款）' },
      { id: 'education', en: 'Education and other large planned costs', zh: '教育同其他大額預算' },
      { id: 'savings',  en: 'Savings the family could draw on', zh: '屋企可以動用嘅積蓄' },
      { id: 'cover',    en: 'Cover you already hold', zh: '而家已經有嘅保額' },
      { id: 'premium',  en: 'Premiums you pay each month', zh: '每月供緊嘅保費' }
    ],
    currencies: ['HKD', 'CAD', 'USD'],
    bridges: [
      { id: 'openlaw-hk-will', url: 'https://openlaw.dawnstudio.app/?place=hk#hk-will', anchor: 'hk-will', product: 'OpenLaw',
        en: 'Make a will (Hong Kong) — who receives what your policy pays.', zh: '立遺囑（香港）——保單賠出嚟嘅錢最後去邊個。' },
      { id: 'openlaw-ab-will', url: 'https://openlaw.dawnstudio.app/?place=ab#ab-will', anchor: 'ab-will', product: 'OpenLaw',
        en: 'Make a will (Alberta) — pairs with naming a beneficiary.', zh: '立遺囑（Alberta）——同指定受益人一齊諗。' },
      { id: 'openhealth-si', url: 'https://openhealth.dawnstudio.app/#hall-si', anchor: 'hall-si', product: 'OpenHealth',
        en: 'The 死 hall — the end of life, planned with the family.', zh: '死 廳——人生最後一段，同家人一齊計劃。' }
    ],
    strings: {
      en: {
        privacy: 'Your Space lives only in this browser. Nothing you tick, write or enter here is sent to Dawn or anyone else — not even to our anonymous page analytics. No account needed.',
        progress: 'worked through', of: 'of', notePh: 'What this means for our family…', noteLabel: 'Family note',
        done: 'We have worked through this',
        numbers: 'Our numbers (private)', numbersLead: 'A private notebook for the figures the dissections ask about. The teaching calculator below works the pack’s method through them, here in this browser — a teaching example, never a verdict. This is not advice.',
        currency: 'Currency',
        tools: 'Keep or move your Space', exp: 'Download a copy', imp: 'Load a copy', forget: 'Forget everything on this device',
        forgetConfirm: 'Erase your Space from this browser? Download a copy first if you want to keep it.',
        saved: 'Saved in this browser.', forgotten: 'Erased from this browser.', loaded: 'Copy loaded.',
        noStorage: 'This browser is not keeping data (private mode or blocked storage). Your entries last until you close the tab — download a copy to keep them.',
        badStore: 'The Space saved in this browser could not be read, so it was left untouched and nothing new is saved over it. Load a copy, or forget it to start fresh.',
        badFile: 'That file is not an OpenInsurance Space copy: ', orphans: 'entries kept for dissections no longer published',
        bridges: 'Next, in the continuity triad', account: 'One Dawn account to carry your Space across devices is planned, not built. Until then, move it with a downloaded copy.'
      },
      zh: {
        privacy: '你嘅 Space 只存喺呢個瀏覽器。你喺度剔嘅、寫嘅、填嘅，一樣都唔會傳去 Dawn 或者任何人——連我哋匿名嘅網頁分析都唔會收到。唔使開帳戶。',
        progress: '已經睇通', of: '／', notePh: '對我哋屋企嚟講代表乜……', noteLabel: '家庭筆記',
        done: '我哋已經睇通呢篇',
        numbers: '我哋嘅數字（私人）', numbersLead: '拆解會問到嘅數字，喺呢度私人記低。下面嘅教學計算機會喺呢個瀏覽器入面，用內容包嘅計法逐行計——係教學例子，唔係結論。呢個唔係建議。',
        currency: '貨幣',
        tools: '保存或者搬走你嘅 Space', exp: '下載一份副本', imp: '載入副本', forget: '喺呢部機忘記晒',
        forgetConfirm: '喺呢個瀏覽器刪走你嘅 Space？想保留嘅話，先下載一份副本。',
        saved: '已存喺呢個瀏覽器。', forgotten: '已喺呢個瀏覽器刪走。', loaded: '副本已載入。',
        noStorage: '呢個瀏覽器唔保存資料（私密模式或者儲存被封鎖）。你填嘅嘢只保留到閂分頁為止——想保留就下載副本。',
        badStore: '呢個瀏覽器入面存咗嘅 Space 讀唔到，所以冇郁佢，亦唔會將新嘢蓋落去。載入副本，或者忘記佢重新開始。',
        badFile: '呢個檔案唔係 OpenInsurance Space 副本：', orphans: '條記錄屬於已下架嘅拆解，照樣保留',
        bridges: '延續三合一嘅下一步', account: '用一個 Dawn 帳戶喺唔同裝置帶住你嘅 Space——已計劃，未起好。未有之前，用下載副本搬。'
      }
    }
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenInsuranceSpace = api;
})(typeof window !== 'undefined' ? window : null);
