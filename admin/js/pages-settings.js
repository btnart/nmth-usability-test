/* 全站設定與 AI：介面語言與翻譯、離線預載、隱私權政策與個資聲明、外部介接與 API 金鑰、AI 知識庫設定、AI 與翻譯使用量。
   觀眾讀得到的文字（介面文字、隱私權政策）有草稿與版本，按「更新」才上線；開關類的設定存了就生效，都記異動紀錄。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea, select, toggle } = UI;
  const { Editor, ML, diffBy, mlRows, trRows, listHead } = KIT;
  const st = () => Store.state;
  const docPage = (id, E, body, o) => {
    o = o || {};
    App.page(id, Object.assign({
      route: new RegExp('^' + id + '$'), nav: id,
      enter() { E.init(); },
      dirty: E.dirty, leave: E.leave,
      render() { return E.page(body(), o.rail ? undefined : false); },
      onField(path, v) { PX.setPath(E.d, path, v); if (o.onField) o.onField(path, v); E.live(); },
    }, o.page, { acts: Object.assign({}, E.acts, (o.page || {}).acts) }));
  };
  /* 存了就生效的設定表單：F.d 是正在改的那份，按「儲存設定」才寫進 store */
  function Form(get) {
    const F = { d: null, base: '' };
    F.init = () => { F.d = Store.clone(get()); F.base = JSON.stringify(F.d); };
    F.dirty = () => !!F.d && JSON.stringify(F.d) !== F.base;
    F.actions = label => (F.dirty() ? '<span class="savestate savestate--dirty" role="status">' + icon('alert-circle', 'ic--sm') + '有未儲存的修改</span>' : '') + btn(label || '儲存設定', { variant: 'primary', act: 'f-save', disabled: !F.dirty() });
    F.refresh = () => { const h = document.querySelector('.pagehead__actions'); if (h) h.innerHTML = F.actions(); };
    F.leave = cb => UI.dialog({ title: '設定還沒儲存', lock: true, body: '<p>離開這一頁，剛才的修改就會不見。</p>',
      foot: btn('留在這一頁', { act: 'stay', attrs: { 'data-autofocus': true } }) + '<span class="grow"></span>' + btn('不儲存，直接離開', { variant: 'danger', act: 'drop' }),
      onAct(a, el, c) { c.close(); cb(a === 'drop'); } });
    return F;
  }
  const onOff = v => (v ? '開啟' : '關閉');
  const roNote = () => PX.readonlyNote();

  /* =====================================================================
     介面語言與翻譯
     ===================================================================== */
  const MORE_LANGS = [['zh-CN', '简体中文'], ['vi', 'Tiếng Việt'], ['th', 'ภาษาไทย'], ['id', 'Bahasa Indonesia'], ['fr', 'Français'], ['de', 'Deutsch'], ['es', 'Español']];
  const I18N_T = { langs: '介面語言', tracks: '音軌語言', strings: '介面文字' };
  const I18 = Editor({ kind: 'doc', key: 'i18n', noUnpublish: true, title: () => '介面語言與翻譯', crumbs: () => [{ label: '全站設定' }, { label: '介面語言與翻譯' }], what: '新的介面文字',
    diff: (a, b) => {
      const out = diffBy([['介面語言', s => s.ui.map(l => l.n + (l.on ? '' : '（下架）'))], ['音軌語言', s => s.tracks.map(t => t.n + ' ' + t.abbr + (t.ui ? '→' + t.ui : ''))]])(a, b);
      b.strings.forEach(s => { const o = a && a.strings.find(x => x.id === s.id); b.ui.forEach(l => { const x = o ? o.name[l.k] || '' : '', y = s.name[l.k] || ''; if (x !== y) out.push({ label: s.name.zh + '（' + l.n + '）', before: x, after: y }); }); });
      return out;
    },
    checks(d) {
      const must = d.ui.filter(l => l.on && l.k !== 'zh').map(l => { const miss = d.strings.filter(s => !(s.name[l.k] || '').trim()).length;
        return { key: 'ui-' + l.k, field: 'i18-str', lang: l.k, label: l.n + ' 的介面文字', ok: !miss, todo: miss ? '還有 ' + miss + ' 句沒有翻譯，補齊或先把這個語言下架' : '' }; });
      return { must, advice: [], ready: must.every(m => m.ok), done: must.filter(m => m.ok).length };
    },
  });
  const trTag = (s, l) => { const k = Store.trState(s, l), S = Store.TR_STATE[k]; return tag(S.short || S.label, S.tag, k === 'ai' ? 'sparkles' : null); };
  function i18Langs(d, ro) {
    return '<section class="card"><div class="card__head"><h2 class="card__title">介面語言</h2><span class="card__meta">前臺右上角的語言選單；下架的語言觀眾選不到</span><span class="card__grow"></span>' + (ro ? '' : btn('新增語系', { sm: true, icon: 'plus', act: 'i18-add' })) + '</div>' +
      '<div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">介面語言</caption><thead><tr><th scope="col" class="table__grow">語言</th><th scope="col">代碼</th><th scope="col">介面文字</th><th scope="col">狀態</th></tr></thead><tbody>' +
      d.ui.map((l, i) => { const done = l.k === 'zh' ? d.strings.length : d.strings.filter(s => (s.name[l.k] || '').trim()).length;
        return '<tr' + (l.on ? '' : ' class="is-disabled"') + '><td><span class="table__name" lang="' + l.tag + '">' + esc(l.n) + '</span>' + (l.k === 'zh' ? ' ' + tag('預設', 'brand', null) : '') + '</td><td class="nowrap"><span class="mono">' + esc(l.tag) + '</span></td>' +
          '<td class="table__num">' + done + ' / ' + d.strings.length + '</td><td class="nowrap">' + (l.k === 'zh' ? tag('上架', 'ok') : toggle(l.on ? '上架' : '下架', l.on, { id: 'i18-on-' + l.k, act: 'i18-on', data: { i }, disabled: ro })) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div><div class="card__foot">打開某個語言之前，它的介面文字要先翻譯完。</div></section>';
  }
  function i18Tracks(d, ro) {
    const uiOpts = [['', '所有介面都顯示']].concat(d.ui.map(l => [l.k, l.n]));
    return '<section class="card"><div class="card__head"><h2 class="card__title">音軌語言</h2><span class="card__meta">導覽內容可以上傳的音檔語言；歸屬的介面語言決定觀眾在哪個介面預設聽到它</span></div>' +
      '<div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">音軌語言</caption><thead><tr><th scope="col" class="table__grow">名稱</th><th scope="col">縮寫</th><th scope="col">歸屬介面語言</th></tr></thead><tbody>' +
      d.tracks.map((t, i) => '<tr><td>' + input({ id: 'tk-n-' + i, value: t.n, bind: 'tracks.' + i + '.n', disabled: ro, attrs: { maxlength: 12, 'aria-label': '音軌名稱' } }) + '</td>' +
        '<td>' + input({ id: 'tk-a-' + i, value: t.abbr, bind: 'tracks.' + i + '.abbr', disabled: ro, cls: 'mono', attrs: { maxlength: 6, 'aria-label': t.n + ' 縮寫' } }) + '</td>' +
        '<td>' + select({ id: 'tk-u-' + i, value: t.ui, bind: 'tracks.' + i + '.ui', disabled: ro, label: t.n + ' 歸屬介面語言', options: uiOpts }) + '</td></tr>').join('') + '</tbody></table></div></div></section>';
  }
  function i18Strings(d, ro) {
    const langs = d.ui.filter(l => l.k !== 'zh'); let l = I18.lang === 'zh' || !langs.some(x => x.k === I18.lang) ? langs[0].k : I18.lang;
    const L = d.ui.find(x => x.k === l), q = (I18.ui.q || '').trim(), group = I18.ui.g || '';
    const groups = [...new Set(d.strings.map(s => s.group))];
    const rows = d.strings.map((s, i) => [s, i]).filter(([s]) => (!group || s.group === group) && (!q || s.name.zh.includes(q) || (s.name[l] || '').toLowerCase().includes(q.toLowerCase())));
    const miss = d.strings.filter(s => !(s.name[l] || '').trim()).length, unrev = d.strings.filter(s => ['ai', 'draft', 'stale'].includes(Store.trState(s, l))).length;
    const busy = I18.busy === l;
    return '<section class="card" id="i18-str" tabindex="-1"><div class="card__head"><h2 class="card__title">介面文字</h2><span class="card__meta">按鈕、選單、使用說明等固定文字</span></div>' +
      UI.tabs(langs.map(x => ({ k: x.k, label: x.n, lang: x.tag, extra: d.strings.some(s => !(s.name[x.k] || '').trim()) ? tag('缺', 'warn', null) : '' })), l, 'i18-lang', { cls: 'tabs--lang', label: '翻譯語言' }) +
      '<div role="tabpanel" aria-labelledby="tab-i18-lang-' + l + '"><div class="bilingual__bar" role="status"><span class="bilingual__grow">' + (busy ? '正在翻譯…' : miss ? '還有 ' + miss + ' 句沒有翻譯' + (unrev ? '，' + unrev + ' 句待審核' : '') : unrev ? unrev + ' 句待審核' : '全部翻譯並審核完成') + '</span>' +
      (ro ? '' : btn('AI 翻譯沒翻的 ' + miss + ' 句', { sm: true, icon: 'sparkles', act: 'i18-ai', busy, disabled: !miss }) + btn('全部標為已審核', { sm: true, variant: 'ghost', icon: 'check', act: 'i18-rev', disabled: !unrev || busy })) + '</div>' +
      (I18.aiFail === l && miss && !busy ? KIT.aiFailNote('i18-ai') : '') +
      '<div class="toolbar mt-3">' + UI.search({ id: 'i18-q', label: '搜尋介面文字', value: I18.ui.q || '', placeholder: '搜尋文字', act: 'i18-q' }) +
      select({ id: 'i18-g', label: '分類', value: group, act: 'i18-g', options: [['', '全部分類']].concat(groups.map(g => [g, g])) }) + '</div>' +
      '<div class="tablewrap" id="i18-rows"><table class="table"><caption class="sr-only">介面文字</caption><thead><tr><th scope="col">分類</th><th scope="col">繁體中文</th><th scope="col" class="table__grow"><span lang="' + L.tag + '">' + esc(L.n) + '</span></th><th scope="col">狀態</th><th scope="col"><span class="sr-only">審核</span></th></tr></thead><tbody>' +
      (rows.length ? rows.map(([s, i]) => '<tr><td class="nowrap small">' + esc(s.group) + '</td><td class="nowrap">' + esc(s.name.zh) + '</td>' +
        '<td>' + input({ id: 'us-' + s.id + '-' + l, value: s.name[l] || '', bind: 'strings.' + i + '.name.' + l, disabled: ro || busy, attrs: { lang: L.tag, maxlength: 120, 'aria-label': s.name.zh + '（' + L.n + '）' } }) + '</td>' +
        '<td class="nowrap">' + trTag(s, l) + '</td><td class="table__act">' + (!ro && ['ai', 'draft', 'stale'].includes(Store.trState(s, l)) ? btn('審核', { variant: 'ghost', sm: true, icon: 'check', act: 'i18-rev1', data: { i }, attrs: { 'aria-label': '把「' + s.name.zh + '」標為已審核' } }) : '') + '</td></tr>').join('')
        : '<tr class="table__empty"><td colspan="5">沒有符合條件的文字。</td></tr>') + '</tbody></table></div></div></section>';
  }
  function i18Body() {
    const d = I18.d, ro = I18.ro(), t = I18.ui.tab || 'strings';
    return UI.tabs(Object.keys(I18N_T).map(k => ({ k, label: I18N_T[k] })), t, 'i18-tab', { label: '介面語言與翻譯分頁' }) + '<div role="tabpanel" aria-labelledby="tab-i18-tab-' + t + '">' +
      (t === 'langs' ? i18Langs(d, ro) : t === 'tracks' ? i18Tracks(d, ro) : i18Strings(d, ro)) + '</div>';
  }
  docPage('i18n', I18, i18Body, { onField(path) {
      const m = /^strings\.(\d+)\.name\.(\w+)$/.exec(path); if (!m) return;
      const s = I18.d.strings[+m[1]], l = m[2]; if ((s.name[l] || '').trim()) s.tr[l] = { s: 'draft', src: Store.srcKey(s) }; else delete s.tr[l];
      if (I18.aiFail === l) { I18.aiFail = ''; KIT.clearAiFail(); }
      const cell = document.getElementById('us-' + s.id + '-' + l); if (cell) { const td = cell.closest('tr').children[3]; td.innerHTML = trTag(s, l); }
    }, page: {
    preview: () => ({ label: '首頁', lang: I18.lang !== 'zh' ? I18.lang : undefined, fixed: '介面文字' }),
    reveal(id, lang) { I18.ui.tab = 'strings'; if (lang) I18.lang = lang; App.paint(true); },
    acts: {
      'i18-tab'(el) { I18.ui.tab = el.dataset.k; App.paint(true); const t = document.getElementById('tab-i18-tab-' + el.dataset.k); if (t) t.focus(); },
      'i18-lang'(el) { I18.lang = el.dataset.k; App.paint(true); const t = document.getElementById('tab-i18-lang-' + el.dataset.k); if (t) t.focus(); },
      'i18-q'(el) { I18.ui.q = el.value; const tmp = document.createElement('div'); tmp.innerHTML = i18Strings(I18.d, I18.ro()); App.patch('i18-rows', tmp.querySelector('#i18-rows').innerHTML); },
      'i18-g'(el) { I18.ui.g = el.value; App.paint(true); },
      'i18-on'(el) {
        const L = I18.d.ui[+el.dataset.i];
        if (!L.on && I18.d.strings.some(s => !(s.name[L.k] || '').trim())) { UI.toast(L.n + ' 還有介面文字沒翻譯，補齊之後才能上架', { kind: 'error' }); I18.lang = L.k; I18.ui.tab = 'strings'; App.paint(true); return; }
        L.on = !L.on; App.paint(true); I18.live(); const t = document.getElementById('i18-on-' + L.k); if (t) t.focus();
      },
      'i18-add'() {
        const have = new Set(I18.d.ui.map(l => l.tag)), opts = MORE_LANGS.filter(([t]) => !have.has(t));
        if (!opts.length) { UI.toast('可以新增的語系都加過了'); return; }
        UI.dialog({ title: '新增語系', body: '<p>可以一次選多個。新增後先是「下架」，介面文字翻譯完再上架。</p><div class="picklist mt-3" role="group" aria-label="語系">' + opts.map(([t, n]) => '<label class="picklist__item"><input type="checkbox" name="nl" value="' + t + '"><span><b lang="' + t + '">' + esc(n) + '</b><small>' + esc(t) + '</small></span></label>').join('') + '</div>',
          foot: btn('取消', { act: 'dlg-close' }) + btn('新增', { variant: 'primary', act: 'ok' }),
          onAct(a, el, c) {
            if (a !== 'ok') return; const pick = [...c.root.querySelectorAll('[name="nl"]:checked')].map(x => x.value);
            if (!pick.length) { UI.toast('請至少選一個語系', { kind: 'error' }); return; }
            pick.forEach(t => { const k = t.toLowerCase().replace('-', ''); I18.d.ui.push({ k, n: MORE_LANGS.find(x => x[0] === t)[1], tag: t, on: false }); I18.d.strings.forEach(s => { s.name[k] = ''; }); });
            c.close(); I18.ui.tab = 'langs'; App.paint(true); I18.live(); UI.toast('已新增 ' + pick.length + ' 個語系（下架中），存檔後保留');
          } });
      },
      'i18-ai'() {
        const l = I18.lang === 'zh' ? I18.d.ui.find(x => x.k !== 'zh').k : I18.lang, me = I18.d;
        I18.busy = l; App.paint(true);
        I18.aiFail = '';
        setTimeout(() => { if (I18.d !== me) return; let n = 0, miss = 0;
          me.strings.forEach(s => { if ((s.name[l] || '').trim()) return; const t = Store.trMemory(s.name.zh, l); if (!t) { miss++; return; } s.name[l] = t; s.tr[l] = { s: 'ai', src: Store.srcKey(s) }; n++; });
          I18.busy = ''; I18.aiFail = miss ? l : ''; if (App.ctx.id === 'i18n') { App.paint(true); I18.live(); } if (n) UI.toast('AI 已翻譯 ' + n + ' 句，看過、改好之後按「審核」'); }, 1100);
      },
      'i18-rev'() { const l = I18.lang; I18.d.strings.forEach(s => { if (['ai', 'draft', 'stale'].includes(Store.trState(s, l))) s.tr[l] = { s: 'reviewed', src: Store.srcKey(s) }; }); App.paint(true); I18.live(); UI.toast('已全部標為已審核，存檔後生效'); },
      'i18-rev1'(el) { const s = I18.d.strings[+el.dataset.i]; s.tr[I18.lang] = { s: 'reviewed', src: Store.srcKey(s) }; App.paint(true); I18.live(); },
    } } });

  /* =====================================================================
     隱私權政策與個資聲明
     ===================================================================== */
  const PV_FIELDS = [{ k: 'name', label: '標題', max: 40, req: '上架必填' }, { k: 'intro', label: '個資蒐集聲明', tall: true, req: '上架必填', hint: '會員登入、送出評分與意見回饋前顯示的一段話。' }, { k: 'text', label: '隱私權政策', tall: true, req: '上架必填' }];
  const REQ = [['必填', '必填'], ['選填', '選填']];
  const PV = Editor({ kind: 'doc', key: 'privacy', noUnpublish: true, title: () => '隱私權政策與個資聲明', crumbs: () => [{ label: '全站設定' }, { label: '隱私權政策與個資聲明' }], what: '新的隱私權政策',
    diff: diffBy([].concat(mlRows('name', '標題'), mlRows('intro', '個資蒐集聲明', true), mlRows('text', '隱私權政策', true), trRows(), [['公告日期', s => s.date], ['蒐集的個資項目', s => s.items.map(x => x.item + '（' + x.req + '）：' + x.purpose + '・保存 ' + x.keep)]])),
    checks(d) {
      const must = [
        { key: 'name', field: 'pv-name-zh', label: '標題', ok: !!d.name.zh.trim(), todo: '填寫繁體中文標題' },
        { key: 'intro', field: 'pv-intro-zh', label: '個資蒐集聲明', ok: !!d.intro.zh.trim(), todo: '填寫繁體中文個資蒐集聲明' },
        { key: 'text', field: 'pv-text-zh', label: '隱私權政策', ok: !!d.text.zh.trim(), todo: '填寫繁體中文隱私權政策' },
        { key: 'date', field: 'pv-date', label: '公告日期', ok: !!d.date, todo: '選公告日期' },
        { key: 'items', field: 'pv-items', label: '蒐集的個資項目', ok: d.items.length > 0 && d.items.every(x => x.item.trim() && x.purpose.trim()), todo: '每一項都要有名稱與用途' },
      ];
      return { must, advice: ML.advice(d, 'pv'), ready: must.every(m => m.ok), done: must.filter(m => m.ok).length };
    },
    onLive(E) { App.patch('pv-langtabs', ML.tabs(E.d, E.lang, 'pvlang')); if (E.lang !== 'zh') App.patch('pv-trbar', ML.bar(E.d, E.lang, { fields: PV_FIELDS, ro: E.ro(), busy: E.busy, prefix: 'pv' })); },
  });
  function pvBody() {
    const d = PV.d, ro = PV.ro(), err = {}; if (PV.showErr) PV.checks().must.filter(m => !m.ok).forEach(m => { err[m.field] = m.todo; });
    const text = '<section class="card"><div class="card__head"><h2 class="card__title">內容</h2><span class="card__meta">前臺「帳號」頁的隱私權政策，以及登入、送出前的聲明</span></div><div id="pv-langtabs">' + ML.tabs(d, PV.lang, 'pvlang') + '</div><div class="card__body" role="tabpanel" aria-labelledby="tab-pvlang-' + PV.lang + '">' +
      ML.body(d, PV.lang, { fields: PV_FIELDS, ro, busy: PV.busy, prefix: 'pv', errors: err }) + '</div></section>';
    const date = '<section class="card"><div class="card__head"><h2 class="card__title">公告日期</h2></div><div class="card__body">' + field('公告日期', input({ id: 'pv-date', type: 'date', value: d.date, bind: 'date', disabled: ro, error: err['pv-date'] ? 1 : '', hint: 1 }), { id: 'pv-date', req: '上架必填', error: err['pv-date'], hint: '顯示在政策最上方，內容改了記得一起改。' }) + '</div></section>';
    const items = '<section class="card" id="pv-items" tabindex="-1"><div class="card__head"><h2 class="card__title">蒐集的個資項目</h2><span class="card__meta">列在個資蒐集聲明下方</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">蒐集的個資項目</caption><thead><tr><th scope="col">項目</th><th scope="col" class="table__grow">用途</th><th scope="col">保存期間</th><th scope="col">必填</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      (d.items.map((x, i) => '<tr><td>' + input({ id: 'pi-i-' + i, value: x.item, bind: 'items.' + i + '.item', disabled: ro, error: PV.showErr && !x.item.trim(), attrs: { maxlength: 20, 'aria-label': '項目' } }) + '</td>' +
        '<td>' + input({ id: 'pi-p-' + i, value: x.purpose, bind: 'items.' + i + '.purpose', disabled: ro, error: PV.showErr && !x.purpose.trim(), attrs: { maxlength: 60, 'aria-label': (x.item || '這一項') + ' 用途' } }) + '</td>' +
        '<td>' + input({ id: 'pi-k-' + i, value: x.keep, bind: 'items.' + i + '.keep', disabled: ro, attrs: { maxlength: 20, 'aria-label': (x.item || '這一項') + ' 保存期間' } }) + '</td>' +
        '<td>' + select({ id: 'pi-r-' + i, value: x.req, bind: 'items.' + i + '.req', disabled: ro, label: (x.item || '這一項') + ' 必填或選填', options: REQ }) + '</td>' +
        '<td class="table__act">' + (ro ? '' : btn('移除 ' + (x.item || '這一項'), { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'pi-del', data: { i } })) + '</td></tr>').join('') || '<tr class="table__empty"><td colspan="5">還沒有項目。</td></tr>') +
      '</tbody></table></div></div>' + (ro ? '' : '<div class="card__foot">' + btn('加入項目', { variant: 'ghost', sm: true, icon: 'plus', act: 'pi-add' }) + '</div>') + '</section>';
    return text + date + items;
  }
  docPage('privacy', PV, pvBody, { rail: true, page: {
    preview: () => ({ label: '帳號', lang: PV.lang, fixed: '隱私權內容' }),
    reveal(id, lang) { const want = lang || (/-(en|ja|ko)$/.exec(id || '') || [])[1] || (/^pv-\w+-zh$/.test(id || '') ? 'zh' : ''); if (want && want !== PV.lang) { PV.lang = want; App.paint(true); } },
    onField(path, v) { PX.setPath(PV.d, path, v); ML.touch(PV.d, path, PV_FIELDS); PV.live(); },
    acts: {
      pvlang(el) { PV.lang = el.dataset.k; App.paint(true); const t = document.getElementById('tab-pvlang-' + PV.lang); if (t) t.focus(); },
      'pv-ai'() { const me = PV.d; KIT.mlAi(PV.d, PV.lang, PV_FIELDS, b => { if (PV.d !== me) return; PV.busy = b; if (App.ctx.id === 'privacy') { App.paint(true); PV.live(); } }, () => { if (PV.d === me && App.ctx.id === 'privacy') { App.paint(true); PV.live(); } }); },
      'pv-review'() { ML.review(PV.d, PV.lang); App.paint(true); PV.live(); UI.toast('已標為已審核，存檔後生效'); },
      'pi-add'() { PV.d.items.push({ id: 'pi' + Date.now().toString(36), item: '', purpose: '', keep: '', req: '選填' }); App.paint(true); PV.live(); const el = document.getElementById('pi-i-' + (PV.d.items.length - 1)); if (el) el.focus(); },
      'pi-del'(el) { PV.d.items.splice(+el.dataset.i, 1); App.paint(true); PV.live(); },
    } } });

  /* =====================================================================
     離線預載
     ===================================================================== */
  const OF = Form(() => st().conf.offline);
  const OF_PARTS = [['audio', '語音導覽音檔'], ['img', '圖片'], ['sign', '手語影片'], ['map', '樓層地圖']];
  function ofSize(ex, o) {
    const gs = Store.guidesOf(ex).filter(g => g.status === 'published'), voice = gs.filter(g => Store.cur(g).kind === 'voice').length;
    const signs = Store.itemsOf('signs').filter(r => r.status === 'published' && Store.cur(r).ex === ex).length;
    const mb = (o.audio ? voice * 2.4 * st().tracks.length / 2 : 0) + (o.img ? gs.length * 0.35 : 0) + (o.sign ? Math.max(signs, 1) * 18 : 0) + (o.map ? 3.2 : 0);
    return o.on ? mb : 0;
  }
  const fmtMb = mb => (mb >= 1000 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB');
  App.page('offline', {
    route: /^offline$/, nav: 'offline',
    enter() { OF.init(); }, dirty: OF.dirty, leave: OF.leave,
    render() {
      const ro = !Store.can('edit'), exs = st().exhibits.filter(e => e.status === 'published').sort((a, b) => a.order - b.order), total = exs.reduce((n, e) => n + ofSize(e.id, OF.d[e.id] || {}), 0);
      return '<div class="page">' + listHead('全站設定', '離線預載', ro ? '' : OF.actions('儲存並產生新版')) + roNote() +
        '<div class="stats">' + UI.stat('可以預載的展覽', exs.filter(e => (OF.d[e.id] || {}).on).length + ' / ' + exs.length, '') + UI.stat('全部下載約', fmtMb(total), '觀眾可以只選一檔展覽下載') + '</div>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">展覽與內容範圍</h2><span class="card__meta">觀眾在前臺「離線預載」選展覽下載；只包含已上架的內容</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">離線預載的展覽</caption><thead><tr><th scope="col" class="table__grow">展覽</th><th scope="col">開放預載</th>' + OF_PARTS.map(p => '<th scope="col">' + p[1] + '</th>').join('') + '<th scope="col">大小</th><th scope="col">版本</th></tr></thead><tbody>' +
        exs.map(e => { const o = OF.d[e.id] || (OF.d[e.id] = { on: false, audio: true, img: true, sign: false, map: true, v: 0, at: '' });
          return '<tr' + (o.on ? '' : ' class="is-disabled"') + '><td><span class="table__name">' + esc(e.feed.name) + '</span><p class="table__sub">' + esc(e.feed.type) + '</p></td><td class="nowrap">' + toggle(o.on ? '開放' : '不開放', o.on, { id: 'of-on-' + e.id, act: 'of-on', data: { ex: e.id }, disabled: ro }) + '</td>' +
            OF_PARTS.map(([k, n]) => '<td><label class="check"><input type="checkbox" data-change="of-part" data-ex="' + e.id + '" data-k="' + k + '"' + (o[k] ? ' checked' : '') + (ro || !o.on ? ' disabled' : '') + '><span class="sr-only">' + esc(e.feed.name + ' ' + n) + '</span></label></td>').join('') +
            '<td class="table__num">' + (o.on ? fmtMb(ofSize(e.id, o)) : '—') + '</td><td class="table__num">' + (o.v ? '第 ' + o.v + ' 版<p class="table__sub">' + UI.fmtShort(o.at) + '</p>' : '<span class="muted">還沒產生</span>') + '</td></tr>'; }).join('') +
        '</tbody></table></div></div><div class="card__foot">導覽內容更新後，下次儲存會產生新版；觀眾打開導覽時會看到「有新版可以下載」。</div></section></div>';
    },
    acts: {
      'of-on'(el) { const o = OF.d[el.dataset.ex]; o.on = !o.on; App.paint(true); const t = document.getElementById('of-on-' + el.dataset.ex); if (t) t.focus(); },
      'of-part'(el) { OF.d[el.dataset.ex][el.dataset.k] = el.checked; App.paint(true); const c = document.querySelector('[data-change="of-part"][data-ex="' + el.dataset.ex + '"][data-k="' + el.dataset.k + '"]'); if (c) c.focus(); },
      'f-save'() {
        const b = st().conf.offline, next = Store.clone(OF.d), ch = [], at = new Date().toISOString(); let n = 0;
        Object.keys(next).forEach(ex => { const x = next[ex], y = b[ex] || {}, name = Store.exhibit(ex).feed.name;
          const desc = o => (o.on ? '開放：' + OF_PARTS.filter(([k]) => o[k]).map(p => p[1]).join('、') : '不開放');
          if (desc(x) !== desc(y)) { ch.push({ label: name, before: desc(y), after: desc(x) }); if (x.on) { x.v = (y.v || 0) + 1; x.at = at; n++; } } });
        if (!ch.length) { OF.init(); App.paint(true); return; }
        Store.setConf('offline', next, '離線預載', ch); OF.init(); App.paint(true); UI.toast(n ? '已儲存，' + n + ' 檔展覽的離線包換成新版' : '已儲存');
      },
    },
  });

  /* =====================================================================
     外部介接與 API 金鑰
     ===================================================================== */
  const AP = Form(() => ({ platform: st().conf.platform, ga4: st().conf.ga4 }));
  const urlOk = v => /^https:\/\/[^\s]+\.[^\s]+/.test(v.trim());
  const gaOk = v => /^G-[A-Z0-9]{6,12}$/.test(v.trim());
  function keyDialog(k, key, isNew) {
    UI.dialog({ title: isNew ? '新的 API 金鑰' : '金鑰已重新產生', size: 'md',
      body: '<p>這是「' + esc(k.name) + '」的金鑰，<b>只會完整顯示這一次</b>。請複製後交給對方的系統管理者。</p><div class="keybox mt-4"><span class="mono" id="key-full">' + esc(key) + '</span>' + btn('複製', { sm: true, icon: 'copy', act: 'copy' }) + '</div>' +
        (isNew ? '' : '<p class="small muted mt-3">舊的金鑰已經失效，用舊金鑰的系統要換成這一組。</p>'),
      foot: btn('完成', { variant: 'primary', act: 'dlg-close' }),
      onAct(a) { if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(key) : Promise.reject()).then(() => UI.toast('已複製金鑰')).catch(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById('key-full')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); UI.toast('已選取金鑰，按 Ctrl+C 複製'); }); } } });
  }
  App.page('api', {
    route: /^api$/, nav: 'api',
    enter() { AP.init(); }, dirty: AP.dirty, leave: AP.leave,
    render() {
      const ro = !Store.can('edit'), p = AP.d.platform, g = AP.d.ga4, keys = st().conf.apiKeys;
      return '<div class="page">' + listHead('全站設定', '外部介接與 API 金鑰', ro ? '' : AP.actions()) + roNote() +
        '<section class="card"><div class="card__head"><h2 class="card__title">智慧服務平臺導流</h2><span class="card__meta">從平臺連過來的觀眾，前臺最上方會出現返回平臺的列</span></div><div class="card__body"><div class="fieldrow">' +
        field('辨識參數', input({ id: 'ap-param', value: p.param, cls: 'mono', disabled: ro, error: !/^\w+=\w+$/.test(p.param.trim()), hint: 1, attrs: { 'data-input': 'ap-f', 'data-k': 'platform.param', maxlength: 40 } }), { id: 'ap-param', hint: '網址帶這個參數就算從平臺進來，例：from=platform', error: /^\w+=\w+$/.test(p.param.trim()) ? '' : '格式是「名稱=值」' }) +
        field('返回平臺的網址', input({ id: 'ap-back', value: p.back, disabled: ro, error: !urlOk(p.back), attrs: { 'data-input': 'ap-f', 'data-k': 'platform.back', maxlength: 200 } }), { id: 'ap-back', error: urlOk(p.back) ? '' : '請填 https:// 開頭的網址' }) + '</div>' +
        '<div class="fieldrow mt-4">' + field('返回列的文字', input({ id: 'ap-bartext', value: p.barText, disabled: ro, attrs: { 'data-input': 'ap-f', 'data-k': 'platform.barText', maxlength: 20 } }), { id: 'ap-bartext' }) + '<div class="field"><span class="field__label">返回列</span>' + toggle('顯示返回平臺的列', p.bar, { id: 'ap-bar', act: 'ap-bar', disabled: ro }) + '</div></div>' +
        '<p class="small muted mt-3">導流網址範例：' + esc(new URL('../b/index.html', location.href).href) + '?' + esc(p.param) + '</p></div></section>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">GA4 串接</h2><span class="card__grow"></span>' + toggle('傳送使用資料到 GA4', g.on, { id: 'ap-ga', act: 'ap-ga', disabled: ro }) + '</div><div class="card__body">' +
        field('評估 ID', input({ id: 'ap-gaid', value: g.id, cls: 'mono', disabled: ro || !g.on, error: g.on && !gaOk(g.id), attrs: { 'data-input': 'ap-f', 'data-k': 'ga4.id', maxlength: 20 } }), { id: 'ap-gaid', error: g.on && !gaOk(g.id) ? '格式是 G- 開頭加 6 到 12 個英數字' : '', hint: '在 GA4「管理 › 資料串流」找得到。' }) +
        '<p class="field__label mt-5">傳送的事件</p><div class="tablewrap mt-2"><table class="table"><caption class="sr-only">GA4 事件</caption><thead><tr><th scope="col">事件名稱</th><th scope="col" class="table__grow">什麼時候送</th></tr></thead><tbody>' +
        g.events.map(([n, d]) => '<tr><td><span class="mono">' + esc(n) + '</span></td><td>' + esc(d) + '</td></tr>').join('') + '</tbody></table></div><p class="small muted mt-3">統計頁的數字來自這些事件。</p></div></section>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">API 金鑰</h2><span class="card__meta">給外部系統讀取資料用；金鑰只在產生時完整顯示一次</span><span class="card__grow"></span>' + (ro ? '' : btn('新增金鑰', { sm: true, icon: 'plus', act: 'key-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">API 金鑰</caption><thead><tr><th scope="col" class="table__grow">名稱與用途</th><th scope="col">金鑰</th><th scope="col">建立</th><th scope="col">最後使用</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
        (keys.length ? keys.map(k => '<tr><td><span class="table__name">' + esc(k.name) + '</span><p class="table__sub">' + esc(k.scope) + '</p></td><td class="nowrap"><span class="mono">' + esc(Store.maskKey(k.key)) + '</span></td><td class="table__num">' + UI.fmtShort(k.created) + '</td><td class="table__num">' + (k.last ? UI.fmtShort(k.last) : '<span class="muted">還沒用過</span>') + '</td>' +
          '<td class="table__act">' + (ro ? '' : btn('重新產生', { variant: 'ghost', sm: true, icon: 'refresh', act: 'key-regen', data: { id: k.id }, attrs: { 'aria-label': '重新產生「' + k.name + '」的金鑰' } }) + btn('刪除「' + k.name + '」的金鑰', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'key-del', data: { id: k.id } })) + '</td></tr>').join('') : '<tr class="table__empty"><td colspan="5">沒有金鑰。</td></tr>') +
        '</tbody></table></div></div></section></div>';
    },
    acts: {
      'ap-f'(el) { PX.setPath(AP.d, el.dataset.k, el.value); AP.refresh(); },
      'ap-bar'() { AP.d.platform.bar = !AP.d.platform.bar; App.paint(true); document.getElementById('ap-bar').focus(); },
      'ap-ga'() { AP.d.ga4.on = !AP.d.ga4.on; App.paint(true); document.getElementById('ap-ga').focus(); },
      'f-save'() {
        const p = AP.d.platform, g = AP.d.ga4;
        if (!/^\w+=\w+$/.test(p.param.trim()) || !urlOk(p.back) || (g.on && !gaOk(g.id))) { App.paint(true); UI.toast('有欄位格式不對，請看標紅的地方', { kind: 'error' }); const e = document.querySelector('.page [aria-invalid="true"]'); if (e) e.focus(); return; }
        const bp = st().conf.platform, bg = st().conf.ga4, cp = [], cg = [];
        [['param', '辨識參數'], ['back', '返回平臺的網址'], ['barText', '返回列的文字']].forEach(([k, l]) => { p[k] = p[k].trim(); if (p[k] !== bp[k]) cp.push({ label: l, before: bp[k], after: p[k] }); });
        if (p.bar !== bp.bar) cp.push({ label: '返回列', before: onOff(bp.bar), after: onOff(p.bar) });
        g.id = g.id.trim(); if (g.on !== bg.on) cg.push({ label: 'GA4 串接', before: onOff(bg.on), after: onOff(g.on) }); if (g.id !== bg.id) cg.push({ label: '評估 ID', before: bg.id, after: g.id });
        if (cp.length) Store.setConf('platform', Store.clone(p), '智慧服務平臺導流', cp);
        if (cg.length) Store.setConf('ga4', Store.clone(g), 'GA4 串接', cg);
        AP.init(); App.paint(true); if (cp.length || cg.length) UI.toast('設定已儲存，馬上生效');
      },
      'key-add'() {
        let err = {};
        const body = (n, s) => field('名稱', input({ id: 'ka-n', value: n || '', error: err.n, attrs: { 'data-autofocus': true, maxlength: 30 } }), { id: 'ka-n', req: '必填', error: err.n, hint: '用哪個系統，例：文化部藏品系統' }) + '<div class="mt-4">' + field('用途', input({ id: 'ka-s', value: s || '', error: err.s, attrs: { maxlength: 60 } }), { id: 'ka-s', req: '必填', error: err.s, hint: '可以讀哪些資料' }) + '</div>';
        UI.dialog({ title: '新增 API 金鑰', body: body(), foot: btn('取消', { act: 'dlg-close' }) + btn('產生金鑰', { variant: 'primary', act: 'ok' }),
          onAct(a, el, c) { if (a !== 'ok') return; const n = c.root.querySelector('#ka-n').value.trim(), s = c.root.querySelector('#ka-s').value.trim(); err = { n: n ? '' : '請填寫名稱', s: s ? '' : '請填寫用途' };
            if (!n || !s) { c.setBody(body(n, s)); c.root.querySelector('[aria-invalid="true"]').focus(); return; }
            c.close(); const k = Store.addKey(n, s); App.paint(true); keyDialog(k, k.key, true); } });
      },
      async 'key-regen'(el) {
        const k = st().conf.apiKeys.find(x => x.id === el.dataset.id);
        const ok = await UI.confirm({ title: '重新產生「' + k.name + '」的金鑰？', ok: '重新產生', danger: true, body: '<p>舊的金鑰會馬上失效，正在用它的系統會連不上，直到換成新的金鑰。</p>' });
        if (!ok) return; const key = Store.regenKey(k.id); App.paint(true); keyDialog(k, key, false);
      },
      async 'key-del'(el) {
        const k = st().conf.apiKeys.find(x => x.id === el.dataset.id);
        const ok = await UI.confirm({ title: '刪除「' + k.name + '」的金鑰？', ok: '刪除', danger: true, body: '<p>刪除後用這組金鑰的系統就讀不到資料，而且不能復原。</p>' });
        if (!ok) return; Store.deleteKey(k.id); App.paint(true); UI.toast('已刪除「' + k.name + '」的金鑰');
      },
    },
  });

  /* =====================================================================
     AI 知識庫設定
     ===================================================================== */
  const AI = Form(() => st().conf.ai);
  const SRC = [['exhibits', '展覽介紹'], ['guides', '導覽內容（文字稿）'], ['faq', '常見問題'], ['visit', '參觀資訊（開放時間、設施、交通）'], ['routes', '主題路線']];
  /* 補充資料：上傳就生效，和「儲存設定」分開 */
  const DOC_MAX = 20, DOC_ACCEPT = '.pdf,.docx,.txt', DOC_HINT = 'PDF、Word（.docx）或 TXT，20 MB 以內。掃描成圖片的 PDF 讀不到文字。';
  const docBad = f => (!/\.(pdf|docx|txt)$/i.test(f.name) ? '只能上傳 PDF、Word（.docx）或 TXT，請換一個檔案。' : f.size > DOC_MAX * 1048576 ? '檔案超過 ' + DOC_MAX + ' MB，請分成幾個檔案再上傳。' : !f.size ? '這個檔案是空的，請換一個檔案。' : '');
  const DOC = { err: '', timer: {} };
  const docScopes = cur => [['all', '全館：首頁和每一檔開放的展覽']].concat(st().exhibits.filter(e => e.status === 'published' || e.id === cur).sort((x, y) => x.order - y.order).map(e => [e.id, '只在「' + e.feed.name + '」']));
  function docWait() { st().conf.aiDocs.filter(d => d.status === 'busy' && !DOC.timer[d.id]).forEach(d => { DOC.timer[d.id] = setTimeout(() => { delete DOC.timer[d.id]; const x = Store.aiDoc(d.id); if (!x) return; Store.aiDocReady(d.id); docPaint(); if (App.ctx.id === 'ai') UI.toast('「' + x.name + '」整理好了' + (x.on ? '，AI 可以用來回答' : '')); }, 1800); }); }
  /* 只重畫這一塊，正在改的設定和游標不受影響 */
  function docPaint() { const el = document.getElementById('ai-docs'); if (!el || App.ctx.id !== 'ai') return; const f = document.activeElement, k = el.contains(f) && f.id; el.innerHTML = docBody(); if (k && document.getElementById(k)) document.getElementById(k).focus(); }
  function docBody() {
    const ro = !Store.can('edit'), list = st().conf.aiDocs;
    return (DOC.err ? '<div class="card__body">' + UI.notice({ kind: 'error', text: DOC.err }) + '</div>' : '') + (list.length ? '<div class="tablewrap"><table class="table"><thead><tr><th class="table__grow">名稱</th><th class="table__grow--min">用在哪裡</th><th>狀態</th><th>更新</th><th>給 AI 使用</th>' + (ro ? '' : '<th><span class="sr-only">操作</span></th>') + '</tr></thead><tbody>' +
      list.map(d => '<tr><td><span class="table__name">' + esc(d.name) + '</span><div class="table__sub">' + esc(d.file.name) + '・' + UI.fmtSize(d.file.size) + '</div></td><td>' + esc(Store.scopeName(d.scope)) + (d.scope !== 'all' && !st().conf.ai.exhibits[d.scope] ? '<div class="table__sub">這檔展覽還沒開放問答</div>' : '') + '</td><td class="nowrap">' +
        (d.status === 'busy' ? tag('整理中', 'brand') : d.on ? tag('可以使用', 'ok') : tag('已停用')) + '</td><td class="nowrap">' + UI.fmtShort(d.at) + '<div class="table__sub">' + esc(d.by) + '</div></td><td class="nowrap">' + toggle(d.on ? '開啟' : '關閉', d.on, { id: 'ad-on-' + d.id, act: 'ad-on', data: { id: d.id }, disabled: ro }).replace('role="switch"', 'role="switch" aria-label="給 AI 使用：' + esc(d.name) + '"') + '</td>' +
        (ro ? '' : '<td class="table__act">' + btn('編輯', { variant: 'ghost', sm: true, icon: 'edit', act: 'ad-edit', data: { id: d.id }, attrs: { id: 'ad-e-' + d.id, 'aria-label': '編輯 ' + d.name } }) + btn('刪除 ' + d.name, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'ad-del', data: { id: d.id } }) + '</td>') + '</tr>').join('') + '</tbody></table></div>'
      : '<div class="card__body">' + UI.empty({ sm: true, icon: 'file', title: '還沒有補充資料', desc: '後臺內容沒寫到、但觀眾常問的，可以放在這裡，例如展覽手冊、導覽員問答集。' }) + '</div>');
  }
  /* 新增：先選檔再填；編輯：可以順便換檔 */
  function docDialog(d, file) {
    let nf = file || null, v = { name: d ? d.name : file.name.replace(/\.[^.]+$/, '').slice(0, 60), scope: d ? d.scope : 'all' }, err = {};
    const body = () => UI.fileRow({ icon: 'file', title: nf ? nf.name : d.file.name, file: { name: nf && d ? '新檔案' : '檔案', size: (nf || d.file).size }, error: err.file, actions: UI.filePick('換檔案', { sm: true, accept: DOC_ACCEPT, act: 'ad-swap' }) }) +
      '<p class="field__hint">' + DOC_HINT + '</p><div class="mt-4">' + field('名稱', input({ id: 'ad-n', value: v.name, error: err.name, hint: 1, attrs: { 'data-autofocus': true, maxlength: 60 } }), { id: 'ad-n', req: '必填', error: err.name, hint: 'AI 用到這份資料時，回答下方會用這個名稱標出處，觀眾看得到。' }) + '</div><div class="mt-4">' +
      field('用在哪裡', select({ id: 'ad-s', value: v.scope, options: docScopes(v.scope) }), { id: 'ad-s' }) + '</div><div class="mt-4">' +
      UI.notice({ kind: 'warn', text: 'AI 會把內容講給觀眾聽。不要上傳內部文件、個人資料，或沒有取得授權的內容。' }) + '</div>';
    UI.dialog({ title: d ? '編輯補充資料' : '上傳補充資料', size: 'md', lock: true, body: body(), foot: btn('取消', { act: 'dlg-close' }) + btn(d ? '儲存' : '上傳', { variant: 'primary', act: 'ok' }),
      onMount(root, c) {
        const read = () => { v.name = root.querySelector('#ad-n').value; v.scope = root.querySelector('#ad-s').value; };
        c.read = read;
        root.addEventListener('change', e => { if (!e.target.dataset.file) return; e.stopPropagation(); const f = e.target.files[0]; if (!f) return; read(); err = { file: docBad(f) }; if (!err.file) nf = f; c.setBody(body()); root.querySelector('[data-file]').focus(); });
      },
      onAct(a, el, c) {
        if (a !== 'ok') return; c.read(); v.name = v.name.trim(); err = { name: v.name ? '' : '請填寫名稱' };
        if (err.name) { c.setBody(body()); c.root.querySelector('#ad-n').focus(); return; }
        const m = nf ? { name: nf.name, size: nf.size, mid: Store.addMedia({ name: nf.name, size: nf.size }, null, nf) } : null; let id = d && d.id, done = true;
        if (d) done = Store.editAiDoc(d.id, Object.assign({ name: v.name, scope: v.scope }, m ? { file: m } : {})); else id = Store.addAiDoc(v.name, v.scope, m).id;
        DOC.err = ''; c.close(); docWait(); docPaint(); const e = document.getElementById('ad-e-' + id); if (e) e.focus();
        if (done) UI.toast(m ? '已上傳，正在整理內容' : '補充資料已更新');
      } });
  }
  const hasVoice = ex => Store.guidesOf(ex).some(g => g.status === 'published' && Store.cur(g).kind === 'voice');
  App.page('ai', {
    route: /^ai$/, nav: 'ai',
    enter() { AI.init(); DOC.err = ''; docWait(); }, dirty: AI.dirty, leave: AI.leave,
    preview: () => ({ label: '首頁' }),
    render() {
      const ro = !Store.can('edit'), a = AI.d, off = !a.on;
      const exs = st().exhibits.filter(e => e.status === 'published').sort((x, y) => x.order - y.order);
      return '<div class="page">' + listHead('AI 知識庫', 'AI 知識庫設定', ro ? '' : AI.actions()) + roNote() +
        '<section class="card"><div class="card__head"><h2 class="card__title">AI 導覽問答</h2><span class="card__grow"></span>' + toggle(a.on ? '開啟' : '關閉', a.on, { id: 'ai-on', act: 'ai-on', disabled: ro }) + '</div><div class="card__body"><p class="small muted">' + (a.on ? '觀眾可以用文字問問題。AI 先從下面的知識來源和補充資料找出相關段落，再照那些段落回答，不會上網找。' : '關閉後，前臺不會出現問答入口。') + '</p></div></section>' +
        '<div class="split mt-4"><section class="card"><div class="card__head"><h2 class="card__title">知識來源</h2></div><div class="card__body"><div class="stack stack--sm">' +
        SRC.map(([k, n]) => UI.check(n, a.sources[k], { act: 'ai-src', data: { k }, disabled: ro || off })).join('') + '</div><p class="field__hint mt-3">只會用已上架的內容；草稿不會被 AI 讀到。</p></div></section>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">開放的位置</h2></div><div class="card__body"><div class="stack stack--sm">' +
        UI.check('首頁（回答場館問題）', a.home, { act: 'ai-home', disabled: ro || off }) +
        exs.map(e => UI.check(e.feed.name + (hasVoice(e.id) ? '' : '（沒有語音導覽）'), !!a.exhibits[e.id], { act: 'ai-ex', data: { ex: e.id }, disabled: ro || off })).join('') + '</div><p class="field__hint mt-3">展覽頁回答那檔展覽和場館的問題。先開放有語音導覽的特展，觀察問答品質再擴大。</p></div></section></div>' +
        '<section class="card mt-4"><div class="card__head"><h2 class="card__title">AI 補充資料</h2><span class="card__meta">只給 AI 查，前臺不會列出檔案。不用按「儲存設定」，整理好就生效</span><span class="card__grow"></span>' + (ro ? '' : UI.filePick('上傳檔案', { sm: true, accept: DOC_ACCEPT, act: 'ai-doc', aria: '上傳補充資料' })) + '</div><div id="ai-docs">' + docBody() + '</div></section>' +
        '<section class="card mt-4"><div class="card__head"><h2 class="card__title">預設提問</h2><span class="card__meta">問答框下方的建議問題，最多 4 個</span></div><div class="card__body"><div class="stack stack--sm">' +
        a.prompts.map((p, i) => '<div class="row">' + input({ id: 'ai-p-' + i, value: p, cls: 'grow', disabled: ro || off, attrs: { 'data-input': 'ai-p', 'data-i': i, maxlength: 30, 'aria-label': '預設提問 ' + (i + 1) } }) + (ro ? '' : btn('移除預設提問 ' + (i + 1), { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'ai-p-del', data: { i }, disabled: off })) + '</div>').join('') +
        '</div>' + (ro || a.prompts.length >= 4 ? '' : '<div class="row mt-3">' + btn('加入預設提問', { variant: 'ghost', sm: true, icon: 'plus', act: 'ai-p-add', disabled: off }) + '</div>') + '</div></section>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">回答設定</h2></div><div class="card__body">' +
        field('查無資料時的固定回覆', textarea({ id: 'ai-fb', value: a.fallback, disabled: ro || off, error: !a.fallback.trim() }), { id: 'ai-fb', req: '必填', error: a.fallback.trim() ? '' : '請填寫固定回覆', hint: '知識來源和補充資料裡都找不到答案時，AI 不會自己編，一律回這段話。' }) +
        '<p class="small muted mt-4">每則回答下方都會列出處：後臺內容附上那一頁的連結，補充資料只列名稱。</p>' +
        '<div class="fieldrow mt-5"><div class="field"><span class="field__label">「由 AI 產生」標示</span>' + toggle('在每則回答下方顯示', a.label, { id: 'ai-label', act: 'ai-label', disabled: ro || off }) + '</div>' +
        field('標示文字', input({ id: 'ai-lt', value: a.labelText, disabled: ro || off || !a.label, attrs: { 'data-input': 'ai-f', 'data-k': 'labelText', maxlength: 30 } }), { id: 'ai-lt' }) + '</div></div></section>' +
        '<p class="small muted"><a href="#/usage">看 AI 與翻譯使用量</a></p></div>';
    },
    onField() {},
    files: { 'ai-doc'(f) { DOC.err = docBad(f); docPaint(); if (!DOC.err) docDialog(null, f); } },
    acts: {
      'ai-home'(el) { AI.d.home = el.checked; AI.refresh(); },
      'ad-on'(el) { const d = Store.aiDoc(el.dataset.id); Store.editAiDoc(d.id, { on: !d.on }); docPaint(); UI.toast(d.on ? 'AI 可以用「' + d.name + '」回答了' : '已停用「' + d.name + '」，AI 不會再用它回答'); },
      'ad-edit'(el) { docDialog(Store.aiDoc(el.dataset.id)); },
      async 'ad-del'(el) {
        const d = Store.aiDoc(el.dataset.id), ok = await UI.confirm({ title: '刪除「' + d.name + '」？', ok: '刪除', danger: true, body: '<p>刪除後 AI 不會再用這份資料回答，檔案也不能復原。只是暫時不用的話，可以關閉「給 AI 使用」。</p>' });
        if (!ok) return; Store.deleteAiDoc(d.id); docPaint(); UI.toast('已刪除「' + d.name + '」');
      },
      'ai-on'() { AI.d.on = !AI.d.on; App.paint(true); document.getElementById('ai-on').focus(); },
      'ai-src'(el) { AI.d.sources[el.dataset.k] = el.checked; AI.refresh(); },
      'ai-ex'(el) { AI.d.exhibits[el.dataset.ex] = el.checked; AI.refresh(); },
      'ai-p'(el) { AI.d.prompts[+el.dataset.i] = el.value; AI.refresh(); },
      'ai-p-add'() { AI.d.prompts.push(''); App.paint(true); document.getElementById('ai-p-' + (AI.d.prompts.length - 1)).focus(); },
      'ai-p-del'(el) { AI.d.prompts.splice(+el.dataset.i, 1); App.paint(true); },
      'ai-f'(el) { AI.d[el.dataset.k] = el.value; AI.refresh(); },
      'ai-label'() { AI.d.label = !AI.d.label; App.paint(true); document.getElementById('ai-label').focus(); },
      'f-save'() {
        const a = AI.d; a.fallback = document.getElementById('ai-fb').value; a.prompts = a.prompts.map(x => x.trim()).filter(Boolean);
        if (!a.fallback.trim()) { App.paint(true); document.getElementById('ai-fb').focus(); return; }
        if (a.on && !Object.values(a.sources).some(Boolean)) { UI.toast('至少要勾一個知識來源', { kind: 'error' }); return; }
        if (a.on && !a.home && !Object.values(a.exhibits).some(Boolean)) { UI.toast('至少要開放一個位置', { kind: 'error' }); return; }
        const b = st().conf.ai, ch = [], names = (o, list) => list.filter(([k]) => o[k]).map(x => x[1]).join('、') || '（無）';
        if (a.on !== b.on) ch.push({ label: 'AI 導覽問答', before: onOff(b.on), after: onOff(a.on) });
        if (names(a.sources, SRC) !== names(b.sources, SRC)) ch.push({ label: '知識來源', before: names(b.sources, SRC), after: names(a.sources, SRC) });
        if (a.home !== b.home) ch.push({ label: '首頁問答', before: onOff(b.home), after: onOff(a.home) });
        const exl = st().exhibits.map(e => [e.id, e.feed.name]); if (names(a.exhibits, exl) !== names(b.exhibits, exl)) ch.push({ label: '開放的展覽', before: names(b.exhibits, exl), after: names(a.exhibits, exl) });
        if (a.prompts.join('｜') !== b.prompts.join('｜')) ch.push({ label: '預設提問', before: b.prompts.join('、'), after: a.prompts.join('、') });
        if (a.fallback !== b.fallback) ch.push({ label: '查無資料時的固定回覆', before: b.fallback, after: a.fallback });
        if (a.label !== b.label) ch.push({ label: '「由 AI 產生」標示', before: onOff(b.label), after: onOff(a.label) });
        if (a.labelText !== b.labelText) ch.push({ label: '標示文字', before: b.labelText, after: a.labelText });
        if (ch.length) Store.setConf('ai', Store.clone(a), 'AI 知識庫設定', ch);
        AI.init(); App.paint(true); if (ch.length) UI.toast('AI 設定已儲存，前臺馬上套用');
      },
    },
  });
  /* 固定回覆用 textarea：打字時只更新頁首 */
  document.addEventListener('input', e => { if (e.target.id === 'ai-fb' && App.ctx.id === 'ai' && AI.d) { AI.d.fallback = e.target.value; AI.refresh(); } });

  /* =====================================================================
     AI 與翻譯使用量
     ===================================================================== */
  const UP = { preset: 'month', from: '', to: '' };
  function usageCalc() {
    const [a, b] = PERIOD.range(UP), days = DATES.dayList(a, b), rows = days.map(d => Object.assign({ date: d }, Store.usageDay(d)));
    const qa = rows.reduce((n, r) => n + r.qa, 0), miss = rows.reduce((n, r) => n + r.qa * r.miss, 0), chars = rows.reduce((n, r) => n + r.chars, 0);
    const m0 = DATES.today().slice(0, 8) + '01', month = DATES.dayList(m0, DATES.today()).map(Store.usageDay), mq = month.reduce((n, r) => n + r.qa, 0), mc = month.reduce((n, r) => n + r.chars, 0);
    return { a, b, days, rows, qa, miss, chars, mq, mc };
  }
  App.page('usage', {
    route: /^usage$/, nav: 'usage',
    render() {
      const err = PERIOD.rangeErr(UP), U = Store.A.usage;
      const head = listHead('AI 知識庫', 'AI 與翻譯使用量', btn('匯出 CSV', { variant: 'primary', icon: 'download', act: 'up-csv', disabled: !!err }));
      if (err) return '<div class="page">' + head + PERIOD.periodBar(UP, 'up') + '</div>';
      const C = usageCalc(), short = C.rows.map(r => +r.date.slice(5, 7) + '/' + +r.date.slice(8));
      return '<div class="page">' + head + PERIOD.periodBar(UP, 'up') +
        '<div class="stats">' + UI.stat('AI 問答', UI.fmtN(C.qa) + ' 次', '') + UI.stat('查無資料', (C.qa ? Math.round(C.miss / C.qa * 100) : 0) + '%', '回固定回覆的比例') + UI.stat('AI 翻譯', UI.fmtN(C.chars) + ' 字', '後臺按「AI 翻譯」的字數') +
        UI.stat('本月問答額度', Math.round(C.mq / U.quotaQa * 100) + '%', UI.fmtN(C.mq) + ' / ' + UI.fmtN(U.quotaQa) + ' 次') + UI.stat('本月翻譯額度', Math.round(C.mc / U.quotaChars * 100) + '%', UI.fmtN(C.mc) + ' / ' + UI.fmtN(U.quotaChars) + ' 字') + '</div>' +
        (st().conf.ai.on ? '' : UI.notice({ text: 'AI 導覽問答目前關閉，問答次數不會增加。' })) +
        '<section class="card"><div class="card__head"><h2 class="card__title">每日 AI 問答</h2></div><div class="card__body">' + UI.colChart({ title: '每日 AI 問答次數', labels: C.rows.map(r => DATES.slash(r.date)), short, values: C.rows.map(r => r.qa), off: C.rows.map(r => !r.qa && !r.chars), offText: '沒有使用' }) + '</div></section>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">每日 AI 翻譯</h2></div><div class="card__body">' + UI.colChart({ title: '每日 AI 翻譯字數', labels: C.rows.map(r => DATES.slash(r.date)), short, values: C.rows.map(r => r.chars), off: C.rows.map(() => false) }) + '</div>' +
        '<div class="card__foot">額度每月 1 日重新計算；用到 80% 時會寄信給系統管理員。</div></section></div>';
    },
    acts: Object.assign(PERIOD.periodActs(UP, 'up'), {
      'up-csv'() {
        const C = usageCalc();
        UI.downloadCsv('AI與翻譯使用量_' + C.a + '_' + C.b + '.csv', [['日期', 'AI 問答次數', '查無資料次數', 'AI 翻譯字數']].concat(C.rows.map(r => [DATES.slash(r.date), r.qa, Math.round(r.qa * r.miss), r.chars])).concat([['合計', C.qa, Math.round(C.miss), C.chars]]));
        Store.log('匯出', 'AI 與翻譯使用量', 'usage', 'AI 與翻譯使用量', [{ label: '期間', before: '', after: DATES.slash(C.a) + ' – ' + DATES.slash(C.b) }]);
        UI.toast('已下載使用量 CSV（' + C.days.length + ' 天）');
      },
    }),
  });
})();
