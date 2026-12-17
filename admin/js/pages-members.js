/* 會員與回饋：會員、展覽評論審核、意見回饋；以及展覽編輯頁的批次匯入匯出。
   評論與回饋是觀眾送來的資料，後臺只改狀態，不改內容；每次改狀態都記異動紀錄。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, select, toggle, chip } = UI;
  const { listHead } = KIT;
  const st = () => Store.state;
  const exName = id => (Store.exhibit(id) || { feed: { name: '' } }).feed.name;
  const roNote = () => (Store.can('edit') ? '' : UI.notice({ text: '目前的身分是「' + Store.ROLES[Store.role()].name + '」，只能查看。需要處理請洽系統管理員 ' + Store.adminContact() + '。' }));
  /* 從待處理點進來（?id=）：把那一列標出來、捲到畫面中間、焦點放在第一個動作 */
  function revealRow(id) {
    setTimeout(() => {
      const r = document.getElementById('row-' + id); if (!r) return;
      r.scrollIntoView({ block: 'center' });
      const b = r.querySelector('button:not([disabled]),a'); if (b) b.focus({ preventScroll: true });
    }, 80);
  }

  /* =====================================================================
     會員
     ===================================================================== */
  /* Email 遮罩：檢視者看到的與匯出的都遮起來，寫法和會員頁一致（前 4 個字＋＊＊＊） */
  const showEmail = e => (!e ? '' : Store.role() === 'viewer' ? e.replace(/^([^@]{1,4})[^@]*(@.*)$/, '$1＊＊＊$2') : e);
  const METHOD = { google: 'Google', apple: 'Apple', line: 'LINE', email: 'Email' };
  const MB = { q: '', method: '', status: '' };
  function mbRows() {
    const q = MB.q.trim().toLowerCase();
    const list = st().members.filter(m => (!q || m.who.toLowerCase().includes(q)) && (!MB.method || m.method === MB.method) && (!MB.status || (MB.status === 'on' ? m.active : !m.active)));
    return list.length ? list.map(m => '<tr id="row-' + m.id + '"' + (m.active ? '' : ' class="is-disabled"') + '><td><button type="button" class="linkbtn table__name" data-act="mb-open" data-id="' + m.id + '">' + esc(m.who) + '</button><p class="table__sub">加入 ' + esc(m.joined.replace(/-/g, '/')) + '</p></td>' +
      '<td class="nowrap">' + esc(METHOD[m.method]) + '</td><td class="table__num">' + m.fav.length + '</td><td class="table__num">' + m.hist.length + '</td><td class="table__num">' + m.notes.length + '</td>' +
      '<td class="table__num">' + UI.fmtShort(m.last) + '</td><td>' + (m.active ? tag('使用中', 'ok') : tag('停用', 'outline')) + '</td>' +
      '<td class="table__act">' + btn('查看 ' + m.who, { variant: 'ghost', sm: true, act: 'mb-open', data: { id: m.id } }).replace('<span>查看 ' + esc(m.who) + '</span>', '<span>查看</span>') + '</td></tr>').join('')
      : '<tr class="table__empty"><td colspan="8">沒有符合條件的會員。</td></tr>';
  }
  function memberDrawer(id) {
    const m = st().members.find(x => x.id === id), ro = !Store.can('edit');
    const gname = gid => { const g = Store.guide(gid); return g ? Store.guideName(g) + '・' + exName(g.ex) : '已刪除的導覽內容'; };
    const list = (title, items, empty) => '<section class="stack stack--sm mt-5"><h3 class="field__label">' + esc(title) + '</h3>' + (items.length ? items.join('') : '<p class="small muted">' + esc(empty) + '</p>') + '</section>';
    const body = () => '<p class="strong">' + esc(m.who) + '</p><p class="small muted">' + esc(METHOD[m.method]) + ' 登入・加入 ' + esc(m.joined.replace(/-/g, '/')) + '・最後使用 ' + UI.fmtTime(m.last) + '</p>' +
      '<p class="mt-3">' + (m.active ? tag('使用中', 'ok') : tag('停用', 'outline')) + '</p>' +
      list('收藏', m.fav.map(g => UI.fileRow({ icon: 'audio', title: gname(g).split('・')[0], file: { name: gname(g).split('・')[1] || '' } })), '沒有收藏。') +
      list('導覽歷程與續聽進度', m.hist.map(([g, p]) => UI.fileRow({ icon: 'history', title: gname(g).split('・')[0], file: { name: p >= 100 ? '聽完' : '聽到 ' + p + '%' } })), '還沒有聽過導覽。') +
      list('筆記', m.notes.map(t => '<p class="reftext">' + esc(t) + '</p>'), '沒有筆記。') +
      '<p class="small muted mt-5">Email 只顯示部分；密碼與登入憑證不會出現在後臺。</p>' +
      (ro ? '' : '<div class="row mt-4">' + btn(m.active ? '停用這個會員' : '恢復這個會員', { variant: m.active ? 'danger' : '', act: 'mb-active' }) + '</div>');
    UI.dialog({ title: '會員資料', drawer: true, body: body(),
      async onAct(a, el, c) {
        if (a !== 'mb-active') return;
        const on = !m.active, ok = await UI.confirm({ title: on ? '恢復這個會員？' : '停用這個會員？', ok: on ? '恢復' : '停用', danger: !on, body: on ? '<p>恢復後可以再登入，收藏與歷程都還在。</p>' : '<p>停用後這個會員不能登入，也不能再寫評論。</p><p>收藏、歷程與筆記都會保留，之後可以恢復。</p>' });
        if (!ok) return; Store.setMemberActive(m.id, on); c.setBody(body()); App.paint(true); UI.toast(on ? '已恢復這個會員' : '已停用這個會員，資料都保留著');
      } });
  }
  App.page('members', {
    route: /^members$/, nav: 'members',
    enter(ctx) { if (ctx.query.id) setTimeout(() => memberDrawer(ctx.query.id), 60); },
    render() {
      const ro = !Store.can('edit'), lm = st().loginMethods, n = st().members.length;
      return '<div class="page">' + listHead('會員與回饋', '會員') + roNote() +
        '<section class="card"><div class="card__head"><h2 class="card__title">登入方式</h2><span class="card__meta">切換後馬上生效；前臺登入頁只顯示打開的方式</span></div><div class="card__body"><div class="row">' +
        Object.keys(METHOD).map(k => toggle(METHOD[k], lm[k], { id: 'lm-' + k, act: 'lm-toggle', data: { k }, disabled: ro })).join('') + '</div></div></section>' +
        '<div class="toolbar mt-4">' + UI.search({ id: 'mb-q', label: '搜尋會員', value: MB.q, placeholder: '搜尋 Email 或名稱', act: 'mb-q' }) +
        select({ id: 'mb-method', label: '登入方式', value: MB.method, act: 'mb-f', options: [['', '全部登入方式']].concat(Object.keys(METHOD).map(k => [k, METHOD[k]])) }) +
        select({ id: 'mb-status', label: '狀態', value: MB.status, act: 'mb-f', options: [['', '全部狀態'], ['on', '使用中'], ['off', '停用']] }) + '<span class="toolbar__grow"></span><span class="small muted">共 ' + n + ' 位會員</span></div>' +
        '<div class="card"><div class="tablewrap"><table class="table"><caption class="sr-only">會員</caption><thead><tr><th scope="col" class="table__grow">會員</th><th scope="col">登入方式</th><th scope="col">收藏</th><th scope="col">歷程</th><th scope="col">筆記</th><th scope="col">最後使用</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody id="mb-body">' + mbRows() + '</tbody></table></div></div></div>';
    },
    acts: {
      'mb-q'(el) { MB.q = el.value; App.patch('mb-body', mbRows()); },
      'mb-f'(el) { MB[el.id.replace('mb-', '')] = el.value; App.paint(true); },
      'mb-open'(el) { memberDrawer(el.dataset.id); },
      'lm-toggle'(el) {
        const k = el.dataset.k, b = st().loginMethods, next = Object.assign({}, b, { [k]: !b[k] });
        if (!Object.values(next).some(Boolean)) { UI.toast('至少要留一種登入方式', { kind: 'error' }); return; }
        Store.setLoginMethods(next, [{ label: METHOD[k] + ' 登入', before: b[k] ? '開啟' : '關閉', after: next[k] ? '開啟' : '關閉' }]);
        App.paint(true); const t = document.getElementById('lm-' + k); if (t) t.focus(); UI.toast(METHOD[k] + ' 登入已' + (next[k] ? '開啟' : '關閉'));
      },
    },
  });

  /* =====================================================================
     展覽評論審核（F13）
     ===================================================================== */
  const RVS = { tab: 'pending', ex: '', target: '' };
  const REASONS = ['不當言論', '廣告或垃圾訊息', '與展覽無關', '含個人資料', '其他'];
  const rvSort = (a, b) => (a.date < b.date ? 1 : -1);
  function rvRows() {
    const ro = !Store.can('edit'), list = st().reviews.filter(r => r.status === RVS.tab && (!RVS.ex || r.ex === RVS.ex)).sort(rvSort);
    if (!list.length) return '<tr class="table__empty"><td colspan="4">' + { pending: '沒有待審的評論。', public: '還沒有通過的評論。', hidden: '沒有設為不公開的評論。' }[RVS.tab] + '</td></tr>';
    return list.map(r => '<tr id="row-' + r.id + '"' + (r.id === RVS.target ? ' class="is-target"' : '') + '><td>' + UI.stars(r.stars) + '<p class="prose mt-2">' + esc(r.text) + '</p><p class="table__sub mt-2">' + esc(r.who) + '・' + esc(r.date) + (r.status === 'hidden' && r.reason ? '・' + esc(r.reason) : '') + '</p></td>' +
      '<td>' + esc(exName(r.ex)) + '</td><td>' + tag(Store.RV[r.status], r.status === 'pending' ? 'warn' : r.status === 'public' ? 'ok' : 'outline') + '</td>' +
      '<td class="table__act">' + (ro ? '' : r.status === 'pending' ? btn('通過', { sm: true, icon: 'check', act: 'rv-ok', data: { id: r.id }, attrs: { 'aria-label': '通過 ' + r.who + ' 的評論' } }) + btn('設為不公開', { variant: 'ghost', sm: true, act: 'rv-hide', data: { id: r.id }, attrs: { 'aria-label': '把 ' + r.who + ' 的評論設為不公開' } })
        : r.status === 'public' ? btn('設為不公開', { variant: 'ghost', sm: true, act: 'rv-hide', data: { id: r.id }, attrs: { 'aria-label': '把 ' + r.who + ' 的評論設為不公開' } }) : btn('重新公開', { variant: 'ghost', sm: true, act: 'rv-ok', data: { id: r.id }, attrs: { 'aria-label': '重新公開 ' + r.who + ' 的評論' } })) + '</td></tr>').join('');
  }
  function hideDialog(r, done) {
    let pick = REASONS[0];
    UI.dialog({ title: '把這則評論設為不公開？', body: '<p class="prose">' + esc(r.text) + '</p><p class="small muted mt-2">' + esc(r.who) + '・' + esc(exName(r.ex)) + '</p>' +
      '<p class="field__label mt-4" id="rh-l">原因</p><div class="picklist mt-2" role="radiogroup" aria-labelledby="rh-l">' + REASONS.map((x, i) => '<label class="picklist__item"><input type="radio" name="rh" value="' + esc(x) + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + esc(x) + '</b></span></label>').join('') + '</div>' +
      '<p class="small muted mt-3">觀眾看不到這則評論，寫評論的人會看到「未公開」。之後可以在「不公開」分頁重新公開。</p>',
      foot: btn('取消', { act: 'dlg-close' }) + btn('設為不公開', { variant: 'primary', act: 'ok' }),
      onMount(root) { root.addEventListener('change', e => { if (e.target.name === 'rh') pick = e.target.value; }); },
      onAct(a, el, c) { if (a !== 'ok') return; c.close(); done(pick); } });
  }
  App.page('reviews', {
    route: /^reviews$/, nav: 'reviews',
    enter(ctx) { RVS.target = ctx.query.id || ''; const r = RVS.target && st().reviews.find(x => x.id === RVS.target); if (r) { RVS.tab = r.status; RVS.ex = ''; revealRow(r.id); } },
    preview: () => (RVS.ex ? { go: 'ex:' + RVS.ex, label: exName(RVS.ex) } : { label: '首頁' }),
    render() {
      const n = k => st().reviews.filter(r => r.status === k && (!RVS.ex || r.ex === RVS.ex)).length;
      return '<div class="page">' + listHead('會員與回饋', '展覽評論審核') + roNote() +
        UI.tabs([{ k: 'pending', label: '待審', extra: tag(String(n('pending')), n('pending') ? 'warn' : 'outline', null) }, { k: 'public', label: '已通過', extra: tag(String(n('public')), 'outline', null) }, { k: 'hidden', label: '不公開', extra: tag(String(n('hidden')), 'outline', null) }], RVS.tab, 'rvtab', { label: '評論狀態' }) +
        '<div class="toolbar">' + select({ id: 'rv-ex', label: '展覽', value: RVS.ex, act: 'rv-ex', options: [['', '全部展覽']].concat(st().exhibits.map(e => [e.id, e.feed.name])) }) + '<span class="toolbar__grow"></span><span class="small muted">通過之後，觀眾在展覽頁的「觀眾評論」看得到</span></div>' +
        '<div class="card" role="tabpanel" aria-labelledby="tab-rvtab-' + RVS.tab + '"><div class="tablewrap"><table class="table"><caption class="sr-only">評論</caption><thead><tr><th scope="col" class="table__grow">評論</th><th scope="col">展覽</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' + rvRows() + '</tbody></table></div></div></div>';
    },
    acts: {
      rvtab(el) { RVS.tab = el.dataset.k; RVS.target = ''; App.paint(true); const t = document.getElementById('tab-rvtab-' + RVS.tab); if (t) t.focus(); },
      'rv-ex'(el) { RVS.ex = el.value; App.paint(true); },
      'rv-ok'(el) { const r = st().reviews.find(x => x.id === el.dataset.id), was = r.status; Store.setReview(r.id, 'public'); App.paint(true); UI.toast(was === 'pending' ? '已通過，觀眾現在看得到這則評論' : '已重新公開', { action: { label: '復原', fn: () => { Store.setReview(r.id, was); App.paint(true); } } }); const t = document.getElementById('tab-rvtab-' + RVS.tab); if (t) t.focus(); },
      'rv-hide'(el) { const r = st().reviews.find(x => x.id === el.dataset.id); hideDialog(r, reason => { Store.setReview(r.id, 'hidden', reason); App.paint(true); UI.toast('已設為不公開（' + reason + '）'); const t = document.getElementById('tab-rvtab-' + RVS.tab); if (t) t.focus(); }); },
    },
  });

  /* =====================================================================
     意見回饋（F13）
     ===================================================================== */
  const FB = { type: '', read: 'unread', q: '', open: {}, target: '' };
  function fbList() {
    const q = FB.q.trim();
    return st().feedback.slice().sort((a, b) => (a.at < b.at ? 1 : -1)).filter(f => (!FB.type || f.type === FB.type) && (FB.read === 'all' || (FB.read === 'unread' ? !f.read : f.read)) && (!q || f.text.includes(q) || showEmail(f.email).includes(q)));
  }
  function fbRows() {
    const ro = !Store.can('edit'), list = fbList();
    if (!list.length) return '<tr class="table__empty"><td colspan="6">' + (FB.read === 'unread' && !FB.type && !FB.q ? '沒有未讀的意見回饋。' : '沒有符合條件的意見回饋。') + '</td></tr>';
    return list.map(f => { const open = !!FB.open[f.id];
      return '<tr id="row-' + f.id + '" class="' + [f.id === FB.target ? 'is-target' : ''].join(' ') + '"><td class="nowrap"><button type="button" class="btn btn--ghost btn--sm btn--icon rowtoggle" data-act="fb-open" data-id="' + f.id + '" aria-expanded="' + open + '" aria-controls="fb-d-' + f.id + '" aria-label="' + (open ? '收合' : '展開') + '全文">' + icon('chevron-right', 'ic--sm') + '</button></td>' +
        '<td><p class="clamp' + (f.read ? '' : ' strong') + '">' + esc(f.text) + '</p></td><td class="nowrap">' + esc(f.type) + '</td><td class="table__num">' + UI.fmtShort(f.at) + '</td>' +
        '<td>' + (f.read ? tag('已讀', 'outline') : tag('未讀', 'brand')) + '</td><td class="table__act">' + (ro ? '' : btn(f.read ? '標記未讀' : '標記已讀', { variant: f.read ? 'ghost' : '', sm: true, act: 'fb-read', data: { id: f.id } })) + '</td></tr>' +
        (open ? '<tr class="table__detail" id="fb-d-' + f.id + '"><td></td><td colspan="5"><p class="prose">' + esc(f.text) + '</p><p class="small muted mt-2">' + (f.email ? 'Email：' + esc(showEmail(f.email)) : '沒有留 Email') + '・送出時間 ' + UI.fmtTime(f.at) + '</p></td></tr>' : ''); }).join('');
  }
  function typesDialog() {
    const list = st().feedbackTypes.slice();
    const body = () => '<p>觀眾送回饋時可以選的類型，由上到下就是選單的順序。</p><div class="stack stack--sm mt-4">' + list.map((t, i) => '<div class="row">' + input({ id: 'ft-' + i, value: t, cls: 'grow', attrs: { 'aria-label': '類型 ' + (i + 1), maxlength: 12 } }) +
      btn('上移', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true, act: 'ft-mv', data: { i, d: -1 }, disabled: i === 0 }) + btn('下移', { variant: 'ghost', sm: true, icon: 'arrow-down', iconOnly: true, act: 'ft-mv', data: { i, d: 1 }, disabled: i === list.length - 1 }) +
      btn('移除 ' + t, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'ft-del', data: { i }, disabled: list.length <= 1 }) + '</div>').join('') + '</div><div class="row mt-3">' + btn('加入類型', { sm: true, icon: 'plus', act: 'ft-add' }) + '</div>' +
      '<p class="small muted mt-3">改名或移除不會改到已經送出的回饋。</p>';
    const read = root => list.forEach((t, i) => { const el = root.querySelector('#ft-' + i); if (el) list[i] = el.value; });
    UI.dialog({ title: '回饋類型選項', size: 'md', body: body(), foot: btn('取消', { act: 'dlg-close' }) + btn('儲存', { variant: 'primary', act: 'ok' }),
      onAct(a, el, c) {
        read(c.root);
        if (a === 'ft-add') { list.push(''); c.setBody(body()); c.root.querySelector('#ft-' + (list.length - 1)).focus(); return; }
        if (a === 'ft-del') { list.splice(+el.dataset.i, 1); c.setBody(body()); return; }
        if (a === 'ft-mv') { const i = +el.dataset.i, j = i + +el.dataset.d; [list[i], list[j]] = [list[j], list[i]]; c.setBody(body()); return; }
        if (a !== 'ok') return;
        const clean = list.map(x => x.trim()).filter(Boolean);
        if (!clean.length || new Set(clean).size !== clean.length) { UI.toast(clean.length ? '有兩個類型的名稱一樣' : '至少要有一個類型', { kind: 'error' }); return; }
        c.close(); if (clean.join() === st().feedbackTypes.join()) return; Store.setFeedbackTypes(clean); App.paint(true); UI.toast('回饋類型已更新，前臺的選單馬上換成新的');
      } });
  }
  App.page('feedback', {
    route: /^feedback$/, nav: 'feedback',
    enter(ctx) { FB.target = ctx.query.id || ''; if (FB.target && st().feedback.some(f => f.id === FB.target)) { FB.read = 'all'; FB.type = ''; FB.q = ''; FB.open[FB.target] = true; revealRow(FB.target); } },
    render() {
      const all = st().feedback, unread = all.filter(f => !f.read).length, base = all.filter(f => FB.read === 'all' || (FB.read === 'unread' ? !f.read : f.read));
      return '<div class="page">' + listHead('會員與回饋', '意見回饋', (Store.can('edit') ? btn('回饋類型選項', { variant: 'ghost', icon: 'sliders', act: 'fb-types' }) : '') + btn('匯出 CSV', { variant: 'primary', icon: 'download', act: 'fb-csv' })) + roNote() +
        '<div class="toolbar">' + UI.seg('fb-r', [['unread', '未讀（' + unread + '）'], ['read', '已讀'], ['all', '全部']], FB.read, { label: '已讀狀態', act: 'fb-read-f' }) +
        '<div class="row" role="group" aria-label="依類型篩選">' + st().feedbackTypes.map(t => chip(t, FB.type === t, { act: 'fb-type', data: { t }, n: base.filter(f => f.type === t).length })).join('') + '</div>' +
        '<span class="toolbar__grow"></span>' + UI.search({ id: 'fb-q', label: '搜尋回饋', value: FB.q, placeholder: '搜尋內容或 Email', act: 'fb-q' }) + '</div>' +
        '<div class="card"><div class="tablewrap"><table class="table"><caption class="sr-only">意見回饋</caption><thead><tr><th scope="col"><span class="sr-only">展開</span></th><th scope="col" class="table__grow">內容</th><th scope="col">類型</th><th scope="col">送出時間</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody id="fb-body">' + fbRows() + '</tbody></table></div>' +
        '<div class="card__foot">回饋不會公開顯示。匯出的是目前篩選出來的 ' + fbList().length + ' 筆。</div></div></div>';
    },
    acts: {
      'fb-read-f'(el) { FB.read = el.value; FB.target = ''; App.paint(true); },
      'fb-type'(el) { FB.type = FB.type === el.dataset.t ? '' : el.dataset.t; App.paint(true); },
      'fb-q'(el) { FB.q = el.value; App.patch('fb-body', fbRows()); },
      'fb-open'(el) { FB.open[el.dataset.id] = !FB.open[el.dataset.id]; App.patch('fb-body', fbRows()); const b = document.querySelector('[data-act="fb-open"][data-id="' + el.dataset.id + '"]'); if (b) b.focus(); },
      'fb-read'(el) {
        const f = st().feedback.find(x => x.id === el.dataset.id), to = !f.read; Store.setRead([f.id], to); App.paint(true);
        UI.toast(to ? '已標記已讀' : '已標記未讀', { action: { label: '復原', fn: () => { Store.setRead([f.id], !to); App.paint(true); } } });
        const s = document.getElementById('fb-q'); const next = document.querySelector('#fb-body [data-act="fb-read"]'); (next || s).focus();
      },
      'fb-types'() { typesDialog(); },
      'fb-csv'() {
        const list = fbList(); if (!list.length) { UI.toast('沒有符合條件的回饋可以匯出', { kind: 'error' }); return; }
        UI.downloadCsv('意見回饋_' + DATES.today().replace(/-/g, '') + '.csv', [['送出時間', '類型', '內容', 'Email', '狀態']].concat(list.map(f => [UI.fmtTime(f.at), f.type, f.text, showEmail(f.email), f.read ? '已讀' : '未讀'])));
        Store.log('匯出', '意見回饋', 'feedback', '意見回饋', [{ label: '筆數', before: '', after: list.length + ' 筆' }, { label: '篩選', before: '', after: [{ unread: '未讀', read: '已讀', all: '全部' }[FB.read], FB.type, FB.q].filter(Boolean).join('、') }]);
        UI.toast('已下載 ' + list.length + ' 筆意見回饋');
      },
    },
  });

  /* =====================================================================
     批次匯入匯出（F11）：在展覽編輯頁的「導覽結構」
     ===================================================================== */
  const COLS = [['id', '識別碼'], ['no', '編號'], ['name.zh', '名稱（繁體中文）'], ['name.en', '名稱（English）'], ['name.ja', '名稱（日本語）'], ['name.ko', '名稱（한국어）'], ['kind', '導覽類型'], ['unit', '所屬單元'], ['floor', '樓層'], ['zone', '展區'], ['alt', '圖片替代文字'],
    ['text.zh', '內容（繁體中文）'], ['text.en', '內容（English）'], ['text.ja', '內容（日本語）'], ['text.ko', '內容（한국어）'], ['status', '狀態（只供參考，匯入時不會改）']];
  const KIND = { voice: '語音', text: '文字' };
  const get = (s, k) => k.split('.').reduce((o, x) => (o == null ? '' : o[x]), s);
  const setv = (s, k, v) => { const ks = k.split('.'), last = ks.pop(); ks.reduce((o, x) => o[x], s)[last] = v; };
  function exportCsv(ex) {
    const e = Store.exhibit(ex), list = Store.guidesOf(ex);
    const rows = [COLS.map(c => c[1])].concat(list.map(g => { const s = Store.cur(g); return COLS.map(([k]) => k === 'id' ? g.id : k === 'kind' ? KIND[s.kind] : k === 'unit' ? Store.unitLabel(g) : k === 'status' ? Store.STATUS[Store.statusOf(g)].label : get(s, k)); }));
    UI.downloadCsv(e.feed.name.split('：')[0] + '_導覽內容_' + DATES.today().replace(/-/g, '') + '.csv', rows);
    Store.log('匯出', '導覽內容', ex, e.feed.name, [{ label: '筆數', before: '', after: list.length + ' 則' }]);
    UI.toast('已下載 ' + list.length + ' 則導覽內容的 CSV');
  }
  /* 解析並比對：回傳 {plan, rows:[{name, kind:'add'|'upd'|'same', changes}], errors, warns} */
  function analyze(ex, text, draftUnits) {
    const e = Store.exhibit(ex), data = UI.parseCsv(text), errors = [], warns = [], plan = [], rows = [];
    if (!data.length) return { errors: ['檔案是空的。'], warns, plan, rows };
    const head = data[0].map(h => h.trim()), idx = {};
    head.forEach((h, i) => { const c = COLS.find(x => x[1] === h || x[0] === h); if (c) idx[c[0]] = i; else if (h) warns.push('不認得的欄位「' + h + '」，這一欄會略過。'); });
    if (idx.id == null || idx['name.zh'] == null) return { errors: ['第 1 列要有「識別碼」和「名稱（繁體中文）」兩欄。請用「匯出 CSV」下載的檔案修改。'], warns, plan, rows };
    /* 單元以展覽最新的草稿為準；「未分單元」是保留字：原本就是未分單元的維持原樣，其他視為不指定單元。draftUnits＝編輯頁上還沒存檔的單元 */
    const seenNo = {}, units = { '': '', 不分單元: '' }; Store.unitsOf(ex).forEach(u => { units[u.name] = u.id; });
    data.slice(1).forEach((r, i) => {
      const line = i + 2, val = k => (idx[k] == null ? null : (r[idx[k]] || '').trim()), id = val('id');
      const rec = id ? Store.guide(id) : null;
      if (id && (!rec || rec.ex !== ex)) { errors.push('第 ' + line + ' 列：識別碼「' + id + '」不是這檔展覽的導覽內容。'); return; }
      const before = rec ? Store.cur(rec) : Store.blankGuide(ex, ''), snap = Store.clone(before), lab = [];
      const put = (k, v, label) => { if (v == null || (!rec && v === '')) return; if ((get(snap, k) || '') !== v) { lab.push({ label, before: get(snap, k) || '', after: v }); setv(snap, k, v); } };
      COLS.forEach(([k, label]) => {
        if (['id', 'status', 'kind', 'unit', 'no', 'floor'].includes(k)) return;
        put(k, idx[k] == null ? null : (r[idx[k]] || '').replace(/\r/g, ''), label);
      });
      const kind = val('kind');
      if (kind != null && kind !== '') { const kk = Object.keys(KIND).find(x => KIND[x] === kind); if (!kk) { errors.push('第 ' + line + ' 列：導覽類型要填「語音」或「文字」，現在是「' + kind + '」。'); return; } if (snap.kind !== kk) { lab.push({ label: '導覽類型', before: KIND[snap.kind], after: kind }); snap.kind = kk; } }
      let un = val('unit');
      if (un === Store.ORPHAN && rec && Store.unitKey(rec) === '#orphan') { /* 維持原樣 */ }
      else if (un != null) {
        if (un === Store.ORPHAN) un = '';
        if (!(un in units)) { errors.push('第 ' + line + ' 列：' + ((draftUnits || []).some(u => u.name === un) ? '「' + un + '」這個單元還沒存檔，請先存草稿再匯入。' : '這檔展覽沒有「' + un + '」這個單元。')); return; } if ((snap.unit || '') !== units[un]) { lab.push({ label: '所屬單元', before: snap.unit ? Store.unitName(ex, snap.unit) || Store.ORPHAN : '不分單元', after: un || '不分單元' }); snap.unit = units[un]; } }
      const fl = val('floor');
      if (fl != null && fl !== '') { if (!/^(1F|2F|4F)$/.test(fl)) { errors.push('第 ' + line + ' 列：樓層要填 1F、2F 或 4F。'); return; } if (snap.floor !== fl) { lab.push({ label: '樓層', before: snap.floor, after: fl }); snap.floor = fl; } }
      const no = val('no');
      if (no != null) {
        if (no && !/^\d{3}$/.test(no)) { errors.push('第 ' + line + ' 列：編號「' + no + '」要是三位數字。'); return; }
        if (no && snap.kind !== 'voice') { errors.push('第 ' + line + ' 列：文字導覽不能有編號。'); return; }
        if (no) { const dup = Store.findNo(no, rec ? rec.id : null); if (dup && !data.slice(1).some(x => (x[idx.id] || '').trim() === dup.id && (x[idx.no] || '').trim() !== no)) { errors.push('第 ' + line + ' 列：編號 ' + no + ' 已經被〈' + Store.guideName(dup) + '〉使用。'); return; }
          if (seenNo[no]) { errors.push('第 ' + line + ' 列：編號 ' + no + ' 和第 ' + seenNo[no] + ' 列重複。'); return; } seenNo[no] = line; }
        if ((snap.no || '') !== no) { lab.push({ label: '三位數編號', before: snap.no || '', after: no }); snap.no = no; }
      }
      if (!snap.name.zh.trim()) { errors.push('第 ' + line + ' 列：新增的導覽內容要有繁體中文名稱。'); return; }
      /* 外文有內容就算人工填寫、待審核；清空＝未建立 */
      Store.FOREIGN.forEach(l => { const has = (snap.name[l] || '').trim() || (snap.text[l] || '').trim(), was = lab.some(x => x.label.indexOf('（' + st().langs.find(y => y.k === l).n + '）') > 0);
        if (!has) delete snap.tr[l]; else if (was || !snap.tr[l]) snap.tr[l] = { s: 'draft', src: Store.srcKey(snap) }; });
      const name = snap.name.zh || before.name.zh;
      if (!rec) { plan.push({ id: null, snap }); rows.push({ name, kind: 'add', changes: lab }); }
      else if (lab.length) { plan.push({ id: rec.id, snap }); rows.push({ name, kind: 'upd', changes: lab }); }
      else rows.push({ name, kind: 'same', changes: [] });
    });
    return { plan, rows, errors, warns };
  }
  function importFile(file, ex, draftUnits) {
    if (!/\.csv$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) { UI.toast('請選 CSV 檔（用「匯出 CSV」下載的檔案修改）', { kind: 'error' }); return; }
    const fr = new FileReader();
    fr.onload = () => {
      const A = analyze(ex, String(fr.result), draftUnits), add = A.rows.filter(r => r.kind === 'add'), upd = A.rows.filter(r => r.kind === 'upd'), same = A.rows.filter(r => r.kind === 'same');
      const cut = s => (s.length > 40 ? s.slice(0, 40) + '…' : s);
      const table = A.rows.filter(r => r.kind !== 'same').length ? '<div class="tablewrap mt-4"><table class="table"><caption class="sr-only">會新增與修改的導覽內容</caption><thead><tr><th scope="col">導覽內容</th><th scope="col"></th><th scope="col" class="table__grow">會改的欄位</th></tr></thead><tbody>' +
        A.rows.filter(r => r.kind !== 'same').map(r => '<tr><td class="table__name">' + esc(r.name) + '</td><td>' + tag(r.kind === 'add' ? '新增' : '修改', r.kind === 'add' ? 'brand' : 'warn', null) + '</td><td><ul class="bullets">' + r.changes.map(c => '<li><b>' + esc(c.label) + '</b>：' + (r.kind === 'add' ? esc(cut(c.after)) : '<del>' + esc(cut(c.before) || '（空白）') + '</del> → <ins>' + esc(cut(c.after) || '（空白）') + '</ins>') + '</li>').join('') + '</ul></td></tr>').join('') + '</tbody></table></div>' : '';
      const ok = !A.errors.length && A.plan.length;
      UI.dialog({ title: '匯入預覽：' + file.name, size: 'lg',
        body: (A.errors.length ? UI.notice({ kind: 'error', title: '有 ' + A.errors.length + ' 個錯誤，修正後再選一次檔案', list: A.errors.slice(0, 12).map(t => ({ text: t })).concat(A.errors.length > 12 ? [{ text: '還有 ' + (A.errors.length - 12) + ' 個…' }] : []) }) : '') +
          (A.warns.length ? UI.notice({ kind: 'warn', list: A.warns.map(t => ({ text: t })) }) : '') +
          '<div class="stats">' + UI.stat('新增', add.length + ' 則', '') + UI.stat('修改', upd.length + ' 則', upd.reduce((n, r) => n + r.changes.length, 0) + ' 個欄位') + UI.stat('沒有變動', same.length + ' 則', '') + '</div>' +
          (A.errors.length ? '' : ok ? '<p>確認後會存成草稿，觀眾看到的內容不變；逐則看過再按「上架」或「更新」。</p>' : '<p>檔案裡的內容和目前一樣，沒有要匯入的東西。</p>') + (A.errors.length ? '' : table),
        foot: btn(ok ? '取消' : '關閉', { act: 'dlg-close' }) + (ok ? btn('匯入 ' + A.plan.length + ' 則成草稿', { variant: 'primary', act: 'ok' }) : ''),
        onAct(a, el, c) { if (a !== 'ok') return; const r = Store.importGuides(ex, A.plan, file.name); c.close(); App.paint(true); UI.toast('已匯入：新增 ' + r.add + ' 則、修改 ' + r.upd + ' 則，都是草稿'); } });
    };
    fr.onerror = () => UI.toast('這個檔案讀不出來，請換一個檔案', { kind: 'error' });
    fr.readAsText(file, 'utf-8');
  }
  window.BATCH = { exportCsv, importFile, analyze };
})();
