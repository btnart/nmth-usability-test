/* 首頁與進站：首頁管理、開放時間與休館日、參觀前先聽、今日活動、常見問題、QR Code 與連結。
   每頁是一份「頁面層級」的內容（KIT.Editor kind:'doc'）：改完存草稿，按「更新」才換到線上。官網擷取的資料唯讀。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea, select, toggle } = UI;
  const { Editor, ML, diffBy, mlRows, trRows, listHead, moveBtns, refocusMove } = KIT;
  const st = () => Store.state;
  const langName = k => st().langs.find(l => l.k === k).n;
  const crumbs = label => () => [{ label: '首頁與進站' }, { label }];
  const uid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 1e4);

  const docPage = (id, E, body, o) => {
    o = o || {};
    App.page(id, Object.assign({
      route: new RegExp('^' + id + '$'), nav: id,
      enter() { E.init(); },
      dirty: E.dirty, leave: E.leave,
      render() { return E.page(body(), o.rail === true ? undefined : false); },
      onField(path, v) { PX.setPath(E.d, path, v); if (o.onField) o.onField(path, v); E.live(); },
    }, o.page, { acts: Object.assign({}, E.acts, (o.page || {}).acts) }));
  };

  /* =====================================================================
     首頁管理（F12）
     ===================================================================== */
  const BUILTIN = { pre: '參觀前先聽的按鈕；閉館前改成離館指南', events: '今日活動與場次（官網擷取）', exhibits: '現正展出的展覽卡片，順序同展覽列表', routes: '主題路線卡片，順序同主題路線', a11y: '有手語導覽的展覽', map: '展區地圖的入口', faq: '常見問題，內容在常見問題頁', feedback: '意見回饋按鈕' };
  const LINK_TO = [['', '不放連結'], ['go:pre', '參觀前先聽'], ['go:home:map', '展區地圖'], ['go:home:route', '主題路線'], ['go:ex:perm', '常設展'], ['go:ex:zj', '萬相天后特展'], ['go:ex:asia', '邊界之外特展'], ['url', '外部網址…']];
  const ICONS = [['info', '資訊'], ['link', '連結'], ['map', '地圖'], ['clock', '時間'], ['file', '文件'], ['video', '影片']];
  const HM = Editor({ kind: 'doc', key: 'home', noUnpublish: true, title: () => '首頁管理', crumbs: crumbs('首頁管理'),
    diff: diffBy([['落地頁主視覺圖', s => s.landing], ['首頁主視覺圖', s => s.hero], ['首頁主視覺標題', s => s.title], ['區塊順序', s => s.blocks.map(b => b.title)], ['顯示的區塊', s => s.blocks.filter(b => b.on).map(b => b.title)], ['資訊區塊內容', s => s.blocks.filter(b => b.k === 'info').map(b => b.title + '：' + b.text + ' ' + b.links.map(l => l.label).join('／'))]]) });
  const blockDesc = b => (b.k === 'info' ? (b.text ? b.text.slice(0, 30) + (b.text.length > 30 ? '…' : '') : '') + (b.links.length ? '（' + b.links.length + ' 個連結）' : '') : BUILTIN[b.k]);
  function homeBody() {
    const d = HM.d, ro = HM.ro(), n = d.blocks.length;
    const hero = '<section class="card"><div class="card__head"><h2 class="card__title">主視覺</h2></div><div class="card__body">' +
      PX.imgField({ id: 'h-landing', title: '落地頁主視覺圖', file: d.landing, act: 'h-landing', ro, upErr: HM.upErr.landing, below: '<p class="field__hint">觀眾第一次打開導覽、選語言的那一頁的背景。</p>' }) +
      '<div class="mt-5">' + PX.imgField({ id: 'h-hero', title: '首頁主視覺圖', file: d.hero, act: 'h-hero', ro, upErr: HM.upErr.hero, below: '<div class="mt-4">' + field('首頁主視覺標題', input({ id: 'h-title', value: d.title, bind: 'title', disabled: ro, attrs: { maxlength: 30 } }), { id: 'h-title' }) + '</div>' }) + '</div></div></section>';
    const rows = d.blocks.map((b, i) => '<tr data-id="' + b.id + '"' + (ro ? '' : ' draggable="true"') + (b.on ? '' : ' class="is-disabled"') + '>' +
      '<td class="nowrap">' + (ro ? '' : '<span class="handle" title="拖曳調整順序" aria-hidden="true">' + icon('grip') + '</span>') + '<span class="table__no">' + (i + 1) + '</span></td>' +
      '<td><label class="sr-only" for="hb-t-' + b.id + '">區塊標題</label>' + input({ id: 'hb-t-' + b.id, value: b.title, bind: 'blocks.' + i + '.title', disabled: ro, attrs: { maxlength: 30 } }) + '</td>' +
      '<td><span class="small">' + esc(blockDesc(b)) + '</span>' + (b.k === 'info' ? ' ' + tag('資訊區塊', 'brand', null) : '') + '</td>' +
      '<td class="nowrap">' + toggle(b.on ? '顯示' : '隱藏', b.on, { id: 'hb-on-' + b.id, act: 'hb-toggle', data: { id: b.id }, disabled: ro }) + '</td>' +
      '<td class="table__act">' + (ro ? '' : (b.k === 'info' ? btn('編輯 ' + b.title, { variant: 'ghost', sm: true, icon: 'edit', iconOnly: true, act: 'hb-edit', data: { id: b.id } }) : '') + moveBtns('hb-move', b.id, i, n) +
        (b.k === 'info' ? btn('刪除 ' + b.title, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'hb-del', data: { id: b.id } }) : '')) + '</td></tr>').join('');
    const blocks = '<section class="card"><div class="card__head"><h2 class="card__title">區塊設定</h2><span class="card__meta">' + d.blocks.filter(b => b.on).length + ' / ' + n + ' 個顯示中・由上到下就是前臺首頁的順序</span><span class="card__grow"></span>' +
      (ro ? '' : btn('新增資訊區塊', { sm: true, icon: 'plus', act: 'hb-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">首頁區塊</caption><thead><tr><th scope="col">順序</th><th scope="col" class="table__grow">標題</th><th scope="col">內容</th><th scope="col">顯示</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody data-drag="home-blocks">' + rows + '</tbody></table></div></div>' +
      '<div class="card__foot">開館時間那一行固定在主視覺下方，時間在「開放時間與休館日」。</div></section>';
    return hero + blocks;
  }
  KIT.onDrag('home-blocks', (from, to) => { const b = HM.d.blocks, i = b.findIndex(x => x.id === from), j = b.findIndex(x => x.id === to); const [m] = b.splice(i, 1); b.splice(j, 0, m); App.paint(true); HM.live(); UI.toast('「' + m.title + '」移到第 ' + (j + 1) + ' 個'); });
  function infoDialog(b, done) {
    const w = b ? Store.clone(b) : { id: uid('hb'), k: 'info', title: '', on: true, text: '', links: [] };
    const linkRow = (l, i) => '<div class="fieldrow fieldrow--3 mt-3">' + field('圖示', select({ id: 'il-ic-' + i, value: l.icon, options: ICONS }), { id: 'il-ic-' + i }) + field('連結文字', input({ id: 'il-lb-' + i, value: l.label, attrs: { maxlength: 20 } }), { id: 'il-lb-' + i }) +
      field('連到', select({ id: 'il-to-' + i, value: l.to, options: LINK_TO }), { id: 'il-to-' + i }) + '</div>' + (l.to === 'url' ? '<div class="mt-2">' + field('網址', input({ id: 'il-url-' + i, value: l.url, placeholder: 'https://' }), { id: 'il-url-' + i }) + '</div>' : '') +
      '<div class="row mt-2">' + btn('移除這個連結', { variant: 'ghost', sm: true, icon: 'x', act: 'il-del', data: { i } }) + '</div>';
    const body = () => field('區塊標題', input({ id: 'ib-title', value: w.title, attrs: { maxlength: 30, 'data-autofocus': true } }), { id: 'ib-title', req: '必填' }) + '<p class="field__error hide mt-2" id="ib-err">' + icon('alert-circle', 'ic--sm') + '<span>請填寫區塊標題</span></p>' +
      '<div class="mt-4">' + field('說明文字', textarea({ id: 'ib-text', value: w.text }), { id: 'ib-text' }) + '</div>' +
      '<p class="field__label mt-5">連結（最多 4 個）</p>' + (w.links.length ? w.links.map(linkRow).join('') : '<p class="small muted mt-2">沒有連結也可以，只顯示標題與說明。</p>') +
      (w.links.length < 4 ? '<div class="row mt-3">' + btn('加入連結', { sm: true, icon: 'plus', act: 'il-add' }) + '</div>' : '');
    const read = root => { w.title = root.querySelector('#ib-title').value; w.text = root.querySelector('#ib-text').value;
      w.links.forEach((l, i) => { l.icon = root.querySelector('#il-ic-' + i).value; l.label = root.querySelector('#il-lb-' + i).value; l.to = root.querySelector('#il-to-' + i).value; const u = root.querySelector('#il-url-' + i); if (u) l.url = u.value; }); };
    UI.dialog({ title: b ? '編輯資訊區塊' : '新增資訊區塊', size: 'md', body: body(), foot: btn('取消', { act: 'dlg-close' }) + btn(b ? '完成' : '加入首頁', { variant: 'primary', act: 'ok' }),
      onMount(root, c) { root.addEventListener('change', e => { if (/^il-to-/.test(e.target.id)) { read(root); c.setBody(body()); const el = root.querySelector('#' + e.target.id); if (el) el.focus(); } }); },
      onAct(a, el, c) {
        if (a === 'il-add') { read(c.root); w.links.push({ icon: 'link', label: '', to: '', url: '' }); c.setBody(body()); return; }
        if (a === 'il-del') { read(c.root); w.links.splice(+el.dataset.i, 1); c.setBody(body()); return; }
        if (a !== 'ok') return; read(c.root);
        if (!w.title.trim()) { c.root.querySelector('#ib-err').classList.remove('hide'); c.root.querySelector('#ib-title').setAttribute('aria-invalid', 'true'); c.root.querySelector('#ib-title').focus(); return; }
        w.title = w.title.trim(); w.links = w.links.filter(l => l.label.trim()); c.close(); done(w);
      } });
  }
  docPage('home', HM, homeBody, { page: { preview: () => ({ label: '首頁' }),
    files: {
      'h-landing'(f) { UI.readImage(f).then(m => { HM.d.landing = { mid: Store.addMedia(m), name: m.name, size: m.size }; HM.upErr.landing = ''; App.paint(true); HM.live(); }).catch(e => { HM.upErr.landing = e.message; App.paint(true); }); },
      'h-hero'(f) { UI.readImage(f).then(m => { HM.d.hero = { mid: Store.addMedia(m), name: m.name, size: m.size }; HM.upErr.hero = ''; App.paint(true); HM.live(); }).catch(e => { HM.upErr.hero = e.message; App.paint(true); }); },
    },
    acts: {
      'hb-toggle'(el) { const b = HM.d.blocks.find(x => x.id === el.dataset.id); b.on = !b.on; App.paint(true); HM.live(); const t = document.getElementById('hb-on-' + b.id); if (t) t.focus(); },
      'hb-move'(el) { const b = HM.d.blocks, i = b.findIndex(x => x.id === el.dataset.id), j = i + +el.dataset.dir; if (j < 0 || j >= b.length) return; [b[i], b[j]] = [b[j], b[i]]; App.paint(true); HM.live(); refocusMove('hb-move', el.dataset.id, +el.dataset.dir); },
      'hb-add'() { infoDialog(null, w => { HM.d.blocks.push(w); App.paint(true); HM.live(); UI.toast('已加入「' + w.title + '」，存檔後才會出現在前臺'); }); },
      'hb-edit'(el) { const i = HM.d.blocks.findIndex(x => x.id === el.dataset.id); infoDialog(HM.d.blocks[i], w => { HM.d.blocks[i] = w; App.paint(true); HM.live(); }); },
      async 'hb-del'(el) { const b = HM.d.blocks.find(x => x.id === el.dataset.id); const ok = await UI.confirm({ title: '刪除「' + b.title + '」？', ok: '刪除', danger: true, body: '<p>只是暫時不顯示的話，把「顯示」關掉就好。</p>' }); if (!ok) return; HM.d.blocks = HM.d.blocks.filter(x => x.id !== b.id); App.paint(true); HM.live(); },
    } } });

  /* =====================================================================
     開放時間與休館日
     ===================================================================== */
  const HR = Editor({ kind: 'doc', key: 'hours', noUnpublish: true, title: () => '開放時間與休館日', crumbs: crumbs('開放時間與休館日'),
    diff: diffBy([['寒暑假', s => s.seasons.map(x => x.name + ' ' + (x.from || '未定') + '～' + (x.to || '未定'))], ['其他假日', s => s.days.map(x => x.date + ' ' + x.name)], ['離館指南出現的時間', s => '閉館前 ' + s.leaveMin + ' 分鐘']]) });
  let hrSync = '';
  function hoursBody() {
    const d = HR.d, ro = HR.ro(), f = st().hoursFeed;
    const feed = '<section class="card"><div class="card__head"><h2 class="card__title">開館時間</h2></div><div class="card__body">' +
      UI.feed({ url: PX.OFFICIAL, at: UI.fmtTime(f.sync.at), act: 'hr-sync', state: hrSync, disabled: ro, rows: [['開館時間', f.open], ['閉館時間', f.close], ['休館日', f.closed]] }) +
      '<p class="field__hint mt-3">前臺首頁顯示「本日開館 ' + esc(f.open) + ' – ' + esc(f.close) + '」。</p></div></section>';
    const season = (x, i) => '<tr><td>' + input({ id: 'hs-n-' + i, value: x.name, bind: 'seasons.' + i + '.name', disabled: ro, attrs: { maxlength: 12, 'aria-label': '名稱' } }) + '</td>' +
      '<td>' + input({ id: 'hs-f-' + i, type: 'date', value: x.from, bind: 'seasons.' + i + '.from', disabled: ro, attrs: { 'aria-label': (x.name || '期間') + ' 開始日期' } }) + '</td>' +
      '<td>' + input({ id: 'hs-t-' + i, type: 'date', value: x.to, bind: 'seasons.' + i + '.to', disabled: ro, error: x.from && x.to && x.to < x.from, attrs: { 'aria-label': (x.name || '期間') + ' 結束日期' } }) + '</td>' +
      '<td class="table__act">' + (ro ? '' : btn('移除 ' + (x.name || '這個期間'), { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'hs-del', data: { i } })) + '</td></tr>';
    const day = (x, i) => '<tr><td>' + input({ id: 'hd-d-' + i, type: 'date', value: x.date, bind: 'days.' + i + '.date', disabled: ro, attrs: { 'aria-label': '日期' } }) + '</td>' +
      '<td>' + input({ id: 'hd-n-' + i, value: x.name, bind: 'days.' + i + '.name', disabled: ro, placeholder: '例：國慶日', attrs: { maxlength: 12, 'aria-label': '名稱' } }) + '</td>' +
      '<td class="table__act">' + (ro ? '' : btn('移除這一天', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'hd-del', data: { i } })) + '</td></tr>';
    const dates = '<section class="card"><div class="card__head"><h2 class="card__title">假日與寒暑假</h2><span class="card__meta">週六、週日自動算假日；這裡設定的日期，今日活動會用假日場次</span></div><div class="card__body card__body--flush">' +
      '<div class="tablewrap"><table class="table"><caption class="sr-only">寒暑假</caption><thead><tr><th scope="col">寒暑假</th><th scope="col">開始</th><th scope="col">結束</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' + (d.seasons.map(season).join('') || '<tr class="table__empty"><td colspan="4">沒有設定寒暑假。</td></tr>') + '</tbody></table></div>' +
      (ro ? '' : '<div class="card__foot">' + btn('加入期間', { variant: 'ghost', sm: true, icon: 'plus', act: 'hs-add' }) + '</div>') +
      '<div class="tablewrap"><table class="table"><caption class="sr-only">其他假日</caption><thead><tr><th scope="col">其他假日（國定假日、補假）</th><th scope="col">名稱</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' + (d.days.map(day).join('') || '<tr class="table__empty"><td colspan="3">沒有另外設定的假日。</td></tr>') + '</tbody></table></div>' +
      (ro ? '' : '<div class="card__foot">' + btn('加入一天', { variant: 'ghost', sm: true, icon: 'plus', act: 'hd-add' }) + '</div>') + '</div></section>';
    const leave = '<section class="card"><div class="card__head"><h2 class="card__title">離館指南</h2></div><div class="card__body">' +
      field('出現的時間', select({ id: 'h-leave', value: d.leaveMin, bind: 'leaveMin', disabled: ro, options: [[15, '閉館前 15 分鐘'], [30, '閉館前 30 分鐘'], [45, '閉館前 45 分鐘'], [60, '閉館前 60 分鐘']] }), { id: 'h-leave', hint: '到了這個時間，首頁的「參觀前先聽」按鈕會換成「離館指南」。' }) + '</div></section>';
    return feed + dates + leave;
  }
  docPage('hours', HR, hoursBody, { onField(path) { if (path === 'leaveMin') HR.d.leaveMin = +HR.d.leaveMin; }, page: { preview: () => ({ label: '首頁' }),
    acts: {
      'hr-sync'() { if (hrSync) return; hrSync = 'busy'; App.paint(true); setTimeout(() => { hrSync = ''; Store.syncFeed('hoursFeed', '開放時間與休館日'); if (App.ctx.id === 'hours') App.paint(true); UI.toast('已同步，官網的開館時間沒有變動'); }, 1200); },
      'hs-add'() { HR.d.seasons.push({ id: uid('s'), name: '', from: '', to: '' }); App.paint(true); HR.live(); const el = document.getElementById('hs-n-' + (HR.d.seasons.length - 1)); if (el) el.focus(); },
      'hs-del'(el) { HR.d.seasons.splice(+el.dataset.i, 1); App.paint(true); HR.live(); },
      'hd-add'() { HR.d.days.push({ date: '', name: '' }); App.paint(true); HR.live(); const el = document.getElementById('hd-d-' + (HR.d.days.length - 1)); if (el) el.focus(); },
      'hd-del'(el) { HR.d.days.splice(+el.dataset.i, 1); App.paint(true); HR.live(); },
    } } });

  /* =====================================================================
     參觀前先聽
     ===================================================================== */
  const P_FIELDS = [{ k: 'name', label: '標題', max: 40, req: '上架必填' }, { k: 'text', label: '文字稿', tall: true, req: '上架必填', hint: '音檔唸了什麼就寫什麼。聽不到聲音的觀眾看這份文字稿。' }];
  const PRE = Editor({ kind: 'doc', key: 'pre', noUnpublish: true, title: () => '參觀前先聽', crumbs: crumbs('參觀前先聽'), what: '新的參觀前先聽',
    diff: diffBy([].concat(mlRows('name', '標題'), mlRows('text', '文字稿', true), trRows(), [['主圖', s => s.img], ['主圖替代文字', s => s.alt]],
      st().tracks.map(t => ['音檔（' + t.n + '）', s => s.audio[t.k]]), [['手語影片', s => { const r = Store.item('signs', s.sign); return r ? Store.itemName('signs', r) : ''; }]])),
    checks(d) {
      const must = [
        { key: 'name', field: 'p-name-zh', label: '標題', ok: !!d.name.zh.trim(), todo: '填寫繁體中文標題' },
        { key: 'text', field: 'p-text-zh', label: '繁體中文文字稿', ok: !!d.text.zh.trim(), todo: '填寫文字稿，聽不到聲音的觀眾才看得到內容' },
        { key: 'img', field: 'p-img', label: '主圖', ok: !!d.img, todo: '上傳一張主圖' },
        { key: 'alt', field: 'p-alt', label: '主圖替代文字', ok: !!(d.alt || '').trim(), todo: '描述圖片內容，使用報讀軟體的觀眾才知道這張圖是什麼' },
        { key: 'audio', field: 'f-audio-zh', label: '中文音檔', ok: !!d.audio.zh, todo: '上傳中文音檔' },
      ];
      return { must, advice: ML.advice(d, 'p'), ready: must.every(m => m.ok), done: must.filter(m => m.ok).length };
    },
    onLive(E) { App.patch('p-langtabs', ML.tabs(E.d, E.lang, 'plang')); if (E.lang !== 'zh') App.patch('p-trbar', ML.bar(E.d, E.lang, { fields: P_FIELDS, ro: E.ro(), busy: E.busy, prefix: 'p' })); },
  });
  function preErrs() { if (!PRE.showErr) return {}; const e = {}; PRE.checks().must.filter(m => !m.ok).forEach(m => { e[m.field] = m.todo; }); return e; }
  function preBody() {
    const d = PRE.d, ro = PRE.ro(), err = preErrs(), zh = d.audio.zh;
    const text = '<section class="card"><div class="card__head"><h2 class="card__title">標題與文字稿</h2>' + (zh && zh.dur ? '<span class="card__meta">時長 ' + Store.fmtDur(zh.dur) + '（依中文音檔）</span>' : '') + '</div><div id="p-langtabs">' + ML.tabs(d, PRE.lang, 'plang') + '</div><div class="card__body" role="tabpanel" aria-labelledby="tab-plang-' + PRE.lang + '">' +
      ML.body(d, PRE.lang, { fields: P_FIELDS, ro, busy: PRE.busy, prefix: 'p', errors: err }) + '</div></section>';
    const img = '<section class="card"><div class="card__head"><h2 class="card__title">主圖</h2></div><div class="card__body">' +
      PX.imgField({ id: 'p-img', title: '主圖', file: d.img, alt: d.alt, act: 'p-img', ro, upErr: PRE.upErr.img, error: err['p-img'] ? '上架前要上傳主圖' : '',
        below: '<div class="mt-4">' + field('替代文字', input({ id: 'p-alt', value: d.alt, bind: 'alt', disabled: ro, error: err['p-alt'] ? 1 : '', hint: 1, attrs: { maxlength: 120 } }), { id: 'p-alt', req: '上架必填', error: err['p-alt'] ? '描述圖片內容' : '', hint: '描述圖片裡有什麼，使用報讀軟體的觀眾會聽到這段文字。' }) + '</div>' }) + '</div></section>';
    const audio = '<section class="card"><div class="card__head"><h2 class="card__title">音檔</h2><span class="card__meta">每個語言一個檔案，MP3、M4A 或 WAV</span></div><div class="card__body">' + st().tracks.map(t => {
      const f = d.audio[t.k], src = Store.fileSrc(f), need = t.k === 'zh';
      return UI.fileRow({ id: 'f-audio-' + t.k, icon: 'audio', title: t.n + (need ? '（上架必填）' : ''), file: f, error: PRE.upErr['a-' + t.k] || (need && !f && err['f-audio-zh'] ? '上架前要上傳中文音檔' : ''), blank: '尚未上傳',
        actions: (f && src ? btn('試聽' + t.n + '音檔', { sm: true, icon: 'play', iconOnly: true, act: 'p-play', data: { k: t.k }, cls: 'audiobtn', attrs: { 'aria-pressed': 'false' } }) : '') +
          (ro ? '' : UI.filePick(f ? '更換' : '上傳', { sm: true, accept: 'audio/*,.mp3,.m4a,.wav', act: 'p-audio', data: { k: t.k }, aria: (f ? '更換' : '上傳') + t.n + '音檔' }) + (f ? btn('移除' + t.n + '音檔', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'p-audio-remove', data: { k: t.k } }) : '')) });
    }).join('') + '</div></section>';
    const signs = Store.itemsOf('signs'), cur = Store.item('signs', d.sign);
    const sign = '<section class="card"><div class="card__head"><h2 class="card__title">手語影片</h2><span class="card__meta">從手語影片頁選同一支</span></div><div class="card__body">' +
      field('手語影片', select({ id: 'p-sign', value: d.sign, bind: 'sign', disabled: ro, options: [['', '不放手語影片']].concat(signs.map(r => [r.id, Store.itemName('signs', r) + (Store.cur(r).dur ? '（' + Store.fmtDur(Store.cur(r).dur) + '）' : '')])) }), { id: 'p-sign' }) +
      (cur ? '<div class="mt-3">' + UI.fileRow({ icon: 'video', title: Store.itemName('signs', cur), file: { name: Store.STATUS[Store.statusOf(cur)].label + (Store.cur(cur).dur ? '・' + Store.fmtDur(Store.cur(cur).dur) : '') }, actions: '<a class="btn btn--ghost btn--sm" href="#/signs/' + cur.id + '">開啟</a>' }) + '</div>' : '') + '</div></section>';
    return text + img + audio + sign;
  }
  docPage('pre', PRE, preBody, { rail: true, page: {
    preview: () => ({ go: 'pre', label: '參觀前先聽', lang: PRE.lang }),
    reveal(id, lang) { const want = lang || (/-(en|ja|ko)$/.exec(id || '') || [])[1] || (/^p-\w+-zh$/.test(id || '') ? 'zh' : ''); if (want && want !== PRE.lang) { PRE.lang = want; App.paint(true); } },
    onField(path, v) { PX.setPath(PRE.d, path, v); ML.touch(PRE.d, path, P_FIELDS); PRE.live(); },
    files: {
      'p-img'(f) { UI.readImage(f).then(m => { PRE.d.img = { mid: Store.addMedia(m), name: m.name, size: m.size }; PRE.upErr.img = ''; App.paint(true); PRE.live(); const a = document.getElementById('p-alt'); if (a && !a.value) a.focus(); }).catch(e => { PRE.upErr.img = e.message; App.paint(true); }); },
      'p-audio'(f, el) { const k = el.dataset.k, name = st().tracks.find(t => t.k === k).n; UI.readAudio(f).then(m => { PRE.d.audio[k] = { mid: Store.addMedia({ name: m.name, size: m.size, type: m.type, dur: m.dur }, m.url, m.file), name: m.name, size: m.size, dur: m.dur }; PRE.upErr['a-' + k] = ''; UI.stopAudio(); App.paint(true); PRE.live(); UI.toast(name + '音檔已換成 ' + m.name + '，存檔後生效'); }).catch(e => { PRE.upErr['a-' + k] = e.message; App.paint(true); }); },
    },
    acts: {
      plang(el) { PRE.lang = el.dataset.k; App.paint(true); const t = document.getElementById('tab-plang-' + PRE.lang); if (t) t.focus(); },
      'p-ai'() { const me = PRE.d; KIT.mlAi(PRE.d, PRE.lang, P_FIELDS, b => { if (PRE.d !== me) return; PRE.busy = b; if (App.ctx.id === 'pre') { App.paint(true); PRE.live(); } }, () => { if (PRE.d === me && App.ctx.id === 'pre') { App.paint(true); PRE.live(); } }); },
      'p-review'() { ML.review(PRE.d, PRE.lang); App.paint(true); PRE.live(); UI.toast(langName(PRE.lang) + ' 已標為已審核，存檔後生效'); },
      'p-play'(el) { UI.toggleAudio(Store.fileSrc(PRE.d.audio[el.dataset.k]), el); },
      'p-audio-remove'(el) { UI.stopAudio(); delete PRE.d.audio[el.dataset.k]; App.paint(true); PRE.live(); },
    } } });

  /* =====================================================================
     今日活動（官網擷取唯讀；後臺只對應地圖點位）
     ===================================================================== */
  /* 前臺用「p:樓層:序號」指到設施點位；後臺存點位 id，換順序也不會指錯 */
  const normPin = v => (/^p:/.test(v || '') ? v.split(':')[1] + '-' + v.split(':')[2] : v || '');
  const placeOpts = () => { const P = Store.docLive('places').places, out = [['', '不帶到地圖']]; ['1F', '2F', '4F'].forEach(f => P[f].forEach(p => out.push([p.id, f + '　' + p.name]))); return out; };
  const placeName = v => { const id = normPin(v); if (!id) return '不帶到地圖'; const P = Store.docLive('places').places, f = id.split('-')[0], p = (P[f] || []).find(x => x.id === id); return p ? f + ' ' + p.name : '找不到的點位'; };
  const EV = Editor({ kind: 'doc', key: 'events', noUnpublish: true, title: () => '今日活動', crumbs: crumbs('今日活動'),
    diff: (a, b) => Object.keys(b.pins).filter(k => normPin(a.pins[k]) !== normPin(b.pins[k])).map(k => ({ label: k + ' 的地圖點位', before: placeName(a.pins[k]), after: placeName(b.pins[k]) })) });
  let evSync = '';
  function eventsBody() {
    const d = EV.d, ro = EV.ro(), F = st().eventsFeed;
    const feed = '<section class="card"><div class="card__head"><h2 class="card__title">活動與場次</h2><span class="card__meta">' + F.list.length + ' 個活動</span></div><div class="card__body">' +
      UI.feed({ url: PX.OFFICIAL, at: UI.fmtTime(F.sync.at), act: 'ev-sync', state: evSync, disabled: ro, rows: F.list.flatMap(e => [[e.name, e.where + '・' + e.info], ['　場次', '平日 ' + e.times.join('、') + (e.timesHoliday.join() !== e.times.join() ? '｜假日 ' + e.timesHoliday.join('、') : '')]]) }) + '</div></section>';
    const map = '<section class="card"><div class="card__head"><h2 class="card__title">活動地點對應的地圖點位</h2><span class="card__meta">觀眾在活動卡片按「帶我去」，會導航到這個點</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">活動地點對應的地圖點位</caption><thead><tr><th scope="col">活動</th><th scope="col">官網上的地點</th><th scope="col">地圖點位</th></tr></thead><tbody>' +
      F.list.map((e, i) => '<tr><td><span class="table__name">' + esc(e.name) + '</span><p class="table__sub" lang="en">' + esc(e.nameEn) + '</p></td><td>' + esc(e.where) + '</td><td>' +
        select({ id: 'ev-pin-' + i, value: normPin(d.pins[e.name]), disabled: ro, act: 'ev-pin', label: e.name + ' 的地圖點位', options: placeOpts() }) + '</td></tr>').join('') + '</tbody></table></div></div>' +
      '<div class="card__foot">點位的位置在「設施點位」頁調整。</div></section>';
    return feed + map;
  }
  docPage('events', EV, eventsBody, { page: { preview: () => ({ label: '首頁・本日活動' }),
    acts: {
      'ev-pin'(el) { const i = +el.id.split('-').pop(), e = st().eventsFeed.list[i]; EV.d.pins[e.name] = el.value; EV.live(); },
      'ev-sync'() { if (evSync) return; evSync = 'busy'; App.paint(true); setTimeout(() => { evSync = ''; Store.syncFeed('eventsFeed', '今日活動'); if (App.ctx.id === 'events') App.paint(true); UI.toast('已同步，官網的活動與場次沒有變動'); }, 1200); },
    } } });

  /* =====================================================================
     常見問題（F14）
     ===================================================================== */
  const CATS = ['開放時間', '館內設施', '交通與離館', '無障礙服務', '導覽使用'];
  const FAQ_LINKS = [['', '不放連結'], ['offline', '去離線預載'], ['map', '打開地圖'], ['leave', '看離館與交通'], ['pre', '聽參觀前先聽'], ['route', '看主題路線'], ['sign', '看手語導覽']];
  const linkLabel = k => (FAQ_LINKS.find(x => x[0] === k) || ['', ''])[1];
  const Q_FIELDS = [{ k: 'name', label: '問題', max: 40, req: '必填' }, { k: 'text', label: '答案', tall: false, req: '必填' }];
  const FQ = Editor({ kind: 'doc', key: 'faq', noUnpublish: true, title: () => '常見問題', crumbs: crumbs('常見問題'),
    diff(a, b) {
      const out = [], A = a.items, B = b.items, name = x => x.name.zh;
      if (A.map(name).join('|') !== B.map(name).join('|')) out.push({ label: '題目與順序', before: A.map((x, i) => (i + 1) + '. ' + name(x)).join('\n'), after: B.map((x, i) => (i + 1) + '. ' + name(x)).join('\n'), long: true });
      B.forEach(x => { const y = A.find(z => z.id === x.id); if (!y) return;
        diffBy([].concat([['分類', s => s.cat]], mlRows('text', '答案'), mlRows('name', '問題'), trRows(), [['答案裡的連結', s => linkLabel(s.link)]]))(y, x).forEach(r => out.push(Object.assign(r, { label: '〈' + name(x) + '〉' + r.label }))); });
      return out;
    },
    checks(d) {
      const bad = d.items.filter(x => !x.name.zh.trim() || !x.text.zh.trim());
      const must = [{ key: 'qa', field: 'fq-table', label: '每一題都有問題與答案', ok: !bad.length, todo: bad.length + ' 題還沒填完：' + bad.map(x => x.name.zh || '（沒有問題）').join('、') }];
      const pend = d.items.filter(x => Store.FOREIGN.some(l => ['ai', 'draft', 'stale'].includes(Store.trState(x, l))));
      return { must, advice: pend.length ? [{ key: 'tr', field: 'fq-table', label: pend.length + ' 題的外文尚未審核', todo: '審核前，前臺會標示「AI 翻譯」' }] : [], ready: !bad.length, done: bad.length ? 0 : 1 };
    } });
  function faqBody() {
    const d = FQ.d, ro = FQ.ro(), n = d.items.length;
    const trTags = x => Store.FOREIGN.map(l => { const s = Store.TR_STATE[Store.trState(x, l)]; return tag(langName(l).slice(0, 2) === 'En' ? 'EN' : l.toUpperCase() + ' ' + (s.short || s.label), s.tag, null); }).join('');
    const rows = d.items.map((x, i) => '<tr data-id="' + x.id + '"' + (ro ? '' : ' draggable="true"') + '>' +
      '<td class="nowrap">' + (ro ? '' : '<span class="handle" title="拖曳調整順序" aria-hidden="true">' + icon('grip') + '</span>') + '<span class="table__no">' + (i + 1) + '</span></td>' +
      '<td><button type="button" class="linkbtn table__name" data-act="fq-edit" data-id="' + x.id + '">' + esc(x.name.zh || '（沒有問題）') + '</button><p class="table__sub">' + esc(x.text.zh.slice(0, 40) + (x.text.zh.length > 40 ? '…' : '')) + '</p></td>' +
      '<td class="nowrap">' + esc(x.cat || '—') + '</td><td class="nowrap">' + (x.link ? tag(linkLabel(x.link) + ' →', 'brand', null) : '<span class="muted">—</span>') + '</td>' +
      '<td><div class="tags">' + Store.FOREIGN.map(l => { const s = Store.TR_STATE[Store.trState(x, l)]; return tag(l.toUpperCase() + ' ' + (s.short || s.label), s.tag, null); }).join('') + '</div></td>' +
      '<td class="table__act">' + (ro ? btn('查看 ' + x.name.zh, { variant: 'ghost', sm: true, act: 'fq-edit', data: { id: x.id } }) : btn('編輯 ' + x.name.zh, { variant: 'ghost', sm: true, icon: 'edit', iconOnly: true, act: 'fq-edit', data: { id: x.id } }) + moveBtns('fq-move', x.id, i, n) + btn('刪除 ' + x.name.zh, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'fq-del', data: { id: x.id } })) + '</td></tr>').join('');
    void trTags;
    return '<section class="card" id="fq-table" tabindex="-1"><div class="card__head"><h2 class="card__title">問題</h2><span class="card__meta">' + n + ' 題・由上到下就是前臺的順序，也是 AI 導覽回答問題的資料來源</span><span class="card__grow"></span>' + (ro ? '' : btn('新增問題', { sm: true, icon: 'plus', act: 'fq-add' })) + '</div>' +
      '<div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">常見問題</caption><thead><tr><th scope="col">順序</th><th scope="col" class="table__grow">問題</th><th scope="col">分類</th><th scope="col">答案裡的連結</th><th scope="col">翻譯</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody data-drag="faq">' +
      (rows || '<tr class="table__empty"><td colspan="6">還沒有常見問題。</td></tr>') + '</tbody></table></div></div></section>';
  }
  KIT.onDrag('faq', (from, to) => { const b = FQ.d.items, i = b.findIndex(x => x.id === from), j = b.findIndex(x => x.id === to); const [m] = b.splice(i, 1); b.splice(j, 0, m); App.paint(true); FQ.live(); UI.toast('「' + m.name.zh + '」移到第 ' + (j + 1) + ' 題'); });
  /* 編輯一題：對話框裡也有語言分頁與並排對照 */
  function faqDialog(x, done) {
    const ro = FQ.ro(), w = x ? Store.clone(x) : { id: uid('faq'), cat: CATS[0], name: { zh: '', en: '', ja: '', ko: '' }, text: { zh: '', en: '', ja: '', ko: '' }, tr: {}, link: '' };
    let lang = 'zh', busy = '', showErr = false;
    const errs = () => (showErr ? Object.assign({}, !w.name.zh.trim() ? { 'fd-name-zh': '填寫問題' } : {}, !w.text.zh.trim() ? { 'fd-text-zh': '填寫答案' } : {}) : {});
    const body = () => '<div class="card">' + ML.tabs(w, lang, 'fd-lang') + '<div class="card__body">' +
      (lang === 'zh' ? '<div class="fieldrow">' + field('分類', select({ id: 'fd-cat', value: w.cat, disabled: ro, options: CATS.map(c => [c, c]) }), { id: 'fd-cat' }) + '<div></div></div><div class="mt-4">' : '') +
      ML.body(w, lang, { fields: Q_FIELDS, ro, busy, prefix: 'fd', errors: errs(), bind: false }) + (lang === 'zh' ? '</div>' : '') +
      (lang === 'zh' ? '<div class="mt-4">' + field('答案裡的連結', select({ id: 'fd-link', value: w.link, disabled: ro, options: FAQ_LINKS }), { id: 'fd-link', hint: '答案下面會出現一個按鈕，帶觀眾到前臺的這個畫面。' }) + '</div>' : '') + '</div></div>';
    UI.dialog({ title: ro ? '常見問題' : x ? '編輯問題' : '新增問題', size: 'lg', body: body(), foot: btn(ro ? '關閉' : '取消', { act: 'dlg-close' }) + (ro ? '' : btn(x ? '完成' : '加入', { variant: 'primary', act: 'ok' })),
      onMount(root, c) {
        root.addEventListener('input', e => { const m = /^fd-(name|text)-(zh|en|ja|ko)$/.exec(e.target.id); if (!m) return; w[m[1]][m[2]] = e.target.value; ML.touch(w, m[1] + '.' + m[2], Q_FIELDS); const bar = root.querySelector('#fd-trbar'); if (bar) bar.innerHTML = ML.bar(w, lang, { fields: Q_FIELDS, ro, busy, prefix: 'fd' }); root.querySelectorAll('.tabs--lang .tab').forEach(t => { const k = t.dataset.k; if (k === 'zh') return; const s = Store.TR_STATE[Store.trState(w, k)], tg = t.querySelector('.tag'); if (tg) tg.outerHTML = tag(s.short || s.label, s.tag, s.tag === 'ai' ? 'sparkles' : null); }); });
        root.addEventListener('change', e => { if (e.target.id === 'fd-cat') w.cat = e.target.value; if (e.target.id === 'fd-link') w.link = e.target.value; });
      },
      onAct(a, el, c) {
        if (a === 'fd-lang') { lang = el.dataset.k; c.setBody(body()); const t = c.root.querySelector('#tab-fd-lang-' + lang); if (t) t.focus(); return; }
        if (a === 'fd-ai') { KIT.mlAi(w, lang, Q_FIELDS, b => { busy = b; if (document.contains(c.root)) c.setBody(body()); }, () => { if (document.contains(c.root)) c.setBody(body()); }); return; }
        if (a === 'fd-review') { ML.review(w, lang); c.setBody(body()); UI.toast(langName(lang) + ' 已標為已審核'); return; }
        if (a !== 'ok') return;
        if (!w.name.zh.trim() || !w.text.zh.trim()) { showErr = true; lang = 'zh'; c.setBody(body()); c.root.querySelector(!w.name.zh.trim() ? '#fd-name-zh' : '#fd-text-zh').focus(); return; }
        c.close(); done(w);
      } });
  }
  docPage('faq', FQ, faqBody, { page: { preview: () => ({ label: '首頁・常見問題' }),
    acts: {
      'fq-add'() { faqDialog(null, w => { FQ.d.items.push(w); App.paint(true); FQ.live(); UI.toast('已加入第 ' + FQ.d.items.length + ' 題，存檔後才會出現在前臺'); }); },
      'fq-edit'(el) { const i = FQ.d.items.findIndex(x => x.id === el.dataset.id); faqDialog(FQ.d.items[i], w => { FQ.d.items[i] = w; App.paint(true); FQ.live(); }); },
      'fq-move'(el) { const b = FQ.d.items, i = b.findIndex(x => x.id === el.dataset.id), j = i + +el.dataset.dir; if (j < 0 || j >= b.length) return; [b[i], b[j]] = [b[j], b[i]]; App.paint(true); FQ.live(); refocusMove('fq-move', el.dataset.id, +el.dataset.dir); },
      async 'fq-del'(el) { const x = FQ.d.items.find(y => y.id === el.dataset.id); const ok = await UI.confirm({ title: '刪除「' + x.name.zh + '」？', ok: '刪除', danger: true, body: '<p>存檔後這一題就會從前臺消失；存檔前可以從版本紀錄找回。</p>' }); if (!ok) return; FQ.d.items = FQ.d.items.filter(y => y.id !== x.id); App.paint(true); FQ.live(); },
    } } });

  /* =====================================================================
     QR Code 與連結（F8）
     ===================================================================== */
  const LIBS = ['https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'];
  let libState = '', libP = null;
  function loadLibs() {
    if (window.qrcode && window.JSZip) { libState = 'ok'; return Promise.resolve(); }
    if (libP) return libP;
    libState = 'busy';
    libP = Promise.all(LIBS.map(src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer'; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); })))
      .then(() => { libState = 'ok'; }).catch(() => { libState = 'error'; libP = null; });
    return libP;
  }
  /* QR 圖檔本身一律黑點白底（掃描器需要），這是檔案內容，不是介面樣式 */
  const QR_DARK = 'black', QR_LIGHT = 'white';
  function makeQr(text) { const q = window.qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); return q; }
  const QR_FONT = 'sans-serif';
  /* 展籤圖面下方的編號與名稱：依寬度折成最多兩行（字寬以一個全形字估） */
  function capLines(cap, perLine) {
    if (!cap) return [];
    const out = [cap.slice(0, perLine)], rest = cap.slice(perLine);
    if (rest) out.push(rest.length > perLine ? rest.slice(0, perLine - 1) + '…' : rest);
    return out;
  }
  function qrSvg(text, cap) {
    const q = makeQr(text), n = q.getModuleCount(), m = 4, size = n + m * 2, fs = Math.max(2.4, size / 14), lines = capLines(cap, Math.floor((size - 2) / fs)), h = size + (lines.length ? lines.length * fs * 1.35 + m / 2 : 0); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    const txt = lines.map((t, i) => '<text x="' + size / 2 + '" y="' + (size + fs * (1.05 + i * 1.35)).toFixed(2) + '" font-family="' + QR_FONT + '" font-size="' + fs.toFixed(2) + '" font-weight="' + (i ? 400 : 700) + '" text-anchor="middle" fill="' + QR_DARK + '">' + esc(t) + '</text>').join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + h.toFixed(2) + '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + h.toFixed(2) + '" fill="' + QR_LIGHT + '"/><path d="' + d + '" fill="' + QR_DARK + '"/>' + txt + '</svg>';
  }
  const svgUrl = text => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qrSvg(text));
  function qrPng(text, px, cap) {
    const q = makeQr(text), n = q.getModuleCount(), m = 4, cell = Math.max(4, Math.floor((px || 600) / (n + m * 2))), size = (n + m * 2) * cell, cv = document.createElement('canvas'), g = cv.getContext('2d');
    const fs = Math.round(size / 14), lines = capLines(cap, Math.floor((size - 2 * cell) / fs)), h = size + (lines.length ? Math.round(lines.length * fs * 1.35 + m * cell / 2) : 0);
    cv.width = size; cv.height = h; g.fillStyle = QR_LIGHT; g.fillRect(0, 0, size, h); g.fillStyle = QR_DARK;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + m) * cell, (r + m) * cell, cell, cell);
    g.textAlign = 'center'; lines.forEach((t, i) => { g.font = (i ? '400 ' : '700 ') + fs + 'px ' + QR_FONT; g.fillText(t, size / 2, size + fs * (1.05 + i * 1.35)); });
    return new Promise(res => cv.toBlob(res, 'image/png'));
  }
  function download(blob, name) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  const safe = s => s.replace(/[\\/:*?"<>|\s]+/g, '').slice(0, 24);
  const base = () => { const b = st().settings.front.trim(); return /\/$/.test(b) || /\?/.test(b) ? b : b + '/'; };
  const link = go => (go ? base() + '?go=' + go : base());
  const Q = { tab: 'labels', ex: '', made: {}, all: false };
  /* 展籤：預設只有已上架的語音導覽；勾「包含未上架」才把草稿與下架的放進來 */
  function labelItems(ex, all) {
    return Store.guidesOf(ex).map(g => ({ g, s: Store.cur(g), live: Store.liveSnap(g) })).filter(x => x.s.kind === 'voice' && /^\d{3}$/.test(x.s.no) && (all || x.g.status === 'published')).sort((a, b) => a.s.no.localeCompare(b.s.no));
  }
  /* 展籤上的名稱用線上版本的名稱；還沒上線過的才用草稿名稱（按「更新」前改的名稱不會印到展籤上） */
  const labelName = x => (x.live && (x.live.name.zh || '').trim()) || Store.guideName(x.g);
  const capOf = x => x.s.no + '　' + labelName(x);
  /* 手語影片：每支已上架的影片一張，連結用影片代碼（館方影片序號）；掃了直接播那一支 */
  const signItems = () => st().signs.filter(s => s.status === 'published' && Store.exhibitsVisible().some(e => e.id === Store.cur(s).ex)).sort((a, b) => a.order - b.order)
    .map(s => { const code = s.id.replace(/^sv/, ''), title = Store.cur(s).title || '未命名的手語影片'; return { code, title, url: link('sign:' + code), file: '手語影片_' + code + '_' + safe(title), cap: (/^\d+$/.test(code) ? code + '　' : '') + title }; });
  function qrCard(o) {
    return '<div class="qrcard"><img class="qrcard__img" src="' + svgUrl(o.url) + '" alt="' + esc(o.title) + ' 的 QR Code，連到 ' + esc(o.url) + '" width="180" height="180">' +
      '<p class="qrcard__title">' + (o.no ? '<span class="table__no">' + esc(o.no) + '</span>' : '') + '<span>' + esc(o.title) + '</span></p>' + (o.tags ? '<div class="tags">' + o.tags + '</div>' : '') +
      '<p class="qrcard__url">' + esc(o.url) + '</p><div class="qrcard__act">' + btn('PNG', { sm: true, icon: 'download', act: 'qr-png', data: { url: o.url, file: o.file, cap: o.cap || '' }, attrs: { 'aria-label': '下載 ' + o.title + ' PNG' } }) +
      btn('SVG', { sm: true, icon: 'download', act: 'qr-svg', data: { url: o.url, file: o.file, cap: o.cap || '' }, attrs: { 'aria-label': '下載 ' + o.title + ' SVG' } }) + btn('複製連結', { variant: 'ghost', sm: true, icon: 'copy', iconOnly: true, act: 'qr-copy', data: { url: o.url } }) + '</div></div>';
  }
  function qrHero(o) {
    return '<section class="card"><div class="card__head"><h2 class="card__title">' + esc(o.title) + '</h2><span class="card__meta">' + esc(o.meta) + '</span></div><div class="card__body"><div class="qrhero"><img class="qrcard__img" src="' + svgUrl(o.url) + '" alt="' + esc(o.title) + ' 的 QR Code" width="168" height="168">' +
      '<div class="stack stack--sm"><p class="qrcard__url">' + esc(o.url) + '</p><p class="small muted">' + esc(o.desc) + '</p><div class="qrcard__act">' + btn('下載 PNG', { sm: true, icon: 'download', act: 'qr-png', data: { url: o.url, file: o.file } }) + btn('下載 SVG', { sm: true, icon: 'download', act: 'qr-svg', data: { url: o.url, file: o.file } }) + btn('複製連結', { variant: 'ghost', sm: true, icon: 'copy', act: 'qr-copy', data: { url: o.url } }) + '</div></div></div></div></section>';
  }
  function qrTab() {
    const exs = Store.exhibitsVisible();
    if (Q.tab === 'labels') {
      const ex = Q.ex && exs.some(e => e.id === Q.ex) ? Q.ex : (exs.find(e => e.id === 'zj') || exs[0]).id; Q.ex = ex;
      const items = labelItems(ex, Q.all), made = Q.made[ex], name = Store.exhibit(ex).feed.name, hidden = labelItems(ex, true).length - labelItems(ex).length;
      return '<div class="toolbar"><div class="toolfield"><label for="qr-ex">展覽</label>' + select({ id: 'qr-ex', value: ex, act: 'qr-ex', options: exs.map(e => [e.id, e.feed.name]) }) + '</div>' +
        (hidden ? UI.check('包含未上架（' + hidden + ' 則）', Q.all, { act: 'qr-all' }) : '') +
        '<span class="toolbar__grow"></span>' + (made ? btn('整批下載 ZIP（' + items.length + ' 張）', { icon: 'download', act: 'qr-zip', busy: Q.zip, disabled: !items.length }) : '') + '</div>' +
        (!made ? '<div class="card">' + UI.empty({ icon: 'qr', title: name + '：' + items.length + ' 則' + (Q.all ? '' : '已上架的') + '語音導覽有編號', desc: '每則一張展籤 QR Code，觀眾掃了直接開始聽那一則。文字導覽與手語影片沒有編號，請用展場入口的 QR Code。', action: items.length ? btn('產生全部展籤 QR Code', { variant: 'primary', icon: 'qr', act: 'qr-make' }) : '' }) + '</div>'
          : '<p class="small muted">' + items.length + ' 張・編號在導覽內容編輯頁修改，改了這裡跟著變；名稱用線上版本，草稿裡改的名稱要「更新」後才換。</p><div class="qrgrid mt-3">' + items.map(x => qrCard({ url: link('pt:' + x.s.no), no: x.s.no, title: labelName(x), cap: capOf(x), file: '展籤_' + x.s.no + '_' + safe(labelName(x)),
            tags: (x.g.status !== 'published' ? tag(Store.STATUS[Store.statusOf(x.g)].label, Store.STATUS[Store.statusOf(x.g)].tag) : '') + (x.live && x.live.no !== x.s.no ? tag('新編號尚未上線', 'warn') : '') + (x.live && labelName(x) !== Store.guideName(x.g) ? tag('新名稱尚未上線', 'warn') : '') })).join('') + '</div>');
    }
    if (Q.tab === 'entry') return '<p class="small muted">每檔展覽一張，貼在展場入口。觀眾掃了直接開這檔展覽的頁面。</p><div class="qrgrid mt-3">' + exs.map(e => qrCard({ url: link('ex:' + e.id), title: e.feed.name, file: '展場入口_' + safe(e.feed.name), tags: e.status !== 'published' ? tag(Store.STATUS[Store.statusOf(e)].label, Store.STATUS[Store.statusOf(e)].tag) : '' })).join('') + '</div>';
    if (Q.tab === 'signs') { const items = signItems();
      return items.length ? '<div class="toolbar"><span class="small muted">' + items.length + ' 張・每支已上架的手語影片一張，貼在對應的展區。觀眾掃了直接播那一支。</span><span class="toolbar__grow"></span>' + btn('整批下載 ZIP（' + items.length + ' 張）', { icon: 'download', act: 'qr-zip', busy: Q.zip }) + '</div><div class="qrgrid mt-3">' +
        items.map(x => qrCard({ url: x.url, no: /^\d+$/.test(x.code) ? x.code : '', title: x.title, cap: x.cap, file: x.file })).join('') + '</div>'
        : '<div class="card">' + UI.empty({ icon: 'qr', title: '還沒有已上架的手語影片', desc: '手語影片上架後，這裡會出現每支影片的 QR Code。' }) + '</div>'; }
    if (Q.tab === 'system') return qrHero({ title: '系統入口', meta: '館內海報、摺頁、售票口', url: link(''), file: '系統入口', desc: '掃了先到語言選擇，再進首頁。' }) +
      qrHero({ title: '手語專用', meta: '無障礙服務臺、手語導覽標示', url: link('sign'), file: '手語專用', desc: '掃了直接開到手語導覽的介紹頁。外文介面的觀眾會先被問要不要切換成中文，因為手語影片只在中文介面提供。要直接播某一支影片，用「手語影片」分頁的 QR Code。' });
    const rows = [['系統入口', link('')], ['參觀前先聽', link('pre')], ['手語導覽', link('sign')]].concat(exs.map(e => [e.feed.name, link('ex:' + e.id)]));
    return '<section class="card"><div class="card__head"><h2 class="card__title">官網用連結</h2><span class="card__meta">貼在官網的按鈕或文章裡，點了不經過語言選擇，直接開到對應畫面</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">官網用連結</caption><thead><tr><th scope="col">用途</th><th scope="col">連結</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      rows.map(([k, u]) => '<tr><td class="nowrap"><span class="table__name">' + esc(k) + '</span></td><td><span class="qrcard__url">' + esc(u) + '</span></td><td class="table__act">' + btn('複製 ' + k + ' 的連結', { variant: 'ghost', sm: true, icon: 'copy', act: 'qr-copy', data: { url: u } }).replace('<span>複製 ' + esc(k) + ' 的連結</span>', '<span>複製</span>') + '</td></tr>').join('') + '</tbody></table></div></div></section>';
  }
  App.page('qr', {
    route: /^qr$/, nav: 'qr',
    enter() { if (libState !== 'ok') loadLibs().then(() => { if (App.ctx.id === 'qr') App.paint(true); }); },
    preview: () => (Q.tab === 'labels' && Q.made[Q.ex] && labelItems(Q.ex, Q.all)[0] ? { go: 'pt:' + labelItems(Q.ex, Q.all)[0].s.no, label: '展籤：' + labelName(labelItems(Q.ex, Q.all)[0]) } : Q.tab === 'entry' ? { go: 'ex:' + (Q.ex || 'zj'), label: '展場入口' } : Q.tab === 'signs' && signItems()[0] ? { go: 'sign:' + signItems()[0].code, label: '手語影片：' + signItems()[0].title } : Q.tab === 'system' ? { go: 'sign', label: '手語導覽' } : { label: '首頁' }),
    render() {
      const canSet = Store.can('structure') && Store.role() !== 'editor' && Store.role() !== 'viewer';
      const head = listHead('首頁與進站', 'QR Code 與連結');
      const setting = '<section class="card"><div class="card__head"><h2 class="card__title">前臺網址</h2><span class="card__meta">所有 QR Code 與連結都從這個網址開始</span></div><div class="card__body"><div class="row row--top">' +
        '<div class="grow">' + field('前臺網址', input({ id: 'qr-base', value: st().settings.front, disabled: !canSet, attrs: { 'aria-describedby': 'qr-base-hint' } }), { id: 'qr-base' }) + '<p class="field__hint mt-2" id="qr-base-hint">正式上線換網址時改這裡，已經印出去的 QR Code 要重印。</p></div>' +
        (canSet ? '<div class="mt-5">' + btn('儲存網址', { act: 'qr-base-save' }) + '</div>' : '') + '</div></div></section>';
      let body;
      if (libState === 'error') body = UI.notice({ kind: 'error', title: '產生 QR Code 的工具沒有載入', text: '可能是網路中斷。連上網路後再試一次。', action: btn('再試一次', { sm: true, icon: 'refresh', act: 'qr-retry' }) });
      else if (libState !== 'ok') body = '<div class="card"><div class="loading" role="status"><span class="spinner"></span><span>正在準備 QR Code…</span></div></div>';
      else body = UI.tabs([{ k: 'labels', label: '展籤' }, { k: 'entry', label: '展場入口' }, { k: 'signs', label: '手語影片' }, { k: 'system', label: '系統入口與手語專用' }, { k: 'links', label: '官網用連結' }], Q.tab, 'qtab', { label: 'QR Code 種類' }) + '<div role="tabpanel" aria-labelledby="tab-qtab-' + Q.tab + '">' + qrTab() + '</div>';
      return '<div class="page">' + head + body + '<div class="mt-5">' + setting + '</div></div>';
    },
    acts: {
      qtab(el) { Q.tab = el.dataset.k; App.paint(true); const t = document.getElementById('tab-qtab-' + Q.tab); if (t) t.focus(); },
      'qr-ex'(el) { Q.ex = el.value; App.paint(true); },
      'qr-make'() { Q.made[Q.ex] = true; App.paint(true); UI.toast('已產生 ' + labelItems(Q.ex, Q.all).length + ' 張展籤 QR Code'); const z = document.querySelector('[data-act="qr-zip"]'); if (z) z.focus(); },
      'qr-retry'() { loadLibs().then(() => { if (App.ctx.id === 'qr') App.paint(true); }); App.paint(true); },
      'qr-all'(el) { Q.all = el.checked; App.paint(true); const c = document.querySelector('[data-change="qr-all"]'); if (c) c.focus(); },
      async 'qr-png'(el) { download(await qrPng(el.dataset.url, 900, el.dataset.cap), el.dataset.file + '.png'); UI.toast('已下載 ' + el.dataset.file + '.png'); },
      'qr-svg'(el) { download(new Blob([qrSvg(el.dataset.url, el.dataset.cap)], { type: 'image/svg+xml' }), el.dataset.file + '.svg'); UI.toast('已下載 ' + el.dataset.file + '.svg'); },
      async 'qr-copy'(el) { try { await navigator.clipboard.writeText(el.dataset.url); UI.toast('已複製連結'); } catch (e) { UI.toast('沒辦法複製，請手動選取連結', { kind: 'error' }); } },
      async 'qr-zip'() {
        if (Q.zip) return; Q.zip = true; App.paint(true);
        if (Q.tab === 'signs') {
          const zs = new window.JSZip(), list = signItems();
          for (const x of list) { zs.file(x.file + '.png', await qrPng(x.url, 900, x.cap)); zs.file(x.file + '.svg', qrSvg(x.url, x.cap)); }
          zs.file('連結清單.csv', '\ufeff影片代碼,名稱,連結\n' + list.map(x => x.code + ',"' + x.title.replace(/"/g, '""') + '",' + x.url).join('\n'));
          download(await zs.generateAsync({ type: 'blob' }), '手語影片_QRCode.zip');
          Q.zip = false; if (App.ctx.id === 'qr') App.paint(true); UI.toast('已下載 ' + list.length + ' 張手語影片 QR Code（PNG＋SVG）'); return;
        }
        const ex = Store.exhibit(Q.ex), zip = new window.JSZip(), items = labelItems(Q.ex, Q.all);
        for (const x of items) { const f = '展籤_' + x.s.no + '_' + safe(labelName(x)), u = link('pt:' + x.s.no); zip.file(f + '.png', await qrPng(u, 900, capOf(x))); zip.file(f + '.svg', qrSvg(u, capOf(x))); }
        zip.file('連結清單.csv', '﻿編號,名稱,連結\n' + items.map(x => x.s.no + ',"' + labelName(x).replace(/"/g, '""') + '",' + link('pt:' + x.s.no)).join('\n'));
        const blob = await zip.generateAsync({ type: 'blob' }); download(blob, safe(ex.feed.name) + '_展籤QRCode.zip');
        Q.zip = false; if (App.ctx.id === 'qr') App.paint(true); UI.toast('已下載 ' + items.length + ' 張展籤 QR Code（PNG＋SVG）');
      },
      'qr-base-save'() {
        const v = document.getElementById('qr-base').value.trim();
        if (!/^https:\/\/\S+\.\S+/.test(v)) { UI.toast('網址要以 https:// 開頭', { kind: 'error' }); document.getElementById('qr-base').focus(); return; }
        if (v === st().settings.front) return; Store.setSetting('front', v, '前臺網址'); App.paint(true); UI.toast('前臺網址已更新，所有 QR Code 都換成新網址');
      },
    },
  });
})();
