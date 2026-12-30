/* 展覽與導覽內容：展覽列表、展覽編輯、導覽內容編輯。
   導覽內容編輯是其他編輯頁的範本：頁首固定一列（狀態＋存草稿＋唯一主要按鈕）、右側上架檢核、版本在抽屜。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea, select, toggle, seg, chip } = UI;
  const st = () => Store.state;
  const OFFICIAL = 'https://www.nmth.gov.tw/';
  const langName = k => st().langs.find(l => l.k === k).n;
  const statusTag = rec => { const s = Store.STATUS[Store.statusOf(rec)]; return tag(s.label, s.tag); };
  const setPath = (o, path, v) => { const ks = path.split('.'), last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
  const ISSUE_KEYS = ['audio', 'tr', 'alt', 'pin'];
  const countIssues = list => { const c = { audio: 0, tr: 0, alt: 0, pin: 0 }; list.forEach(g => { const i = Store.guideIssues(g); ISSUE_KEYS.forEach(k => { if (i[k]) c[k]++; }); }); return c; };
  const issueChips = (counts, cur) => ISSUE_KEYS.map(k => chip(Store.ISSUE[k], cur === k, { act: 'issue', data: { k }, n: counts[k] })).join('');

  /* =====================================================================
     共用：編輯頁頁首、版本紀錄、比對
     ===================================================================== */
  /* o：crumbs、title、rec（新增時為 null）、dirty、extraTags、canEdit、canGo（能自己上架或更新）、canOff（能下架） */
  function editHead(o) {
    const rec = o.rec, status = rec ? Store.statusOf(rec) : 'draft', live = rec && rec.status === 'published';
    const v = rec && rec.versions[rec.versions.length - 1];
    const clean = !o.dirty && status === 'published';
    const state = o.dirty ? '<span class="savestate savestate--dirty" role="status">' + icon('alert-circle', 'ic--sm') + '有未儲存的修改</span>'
      : !rec ? '' : '<span class="savestate" role="status">' + icon('check', 'ic--sm') + (status === 'changed' ? '草稿已儲存，尚未上線' : status === 'published' ? '線上內容已是最新' : '已儲存') + '</span>';
    return '<div class="pagehead__main">' + UI.crumb(o.crumbs) +
      '<div class="pagehead__title"><h1>' + esc(o.title) + '</h1>' + (rec ? statusTag(rec) : tag('尚未儲存', 'outline')) + (o.extraTags || '') + '</div>' +
      '<p class="pagehead__desc">' + (v ? (o.desc ? esc(o.desc) + '・' : '') + '第 ' + v.n + ' 版・' + UI.fmtShort(v.at) + ' ' + esc(v.by) + ' ' + esc(v.action) : (o.blankDesc || '填好名稱就可以先存草稿，其他欄位之後再補。')) + '</p>' +
      (o.canEdit && !o.canGo ? '<p class="small muted mt-2">' + icon('info', 'ic--sm') + ' 你可以存草稿；' + (live ? '更新' : '上架') + '由內容管理者在「待處理」看過後處理。</p>' : '') + '</div>' +
      '<div class="pagehead__actions">' + state +
      (rec ? btn('版本紀錄', { variant: 'ghost', icon: 'history', act: 'versions' }) : '') +
      (o.canEdit ? '<span class="divider-v" aria-hidden="true"></span>' +
        (live && o.canOff && !o.noUnpublish ? btn('下架', { act: 'unpublish' }) : '') +
        btn('存草稿', { act: 'save-draft', disabled: !o.dirty }) +
        (o.canGo ? btn(live ? '更新' : '上架', { variant: 'primary', act: 'publish', disabled: clean }) : '') : '') + '</div>';
  }
  /* 草稿存好後怎麼上線：can＝這一筆能自己上架或更新；不能的話交給內容管理者 */
  const goLive = (rec, can) => (can ? '按「' + (rec && rec.liveV ? '更新' : '上架') + '」才會上線' : '內容管理者' + (rec && rec.liveV ? '更新' : '上架') + '後才會上線');
  const readonlyNote = ex => (Store.can('edit', ex) ? '' : UI.notice({ text: '目前的身分是「' + Store.ROLES[Store.role()].name + '」，只能查看。需要編輯請洽系統管理員 ' + Store.adminContact() + '。' }));

  /* 句子層級的文字比對：回傳 [before HTML, after HTML] */
  function textDiff(a, b) {
    const split = s => (s || '').match(/[^。！？!?\n.]+[。！？!?\n.]*|[。！？!?\n.]+/g) || [];
    const x = split(a), y = split(b), n = x.length, m = y.length, t = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    let i = 0, j = 0, A = '', B = '';
    while (i < n || j < m) {
      if (i < n && j < m && x[i] === y[j]) { A += esc(x[i]); B += esc(y[j]); i++; j++; }
      else if (j < m && (i === n || t[i][j + 1] >= t[i + 1][j])) { B += '<ins>' + esc(y[j++]) + '</ins>'; }
      else { A += '<del>' + esc(x[i++]) + '</del>'; }
    }
    return [A, B];
  }
  function openCompare(rec, n, diffFn) {
    const a = rec.versions.find(v => v.n === n - 1), b = rec.versions.find(v => v.n === n), rows = diffFn(a.snap, b.snap);
    UI.dialog({ title: '第 ' + a.n + ' 版與第 ' + b.n + ' 版的差異', size: 'lg',
      body: rows.length ? '<table class="diff"><thead><tr><th scope="col">欄位</th><th scope="col">第 ' + a.n + ' 版</th><th scope="col">第 ' + b.n + ' 版</th></tr></thead><tbody>' +
        rows.map(r => { const [x, y] = r.long ? textDiff(r.before, r.after) : [r.before ? '<del>' + esc(r.before) + '</del>' : '', r.after ? '<ins>' + esc(r.after) + '</ins>' : '']; return '<tr><td>' + esc(r.label) + '</td><td>' + (x || '<span class="muted">（空白）</span>') + '</td><td>' + (y || '<span class="muted">（空白）</span>') + '</td></tr>'; }).join('') + '</tbody></table>'
        : UI.empty({ sm: true, icon: 'check-circle', title: '兩個版本的內容相同' }),
      foot: btn('關閉', { act: 'dlg-close' }) });
  }
  /* o：rec、diff(a,b)、canEdit、canGo、dirty()、restore(n) */
  function openVersions(o) {
    const rec = o.rec, last = Store.curV(rec);
    const body = '<div class="verlist">' + rec.versions.slice().reverse().map(v =>
      '<div class="ver' + (v.n === rec.liveV ? ' is-live' : '') + '"><p class="ver__head">第 ' + v.n + ' 版' + (v.n === rec.liveV ? tag('線上版本', 'ok') : '') + (v.n === last && v.n !== rec.liveV ? tag('最新草稿', '') : '') + '</p>' +
      '<p class="ver__meta">' + esc(v.action) + '・' + esc(v.by) + '・' + UI.fmtTime(v.at) + '</p>' +
      '<div class="ver__act">' + (v.n > 1 ? btn('和前一版比對', { sm: true, act: 'v-compare', data: { n: v.n } }) : '') +
      (v.n !== last && o.canEdit ? btn('還原成新草稿', { sm: true, icon: 'history', act: 'v-restore', data: { n: v.n } }) : '') + '</div></div>').join('') + '</div>';
    UI.dialog({ title: '版本紀錄', drawer: true, flush: true, body,
      async onAct(a, el, c) {
        const n = +el.dataset.n;
        if (a === 'v-compare') openCompare(rec, n, o.diff);
        if (a === 'v-restore') {
          const ok = await UI.confirm({ title: '把第 ' + n + ' 版還原成新草稿？', ok: '還原成新草稿',
            body: '<p>第 ' + n + ' 版的內容會另存成第 ' + (last + 1) + ' 版草稿，不會直接上線。' + (rec.liveV ? '觀眾看到的仍是第 ' + rec.liveV + ' 版，' + (o.canGo ? '要按「更新」才會換過去。' : '內容管理者更新後才會換過去。') : '') + '</p>' + (o.dirty() ? '<p>目前還沒儲存的修改會被蓋掉。</p>' : '') + (o.note ? o.note(n) : '') });
          if (!ok) return;
          c.close(); o.restore(n);
        }
      } });
  }
  function leaveDialog(save, note) {
    return cb => UI.dialog({ title: '還有修改沒有儲存', lock: true, body: '<p>離開這一頁，剛才的修改就會不見。</p>' + (note ? note() : ''),
      foot: btn('留在這一頁', { act: 'stay', attrs: { 'data-autofocus': true } }) + '<span class="grow"></span>' + btn('不儲存，直接離開', { variant: 'danger', act: 'drop' }) + btn('存草稿後離開', { variant: 'primary', act: 'save' }),
      onAct(a, el, c) { if (a === 'stay') { c.close(); cb(false); } if (a === 'drop') { c.close(); cb(true); } if (a === 'save') { c.close(); cb(save() !== false); } } });
  }

  /* 單元消失時，會移到「無單元」的導覽：list 是導覽紀錄 */
  const orphanNote = list => (list.length ? '<p class="strong">有 ' + list.length + ' 則導覽內容的單元會不見，這幾則會移到「' + Store.ORPHAN + '」：</p><ul class="bullets">' + list.slice(0, 8).map(g => '<li>' + esc(Store.guideName(g)) + '</li>').join('') + (list.length > 8 ? '<li>還有 ' + (list.length - 8) + ' 則</li>' : '') + '</ul>' : '');

  /* =====================================================================
     展覽列表
     ===================================================================== */
  const L = { q: '', issue: '', type: '', status: '' };
  function listRows() {
    const editor = Store.can('structure') && Store.role() !== 'editor';
    const all = Store.exhibitsVisible(), filtered = !!(L.q || L.issue || L.type || L.status), q = L.q.trim();
    const isNo = /^\d{3}$/.test(q);
    const rows = all.map(e => ({ e, gs: Store.guidesOf(e.id) })).map(r => Object.assign(r, { c: countIssues(r.gs) }))
      .filter(r => (!q || (isNo ? r.gs.some(g => Store.cur(g).no === q) : r.e.feed.name.includes(q))) && (!L.type || r.e.feed.type === L.type) && (!L.status || Store.statusOf(r.e) === L.status) && (!L.issue || r.c[L.issue] > 0));
    let jump = '';
    if (isNo) {
      const hit = Store.findNo(q), ok = hit && all.some(e => e.id === hit.ex);
      jump = ok ? UI.notice({ kind: 'ok', title: q + '　' + Store.guideName(hit), text: Store.exhibit(hit.ex).feed.name, action: '<a class="btn btn--sm" href="#/guides/' + hit.id + '">' + icon('edit') + '<span>' + (Store.can('edit', hit.ex) ? '編輯這一則' : '查看這一則') + '</span></a>' })
        : UI.notice({ kind: 'warn', text: '找不到編號 ' + q + ' 的導覽內容。' });
    }
    const body = rows.length ? rows.map((r, i) => {
      const e = r.e, f = e.feed, s = Store.cur(e), href = '#/exhibits/' + e.id;
      const tags = ISSUE_KEYS.filter(k => r.c[k]).map(k => tag(Store.ISSUE[k] + ' ' + r.c[k], L.issue === k ? 'warn' : 'outline', null)).join('');
      return '<tr>' + (editor ? '<td class="nowrap">' + (filtered ? '' : btn('上移', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true, act: 'ex-move', data: { id: e.id, dir: -1 }, disabled: i === 0 }) + btn('下移', { variant: 'ghost', sm: true, icon: 'arrow-down', iconOnly: true, act: 'ex-move', data: { id: e.id, dir: 1 }, disabled: i === rows.length - 1 })) + '</td>' : '') +
        '<td><div class="cellmedia">' + (s.card || s.hero ? '<img class="thumb" src="' + esc(Store.imgSrc(s.card || s.hero)) + '" alt="">' : '<span class="thumb thumb--blank" aria-hidden="true">' + icon('image') + '</span>') + '<div><a class="table__name" href="' + href + '">' + esc(f.name) + '</a><p class="table__sub">' + esc(f.type) + (f.date ? '・' + esc(f.date) : '') + '</p></div></div></td>' +
        '<td class="nowrap">' + (z => esc(z ? z.floor + ' ' + z.name : '還沒選展區'))(Store.zones()[s.room]) + '</td>' +
        '<td class="table__num">' + r.gs.length + ' 則</td>' +
        '<td><div class="tags">' + (tags || '<span class="muted">沒有待處理</span>') + '</div></td>' +
        '<td>' + statusTag(e) + '</td>' +
        '<td class="table__act"><a class="btn btn--ghost btn--sm" href="' + href + '" aria-label="' + (Store.can('edit', e.id) ? '編輯' : '查看') + ' ' + esc(f.name) + '">' + (Store.can('edit', e.id) ? '編輯' : '查看') + '</a></td></tr>';
    }).join('') : '<tr class="table__empty"><td colspan="7">' + (isNo && !Store.findNo(q) ? '沒有編號 ' + esc(q) + ' 的導覽內容。' : '沒有符合條件的展覽。') + (filtered ? ' ' + btn('清除篩選', { variant: 'ghost', sm: true, act: 'clear' }) : '') + '</td></tr>';
    return jump + '<div class="card"><div class="tablewrap"><table class="table"><caption class="sr-only">展覽列表</caption><thead><tr>' + (editor ? '<th scope="col">順序</th>' : '') +
      '<th scope="col">展覽</th><th scope="col">位置</th><th scope="col">導覽內容</th><th scope="col">待處理</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }
  /* 官網已公布、導覽系統還沒加入的展覽：不提示的話，要按了「新增展覽」才會知道。全部加入後就不顯示 */
  function newOnSite() {
    const list = st().candidates;
    return list.length ? UI.notice({ title: '官網有 ' + list.length + ' 檔展覽還沒加入', text: list.map(x => x.name).join('、'), action: btn('加入', { sm: true, icon: 'plus', act: 'ex-add' }) }) : '';
  }
  App.page('exhibits', {
    route: /^exhibits$/, nav: 'exhibits',
    preview: () => ({ label: '首頁' }),
    render() {
      const all = Store.exhibitsVisible(), c = countIssues(all.flatMap(e => Store.guidesOf(e.id))), admin = Store.can('structure') && Store.role() !== 'editor';
      if (!all.length) return '<div class="page"><div class="pagehead"><div class="pagehead__main"><h1>展覽列表</h1></div></div><div class="card">' + UI.empty({ icon: 'layers', title: '還沒有指派給你的展覽', desc: '請洽系統管理員 ' + Store.adminContact() + ' 指定你負責的展覽。' }) + '</div></div>';
      return '<div class="page"><div class="pagehead"><div class="pagehead__main">' + UI.crumb([{ label: '展覽與導覽內容' }, { label: '展覽列表' }]) + '<h1>展覽列表</h1></div>' +
        '<div class="pagehead__actions">' + (admin ? btn('新增展覽', { variant: 'primary', icon: 'plus', act: 'ex-add' }) : '') + '</div></div>' +
        (admin ? newOnSite() : '') +
        '<div class="toolbar">' + UI.search({ id: 'ex-q', label: '搜尋', value: L.q, placeholder: '搜尋展覽名稱，或輸入三位數編號', act: 'q' }) +
        '<div class="row" role="group" aria-label="依待處理項目篩選">' + issueChips(c, L.issue) + '</div><span class="toolbar__grow"></span>' +
        select({ id: 'ex-type', label: '類型', value: L.type, act: 'ftype', options: [['', '全部類型'], ['常設展', '常設展'], ['特展', '特展']] }) +
        select({ id: 'ex-status', label: '狀態', value: L.status, act: 'fstatus', options: [['', '全部狀態'], ['published', '已上架'], ['changed', '有修改未上線'], ['unpublished', '已下架']] }) + '</div>' +
        '<div id="ex-results">' + listRows() + '</div></div>';
    },
    acts: {
      q(el) { L.q = el.value; App.patch('ex-results', listRows()); },
      issue(el) { L.issue = L.issue === el.dataset.k ? '' : el.dataset.k; App.paint(true); },
      ftype(el) { L.type = el.value; App.paint(true); },
      fstatus(el) { L.status = el.value; App.paint(true); },
      clear() { L.q = L.issue = L.type = L.status = ''; App.paint(true); },
      'ex-move'(el) { Store.moveExhibit(el.dataset.id, +el.dataset.dir); App.paint(true); },
      'ex-add'() {
        let busy = false, pick = (st().candidates[0] || {}).id || '';
        const body = () => {
          const list = st().candidates;
          if (!list.length) return '<p>展覽的名稱、展期與介紹來自本館官網。從官網上的展覽選一檔加入導覽系統。</p>' + UI.empty({ sm: true, icon: 'check-circle', title: '官網上的展覽都已經加入了', desc: '官網新增展覽後，按重新同步就會出現在這裡。', action: btn('重新同步', { icon: 'refresh', act: 'resync', busy }) });
          const c = list.find(x => x.id === pick) || list[0];
          return '<p>從官網上還沒加入的展覽選一檔。加入後是草稿，補上主圖就能上架。</p>' +
            '<div class="picklist mt-4" role="radiogroup" aria-label="官網上還沒加入的展覽">' + list.map(x => '<label class="picklist__item"><input type="radio" name="ex-cand" value="' + x.id + '"' + (x.id === c.id ? ' checked' : '') + '><span><b>' + esc(x.name) + '</b><small>' + esc(x.type + '・' + x.date + '・' + x.floor + ' ' + x.room) + '</small></span></label>').join('') + '</div>' +
            '<div class="mt-4">' + UI.feed({ url: OFFICIAL, at: UI.fmtTime(c.at), act: 'resync', state: busy ? 'busy' : '', rows: [['展覽名稱', c.name], ['類型', c.type], ['展期', c.date], ['樓層與展室', c.floor + ' ' + c.room], ['展覽介紹', c.intro]] }) + '</div>';
        };
        UI.dialog({ title: '新增展覽', size: 'md', body: body(), foot: btn('取消', { act: 'dlg-close' }) + (st().candidates.length ? btn('加入成草稿', { variant: 'primary', act: 'add' }) : ''),
          onMount(root, c) { root.addEventListener('change', e => { if (e.target.name === 'ex-cand') { pick = e.target.value; c.setBody(body()); root.querySelector('[name="ex-cand"]:checked').focus(); } }); },
          onAct(a, el, c) {
            if (a === 'add') { if (!pick) return; const ex = Store.addExhibit(pick); c.close(); UI.toast('已加入「' + ex.feed.name + '」，目前是草稿'); App.go('exhibits/' + ex.id); return; }
            if (a !== 'resync' || busy) return; busy = true; c.setBody(body()); setTimeout(() => { busy = false; if (!document.contains(c.root)) return; c.setBody(body()); UI.toast('已同步，官網沒有新的展覽'); }, 1200);
          } });
      },
    },
  });

  /* =====================================================================
     展覽編輯
     ===================================================================== */
  let X = null;
  function xInit(id) {
    const rec = Store.exhibit(id); if (!rec) { X = null; return; }
    const d = Object.assign(Store.exStructure(rec), Store.clone(Store.cur(rec))); delete d.place;
    X = { id, d, base: JSON.stringify(d), tab: (X && X.id === id && X.tab) || 'structure', showErr: false, sync: '', q: '', issue: '', upErr: {}, sel: [] };
  }
  const xDirty = () => !!X && JSON.stringify(X.d) !== X.base;
  /* 導覽結構的分組：展覽總說固定第一則（'#top'）；''＝無單元群組，和單元同一層、可以一起調順序 */
  const xKey = g => (g.role === 'overview' ? '#top' : Store.unitKey(g, X.d.units, X.d.unitOf || {}));
  const xOrd = g => (X.d.order[g.id] != null ? X.d.order[g.id] : g.order);
  const xHasNone = () => Store.guidesOf(X.id).some(g => xKey(g) === '');
  const xLoose = () => Math.max(0, Math.min(X.d.units.length, X.d.loose || 0));
  const xHead = () => { const rec = Store.exhibit(X.id); return editHead({ crumbs: [{ label: '展覽列表', href: '#/exhibits' }, { label: rec.feed.name }], title: rec.feed.name, rec, dirty: xDirty(), canEdit: Store.can('edit', X.id), canGo: Store.canGo(rec, X.id), canOff: Store.can('publish', X.id) }); };
  const xMissing = () => [!X.d.hero && { text: '主圖：上傳一張圖片', field: 'x-hero' }, !(X.d.heroAlt || '').trim() && { text: '主圖替代文字：描述圖片內容，使用報讀軟體的觀眾才知道這張圖是什麼', field: 'x-alt' },
    Store.roomClash(X.id, X.d.room) && { text: '展區：' + xRoomName() + '現在是「' + KIT.exShort(Store.roomClash(X.id, X.d.room)) + '」，先把它下架或換展區', field: 'x-room' }].filter(Boolean);
  const xRooms = () => Store.zones(), xRoomName = () => (xRooms()[X.d.room] || {}).name || '';

  function xStructure(rec) {
    const canE = Store.can('edit', rec.id), canS = canE && Store.can('structure', rec.id), canD = Store.can('delete', rec.id), canB = canE && Store.can('publish', rec.id);
    const ord = xOrd, units = X.d.units;
    const all = Store.guidesOf(rec.id).sort((a, b) => ord(a) - ord(b)), counts = countIssues(all), q = X.q.trim(), filtered = !!(q || X.issue);
    const match = g => { const s = Store.cur(g); return (!q || s.name.zh.includes(q) || (s.no && s.no.includes(q))) && (!X.issue || Store.guideIssues(g)[X.issue]); };
    const key = xKey;
    const row = (g, i, n) => {
      const s = Store.cur(g), iss = Store.guideIssues(g), name = Store.guideName(g);
      const on = X.sel.includes(g.id), drag = canS && !filtered && g.role !== 'overview';
      return '<tr' + (on ? ' class="is-selected"' : '') + (drag ? ' data-id="' + g.id + '" draggable="true"' : '') + '>' + (canB ? '<td class="table__pick"><label class="check"><input type="checkbox" data-change="g-pick" data-id="' + g.id + '"' + (on ? ' checked' : '') + '><span class="sr-only">選取 ' + esc(name) + '</span></label></td>' : '') + (canS ? '<td class="nowrap">' + (filtered ? '' : (drag ? '<span class="handle" title="拖曳調整順序，也可以拖到別的單元" aria-hidden="true">' + icon('grip') + '</span>' : '<span class="handle handle--off" aria-hidden="true"></span>') + btn('上移', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true, act: 'g-move', data: { id: g.id, dir: -1 }, disabled: i === 0, attrs: { id: 'gm-up-' + g.id } }) + btn('下移', { variant: 'ghost', sm: true, icon: 'arrow-down', iconOnly: true, act: 'g-move', data: { id: g.id, dir: 1 }, disabled: i === n - 1, attrs: { id: 'gm-dn-' + g.id } })) + '</td>' : '') +
        '<td>' + (s.no ? '<span class="table__no">' + esc(s.no) + '</span>' : '<span class="muted">—</span>') + '</td>' +
        '<td><a class="table__name" href="#/guides/' + g.id + '">' + esc(name) + '</a>' + (g.role ? ' ' + tag(g.role === 'overview' ? '展覽總說' : '單元總說', 'brand', null) : '') + (s.maint.on ? ' ' + tag('維護中', 'warn', 'wrench') : '') + '</td>' +
        '<td class="nowrap">' + (s.kind === 'voice' ? '語音' : '文字') + '</td>' +
        '<td><div class="tags">' + (ISSUE_KEYS.filter(k => iss[k]).map(k => tag(Store.ISSUE[k], X.issue === k ? 'warn' : 'outline', null)).join('') || '<span class="muted">—</span>') + '</div></td>' +
        '<td>' + statusTag(g) + '</td>' +
        '<td class="table__act"><a class="btn btn--ghost btn--sm" href="#/guides/' + g.id + '" aria-label="' + (canE ? '編輯' : '查看') + ' ' + esc(name) + '">' + (canE ? '編輯' : '查看') + '</a>' +
        (canD ? btn('刪除 ' + name, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'g-del', data: { id: g.id } }) : '') + '</td></tr>';
    };
    const cols = (canS ? 7 : 6) + (canB ? 1 : 0);
    /* 沒有單元、或單元已經不存在的導覽都在「無單元」群組，不會從表格消失；群組沒有導覽時不顯示 */
    const mid = units.slice(); if (xHasNone()) mid.splice(xLoose(), 0, { id: '', name: Store.ORPHAN });
    const groups = [{ id: '#top', name: '' }].concat(mid), last = mid.length;
    let html = '';
    groups.forEach((u, ui) => {
      const list = all.filter(g => key(g) === u.id), shown = list.filter(match), real = !!u.id && u.id !== '#top', mv = u.id === '' ? 'none' : u.id;
      /* 草稿與線上兩邊都沒有導覽才可以刪單元 */
      const liveN = real && canD && !list.length ? Store.liveInUnit(rec.id, u.id, X.d.unitOf).length : 0;
      const delBtn = canD && !list.length ? (liveN ? '<span class="small muted" id="ud-note-' + u.id + '">還有 ' + liveN + ' 則已上架的導覽在這個單元</span>' : '') +
        btn('刪除單元', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'u-del', data: { id: u.id }, disabled: !!liveN, attrs: liveN ? { 'aria-describedby': 'ud-note-' + u.id } : {} }) : '';
      if (!real && !list.length) return;
      if (filtered && !shown.length) return;
      if (units.length && u.id !== '#top') html += '<tr class="table__group"' + (canS && !filtered ? ' data-drop="' + mv + '"' : '') + '><td colspan="' + cols + '"><div class="row"><span>' + esc(u.name) + '</span><span class="small muted">' + list.length + ' 則</span><span class="grow"></span>' +
        (canS ? btn(real ? '上移單元' : '上移「' + u.name + '」', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true, act: 'u-move', data: { id: mv, dir: -1 }, disabled: ui === 1, attrs: { id: 'um-up-' + mv } }) + btn(real ? '下移單元' : '下移「' + u.name + '」', { variant: 'ghost', sm: true, icon: 'arrow-down', iconOnly: true, act: 'u-move', data: { id: mv, dir: 1 }, disabled: ui === last, attrs: { id: 'um-dn-' + mv } }) : '') +
        (real && canS ? btn('修改單元名稱', { variant: 'ghost', sm: true, icon: 'edit', iconOnly: true, act: 'u-rename', data: { id: u.id } }) + delBtn : '') +
        (real && canE ? btn('新增', { variant: 'ghost', sm: true, icon: 'plus', act: 'u-new', data: { id: u.id }, attrs: { 'aria-label': '在「' + u.name + '」新增導覽內容' } }) : '') + '</div></td></tr>';
      html += shown.map((g, i) => row(g, i, shown.length)).join('') || '<tr class="table__empty"' + (canS && !filtered ? ' data-drop="' + mv + '"' : '') + '><td colspan="' + cols + '">這個單元還沒有導覽內容。' + (canS ? '可以把導覽拖到這裡。' : '') + '</td></tr>';
    });
    if (!html) html = '<tr class="table__empty"><td colspan="' + cols + '">' + (filtered ? '沒有符合條件的導覽內容。 ' + btn('清除篩選', { variant: 'ghost', sm: true, act: 'x-clear' }) : '') + '</td></tr>';
    const allOn = all.length && all.every(g => X.sel.includes(g.id));
    const table = all.length ? '<div class="tablewrap"><table class="table"><caption class="sr-only">導覽內容</caption><thead><tr>' + (canB ? '<th scope="col" class="table__pick"><label class="check"><input type="checkbox" data-change="g-pick-all"' + (allOn ? ' checked' : '') + '><span class="sr-only">全選</span></label></th>' : '') + (canS ? '<th scope="col">順序</th>' : '') + '<th scope="col">編號</th><th scope="col">名稱</th><th scope="col">類型</th><th scope="col">待處理</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody data-drag="x-guides" data-drag-pos>' + html + '</tbody></table></div>'
      : UI.empty({ icon: 'audio', title: '這檔展覽還沒有導覽內容', desc: '新增第一則，觀眾就能在展場聽到或讀到介紹。', action: canE ? '<a class="btn" href="#/guides/new?ex=' + rec.id + '">' + icon('plus') + '<span>新增導覽內容</span></a>' : '' });
    return '<div class="toolbar">' + UI.search({ id: 'x-q', label: '搜尋導覽內容', value: X.q, placeholder: '搜尋名稱或三位數編號', act: 'xq' }) + '<div class="row" role="group" aria-label="依待處理項目篩選">' + issueChips(counts, X.issue) + '</div></div>' +
      '<section class="card"><div class="card__head"><h2 class="card__title">導覽結構</h2><span class="card__meta">' + all.length + ' 則導覽內容' + (units.length ? '・' + units.length + ' 個單元' : '') + '</span><span class="card__grow"></span>' +
      (all.length ? btn('匯出 CSV', { sm: true, variant: 'ghost', icon: 'download', act: 'x-export' }) : '') + (canE ? btn('下載範本', { sm: true, variant: 'ghost', icon: 'download', act: 'x-template', attrs: { 'aria-label': '下載匯入用的 CSV 範本' } }) + UI.filePick('匯入 CSV', { sm: true, icon: 'upload', accept: '.csv,text/csv', act: 'x-import', aria: '匯入導覽內容 CSV' }) : '') +
      (canS ? btn('新增單元', { sm: true, variant: 'ghost', icon: 'plus', act: 'u-add' }) : '') + (canE ? '<a class="btn btn--sm" href="#/guides/new?ex=' + rec.id + '">' + icon('plus') + '<span>新增導覽內容</span></a>' : '') + '</div>' +
      '<div class="card__body card__body--flush" id="x-table">' + table + '</div>' +
      /* 放在表格後面、黏在視窗底部：出現時不推動列表，捲到哪裡都看得到 */
      (X.sel.length ? '<div class="bulkbar" role="region" aria-label="批次上下架"><span class="bulkbar__count">已選 ' + X.sel.length + ' 則</span>' + btn('取消選取', { variant: 'ghost', sm: true, act: 'g-pick-none' }) + '<span class="grow"></span>' +
        btn('下架選取的', { sm: true, act: 'g-bulk', data: { mode: 'unpublish' } }) + btn('上架選取的', { sm: true, act: 'g-bulk', data: { mode: 'publish' } }) + '</div>' : '') + '</section>';
  }
  function imgField(o) {
    const src = Store.imgSrc(o.file);
    return '<div class="imgfield" id="' + o.id + '" tabindex="-1">' + (src ? '<img class="imgfield__preview" src="' + esc(src) + '" alt="' + esc(o.alt || '') + '">' : '<div class="imgfield__blank"' + (o.error ? ' aria-invalid="true"' : '') + '>' + icon('image', 'ic--lg') + '</div>') +
      '<div>' + UI.fileRow({ icon: 'image', title: o.title, file: o.file, error: o.upErr || (o.error && !o.file ? o.error : ''), blank: o.blank || '尚未上傳，JPG 或 PNG，5 MB 以內',
        actions: o.ro ? '' : UI.filePick(o.file ? '更換圖片' : '上傳圖片', { sm: true, accept: 'image/*', act: o.act, data: o.data, aria: (o.file ? '更換' : '上傳') + o.title }) + (o.more || '') + (o.file && o.removable ? btn('移除' + o.title, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: o.act + '-remove', data: o.data }) : '') }) + (o.below || '') + '</div></div>';
  }
  /* 展區與平面圖：展覽選在哪一區（哪一層都可以，常設展也一樣），展櫃平面圖跟著展覽，一起存草稿、上架或更新 */
  function xRoom(rec) {
    const d = X.d, ro = !Store.can('edit', rec.id), R = xRooms(), use = Store.roomUse('live'), r = R[d.room], pl = Store.planOf(d), clash = Store.roomClash(rec.id, d.room), other = k => use[k] && use[k].id !== rec.id, fl = r ? r.floor : rec.feed.floor;
    return '<section class="card"><div class="card__head"><h2 class="card__title">展區與平面圖</h2><span class="card__meta">觀眾在 ' + fl + ' 地圖上看到的位置與展櫃</span></div><div class="card__body"><div class="split"><div class="stack stack--sm">' +
      UI.mapView(st().maps[fl], KIT.planPins(rec.id, fl).map((p, i) => ({ id: 'p' + i, x: p.x, y: p.y, kind: 'guide', label: '導覽點位' })), { shapes: r ? [{ points: r.area }] : [], over: KIT.planOver(fl, { first: rec.id, over: { id: rec.id, snap: d } }), alt: r ? '框起來的是' + r.name : '' }) + '</div><div>' +
      field('展區', select({ id: 'x-room', value: d.room || '', act: 'x-room', disabled: ro, options: [['', '還沒選展區']].concat(['1F', '2F', '4F'].flatMap(f => Object.keys(R).filter(k => R[k].floor === f)).map(k => [k, R[k].floor + ' ' + R[k].name + (other(k) ? '（現在是「' + KIT.exShort(Store.exhibit(use[k].id)) + '」）' : '')])) }), { id: 'x-room', hint: r ? '' : '沒選展區照樣可以上架，只是前臺地圖上找不到這檔展覽。清單裡沒有的，到「樓層底圖與展區」新增。' }) +
      (clash ? '<div class="mt-3">' + UI.notice({ kind: 'warn', text: r.name + '現在是「' + KIT.exShort(clash) + '」。可以先準備草稿，上架前先把它下架或換展區。' }) + '</div>' : '') +
      '<div class="mt-4">' + UI.fileRow({ icon: 'file', title: '展櫃平面圖', file: pl, error: X.upErr.plan, blank: !r ? '先選展區，再放平面圖' : d.room === 'p1' ? '2F 底圖已經畫出展品，沒有平面圖也可以。支援 PNG、JPG、SVG' : '還沒有平面圖。支援 PNG、JPG、SVG',
        actions: (pl && !pl.builtin ? btn(ro ? '查看位置' : '調整位置', { sm: true, icon: 'pin', act: 'x-plan-align' }) : '') + (ro || !r ? '' : UI.filePick(pl ? '更換' : '上傳', { sm: true, accept: '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml', act: 'x-plan', aria: (pl ? '更換' : '上傳') + '展櫃平面圖' }) + (pl ? btn('移除展櫃平面圖', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'x-plan-remove' }) : '')) }) + '</div></div></div></div></section>';
  }
  async function xPlanAlign() {
    const d = X.d, p = Store.planOf(d), r = xRooms()[d.room]; if (!p || p.builtin) return;
    const src = Store.fileSrc(p); if (!src) { UI.toast('找不到圖檔，請重新上傳', { kind: 'error' }); return; }
    const pins = KIT.planPins(X.id, r.floor), n = pins.length;
    const v = await UI.planAligner({ title: '對齊平面圖：' + r.name, map: st().maps[r.floor], area: r.area, src, img: p, value: p.at, home: KIT.planHome(r.area, p), others: pins, readonly: !Store.can('edit', X.id), note: '對齊時圖會半透明，前臺顯示原本的顏色。' + (n ? '灰色小點是這檔展覽的導覽點位，不會跟著圖移動。' : '') });
    if (!v || !X || X.d !== d || JSON.stringify(v) === JSON.stringify(p.at)) return;
    d.plan = Object.assign({}, p, { at: v }); App.paint(true); if (n) UI.toast('平面圖位置改好了。導覽點位沒有跟著移動，存檔後到「導覽點位」確認');
  }
  /* 上傳後照前臺的框裁給館方看。前臺都從圖片正中間裁；沒有橫式圖時，卡片與小圖也用主圖 */
  function xCrops() {
    const d = X.d, h = Store.imgSrc(d.hero || d.card), c = Store.imgSrc(d.card || d.hero); if (!h) return '';
    const one = (k, src, label) => '<figure class="crop"><div class="crop__box crop__box--' + k + '"><img src="' + esc(src) + '" alt=""></div><figcaption>' + label + '</figcaption></figure>';
    return '<div class="mt-5" id="x-crops"><p class="field__label">在前臺的樣子</p><div class="crops mt-2">' + one('page', h, '展覽頁，下方會放展覽名稱') + one('card', c, '首頁、展覽列表和地圖的卡片') + one('small', c, '找展覽的小圖') + '</div></div>';
  }
  /* 比例不合只提醒，不擋上傳 */
  function xRatio(k) {
    const f = X.d[k]; if (!f || !f.w || !f.h) return '';
    const r = f.w / f.h, t = k === 'card' ? (r < 1.3 ? '這張不是橫圖，卡片會裁掉上下。' : r > 2.4 ? '這張偏扁，卡片會裁掉左右兩邊。' : '')
      : r > 1.15 ? '這張是橫圖，展覽頁會裁掉左右兩邊。' : r < .65 ? '這張偏長，前臺會裁掉上下。' : r < .9 && !X.d.card ? '這張是直圖，卡片會裁掉上下，可以另外上傳橫式圖。' : '';
    return t ? '<p class="crop__tip mt-2">' + icon('alert', 'ic--sm') + '<span>' + t + '看下方「在前臺的樣子」，重點沒被切到就可以用。</span></p>' : '';
  }
  function xBasic(rec) {
    const f = rec.feed, d = X.d, ro = !Store.can('edit', rec.id), miss = X.showErr ? xMissing() : [];
    return '<section class="card"><div class="card__head"><h2 class="card__title">基本資料</h2></div><div class="card__body">' +
      UI.feed({ url: OFFICIAL, state: X.sync, at: UI.fmtTime(rec.sync.at), disabled: ro, rows: [['展覽名稱', f.name], ['類型', f.type], ['展期', f.date || '常設'], ['樓層與展室', f.floor + ' ' + f.room], ['展覽介紹', f.intro]] }) + '</div></section>' +
      '<section class="card"><div class="card__head"><h2 class="card__title">圖片</h2></div><div class="card__body">' +
      imgField({ id: 'x-hero', title: '主圖', file: d.hero, alt: d.heroAlt, act: 'x-hero', ro, upErr: X.upErr.hero, error: miss.some(m => m.field === 'x-hero') ? '上架前要上傳主圖' : '',
        below: '<p class="field__hint">所有位置都能用。建議正方形 1400 × 1400，重點放中間。</p>' + xRatio('hero') + '<div class="mt-4">' + field('主圖替代文字', input({ id: 'x-alt', value: d.heroAlt, bind: 'heroAlt', disabled: ro, error: X.showErr && !d.heroAlt.trim(), hint: 1 }), { id: 'x-alt', req: '上架必填', error: X.showErr && !d.heroAlt.trim() ? '描述圖片內容' : '', hint: '描述圖片裡有什麼，使用報讀軟體的觀眾會聽到這段文字。' }) + '</div>' }) +
      '<div class="mt-5">' + imgField({ id: 'x-card', title: '橫式圖', file: d.card, act: 'x-card', ro, removable: true, blank: '選填，沒有就用主圖。JPG 或 PNG，5 MB 以內', upErr: X.upErr.card, below: '<p class="field__hint">用在首頁、展覽列表和地圖的卡片。建議 5:3，1500 × 900。有橫式圖時，主圖可以改放直式 1000 × 1400，展覽頁最完整。</p>' + xRatio('card') }) + '</div>' + xCrops() + '</div></section>' + xRoom(rec);
  }
  function xExtras(rec) {
    const ro = !Store.can('edit', rec.id), list = X.d.extras;
    return '<section class="card"><div class="card__head"><h2 class="card__title">補充資料</h2><span class="card__grow"></span>' +
      (ro ? '' : btn('加入影片連結', { sm: true, icon: 'link', act: 'x-video' }) + UI.filePick('上傳 PDF', { sm: true, accept: 'application/pdf,.pdf', act: 'x-pdf' })) + '</div><div class="card__body">' +
      (X.upErr.pdf ? UI.notice({ kind: 'error', text: X.upErr.pdf }) : '') +
      (list.length ? list.map((x, i) => UI.fileRow({ icon: x.kind === 'pdf' ? 'file' : 'video', title: x.name, file: x.kind === 'pdf' ? { name: 'PDF', size: x.size } : { name: x.url },
        actions: ro ? '' : btn('移除 ' + x.name, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'x-extra-remove', data: { i } }) })).join('')
        : UI.empty({ sm: true, icon: 'file', title: '還沒有補充資料', desc: '可以放展覽手冊 PDF 或導讀影片，觀眾會在展覽頁看到。' })) + '</div></section>';
  }
  function xSave(mode) {
    const rec = Store.exhibit(X.id), live = rec.status === 'published';
    if (mode !== 'draft' && xMissing().length) { X.showErr = true; X.tab = 'basic'; App.paint(true); UI.announce('還有 ' + xMissing().length + ' 項沒完成，不能' + (live ? '更新' : '上架')); const s = document.getElementById('x-errsum'); if (s) { s.scrollIntoView({ block: 'center' }); s.focus(); } return false; }
    /* 更新前再檢查：不能讓已上架導覽的線上版本指到不存在的單元 */
    const lo = mode === 'draft' ? [] : Store.liveOrphansAfter(X.id, X.d.units, X.d.unitOf);
    if (lo.length) { X.liveErr = lo; X.tab = 'structure'; App.paint(true); UI.announce('有 ' + lo.length + ' 則已上架的導覽還在要刪除的單元，不能' + (live ? '更新' : '上架')); const s = document.getElementById('x-errsum'); if (s) { s.scrollIntoView({ block: 'center' }); s.focus(); } return false; }
    const m = mode === 'draft' ? 'draft' : live ? 'update' : 'publish';
    Store.saveExhibit(X.id, X.d, m); const tab = X.tab; xInit(X.id); X.tab = tab; App.paint(true);
    UI.toast(m === 'draft' ? '草稿已儲存（第 ' + Store.curV(rec) + ' 版）' : m === 'update' ? '已更新，線上換成第 ' + Store.curV(rec) + ' 版' : '已上架，觀眾現在看得到這檔展覽');
    return true;
  }
  function nameDialog(title, label, value, cb) {
    UI.dialog({ title, body: field(label, input({ id: 'nd-name', value, attrs: { 'data-autofocus': true, maxlength: 40 } }), { id: 'nd-name' }) + '<p class="field__error hide" id="nd-err">' + icon('alert-circle', 'ic--sm') + '<span>請填寫名稱</span></p>',
      foot: btn('取消', { act: 'dlg-close' }) + btn('儲存', { variant: 'primary', act: 'ok' }),
      onMount(root, c) { root.querySelector('#nd-name').addEventListener('keydown', e => { if (e.key === 'Enter') root.querySelector('[data-act="ok"]').click(); }); },
      onAct(a, el, c) { if (a !== 'ok') return; const i = c.root.querySelector('#nd-name'), v = i.value.trim(); if (!v) { i.setAttribute('aria-invalid', 'true'); c.root.querySelector('#nd-err').classList.remove('hide'); i.focus(); return; } c.close(); cb(v); } });
  }
  App.page('exhibit', {
    route: /^exhibits\/([^/]+)$/, nav: 'exhibits',
    title: () => (X ? Store.exhibit(X.id).feed.name : '找不到展覽'),
    enter(ctx) { xInit(ctx.params[0]); KIT.onDrag('x-guides', xDrop); },
    dirty: xDirty, leave: cb => leaveDialog(() => xSave('draft'), () => orphanNote(Store.orphansAfter(X.id, X.d.units, Store.unitsOf(X.id), X.d.unitOf, Store.draftUnitOf(X.id))))(cb),
    preview: () => (X ? { go: 'ex:' + X.id, label: Store.exhibit(X.id).feed.name, recs: [[Store.exhibit(X.id), X.id]], note: m => ((Store.viewSnap(Store.exhibit(X.id), X.id, m).extras || []).length ? '補充資料在前臺還沒有對應的版面，預覽看不到。' : '') } : {}),
    reveal(id) { if (/^x-(alt|hero|card|room)$/.test(id) && X.tab !== 'basic') { X.tab = 'basic'; App.paint(true); } },
    render() {
      if (!X) return '<div class="page page--narrow"><div class="card">' + UI.empty({ icon: 'search', title: '找不到這檔展覽', action: '<a class="btn" href="#/exhibits">回到展覽列表</a>' }) + '</div></div>';
      if (!Store.can('view', X.id)) { App.setDenied(true); return App.noAccess('這檔展覽'); }
      const rec = Store.exhibit(X.id), miss = X.showErr ? xMissing() : [];
      return '<div class="page"><div class="pagehead pagehead--sticky" id="x-head">' + xHead() + '</div>' + readonlyNote(X.id) +
        (miss.length ? UI.notice({ kind: 'error', id: 'x-errsum', title: '還有 ' + miss.length + ' 項沒完成，不能上架', list: miss })
          : X.liveErr && X.liveErr.length ? UI.notice({ kind: 'error', id: 'x-errsum', title: '有 ' + X.liveErr.length + ' 則已上架的導覽還在要刪除的單元，不能' + (rec.status === 'published' ? '更新' : '上架'), text: '先進這幾則的編輯頁按「更新」，讓線上版本換到其他單元；或保留原本的單元。', list: X.liveErr.map(x => ({ text: Store.guideName(x.g) + '：線上版本還在「' + x.unit + '」' })) }) : '') +
        UI.tabs([{ k: 'structure', label: '導覽結構' }, { k: 'basic', label: '基本資料與圖片' }, { k: 'extras', label: '補充資料' }], X.tab, 'xtab', { label: '展覽編輯分頁' }) +
        '<div role="tabpanel" aria-labelledby="tab-xtab-' + X.tab + '">' + (X.tab === 'basic' ? xBasic(rec) : X.tab === 'extras' ? xExtras(rec) : xStructure(rec)) + '</div></div>';
    },
    onField(path, v) { setPath(X.d, path, v); App.patch('x-head', xHead()); },
    files: {
      'x-hero'(f) { UI.readImage(f).then(m => { X.d.hero = { mid: Store.addMedia(m), name: m.name, size: m.size, w: m.w, h: m.h }; X.upErr.hero = ''; App.paint(true); }).catch(e => { X.upErr.hero = e.message; App.paint(true); }); },
      'x-card'(f) { UI.readImage(f).then(m => { X.d.card = { mid: Store.addMedia(m), name: m.name, size: m.size, w: m.w, h: m.h }; X.upErr.card = ''; App.paint(true); }).catch(e => { X.upErr.card = e.message; App.paint(true); }); },
      'x-plan'(f) {
        const d = X.d;
        UI.readPlan(f).then(m => {
          if (!X || X.d !== d || !xRooms()[d.room]) return;   /* 讀檔時離開了這一頁 */
          d.plan = { mid: Store.addMedia(m), name: m.name, size: m.size, w: m.w, h: m.h, at: KIT.planHome(xRooms()[d.room].area, m) }; X.upErr.plan = '';
          App.paint(true); xPlanAlign();
        }).catch(e => { if (X) { X.upErr.plan = e.message; App.paint(true); } });
      },
      'x-import'(f) { BATCH.importFile(f, X.id, X.d.units); },
      'x-pdf'(f) {
        if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) X.upErr.pdf = '這個檔案不是 PDF，請換一個檔案。'; else if (f.size > 20 * 1048576) X.upErr.pdf = 'PDF 超過 20 MB，請壓縮後再上傳。';
        else { X.upErr.pdf = ''; X.d.extras.push({ kind: 'pdf', name: f.name.replace(/\.pdf$/i, ''), size: f.size }); }
        App.paint(true);
      },
    },
    acts: {
      xtab(el) { X.tab = el.dataset.k; App.paint(true); const t = document.getElementById('tab-xtab-' + X.tab); if (t) t.focus(); },
      xq(el) { X.q = el.value; const rec = Store.exhibit(X.id), tmp = document.createElement('div'); tmp.innerHTML = xStructure(rec); App.patch('x-table', tmp.querySelector('#x-table').innerHTML); },
      issue(el) { X.issue = X.issue === el.dataset.k ? '' : el.dataset.k; App.paint(true); },
      'x-clear'() { X.q = ''; X.issue = ''; App.paint(true); },
      'save-draft'() { xSave('draft'); }, publish() { xSave('publish'); },
      async unpublish() {
        const rec = Store.exhibit(X.id);
        const ok = await UI.confirm({ title: '下架「' + rec.feed.name + '」？', ok: '下架', danger: true, body: '<p>下架後，觀眾在首頁和展覽列表就看不到這檔展覽。</p><p>圖片、導覽內容、翻譯與版本都會保留，之後可以再上架。</p>' });
        if (!ok) return; Store.unpublishExhibit(X.id); App.paint(true); UI.toast('已下架，資料都保留著');
      },
      versions() { const rec = Store.exhibit(X.id); openVersions({ rec, diff: Store.diffExhibit, canEdit: Store.can('edit', X.id), canGo: Store.canGo(rec, X.id), dirty: xDirty,
        note: n => { const v = rec.versions.find(x => x.n === n); const mv = Store.guidesOf(X.id).filter(g => v.snap.place && v.snap.place[g.id] != null && v.snap.place[g.id] !== Store.placeOf(g, v.snap.unitOf || {})).length; return orphanNote(Store.orphansAfter(X.id, X.d.units, v.snap.units || rec.units, X.d.unitOf, v.snap.unitOf || {})) + (mv ? '<p>有 ' + mv + ' 則導覽在第 ' + n + ' 版之後換過單元，還原後會留在現在的單元，要移回去請在導覽結構拖曳。</p>' : ''); }, restore(n) { const nn = Store.restoreExhibit(X.id, n), tab = X.tab; xInit(X.id); X.tab = tab; App.paint(true); UI.toast('第 ' + n + ' 版的內容已存成第 ' + nn + ' 版草稿，' + PX.goLive(rec, Store.canGo(rec, X.id))); } }); },
      'feed-sync'() { if (X.sync) return; X.sync = 'busy'; App.paint(true); const id = X.id; setTimeout(() => { if (!X || X.id !== id) return; Store.syncExhibit(id); X.sync = ''; if (App.ctx.id === 'exhibit') App.paint(true); UI.toast('已同步，官網資料沒有變動'); }, 1200); },
      'x-room'(el) {
        const d = X.d, had = d.room, was = xRooms()[had]; d.room = el.value; const r = xRooms()[d.room];
        if (r && d.plan && d.plan.at) d.plan = Object.assign({}, d.plan, { at: KIT.planHome(r.area, d.plan) });   /* 換展區：圖放進新的展區，再由館方對齊 */
        App.paint(true); const s = document.getElementById('x-room'); if (s) s.focus();
        const n = was ? KIT.planPins(X.id, was.floor).length : 0; if (r && n) UI.toast('這檔展覽有 ' + n + ' 個導覽點位還在原本的展區，存檔後到「導覽點位」移到' + r.name);
      },
      'x-plan-align'() { xPlanAlign(); },
      'x-plan-remove'() { X.d.plan = null; App.paint(true); },
      'x-card-remove'() { X.d.card = null; X.upErr.card = ''; App.paint(true); },
      'x-extra-remove'(el) { X.d.extras.splice(+el.dataset.i, 1); App.paint(true); },
      'x-video'() {
        UI.dialog({ title: '加入影片連結', body: field('影片名稱', input({ id: 'xv-name', value: '', attrs: { 'data-autofocus': true } }), { id: 'xv-name' }) + field('影片網址', input({ id: 'xv-url', value: '', placeholder: 'https://', hint: 1 }), { id: 'xv-url', hint: '貼上 YouTube 或 imedia 的影片網址。' }) + '<p class="field__error hide mt-2" id="xv-err">' + icon('alert-circle', 'ic--sm') + '<span>請填寫名稱，網址要以 https:// 開頭</span></p>',
          foot: btn('取消', { act: 'dlg-close' }) + btn('加入', { variant: 'primary', act: 'ok' }),
          onAct(a, el, c) { if (a !== 'ok') return; const n = c.root.querySelector('#xv-name').value.trim(), u = c.root.querySelector('#xv-url').value.trim(); if (!n || !/^https:\/\/\S+\.\S+/.test(u)) { c.root.querySelector('#xv-err').classList.remove('hide'); c.root.querySelector(!n ? '#xv-name' : '#xv-url').focus(); return; } X.d.extras.push({ kind: 'video', name: n, url: u }); c.close(); App.paint(true); } });
      },
      'x-template'() { BATCH.templateCsv(X.id); },
      'x-export'() { BATCH.exportCsv(X.id); },
      /* 單元與順序改的是展覽草稿，按「存草稿」或「更新」才寫進去 */
      'u-add'() { nameDialog('新增單元', '單元名稱', '', v => { X.d.units.push({ id: 'u' + Date.now().toString(36) + 'n', name: v }); xRefresh(); }); },
      'u-rename'(el) { const u = X.d.units.find(x => x.id === el.dataset.id); nameDialog('修改單元名稱', '單元名稱', u.name, v => { u.name = v; xRefresh(); }); },
      'u-move'(el) {
        /* 單元和「無單元」群組排在同一列裡一起換位置；群組沒有導覽時不參與 */
        const us = X.d.units, id = el.dataset.id === 'none' ? '' : el.dataset.id, none = xHasNone(), seq = us.map(u => u.id); if (none) seq.splice(xLoose(), 0, '');
        const i = seq.indexOf(id), j = i + +el.dataset.dir; if (i < 0 || j < 0 || j >= seq.length) return;
        [seq[i], seq[j]] = [seq[j], seq[i]]; if (none) X.d.loose = seq.indexOf(''); X.d.units = seq.filter(Boolean).map(x => us.find(u => u.id === x)); xRefresh(); const b = document.getElementById((+el.dataset.dir < 0 ? 'um-up-' : 'um-dn-') + el.dataset.id); if (b && !b.disabled) b.focus();
      },
      'u-del'(el) { const i = X.d.units.findIndex(x => x.id === el.dataset.id), lo = xLoose(); X.d.units = X.d.units.filter(x => x.id !== el.dataset.id); X.d.loose = i >= 0 && i < lo ? lo - 1 : lo; xRefresh(); },
      /* 在單元裡新增：單元還沒存檔就先存展覽草稿，新增頁才選得到這個單元 */
      'u-new'(el) {
        const id = X.id, uid = el.dataset.id;
        if (xDirty()) { Store.saveExhibit(id, X.d, 'draft'); xInit(id); UI.toast('已先把這檔展覽目前的修改存成草稿（第 ' + Store.curV(Store.exhibit(id)) + ' 版）'); }
        App.go('guides/new?ex=' + id + '&unit=' + uid);
      },
      'g-move'(el) {
        const g = Store.guide(el.dataset.id), o = X.d.order, ord = xOrd;
        const sibs = Store.guidesOf(X.id).filter(x => xKey(x) === xKey(g)).sort((a, b) => ord(a) - ord(b)), i = sibs.indexOf(g), j = i + +el.dataset.dir;
        if (j < 0 || j >= sibs.length) return; const a = ord(sibs[i]); o[sibs[i].id] = ord(sibs[j]); o[sibs[j].id] = a;
        xRefresh(); const b = document.getElementById((+el.dataset.dir < 0 ? 'gm-up-' : 'gm-dn-') + el.dataset.id); if (b && !b.disabled) b.focus();
      },
      'g-pick'(el) { X.sel = el.checked ? X.sel.concat(el.dataset.id) : X.sel.filter(x => x !== el.dataset.id); App.paint(true); },
      'g-pick-all'(el) { X.sel = el.checked ? Store.guidesOf(X.id).map(g => g.id) : []; App.paint(true); },
      'g-pick-none'() { X.sel = []; App.paint(true); },
      'g-bulk'(el) { bulkDialog(el.dataset.mode); },
      'g-del'(el) { deleteGuide(el.dataset.id, () => { X.sel = X.sel.filter(x => x !== el.dataset.id); const b = JSON.parse(X.base); [X.d, b].forEach(s => { delete s.order[el.dataset.id]; if (s.unitOf) delete s.unitOf[el.dataset.id]; }); X.base = JSON.stringify(b); App.paint(true); }); },
    },
  });
  const xRefresh = () => App.paint(true);
  /* 拖曳導覽：to＝放在哪一則的前或後；to 是 null＝放在單元標題或空的單元上（排到那個單元的第一則）。
     順序沿用原本那組號碼重新分配，拖回原位就等於沒有修改 */
  function xDrop(from, to, pos, group) {
    const g = Store.guide(from), t = to && Store.guide(to); if (!g || !Store.can('structure', X.id)) return;
    const unit = t ? xKey(t) : group === 'none' ? '' : group, was = xKey(g); if (unit === '#top' || was === '#top') return;
    const all = Store.guidesOf(X.id).sort((a, b) => xOrd(a) - xOrd(b)), vals = all.map(xOrd), rest = all.filter(x => x !== g);
    let i = t ? rest.indexOf(t) + (pos === 'after' ? 1 : 0) : rest.findIndex(x => xKey(x) === unit); if (i < 0) i = rest.length;
    const inUnit = list => list.filter(x => xKey(x) === unit && x !== g).length, n = inUnit(rest.slice(0, i)) + 1;
    if (unit === was && all.filter(x => xKey(x) === was).indexOf(g) + 1 === n) return;
    rest.splice(i, 0, g); const uniq = new Set(vals).size === vals.length; rest.forEach((x, k) => { X.d.order[x.id] = uniq ? vals[k] : k; });
    if (unit !== was) {
      const raw = Store.cur(g).unit || '', of = X.d.unitOf || (X.d.unitOf = {}); delete of[from];
      if (xKey(g) !== unit) of[from] = { from: raw, to: unit };
    }
    xRefresh();
    const u = X.d.units.find(x => x.id === unit), msg = '「' + Store.guideName(g) + '」移到' + (unit !== was ? '「' + (u ? u.name : Store.ORPHAN) + '」' : '') + '第 ' + n + ' 則';
    UI.toast(msg + '，存檔後生效');
  }
  /* 批次上下架：先列出會處理幾則、哪幾則略過與原因，確認後才動 */
  async function bulkDialog(mode) {
    const pub = mode === 'publish', go = [], skip = [];
    X.sel.map(Store.guide).filter(Boolean).forEach(g => {
      const s = Store.statusOf(g), name = Store.guideName(g);
      if (pub) {
        if (s === 'published') return skip.push([name, '已經是線上版本']);
        /* 批次上架只處理還沒上架的；有修改未上線的要進編輯頁比對後按「更新」 */
        if (s === 'changed') return skip.push([name, '有未上線的修改，請進編輯頁按「更新」']);
        const miss = Store.guideChecks(Store.cur(g), g.id).must.filter(m => !m.ok).map(m => m.label);
        if (miss.length) return skip.push([name, '缺' + miss.join('、')]);
      } else if (g.status !== 'published') return skip.push([name, '目前沒有上架']);
      go.push(g.id);
    });
    const label = pub ? '上架' : '下架';
    const body = '<p>' + (go.length ? '會' + label + ' <b>' + go.length + '</b> 則導覽內容' + (pub ? '，觀眾馬上看得到。' : '，觀眾看不到，資料都保留。') : '選取的導覽內容都不能' + label + '。') + '</p>' +
      (skip.length ? '<p class="mt-4 strong">略過 ' + skip.length + ' 則</p><ul class="bullets">' + skip.map(([n, r]) => '<li>' + esc(n) + '：' + esc(r) + '</li>').join('') + '</ul>' : '');
    if (!go.length) { UI.dialog({ title: label + '選取的導覽內容', body, foot: btn('關閉', { variant: 'primary', act: 'dlg-close' }) }); return; }
    const ok = await UI.confirm({ title: label + ' ' + go.length + ' 則導覽內容？', body, ok: label + ' ' + go.length + ' 則', danger: !pub });
    if (!ok) return; Store.bulkGuides(go, mode); X.sel = []; App.paint(true); UI.toast('已' + label + ' ' + go.length + ' 則' + (skip.length ? '，略過 ' + skip.length + ' 則' : ''));
  }
  async function deleteGuide(id, done) {
    const rec = Store.guide(id), name = Store.guideName(rec);
    const ok = await UI.confirm({ title: '刪除「' + name + '」？', ok: '刪除', danger: true, body: '<p>這則導覽內容的文字、音檔、翻譯和所有版本都會刪除，無法復原。</p><p>只是暫時不給觀眾看的話，改用「下架」，資料會保留。</p>' });
    if (!ok) return; Store.deleteGuide(id); done(); UI.toast('已刪除「' + name + '」');
  }

  /* =====================================================================
     導覽內容編輯
     ===================================================================== */
  let G = null, keepLang = '', keepTrack = 'zh';
  /* AI 翻譯：從翻譯記憶取草稿（同一段繁中已經翻過的譯文）；取不到就是翻譯失敗 */
  function aiTranslate(d, l) {
    const n = d.name.zh.trim() ? Store.trMemory(d.name.zh, l) : '', t = d.text.zh.trim() ? Store.trMemory(d.text.zh, l) : '';
    const z = d.kind === 'voice' ? Store.descOf(d, 'zh') : '', s = z ? Store.trMemory(z, l) : '';
    return (d.name.zh.trim() && !n) || (d.text.zh.trim() && !t) || (z && !s) ? null : [n, t, s];
  }
  const gDesc = d => { d.desc = Object.assign({ zh: '', en: '', ja: '', ko: '' }, d.desc); return d; };
  function gInit(ctx) {
    const id = ctx.params[0];
    if (id === 'new') {
      const ex = ctx.query.ex; if (!Store.exhibit(ex)) { G = null; return; }
      const d = gDesc(Store.blankGuide(ex, ctx.query.unit || ''));
      G = { id: null, ex, d, base: JSON.stringify(d), lang: 'zh', track: 'zh', showErr: false, ai: '', upErr: {} };
    } else {
      const rec = Store.guide(id); if (!rec) { G = null; return; }
      const d = gDesc(Store.clone(Store.cur(rec)));
      G = { id, ex: rec.ex, d, base: JSON.stringify(d), lang: keepLang || 'zh', track: keepLang ? keepTrack : 'zh', showErr: false, ai: '', upErr: {} };
    }
    keepLang = '';
  }
  const gRec = () => (G.id ? Store.guide(G.id) : null);
  const gDirty = () => !!G && JSON.stringify(G.d) !== G.base;
  const gChecks = () => Store.guideChecks(G.d, G.id);
  const gRO = () => !Store.can('edit', G.ex);
  const gTitle = () => G.d.name.zh.trim() || (G.id ? '未命名的導覽內容' : '新增導覽內容');
  const txtLabel = () => (G.d.kind === 'voice' ? '逐字稿' : '介紹文字');
  /* 目前要顯示在欄位旁的錯誤。編號重複隨時顯示；其他只在按過上架被擋之後顯示 */
  function gErrors() {
    const d = G.d, e = {}, dup = d.kind === 'voice' && Store.findNo(d.no, G.id);
    if (dup) e['f-no'] = d.no + ' 已經被〈' + Store.guideName(dup) + '〉使用，請換一個編號';
    if (!G.showErr) return e;
    if (!d.name.zh.trim()) e['f-name-zh'] = '填寫繁體中文名稱';
    if (!d.text.zh.trim()) e['f-text-zh'] = '填寫繁體中文' + txtLabel();
    Store.altMiss(d).forEach(i => { e[Store.altField(i)] = '描述圖片內容'; });
    if (d.kind === 'voice' && !dup && !/^\d{3}$/.test(d.no)) e['f-no'] = '填寫三位數編號';
    return e;
  }
  function gHead() {
    const rec = gRec(), ex = Store.exhibit(G.ex);
    return editHead({ crumbs: [{ label: '展覽列表', href: '#/exhibits' }, { label: ex.feed.name, href: '#/exhibits/' + G.ex }, { label: gTitle() }], title: gTitle(), rec, dirty: gDirty(),
      extraTags: G.d.maint.on ? tag('維護中', 'warn', 'wrench') : '', canEdit: !gRO(), canGo: Store.canGo(rec, G.ex), canOff: Store.can('publish', G.ex) });
  }
  function gSummary() {
    if (!G.showErr) return '';
    const miss = gChecks().must.filter(m => !m.ok);
    return miss.length ? UI.notice({ kind: 'error', id: 'g-errsum', title: '還有 ' + miss.length + ' 項沒完成，不能上架', list: miss.map(m => ({ text: m.label + '：' + m.todo, field: m.field })) }) : '';
  }
  function gLangTabs() {
    return UI.tabs(st().langs.map(l => { const s = l.k === 'zh' ? null : Store.TR_STATE[Store.trState(G.d, l.k)]; return { k: l.k, label: l.n, lang: l.tag, extra: s ? tag(s.short, s.tag, s.tag === 'ai' ? 'sparkles' : null) : '' }; }), G.lang, 'glang', { cls: 'tabs--lang', label: '語言' });
  }
  /* 名稱和逐字稿（介紹文字）是同一份翻譯：在名稱或音檔區塊按 AI 翻譯、標為已審核，兩邊一起變 */
  function gTrHead(l) {
    const s = Store.trState(G.d, l), S = Store.TR_STATE[s], ro = gRO(), has = Store.hasTr(G.d, l), busy = G.ai === l;
    return tag(S.label, S.tag, s === 'ai' ? 'sparkles' : null) + '<span class="bilingual__grow">' + (busy ? '正在翻譯…' : S.note) + '</span>' +
      (ro ? '' : btn(has ? '重新翻譯' : 'AI 翻譯', { sm: true, variant: has ? 'ghost' : '', icon: 'sparkles', act: 'ai', data: { l }, busy }) +
        (s === 'ai' || s === 'draft' ? btn('標為已審核', { sm: true, icon: 'check', act: 'tr-review', data: { l }, disabled: busy }) : s === 'stale' ? btn('標為已更新', { sm: true, icon: 'check', act: 'tr-review', data: { l }, disabled: busy }) : ''));
  }
  /* 逐字稿／介紹文字的欄位。外文左邊是繁中對照 */
  function gTextField(l) {
    const d = G.d, tl = txtLabel(), ro = gRO(), busy = G.ai === l, err = gErrors()['f-text-zh'], tagL = st().langs.find(x => x.k === l).tag;
    if (l === 'zh') return field('繁體中文' + tl, textarea({ id: 'f-text-zh', value: d.text.zh, bind: 'text.zh', cls: 'textarea--tall', disabled: ro, error: err, hint: 1 }), { id: 'f-text-zh', req: '上架必填', error: err, hint: d.kind === 'voice' ? '音檔唸了什麼就寫什麼。觀眾可以邊聽邊看，外文翻譯也以這份為準。' : '觀眾在導覽頁讀到的文字，外文翻譯也以這份為準。' });
    return field(tl, textarea({ id: 'f-text-' + l, value: d.text[l], bind: 'text.' + l, cls: 'textarea--tall', disabled: ro || busy, lang: tagL, placeholder: busy ? '翻譯中…' : '' }), { id: 'f-text-' + l });
  }
  const gRef = (label, v, tall) => '<div class="field"><p class="field__label">' + label + '</p><div class="reftext' + (tall ? ' reftext--tall" tabindex="0" aria-label="繁體中文' + label : '') + '">' + esc(v) + '</div></div>';
  /* at：'name'（名稱卡）｜'audio'（音檔卡）。AI 翻譯失敗的訊息只出現在按下去的那一邊 */
  function gBilingual(l, at, ref, mine) {
    const tagL = st().langs.find(x => x.k === l).tag;
    return '<div class="bilingual__bar" id="g-trhead-' + at + '" role="status">' + gTrHead(l) + '</div>' + (G.aiErr === l && G.aiAt === at && G.ai !== l ? UI.notice({ kind: 'error', id: 'aifail', text: KIT.AI_FAIL, action: btn('再試一次', { sm: true, icon: 'refresh', act: 'ai', data: { l } }) }) : '') +
      '<div class="bilingual"><div class="bilingual__ref"><div class="bilingual__head">繁體中文（對照）</div>' + ref + '</div><div><div class="bilingual__head"><span lang="' + tagL + '">' + esc(langName(l)) + '</span></div>' + mine + '</div></div>';
  }
  /* 語音導覽另外寫的介紹文字（選填）。外文：繁中有填才需要 */
  function gDescField(l) {
    const d = G.d, ro = gRO(), busy = G.ai === l, tagL = st().langs.find(x => x.k === l).tag;
    if (l !== 'zh' && !Store.descOf(d, 'zh') && !Store.descOf(d, l)) return '<p class="small muted mt-4">繁體中文沒有另外填介紹文字，前臺會顯示逐字稿，這裡不用填。</p>';
    return field('介紹文字', textarea({ id: 'f-desc-' + l, value: d.desc[l], bind: 'desc.' + l, cls: 'textarea--tall', disabled: ro || busy, lang: l === 'zh' ? '' : tagL, hint: l === 'zh' }), { id: 'f-desc-' + l, req: l === 'zh' ? '選填' : '', hint: l === 'zh' ? '顯示在導覽頁的「介紹」。和逐字稿不同才填，留空就顯示逐字稿。' : '' });
  }
  /* 語音導覽的逐字稿在音檔卡，這裡是名稱與介紹文字；文字導覽的內容也在這裡 */
  function gCardText() {
    const d = G.d, l = G.lang, ro = gRO(), err = gErrors(), voice = d.kind === 'voice', tagL = st().langs.find(x => x.k === l).tag;
    const name = field('名稱', input({ id: 'f-name-' + l, value: d.name[l], bind: 'name.' + l, disabled: ro || G.ai === l, error: err['f-name-' + l], attrs: l === 'zh' ? { maxlength: 60 } : { lang: tagL } }), { id: 'f-name-' + l, req: l === 'zh' ? '上架必填' : '', error: err['f-name-' + l] });
    const body = l === 'zh' ? name + (voice ? gDescField('zh') : gTextField('zh')) : gBilingual(l, 'name', gRef('名稱', d.name.zh) + (!voice ? gRef(txtLabel(), d.text.zh, true) : Store.descOf(d, 'zh') ? gRef('介紹文字', d.desc.zh, true) : ''), name + (voice ? gDescField(l) : gTextField(l)));
    return '<section class="card" id="g-c-text"><div class="card__head"><h2 class="card__title">' + '名稱與介紹文字' + '</h2>' + (voice ? '<span class="card__meta">逐字稿在下面的「音檔與逐字稿」</span>' : '') + '</div><div id="g-langtabs">' + gLangTabs() + '</div><div class="card__body" role="tabpanel" aria-labelledby="tab-glang-' + l + '">' + body + '</div></section>';
  }
  /* 編號空著或重複時，直接給下一個可用的編號 */
  function noHint() {
    const d = G.d, free = !gRO() && (!d.no || Store.findNo(d.no, G.id)) ? Store.nextFreeNo(G.ex) : '';
    return '觀眾在展場輸入這個編號，就會聽到這一則。' + (free ? '下一個可用的編號是 ' + free + '。 <button type="button" class="linkbtn" data-act="use-no">使用 ' + free + '</button>' : '');
  }
  /* 單元選單：展覽草稿裡的單元都選得到，還沒上線的標「未上線」；原本的單元不在了就顯示成「無單元」 */
  function unitOpts() {
    const us = Store.unitsOf(G.ex), d = G.d, o = [['', Store.ORPHAN]].concat(us.map(u => [u.id, u.name + (Store.unitLive(G.ex, u.id) ? '' : '（未上線）')]));
    return o;
  }
  /* 在導覽結構拖到別的單元、展覽還沒更新：回傳要移過去的單元名稱 */
  function gMoved() { const r = gRec(); if (!r || (G.d.unit || '') !== (Store.cur(r).unit || '') || Store.placeOf(r) === (Store.cur(r).unit || '')) return ''; return Store.unitLabel(r); }
  function gCardBasic() {
    const d = G.d, ro = gRO(), err = gErrors(), home = Store.guidePlace(G.ex), voice = d.kind === 'voice';
    return '<section class="card"><div class="card__head"><h2 class="card__title">基本資料</h2></div><div class="card__body">' +
      '<div class="field"><p class="field__label" id="g-kind-l">導覽類型<span class="field__req">選一種</span></p>' + UI.radios('g-kind', [['voice', '語音導覽', '有音檔。觀眾可以聽、看逐字稿，也可以另外填介紹文字。'], ['text', '文字導覽', '沒有音檔，觀眾只看文字和圖片。']], d.kind, { by: 'g-kind-l', bind: 'kind', disabled: ro }) + '</div>' +
      ((unit, no) => (unit || no ? '<div class="fieldrow mt-4">' + unit + no + '</div>' : ''))(
        (unitOpts().length > 1 ? field('所屬單元', select({ id: 'f-unit', value: Store.unitsOf(G.ex).some(u => u.id === d.unit) ? d.unit : '', bind: 'unit', disabled: ro, options: unitOpts() }), { id: 'f-unit', hint: gMoved() ? '展覽草稿已經把這一則移到「' + gMoved() + '」，展覽按「更新」後生效。在這裡改選別的單元，就以這裡為準。' : d.unit && !Store.unitLive(G.ex, d.unit) && Store.unitsOf(G.ex).some(u => u.id === d.unit) ? '這個單元還沒上線，展覽按「更新」後觀眾才看得到。' : '' }) : ''),
        (voice ? field('三位數編號', input({ id: 'f-no', value: d.no, bind: 'no', cls: 'input--num', disabled: ro, error: err['f-no'], hint: 1, attrs: { inputmode: 'numeric', maxlength: 3, autocomplete: 'off' } }),
          { id: 'f-no', req: '上架必填', error: err['f-no'], hint: noHint() }) : '')) +
      '<div class="fieldrow mt-4">' + field('樓層', select({ id: 'f-floor', value: d.floor, bind: 'floor', disabled: ro, options: [['', '跟著展覽（' + home.floor + '）'], ['1F', '1F'], ['2F', '2F'], ['4F', '4F']] }), { id: 'f-floor' }) +
      field('展區', input({ id: 'f-zone', value: d.zone, bind: 'zone', disabled: ro, hint: 1 }), { id: 'f-zone', hint: '留空就跟著展覽，現在是「' + esc(home.zone) + '」。位置不同才填，例如「走廊延伸展區」。' }) + '</div></div></section>';
  }
  /* 圖片可以放多張，第一張是主圖；每一張都有自己的替代文字 */
  const gSetImgs = list => { const m = list[0] || { img: null, alt: '' }; G.d.img = m.img; G.d.alt = m.alt; G.d.more = list.slice(1); };
  function gCardImage() {
    const d = G.d, ro = gRO(), err = gErrors(), list = Store.guideImgs(d), n = list.length;
    return '<section class="card" id="g-c-img"><div class="card__head"><h2 class="card__title">圖片</h2><span class="card__meta">' + (n > 1 ? '共 ' + n + ' 張・第一張是主圖' : '可以放多張，第一張是主圖') + '</span><span class="card__grow"></span>' +
      (!ro && d.img ? UI.filePick('加一張圖片', { sm: true, icon: 'plus', accept: 'image/*', act: 'img-add' }) : '') + '</div><div class="card__body"><div class="imglist">' +
      list.map((x, i) => { const id = Store.altField(i), name = n > 1 ? '第 ' + (i + 1) + ' 張圖片' + (i ? '' : '（主圖）') : '圖片';
        return imgField({ id: i ? 'f-img-' + i : 'f-img', title: name, file: x.img, alt: x.alt, act: 'img', data: { i }, ro, removable: true, upErr: G.upErr['img' + i], error: G.showErr && !x.img ? '上架前要上傳一張圖片' : '',
          more: n > 1 ? btn('往前移', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true, act: 'img-move', data: { i, dir: -1 }, disabled: i === 0, attrs: { id: 'im-up-' + i } }) + btn('往後移', { variant: 'ghost', sm: true, icon: 'arrow-down', iconOnly: true, act: 'img-move', data: { i, dir: 1 }, disabled: i === n - 1, attrs: { id: 'im-dn-' + i } }) : '',
          below: '<div class="mt-4">' + field('替代文字', input({ id, value: x.alt, bind: i ? 'more.' + (i - 1) + '.alt' : 'alt', disabled: ro, error: err[id], hint: i ? 0 : 1, attrs: { maxlength: 120 } }), { id, req: '上架必填', error: err[id], hint: i ? '' : '描述圖片裡有什麼，使用報讀軟體的觀眾會聽到這段文字。' }) + '</div>' }); }).join('') + '</div>' +
      (G.upErr.imgadd ? '<div class="mt-4">' + UI.notice({ kind: 'error', text: G.upErr.imgadd }) + '</div>' : '') + '</div></section>';
  }
  /* 音檔與逐字稿：每個語言一列，逐字稿在同一列底下展開（一次展開一個語言，預設中文） */
  const gTrackText = t => (t.ui ? G.d.text[t.ui] : G.d.trackText[t.k]) || '';
  function gTrackSub(t) {
    const n = gTrackText(t).trim().length, s = t.ui && t.ui !== 'zh' ? Store.TR_STATE[Store.trState(G.d, t.ui)] : null;
    return '逐字稿：' + (n ? '已填 ' + n + ' 字' : '還沒填') + (s && n ? '・' + (s.short || s.label) : '');
  }
  function gCardAudio() {
    const d = G.d, ro = gRO();
    if (d.kind !== 'voice') return '';
    const rows = st().tracks.map(t => {
      const f = d.audio[t.k], src = Store.fileSrc(f), need = t.k === 'zh', has = t.ui || f || gTrackText(t).trim(), open = has && G.track === t.k;
      const sub = has ? '<br><span id="g-tsub-' + t.k + '">' + gTrackSub(t) + '</span>　<button type="button" class="linkbtn" id="g-tbtn-' + t.k + '" data-act="gtrack" data-k="' + t.k + '" aria-expanded="' + !!open + '" aria-controls="g-tpanel-' + t.k + '">' + (open ? '收合' : ro ? '看' : gTrackText(t).trim() ? '編輯' : '填寫') + '逐字稿<span class="sr-only">（' + esc(t.n) + '）</span></button>' : '';
      const panel = !open ? '' : '<div class="audiotext" id="g-tpanel-' + t.k + '">' + (t.ui === 'zh' ? gTextField('zh')
        : t.ui ? gBilingual(t.ui, 'audio', gRef('逐字稿', d.text.zh, true), gTextField(t.ui))
        : field(t.n + '逐字稿', textarea({ id: 'f-track-' + t.k, value: d.trackText[t.k] || '', bind: 'trackText.' + t.k, cls: 'textarea--tall', disabled: ro, hint: 1 }), { id: 'f-track-' + t.k, hint: '音檔唸了什麼就寫什麼，觀眾聽這個語言時會看到這份逐字稿。' })) + '</div>';
      return '<div class="audiorow' + (open ? ' is-open' : '') + '">' + UI.fileRow({ id: 'f-audio-' + t.k, icon: 'audio', title: t.n + (need ? '（上架必填）' : ''), file: f, sub, error: G.upErr['a-' + t.k] || (need && !f && G.showErr ? '上架前要上傳中文音檔' : ''), blank: '尚未上傳音檔',
        actions: (f && src ? btn('試聽' + t.n + '音檔', { sm: true, icon: 'play', iconOnly: true, act: 'audio-play', data: { k: t.k }, cls: 'audiobtn', attrs: { 'aria-pressed': 'false' } }) : '') +
          (ro ? '' : UI.filePick(f ? '更換' : '上傳', { sm: true, accept: 'audio/*,.mp3,.m4a,.wav', act: 'audio', data: { k: t.k }, aria: (f ? '更換' : '上傳') + t.n + '音檔' }) + (f ? btn('移除' + t.n + '音檔', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'audio-remove', data: { k: t.k } }) : '')) }) + panel + '</div>';
    }).join('');
    return '<section class="card" id="g-c-audio"><div class="card__head"><h2 class="card__title">音檔與逐字稿</h2><span class="card__meta">每個語言一個檔案，MP3、M4A 或 WAV</span></div><div class="card__body">' + rows + '</div></section>';
  }
  function gCardState() {
    const d = G.d, ro = gRO();
    return '<section class="card"><div class="card__head"><h2 class="card__title">展場狀態</h2></div><div class="card__body">' +
      toggle('文物維護中', d.maint.on, { id: 'f-maint', act: 'maint', disabled: ro }) +
      (d.maint.on ? '<div class="mt-4">' + field('給觀眾的說明', input({ id: 'f-maint-note', value: d.maint.note, bind: 'maint.note', disabled: ro, placeholder: '例：文物送修維護中，展櫃暫時以複製品展出', hint: 1, attrs: { maxlength: 80 } }), { id: 'f-maint-note', hint: '會顯示在導覽清單、導覽內頁和地圖上，導覽內容仍然可以聽。' }) + '</div>' : '') + '</div></section>';
  }
  /* 對應的手語影片：唯讀，對應關係在手語影片那邊設定；沒有就不顯示 */
  function gCardSigns() {
    if (!G.id) return '';
    const list = Store.itemsOf('signs').filter(r => (Store.cur(r).guides || []).includes(G.id)); if (!list.length) return '';
    return '<section class="card"><div class="card__head"><h2 class="card__title">對應的手語影片</h2><span class="card__meta">要改對應，到手語影片編輯頁</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">對應的手語影片</caption><thead><tr><th scope="col" class="table__grow">片名</th><th scope="col">狀態</th></tr></thead><tbody>' +
      list.map(r => '<tr><td><a class="table__name" href="#/signs/' + r.id + '">' + esc(Store.itemName('signs', r)) + '</a></td><td>' + statusTag(r) + '</td></tr>').join('') + '</tbody></table></div></div></section>';
  }
  const gClearImgErr = () => Object.keys(G.upErr).filter(k => k.startsWith('img')).forEach(k => { delete G.upErr[k]; });
  function gAfterImg(i) { App.paint(true); gLive(); const a = document.getElementById(Store.altField(i)); if (a && !a.value) a.focus(); }
  function gRail() { return UI.checklist(gChecks(), G.showErr, { live: !!gRec() && gRec().status === 'published', can: Store.canGo(gRec(), G.ex) }); }
  /* 輸入時只更新會變的小塊，不重畫整頁 */
  function gLive() {
    App.patch('g-head', gHead()); App.patch('g-rail', gRail()); App.patch('g-langtabs', gLangTabs());
    if (G.lang !== 'zh') App.patch('g-trhead-name', gTrHead(G.lang));
    if (G.d.kind === 'voice') { App.patch('f-no-hint', noHint()); if (G.track && G.track !== 'zh') App.patch('g-trhead-audio', gTrHead(G.track)); st().tracks.forEach(t => App.patch('g-tsub-' + t.k, gTrackSub(t))); }
    const sum = document.getElementById('g-summary'); if (sum && G.showErr) sum.innerHTML = gSummary();
    const errs = gErrors();
    ['f-name-zh', 'f-text-zh', 'f-no'].concat(Store.guideImgs(G.d).map((x, i) => Store.altField(i))).forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      let p = document.getElementById(id + '-err'); const msg = errs[id];
      if (msg) { el.setAttribute('aria-invalid', 'true'); if (!p) { p = document.createElement('p'); p.className = 'field__error'; p.id = id + '-err'; el.insertAdjacentElement('afterend', p); } p.innerHTML = icon('alert-circle', 'ic--sm') + '<span>' + esc(msg) + '</span>'; }
      else { el.removeAttribute('aria-invalid'); if (p) p.remove(); }
    });
    document.title = gTitle() + ' - ' + App.SITE;
  }
  function gSave(mode) {
    const rec = gRec(), live = rec && rec.status === 'published', d = G.d;
    if (d.kind === 'voice' && Store.findNo(d.no, G.id)) { UI.toast('編號 ' + d.no + ' 重複了，換一個才能儲存', { kind: 'error' }); App.focusField('f-no'); return false; }
    if (mode !== 'draft' && !gChecks().ready) {
      G.showErr = true; G.lang = 'zh'; if (!G.d.text.zh.trim()) G.track = 'zh';
      App.paint(true); gLive(); UI.announce('還有 ' + gChecks().must.filter(m => !m.ok).length + ' 項沒完成，不能' + (live ? '更新' : '上架'));
      const s = document.getElementById('g-errsum'); if (s) { s.scrollIntoView({ block: 'center' }); s.focus({ preventScroll: true }); }
      return false;
    }
    const snap = Store.tidyDesc(Store.clone(d)); if (snap.kind === 'text') snap.no = '';
    const m = mode === 'draft' ? 'draft' : live ? 'update' : 'publish', wasNew = !G.id;
    const out = Store.saveGuide(G.id, G.ex, snap, m);
    const v = Store.curV(out);
    UI.toast(m === 'draft' ? '草稿已儲存（第 ' + v + ' 版）' + (out.liveV ? '，觀眾看到的仍是第 ' + out.liveV + ' 版' : '') + (Store.canGo(out, G.ex) ? '' : '；內容管理者會在待處理看到這份草稿') : m === 'update' ? '已更新，線上換成第 ' + v + ' 版' : '已上架，觀眾現在看得到這一則');
    keepLang = G.lang; keepTrack = G.track;
    if (wasNew) App.go('guides/' + out.id, { replace: true, force: true });
    else { gInit({ params: [G.id], query: {} }); App.paint(true); }
    return true;
  }
  App.page('guide', {
    route: /^guides\/([^/]+)$/, nav: 'exhibits',
    title: () => (G ? gTitle() : '找不到導覽內容'),
    enter(ctx) { gInit(ctx); },
    dirty: gDirty, leave: cb => leaveDialog(() => gSave('draft'))(cb),
    preview() { if (!G) return {}; const rec = gRec(); return { go: 'guide:' + G.id, label: gTitle(), lang: G.lang, unsaved: !rec, recs: rec ? [[rec, G.ex], [Store.exhibit(G.ex), G.ex]] : [] }; },
    /* 要跳到的欄位藏在別的語言分頁、或收合的逐字稿裡：先切過去或展開。語音導覽的 f-text-* 在音檔卡 */
    reveal(id, lang) {
      const m = /^f-(name|text|track)-(\w+)$/.exec(id || ''), k = m ? m[2] : lang; if (!m && !lang) return;
      if (m && (m[1] === 'track' || (m[1] === 'text' && G.d.kind === 'voice'))) { if (G.track !== k) { G.track = k; App.paint(true); } } else if (G.lang !== k) { G.lang = k; App.paint(true); }
    },
    render() {
      if (!G) return '<div class="page page--narrow"><div class="card">' + UI.empty({ icon: 'search', title: '找不到這則導覽內容', desc: '它可能已經被刪除。', action: '<a class="btn" href="#/exhibits">回到展覽列表</a>' }) + '</div></div>';
      if (!Store.can('view', G.ex)) { App.setDenied(true); return App.noAccess('這檔展覽的導覽內容'); }
      if (!G.id && gRO()) { App.setDenied(true); return App.noAccess('新增導覽內容'); }
      return '<div class="page"><div class="pagehead pagehead--sticky" id="g-head">' + gHead() + '</div>' + readonlyNote(G.ex) + '<div id="g-summary">' + gSummary() + '</div>' +
        '<div class="editgrid"><div>' + gCardBasic() + gCardImage() + gCardText() + gCardAudio() + gCardState() + KIT.pinCard({ ex: G.ex, p: G.d.pin, ro: gRO(), what: '這則導覽內容' }) + gCardSigns() +
        (G.id && Store.can('delete', G.ex) ? '<div class="row mt-5">' + btn('刪除這則導覽內容', { variant: 'danger', icon: 'trash', act: 'g-delete' }) + '</div>' : '') +
        '</div><aside class="editgrid__rail" id="g-rail">' + gRail() + '</aside></div></div>';
    },
    onField(path, v, el) {
      if (path === 'no') { const c = v.replace(/\D/g, '').slice(0, 3); if (c !== v) el.value = c; v = c; }
      setPath(G.d, path, v);
      const m = /^(name|text|desc)\.(en|ja|ko)$/.exec(path);
      if (m) { const l = m[2], has = Store.hasTr(G.d, l); if (has && !G.d.tr[l]) G.d.tr[l] = { s: 'draft', src: Store.srcKey(G.d) }; if (!has) delete G.d.tr[l];
        if (G.aiErr === l) { G.aiErr = ''; KIT.clearAiFail(); } }
      /* 介紹文字跟著走：換成文字導覽時，原本的介紹文字就是內容，逐字稿先收著，換回來還在 */
      if (path === 'kind' && Object.values(G.d.desc).some(x => x.trim())) { const t = G.d.text; G.d.text = G.d.desc; G.d.desc = t; }
      if (path === 'kind') { App.paint(true); gLive(); return; }
      gLive();
    },
    files: {
      img(f, el) { const i = +el.dataset.i, me = G; UI.readImage(f).then(m => { if (G !== me) return; const list = Store.guideImgs(G.d); if (!list[i]) return; list[i].img = { mid: Store.addMedia(m), name: m.name, size: m.size }; gSetImgs(list); G.upErr['img' + i] = ''; gAfterImg(i); }).catch(e => { G.upErr['img' + i] = e.message; App.paint(true); }); },
      'img-add'(f) { const me = G; UI.readImage(f).then(m => { if (G !== me) return; const list = Store.guideImgs(G.d); list.push({ img: { mid: Store.addMedia(m), name: m.name, size: m.size }, alt: '' }); gSetImgs(list); G.upErr.imgadd = ''; gAfterImg(list.length - 1); UI.toast('已加入第 ' + list.length + ' 張圖片，存檔後生效'); }).catch(e => { G.upErr.imgadd = e.message; App.paint(true); }); },
      audio(f, el) {
        const k = el.dataset.k, name = st().tracks.find(t => t.k === k).n;
        UI.readAudio(f).then(m => { G.d.audio[k] = { mid: Store.addMedia({ name: m.name, size: m.size, type: m.type, dur: m.dur }, m.url, m.file), name: m.name, size: m.size, dur: m.dur }; G.upErr['a-' + k] = ''; UI.stopAudio(); App.paint(true); gLive(); UI.toast(name + '音檔已換成 ' + m.name + '，存檔後生效'); })
          .catch(e => { G.upErr['a-' + k] = e.message; App.paint(true); });
      },
    },
    acts: {
      glang(el) { G.lang = el.dataset.k; App.paint(true); const t = document.getElementById('tab-glang-' + G.lang); if (t) t.focus(); },
      'use-no'() { G.d.no = Store.nextFreeNo(G.ex); App.paint(true); gLive(); const i = document.getElementById('f-no'); if (i) i.focus(); },
      'img-remove'(el) { const i = +el.dataset.i, list = Store.guideImgs(G.d); if (list.length > 1) list.splice(i, 1); else list[0].img = null; gSetImgs(list); gClearImgErr(); App.paint(true); gLive(); const c = document.getElementById(Store.altField(Math.min(i, list.length - 1))); if (c) c.focus({ preventScroll: true }); },
      'img-move'(el) { const i = +el.dataset.i, j = i + +el.dataset.dir, list = Store.guideImgs(G.d); if (!list[j]) return; [list[i], list[j]] = [list[j], list[i]]; gSetImgs(list); gClearImgErr(); App.paint(true); gLive(); const a = document.getElementById((j < i ? 'im-up-' : 'im-dn-') + j), b = document.getElementById((j < i ? 'im-dn-' : 'im-up-') + j); (a && !a.disabled ? a : b).focus(); UI.announce('移到第 ' + (j + 1) + ' 張'); },
      'audio-remove'(el) { UI.stopAudio(); delete G.d.audio[el.dataset.k]; App.paint(true); gLive(); },
      'audio-play'(el) { UI.toggleAudio(Store.fileSrc(G.d.audio[el.dataset.k]), el); },
      gtrack(el) { G.track = G.track === el.dataset.k ? '' : el.dataset.k; App.paint(true); },
      maint() { G.d.maint.on = !G.d.maint.on; App.paint(true); gLive(); const n = document.getElementById(G.d.maint.on ? 'f-maint-note' : 'f-maint'); if (n) n.focus(); },
      async ai(el) {
        const l = el.dataset.l, d = G.d, at = el.closest('#g-c-audio') ? 'audio' : 'name';
        if (!Store.hasTr(d, 'zh')) { UI.toast('先填繁體中文的名稱或內容，才有東西可以翻譯', { kind: 'error' }); return; }
        if (Store.hasTr(d, l)) { const ok = await UI.confirm({ title: '重新翻譯 ' + langName(l) + '？', ok: '重新翻譯', body: '<p>目前的 ' + langName(l) + ' 名稱與內容會被新的 AI 翻譯蓋掉。</p>' }); if (!ok) return; }
        G.ai = l; G.aiErr = ''; G.aiAt = at; App.paint(true); const me = G;
        setTimeout(() => {
          if (G !== me) return;
          const r = aiTranslate(d, l); G.ai = '';
          if (r) { d.name[l] = r[0]; d.text[l] = r[1]; if (d.kind === 'voice') d.desc[l] = r[2]; d.tr[l] = { s: 'ai', src: Store.srcKey(d) }; } else G.aiErr = l;
          if (App.ctx.id !== 'guide') return;
          App.paint(true); gLive(); const f = document.getElementById((at === 'name' && d.kind === 'voice' ? 'f-name-' : 'f-text-') + l); if (f) f.focus({ preventScroll: true });
          if (r) UI.toast('AI 已產生 ' + langName(l) + ' 草稿。看過、改好之後按「標為已審核」');
        }, 1300);
      },
      'tr-review'(el) {
        const l = el.dataset.l, d = G.d, stale = Store.trState(d, l) === 'stale';
        if (!Store.hasTr(d, l)) return;
        d.tr[l] = { s: 'reviewed', src: Store.srcKey(d) }; App.paint(true); gLive();
        UI.toast(langName(l) + ' ' + (stale ? '已標為更新完成' : '已標為已審核，前臺不再顯示「AI 翻譯」') + '，存檔後生效');
      },
      async 'pin-edit'() {
        const cur = G.d.pin, p = await KIT.pinEdit({ id: G.id, ex: G.ex, title: gTitle(), ro: gRO(), floor: Store.guidePlace(G.ex, G.d).floor, value: cur, note: '套用後還要存檔' });
        if (p === undefined) return;
        G.d.pin = p; let note = '';
        if (Store.pinFloor(G.ex, G.d, p)) { note = '，樓層也改成 ' + p.floor; }
        App.paint(true); gLive(); UI.toast((p ? '地圖位置已' + (cur ? '更新' : '設定') + note : '地圖位置已清除') + '，存檔後生效');
      },
      'save-draft'() { gSave('draft'); }, publish() { gSave('publish'); },
      async unpublish() {
        const ok = await UI.confirm({ title: '下架「' + gTitle() + '」？', ok: '下架', danger: true, body: '<p>下架後，觀眾就聽不到、也找不到這一則。</p><p>文字、音檔、翻譯與版本都會保留，之後可以再上架。</p>' });
        if (!ok) return; Store.unpublishGuide(G.id); App.paint(true); gLive(); UI.toast('已下架，資料都保留著');
      },
      versions() {
        const rec = gRec();
        openVersions({ rec, diff: (a, b) => Store.diffGuide(a, b, G.ex), canGo: Store.canGo(rec, G.ex), canEdit: !gRO(), dirty: gDirty,
          note: n => { const u = (rec.versions.find(x => x.n === n).snap.unit) || ''; return u && !Store.unitsOf(G.ex).some(x => x.id === u) ? '<p class="strong">第 ' + n + ' 版的單元已經不在了，還原後這則會放在「' + Store.ORPHAN + '」。</p>' : ''; },
          restore(n) { const nn = Store.restoreGuide(G.id, n); keepLang = G.lang; keepTrack = G.track; gInit({ params: [G.id], query: {} }); App.paint(true); UI.toast('第 ' + n + ' 版的內容已存成第 ' + nn + ' 版草稿，' + PX.goLive(rec, Store.canGo(rec, G.ex))); } });
      },
      'g-delete'() { const ex = G.ex; deleteGuide(G.id, () => { G = null; App.go('exhibits/' + ex, { force: true }); }); },
    },
  });

  /* 其他頁面共用的編輯頁零件 */
  window.PX = { editHead, goLive, openVersions, leaveDialog, readonlyNote, imgField, nameDialog, statusTag, setPath, textDiff, OFFICIAL };
})();
