/* 待處理、手語影片、主題路線、導覽點位。
   編輯頁沿用導覽內容編輯的寫法（KIT.Editor）；地圖位置一律用同一個地圖選點元件，寫進同一張點位表。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea, select, seg, chip } = UI;
  const { Editor, ListOrder, ML, diffBy, mlRows, trRows, pinCard, pinEdit, planOver, listHead, moveBtns, refocusMove } = KIT;
  const st = () => Store.state;
  const langName = k => st().langs.find(l => l.k === k).n;
  const statusTag = rec => PX.statusTag(rec);
  const exVisible = id => Store.exhibitsVisible().some(e => e.id === id);
  const pinTag = id => (Store.pinTbd(id) ? tag('位置待確認', 'warn') : tag('已指定', 'ok')) + (Store.pinWait(id) ? ' ' + tag('新位置未上線', 'warn', null) : '');

  /* =====================================================================
     待處理（登入後首頁）
     ===================================================================== */
  const T = { open: {} };
  const href = (path, q) => '#/' + path + (q ? '?' + new URLSearchParams(q).toString() : '');
  function todoData() {
    const exs = Store.exhibitsVisible(), guides = exs.flatMap(e => Store.guidesOf(e.id)), out = { pend: [], tr: [], audio: [], alt: [], pin: [], feedback: [] };
    const exName = id => Store.exhibit(id).feed.name;
    /* 待上線：內容編輯存好、還沒上線的草稿。只有能上架的身分看得到，點了直接到那一則按「上架」或「更新」 */
    if (Store.can('publish')) {
      const pend = (rec, name, sub, kind, to) => { const v = Store.editorPending(rec); if (!v) return; const live = rec.status === 'published';
        out.pend.push({ name, sub: sub + '・' + v.by + ' ' + UI.fmtShort(v.at) + ' 存', kind, tags: tag(live ? '有修改未上線・待更新' : '草稿・待上架', live ? 'warn' : '', null), to, at: v.at }); };
      exs.forEach(e => pend(e, e.feed.name, '展覽', '展覽', href('exhibits/' + e.id)));
      guides.forEach(g => { const s = Store.cur(g); pend(g, Store.guideName(g), exName(g.ex) + (s.no ? '・' + s.no : ''), '導覽內容', href('guides/' + g.id)); });
      Store.itemsOf('signs').filter(r => exVisible(Store.cur(r).ex)).forEach(r => pend(r, Store.itemName('signs', r), '手語影片', '手語影片', href('signs/' + r.id)));
      Store.itemsOf('routes').forEach(r => pend(r, Store.itemName('routes', r), '主題路線', '主題路線', href('routes/' + r.id)));
      if (exVisible('perm')) [['signs', '手語影片'], ['routes', '主題路線']].forEach(([c, n]) => pend(Store.doc(c), n + '的排列順序', n, '排列順序', href(c)));
      out.pend.sort((a, b) => (a.at < b.at ? 1 : -1));
    }
    guides.forEach(g => {
      const s = Store.cur(g), name = Store.guideName(g), sub = exName(g.ex) + (s.no ? '・' + s.no : '');
      const miss = Store.FOREIGN.map(l => [l, Store.trState(s, l)]).filter(([, t]) => t !== 'reviewed');
      if (miss.length) out.tr.push({ name, sub, kind: '導覽內容', tags: miss.map(([l, t]) => tag(langName(l) + ' ' + (Store.TR_STATE[t].short || Store.TR_STATE[t].label), Store.TR_STATE[t].tag, null)).join(''), to: href('guides/' + g.id, { focus: 'f-text-' + miss[0][0], lang: miss[0][0] }) });
      if (s.kind === 'voice' && !s.audio.zh) out.audio.push({ name, sub, kind: '導覽內容', tags: tag('中文音檔', 'outline', null), to: href('guides/' + g.id, { focus: 'f-audio-zh' }) });
      const noAlt = Store.altMiss(s); if (noAlt.length) out.alt.push({ name, sub, kind: '導覽內容', tags: tag('圖片替代文字' + ((s.more || []).length ? '（' + noAlt.length + ' 張）' : ''), 'outline', null), to: href('guides/' + g.id, { focus: Store.altField(noAlt[0]) }) });
      if (!Store.pin(g.id)) out.pin.push({ name, sub, kind: '導覽內容', tags: tag('還沒有位置', 'outline', null), to: href('guides/' + g.id, { focus: 'f-pin' }) });
    });
    exs.forEach(e => { if (!(Store.cur(e).heroAlt || '').trim()) out.alt.push({ name: e.feed.name, sub: '展覽主圖', kind: '展覽', tags: tag('主圖替代文字', 'outline', null), to: href('exhibits/' + e.id, { focus: 'x-alt' }) }); });
    if (exVisible('perm')) {
      Store.itemsOf('signs').forEach(r => { if (Store.pinTbd(r.id)) out.pin.push({ name: Store.itemName('signs', r), sub: '手語影片', kind: '手語影片', tags: tag(Store.pin(r.id) ? '位置待確認' : '還沒有位置', 'outline', null), to: href('signs/' + r.id, { focus: 'f-pin' }) }); });
      Store.itemsOf('routes').forEach(r => {
        const s = Store.cur(r), miss = Store.FOREIGN.map(l => [l, Store.trState(s, l)]).filter(([, t]) => t !== 'reviewed');
        if (miss.length) out.tr.push({ name: s.name.zh, sub: '主題路線', kind: '主題路線', tags: miss.map(([l, t]) => tag(langName(l) + ' ' + (Store.TR_STATE[t].short || Store.TR_STATE[t].label), Store.TR_STATE[t].tag, null)).join(''), to: href('routes/' + r.id, { focus: 'r-name-' + miss[0][0], lang: miss[0][0] }) });
      });
      const seenAlt = new Set();
      Store.itemsOf('routes').forEach(r => Store.cur(r).stops.forEach(x => { const sp = Store.stop(x.id); if (!sp || seenAlt.has(x.id) || !sp.img || (sp.alt || '').trim()) return; seenAlt.add(x.id); out.alt.push({ name: sp.name, sub: '路線站點・' + Store.cur(r).name.zh, kind: '路線站點', tags: tag('圖片替代文字', 'outline', null), to: href('routes/' + r.id, { focus: 'stop-' + x.id }) }); }));
      const seen = new Set();
      Store.itemsOf('routes').forEach(r => Store.cur(r).stops.forEach(x => { if (seen.has(x.id) || Store.pin(x.id)) return; seen.add(x.id); const sp = Store.stop(x.id); if (sp) out.pin.push({ name: sp.name, sub: '路線站點・' + Store.cur(r).name.zh, kind: '路線站點', tags: tag('還沒有位置', 'outline', null), to: href('routes/' + r.id, { focus: 'stop-' + x.id }) }); }));
    }
    if (App.canSee('pre')) {
      const p = Store.cur(Store.doc('pre')), miss = Store.FOREIGN.map(l => [l, Store.trState(p, l)]).filter(([, t]) => t !== 'reviewed');
      if (miss.length) out.tr.push({ name: p.name.zh, sub: '參觀前先聽', kind: '參觀前先聽', tags: miss.map(([l, t]) => tag(langName(l) + ' ' + (Store.TR_STATE[t].short || Store.TR_STATE[t].label), Store.TR_STATE[t].tag, null)).join(''), to: href('pre', { focus: 'p-name-' + miss[0][0], lang: miss[0][0] }) });
      if (!p.audio.zh) out.audio.push({ name: p.name.zh, sub: '參觀前先聽', kind: '參觀前先聽', tags: tag('中文音檔', 'outline', null), to: href('pre', { focus: 'f-audio-zh' }) });
      if (!(p.alt || '').trim()) out.alt.push({ name: p.name.zh, sub: '參觀前先聽主圖', kind: '參觀前先聽', tags: tag('主圖替代文字', 'outline', null), to: href('pre', { focus: 'p-alt' }) });
    }
    if (App.canSee('feedback')) st().feedback.filter(f => !f.read).forEach(f => out.feedback.push({ name: f.text, sub: f.type + '・' + UI.fmtShort(f.at), kind: f.type, tags: tag('未讀', 'brand'), to: href('feedback', { id: f.id }) }));
    return out;
  }
  const TODO = [['pend', '待上線', 'upload', '內容編輯存好的草稿，看過後按「上架」或「更新」'], ['tr', '缺翻譯', 'sparkles', '外文還沒建立或還沒審核'], ['audio', '缺音檔', 'audio', '語音導覽沒有中文音檔'], ['alt', '缺替代文字', 'image', '圖片沒有替代文字，報讀軟體讀不出來'], ['pin', '位置待確認', 'pin', '觀眾在地圖上找不到'], ['feedback', '未讀回饋', 'inbox', '觀眾送出的意見回饋']];
  /* 欄名：回饋放的是類型與狀態，不沿用「要補的」 */
  const TODO_COLS = { feedback: ['回饋', '類型', '狀態'], pend: ['項目', '類型', '狀態'] };
  App.page('todo', {
    route: /^todo$/, nav: 'todo',
    render() {
      const D = todoData(), keys = TODO.filter(([k]) => (k !== 'feedback' || App.canSee('feedback')) && (k !== 'pend' || Store.can('publish')));
      const total = keys.reduce((n, [k]) => n + D[k].length, 0), LIMIT = 8;
      const tiles = '<div class="tiles">' + keys.map(([k, label]) => '<button type="button" class="tile' + (D[k].length ? '' : ' tile--done') + '" data-act="todo-jump" data-k="' + k + '"><span class="tile__n">' + D[k].length + '</span><span>' + esc(label) + '</span></button>').join('') + '</div>';
      const sec = ([k, label, ic, desc]) => {
        const list = D[k], open = T.open[k], shown = open ? list : list.slice(0, LIMIT), cols = TODO_COLS[k] || ['項目', '類型', '要補的'];
        return '<section class="card jumpto" id="todo-' + k + '" tabindex="-1"><div class="card__head"><h2 class="card__title">' + esc(label) + '</h2><span class="card__meta">' + (list.length ? list.length + ' 筆・' + esc(desc) : '都處理好了') + '</span></div>' +
          (list.length ? '<div class="card__body card__body--flush"><div class="tablewrap"><table class="table table--todo"><caption class="sr-only">' + esc(label) + '</caption><thead><tr><th scope="col" class="table__grow">' + cols[0] + '</th><th scope="col">' + cols[1] + '</th><th scope="col">' + cols[2] + '</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
            shown.map(r => '<tr><td><a class="table__name" href="' + r.to + '">' + esc(r.name.length > 48 ? r.name.slice(0, 48) + '…' : r.name) + '</a><p class="table__sub">' + esc(r.sub) + '</p></td><td class="nowrap">' + esc(r.kind) + '</td><td><div class="tags">' + r.tags + '</div></td><td class="table__act"><a class="btn btn--ghost btn--sm" href="' + r.to + '" aria-label="' + (k === 'pend' ? '前往上線 ' : '前往處理 ') + esc(r.name.slice(0, 30)) + '">' + (k === 'pend' ? '前往上線' : '前往處理') + '</a></td></tr>').join('') +
            '</tbody></table></div></div>' + (list.length > LIMIT ? '<div class="card__foot">' + btn(open ? '只顯示前 ' + LIMIT + ' 筆' : '顯示全部 ' + list.length + ' 筆', { variant: 'ghost', sm: true, act: 'todo-more', data: { k } }) + '</div>' : '')
            : '<div class="card__body">' + UI.empty({ sm: true, icon: 'check-circle', title: k === 'pend' ? '沒有等著上線的草稿' : '沒有需要處理的' + label.replace(/^缺|^未讀|^待審/, '') }) + '</div>') + '</section>';
      };
      return '<div class="page"><div class="pagehead"><div class="pagehead__main"><h1>待處理</h1><p class="pagehead__desc">' + (total ? '還有 ' + total + ' 筆要處理，點一筆直接到要補的地方。' : '目前沒有待處理的項目。') + '</p></div></div>' + tiles + keys.map(sec).join('') + '</div>';
    },
    acts: {
      'todo-jump'(el) { const s = document.getElementById('todo-' + el.dataset.k); if (s) { s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); s.focus({ preventScroll: true }); } },
      'todo-more'(el) { T.open[el.dataset.k] = !T.open[el.dataset.k]; App.paint(true); },
    },
  });

  /* =====================================================================
     手語影片（F6）
     ===================================================================== */
  const SRC = { imedia: 'imedia', youtube: 'YouTube', file: '影片檔' };
  const urlOk = (k, u) => (k === 'youtube' ? /^https:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{6,}/.test(u) : k === 'imedia' ? /^https:\/\/([\w-]+\.)*imedia\.culture\.tw\/\S+/.test(u) : !!u);
  const signBlank = () => ({ title: '', ex: (Store.exhibitsVisible().find(e => Store.can('edit', e.id)) || { id: 'perm' }).id, unit: '', opening: false, src: { kind: 'imedia', url: '', name: '' }, dur: 0, poster: null, cc: false, guides: [], pin: null });
  const signUnit = s => (s.opening ? '開場影片' : Store.unitName(s.ex, s.unit) || '—');
  const signDiff = diffBy([['標題', s => s.title], ['所屬展覽', s => (Store.exhibit(s.ex) || { feed: { name: '' } }).feed.name], ['所屬單元', s => signUnit(s)], ['影片來源', s => SRC[s.src.kind] + '：' + (s.src.kind === 'file' ? s.src.name : s.src.url)],
    ['時長', s => (s.dur ? Store.fmtDur(s.dur) : '')], ['封面圖', s => s.poster], ['影片已內嵌字幕', s => (s.cc ? '是' : '否')], ['對應的導覽內容', s => s.guides.map(id => (Store.guide(id) ? Store.guideName(Store.guide(id)) : id))], ['地圖位置', s => Store.pinText(s.pin)]]);
  const SO = ListOrder('signs', 'sv-move'), RO = ListOrder('routes', 'rt-move');
  const SL = { q: '', issue: '' };
  const signList = () => SO.items().filter(r => exVisible(Store.cur(r).ex));
  function signRows() {
    const all = signList(), q = SL.q.trim(), filtered = !!(q || SL.issue);
    const issue = r => ({ pin: Store.pinTbd(r.id), noguide: !Store.cur(r).guides.length });
    const rows = all.filter(r => (!q || Store.cur(r).title.includes(q)) && (!SL.issue || issue(r)[SL.issue]));
    const canMove = all.some(r => Store.can('edit', Store.cur(r).ex)) && !filtered;
    const body = rows.length ? rows.map((r, i) => {
      const s = Store.cur(r), name = Store.itemName('signs', r), canE = Store.can('edit', s.ex);
      return '<tr>' + (canMove ? '<td class="nowrap">' + moveBtns('sv-move', r.id, i, rows.length) + '</td>' : '') +
        '<td><div class="cellmedia">' + (s.poster ? '<img class="thumb" src="' + esc(Store.imgSrc(s.poster)) + '" alt="">' : '<span class="thumb thumb--blank" aria-hidden="true">' + icon('video') + '</span>') + '<div><a class="table__name" href="#/signs/' + r.id + '">' + esc(name) + '</a><p class="table__sub">' + (s.opening ? '開場影片' : esc(signUnit(s))) + '</p></div></div></td>' +
        '<td class="table__num">' + (s.dur ? Store.fmtDur(s.dur) : '—') + '</td>' +
        '<td class="table__num">' + (s.guides.length ? s.guides.length + ' 則' : '<span class="muted">沒有</span>') + '</td>' +
        '<td>' + pinTag(r.id) + '</td><td>' + statusTag(r) + '</td>' +
        '<td class="table__act"><a class="btn btn--ghost btn--sm" href="#/signs/' + r.id + '" aria-label="' + (canE ? '編輯' : '查看') + ' ' + esc(name) + '">' + (canE ? '編輯' : '查看') + '</a></td></tr>';
    }).join('') : '<tr class="table__empty"><td colspan="7">沒有符合條件的手語影片。 ' + (filtered ? btn('清除篩選', { variant: 'ghost', sm: true, act: 'sv-clear' }) : '') + '</td></tr>';
    return '<div class="card"><div class="tablewrap"><table class="table"><caption class="sr-only">手語影片</caption><thead><tr>' + (canMove ? '<th scope="col">順序</th>' : '') + '<th scope="col" class="table__grow">手語影片</th><th scope="col">時長</th><th scope="col">對應導覽</th><th scope="col">地圖位置</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' + body + '</tbody></table></div>' + SO.bar() + '</div>';
  }
  App.page('signs', {
    route: /^signs$/, nav: 'signs',
    enter() { SO.init(); }, dirty: SO.dirty, leave: SO.leave,
    preview: () => ({ go: 'ex:perm', label: '斯土斯民：臺灣的故事' }),
    render() {
      const all = signList(), canAdd = Store.exhibitsVisible().some(e => Store.can('edit', e.id));
      const c = { pin: all.filter(r => Store.pinTbd(r.id)).length, noguide: all.filter(r => !Store.cur(r).guides.length).length };
      /* 一支都沒有：用空狀態寫明原因；有可以新增的展覽才給「新增手語影片」 */
      if (!all.length) return '<div class="page">' + listHead('展覽與導覽內容', '手語影片') + '<div class="card">' + UI.empty({ icon: 'video', title: Store.role() === 'editor' ? '你負責的展覽還沒有手語影片' : '還沒有手語影片',
        desc: canAdd ? '新增後，觀眾在對應的導覽內容與手語導覽裡就看得到。' : '需要編輯其他展覽的手語影片，請洽系統管理員 ' + Store.adminContact() + '。', action: canAdd ? '<a class="btn btn--primary" href="#/signs/new">' + icon('plus') + '<span>新增手語影片</span></a>' : '' }) + '</div></div>';
      return '<div class="page">' + listHead('展覽與導覽內容', '手語影片', SO.history() + (canAdd ? '<a class="btn btn--primary" href="#/signs/new">' + icon('plus') + '<span>新增手語影片</span></a>' : '')) +
        '<div class="toolbar">' + UI.search({ id: 'sv-q', label: '搜尋手語影片', value: SL.q, placeholder: '搜尋標題', act: 'sv-q' }) +
        '<div class="row" role="group" aria-label="依待處理項目篩選">' + chip('位置待確認', SL.issue === 'pin', { act: 'sv-issue', data: { k: 'pin' }, n: c.pin }) + chip('沒有對應導覽', SL.issue === 'noguide', { act: 'sv-issue', data: { k: 'noguide' }, n: c.noguide }) + '</div><span class="toolbar__grow"></span><span class="small muted">共 ' + all.length + ' 支，順序就是前臺手語導覽的順序</span></div>' +
        '<div id="sv-results">' + signRows() + '</div></div>';
    },
    acts: Object.assign({}, SO.acts, {
      'sv-q'(el) { SL.q = el.value; App.patch('sv-results', signRows()); },
      'sv-issue'(el) { SL.issue = SL.issue === el.dataset.k ? '' : el.dataset.k; App.paint(true); },
      'sv-clear'() { SL.q = SL.issue = ''; App.paint(true); },
      'sv-move'(el) { SO.move(el.dataset.id, +el.dataset.dir, signList().map(r => r.id)); },
    }),
  });

  const SV = Editor({
    kind: 'item', coll: 'signs', route: 'signs', what: '這支手語影片', blank: signBlank, diff: signDiff,
    ex: d => d.ex, title: d => d.title.trim() || (SV.id ? '未命名的手語影片' : '新增手語影片'),
    crumbs: d => [{ label: '手語影片', href: '#/signs' }, { label: d.title.trim() || (SV.id ? '未命名的手語影片' : '新增手語影片') }],
    blankDesc: '填好標題就可以先存草稿，影片與封面之後再補。', unpubText: '下架後，觀眾在手語導覽裡就看不到這支影片。',
    checks(d) {
      const k = d.src.kind, must = [
        { key: 'title', field: 's-title', label: '標題', ok: !!d.title.trim(), todo: '填寫影片標題' },
        { key: 'unit', field: 's-unit', label: '所屬單元', ok: d.opening || !!d.unit || !Store.exhibit(d.ex).units.length, todo: '選一個單元；開場影片選「開場影片」' },
        { key: 'src', field: k === 'file' ? 's-file' : 's-url', label: '影片', ok: urlOk(k, d.src.url), todo: k === 'file' ? '上傳影片檔' : k === 'youtube' ? '貼上 YouTube 影片網址' : '貼上 imedia 影片網址' },
        { key: 'dur', field: 's-dur', label: '時長', ok: d.dur > 0, todo: '填寫影片長度，例如 2:53' },
        { key: 'poster', field: 's-poster', label: '封面圖', ok: !!d.poster, todo: '上傳一張封面圖' },
        { key: 'cc', field: 's-cc', label: '影片已內嵌字幕', ok: !!d.cc, todo: '確認影片畫面裡有字幕，聽不到聲音的觀眾才看得懂' },
      ];
      const advice = !d.pin || d.pin.tbd ? [{ key: 'pin', field: 'f-pin', label: '地圖位置待確認', todo: '設定後，觀眾才能在地圖上找到這支影片' }] : [];
      return { must, advice, ready: must.every(m => m.ok), done: must.filter(m => m.ok).length };
    },
    onLive(E) { const el = document.getElementById('s-guides'); if (el) el.innerHTML = signGuides(); },
  });
  function signErr(id) {
    if (!SV.showErr) return '';
    const m = SV.checks().must.find(x => x.field === id && !x.ok); return m ? m.todo : '';
  }
  function signGuides() {
    const d = SV.d, ro = SV.ro();
    const list = d.guides.map(id => Store.guide(id)).filter(Boolean);
    return (list.length ? list.map(g => { const s = Store.cur(g); return UI.fileRow({ icon: s.kind === 'voice' ? 'audio' : 'text', title: Store.guideName(g), file: { name: (s.no ? s.no + '・' : '') + (Store.unitName(g.ex, s.unit) || Store.exhibit(g.ex).feed.name) },
      actions: '<a class="btn btn--ghost btn--sm" href="#/guides/' + g.id + '">' + (ro ? '查看' : '開啟') + '</a>' + (ro ? '' : btn('移除 ' + Store.guideName(g), { variant: 'ghost', sm: true, icon: 'x', iconOnly: true, act: 'sv-guide-remove', data: { id: g.id } })) }); }).join('')
      : '<p class="muted">沒有對應的導覽內容也可以上架。</p>');
  }
  function signBody() {
    const d = SV.d, ro = SV.ro(), ex = Store.exhibit(d.ex), k = d.src.kind;
    const exOpts = Store.exhibitsVisible().filter(e => Store.can('edit', e.id) || e.id === d.ex).map(e => [e.id, e.feed.name]);
    const unitOpts = [['', ex.units.length ? '請選擇' : Store.ORPHAN], ['__open', '開場影片（不屬於單元）']].concat(ex.units.map(u => [u.id, u.name]));
    const basic = '<section class="card"><div class="card__head"><h2 class="card__title">基本資料</h2></div><div class="card__body">' +
      field('標題', input({ id: 's-title', value: d.title, bind: 'title', disabled: ro, error: signErr('s-title'), attrs: { maxlength: 60 } }), { id: 's-title', req: '上架必填', error: signErr('s-title') }) +
      '<div class="fieldrow mt-4">' + field('所屬展覽', select({ id: 's-ex', value: d.ex, bind: 'ex', disabled: ro, options: exOpts }), { id: 's-ex' }) +
      field('所屬單元', select({ id: 's-unit', value: d.opening ? '__open' : d.unit, bind: 'unitSel', disabled: ro, error: signErr('s-unit'), options: unitOpts }), { id: 's-unit', req: ex.units.length ? '上架必填' : '', error: signErr('s-unit') }) + '</div></div></section>';
    const video = '<section class="card"><div class="card__head"><h2 class="card__title">影片</h2><span class="card__meta">字幕內嵌在影片裡，不另外放逐字稿</span></div><div class="card__body">' +
      field('影片來源', seg('s-kind', Object.entries(SRC).map(([v, l]) => [v, l]), k, { label: '影片來源', bind: 'src.kind', disabled: ro }), {}) +
      (k === 'file' ? '<div class="mt-4">' + UI.fileRow({ id: 's-file', icon: 'video', title: '影片檔', file: d.src.url ? { name: d.src.name, size: d.src.size, dur: d.dur } : null, error: SV.upErr.file || signErr('s-file'), blank: 'MP4，200 MB 以內',
        actions: ro ? '' : UI.filePick(d.src.url ? '更換' : '上傳', { sm: true, accept: 'video/*,.mp4', act: 'sv-file', aria: (d.src.url ? '更換' : '上傳') + '影片檔' }) }) + '</div>'
        : '<div class="mt-4">' + field(k === 'youtube' ? 'YouTube 網址' : 'imedia 網址', input({ id: 's-url', value: d.src.url, bind: 'src.url', disabled: ro, placeholder: 'https://', error: signErr('s-url') || (d.src.url && !urlOk(k, d.src.url) ? 1 : ''), hint: 1 }),
          { id: 's-url', req: '上架必填', error: signErr('s-url') || (d.src.url && !urlOk(k, d.src.url) ? (k === 'youtube' ? '這不是 YouTube 影片網址' : '這不是 imedia 的影片網址') : ''), hint: k === 'youtube' ? '例：https://www.youtube.com/watch?v=…' : '例：https://imedia.culture.tw/channel/nmth/…' }) + '</div>') +
      '<div class="fieldrow mt-4">' + field('時長', input({ id: 's-dur', value: d.dur ? Store.fmtDur(d.dur) : '', bind: 'durText', cls: 'input--sm', disabled: ro || k === 'file', placeholder: '分:秒', error: signErr('s-dur'), hint: 1, attrs: { inputmode: 'numeric', maxlength: 6 } }),
        { id: 's-dur', req: '上架必填', error: signErr('s-dur'), hint: k === 'file' ? '從影片檔讀出來的長度。' : '前臺會顯示在影片清單上。' }) + '<div></div></div>' +
      '<div class="mt-4" id="s-cc">' + UI.check('影片畫面已內嵌字幕', d.cc, { bind: 'cc', disabled: ro, error: !!signErr('s-cc') }) + (signErr('s-cc') ? '<p class="field__error mt-2">' + icon('alert-circle', 'ic--sm') + '<span>' + esc(signErr('s-cc')) + '</span></p>' : '') + '</div></div></section>';
    const poster = '<section class="card"><div class="card__head"><h2 class="card__title">封面圖</h2></div><div class="card__body">' +
      PX.imgField({ id: 's-poster', title: '封面圖', file: d.poster, act: 'sv-poster', ro, upErr: SV.upErr.poster, error: signErr('s-poster') ? '上架前要上傳封面圖' : '', below: '<p class="field__hint">影片還沒播放前顯示的畫面，也用在手語導覽的清單。</p>' }) + '</div></section>';
    const guides = '<section class="card"><div class="card__head"><h2 class="card__title">對應的導覽內容</h2><span class="card__meta">' + d.guides.length + ' 則・觀眾在這幾則導覽裡也看得到這支影片</span><span class="card__grow"></span>' +
      (ro ? '' : btn('選擇導覽內容', { sm: true, icon: 'plus', act: 'sv-guides' })) + '</div><div class="card__body" id="s-guides">' + signGuides() + '</div></section>';
    return basic + video + poster + guides + pinCard({ p: d.pin, ro, what: '這支手語影片' });
  }
  function guidePicker(ex, chosen, done) {
    const e = Store.exhibit(ex), gs = Store.guidesOf(ex), sel = new Set(chosen);
    let q = '';
    const us = Store.unitsOf(ex);
    const list = () => { const groups = [{ id: '', name: Store.ORPHAN }].concat(us); let html = '';
      groups.forEach(u => { const items = gs.filter(g => Store.unitKey(g, us) === u.id && (!q || Store.guideName(g).includes(q) || (Store.cur(g).no || '').includes(q))); if (!items.length) return;
        if (us.length) html += '<p class="picklist__group">' + esc(u.name) + '</p>';
        html += items.map(g => { const s = Store.cur(g); return '<label class="picklist__item"><input type="checkbox" value="' + g.id + '"' + (sel.has(g.id) ? ' checked' : '') + '><span><b>' + esc(Store.guideName(g)) + '</b><small>' + (s.no ? s.no + '・' : '') + (s.kind === 'voice' ? '語音導覽' : '文字導覽') + '</small></span></label>'; }).join(''); });
      return html || '<p class="picklist__item muted">沒有符合的導覽內容。</p>'; };
    UI.dialog({ title: '選擇對應的導覽內容', size: 'md',
      body: '<p>' + esc(e.feed.name) + '・可以選零則或多則。</p><div class="mt-3">' + UI.search({ id: 'gp-q', label: '搜尋導覽內容', value: '', placeholder: '搜尋名稱或三位數編號' }) + '</div><div class="picklist mt-3" id="gp-list">' + list() + '</div><p class="small muted mt-2" id="gp-n" role="status">已選 ' + sel.size + ' 則</p>',
      foot: btn('取消', { act: 'dlg-close' }) + btn('完成', { variant: 'primary', act: 'ok' }),
      onMount(root) {
        root.addEventListener('input', ev => { if (ev.target.id === 'gp-q') { q = ev.target.value.trim(); root.querySelector('#gp-list').innerHTML = list(); } });
        root.addEventListener('change', ev => { if (ev.target.type === 'checkbox') { if (ev.target.checked) sel.add(ev.target.value); else sel.delete(ev.target.value); root.querySelector('#gp-n').textContent = '已選 ' + sel.size + ' 則'; } });
      },
      onAct(a, el, c) { if (a !== 'ok') return; c.close(); done(gs.map(g => g.id).filter(id => sel.has(id)).concat(chosen.filter(id => !gs.some(g => g.id === id)))); } });
  }
  App.page('sign', {
    route: /^signs\/([^/]+)$/, nav: 'signs',
    title: () => (SV.d ? SV.title() : '找不到手語影片'),
    enter(ctx) { SV.init(ctx.params[0]); },
    dirty: SV.dirty, leave: SV.leave,
    preview: () => { if (!SV.d) return {}; const rec = SV.id && st().signs.find(s => s.id === SV.id), ex = SV.d.ex; return { go: 'sv:' + SV.id, label: SV.title(), unsaved: !rec, recs: rec ? [[rec, Store.cur(rec).ex], [Store.exhibit(ex), ex]] : [], note: m => (Store.viewSnap(rec, Store.cur(rec).ex, m).src.kind === 'file' ? '' : 'imedia 和 YouTube 的影片在這裡只看得到封面，不能播放。') }; },
    render() {
      if (!SV.d) return '<div class="page page--narrow"><div class="card">' + UI.empty({ icon: 'search', title: '找不到這支手語影片', desc: '它可能已經被刪除。', action: '<a class="btn" href="#/signs">回到手語影片</a>' }) + '</div></div>';
      if (!Store.can('view', SV.d.ex)) { App.setDenied(true); return App.noAccess('這支手語影片'); }
      if (!SV.id && SV.ro()) { App.setDenied(true); return App.noAccess('新增手語影片'); }
      return SV.page(signBody() + (SV.id && Store.can('delete', SV.d.ex) ? '<div class="row mt-5">' + btn('刪除這支手語影片', { variant: 'danger', icon: 'trash', act: 'sv-delete' }) + '</div>' : ''));
    },
    onField(path, v, el) {
      const d = SV.d;
      if (path === 'unitSel') { d.opening = v === '__open'; d.unit = v === '__open' ? '' : v; }
      else if (path === 'durText') { const s = KIT.parseDur(v); d.dur = s == null ? 0 : s; }
      else if (path === 'ex') { d.ex = v; d.unit = ''; d.opening = false; const n = d.guides.length; d.guides = []; App.paint(true); SV.live(); if (n) UI.toast('換了展覽，已清掉原本對應的 ' + n + ' 則導覽內容'); return; }
      else PX.setPath(d, path, v);
      if (path === 'src.kind') { d.src = { kind: v, url: '', name: '' }; if (v !== 'file') d.dur = d.dur || 0; App.paint(true); SV.live(); return; }
      if (path === 'cc') { App.paint(true); SV.live(); return; }
      SV.live();
    },
    files: {
      'sv-poster'(f) { UI.readImage(f).then(m => { SV.d.poster = { mid: Store.addMedia(m), name: m.name, size: m.size }; SV.upErr.poster = ''; App.paint(true); SV.live(); }).catch(e => { SV.upErr.poster = e.message; App.paint(true); }); },
      'sv-file'(f) { UI.readVideo(f).then(m => { const mid = Store.addMedia({ name: m.name, size: m.size, type: m.type, dur: m.dur }, m.url, m.file); SV.d.src = { kind: 'file', url: 'media:' + mid, name: m.name, size: m.size }; if (m.dur) SV.d.dur = m.dur; SV.upErr.file = ''; App.paint(true); SV.live(); }).catch(e => { SV.upErr.file = e.message; App.paint(true); }); },
    },
    acts: Object.assign({}, SV.acts, {
      'sv-guides'() { guidePicker(SV.d.ex, SV.d.guides, ids => { SV.d.guides = ids; App.paint(true); SV.live(); }); },
      'sv-guide-remove'(el) { SV.d.guides = SV.d.guides.filter(id => id !== el.dataset.id); App.paint(true); SV.live(); },
      async 'pin-edit'() {
        const cur = SV.d.pin, p = await pinEdit({ id: SV.id, title: SV.title(), ro: SV.ro(), value: cur, note: '套用後還要存檔' }); if (p === undefined) return;
        SV.d.pin = p; App.paint(true); SV.live(); UI.toast((p ? '地圖位置已' + (!cur ? '設定' : cur.tbd ? '確認' : '更新') : '地圖位置已清除') + '，存檔後生效');
      },
      async 'sv-delete'() {
        const name = SV.title(), ok = await UI.confirm({ title: '刪除「' + name + '」？', ok: '刪除', danger: true, body: '<p>這支影片的資料、對應關係和所有版本都會刪除，無法復原。</p><p>只是暫時不給觀眾看的話，改用「下架」，資料會保留。</p>' });
        if (!ok) return; Store.deleteItem('signs', SV.id); SV.d = null; App.go('signs', { force: true }); UI.toast('已刪除「' + name + '」');
      },
    }),
  });

  /* =====================================================================
     主題路線（F7）
     ===================================================================== */
  const L4 = () => ({ zh: '', en: '', ja: '', ko: '' });
  const R_FIELDS = [{ k: 'name', label: '路線名稱', max: 40, req: '上架必填' }, { k: 'text', label: '說明', tall: false, max: 80, req: '上架必填', hint: '一句話，顯示在首頁與路線列表的卡片上。' }, { k: 'intro', label: '介紹', tall: true, hint: '路線頁最上方的介紹文字。' }];
  const routeBlank = () => ({ name: L4(), text: L4(), intro: L4(), tr: {}, card: null, place: '2F 常設展廳', stops: [], stopData: {} });
  /* 站點：路線草稿裡改過的站點放在 stopData，按路線的「上架／更新」才寫進共用的站點資料 */
  const stopOf = (id, s) => (s && s.stopData && s.stopData[id]) || Store.stop(id) || { name: id, zone: '' };
  const stopName = (id, s) => stopOf(id, s || (RT && RT.d)).name;
  const routeDiff = diffBy([].concat(mlRows('name', '路線名稱'), mlRows('text', '說明'), mlRows('intro', '介紹', true), trRows(),
    [['卡片圖', s => s.card], ['所在位置', s => s.place], ['站點與站序', s => s.stops.map((x, i) => (i + 1) + '. ' + stopName(x.id, s))], ['建議停留時間', s => s.stops.map(x => stopName(x.id, s) + ' ' + x.stay + ' 分')],
      ['尚未上線的站點修改', s => Object.values(s.stopData || {}).map(x => x.name + (x.zone ? '（' + x.zone + '）' : ''))]]));
  const totalMin = s => s.stops.reduce((n, x) => n + (+x.stay || 0), 0);
  /* 路線上架檢核：編輯頁右側與路線列表的「待處理」欄共用。short＝列表上的標籤文字 */
  function routeChecks(d) {
    const must = [
      { key: 'name', field: 'r-name-zh', label: '路線名稱', short: '缺路線名稱', ok: !!d.name.zh.trim(), todo: '填寫繁體中文路線名稱' },
      { key: 'text', field: 'r-text-zh', label: '說明', short: '缺說明', ok: !!d.text.zh.trim(), todo: '用一句話說明這條路線' },
      { key: 'card', field: 'r-card', label: '卡片圖', short: '缺卡片圖', ok: !!d.card, todo: '上傳一張卡片圖' },
      { key: 'stops', field: 'r-stops', label: '站點', short: '不到兩站', ok: d.stops.length >= 2, todo: '路線至少要有兩站' },
      { key: 'stay', field: 'r-stops', label: '建議停留時間', short: '缺建議停留時間', ok: d.stops.length > 0 && d.stops.every(x => +x.stay > 0), todo: '每一站都要填建議停留時間' },
    ];
    const noAlt = d.stops.filter(x => { const sp = stopOf(x.id, d); return sp.img && !(sp.alt || '').trim(); }).length;
    must.push({ key: 'stopalt', field: 'r-stops', label: '站點圖片替代文字', short: noAlt + ' 站缺替代文字', ok: !noAlt, todo: noAlt + ' 站的圖片沒有替代文字，點站名補上' });
    const tbd = d.stops.filter(x => !Store.pin(x.id)).length;
    const advice = ML.advice(d, 'r').concat(tbd ? [{ key: 'pin', field: 'r-stops', label: tbd + ' 站還沒有地圖位置', short: tbd + ' 站位置待確認', todo: '設定後，觀眾才能跟著地圖走這條路線' }] : []);
    return { must, advice, ready: must.every(m => m.ok), done: must.filter(m => m.ok).length };
  }
  App.page('routes', {
    route: /^routes$/, nav: 'routes',
    enter() { RO.init(); }, dirty: RO.dirty, leave: RO.leave,
    preview: () => ({ go: 'home:route', label: '首頁・主題路線' }),
    render() {
      const vis = exVisible('perm'), list = vis ? RO.items() : [], canE = vis && Store.can('edit', 'perm');
      if (!list.length && !canE) return '<div class="page">' + listHead('展覽與導覽內容', '主題路線') + '<div class="card">' + UI.empty({ icon: 'route', title: '你負責的展覽沒有主題路線', desc: '主題路線都在常設展。需要編輯，請洽系統管理員 ' + Store.adminContact() + '。' }) + '</div></div>';
      const rows = list.map((r, i) => { const s = Store.cur(r), name = Store.itemName('routes', r), ck = routeChecks(s);
        const todo = ck.must.filter(m => !m.ok).map(m => tag(m.short, 'warn', null)).concat(ck.advice.map(m => tag(m.short || m.label, 'outline', null))).join('');
        return '<tr>' + (canE ? '<td class="nowrap">' + moveBtns('rt-move', r.id, i, list.length) + '</td>' : '') +
          '<td><div class="cellmedia">' + (s.card ? '<img class="thumb" src="' + esc(Store.imgSrc(s.card)) + '" alt="">' : '<span class="thumb thumb--blank" aria-hidden="true">' + icon('image') + '</span>') + '<div><a class="table__name" href="#/routes/' + r.id + '">' + esc(name) + '</a><p class="table__sub">' + esc(s.text.zh) + '</p></div></div></td>' +
          '<td class="table__num">' + s.stops.length + ' 站</td><td class="table__num">約 ' + totalMin(s) + ' 分鐘</td>' +
          '<td><div class="tags">' + (todo || '<span class="muted">—</span>') + '</div></td><td>' + statusTag(r) + '</td>' +
          '<td class="table__act"><a class="btn btn--ghost btn--sm" href="#/routes/' + r.id + '" aria-label="' + (canE ? '編輯' : '查看') + ' ' + esc(name) + '">' + (canE ? '編輯' : '查看') + '</a></td></tr>'; }).join('');
      return '<div class="page">' + listHead('展覽與導覽內容', '主題路線', (list.length ? RO.history() : '') + (canE ? '<a class="btn btn--primary" href="#/routes/new">' + icon('plus') + '<span>新增路線</span></a>' : '')) +
        '<div class="card"><div class="tablewrap"><table class="table"><caption class="sr-only">主題路線</caption><thead><tr>' + (canE ? '<th scope="col">順序</th>' : '') + '<th scope="col" class="table__grow">路線</th><th scope="col">站數</th><th scope="col">建議時間</th><th scope="col">待處理</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
        (rows || '<tr class="table__empty"><td colspan="7">還沒有主題路線。</td></tr>') + '</tbody></table></div><div class="card__foot">順序就是前臺首頁「主題路線」卡片的順序。</div>' + RO.bar() + '</div></div>';
    },
    acts: Object.assign({}, RO.acts, { 'rt-move'(el) { RO.move(el.dataset.id, +el.dataset.dir, RO.items().map(r => r.id)); } }),
  });

  const RT = Editor({
    kind: 'item', coll: 'routes', route: 'routes', what: '這條路線', blank: routeBlank, diff: routeDiff, ex: () => 'perm',
    title: d => d.name.zh.trim() || (RT.id ? '未命名的路線' : '新增路線'),
    crumbs: d => [{ label: '主題路線', href: '#/routes' }, { label: d.name.zh.trim() || (RT.id ? '未命名的路線' : '新增路線') }],
    blankDesc: '填好路線名稱就可以先存草稿，站點之後再加。', unpubText: '下架後，首頁和路線列表就看不到這條路線。',
    checks: d => routeChecks(d),
    prepare(snap, m) { if (m !== 'draft') { Store.applyStops(snap.stopData); snap.stopData = {}; } },
    onLive(E) { App.patch('r-langtabs', ML.tabs(E.d, E.lang, 'rlang')); if (E.lang !== 'zh') App.patch('r-trbar', ML.bar(E.d, E.lang, { fields: R_FIELDS, ro: E.ro(), busy: E.busy, prefix: 'r' })); const m = document.getElementById('r-total'); if (m) m.textContent = E.d.stops.length + ' 站・約 ' + totalMin(E.d) + ' 分鐘'; },
  });
  function routeErrs() { if (!RT.showErr) return {}; const e = {}; RT.checks().must.filter(m => !m.ok).forEach(m => { e[m.field] = m.todo; }); return e; }
  function stopRows() {
    const d = RT.d, ro = RT.ro(), n = d.stops.length;
    if (!n) return '<tr class="table__empty"><td colspan="5">還沒有站點。按「新增站點」從現有的站點挑，或建立一個新的站。</td></tr>';
    return d.stops.map((x, i) => {
      const sp = stopOf(x.id, d), g = sp.guide && Store.guide(sp.guide), pend = !!(d.stopData || {})[x.id];
      return '<tr data-id="' + x.id + '" id="stop-' + x.id + '" tabindex="-1"' + (ro ? '' : ' draggable="true"') + '>' +
        '<td class="nowrap">' + (ro ? '' : '<span class="handle" title="拖曳調整站序" aria-hidden="true">' + icon('grip') + '</span>') + '<span class="table__no table__no--seq">' + (i + 1) + '</span></td>' +
        '<td><div class="cellmedia">' + (sp.img ? '<img class="thumb" src="' + esc(Store.imgSrc(sp.img)) + '" alt="">' : '<span class="thumb thumb--blank" aria-hidden="true">' + icon('image') + '</span>') + '<div>' + (ro ? '<span class="table__name">' + esc(sp.name) + '</span>' : '<button type="button" class="linkbtn table__name" data-act="stop-edit" data-id="' + x.id + '" aria-label="編輯站點 ' + esc(sp.name) + '">' + esc(sp.name) + '</button>') +
          (pend ? ' ' + tag(Store.stop(x.id) ? '修改未上線' : '新站點・未上線', 'warn', null) : '') + (sp.img && !(sp.alt || '').trim() ? ' ' + tag('缺替代文字', RT.showErr ? 'danger' : 'outline', null) : '') + '<p class="table__sub">' + esc([sp.zone, g ? '對應：' + Store.guideName(g) : '沒有對應的導覽內容'].filter(Boolean).join('・')) + '</p></div></div></td>' +
        '<td class="nowrap"><label class="sr-only" for="stay-' + i + '">' + esc(sp.name) + ' 建議停留分鐘</label>' + input({ id: 'stay-' + i, value: x.stay, bind: 'stops.' + i + '.stay', cls: 'input--xs', type: 'number', disabled: ro, attrs: { min: 1, max: 60, inputmode: 'numeric' }, error: RT.showErr && !(+x.stay > 0) }) + '</td>' +
        '<td class="nowrap">' + btn(Store.pin(x.id) ? '已指定' : '位置待確認', { variant: 'ghost', sm: true, icon: 'pin', act: 'stop-pin', data: { id: x.id }, attrs: { 'aria-label': esc(sp.name) + ' 地圖位置：' + (Store.pin(x.id) ? '已指定' : '位置待確認') } }) + '</td>' +
        '<td class="table__act">' + (ro ? '' : moveBtns('stop-move', x.id, i, n) + btn('從路線移除 ' + sp.name, { variant: 'ghost', sm: true, icon: 'x', iconOnly: true, act: 'stop-remove', data: { id: x.id } })) + '</td></tr>';
    }).join('');
  }
  function routeBody() {
    const d = RT.d, ro = RT.ro(), err = routeErrs();
    const text = '<section class="card" id="r-c-text"><div class="card__head"><h2 class="card__title">名稱與說明</h2></div><div id="r-langtabs">' + ML.tabs(d, RT.lang, 'rlang') + '</div><div class="card__body" role="tabpanel" aria-labelledby="tab-rlang-' + RT.lang + '">' +
      ML.body(d, RT.lang, { fields: R_FIELDS, ro, busy: RT.busy, prefix: 'r', errors: err }) + '</div></section>';
    const card = '<section class="card"><div class="card__head"><h2 class="card__title">卡片圖與位置</h2></div><div class="card__body">' +
      PX.imgField({ id: 'r-card', title: '卡片圖', file: d.card, act: 'rt-card', ro, upErr: RT.upErr.card, error: err['r-card'] ? '上架前要上傳卡片圖' : '', below: '<p class="field__hint">用在首頁「主題路線」和路線列表的卡片。</p>' }) +
      '<div class="mt-5">' + field('所在位置', input({ id: 'r-place', value: d.place, bind: 'place', disabled: ro, cls: '', attrs: { maxlength: 30 }, hint: 1 }), { id: 'r-place', hint: '顯示在卡片上，例如「2F 常設展廳」。' }) + '</div></div></section>';
    const stops = '<section class="card" id="r-stops" tabindex="-1"><div class="card__head"><h2 class="card__title">站點</h2><span class="card__meta" id="r-total">' + d.stops.length + ' 站・約 ' + totalMin(d) + ' 分鐘</span><span class="card__grow"></span>' +
      (ro ? '' : btn('新增站點', { sm: true, icon: 'plus', act: 'stop-add' })) + '</div>' +
      (err['r-stops'] ? '<div class="card__body">' + UI.notice({ kind: 'error', text: err['r-stops'] }) + '</div>' : '') +
      '<div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">站點與站序</caption><thead><tr><th scope="col">站序</th><th scope="col" class="table__grow table__grow--min">站點與對應導覽</th><th scope="col">停留（分）</th><th scope="col">地圖位置</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead>' +
      '<tbody data-drag="route-stops">' + stopRows() + '</tbody></table></div></div>' + (ro ? '' : '<div class="card__foot">拖曳左邊的把手或用上下箭頭調整站序；點站名修改站點。站點的修改跟著這條路線存草稿，' + PX.goLive(RT.rec() && RT.rec().status === 'published' ? { liveV: 1 } : null, RT.canGo()) + '。' + '</div>') + '</section>';
    return text + card + stops;
  }
  KIT.onDrag('route-stops', (from, to) => {
    const s = RT.d.stops, i = s.findIndex(x => x.id === from), j = s.findIndex(x => x.id === to); if (i < 0 || j < 0) return;
    const [m] = s.splice(i, 1); s.splice(j, 0, m); App.paint(true); RT.live(); UI.toast('「' + stopName(from) + '」移到第 ' + (j + 1) + ' 站');
  });
  function stopDialog(id, onSaved) {
    const sp = id ? stopOf(id, RT.d) : null, others = id && Store.stop(id) ? Store.routesOfStop(id).filter(r => r.id !== RT.id).map(r => Store.cur(r).name.zh) : [];
    const f = { name: sp ? sp.name : '', zone: sp ? sp.zone : '', text: sp ? sp.text : '', guide: sp ? sp.guide : '', img: sp ? sp.img : null, alt: sp ? sp.alt || '' : '' };
    const gOpts = [['', '沒有對應的導覽內容']].concat(Store.guidesOf('perm').map(g => [g.id, (Store.cur(g).no ? Store.cur(g).no + '　' : '') + Store.guideName(g)]));
    let upErr = '';
    const body = () => (others.length ? UI.notice({ text: '這一站也在〈' + others.join('〉〈') + '〉裡。這條路線按「更新」後，那幾條路線也會一起換成新的內容。' }) : '') +
      field('站名', input({ id: 'sd-name', value: f.name, attrs: { maxlength: 40, 'data-autofocus': true } }), { id: 'sd-name', req: '必填' }) +
      '<div class="fieldrow mt-4">' + field('展區', input({ id: 'sd-zone', value: f.zone, attrs: { maxlength: 30 } }), { id: 'sd-zone' }) + field('對應的導覽內容', select({ id: 'sd-guide', value: f.guide, options: gOpts }), { id: 'sd-guide' }) + '</div>' +
      '<div class="mt-4">' + field('說明', textarea({ id: 'sd-text', value: f.text }), { id: 'sd-text' }) + '</div>' +
      '<div class="mt-4">' + UI.fileRow({ icon: 'image', title: '圖片', file: f.img, error: upErr, blank: '尚未上傳，JPG 或 PNG', actions: UI.filePick(f.img ? '更換圖片' : '上傳圖片', { sm: true, accept: 'image/*', act: 'sd-img' }) }) + '</div>' +
      (f.img ? '<div class="mt-4">' + field('圖片替代文字', input({ id: 'sd-alt', value: f.alt, hint: 1, attrs: { maxlength: 120 } }), { id: 'sd-alt', req: '路線上架必填', hint: '描述圖片裡有什麼，使用報讀軟體的觀眾會聽到這段文字。' }) + '</div>' : '') +
      '<p class="field__error hide mt-2" id="sd-err">' + icon('alert-circle', 'ic--sm') + '<span>請填寫站名</span></p>';
    const read = root => { ['name', 'zone', 'text', 'guide', 'alt'].forEach(k => { const el = root.querySelector('#sd-' + k); if (el) f[k] = el.value; }); };
    UI.dialog({ title: id ? '編輯站點' : '建立新站點', size: 'md', body: body(), foot: btn('取消', { act: 'dlg-close' }) + btn(id ? '儲存站點' : '建立並加入路線', { variant: 'primary', act: 'ok' }),
      onMount(root, c) { root.addEventListener('change', ev => { if (ev.target.type !== 'file') return; const file = ev.target.files[0]; ev.target.value = ''; if (!file) return; read(root);
        UI.readImage(file).then(m => { f.img = { mid: Store.addMedia(m), name: m.name, size: m.size }; upErr = ''; c.setBody(body()); }).catch(e2 => { upErr = e2.message; c.setBody(body()); }); }); },
      onAct(a, el, c) { if (a !== 'ok') return; read(c.root); if (!f.name.trim()) { c.root.querySelector('#sd-err').classList.remove('hide'); c.root.querySelector('#sd-name').setAttribute('aria-invalid', 'true'); c.root.querySelector('#sd-name').focus(); return; }
        const sid = id || Store.newStopId(), base = Store.stop(sid) || { floor: '2F' };
        const rec = { name: f.name.trim(), zone: f.zone.trim(), text: f.text, guide: f.guide, img: f.img, alt: f.img ? f.alt.trim() : '', floor: base.floor || '2F' };
        RT.d.stopData = RT.d.stopData || {}; RT.d.stopData[sid] = rec; c.close(); onSaved(Object.assign({ id: sid }, rec)); } });
  }
  function stopAdd() {
    const inRoute = new Set(RT.d.stops.map(x => x.id));
    const pool = st().stops.filter(x => !inRoute.has(x.id));
    let q = '', pick = '';
    const list = () => { const items = pool.filter(x => !q || x.name.includes(q) || (x.zone || '').includes(q));
      return items.length ? items.map(x => { const rs = Store.routesOfStop(x.id).map(r => Store.cur(r).name.zh); return '<label class="picklist__item"><input type="radio" name="sa-pick" value="' + x.id + '"' + (x.id === pick ? ' checked' : '') + '><span><b>' + esc(x.name) + '</b><small>' + esc((x.zone || '') + (rs.length ? '・也在 ' + rs.join('、') : '')) + '</small></span></label>'; }).join('') : '<p class="picklist__item muted">沒有符合的站點。</p>'; };
    UI.dialog({ title: '新增站點', size: 'md',
      body: '<p>從其他路線已經有的站點挑一個；同一站可以放在多條路線裡。</p><div class="row mt-3">' + UI.search({ id: 'sa-q', label: '搜尋站點', value: '', placeholder: '搜尋站名或展區' }) + '<span class="grow"></span>' + btn('建立新站點', { icon: 'plus', act: 'sa-new' }) + '</div><div class="picklist mt-3" id="sa-list" role="radiogroup" aria-label="現有的站點">' + list() + '</div>',
      foot: btn('取消', { act: 'dlg-close' }) + btn('加入路線', { variant: 'primary', act: 'ok' }),
      onMount(root) { root.addEventListener('input', ev => { if (ev.target.id === 'sa-q') { q = ev.target.value.trim(); root.querySelector('#sa-list').innerHTML = list(); } }); root.addEventListener('change', ev => { if (ev.target.name === 'sa-pick') pick = ev.target.value; }); },
      onAct(a, el, c) {
        if (a === 'sa-new') { c.close(); stopDialog(null, rec => { RT.d.stops.push({ id: rec.id, stay: 3 }); App.paint(true); RT.live(); UI.toast('已建立「' + rec.name + '」並加到第 ' + RT.d.stops.length + ' 站'); }); return; }
        if (a !== 'ok') return; if (!pick) { UI.toast('先選一個站點', { kind: 'error' }); return; }
        const x = Store.stop(pick), stay = Math.max(1, ...Store.routesOfStop(pick).map(r => (Store.cur(r).stops.find(s => s.id === pick) || {}).stay || 3));
        RT.d.stops.push({ id: pick, stay }); c.close(); App.paint(true); RT.live(); UI.toast('已把「' + x.name + '」加到第 ' + RT.d.stops.length + ' 站');
      } });
  }
  App.page('route', {
    route: /^routes\/([^/]+)$/, nav: 'routes',
    title: () => (RT.d ? RT.title() : '找不到主題路線'),
    enter(ctx) { RT.init(ctx.params[0]); },
    dirty: RT.dirty, leave: RT.leave,
    preview: () => { const rec = RT.id && st().routes.find(r => r.id === RT.id); return { go: 'route:' + RT.id, label: '主題路線', lang: RT.lang, unsaved: !rec, recs: rec ? [[rec, 'perm']] : [] }; },
    reveal(id, lang) { const want = lang || (/-(en|ja|ko)$/.exec(id || '') || [])[1] || (/^r-\w+-zh$/.test(id || '') ? 'zh' : ''); if (want && want !== RT.lang) { RT.lang = want; App.paint(true); } },
    render() {
      if (!RT.d) return '<div class="page page--narrow"><div class="card">' + UI.empty({ icon: 'search', title: '找不到這條路線', desc: '它可能已經被刪除。', action: '<a class="btn" href="#/routes">回到主題路線</a>' }) + '</div></div>';
      if (!Store.can('view', 'perm')) { App.setDenied(true); return App.noAccess('這條路線'); }
      if (!RT.id && RT.ro()) { App.setDenied(true); return App.noAccess('新增路線'); }
      return RT.page(routeBody() + (RT.id && Store.can('delete', 'perm') ? '<div class="row mt-5">' + btn('刪除這條路線', { variant: 'danger', icon: 'trash', act: 'rt-delete' }) + '</div>' : ''));
    },
    onField(path, v) {
      if (/^stops\.\d+\.stay$/.test(path)) v = v === '' ? 0 : Math.max(0, Math.min(60, Math.round(+v) || 0));
      PX.setPath(RT.d, path, v); ML.touch(RT.d, path, R_FIELDS); RT.live();
    },
    files: { 'rt-card'(f) { UI.readImage(f).then(m => { RT.d.card = { mid: Store.addMedia(m), name: m.name, size: m.size }; RT.upErr.card = ''; App.paint(true); RT.live(); }).catch(e => { RT.upErr.card = e.message; App.paint(true); }); } },
    acts: Object.assign({}, RT.acts, {
      rlang(el) { RT.lang = el.dataset.k; App.paint(true); const t = document.getElementById('tab-rlang-' + RT.lang); if (t) t.focus(); },
      'r-ai'() { const me = RT.d; KIT.mlAi(RT.d, RT.lang, R_FIELDS, b => { if (RT.d !== me) return; RT.busy = b; if (App.ctx.id === 'route') { App.paint(true); RT.live(); } }, () => { if (RT.d === me && App.ctx.id === 'route') { App.paint(true); RT.live(); } }); },
      'r-review'() { ML.review(RT.d, RT.lang); App.paint(true); RT.live(); UI.toast(langName(RT.lang) + ' 已標為已審核，存檔後生效'); },
      'stop-add'() { stopAdd(); },
      'stop-edit'(el) { stopDialog(el.dataset.id, rec => { App.paint(true); RT.live(); UI.toast('站點「' + rec.name + '」已改好，存草稿後保留；' + PX.goLive(RT.rec() && RT.rec().status === 'published' ? { liveV: 1 } : null, RT.canGo())); }); },
      async publish() {
        const shared = Object.keys(RT.d.stopData || {}).filter(id => Store.stop(id)).map(id => [stopName(id), Store.routesOfStop(id).filter(r => r.id !== RT.id).map(r => Store.cur(r).name.zh)]).filter(x => x[1].length);
        if (shared.length && RT.checks().ready) {
          const ok = await UI.confirm({ title: '站點的修改也會影響其他路線', ok: RT.rec() && RT.rec().status === 'published' ? '更新' : '上架',
            body: '<p>這幾站也在其他路線裡，按下去之後那幾條路線會一起換成新的站點內容：</p><ul class="bullets">' + shared.map(([n, rs]) => '<li>' + esc(n) + '：' + esc(rs.map(x => '〈' + x + '〉').join('')) + '</li>').join('') + '</ul>' });
          if (!ok) return;
        }
        RT.save('publish');
      },
      'stop-move'(el) { const s = RT.d.stops, i = s.findIndex(x => x.id === el.dataset.id), j = i + +el.dataset.dir; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; App.paint(true); RT.live(); refocusMove('stop-move', el.dataset.id, +el.dataset.dir); },
      'stop-remove'(el) { const n = stopName(el.dataset.id); RT.d.stops = RT.d.stops.filter(x => x.id !== el.dataset.id); App.paint(true); RT.live(); UI.toast('已把「' + n + '」從這條路線移除，存檔後生效'); },
      /* 站點是多條路線共用的，位置套用就生效 */
      async 'stop-pin'(el) {
        const id = el.dataset.id, cur = Store.pin(id), p = await pinEdit({ id, title: stopName(id), ro: RT.ro(), value: cur, note: '套用後前臺立即更新' }); if (p === undefined) return;
        Store.setPin(id, p, '路線站點', stopName(id)); App.paint(true); RT.live(); UI.toast(p ? '地圖位置已' + (cur ? '更新' : '設定') : '地圖位置已清除');
      },
      async 'rt-delete'() {
        const name = RT.title(), ok = await UI.confirm({ title: '刪除「' + name + '」？', ok: '刪除', danger: true, body: '<p>這條路線和所有版本都會刪除，無法復原。站點本身會保留。</p><p>只是暫時不給觀眾看的話，改用「下架」。</p>' });
        if (!ok) return; Store.deleteItem('routes', RT.id); RT.d = null; App.go('routes', { force: true }); UI.toast('已刪除「' + name + '」');
      },
    }),
  });

  /* =====================================================================
     導覽點位（F5）：總覽地圖＋清單
     ===================================================================== */
  const PV = { floor: '2F', kinds: { guide: true, sign: true, stop: true }, tbd: false, q: '', sel: '', val: null, clear: false };
  const KIND = { guide: '導覽內容', sign: '手語影片', stop: '路線站點' };
  function pinItems() {
    const out = [];
    Store.exhibitsVisible().forEach(e => Store.guidesOf(e.id).forEach(g => { const s = Store.cur(g), p = Store.pin(g.id), fl = Store.guidePlace(g.ex, s).floor;
      out.push({ id: g.id, kind: 'guide', name: Store.guideName(g), sub: e.feed.name + (s.no ? '・' + s.no : ''), floor: p ? p.floor : fl, p, tbd: !p, rec: g, ex: g.ex, to: '#/guides/' + g.id, defFloor: fl }); }));
    Store.itemsOf('signs').forEach(r => { const s = Store.cur(r); if (!exVisible(s.ex)) return; const p = Store.pin(r.id);
      out.push({ id: r.id, kind: 'sign', name: Store.itemName('signs', r), sub: '手語影片・' + signUnit(s), floor: p ? p.floor : '2F', p, tbd: Store.pinTbd(r.id), rec: r, ex: s.ex, to: '#/signs/' + r.id, defFloor: '2F' }); });
    if (exVisible('perm')) {
      const used = {}; Store.itemsOf('routes').forEach(r => Store.cur(r).stops.forEach(x => { (used[x.id] = used[x.id] || []).push(r); }));
      st().stops.forEach(sp => { const rs = used[sp.id] || [], p = Store.pin(sp.id);
        out.push({ id: sp.id, kind: 'stop', name: sp.name, sub: rs.length ? '路線站點・' + rs.map(r => Store.cur(r).name.zh).join('、') : '路線站點・沒有放在路線裡', floor: p ? p.floor : sp.floor || '2F', p, tbd: !p, ex: 'perm', to: rs.length ? '#/routes/' + rs[0].id : '#/routes', defFloor: sp.floor || '2F' }); });
    }
    return out;
  }
  function pinsList(items) {
    const q = PV.q.trim();
    const list = items.filter(x => x.floor === PV.floor && PV.kinds[x.kind] && (!PV.tbd || x.tbd) && (!q || x.name.includes(q) || x.sub.includes(q)))
      .sort((a, b) => (b.tbd - a.tbd) || a.name.localeCompare(b.name, 'zh-Hant'));
    return list;
  }
  /* 選取的那一筆直接在這一頁的地圖上改：PV.val 是還沒套用的新位置 */
  const pvSel = items => (items || pinItems()).find(x => x.id === PV.sel);
  const pvCan = it => !!it && Store.can('edit', it.ex);
  const pvPos = it => PV.val || it.p;
  const pvText = p => (p ? st().maps[p.floor].name + '（' + Math.round(p.x) + ', ' + Math.round(p.y) + '）' : '還沒有位置');
  /* 導覽內容與手語影片：存成草稿；路線站點（沒有 rec）：套用就生效 */
  const pvNow = sel => esc(pvText(pvPos(sel))) + ' ' + (PV.val ? tag('還沒儲存', 'warn') : pinTag(sel.id));
  const pvReady = sel => !!PV.val || !!(sel.p && sel.tbd);
  const pvLabel = sel => (!PV.val && sel.tbd && sel.p ? '確認位置' : sel.rec ? '存草稿' : '套用位置');
  function pvBtns(sel) {
    const q = a => document.querySelector('#pv-detail [data-act="' + a + '"]'), a = q('pv-apply'); a.disabled = !pvReady(sel); a.querySelector('span').textContent = pvLabel(sel);
    q('pv-undo').classList.toggle('hide', !PV.val); q('pv-clear').classList.toggle('hide', !sel.p || !!PV.val);
  }
  function pinsMap(items) {
    const sel = items.find(x => x.id === PV.sel), can = pvCan(sel), pos = sel && pvPos(sel);
    const pins = items.filter(x => x.floor === PV.floor && x.p && !(can && x.id === PV.sel) && PV.kinds[x.kind] && (!PV.tbd || x.tbd)).map(x => ({ id: x.id, x: x.p.x, y: x.p.y, kind: x.kind, tbd: x.tbd, label: KIND[x.kind] + '：' + x.name }));
    return UI.mapView(st().maps[PV.floor], pins, { over: planOver(PV.floor, { first: sel && sel.ex }), sel: PV.sel, act: 'pv-sel', edit: can ? { name: sel.name, at: pos && pos.floor === PV.floor ? pos : null } : null });
  }
  const pvLive = it => { const can = Store.canGo(it.rec, it.ex); return (can ? '到編輯頁' : '') + PX.goLive(it.rec, can); };
  function pinsDetail(sel) {
    if (!sel) return '';
    const can = pvCan(sel), p = pvPos(sel), m = st().maps[PV.floor], here = p && p.floor === PV.floor;
    return '<section class="card" id="pv-detail"><div class="card__head"><h2 class="card__title">' + esc(sel.name) + '</h2>' + tag(KIND[sel.kind], 'brand', null) + '<span class="card__grow"></span>' + btn('取消選取', { variant: 'ghost', sm: true, icon: 'x', iconOnly: true, act: 'pv-close' }) + '</div><div class="card__body"><div class="stack stack--sm">' +
      '<p class="small muted">' + esc(sel.sub) + '</p><p class="strong" id="pv-now" role="status">' + pvNow(sel) + '</p>' +
      (can ? '<p class="small muted">' + (here ? '拖曳地圖上的圓點，或點一下要放的地方。圓點也能用方向鍵移動，按住 Shift 一次移動比較多。' : '點一下左邊的地圖，把位置' + (p ? '改到' : '放在') + esc(m.name) + '。要放到其他樓層，先在上面切換。') + '</p>' +
        '<div class="fieldrow">' + UI.field('X', UI.input({ id: 'pv-x', type: 'number', value: here ? Math.round(p.x) : '', attrs: { min: 0, max: m.w, inputmode: 'numeric', 'data-input': 'pv-xy', 'data-change': 'pv-xy-end' } }), { id: 'pv-x' }) + UI.field('Y', UI.input({ id: 'pv-y', type: 'number', value: here ? Math.round(p.y) : '', attrs: { min: 0, max: m.h, inputmode: 'numeric', 'data-input': 'pv-xy', 'data-change': 'pv-xy-end' } }), { id: 'pv-y' }) + '</div>' +
        '<div class="row">' + btn(pvLabel(sel), { variant: 'primary', icon: 'check', act: 'pv-apply', disabled: !pvReady(sel) }) + btn('復原', { act: 'pv-undo', cls: PV.val ? '' : 'hide' }) + btn('清除位置', { variant: 'ghost', act: 'pv-clear', cls: sel.p && !PV.val ? '' : 'hide' }) + '</div><p class="small muted">' + (sel.rec ? '位置會存成草稿，' + pvLive(sel) + '。' : '站點是多條路線共用的，套用後前臺立即更新。') + '</p>' : '') +
      '<div class="row">' + (can ? btn('放大地圖編輯', { variant: 'ghost', icon: 'search', act: 'pv-edit', data: { id: sel.id } }) : '') + '<a class="btn btn--ghost" href="' + sel.to + '">' + icon('edit') + '<span>' + (can ? '前往編輯頁' : '前往內容頁') + '</span></a></div></div></div></section>';
  }
  function pinsSide(items, list) {
    const detail = pinsDetail(items.find(x => x.id === PV.sel));
    const rows = list.length ? list.map(x => '<tr' + (x.id === PV.sel ? ' class="is-selected"' : '') + ' id="pv-row-' + x.id + '"><td><button type="button" class="linkbtn table__name" data-act="pv-sel" data-id="' + x.id + '">' + esc(x.name) + '</button><p class="table__sub">' + esc(KIND[x.kind] + '・' + x.sub.replace(/^[^・]*・/, '')) + '</p></td><td><div class="tags">' + pinTag(x.id) + '</div></td></tr>').join('')
      : '<tr class="table__empty"><td colspan="2">這一層沒有符合條件的項目。</td></tr>';
    return detail + '<section class="card"><div class="card__head"><h2 class="card__title">清單</h2><span class="card__meta">' + list.length + ' 筆・位置待確認排在前面</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">' + esc(st().maps[PV.floor].name) + ' 的位置</caption><thead><tr><th scope="col">項目</th><th scope="col">位置</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></section>';
  }
  function pvMove(p) { const m = st().maps[PV.floor], c = (v, max) => Math.max(0, Math.min(max, Math.round(v))); PV.val = { floor: PV.floor, x: c(p.x, m.w), y: c(p.y, m.h) }; }
  function pvSave(it, p) {
    PV.val = null;
    if (!it.rec) { Store.setPin(it.id, p, KIND[it.kind], it.name); UI.toast(p ? '地圖位置已' + (it.p ? '更新' : '設定') : '地圖位置已清除'); return; }
    const at = () => (it.kind === 'guide' ? Store.guidePlace(it.ex, Store.cur(it.rec)).floor : ''), f = at(); Store.savePin(it.id, p, signDiff); const nf = at();
    UI.toast((p ? '位置' : '清除位置') + '已存成草稿' + (nf !== f ? '，樓層也改成 ' + nf : '') + '，' + pvLive(it));
  }
  /* 有還沒套用的位置時先問；回傳 true＝可以離開 */
  async function pvLeave() {
    if (!PV.val) return true;
    const it = pvSel(), ok = await UI.confirm({ title: '位置還沒儲存', body: '<p>「' + esc(it ? it.name : '') + '」移動過的位置還沒儲存，離開就會回到原本的位置。</p>', ok: '不儲存', cancel: '繼續編輯' });
    if (ok) PV.val = null; return ok;
  }
  /* 頁內地圖：點一下放位置、拖曳圓點、方向鍵微調 */
  (function () {
    const stage = e => (App.ctx.id === 'pins' && e.target.closest ? e.target.closest('#pv-map .mapview.is-edit') : null);
    const at = (e, el) => { const r = el.querySelector('img').getBoundingClientRect(), m = st().maps[PV.floor]; return { x: (e.clientX - r.left) / r.width * m.w, y: (e.clientY - r.top) / r.height * m.h }; };
    const done = () => { App.paint(true); const p = document.querySelector('#pv-map .pin--current'); if (p) p.focus({ preventScroll: true }); };
    let drag = null, moved = false;
    document.addEventListener('pointerdown', e => { moved = false; const s = stage(e); if (!s || e.button || !e.target.closest('.pin--current')) return; drag = s; s.setPointerCapture(e.pointerId); });
    document.addEventListener('pointermove', e => {
      if (!drag) return; if (!drag.isConnected) { drag = null; return; }
      const m = st().maps[PV.floor], p = drag.querySelector('.pin--current'); moved = true; pvMove(at(e, drag)); p.style.setProperty('--x', PV.val.x / m.w * 100); p.style.setProperty('--y', PV.val.y / m.h * 100);
    });
    const end = () => { if (!drag) return; drag = null; if (moved) done(); };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    document.addEventListener('click', e => { const s = stage(e); if (moved) { moved = false; return; } if (!s || e.target.closest('.pin--current,.mpin')) return; pvMove(at(e, s)); done(); });
    document.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], s = d && stage(e); if (!s || !e.target.closest('.pin--current')) return;
      const p = pvPos(pvSel()), k = e.shiftKey ? 20 : 4; e.preventDefault(); pvMove({ x: p.x + d[0] * k, y: p.y + d[1] * k }); done();
    });
  })();
  App.page('pins', {
    route: /^pins$/, nav: 'pins',
    exit() { PV.val = null; },
    dirty: () => !!PV.val, leave: cb => pvLeave().then(cb),
    enter(ctx) {
      PV.val = null; const items = pinItems();
      if (ctx.query.sel) { const it = items.find(x => x.id === ctx.query.sel); if (it) { PV.sel = it.id; PV.floor = it.floor; return; } }
      /* 目前這一層沒有這個身分看得到的資料：換到第一個有資料的樓層 */
      if (!items.some(x => x.floor === PV.floor)) { const f = ['2F', '4F', '1F', 'site'].find(k => items.some(x => x.floor === k)); if (f) { PV.floor = f; PV.sel = ''; } }
    },
    preview: () => ({ go: /^[124]F$/.test(PV.floor) ? 'map:' + PV.floor : 'home:map', label: '地圖・' + st().maps[PV.floor].name }),
    render() {
      const items = pinItems(), list = pinsList(items), onFloor = items.filter(x => x.floor === PV.floor);
      const n = k => onFloor.filter(x => x.kind === k).length, tbdN = onFloor.filter(x => PV.kinds[x.kind] && x.tbd).length;
      const otherTbd = items.filter(x => x.floor !== PV.floor && PV.kinds[x.kind] && x.tbd).length;
      return '<div class="page">' + listHead('地圖與點位', '導覽點位') +
        '<div class="toolbar">' + seg('pv-floor', ['site', '1F', '2F', '4F'].map(f => [f, st().maps[f].name + '（' + items.filter(x => x.floor === f).length + '）']), PV.floor, { label: '樓層', act: 'pv-floor' }) +
        '<span class="toolbar__grow"></span>' + UI.search({ id: 'pv-q', label: '搜尋位置', value: PV.q, placeholder: '搜尋名稱', act: 'pv-q' }) +
        '<div class="row toolbar__line"><div class="row" role="group" aria-label="依類型篩選">' + Object.keys(KIND).map(k => chip(KIND[k], PV.kinds[k], { act: 'pv-kind', data: { k }, n: n(k) })).join('') + '</div>' +
        chip('只看位置待確認', PV.tbd, { act: 'pv-tbd', n: tbdN }) + '</div></div>' +
        (tbdN || otherTbd ? UI.notice({ kind: 'warn', text: (tbdN ? '這一層有 ' + tbdN + ' 筆位置待確認' + (otherTbd ? '，其他樓層還有 ' + otherTbd + ' 筆' : '') + '。' + (items.some(pvCan) ? '在清單選一筆，直接在地圖上放好位置。' : '') : '這一層的位置都確認了，其他樓層還有 ' + otherTbd + ' 筆位置待確認。') }) : '') +
        '<div class="split"><div class="split__sticky stack stack--sm"><div id="pv-map">' + pinsMap(items) + '</div>' +
        UI.legend([['guide', '導覽內容'], ['sign', '手語影片'], ['stop', '路線站點'], ['guide', '位置待確認（暫定位置）', true]]) + (planOver(PV.floor) !== planOver(PV.floor, { mode: 'live' }) ? '<p class="small muted">圖上的展櫃平面圖是草稿，還沒更新到前臺。</p>' : '') + '</div>' +
        '<div id="pv-side">' + pinsSide(items, list) + '</div></div></div>';
    },
    acts: {
      /* 換樓層時留著選取的那一筆，才能把它放到別的樓層；唯讀身分照舊取消選取 */
      'pv-floor'(el) { PV.floor = el.value; if (!pvCan(pvSel())) PV.sel = ''; App.paint(true); },
      'pv-kind'(el) { PV.kinds[el.dataset.k] = !PV.kinds[el.dataset.k]; App.paint(true); },
      'pv-tbd'() { PV.tbd = !PV.tbd; App.paint(true); },
      'pv-q'(el) { PV.q = el.value; const items = pinItems(); App.patch('pv-side', pinsSide(items, pinsList(items))); },
      async 'pv-sel'(el) {
        const id = el.dataset.id, onMap = el.classList.contains('mpin'); if (id !== PV.sel && !(await pvLeave())) return;
        const it = pinItems().find(x => x.id === id); if (!it) return;
        PV.sel = PV.sel === id && onMap ? '' : id; if (PV.sel) PV.floor = it.floor; App.paint(true);
        const r = document.getElementById('pv-row-' + PV.sel); if (r && onMap) r.scrollIntoView({ block: 'nearest' });
        const d = document.querySelector('#pv-map .pin--current') || document.getElementById('pv-x') || document.querySelector('#pv-detail a'); if (d && PV.sel) d.focus({ preventScroll: true });
      },
      async 'pv-close'() { if (!(await pvLeave())) return; const id = PV.sel; PV.sel = ''; App.paint(true); const b = document.querySelector('#pv-row-' + id + ' button'); (b || document.getElementById('pv-q')).focus({ preventScroll: true }); },
      /* 打字時只更新圓點、文字與按鈕，不重畫欄位：按 Tab 或直接按「套用位置」才不會落空 */
      'pv-xy'() {
        const x = document.getElementById('pv-x').value, y = document.getElementById('pv-y').value; if (x === '' || y === '' || !isFinite(+x) || !isFinite(+y)) return;
        pvMove({ x: +x, y: +y }); const items = pinItems(), sel = pvSel(items); App.patch('pv-map', pinsMap(items)); App.patch('pv-now', pvNow(sel)); pvBtns(sel);
      },
      /* 離開欄位時，把超出圖面的數字改成實際採用的 */
      'pv-xy-end'() { if (PV.val) { document.getElementById('pv-x').value = PV.val.x; document.getElementById('pv-y').value = PV.val.y; } },
      'pv-apply'() { const it = pvSel(); if (!pvCan(it)) return; pvSave(it, PV.val || it.p); App.paint(true); const f = document.querySelector('#pv-map .pin--current'); if (f) f.focus({ preventScroll: true }); },
      'pv-undo'() { PV.val = null; const it = pvSel(); if (it && it.p) PV.floor = it.p.floor; App.paint(true); const f = document.querySelector('#pv-map .pin--current') || document.getElementById('pv-x'); if (f) f.focus({ preventScroll: true }); },
      async 'pv-clear'() {
        const it = pvSel(); if (!pvCan(it)) return;
        if (!(await UI.confirm({ title: '清除「' + it.name + '」的位置？', body: it.rec ? '<p>會存成草稿，' + pvLive(it) + '。上線後，觀眾在地圖上就看不到這一筆。</p>' : '<p>前臺地圖會馬上看不到這一筆。之後可以再放回來。</p>', ok: '清除位置', danger: true }))) return;
        pvSave(it, null); App.paint(true); const f = document.getElementById('pv-x'); if (f) f.focus({ preventScroll: true });
      },
      async 'pv-edit'(el) {
        const it = pinItems().find(x => x.id === el.dataset.id); if (!it) return;
        const p = await pinEdit({ id: it.id, ex: it.ex, title: it.name, ro: !pvCan(it), floor: PV.floor, value: pvPos(it), note: it.rec ? '套用後存成草稿' : '套用後前臺立即更新' });
        if (p === undefined) return; pvSave(it, p); if (p) PV.floor = p.floor; App.paint(true);
        const b = document.querySelector('#pv-detail [data-act="pv-edit"]'); if (b) b.focus();
      },
    },
  });
})();
