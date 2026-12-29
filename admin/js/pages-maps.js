/* 地圖與點位：樓層底圖與展室、設施點位、路徑、園區與離館交通。
   每頁是一份頁面層級的內容（存草稿／更新）；位置一律用同一個地圖選點元件。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea, select, seg, toggle } = UI;
  const { Editor, diffBy, listHead, moveBtns, refocusMove, planOver } = KIT;
  const st = () => Store.state;
  const uid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
  const crumbs = label => () => [{ label: '地圖與點位' }, { label }];
  const xy = p => (p ? '（' + Math.round(p[0] != null ? p[0] : p.x) + ', ' + Math.round(p[1] != null ? p[1] : p.y) + '）' : '未設定');
  const TYPES = { info: '服務臺', door: '入口', exit: '出口', elev: '電梯', stair: '樓梯', wc: '廁所', bag: '寄物', spot: '景點', kids: '兒童廳', train: '火車劇場', shop: '商店', cafe: '餐飲', park: '停車場', bus: '公車站', bike: 'YouBike', taxi: '計程車' };
  const FINDERS = { ex: '找展覽', gate: '找出入口', wc: '找廁所', elev: '找電梯', stair: '找樓梯', info: '找服務臺', bag: '找寄物' };
  /* 在一張圖上選一個點；回傳 [x,y]｜undefined */
  async function pickXY(title, floor, cur, others, ro, rooms) {
    const p = await UI.mapPicker({ title, maps: st().maps, floors: [floor], defaultFloor: floor, value: cur ? { floor, x: cur[0], y: cur[1] } : null, others: (others || []).map(o => ({ floor, x: o[0], y: o[1] })), over: f => planOver(f, rooms), readonly: ro });
    if (p === undefined || ro) return undefined;
    return p ? [Math.round(p.x), Math.round(p.y)] : null;
  }
  const docPage = (id, E, body, o) => {
    App.page(id, Object.assign({
      route: new RegExp('^' + id + '$'), nav: id,
      enter() { E.init(); }, dirty: E.dirty, leave: E.leave,
      render() { return E.page(body(), false); },
      onField(path, v) { PX.setPath(E.d, path, v); E.live(); },
    }, o, { acts: Object.assign({}, E.acts, o.acts) }));
  };
  /* 一個點的對話框：類型、名稱、說明（可加進館／離館走法）＋位置 */
  function pointDialog(o, done) {
    const w = Object.assign({ type: o.types ? Object.keys(o.types)[0] : '', name: '', note: '', x: null, y: null, sayIn: '', sayOut: '' }, o.value || {});
    const body = () => (o.types ? field('類型', select({ id: 'pd-type', value: w.type, options: Object.entries(o.types) }), { id: 'pd-type' }) + '<div class="mt-4"></div>' : '') +
      field('名稱', input({ id: 'pd-name', value: w.name, attrs: { maxlength: 30, 'data-autofocus': true } }), { id: 'pd-name', req: '必填' }) + '<p class="field__error hide mt-2" id="pd-err">' + icon('alert-circle', 'ic--sm') + '<span>請填寫名稱</span></p>' +
      '<div class="mt-4">' + field('說明', input({ id: 'pd-note', value: w.note, attrs: { maxlength: 60 }, hint: 1 }), { id: 'pd-note', hint: '觀眾點地圖上這個點時看到的一句話。' }) + '</div>' +
      (o.say ? '<div class="mt-4">' + field('進館怎麼走', textarea({ id: 'pd-in', value: w.sayIn }), { id: 'pd-in' }) + '</div><div class="mt-4">' + field('離館怎麼走', textarea({ id: 'pd-out', value: w.sayOut }), { id: 'pd-out' }) + '</div>' : '') +
      '<div class="file mt-4' + (w.x == null ? ' file--empty' : '') + '"><div class="file__icon">' + icon('pin') + '</div><div class="file__main"><p class="file__name">位置・' + esc(st().maps[o.floor].name) + '</p><p class="file__meta" id="pd-pos">' + (w.x == null ? '還沒有位置' : xy([w.x, w.y])) + '</p></div>' + btn(w.x == null ? '設定位置' : '調整位置', { sm: true, icon: 'pin', act: 'pd-pick' }) + '</div>';
    const read = r => { ['type', 'name', 'note'].forEach(k => { const el = r.querySelector('#pd-' + k); if (el) w[k] = el.value; }); const i = r.querySelector('#pd-in'), u = r.querySelector('#pd-out'); if (i) w.sayIn = i.value; if (u) w.sayOut = u.value; };
    UI.dialog({ title: o.title, size: 'md', body: body(), foot: btn('取消', { act: 'dlg-close' }) + btn(o.value ? '完成' : '加入', { variant: 'primary', act: 'ok' }),
      async onAct(a, el, c) {
        if (a === 'pd-pick') { read(c.root); const p = await pickXY('位置：' + (w.name || o.title), o.floor, w.x == null ? null : [w.x, w.y], o.others); if (p === undefined) return; if (p) { w.x = p[0]; w.y = p[1]; } else { w.x = w.y = null; } c.setBody(body()); const b = c.root.querySelector('[data-act="pd-pick"]'); if (b) b.focus(); return; }
        if (a !== 'ok') return; read(c.root);
        if (!w.name.trim()) { c.root.querySelector('#pd-err').classList.remove('hide'); c.root.querySelector('#pd-name').setAttribute('aria-invalid', 'true'); c.root.querySelector('#pd-name').focus(); return; }
        if (w.x == null) { UI.toast('先在地圖上設定位置', { kind: 'error' }); c.root.querySelector('[data-act="pd-pick"]').focus(); return; }
        w.name = w.name.trim(); w.tbd = false; c.close(); done(w);
      } });
  }

  /* =====================================================================
     樓層底圖與展室
     ===================================================================== */
  const FLOORS = ['site', '1F', '2F', '4F'];
  const planText = (rooms, k) => { const p = Store.planOf(rooms, k); return !p ? '' : p.builtin ? p.name : p.name + '（中心 ' + Math.round(p.at.x) + ', ' + Math.round(p.at.y) + '，寬 ' + Math.round(p.at.w) + '，' + p.at.rot + ' 度）'; };
  /* 剛上傳時：整張圖放進展室、置中 */
  function planHome(area, img) {
    const q = area.trim().split(/\s+/).map(a => a.split(',').map(Number)), X = q.map(a => a[0]), Y = q.map(a => a[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.round(Math.min(x1 - x0, (y1 - y0) * img.w / img.h) * 10) / 10, rot: 0 };
  }
  const planPins = k => Store.guidesOf(k).map(g => Store.pin(g.id)).filter(p => p && p.floor === '4F');
  async function planAlign(k) {
    const r = FL.d.rooms[k], p = Store.planOf(FL.d.rooms, k); if (!p || p.builtin) return;
    const src = Store.fileSrc(p); if (!src) { UI.toast('找不到圖檔，請重新上傳', { kind: 'error' }); return; }
    const live = Store.docLive('floors').rooms[k].area, area = validArea(r.area) ? r.area : live, n = planPins(k).length;
    const v = await UI.planAligner({ title: '對齊平面圖：' + r.name, map: st().maps['4F'], area, src, img: p, value: p.at, home: planHome(area, p), others: planPins(k), readonly: FL.ro(), note: '對齊時圖會半透明，前臺顯示原本的顏色。' + (n ? '灰色小點是這檔展覽的導覽點位，不會跟著圖移動。' : '') });
    if (!v || JSON.stringify(v) === JSON.stringify(p.at)) return;
    r.plan = Object.assign({}, p, { at: v }); App.paint(true); FL.live(); if (n) UI.toast('平面圖位置改好了。導覽點位沒有跟著移動，存檔後到「導覽點位」確認');
  }
  const FL = Editor({ kind: 'doc', key: 'floors', noUnpublish: true, title: () => '樓層底圖與展室', crumbs: crumbs('樓層底圖與展室'),
    diff: diffBy([].concat(
      FLOORS.map(f => ['底圖（' + f + '）', s => s.maps[f].file + '・' + s.maps[f].name + (s.maps[f].scale ? '・' + s.maps[f].scale : '')]),
      ['zj', 'asia'].map(k => ['展室（' + k + '）', s => { const r = s.rooms[k]; return [r.name, '範圍 ' + r.area, '展名標籤 ' + xy(r.label), '入口 ' + xy(r.entry), r.tip, planText(s.rooms, k)].join('｜'); }]),
      [['2F 常設展入口', s => xy(s.entry2F)]])) });
  const validArea = a => /^\s*(\d+(\.\d+)?,\d+(\.\d+)?\s+){2,}\d+(\.\d+)?,\d+(\.\d+)?\s*$/.test(a || '');
  function floorsBody() {
    const d = FL.d, ro = FL.ro();
    const maps = '<section class="card"><div class="card__head"><h2 class="card__title">底圖</h2><span class="card__meta">換底圖後，到「導覽點位」確認各點的位置</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">底圖</caption><thead><tr><th scope="col">樓層名稱</th><th scope="col">底圖檔案</th><th scope="col">比例尺</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      FLOORS.map(f => { const m = d.maps[f]; return '<tr><td>' + input({ id: 'fm-n-' + f, value: m.name, bind: 'maps.' + f + '.name', disabled: ro, cls: 'input--sm', attrs: { maxlength: 8, 'aria-label': f + ' 樓層名稱' } }) + '</td>' +
        '<td><div class="cellmedia"><img class="thumb" src="' + esc(m.src) + '" alt=""><div><span class="table__name">' + esc(m.file) + '</span><p class="table__sub">' + m.w + ' × ' + m.h + ' px</p></div></div></td>' +
        '<td>' + input({ id: 'fm-s-' + f, value: m.scale, bind: 'maps.' + f + '.scale', disabled: ro, placeholder: '例：100 px = 10 公尺', attrs: { maxlength: 30, 'aria-label': f + ' 比例尺' } }) + '</td>' +
        '<td class="table__act">' + (ro ? '' : UI.filePick('更換', { sm: true, accept: 'image/png,image/jpeg,image/svg+xml', act: 'fm-file', data: { f }, aria: '更換 ' + m.name + ' 底圖' })) + '</td></tr>'; }).join('') + '</tbody></table></div></div></section>';
    const R = d.rooms, shapes = Object.values(R).filter(r => validArea(r.area)).map(r => ({ points: r.area }));
    const pins = [].concat(...Object.entries(R).map(([k, r]) => [{ id: k + '-label', x: r.label[0], y: r.label[1], kind: 'place', label: r.name + ' 展名標籤' }, { id: k + '-entry', x: r.entry[0], y: r.entry[1], kind: 'stop', label: r.name + ' 入口' }]));
    const exOf = k => { const e = st().exhibits.find(x => x.id === k); return e ? e.feed.name.split('：')[0] : ''; };
    const noRoom = st().exhibits.filter(e => e.feed.floor === '4F' && !R[e.id]).map(e => '「' + e.feed.name.split('：')[0] + '」');
    const room = (k, r) => '<div class="card mt-4"><div class="card__head"><h3 class="card__title">' + esc(r.name) + '</h3><span class="card__meta">4F' + (exOf(k) ? '・' + esc(exOf(k)) : '') + '</span></div><div class="card__body">' +
      '<div class="fieldrow">' + field('展室名稱', input({ id: 'rm-n-' + k, value: r.name, bind: 'rooms.' + k + '.name', disabled: ro, attrs: { maxlength: 20 } }), { id: 'rm-n-' + k }) +
      field('出電梯方向提示', input({ id: 'rm-t-' + k, value: r.tip, bind: 'rooms.' + k + '.tip', disabled: ro, attrs: { maxlength: 40 } }), { id: 'rm-t-' + k }) + '</div>' +
      '<div class="mt-4">' + field('展室範圍', input({ id: 'rm-a-' + k, value: r.area, bind: 'rooms.' + k + '.area', disabled: ro, error: !validArea(r.area), hint: 1 }), { id: 'rm-a-' + k, error: validArea(r.area) ? '' : '至少三個點，格式「x,y x,y x,y」', hint: '依序填範圍的角落座標，地圖上的框會跟著變。' }) + '</div>' +
      '<div class="row mt-4">' + btn('展名標籤 ' + xy(r.label), { sm: true, icon: 'pin', act: 'rm-pos', data: { k, p: 'label' }, disabled: ro && false }) + btn('入口 ' + xy(r.entry), { sm: true, icon: 'pin', act: 'rm-pos', data: { k, p: 'entry' } }) + '</div>' +
      '<div class="mt-4">' + (pl => UI.fileRow({ icon: 'file', title: '展櫃平面圖', file: pl, blank: '還沒有平面圖。支援 PNG、JPG、SVG', actions: (pl && !pl.builtin ? btn(ro ? '查看位置' : '調整位置', { sm: true, icon: 'pin', act: 'rm-plan-align', data: { k }, aria: (ro ? '查看' : '調整') + r.name + '平面圖的位置' }) : '') + (ro ? '' : UI.filePick(pl ? '更換' : '上傳', { sm: true, accept: '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml', act: 'rm-plan', data: { k }, aria: (pl ? '更換' : '上傳') + r.name + '展櫃平面圖' }) + (pl ? btn('移除展櫃平面圖', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'rm-plan-remove', data: { k } }) : '')) }))(Store.planOf(d.rooms, k)) + '</div></div></div>';
    const rooms = '<section class="card"><div class="card__head"><h2 class="card__title">特展室</h2><span class="card__meta">地圖上的展室框、展名與入口</span></div><div class="card__body"><div class="split"><div class="split__sticky stack stack--sm">' +
      UI.mapView(st().maps['4F'], pins, { shapes, over: planOver('4F', R), alt: '框起來的是特展室範圍' }) + UI.legend([['place', '展名標籤'], ['stop', '展室入口']]) + '</div><div>' + Object.entries(R).map(([k, r]) => room(k, r)).join('') + (noRoom.length ? '<div class="mt-4">' + UI.notice({ text: noRoom.join('、') + '還沒有展室，先不能放平面圖。' }) + '</div>' : '') + '</div></div></div></section>';
    const e2 = '<section class="card"><div class="card__head"><h2 class="card__title">2F 常設展入口</h2></div><div class="card__body"><div class="row"><span>' + esc(st().maps['2F'].name) + ' ' + xy(d.entry2F) + '</span>' + btn(ro ? '查看位置' : '調整位置', { sm: true, icon: 'pin', act: 'e2-pos' }) + '</div></div></section>';
    return maps + rooms + e2;
  }
  docPage('maps', FL, floorsBody, {
    preview: () => ({ go: 'map:4F', label: '地圖・4F', fixed: '底圖、展室名稱與範圍' }),
    files: {
      'fm-file'(f, el) { const k = el.dataset.f; UI.readImage(f).then(m => { const mid = Store.addMedia(m); Object.assign(FL.d.maps[k], { src: Store.imgSrc({ mid }), file: m.name, w: m.w, h: m.h }); App.paint(true); FL.live(); UI.toast(FL.d.maps[k].name + ' 底圖已換成 ' + m.name + '，按「更新」後前臺才會換'); }).catch(e => UI.toast(e.message, { kind: 'error' })); },
      'rm-plan'(f, el) {
        const k = el.dataset.k, r = FL.d.rooms[k], doc = FL.d;
        UI.readPlan(f).then(m => {
          if (FL.d !== doc) return;   /* 讀檔時離開了這一頁 */
          r.plan = { mid: Store.addMedia(m), name: m.name, size: m.size, w: m.w, h: m.h, at: planHome(validArea(r.area) ? r.area : Store.docLive('floors').rooms[k].area, m) };
          App.paint(true); FL.live(); planAlign(k);
        }).catch(e => UI.toast(e.message, { kind: 'error' }));
      },
    },
    acts: {
      async 'rm-pos'(el) { const r = FL.d.rooms[el.dataset.k], k = el.dataset.p, p = await pickXY(r.name + (k === 'label' ? ' 展名標籤' : ' 入口'), '4F', r[k], [], FL.ro(), FL.d.rooms); if (!p) return; r[k] = p; App.paint(true); FL.live(); },
      'rm-plan-align'(el) { planAlign(el.dataset.k); },
      'rm-plan-remove'(el) { FL.d.rooms[el.dataset.k].plan = null; App.paint(true); FL.live(); },
      async 'e2-pos'() { const p = await pickXY('2F 常設展入口', '2F', FL.d.entry2F, [], FL.ro()); if (!p) return; FL.d.entry2F = p; App.paint(true); FL.live(); },
    },
  });

  /* =====================================================================
     設施點位
     ===================================================================== */
  const PL = Editor({ kind: 'doc', key: 'places', noUnpublish: true, title: () => '設施點位', crumbs: crumbs('設施點位'),
    diff: diffBy([].concat(['1F', '2F', '4F'].map(f => ['設施（' + f + '）', s => s.places[f].map(p => (TYPES[p.type] || p.type) + ' ' + p.name + xy(p)).join('\n'), true]),
      [['地圖快捷列', s => s.finders.filter(x => x.on).map(x => FINDERS[x.k] || x.k)]],
      ['1F', '2F', '4F'].map(f => ['地標（' + f + '）', s => (s.landmarks[f] || []).map(p => p.name + xy(p)).join('\n'), true]))) });
  const PV = { floor: '2F', sel: '' };
  function placesBody() {
    const d = PL.d, ro = PL.ro(), list = d.places[PV.floor], lm = d.landmarks[PV.floor] || [];
    const sorted = list.slice().sort((a, b) => (b.tbd - a.tbd));
    const pins = list.map(p => ({ id: p.id, x: p.x, y: p.y, kind: 'place', tbd: p.tbd, label: (TYPES[p.type] || p.type) + '：' + p.name })).concat(lm.map(p => ({ id: p.id, x: p.x, y: p.y, kind: 'stop', label: '地標：' + p.name })));
    const row = p => '<tr' + (p.id === PV.sel ? ' class="is-selected"' : '') + '><td class="nowrap">' + esc(TYPES[p.type] || p.type) + '</td><td><span class="table__name">' + esc(p.name) + '</span>' + (p.note ? '<p class="table__sub">' + esc(p.note) + '</p>' : '') + '</td><td class="nowrap">' + (p.tbd ? tag('位置待確認', 'warn') : '<span class="small muted">' + xy(p) + '</span>') + '</td>' +
      '<td class="table__act">' + btn((ro ? '查看 ' : '編輯 ') + p.name, { variant: 'ghost', sm: true, icon: ro ? 'eye' : 'edit', iconOnly: true, act: 'pl-edit', data: { id: p.id } }) + (ro ? '' : btn('刪除 ' + p.name, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'pl-del', data: { id: p.id } })) + '</td></tr>';
    const table = '<section class="card"><div class="card__head"><h2 class="card__title">設施</h2><span class="card__meta">' + list.length + ' 個・位置待確認排在前面</span><span class="card__grow"></span>' + (ro ? '' : btn('新增設施', { sm: true, icon: 'plus', act: 'pl-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">' + esc(PV.floor) + ' 設施</caption><thead><tr><th scope="col">類型</th><th scope="col" class="table__grow">名稱</th><th scope="col">位置</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      (sorted.map(row).join('') || '<tr class="table__empty"><td colspan="4">這一層還沒有設施。</td></tr>') + '</tbody></table></div></div></section>';
    const lmCard = '<section class="card"><div class="card__head"><h2 class="card__title">地標</h2><span class="card__meta">導航時用來說「走到 ○○ 再左轉」</span><span class="card__grow"></span>' + (ro ? '' : btn('新增地標', { sm: true, icon: 'plus', act: 'lm-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">地標</caption><thead><tr><th scope="col">名稱</th><th scope="col">位置</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      (lm.map(p => '<tr><td><span class="table__name">' + esc(p.name) + '</span>' + (p.note ? '<p class="table__sub">' + esc(p.note) + '</p>' : '') + '</td><td class="small muted nowrap">' + xy(p) + '</td><td class="table__act">' + btn((ro ? '查看 ' : '編輯 ') + p.name, { variant: 'ghost', sm: true, icon: ro ? 'eye' : 'edit', iconOnly: true, act: 'lm-edit', data: { id: p.id } }) + (ro ? '' : btn('刪除 ' + p.name, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'lm-del', data: { id: p.id } })) + '</td></tr>').join('') || '<tr class="table__empty"><td colspan="3">這一層沒有地標。</td></tr>') + '</tbody></table></div></div></section>';
    const fd = d.finders;
    const finders = '<section class="card"><div class="card__head"><h2 class="card__title">地圖快捷列</h2><span class="card__meta">前臺地圖上方「找…」按鈕的種類與順序，各樓層共用</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">地圖快捷列</caption><thead><tr><th scope="col">順序</th><th scope="col">按鈕</th><th scope="col">顯示</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      fd.map((x, i) => '<tr' + (x.on ? '' : ' class="is-disabled"') + '><td><span class="table__no">' + (i + 1) + '</span></td><td>' + esc(FINDERS[x.k] || x.k) + '</td><td>' + toggle(x.on ? '顯示' : '隱藏', x.on, { id: 'fd-on-' + x.k, act: 'fd-toggle', data: { k: x.k }, disabled: ro }) + '</td><td class="table__act">' + (ro ? '' : moveBtns('fd-move', x.k, i, fd.length)) + '</td></tr>').join('') + '</tbody></table></div></div></section>';
    return '<div class="toolbar">' + seg('pl-floor', ['1F', '2F', '4F'].map(f => [f, st().maps[f].name + '（' + d.places[f].length + '）']), PV.floor, { label: '樓層', act: 'pl-floor' }) + '<span class="toolbar__grow"></span><span class="small muted">園區的點位在「園區與離館交通」</span></div>' +
      '<div class="split"><div class="split__sticky stack stack--sm">' + UI.mapView(st().maps[PV.floor], pins, { sel: PV.sel, act: ro ? 'pl-sel' : 'pl-edit' }) + UI.legend([['place', '設施'], ['place', '位置待確認', true], ['stop', '地標']]) + '</div><div>' + table + lmCard + '</div></div>' + finders;
  }
  const others = (exceptId) => [].concat(PL.d.places[PV.floor], PL.d.landmarks[PV.floor] || []).filter(p => p.id !== exceptId).map(p => [p.x, p.y]);
  docPage('places', PL, placesBody, {
    preview: () => ({ go: 'map:' + PV.floor, label: '地圖・' + PV.floor, fixed: '設施' }),
    acts: {
      'pl-floor'(el) { PV.floor = el.value; PV.sel = ''; App.paint(true); },
      'pl-sel'(el) { PV.sel = el.dataset.id; App.paint(true); },
      'pl-add'() { pointDialog({ title: '新增設施・' + PV.floor, floor: PV.floor, types: TYPES, others: others() }, w => { PL.d.places[PV.floor].push({ id: PV.floor + '-n' + uid(''), type: w.type, name: w.name, x: w.x, y: w.y, note: w.note, tbd: false }); App.paint(true); PL.live(); UI.toast('已加入「' + w.name + '」，按「更新」後前臺地圖才會出現'); }); },
      'pl-edit'(el) {
        const list = PL.d.places[PV.floor], i = list.findIndex(p => p.id === el.dataset.id);
        if (i < 0) { const lm = (PL.d.landmarks[PV.floor] || []).find(p => p.id === el.dataset.id); if (lm) PL.page_lm(lm.id); return; }
        PV.sel = list[i].id;
        if (PL.ro()) { App.paint(true); return; }
        pointDialog({ title: '編輯設施', floor: PV.floor, types: TYPES, value: list[i], others: others(list[i].id) }, w => { list[i] = Object.assign({}, list[i], w); App.paint(true); PL.live(); });
      },
      async 'pl-del'(el) { const list = PL.d.places[PV.floor], p = list.find(x => x.id === el.dataset.id); const ok = await UI.confirm({ title: '刪除「' + p.name + '」？', ok: '刪除', danger: true, body: '<p>今日活動如果帶到這個點，會改成不帶到地圖。按「更新」前都還能從版本紀錄找回。</p>' }); if (!ok) return; PL.d.places[PV.floor] = list.filter(x => x.id !== p.id); App.paint(true); PL.live(); },
      'lm-add'() { pointDialog({ title: '新增地標・' + PV.floor, floor: PV.floor, others: others() }, w => { (PL.d.landmarks[PV.floor] = PL.d.landmarks[PV.floor] || []).push({ id: 'lm-' + PV.floor + '-n' + uid(''), name: w.name, x: w.x, y: w.y, note: w.note }); App.paint(true); PL.live(); }); },
      'lm-edit'(el) { PL.page_lm(el.dataset.id); },
      'lm-del'(el) { PL.d.landmarks[PV.floor] = PL.d.landmarks[PV.floor].filter(x => x.id !== el.dataset.id); App.paint(true); PL.live(); },
      'fd-toggle'(el) { const x = PL.d.finders.find(f => f.k === el.dataset.k); x.on = !x.on; App.paint(true); PL.live(); },
      'fd-move'(el) { const b = PL.d.finders, i = b.findIndex(x => x.k === el.dataset.id), j = i + +el.dataset.dir; if (j < 0 || j >= b.length) return; [b[i], b[j]] = [b[j], b[i]]; App.paint(true); PL.live(); refocusMove('fd-move', el.dataset.id, +el.dataset.dir); },
    },
  });
  PL.page_lm = id => { const list = PL.d.landmarks[PV.floor], i = list.findIndex(p => p.id === id); if (PL.ro()) return; pointDialog({ title: '編輯地標', floor: PV.floor, value: list[i], others: others(id) }, w => { list[i] = { id, name: w.name, x: w.x, y: w.y, note: w.note }; App.paint(true); PL.live(); }); };

  /* =====================================================================
     路徑
     ===================================================================== */
  const PA = Editor({ kind: 'doc', key: 'paths', noUnpublish: true, title: () => '路徑', crumbs: crumbs('路徑'),
    diff: diffBy([].concat(['1F', '2F', '4F'].map(f => ['可走區域（' + f + '）', s => s.walk[f].name]), ['1F', '2F', '4F'].map(f => ['電梯位置（' + f + '）', s => xy(s.elev[f])]),
      [['室內與園區銜接的門', s => s.doors.map(x => x.name + ' 園區' + xy(x.site) + ' 1F' + xy(x.f1) + '：' + x.say).join('\n'), true]])) });
  function pathsBody() {
    const d = PA.d, ro = PA.ro();
    const walk = '<section class="card"><div class="card__head"><h2 class="card__title">可走區域</h2><span class="card__meta">導航畫路線時只會走在這些區域裡</span></div><div class="card__body">' +
      ['1F', '2F', '4F'].map(f => UI.fileRow({ icon: 'map', title: st().maps[f].name + ' 可走區域', file: { name: d.walk[f].name + '・' + d.walk[f].size }, actions: ro ? '' : UI.filePick('更換', { sm: true, accept: 'image/png', act: 'pa-walk', data: { f }, aria: '更換 ' + f + ' 可走區域' }) })).join('') +
      '<p class="field__hint mt-2">黑白 PNG：白色是可以走的地方。和底圖同尺寸。</p></div></section>';
    const elev = '<section class="card"><div class="card__head"><h2 class="card__title">跨樓層電梯</h2><span class="card__meta">同一部電梯連接 1F、2F、4F，導航跨樓層時從這裡換層</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">電梯位置</caption><thead><tr><th scope="col">樓層</th><th scope="col">電梯口位置</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      ['1F', '2F', '4F'].map(f => '<tr><td>' + esc(st().maps[f].name) + '</td><td class="small muted nowrap">' + xy(d.elev[f]) + '</td><td class="table__act">' + btn((ro ? '查看 ' : '調整 ') + f + ' 電梯口', { variant: 'ghost', sm: true, icon: 'pin', iconOnly: true, act: 'pa-elev', data: { f } }) + '</td></tr>').join('') + '</tbody></table></div></div></section>';
    const doors = '<section class="card"><div class="card__head"><h2 class="card__title">室內與園區銜接的門</h2><span class="card__meta">導航從園區走進室內（或反過來）時經過的門</span></div><div class="card__body">' +
      d.doors.map((x, i) => '<div class="' + (i ? 'mt-5' : '') + '"><p class="strong">' + esc(x.name) + '</p><div class="row mt-2">' + btn('園區位置 ' + xy(x.site), { sm: true, icon: 'pin', act: 'pa-door', data: { i, p: 'site' } }) + btn('1F 位置 ' + xy(x.f1), { sm: true, icon: 'pin', act: 'pa-door', data: { i, p: 'f1' } }) + '</div>' +
        '<div class="mt-3">' + field('方向文字', textarea({ id: 'pa-say-' + i, value: x.say, bind: 'doors.' + i + '.say', disabled: ro }), { id: 'pa-say-' + i, hint: '導航走到這扇門時顯示的說明。' }) + '</div></div>').join('') + '</div></section>';
    return walk + elev + doors;
  }
  docPage('paths', PA, pathsBody, {
    preview: () => ({ go: 'map:1F', label: '地圖・1F', fixed: '路徑' }),
    files: { 'pa-walk'(f, el) { if (!/\.png$/i.test(f.name)) { UI.toast('請選 PNG 檔', { kind: 'error' }); return; } PA.d.walk[el.dataset.f] = { name: f.name, size: UI.fmtSize(f.size) }; App.paint(true); PA.live(); } },
    acts: {
      async 'pa-elev'(el) { const f = el.dataset.f, p = await pickXY(f + ' 電梯口', f, PA.d.elev[f], [], PA.ro()); if (!p) return; PA.d.elev[f] = p; App.paint(true); PA.live(); },
      async 'pa-door'(el) { const x = PA.d.doors[+el.dataset.i], k = el.dataset.p, p = await pickXY(x.name + (k === 'site' ? '・園區' : '・1F'), k === 'site' ? 'site' : '1F', x[k], [], PA.ro()); if (!p) return; x[k] = p; App.paint(true); PA.live(); },
    },
  });

  /* =====================================================================
     園區與離館交通
     ===================================================================== */
  const SITE_T = { door: '入口', exit: '出口', park: '停車場', bus: '公車站', bike: 'YouBike', taxi: '計程車', wc: '戶外廁所', spot: '景點' };
  const SI = Editor({ kind: 'doc', key: 'site', noUnpublish: true, title: () => '園區與離館交通', crumbs: crumbs('園區與離館交通'),
    diff: diffBy([['園區點位', s => s.points.map(p => (SITE_T[p.type] || p.type) + ' ' + p.name + xy(p)).join('\n'), true], ['點位走法', s => s.points.map(p => p.name + '｜進：' + p.sayIn + '｜離：' + p.sayOut).join('\n'), true],
      ['離館路線', s => s.leave.exit, true], ['計程車', s => s.leave.taxi, true], ['公車', s => s.leave.bus, true]]) });
  let siSel = '';
  function siteBody() {
    const d = SI.d, ro = SI.ro();
    const pins = d.points.map(p => ({ id: p.id, x: p.x, y: p.y, kind: ['door', 'exit'].includes(p.type) ? 'stop' : 'place', label: (SITE_T[p.type] || p.type) + '：' + p.name }));
    const table = '<section class="card"><div class="card__head"><h2 class="card__title">園區點位</h2><span class="card__meta">' + d.points.length + ' 個</span><span class="card__grow"></span>' + (ro ? '' : btn('新增點位', { sm: true, icon: 'plus', act: 'si-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">園區點位</caption><thead><tr><th scope="col">類型</th><th scope="col" class="table__grow">名稱</th><th scope="col">走法</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      d.points.map(p => '<tr' + (p.id === siSel ? ' class="is-selected"' : '') + '><td class="nowrap">' + esc(SITE_T[p.type] || p.type) + '</td><td><span class="table__name">' + esc(p.name) + '</span>' + (p.note ? '<p class="table__sub">' + esc(p.note.length > 30 ? p.note.slice(0, 30) + '…' : p.note) + '</p>' : '') + '</td>' +
        '<td>' + (p.sayIn || p.sayOut ? tag('已填', 'ok') : '<span class="muted">—</span>') + '</td><td class="table__act">' + btn((ro ? '查看 ' : '編輯 ') + p.name, { variant: 'ghost', sm: true, icon: ro ? 'eye' : 'edit', iconOnly: true, act: 'si-edit', data: { id: p.id } }) + (ro ? '' : btn('刪除 ' + p.name, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'si-del', data: { id: p.id } })) + '</td></tr>').join('') + '</tbody></table></div></div></section>';
    const leave = '<section class="card"><div class="card__head"><h2 class="card__title">離館與交通</h2><span class="card__meta">前臺「離館指南」頁的文字</span></div><div class="card__body">' +
      field('離館路線', textarea({ id: 'si-exit', value: d.leave.exit, bind: 'leave.exit', disabled: ro }), { id: 'si-exit' }) +
      '<div class="mt-4">' + field('計程車', textarea({ id: 'si-taxi', value: d.leave.taxi, bind: 'leave.taxi', disabled: ro }), { id: 'si-taxi' }) + '</div>' +
      '<div class="mt-4">' + field('公車', textarea({ id: 'si-bus', value: d.leave.bus, bind: 'leave.bus', disabled: ro }), { id: 'si-bus' }) + '</div></div></section>';
    return '<div class="split"><div class="split__sticky stack stack--sm">' + UI.mapView(st().maps.site, pins, { sel: siSel, act: 'si-edit' }) + UI.legend([['stop', '出入口'], ['place', '交通與景點']]) + '</div><div>' + table + leave + '</div></div>';
  }
  docPage('site', SI, siteBody, {
    preview: () => ({ go: 'home:map', label: '地圖', fixed: '園區資訊' }),
    acts: {
      'si-add'() { pointDialog({ title: '新增園區點位', floor: 'site', types: SITE_T, say: true, others: SI.d.points.map(p => [p.x, p.y]) }, w => { SI.d.points.push({ id: 'site-n' + uid(''), type: w.type, name: w.name, x: w.x, y: w.y, note: w.note, tbd: false, sayIn: w.sayIn, sayOut: w.sayOut }); App.paint(true); SI.live(); UI.toast('已加入「' + w.name + '」，按「更新」後前臺才會出現'); }); },
      'si-edit'(el) {
        const i = SI.d.points.findIndex(p => p.id === el.dataset.id); siSel = el.dataset.id;
        if (SI.ro()) { App.paint(true); return; }
        pointDialog({ title: '編輯園區點位', floor: 'site', types: SITE_T, say: true, value: SI.d.points[i], others: SI.d.points.filter(p => p.id !== el.dataset.id).map(p => [p.x, p.y]) }, w => { SI.d.points[i] = Object.assign({}, SI.d.points[i], w); App.paint(true); SI.live(); });
      },
      async 'si-del'(el) { const p = SI.d.points.find(x => x.id === el.dataset.id); const ok = await UI.confirm({ title: '刪除「' + p.name + '」？', ok: '刪除', danger: true, body: '<p>按「更新」前都還能從版本紀錄找回。</p>' }); if (!ok) return; SI.d.points = SI.d.points.filter(x => x.id !== p.id); App.paint(true); SI.live(); },
    },
  });
})();
