/* 地圖與點位：樓層底圖與展區、設施點位、路徑、園區與離館交通。
   每頁是一份頁面層級的內容（存草稿／更新）；位置一律用同一個地圖選點元件。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea, select, seg, toggle } = UI;
  const { Editor, diffBy, listHead, moveBtns, refocusMove, planOver, exShort } = KIT;
  const st = () => Store.state;
  const uid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 1e4);
  const crumbs = label => () => [{ label: '地圖與點位' }, { label }];
  const xy = p => (p && (p[0] != null || p.x != null) ? '（' + Math.round(p[0] != null ? p[0] : p.x) + ', ' + Math.round(p[1] != null ? p[1] : p.y) + '）' : '未設定');
  const TYPES = { info: '服務臺', door: '入口', exit: '出口', elev: '電梯', stair: '樓梯', wc: '廁所', bag: '寄物', spot: '景點', kids: '兒童廳', train: '火車劇場', shop: '商店', cafe: '餐飲', park: '停車場', bus: '公車站', bike: 'YouBike', taxi: '計程車' };
  const FINDERS = { ex: '找展覽', gate: '找出入口', wc: '找廁所', elev: '找電梯', stair: '找樓梯', info: '找服務臺', bag: '找寄物' };
  /* 在一張圖上選一個點；回傳 [x,y]｜undefined */
  async function pickXY(title, floor, cur, others, ro) {
    const p = await UI.mapPicker({ title, maps: st().maps, floors: [floor], defaultFloor: floor, value: cur ? { floor, x: cur[0], y: cur[1] } : null, others: (others || []).map(o => ({ floor, x: o[0], y: o[1] })), over: f => planOver(f), readonly: ro });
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
  /* 點位直接在頁面上改：清單點一筆，在那一列底下展開欄位，位置在左邊地圖上放。
     o：page、prefix（欄位 id 與動作的前綴）、floor()、setFloor(f)、
        lists(d)：[{floor, path, list, types, say, kind, label, gone}]，path＝在草稿裡的路徑、label＝新增時的名稱、gone＝刪除時的提醒 */
  function Points(E, o) {
    const P = { sel: '', keep: '' }, x = o.prefix, act = n => x + '-' + n;
    const here = () => o.lists(E.d).filter(l => l.floor === o.floor());
    P.hit = id => { for (const l of o.lists(E.d)) { const i = l.list.findIndex(p => p.id === id); if (i >= 0) return { l, i, p: l.list[i], path: l.path + '.' + i }; } return null; };
    const sel = () => P.sel && P.hit(P.sel);
    const map = () => st().maps[o.floor()];
    const empty = p => !p.name.trim() && p.x == null && !(p.note || p.sayIn || p.sayOut);
    /* 新增後什麼都沒填就離開：不留空白的一筆 */
    P.tidy = () => { const h = sel(); if (h && empty(h.p)) { h.l.list.splice(h.i, 1); P.sel = ''; } };
    /* 剛新增、還沒填的空白一筆不算修改 */
    P.dirty = () => { const h = sel(); if (!h || !empty(h.p)) return E.dirty(); h.l.list.splice(h.i, 1); const r = E.dirty(); h.l.list.splice(h.i, 0, h.p); return r; };
    P.checks = d => { const must = []; o.lists(d).forEach(l => l.list.forEach(p => { const n = l.floor === 'site' ? '' : l.floor + ' ', t = n + (p.name.trim() || '還沒有名稱的' + l.label);
      must.push({ key: p.id + 'n', field: x + '-name-' + p.id, label: t, ok: !!p.name.trim(), todo: '填寫名稱' }, { key: p.id + 'p', field: x + '-x-' + p.id, label: t, ok: p.x != null, todo: '在地圖上放好位置' }); }));
      return { must, advice: [], ready: must.every(m => m.ok), done: must.filter(m => m.ok).length }; };
    P.pins = () => here().reduce((a, l) => a.concat(l.list.filter(p => p.x != null && (E.ro() || p.id !== P.sel)).map(p => ({ id: p.id, x: p.x, y: p.y, kind: l.kind(p), tbd: p.tbd, label: (l.types ? l.types[p.type] || p.type : l.label) + '：' + p.name }))), []);
    P.map = () => { const h = sel(); return UI.mapView(map(), P.pins(), { sel: P.sel, act: act('sel'), over: planOver(o.floor()), edit: h && !E.ro() ? { name: h.p.name || h.l.label, at: h.p.x == null ? null : h.p } : null }); };
    const now = p => (p.x == null ? '還沒有位置' : esc(map().name) + xy(p)) + (p.tbd ? ' ' + tag('位置待確認', 'warn') : '');
    function panel(h) {
      const p = h.p, ro = E.ro(), id = n => x + '-' + n + '-' + p.id, bind = n => h.path + '.' + n, bad = E.showErr && !p.name.trim() ? '填寫名稱' : '', m = map();
      return '<div class="stack stack--sm">' + (h.l.types ? field('類型', select({ id: id('type'), value: p.type, bind: bind('type'), options: Object.entries(h.l.types), disabled: ro }), { id: id('type') }) : '') +
        field('名稱', input({ id: id('name'), value: p.name, bind: bind('name'), disabled: ro, error: bad, attrs: { maxlength: 30 } }), { id: id('name'), req: '必填', error: bad }) +
        field('說明', input({ id: id('note'), value: p.note, bind: bind('note'), disabled: ro, hint: 1, attrs: { maxlength: 60 } }), { id: id('note'), hint: '觀眾點地圖上這個點時看到的一句話。' }) +
        (h.l.say ? field('進館怎麼走', textarea({ id: id('in'), value: p.sayIn, bind: bind('sayIn'), disabled: ro }), { id: id('in') }) + field('離館怎麼走', textarea({ id: id('out'), value: p.sayOut, bind: bind('sayOut'), disabled: ro }), { id: id('out') }) : '') +
        '<div><p class="field__label">位置</p><p class="strong mt-1" id="' + x + '-now" role="status">' + now(p) + '</p></div>' +
        (ro ? '' : '<p class="small muted">' + (p.x == null ? '點一下左邊的地圖，放好位置。' : KIT.MAP_HOW) + '</p>' +
          '<div class="fieldrow">' + ['x', 'y'].map(k => field(k.toUpperCase(), input({ id: id(k), type: 'number', value: p[k] == null ? '' : Math.round(p[k]), error: E.showErr && p.x == null, attrs: { min: 0, max: k === 'x' ? m.w : m.h, inputmode: 'numeric', 'data-input': act('xy'), 'data-change': act('xy-end') } }), { id: id(k) })).join('') + '</div>' +
          '<div class="row">' + (p.tbd ? btn('確認位置', { sm: true, icon: 'check', act: act('ok') }) : '') + btn('放大地圖編輯', { variant: 'ghost', sm: true, icon: 'search', act: act('big') }) + '<span class="grow"></span>' + btn('刪除', { variant: 'danger', sm: true, icon: 'trash', act: act('del') }) + '</div>' +
          '<p class="small muted">改好後，按右上角的「存草稿」' + (E.canGo() ? '或「更新」' : '') + '。</p>') + '</div>';
    }
    /* cells(p)：每一列的內容；cols：含操作欄的欄數 */
    P.rows = (l, list, cols, cells) => list.map(p => KIT.openRow({ id: p.id, act: act('sel'), on: p.id === P.sel, ro: E.ro(), name: p.name || l.label, cols, cells: cells(p), panel: p.id === P.sel ? panel(P.hit(p.id)) : '' })).join('');
    P.name = p => '<span class="table__name" id="' + x + '-cell-' + p.id + '">' + esc(p.name || '（還沒有名稱）') + '</span>';
    P.first = p => !!p.tbd || (p.id === P.keep && p.id === P.sel);
    const refresh = () => { App.paint(true); E.live(); };
    const move = q => { const p = sel().p; p.x = q.x; p.y = q.y; if (p.tbd) p.tbd = false; };
    const open = (id, onMap) => { const h = P.hit(id); P.sel = id; P.keep = h.p.tbd ? id : ''; if (h.l.floor !== o.floor()) o.setFloor(h.l.floor); refresh(); KIT.showRow(id); const c = onMap && document.querySelector('#' + x + '-map .pin--current'), b = c || document.getElementById('row-btn-' + id); if (b) b.focus({ preventScroll: true }); };
    P.add = (path, p) => { P.tidy(); const l = o.lists(E.d).find(q => q.path === path); l.list.push(p); P.keep = p.id; P.sel = p.id; refresh(); KIT.showRow(p.id); const n = document.getElementById(x + '-name-' + p.id); if (n) n.focus({ preventScroll: true }); };
    P.reveal = id => { const m = new RegExp('^' + x + '-(?:name|x)-(.+)$').exec(id || ''), h = m && P.hit(m[1]); if (!h || P.sel === m[1]) return; P.tidy(); P.sel = m[1]; if (h.l.floor !== o.floor()) o.setFloor(h.l.floor); App.paint(true); };
    P.onField = path => { const h = sel(); if (!h) return; if (/\.type$/.test(path)) App.paint(true); else if (/\.name$/.test(path)) App.patch(x + '-cell-' + h.p.id, esc(h.p.name || '（還沒有名稱）')); };
    P.acts = {
      [act('sel')](el) { const id = el.dataset.id, was = P.sel, onMap = el.classList.contains('mpin'); P.tidy(); if (was === id) { P.sel = ''; refresh(); const b = document.getElementById('row-btn-' + id); if (b && !onMap) b.focus({ preventScroll: true }); return; } open(id, onMap); },
      [act('xy')]() {
        const p = sel().p, a = document.getElementById(x + '-x-' + p.id).value, b = document.getElementById(x + '-y-' + p.id).value; if (a === '' || b === '' || !isFinite(+a) || !isFinite(+b)) return;
        const m = map(), c = (v, max) => Math.max(0, Math.min(max, Math.round(v))); move({ x: c(+a, m.w), y: c(+b, m.h) }); App.patch(x + '-map', P.map()); App.patch(x + '-now', now(p)); E.live();
      },
      [act('xy-end')]() { const p = sel().p; if (p.x != null) ['x', 'y'].forEach(k => { const f = document.getElementById(x + '-' + k + '-' + p.id); if (f.value !== '' || k === 'y') f.value = Math.round(p[k]); }); },
      [act('ok')]() { const p = sel().p; p.tbd = false; refresh(); const b = document.getElementById('row-btn-' + p.id); if (b) b.focus({ preventScroll: true }); },
      async [act('big')](el) { const p = sel().p, q = await pickXY('位置：' + (p.name || sel().l.label), o.floor(), p.x == null ? null : [p.x, p.y], here().reduce((a, l) => a.concat(l.list), []).filter(k => k !== p && k.x != null).map(k => [k.x, k.y])); if (q === undefined) return; if (q) move({ x: q[0], y: q[1] }); else { p.x = p.y = null; } refresh(); const b = document.querySelector('[data-act="' + act('big') + '"]'); if (b) b.focus({ preventScroll: true }); },
      async [act('del')]() {
        const h = sel(), n = h.p.name || h.l.label; if (!empty(h.p) && !await UI.confirm({ title: '刪除「' + n + '」？', ok: '刪除', danger: true, body: '<p>' + (h.l.gone || '') + '按「更新」前都還能從版本紀錄找回。</p>' })) return;
        const g = P.hit(h.p.id); g.l.list.splice(g.i, 1); P.sel = ''; refresh();
      },
    };
    KIT.mapEdit({ page: o.page, box: x + '-map', map, pos: () => sel().p, move, done: refresh });
    return P;
  }

  /* =====================================================================
     樓層底圖與展區：一層樓一個分頁，左邊地圖，右邊底圖設定與這一層的展區
     ===================================================================== */
  const FLOORS = ['site', '1F', '2F', '4F'], MV = { floor: '4F' };
  const validArea = a => /^\s*(\d+(\.\d+)?,\d+(\.\d+)?\s+){2,}\d+(\.\d+)?,\d+(\.\d+)?\s*$/.test(a || '');
  const zonesOn = (d, f) => Object.keys(d.rooms).filter(k => d.rooms[k].floor === f);
  const sameName = (d, k) => Object.keys(d.rooms).some(x => x !== k && d.rooms[x].floor === d.rooms[k].floor && d.rooms[x].name.trim() === d.rooms[k].name.trim() && d.rooms[k].name.trim());
  const nameTip = (d, k) => (sameName(d, k) ? '這一層已經有同名的展區，換一個名稱' : '填寫名稱');
  const PT = { label: '展名標籤', entry: '入口', exit: '出口' };
  const zoneText = r => (r ? [r.floor, r.name, '範圍 ' + r.area, '展名標籤 ' + xy(r.label), '入口 ' + xy(r.entry), '出口 ' + xy(r.exit), r.tip].join('｜') : '');
  const at = p => 'X ' + p[0] + '，Y ' + p[1];
  const exNames = l => l.map(e => '「' + exShort(e) + '」').join('、');
  const mapsDiff = diffBy(FLOORS.map(f => ['底圖（' + f + '）', s => s.maps[f].file + '・' + s.maps[f].name + (s.maps[f].scale ? '・' + s.maps[f].scale : '')]));
  /* 線上有、草稿刪掉，但又有展覽選了它（例如還原到更早的版本）：更新前要先處理 */
  const lostZones = d => Object.entries(Store.zones()).filter(([k]) => !d.rooms[k] && Store.zoneExs(k).length);
  const FL = Editor({ kind: 'doc', key: 'floors', noUnpublish: true, title: () => '樓層底圖與展區', crumbs: crumbs('樓層底圖與展區'),
    diff(a, b) {
      const A = (a || { rooms: {} }).rooms, B = b.rooms, ids = [...new Set(Object.keys(A).concat(Object.keys(B)))];
      return mapsDiff(a, b).concat(diffBy(ids.map(k => ['展區（' + ((B[k] || A[k]).name || '未命名') + '）', s => zoneText(s.rooms[k])]))(a, b));
    },
    checks(d) {
      const must = [];
      Object.entries(d.rooms).forEach(([k, r]) => { const n = r.floor + ' ' + (r.name.trim() || '新展區'); [['name', 'rm-n-' + k, r.name.trim() && !sameName(d, k), nameTip(d, k)], ['area', 'rm-area-' + k, validArea(r.area), '圈出範圍'], ['entry', 'rm-entry-' + k, r.entry, '設定入口']].forEach(([f, field, ok, todo]) => must.push({ key: k + f, field, label: n, ok: !!ok, todo })); });
      lostZones(d).forEach(([k, r]) => must.push({ key: k + 'lost', field: 'zn-add', label: r.floor + ' ' + r.name, ok: false, todo: exNames(Store.zoneExs(k)) + '還在用這個展區，先幫展覽換展區' }));
      return { must, advice: [], ready: must.every(m => m.ok), done: must.filter(m => m.ok).length };
    },
    guard(d, mode) { Object.values(d.rooms).forEach(r => { r.name = Store.zoneName(r.floor, r.name); }); if (mode !== 'draft') { const m = FL.checks().must.find(x => !x.ok); if (m) reveal(m.field); } } });
  function reveal(field) { const k = String(field || '').replace(/^rm-(n|area|entry)-/, ''), r = FL.d.rooms[k]; if (r && r.floor !== MV.floor) { MV.floor = r.floor; App.paint(true); } }
  const shapesOn = f => zonesOn(FL.d, f).map((k, i) => ({ points: FL.d.rooms[k].area, n: i + 1 })).filter(s => validArea(s.points));
  function floorsBody() {
    const d = FL.d, ro = FL.ro(), f = MV.floor, m = d.maps[f], ids = zonesOn(d, f), use = Store.roomUse('live'), err = FL.showErr;
    const base = '<section class="card"><div class="card__head"><h2 class="card__title">底圖</h2></div><div class="card__body">' +
      UI.fileRow({ icon: 'map', title: m.file, file: { name: m.w + ' × ' + m.h + ' px' }, actions: ro ? '' : UI.filePick('更換', { sm: true, accept: 'image/png,image/jpeg,image/svg+xml', act: 'fm-file', data: { f }, aria: '更換 ' + m.name + ' 底圖' }) }) +
      '<div class="fieldrow mt-4">' + field(f === 'site' ? '地圖名稱' : '樓層名稱', input({ id: 'fm-n-' + f, value: m.name, bind: 'maps.' + f + '.name', disabled: ro, attrs: { maxlength: 8 } }), { id: 'fm-n-' + f }) +
      field('比例尺', input({ id: 'fm-s-' + f, value: m.scale, bind: 'maps.' + f + '.scale', disabled: ro, placeholder: '例：100 px = 10 公尺', attrs: { maxlength: 30 } }), { id: 'fm-s-' + f }) + '</div>' +
      (ro ? '' : '<p class="field__hint mt-3">換底圖後，' + (f === 'site' ? '到「園區與離館交通」確認各點的位置。' : '確認展區範圍，再到「導覽點位」「設施點位」確認各點的位置。') + '</p>') + '</div></section>';
    if (f === 'site') return tabs() + '<div class="split"><div class="split__sticky">' + UI.mapView(m, [], { alt: '園區全圖' }) + '</div><div class="stack">' + base +
      '<section class="card"><div class="card__body"><p>全區地圖沒有展區。停車場、公車站和出入口在「園區與離館交通」設定。</p><p class="mt-3"><a class="btn btn--sm" href="#/site">' + icon('pin') + '<span>前往園區與離館交通</span></a></p></div></section></div></div>';
    const pins = [].concat(...ids.map(k => Object.keys(PT).filter(p => d.rooms[k][p]).map(p => ({ id: k + p, x: d.rooms[k][p][0], y: d.rooms[k][p][1], kind: { label: 'place', entry: 'stop', exit: 'sign' }[p], label: d.rooms[k].name + ' ' + PT[p] }))));
    const row = (k, id, label, text, act, p, o) => '<div class="zone__row' + (o && o.bad ? ' is-bad' : '') + '"><b>' + label + '</b><span>' + text + '</span>' + btn(ro ? '查看' : o && o.empty ? '設定' : '調整', { sm: true, icon: 'pin', act, data: { k, p }, disabled: ro && o && o.empty, attrs: { id, 'aria-label': (ro ? '查看' : o && o.empty ? '設定' : '調整') + (d.rooms[k].name || '新展區') + '的' + label } }) + '</div>';
    const zone = (k, i) => {
      const r = d.rooms[k], on = Store.zoneExs(k), live = use[k] && Store.exhibit(use[k].id), isNew = !Store.zones()[k], ok = validArea(r.area);
      return '<div class="card zone" id="zone-' + k + '"><div class="card__head"><h3 class="card__title"><span class="zone__n" aria-hidden="true">' + (i + 1) + '</span>' + esc(r.name || '新展區') + '</h3><span class="card__meta">' + esc(isNew ? '還沒更新到線上' : live ? '現在是' + exNames([live]) : on.length ? '草稿選了' + exNames(on) : '現在沒有展覽') + '</span><span class="card__grow"></span>' +
        (ro ? '' : btn('刪除' + (r.name || '新展區'), { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'zn-del', data: { k } })) + '</div><div class="card__body">' +
        field('名稱', input({ id: 'rm-n-' + k, value: r.name, bind: 'rooms.' + k + '.name', disabled: ro, hint: 1, error: err && (!r.name.trim() || sameName(d, k)), attrs: { maxlength: 20 } }), { id: 'rm-n-' + k, req: '必填', hint: '不用寫樓層，選單會自動加上「' + r.floor + '」。', error: err && (!r.name.trim() || sameName(d, k)) ? nameTip(d, k) : '' }) +
        '<div class="zone__rows">' + row(k, 'rm-area-' + k, '範圍', ok ? r.area.trim().split(/\s+/).length + ' 個角落' : '還沒圈出範圍', 'rm-area', '', { empty: !ok, bad: err && !ok }) +
        row(k, 'rm-label-' + k, '展名標籤', at(r.label), 'rm-pos', 'label') + row(k, 'rm-entry-' + k, '入口', r.entry ? at(r.entry) : '還沒設定，必填', 'rm-pos', 'entry', { empty: !r.entry, bad: err && !r.entry }) +
        row(k, 'rm-exit-' + k, '出口', r.exit ? at(r.exit) : '沒有另外的出口', 'rm-pos', 'exit', { empty: !r.exit }) + '</div>' +
        '<div class="mt-4">' + field('怎麼走過去', input({ id: 'rm-t-' + k, value: r.tip, bind: 'rooms.' + k + '.tip', disabled: ro, placeholder: '例：出電梯往右 → 第一特展室', attrs: { maxlength: 40 } }), { id: 'rm-t-' + k }) + '</div></div></div>';
    };
    const noRoom = st().exhibits.filter(e => e.feed.floor === f && !Store.zones()[Store.cur(e).room]);
    const list = '<section><div class="toolbar"><h2 class="card__title">' + esc(m.name) + ' 的展區</h2><span class="toolbar__grow"></span>' + (ro ? '' : btn('新增展區', { sm: true, icon: 'plus', act: 'zn-add', attrs: { id: 'zn-add' } })) + '</div>' +
      (ids.length ? ids.map(zone).join('') : '<div class="card"><div class="card__body">' + UI.empty({ icon: 'map', title: '這一層還沒有展區', desc: ro ? '' : '按「新增展區」，直接在地圖上圈出範圍。' }) + '</div></div>') +
      (noRoom.length ? '<div class="mt-4">' + UI.notice({ text: exNames(noRoom) + '還沒選展區，到展覽的「基本資料與圖片」選。' }) + '</div>' : '') + '<p class="field__hint mt-4">展區更新到線上後，展覽才選得到。展櫃平面圖跟著展覽，在展覽的「基本資料與圖片」上傳。</p></section>';
    return tabs() + '<div class="split"><div class="split__sticky stack stack--sm">' + UI.mapView(m, pins, { shapes: shapesOn(f), over: planOver(f, { mode: 'live' }), alt: ids.length ? '框起來的是展區' : '' }) +
      (ids.length ? UI.legend([['place', '展名標籤'], ['stop', '入口'], ['sign', '出口']]) : '') + '</div><div class="stack">' + base + list + '</div></div>';
  }
  const tabs = () => UI.tabs(FLOORS.map(f => ({ k: f, label: f === 'site' ? '全區' : f, extra: f === 'site' ? '' : '<span class="tab__count">' + zonesOn(FL.d, f).length + '</span>' })), MV.floor, 'mv-tab', { label: '樓層' });
  const overOf = (f, only) => shapesOn(f).map(s => '<polygon class="mapsvg__area" points="' + esc(s.points) + '"/>').join('') + planOver(f);
  const areasBut = (f, k) => zonesOn(FL.d, f).filter(x => x !== k).map(x => FL.d.rooms[x].area).filter(validArea);
  const back = id => { App.paint(true); FL.live(); const e = document.getElementById(id); if (e) e.focus({ preventScroll: true }); };
  docPage('maps', FL, floorsBody, {
    preview: () => (MV.floor === 'site' ? { go: 'home:map', label: '首頁・展區地圖', fixed: '底圖' } : { go: 'map:' + MV.floor, label: '地圖・' + MV.floor, fixed: '底圖' }),
    reveal,
    files: {
      'fm-file'(f, el) { const k = el.dataset.f; UI.readImage(f).then(m => { const mid = Store.addMedia(m); Object.assign(FL.d.maps[k], { src: Store.imgSrc({ mid }), file: m.name, w: m.w, h: m.h }); App.paint(true); FL.live(); UI.toast(FL.d.maps[k].name + ' 底圖已換成 ' + m.name + '，按「更新」後前臺才會換'); }).catch(e => UI.toast(e.message, { kind: 'error' })); },
    },
    acts: {
      'mv-tab'(el) { MV.floor = el.dataset.k; back('tab-mv-tab-' + MV.floor); },
      async 'rm-pos'(el) {
        const { k, p } = el.dataset, r = FL.d.rooms[k], f = r.floor, cur = r[p], ro = FL.ro();
        const v = await UI.mapPicker({ title: (r.name || '新展區') + '：' + PT[p], maps: FL.d.maps, floors: [f], defaultFloor: f, value: cur ? { floor: f, x: cur[0], y: cur[1] } : null, others: Object.keys(PT).filter(x => x !== p && r[x]).map(x => ({ floor: f, x: r[x][0], y: r[x][1] })), othersNote: '灰色小點是這個展區的其他位置。', over: () => overOf(f), readonly: ro, keep: p !== 'exit', note: '套用後還要存檔' });
        if (v === undefined || ro || (!v && p !== 'exit')) return; r[p] = v ? [Math.round(v.x), Math.round(v.y)] : null; back('rm-' + p + '-' + k);
      },
      async 'rm-area'(el) {
        const k = el.dataset.k, r = FL.d.rooms[k], v = await UI.areaEditor({ title: (r.name || '新展區') + '：範圍', map: FL.d.maps[r.floor], value: validArea(r.area) ? r.area : '', others: areasBut(r.floor, k), over: planOver(r.floor), readonly: FL.ro() });
        if (!v || v === r.area) return; r.area = v; back('rm-area-' + k);
        const gone = Store.zoneExs(k).filter(e => (Store.cur(e).plan || {}).at); if (gone.length) UI.toast('範圍改好了。' + exNames(gone) + '的平面圖沒有跟著移動，到展覽確認位置');
      },
      async 'zn-add'() {
        const f = MV.floor, v = await UI.areaEditor({ title: '新增展區：' + FL.d.maps[f].name, map: FL.d.maps[f], value: '', others: areasBut(f), over: planOver(f) }); if (!v) return;
        const k = uid('z'), q = v.split(' ').map(a => a.split(',').map(Number)), mid = i => { const a = q.map(p => p[i]); return Math.round((Math.min(...a) + Math.max(...a)) / 2); };
        FL.d.rooms[k] = { floor: f, name: '', area: v, label: [mid(0), mid(1)], entry: null, exit: null, tip: '' }; back('rm-n-' + k);
        const c = document.getElementById('zone-' + k); if (c) c.scrollIntoView({ block: 'center' }); UI.toast('範圍圈好了，接著填名稱、設定入口');
      },
      async 'zn-del'(el) {
        const k = el.dataset.k, r = FL.d.rooms[k], on = Store.zoneExs(k), n = r.name || '新展區';
        if (on.length) { await UI.confirm({ title: '還不能刪除「' + n + '」', ok: '知道了', hideCancel: true, body: '<p>' + esc(exNames(on)) + '正在用這個展區。先到展覽的「基本資料與圖片」換成別的展區，再回來刪除。</p>' }); return; }
        if (!await UI.confirm({ title: '刪除「' + n + '」？', ok: '刪除', danger: true, body: '<p>名稱、範圍、入口和出口都會移除。按「更新」後，線上才會拿掉。</p>' })) return;
        delete FL.d.rooms[k]; back('zn-add');
      },
    },
  });

  /* =====================================================================
     設施點位
     ===================================================================== */
  const PL = Editor({ kind: 'doc', key: 'places', checks: d => PP.checks(d), guard() { PP.tidy(); }, noUnpublish: true, title: () => '設施點位', crumbs: crumbs('設施點位'),
    diff: diffBy([].concat(['1F', '2F', '4F'].map(f => ['設施（' + f + '）', s => s.places[f].map(p => (TYPES[p.type] || p.type) + ' ' + p.name + xy(p)).join('\n'), true]),
      [['地圖快捷列', s => s.finders.filter(x => x.on).map(x => FINDERS[x.k] || x.k)]],
      ['1F', '2F', '4F'].map(f => ['地標（' + f + '）', s => (s.landmarks[f] || []).map(p => p.name + xy(p)).join('\n'), true]))) });
  const PV = { floor: '2F' };
  const PP = Points(PL, { page: 'places', prefix: 'pl', floor: () => PV.floor, setFloor: f => { PV.floor = f; },
    lists: d => [].concat(...['1F', '2F', '4F'].map(f => [
      { floor: f, path: 'places.' + f, list: d.places[f], types: TYPES, kind: () => 'place', label: '設施', gone: '今日活動如果帶到這個點，會改成不帶到地圖。' },
      { floor: f, path: 'landmarks.' + f, list: d.landmarks[f] || [], kind: () => 'stop', label: '地標' }])) });
  function placesBody() {
    const d = PL.d, ro = PL.ro(), list = d.places[PV.floor], lm = d.landmarks[PV.floor] || [];
    const sorted = list.slice().sort((a, b) => PP.first(b) - PP.first(a)), [lp, ll] = ['places.', 'landmarks.'].map(k => ({ path: k + PV.floor, label: k === 'places.' ? '設施' : '地標' })), how = ro ? '' : '・點一筆就能編輯';
    const pos = p => '<td class="nowrap">' + (p.tbd ? tag('位置待確認', 'warn') : '<span class="small muted">' + xy(p) + '</span>') + '</td>', note = p => (p.note && p.id !== PP.sel ? '<p class="table__sub">' + esc(p.note) + '</p>' : '');
    const table = '<section class="card"><div class="card__head"><h2 class="card__title">設施</h2><span class="card__meta">' + list.length + ' 個' + how + '</span><span class="card__grow"></span>' + (ro ? '' : btn('新增設施', { sm: true, icon: 'plus', act: 'pl-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">' + esc(PV.floor) + ' 設施</caption><thead><tr><th scope="col">類型</th><th scope="col" class="table__grow">名稱</th><th scope="col">位置</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      (PP.rows(lp, sorted, 4, p => '<td class="nowrap">' + esc(TYPES[p.type] || p.type) + '</td><td>' + PP.name(p) + note(p) + '</td>' + pos(p)) || '<tr class="table__empty"><td colspan="4">這一層還沒有設施。</td></tr>') + '</tbody></table></div></div></section>';
    const lmCard = '<section class="card"><div class="card__head"><h2 class="card__title">地標</h2><span class="card__meta">導航時用來說「走到 ○○ 再左轉」</span><span class="card__grow"></span>' + (ro ? '' : btn('新增地標', { sm: true, icon: 'plus', act: 'lm-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">地標</caption><thead><tr><th scope="col" class="table__grow">名稱</th><th scope="col">位置</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      (PP.rows(ll, lm, 3, p => '<td>' + PP.name(p) + note(p) + '</td>' + pos(p)) || '<tr class="table__empty"><td colspan="3">這一層沒有地標。</td></tr>') + '</tbody></table></div></div></section>';
    const fd = d.finders;
    const finders = '<section class="card"><div class="card__head"><h2 class="card__title">地圖快捷列</h2><span class="card__meta">前臺地圖上方「找…」按鈕的種類與順序，各樓層共用</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">地圖快捷列</caption><thead><tr><th scope="col">順序</th><th scope="col">按鈕</th><th scope="col">顯示</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      fd.map((x, i) => '<tr' + (x.on ? '' : ' class="is-disabled"') + '><td><span class="table__no">' + (i + 1) + '</span></td><td>' + esc(FINDERS[x.k] || x.k) + '</td><td>' + toggle(x.on ? '顯示' : '隱藏', x.on, { id: 'fd-on-' + x.k, act: 'fd-toggle', data: { k: x.k }, disabled: ro }) + '</td><td class="table__act">' + (ro ? '' : moveBtns('fd-move', x.k, i, fd.length)) + '</td></tr>').join('') + '</tbody></table></div></div></section>';
    return '<div class="toolbar">' + seg('pl-floor', ['1F', '2F', '4F'].map(f => [f, st().maps[f].name + '（' + d.places[f].length + '）']), PV.floor, { label: '樓層', act: 'pl-floor' }) + '<span class="toolbar__grow"></span><span class="small muted">園區的點位在「園區與離館交通」</span></div>' +
      '<div class="split"><div class="split__sticky stack stack--sm">' + '<div id="pl-map">' + PP.map() + '</div>' + UI.legend([['place', '設施'], ['place', '位置待確認', true], ['stop', '地標']]) + '</div><div>' + table + lmCard + '</div></div>' + finders;
  }
  docPage('places', PL, placesBody, {
    preview: () => ({ go: 'map:' + PV.floor, label: '地圖・' + PV.floor, fixed: '設施' }),
    dirty: () => PP.dirty(), enter() { PL.init(); PP.sel = ''; }, reveal: id => PP.reveal(id), onField(path, v) { PX.setPath(PL.d, path, v); PP.onField(path); PL.live(); },
    acts: Object.assign({}, PP.acts, {
      'pl-floor'(el) { PP.tidy(); PP.sel = ''; PV.floor = el.value; App.paint(true); PL.live(); },
      'pl-add'() { PP.add('places.' + PV.floor, { id: PV.floor + '-n' + uid(''), type: 'info', name: '', x: null, y: null, note: '', tbd: false }); },
      'lm-add'() { const L = PL.d.landmarks; if (!L[PV.floor]) L[PV.floor] = []; PP.add('landmarks.' + PV.floor, { id: 'lm-' + PV.floor + '-n' + uid(''), name: '', x: null, y: null, note: '' }); },
      'fd-toggle'(el) { const x = PL.d.finders.find(f => f.k === el.dataset.k); x.on = !x.on; App.paint(true); PL.live(); },
      'fd-move'(el) { const b = PL.d.finders, i = b.findIndex(x => x.k === el.dataset.id), j = i + +el.dataset.dir; if (j < 0 || j >= b.length) return; [b[i], b[j]] = [b[j], b[i]]; App.paint(true); PL.live(); refocusMove('fd-move', el.dataset.id, +el.dataset.dir); },
    }),
  });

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
  const SI = Editor({ kind: 'doc', key: 'site', checks: d => SP.checks(d), guard() { SP.tidy(); }, noUnpublish: true, title: () => '園區與離館交通', crumbs: crumbs('園區與離館交通'),
    diff: diffBy([['園區點位', s => s.points.map(p => (SITE_T[p.type] || p.type) + ' ' + p.name + xy(p)).join('\n'), true], ['點位走法', s => s.points.map(p => p.name + '｜進：' + p.sayIn + '｜離：' + p.sayOut).join('\n'), true],
      ['離館路線', s => s.leave.exit, true], ['計程車', s => s.leave.taxi, true], ['公車', s => s.leave.bus, true]]) });
  const SP = Points(SI, { page: 'site', prefix: 'si', floor: () => 'site', setFloor() {}, lists: d => [{ floor: 'site', path: 'points', list: d.points, types: SITE_T, say: true, kind: p => (['door', 'exit'].includes(p.type) ? 'stop' : 'place'), label: '點位' }] });
  function siteBody() {
    const d = SI.d, ro = SI.ro();
    const table = '<section class="card"><div class="card__head"><h2 class="card__title">園區點位</h2><span class="card__meta">' + d.points.length + ' 個' + (ro ? '' : '・點一筆就能編輯') + '</span><span class="card__grow"></span>' + (ro ? '' : btn('新增點位', { sm: true, icon: 'plus', act: 'si-add' })) + '</div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">園區點位</caption><thead><tr><th scope="col">類型</th><th scope="col" class="table__grow">名稱</th><th scope="col">走法</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      SP.rows({ label: '點位' }, d.points, 4, p => '<td class="nowrap">' + esc(SITE_T[p.type] || p.type) + '</td><td>' + SP.name(p) + (p.note && p.id !== SP.sel ? '<p class="table__sub">' + esc(p.note.length > 30 ? p.note.slice(0, 30) + '…' : p.note) + '</p>' : '') + '</td><td>' + (p.sayIn || p.sayOut ? tag('已填', 'ok') : '<span class="muted">—</span>') + '</td>') + '</tbody></table></div></div></section>';
    const leave = '<section class="card"><div class="card__head"><h2 class="card__title">離館與交通</h2><span class="card__meta">前臺「離館指南」頁的文字</span></div><div class="card__body">' +
      field('離館路線', textarea({ id: 'si-exit', value: d.leave.exit, bind: 'leave.exit', disabled: ro }), { id: 'si-exit' }) +
      '<div class="mt-4">' + field('計程車', textarea({ id: 'si-taxi', value: d.leave.taxi, bind: 'leave.taxi', disabled: ro }), { id: 'si-taxi' }) + '</div>' +
      '<div class="mt-4">' + field('公車', textarea({ id: 'si-bus', value: d.leave.bus, bind: 'leave.bus', disabled: ro }), { id: 'si-bus' }) + '</div></div></section>';
    return '<div class="split"><div class="split__sticky stack stack--sm">' + '<div id="si-map">' + SP.map() + '</div>' + UI.legend([['stop', '出入口'], ['place', '交通與景點']]) + '</div><div>' + table + leave + '</div></div>';
  }
  docPage('site', SI, siteBody, {
    preview: () => ({ go: 'home:map', label: '地圖', fixed: '園區資訊' }),
    dirty: () => SP.dirty(), enter() { SI.init(); SP.sel = ''; }, reveal: id => SP.reveal(id), onField(path, v) { PX.setPath(SI.d, path, v); SP.onField(path); SI.live(); },
    acts: Object.assign({}, SP.acts, {
      'si-add'() { SP.add('points', { id: 'site-n' + uid(''), type: 'door', name: '', x: null, y: null, note: '', tbd: false, sayIn: '', sayOut: '' }); },
    }),
  });
})();
