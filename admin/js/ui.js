/* 元件函式：回傳 HTML 字串的小工具，加上少數有行為的元件（對話框、抽屜、toast、上傳、地圖選點）。
   樣式全部在 ds.css；這裡不寫任何顏色與尺寸。 */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const attrs = o => Object.entries(o || {}).map(([k, v]) => (v === false || v == null ? '' : v === true ? ' ' + k : ' ' + k + '="' + esc(v) + '"')).join('');
  const data = o => Object.entries(o || {}).map(([k, v]) => ' data-' + k + '="' + esc(v) + '"').join('');

  /* ---------- icon（inline SVG，24 格線、描邊） ---------- */
  const P = {
    'chevron-down': '<path d="M6 9l6 6 6-6"/>', 'chevron-right': '<path d="M9 6l6 6-6 6"/>',
    'arrow-up': '<path d="M12 19V5M5 12l7-7 7 7"/>', 'arrow-down': '<path d="M12 5v14M5 12l7 7 7-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M18 6L6 18M6 6l12 12"/>', check: '<path d="M20 6L9 17l-5-5"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5.5"/>', circle: '<circle cx="12" cy="12" r="9"/>',
    alert: '<path d="M12 4l9 16H3L12 4z"/><path d="M12 10v4M12 17h.01"/>', 'alert-circle': '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-8 8"/>',
    audio: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>',
    play: '<path d="M7 5l12 7-12 7V5z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    external: '<path d="M14 5h5v5M19 5l-8 8M11 7H6a1 1 0 00-1 1v10a1 1 0 001 1h10a1 1 0 001-1v-5"/>',
    refresh: '<path d="M20 11a8 8 0 00-14.9-3M4 5v4h4M4 13a8 8 0 0014.9 3M20 19v-4h-4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    history: '<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5M12 7v5l3 2"/>',
    sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>', layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>',
    map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6l8-3z"/>', inbox: '<path d="M4 13l2.5-8h11L20 13v6H4v-6z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
    message: '<path d="M4 5h16v11H9l-5 4V5z"/>', login: '<path d="M10 4h9v16h-9M4 12h10M11 8l4 4-4 4"/>',
    file: '<path d="M7 3h7l5 5v13H7V3z"/><path d="M14 3v5h5"/>', video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
    text: '<path d="M5 6h14M5 12h14M5 18h9"/>', wrench: '<path d="M14.5 6.500a4 4 0 00-5.200 5.200L4 17l3 3 5.300-5.300a4 4 0 005.200-5.200L15 12l-3-3 2.500-2.500z"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H16a3 3 0 000-6H8a3 3 0 010-6h7.5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    printer: '<path d="M7 9V3h10v6M7 18H4v-7a2 2 0 012-2h12a2 2 0 012 2v7h-3"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 14a6 6 0 013.5 6"/>',
    'eye-off': '<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10 7 10 7a17 17 0 01-3.1 3.9M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.700 9.700 0 004.400-1.100M9.900 9.900a3 3 0 004.200 4.200"/>',
  };
  const icon = (n, cls) => '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[n] || '') + '</svg>';

  /* ---------- 格式 ---------- */
  const fmtSize = b => (b == null ? '' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const fmtDur = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  const p2 = n => String(n).padStart(2, '0');
  const fmtTime = iso => { const d = new Date(iso); return d.getFullYear() + '/' + p2(d.getMonth() + 1) + '/' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const fmtShort = iso => { const d = new Date(iso), t = new Date(); return (d.toDateString() === t.toDateString() ? '今天' : p2(d.getMonth() + 1) + '/' + p2(d.getDate())) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };

  /* ---------- 按鈕、標籤 ---------- */
  /* o：variant（primary｜ghost｜danger｜danger-solid）、sm、icon、iconOnly、act、data、disabled、busy、attrs */
  function btn(label, o) {
    o = o || {};
    const cls = ['btn', o.variant && 'btn--' + o.variant, o.sm && 'btn--sm', o.iconOnly && 'btn--icon', o.busy && 'is-busy', o.cls].filter(Boolean).join(' ');
    return '<button type="button" class="' + cls + '"' + (o.act ? ' data-act="' + o.act + '"' : '') + data(o.data) + attrs(o.attrs) +
      (o.disabled ? ' disabled' : '') + (o.iconOnly ? ' aria-label="' + esc(label) + '" title="' + esc(label) + '"' : '') + '>' +
      (o.busy ? '<span class="spinner"></span>' : o.icon ? icon(o.icon) : '') + (o.iconOnly ? '' : '<span>' + esc(label) + '</span>') + '</button>';
  }
  /* ic：icon 名稱；傳 null＝不要前面的小圓點 */
  const tag = (label, kind, ic) => '<span class="tag' + (kind ? ' tag--' + kind : '') + (ic ? ' tag--icon' : ic === null ? ' tag--plain' : '') + '">' + (ic ? icon(ic) : '') + esc(label) + '</span>';

  /* ---------- 表單 ---------- */
  /* o：id（控制項 id）、hint、error、req（「上架必填」這類說明） */
  function field(label, control, o) {
    o = o || {};
    return '<div class="field"' + (o.wrapId ? ' id="' + o.wrapId + '"' : '') + '>' +
      '<label class="field__label"' + (o.id ? ' for="' + o.id + '"' : '') + '>' + esc(label) + (o.req ? '<span class="field__req">' + esc(o.req) + '</span>' : '') + '</label>' +
      control +
      (o.error ? '<p class="field__error" id="' + o.id + '-err">' + icon('alert-circle', 'ic--sm') + '<span>' + esc(o.error) + '</span></p>' : '') +
      (o.hint ? '<p class="field__hint" id="' + o.id + '-hint">' + o.hint + '</p>' : '') + '</div>';
  }
  const describe = o => (o.id && (o.error || o.hint) ? ' aria-describedby="' + [o.error && o.id + '-err', o.hint && o.id + '-hint'].filter(Boolean).join(' ') + '"' : '');
  function input(o) {
    return '<input class="input' + (o.cls ? ' ' + o.cls : '') + '" type="' + (o.type || 'text') + '" id="' + o.id + '" value="' + esc(o.value) + '"' +
      (o.bind ? ' data-f="' + o.bind + '"' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + (o.error ? ' aria-invalid="true"' : '') +
      (o.disabled ? ' disabled' : '') + (o.readonly ? ' readonly' : '') + describe(o) + attrs(o.attrs) + '>';
  }
  /* 密碼欄：預設遮蔽，右側「顯示／隱藏」。o：id、value、show、error、act（預設 pw-show，在原地切換）、attrs、hint */
  const pwBtn = (show, act) => btn(show ? '隱藏' : '顯示', { variant: 'ghost', sm: true, icon: show ? 'eye-off' : 'eye', act: act || 'pw-show', attrs: { 'aria-label': show ? '隱藏密碼' : '顯示密碼', 'aria-pressed': show ? 'true' : 'false' } });
  function pwField(o) { return '<div class="pwfield">' + input(Object.assign({}, o, { type: o.show ? 'text' : 'password' })) + pwBtn(o.show, o.act) + '</div>'; }
  function pwToggle(b) { const box = b.closest('.pwfield'), i = box.querySelector('input'), show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.outerHTML = pwBtn(show); box.querySelector('button').focus(); }
  function textarea(o) {
    return '<textarea class="textarea' + (o.cls ? ' ' + o.cls : '') + '" id="' + o.id + '"' + (o.bind ? ' data-f="' + o.bind + '"' : '') +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') + (o.error ? ' aria-invalid="true"' : '') + (o.disabled ? ' disabled' : '') + (o.readonly ? ' readonly' : '') +
      (o.lang ? ' lang="' + o.lang + '"' : '') + describe(o) + '>' + esc(o.value) + '</textarea>';
  }
  /* options：[[value,label]] */
  function select(o) {
    return '<span class="select"><select id="' + o.id + '"' + (o.bind ? ' data-f="' + o.bind + '"' : '') + (o.act ? ' data-change="' + o.act + '"' : '') + (o.disabled ? ' disabled' : '') + (o.error ? ' aria-invalid="true"' : '') + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + describe(o) + '>' +
      o.options.map(([v, l]) => '<option value="' + esc(v) + '"' + (String(v) === String(o.value) ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></span>';
  }
  function toggle(label, on, o) {
    o = o || {};
    return '<button type="button" class="switch" role="switch" aria-checked="' + (on ? 'true' : 'false') + '"' + (o.id ? ' id="' + o.id + '"' : '') + (o.act ? ' data-act="' + o.act + '"' : '') + data(o.data) + (o.disabled ? ' disabled' : '') + '><span class="switch__track"></span><span>' + esc(label) + '</span></button>';
  }
  function check(label, on, o) {
    o = o || {};
    return '<label class="check' + (o.error ? ' check--error' : '') + '"><input type="checkbox"' + (on ? ' checked' : '') + (o.bind ? ' data-f="' + o.bind + '"' : '') + (o.act ? ' data-change="' + o.act + '"' : '') + data(o.data) + (o.disabled ? ' disabled' : '') + '><span>' + esc(label) + '</span></label>';
  }
  /* 分段單選。options：[[value,label,icon]] */
  function seg(name, options, value, o) {
    o = o || {};
    return '<div class="seg" role="radiogroup" aria-label="' + esc(o.label || name) + '">' + options.map(([v, l, ic]) =>
      '<label class="seg__opt"><input type="radio" name="' + name + '" value="' + esc(v) + '"' + (String(v) === String(value) ? ' checked' : '') + (o.act ? ' data-change="' + o.act + '"' : '') + (o.bind ? ' data-f="' + o.bind + '"' : '') + (o.disabled ? ' disabled' : '') + '><span>' + (ic ? icon(ic) : '') + esc(l) + '</span></label>').join('') + '</div>';
  }
  /* 單選清單：填資料時從幾種裡選一種，每種可附說明。切換檢視或篩選用 seg。options：[[value,label,說明]]；by＝標題的 id */
  function radios(name, options, value, o) {
    return '<div class="picklist" role="radiogroup" aria-labelledby="' + o.by + '">' + options.map(([v, l, d]) =>
      '<label class="picklist__item"><input type="radio" id="' + name + '-' + v + '" name="' + name + '" value="' + esc(v) + '"' + (v === value ? ' checked' : '') + (o.bind ? ' data-f="' + o.bind + '"' : '') + (o.disabled ? ' disabled' : '') + '><span><b>' + esc(l) + '</b>' + (d ? '<small>' + esc(d) + '</small>' : '') + '</span></label>').join('') + '</div>';
  }
  const chip = (label, on, o) => '<button type="button" class="chip" aria-pressed="' + (on ? 'true' : 'false') + '"' + (o && o.act ? ' data-act="' + o.act + '"' : '') + data(o && o.data) + (o && o.disabled ? ' disabled' : '') + '>' + esc(label) + (o && o.n != null ? '<span class="chip__n">' + o.n + '</span>' : '') + '</button>';
  const search = o => '<label class="search">' + icon('search') + '<span class="sr-only">' + esc(o.label) + '</span><input class="input" type="search" id="' + o.id + '" value="' + esc(o.value) + '" placeholder="' + esc(o.placeholder) + '"' + (o.act ? ' data-input="' + o.act + '"' : '') + '></label>';

  /* ---------- 導覽類 ---------- */
  /* items：[{k,label,extra}]；extra 可放狀態標籤的 HTML */
  function tabs(items, cur, act, o) {
    o = o || {};
    return '<div class="tabs' + (o.cls ? ' ' + o.cls : '') + '" role="tablist" aria-label="' + esc(o.label || '') + '">' + items.map(t =>
      '<button type="button" class="tab" role="tab" id="tab-' + act + '-' + t.k + '" aria-selected="' + (t.k === cur ? 'true' : 'false') + '" tabindex="' + (t.k === cur ? '0' : '-1') + '" data-act="' + act + '" data-k="' + t.k + '"' + (t.disabled ? ' disabled' : '') + '><span' + (t.lang ? ' lang="' + t.lang + '"' : '') + '>' + esc(t.label) + '</span>' + (t.extra || '') + '</button>').join('') + '</div>';
  }
  const crumb = items => '<nav class="crumb" aria-label="目前位置">' + items.map((c, i) =>
    (i ? icon('chevron-right', 'ic--sm') : '') + (c.href && i < items.length - 1 ? '<a href="' + c.href + '">' + esc(c.label) + '</a>' : '<span aria-current="page">' + esc(c.label) + '</span>')).join('') + '</nav>';

  /* ---------- 區塊 ---------- */
  function empty(o) {
    return '<div class="empty' + (o.kind ? ' empty--' + o.kind : '') + (o.sm ? ' empty--sm' : '') + '"><div class="empty__icon">' + icon(o.icon || 'inbox', 'ic--lg') + '</div>' +
      '<p class="empty__title">' + esc(o.title) + '</p>' + (o.desc ? '<p class="empty__desc">' + esc(o.desc) + '</p>' : '') + (o.action || '') + '</div>';
  }
  /* kind：''（一般）｜warn｜error｜ok；list：[{text,field}]，有 field 的會變成可以跳到欄位的連結 */
  function notice(o) {
    const ic = { warn: 'alert', error: 'alert-circle', ok: 'check-circle' }[o.kind] || 'info';
    return '<div class="notice' + (o.kind ? ' notice--' + o.kind : '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + (o.kind === 'error' ? ' role="alert" tabindex="-1"' : '') + '>' + icon(ic) + '<div class="notice__body">' +
      (o.title ? '<p class="notice__title">' + esc(o.title) + '</p>' : '') + (o.text ? '<p>' + esc(o.text) + '</p>' : '') +
      (o.list ? '<ul>' + o.list.map(x => '<li>' + (x.field ? '<button type="button" class="linkbtn" data-act="focus-field" data-field="' + x.field + '"' + (x.lang ? ' data-lang="' + x.lang + '"' : '') + '>' + esc(x.text) + '</button>' : esc(x.text)) + '</li>').join('') + '</ul>' : '') +
      '</div>' + (o.action || '') + '</div>';
  }
  /* 唯讀資訊塊。rows：[[名稱,值]]；state：''｜busy｜error */
  function feed(o) {
    return '<div class="feed' + (o.state === 'error' ? ' feed--error' : '') + (o.state === 'busy' ? ' is-busy' : '') + '">' +
      '<div class="feed__head">' + icon('lock', 'ic--sm') + '<span>' + esc(o.title || '官網資料') + '</span><span class="feed__grow"></span>' +
      '<a class="btn btn--ghost btn--sm" href="' + esc(o.url || '#') + '" target="_blank" rel="noopener">' + icon('external') + '<span>到官網修改</span></a>' +
      btn(o.state === 'error' ? '再試一次' : '重新同步', { sm: true, icon: 'refresh', act: o.act || 'feed-sync', busy: o.state === 'busy', disabled: o.disabled }) + '</div>' +
      '<dl class="feed__list">' + o.rows.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl>' +
      '<p class="feed__foot" role="status">' + (o.state === 'error' ? icon('alert-circle', 'ic--sm') + '<span>同步失敗：官網沒有回應。目前顯示的是 ' + esc(o.at) + ' 的資料。</span>'
        : o.state === 'busy' ? '<span>正在向官網取得最新資料…</span>' : '<span>來源：本館官網</span><span>・</span><span>最後同步 ' + esc(o.at) + '</span>') + '</p></div>';
  }
  /* 上架檢核面板。c：Store.guideChecks() 的結果；showErrors：按過上架被擋之後把沒過的標紅；who：{live 已上架, can 能自己上線} */
  function checklist(c, showErrors, who) {
    const w = who || { can: true }, verb = w.live ? '更新' : '上架';
    const total = c.must.length;
    const item = (m, kind) => {
      const inner = icon(kind === 'ok' ? 'check-circle' : kind === 'warn' ? 'alert' : kind === 'error' ? 'alert-circle' : 'circle') + '<span><b>' + esc(m.label) + '</b>' + (kind !== 'ok' && m.todo ? '<small>' + esc(m.todo) + '</small>' : '') + '</span>';
      return kind === 'ok' ? '<li class="checklist__item checklist__item--ok">' + inner + '<span class="sr-only">已完成</span></li>'
        : '<li><button type="button" class="checklist__item checklist__item--' + kind + '" data-act="focus-field"' + (m.field ? ' data-field="' + m.field + '"' : '') + (m.lang ? ' data-lang="' + m.lang + '"' : '') + '>' + inner + '</button></li>';
    };
    return '<section class="checklist' + (c.ready ? ' is-ready' : '') + '" aria-label="上架檢核"><h2 class="checklist__head">上架檢核<span class="checklist__count">' + c.done + ' / ' + total + '</span></h2>' +
      '<div class="checklist__bar" aria-hidden="true">' + c.must.map((m, i) => '<i class="' + (i < c.done ? 'is-on' : '') + '"></i>').join('') + '</div>' +
      '<ul>' + c.must.map(m => item(m, m.ok ? 'ok' : showErrors ? 'error' : 'todo')).join('') + '</ul>' +
      (c.advice.length ? '<p class="checklist__sub">提醒（不影響上架）</p><ul>' + c.advice.map(m => item(m, 'warn')).join('') + '</ul>' : '') +
      '<p class="checklist__foot">' + (c.ready ? (w.can ? '必填項目都齊了，可以' + verb + '。' : '必填項目都齊了，存草稿後由內容管理者' + verb + '。') : '存草稿不受限制；' + (total - c.done) + ' 項補齊後才能' + verb + '。') + '</p></section>';
  }
  /* 檔案列。f：{name,size,dur}；actions：右側按鈕 HTML */
  function fileRow(o) {
    const f = o.file, meta = f ? [f.dur ? fmtDur(f.dur) : '', f.size ? fmtSize(f.size) : ''].filter(Boolean).join('・') : '';
    return '<div class="file' + (f ? '' : ' file--empty') + (o.error ? ' file--error' : '') + '"' + (o.id ? ' id="' + o.id + '" tabindex="-1"' : '') + '><div class="file__icon">' + icon(o.icon || 'file') + '</div>' +
      '<div class="file__main"><p class="file__name">' + esc(o.title) + '</p><p class="file__meta">' + esc(o.error || (f ? f.name + (meta ? '・' + meta : '') : o.blank || '尚未上傳')) + (o.sub || '') + '</p></div>' + (o.actions || '') + '</div>';
  }
  /* 開檔案選擇器的按鈕：真的 <input type=file> 疊在按鈕上，鍵盤與報讀軟體都操作得到 */
  function filePick(label, o) {
    return '<span class="filepick"><input type="file" accept="' + esc(o.accept) + '" data-file="' + o.act + '"' + data(o.data) + ' aria-label="' + esc(o.aria || label) + '"' + (o.disabled ? ' disabled' : '') + ' tabindex="0">' +
      '<span class="btn' + (o.sm ? ' btn--sm' : '') + (o.disabled ? ' is-disabled' : '') + '" aria-hidden="true">' + icon(o.icon || 'upload') + '<span>' + esc(label) + '</span></span></span>';
  }

  /* ---------- 浮層：對話框、抽屜 ---------- */
  const stack = [];
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  /* o：title、body、foot、size（md｜lg｜xl）、drawer（true｜'wide'）、flush、onAct(act, el, ctl)、onMount(root, ctl)、onClose()、lock（true＝點背景不關） */
  function dialog(o) {
    const prev = document.activeElement, id = 'dlg' + Date.now() + stack.length;
    const root = document.createElement('div');
    root.className = 'scrim' + (o.drawer ? ' scrim--drawer' : '');
    const box = o.drawer ? 'drawer' + (o.drawer === 'wide' ? ' drawer--wide' : '') : 'dialog' + (o.size ? ' dialog--' + o.size : '');
    const p = o.drawer ? 'drawer' : 'dialog';
    root.innerHTML = '<div class="' + box + '" role="dialog" aria-modal="true" aria-labelledby="' + id + '">' +
      '<div class="' + p + '__head"><h2 class="' + p + '__title" id="' + id + '">' + esc(o.title) + '</h2>' + (o.headExtra || '') + btn('關閉', { variant: 'ghost', icon: 'x', iconOnly: true, act: 'dlg-close' }) + '</div>' +
      '<div class="' + p + '__body' + (o.flush ? ' ' + p + '__body--flush' : '') + '">' + o.body + '</div>' +
      (o.foot ? '<div class="dialog__foot">' + o.foot + '</div>' : '') + '</div>';
    const ctl = {
      root, body: root.querySelector('.' + p + '__body'),
      close(result) {
        const i = stack.indexOf(ctl); if (i < 0) return; stack.splice(i, 1);
        root.remove(); if (o.onClose) o.onClose(result);
        if (prev && document.contains(prev)) prev.focus();
      },
      setBody(html) { ctl.body.innerHTML = html; },
      setFoot(html) { const f = root.querySelector('.dialog__foot'); if (f) f.innerHTML = html; },
    };
    root.addEventListener('click', e => {
      const el = e.target.closest('[data-act]');
      e.stopPropagation();
      if (!el) { if (e.target === root && !o.lock) ctl.close(); return; }
      if (el.dataset.act === 'dlg-close') return ctl.close();
      if (el.dataset.act === 'pw-show') return pwToggle(el);
      if (o.onAct) o.onAct(el.dataset.act, el, ctl);
    });
    root.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); ctl.close(); return; }
      if (e.key !== 'Tab') return;
      const f = [...root.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null); if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    document.body.appendChild(root); stack.push(ctl);
    const first = root.querySelector('[data-autofocus]') || root.querySelector('.' + p + '__body ' + FOCUSABLE.split(',').join(',.' + p + '__body ')) || root.querySelector('.dialog__foot .btn--primary,.dialog__foot .btn') || root.querySelector('[data-act="dlg-close"]');
    if (first) first.focus();
    if (o.onMount) o.onMount(root, ctl);
    return ctl;
  }
  /* 換頁時關掉所有開著的對話框與抽屜（由上往下關） */
  function closeAll() { stack.slice().reverse().forEach(c => c.close()); }
  /* 確認對話框。回傳 Promise<boolean> */
  function confirm(o) {
    return new Promise(res => {
      let done = false;
      dialog({
        title: o.title, body: o.body, lock: true,
        foot: (o.hideCancel ? '' : btn(o.cancel || '取消', { act: 'no' })) + btn(o.ok || '確定', { variant: o.danger ? 'danger-solid' : 'primary', act: 'yes', attrs: { 'data-autofocus': !o.danger } }),
        onAct(a, el, c) { done = a === 'yes'; c.close(); },
        onClose() { res(done); },
      });
    });
  }

  /* ---------- 報讀軟體的即時訊息：畫面上不顯示，用在上架被擋這類要馬上知道的事 ---------- */
  function announce(msg) {
    let box = document.getElementById('sr-live');
    if (!box) { box = document.createElement('div'); box.id = 'sr-live'; box.className = 'sr-only'; box.setAttribute('aria-live', 'assertive'); box.setAttribute('aria-atomic', 'true'); document.body.appendChild(box); }
    box.textContent = ''; setTimeout(() => { box.textContent = msg; }, 60);
  }

  /* ---------- toast ---------- */
  function toast(msg, o) {
    o = o || {};
    let box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast' + (o.kind === 'error' ? ' toast--error' : '');
    t.innerHTML = icon(o.kind === 'error' ? 'alert-circle' : 'check-circle') + '<span>' + esc(msg) + '</span>' + (o.action ? '<button type="button" class="linkbtn">' + esc(o.action.label) + '</button>' : '');
    if (o.action) t.querySelector('button').addEventListener('click', () => { o.action.fn(); t.remove(); });
    while (box.children.length > 1) box.firstChild.remove();
    box.appendChild(t);
    setTimeout(() => t.remove(), o.ms || (o.action ? 8000 : 4500));
  }

  /* ---------- 上傳：讀檔案資訊 ---------- */
  /* 圖片：回傳 {name,size,type,thumb,file}；thumb 是縮小後的 data URL，原檔交給 Store 存進 IndexedDB */
  function readImage(file) {
    return new Promise((res, rej) => {
      if (!/^image\//.test(file.type)) return rej(new Error('這個檔案不是圖片，請選 JPG 或 PNG'));
      if (file.size > 5 * 1048576) return rej(new Error('圖片超過 5 MB，請壓縮後再上傳'));
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res({ name: file.name, size: file.size, type: file.type, w: img.width, h: img.height, thumb: c.toDataURL('image/jpeg', 0.82), file });
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('這張圖片打不開，請換一個檔案')); };
      img.src = url;
    });
  }
  /* 平面圖：PNG、JPG、SVG。SVG 只當成圖片讀進來、轉存成 PNG，原始檔不留，裡面的程式碼與外部連結都不會執行；
     太大的圖縮到長邊 2400。回傳 {name,size,type,w,h,file} */
  async function readPlan(file) {
    const svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name), MAX = 2400;
    if (!svg && !/^image\/(png|jpeg)$/.test(file.type)) throw new Error('請選 PNG、JPG 或 SVG 檔');
    if (file.size > 10 * 1048576) throw new Error('圖檔超過 10 MB，請壓縮後再上傳');
    const bad = new Error('這張圖打不開，請換一個檔案'), temp = [];
    try {
      let url, w = 0, h = 0;
      if (svg) {
        const root = new DOMParser().parseFromString(await file.text(), 'image/svg+xml').documentElement;
        if (root.nodeName !== 'svg') throw bad;
        const box = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), num = a => (/^\s*[\d.]+(px)?\s*$/.test(root.getAttribute(a) || '') ? parseFloat(root.getAttribute(a)) : 0);
        if (box.length === 4 && box[2] > 0 && box[3] > 0) { w = box[2]; h = box[3]; } else { w = num('width'); h = num('height'); if (w && h) root.setAttribute('viewBox', '0 0 ' + w + ' ' + h); }
        if (!(w > 0 && h > 0)) throw new Error('這個 SVG 沒有寫尺寸，請重新匯出，或改用 PNG');
        const k = MAX / Math.max(w, h); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
        root.setAttribute('width', w); root.setAttribute('height', h);
        url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(root));
      } else { url = URL.createObjectURL(file); temp.push(url); }
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(bad); i.src = url; });
      if (!svg) { w = img.naturalWidth; h = img.naturalHeight; const k = Math.min(1, MAX / Math.max(w, h)); if (k === 1) return { name: file.name, size: file.size, type: file.type, w, h, file }; w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k)); }
      const c = document.createElement('canvas'), type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'; c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
      const out = await new Promise((ok, no) => { try { c.toBlob(b => (b ? ok(b) : no(bad)), type, 0.9); } catch (e) { no(new Error('這個 SVG 用了不支援的內容，請改用 PNG')); } });
      return { name: file.name, size: file.size, type, w, h, file: out };
    } finally { temp.forEach(u => URL.revokeObjectURL(u)); }
  }
  /* 音檔：回傳 {name,size,type,dur,url,file}；原檔交給 Store 存進 IndexedDB，重新整理後還能試聽 */
  function readAudio(file) {
    return new Promise((res, rej) => {
      if (!/^audio\//.test(file.type) && !/\.(mp3|m4a|wav|aac|ogg)$/i.test(file.name)) return rej(new Error('這個檔案不是音檔，請選 MP3、M4A 或 WAV'));
      if (file.size > 30 * 1048576) return rej(new Error('音檔超過 30 MB'));
      const url = URL.createObjectURL(file), a = new Audio();
      let done = false;
      const fin = dur => { if (done) return; done = true; res({ name: file.name, size: file.size, type: file.type, dur: isFinite(dur) && dur > 0 ? Math.round(dur) : 0, url, file }); };
      a.preload = 'metadata'; a.onloadedmetadata = () => fin(a.duration); a.onerror = () => { if (!done) { done = true; URL.revokeObjectURL(url); rej(new Error('這個音檔讀不出來，請換一個檔案')); } };
      setTimeout(() => fin(0), 4000);
      a.src = url;
    });
  }
  /* 影片：回傳 {name,size,type,dur,url,file}；原檔交給 Store 存進 IndexedDB */
  function readVideo(file) {
    return new Promise((res, rej) => {
      if (!/^video\//.test(file.type) && !/\.(mp4|m4v|mov|webm)$/i.test(file.name)) return rej(new Error('這個檔案不是影片，請選 MP4'));
      if (file.size > 200 * 1048576) return rej(new Error('影片超過 200 MB，請改用 imedia 或 YouTube 網址'));
      const url = URL.createObjectURL(file), v = document.createElement('video');
      let done = false;
      const fin = dur => { if (done) return; done = true; res({ name: file.name, size: file.size, type: file.type, dur: isFinite(dur) && dur > 0 ? Math.round(dur) : 0, url, file }); };
      v.preload = 'metadata'; v.onloadedmetadata = () => fin(v.duration); v.onerror = () => { if (!done) { done = true; URL.revokeObjectURL(url); rej(new Error('這個影片讀不出來，請換一個檔案')); } };
      setTimeout(() => fin(0), 4000);
      v.src = url;
    });
  }
  /* 試聽：全站共用一個播放器，一次只播一個 */
  const player = new Audio(); let playingBtn = null;
  function stopAudio() { player.pause(); if (playingBtn) { playingBtn.setAttribute('aria-pressed', 'false'); playingBtn.innerHTML = icon('play'); playingBtn = null; } }
  player.addEventListener('ended', stopAudio);
  function toggleAudio(src, el) {
    if (playingBtn === el) return stopAudio();
    stopAudio(); if (!src) return false;
    player.src = src; player.play().catch(() => stopAudio());
    playingBtn = el; el.setAttribute('aria-pressed', 'true'); el.innerHTML = icon('pause');
    return true;
  }

  /* ---------- 地圖選點 ----------
     o：title、maps（{樓層:{src,w,h,name}}）、floors、value（{floor,x,y}｜null）、others（[{floor,x,y,tbd}]）、defaultFloor、readonly
     回傳 Promise：{floor,x,y}＝套用；null＝清除；undefined＝取消 */
  /* 疊在底圖上的圖層（展櫃平面圖），座標＝底圖像素 */
  const overSvg = (m, s) => (s ? '<svg class="mapsvg" viewBox="0 0 ' + m.w + ' ' + m.h + '" aria-hidden="true" focusable="false">' + s + '</svg>' : '');
  function mapPicker(o) {
    return new Promise(res => {
      let val = o.value ? { floor: o.value.floor, x: o.value.x, y: o.value.y } : null;
      let floor = (val && val.floor) || o.defaultFloor || o.floors[0], zoom = 1, result;
      const ZOOMS = [1, 1.5, 2, 3];
      const pct = (v, total) => (v / total * 100).toFixed(3);
      const stageHTML = () => {
        const m = o.maps[floor], here = val && val.floor === floor;
        return '<img src="' + m.src + '" alt="' + esc(m.name) + ' 平面圖" width="' + m.w + '" height="' + m.h + '">' + overSvg(m, o.over && o.over(floor)) +
          o.others.filter(p => p.floor === floor).map(p => '<i class="pin pin--other' + (p.tbd ? ' pin--tbd' : '') + '" style="--x:' + pct(p.x, m.w) + ';--y:' + pct(p.y, m.h) + '"></i>').join('') +
          (here ? '<button type="button" class="pin pin--current" style="--x:' + pct(val.x, m.w) + ';--y:' + pct(val.y, m.h) + '" aria-label="目前位置，' + floor + '，X ' + Math.round(val.x) + '，Y ' + Math.round(val.y) + '。用方向鍵移動"' + (o.readonly ? ' disabled' : '') + '>' + icon('pin') + '</button>' : '');
      };
      const sideHTML = () => {
        const m = o.maps[floor], here = val && val.floor === floor;
        return field('目前位置', '<p class="strong" id="mp-now" role="status">' + (val ? esc(o.maps[val.floor].name) + '（' + Math.round(val.x) + ', ' + Math.round(val.y) + '）' : '尚未設定') + '</p>', {}) +
          '<div class="fieldrow">' +
          field('X', input({ id: 'mp-x', value: here ? Math.round(val.x) : '', type: 'number', attrs: { min: 0, max: m.w, inputmode: 'numeric' }, disabled: o.readonly }), { id: 'mp-x' }) +
          field('Y', input({ id: 'mp-y', value: here ? Math.round(val.y) : '', type: 'number', attrs: { min: 0, max: m.h, inputmode: 'numeric' }, disabled: o.readonly }), { id: 'mp-y' }) + '</div>' +
          (o.readonly ? '' : '<ul class="mappick__help"><li><b>點一下地圖</b><span>放下或移動位置</span></li><li><b>拖曳圓點</b><span>大範圍移動</span></li><li><b>方向鍵</b><span>一次移動 4，按住 Shift 一次 20</span></li><li><b>輸入座標</b><span>精確指定</span></li></ul>') +
          '<p class="small muted">' + esc(o.othersNote || '灰色小點是這一層其他已經設定的位置。') + '</p>';
      };
      const body = '<div class="mappick"><div class="mappick__bar">' +
        seg('mp-floor', o.floors.map(f => [f, o.maps[f].name]), floor, { label: '樓層', act: 'mp-floor' }) + '<span class="grow"></span>' +
        btn('縮小', { sm: true, icon: 'minus', iconOnly: true, act: 'mp-out' }) + '<span class="small muted nowrap" id="mp-zoom">100%</span>' + btn('放大', { sm: true, icon: 'plus', iconOnly: true, act: 'mp-in' }) + '</div>' +
        '<div class="mappick__view"><div class="mappick__stage" id="mp-stage">' + stageHTML() + '</div></div><div class="mappick__side" id="mp-side">' + sideHTML() + '</div></div>';
      const ctl = dialog({
        title: o.title || '設定地圖位置', size: 'xl', lock: true, body,
        foot: (o.readonly || o.keep ? '' : btn('清除位置', { variant: 'danger', act: 'mp-clear', disabled: !val })) + '<span class="grow"></span>' + (o.note && !o.readonly ? '<span class="dialog__note">' + esc(o.note) + '</span>' : '') + btn(o.readonly ? '關閉' : '取消', { act: 'dlg-close' }) + (o.readonly ? '' : btn('套用位置', { variant: 'primary', act: 'mp-apply' })),
        onAct(a, el, c) {
          if (a === 'mp-apply') { result = val; c.close(); }
          if (a === 'mp-clear') { result = null; c.close(); }
          if (a === 'mp-in' || a === 'mp-out') { const i = ZOOMS.indexOf(zoom) + (a === 'mp-in' ? 1 : -1); if (ZOOMS[i]) { zoom = ZOOMS[i]; fit(); c.root.querySelector('#mp-zoom').textContent = Math.round(zoom * 100) + '%'; const p = stage.querySelector('.pin--current'); if (p) p.scrollIntoView({ block: 'center', inline: 'center' }); } }
        },
        onClose() { res(result); },
      });
      const stage = ctl.root.querySelector('#mp-stage'), side = ctl.root.querySelector('#mp-side');
      /* 100% ＝整張圖剛好放進視窗；直式的全區圖不會因此要捲很久 */
      const fit = () => { const v = stage.parentNode, m = o.maps[floor]; stage.style.width = Math.floor(Math.min(v.clientWidth, v.clientHeight * m.w / m.h) * zoom) + 'px'; };
      const paint = keepFocus => {
        stage.innerHTML = stageHTML(); side.innerHTML = sideHTML(); fit();
        const cb = ctl.root.querySelector('[data-act="mp-clear"]'); if (cb) cb.disabled = !val;
        if (keepFocus) { const p = stage.querySelector('.pin--current'); if (p) p.focus(); }
      };
      const clamp = (v, max) => Math.max(0, Math.min(max, v));
      const fromEvent = e => { const r = stage.getBoundingClientRect(), m = o.maps[floor]; return { floor, x: clamp((e.clientX - r.left) / r.width * m.w, m.w), y: clamp((e.clientY - r.top) / r.height * m.h, m.h) }; };
      fit();
      ctl.root.addEventListener('change', e => { if (e.target.name === 'mp-floor') { floor = e.target.value; paint(); } });
      if (o.readonly) return;
      let drag = false;
      stage.addEventListener('pointerdown', e => { if (e.target.closest('.pin--current')) { drag = true; stage.setPointerCapture(e.pointerId); e.preventDefault(); } });
      stage.addEventListener('pointermove', e => { if (!drag) return; val = fromEvent(e); const p = stage.querySelector('.pin--current'), m = o.maps[floor]; p.style.setProperty('--x', pct(val.x, m.w)); p.style.setProperty('--y', pct(val.y, m.h)); });
      stage.addEventListener('pointerup', e => { if (drag) { drag = false; val = fromEvent(e); paint(true); } else if (!e.target.closest('.pin--current')) { val = fromEvent(e); paint(true); } });
      stage.addEventListener('keydown', e => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || !e.target.closest('.pin--current')) return;
        e.preventDefault(); const k = e.shiftKey ? 20 : 4, m = o.maps[floor];
        val = { floor, x: clamp(val.x + d[0] * k, m.w), y: clamp(val.y + d[1] * k, m.h) }; paint(true);
      });
      ctl.root.addEventListener('change', e => {
        if (e.target.id === 'mp-x' || e.target.id === 'mp-y') {
          const m = o.maps[floor], x = +ctl.root.querySelector('#mp-x').value, y = +ctl.root.querySelector('#mp-y').value;
          if (isFinite(x) && isFinite(y)) { val = { floor, x: clamp(x, m.w), y: clamp(y, m.h) }; const id = e.target.id; paint(); ctl.root.querySelector('#' + id).focus(); }
        }
      });
    });
  }
  /* 小地圖（唯讀，顯示目前位置） */
  function miniMap(map, p, over) {
    return '<div class="minimap__view"><img src="' + map.src + '" alt="' + esc(map.name) + ' 平面圖，圓點是目前位置" width="' + map.w + '" height="' + map.h + '">' + overSvg(map, over) + '<i class="pin pin--current" style="--x:' + (p.x / map.w * 100).toFixed(3) + ';--y:' + (p.y / map.h * 100).toFixed(3) + '"></i></div>';
  }

  /* 對齊平面圖：把圖疊在底圖的展區上，移動、縮放、旋轉。o：title, map, area（展區範圍 points）, src, img:{w,h}, value:{x,y,w,rot}, home（放回展區的位置）, others:[{x,y}], note, readonly
     回傳 Promise<{x,y,w,rot}｜undefined（取消）> */
  function planAligner(o) {
    return new Promise(res => {
      const m = o.map, ratio = o.img.h / o.img.w, val = Object.assign({}, o.value), ZOOMS = [1, 1.5, 2, 3, 4], R1 = v => Math.round(v * 10) / 10;
      let zoom = 2, result;
      const lim = (v, a, b) => Math.max(a, Math.min(b, v)), F = [['x', '中心 X', 0, m.w], ['y', '中心 Y', 0, m.h], ['w', '寬度', 20, m.w * 2], ['rot', '角度', 0, 360]];
      const set = v => { Object.assign(val, v); val.x = R1(lim(val.x, 0, m.w)); val.y = R1(lim(val.y, 0, m.h)); val.w = R1(lim(val.w, 20, m.w * 2)); val.rot = R1(((val.rot % 360) + 360) % 360) % 360; };
      const ro = o.readonly, say = () => '中心（' + Math.round(val.x) + ', ' + Math.round(val.y) + '），寬 ' + Math.round(val.w) + '，' + val.rot + ' 度';
      const body = '<div class="mappick"><div class="mappick__bar"><span class="small muted">' + esc(m.name) + '・虛線是展區範圍</span><span class="grow"></span>' +
        btn('縮小地圖', { sm: true, icon: 'minus', iconOnly: true, act: 'pa-out' }) + '<span class="small muted nowrap" id="pa-zoom">200%</span>' + btn('放大地圖', { sm: true, icon: 'plus', iconOnly: true, act: 'pa-in' }) + '</div>' +
        '<div class="mappick__view"><div class="mappick__stage planstage" id="pa-stage"><img src="' + esc(m.src) + '" alt="' + esc(m.name) + ' 平面圖" width="' + m.w + '" height="' + m.h + '"><svg class="plansvg" viewBox="0 0 ' + m.w + ' ' + m.h + '"></svg></div></div>' +
        '<div class="mappick__side"><p class="strong" id="pa-now" role="status"></p><div class="fieldrow">' + F.slice(0, 2).map(fd).join('') + '</div><div class="fieldrow">' + F.slice(2).map(fd).join('') + '</div>' +
        (ro ? '' : '<div class="row">' + btn('轉 90 度', { sm: true, icon: 'refresh', act: 'pa-turn' }) + btn('放回展區', { sm: true, act: 'pa-home' }) + '</div><ul class="mappick__help"><li><b>拖曳圖</b><span>移動位置</span></li><li><b>拖曳角落</b><span>放大、縮小</span></li><li><b>拖曳上方圓點</b><span>旋轉</span></li><li><b>方向鍵</b><span>移動 1，按住 Shift 移動 10</span></li><li><b>＋ －</b><span>放大、縮小</span></li><li><b>[ ]</b><span>旋轉 1 度，按住 Shift 轉 15 度</span></li></ul>') +
        '<p class="small muted">' + esc(o.note || '') + '</p></div></div>';
      function fd(f) { return field(f[1], input({ id: 'pa-' + f[0], type: 'number', value: val[f[0]], disabled: ro, attrs: { min: f[2], max: f[3], step: 'any', inputmode: 'decimal' } }), { id: 'pa-' + f[0] }); }
      const ctl = dialog({ title: o.title, size: 'xl', lock: true, body, foot: '<span class="grow"></span>' + (ro ? '' : '<span class="dialog__note">套用後還要存檔</span>') + btn(ro ? '關閉' : '取消', { act: 'dlg-close' }) + (ro ? '' : btn('套用', { variant: 'primary', act: 'pa-ok' })),
        onAct(a, el, c) {
          if (a === 'pa-ok') { result = Object.assign({}, val); c.close(); }
          if (a === 'pa-turn') { set({ rot: val.rot + 90 }); paint(); }
          if (a === 'pa-home') { set(o.home); paint(); }
          if (a === 'pa-in' || a === 'pa-out') { const z = ZOOMS[ZOOMS.indexOf(zoom) + (a === 'pa-in' ? 1 : -1)]; if (z) { zoom = z; fit(true); } }
        }, onClose() { res(result); } });
      const $ = s => ctl.root.querySelector(s), stage = $('#pa-stage'), view = stage.parentNode, svg = stage.querySelector('svg');
      const px = () => m.w / (stage.clientWidth || m.w);   /* 畫面 1px 等於底圖幾個像素；把手大小不跟著地圖放大 */
      svg.innerHTML = '<g class="plansvg__box"' + (ro ? '' : ' tabindex="0" role="group"') + '><image href="' + esc(o.src) + '" preserveAspectRatio="none"/><rect class="plansvg__edge"/>' + (ro ? '' : '<line/><circle class="plansvg__h" data-h="rot"/>' + [0, 1, 2, 3].map(() => '<circle class="plansvg__h" data-h="size"/>').join('')) + '</g>' +
        (o.area ? '<polygon class="plansvg__room" points="' + esc(o.area) + '"/>' : '') + (o.others || []).map(p => '<circle class="plansvg__pin" cx="' + p.x + '" cy="' + p.y + '"/>').join('');
      const box = svg.querySelector('.plansvg__box');
      const at = (el, o2) => Object.keys(o2).forEach(k => el.setAttribute(k, o2[k]));
      function paint(skip) {
        const h = val.w * ratio, x = val.x - val.w / 2, y = val.y - h / 2, u = px(), rc = { x, y, width: val.w, height: h };
        at(box, { transform: 'rotate(' + val.rot + ' ' + val.x + ' ' + val.y + ')' }); at(box.querySelector('image'), rc); at(box.querySelector('rect'), rc);
        if (!ro) {
          box.setAttribute('aria-label', '平面圖，' + say() + '。用方向鍵移動，加減號縮放，中括號旋轉');
          at(box.querySelector('line'), { x1: val.x, x2: val.x, y1: y, y2: y - 28 * u }); at(box.querySelector('[data-h=rot]'), { cx: val.x, cy: y - 28 * u, r: 8 * u });
          box.querySelectorAll('[data-h=size]').forEach((c, i) => at(c, { cx: i % 2 ? x + val.w : x, cy: i > 1 ? y + h : y, r: 8 * u }));
        }
        svg.querySelectorAll('.plansvg__pin').forEach(c => c.setAttribute('r', 5 * u));
        $('#pa-now').textContent = say(); F.forEach(f => { if (f[0] !== skip) $('#pa-' + f[0]).value = val[f[0]]; });
      }
      function fit(keep) {
        const cx = keep ? (view.scrollLeft + view.clientWidth / 2) / stage.clientWidth : val.x / m.w, cy = keep ? (view.scrollTop + view.clientHeight / 2) / stage.clientHeight : val.y / m.h;
        stage.style.width = Math.floor(Math.min(view.clientWidth, view.clientHeight * m.w / m.h) * zoom) + 'px'; $('#pa-zoom').textContent = Math.round(zoom * 100) + '%';
        view.scrollLeft = cx * stage.clientWidth - view.clientWidth / 2; view.scrollTop = cy * stage.clientHeight - view.clientHeight / 2; paint();
      }
      fit(); if (ro) return;
      box.focus({ preventScroll: true });
      const pos = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * m.w, y: (e.clientY - r.top) / r.height * m.h }; };
      const dist = p => Math.hypot(p.x - val.x, p.y - val.y), ang = p => Math.atan2(p.y - val.y, p.x - val.x) * 180 / Math.PI;
      let drag = null;
      svg.addEventListener('pointerdown', e => {
        if (e.button || !e.target.closest('.plansvg__box')) return;
        const p = pos(e); drag = { h: e.target.dataset.h || 'move', p, v: Object.assign({}, val), d: dist(p), a: ang(p) }; svg.setPointerCapture(e.pointerId); e.preventDefault(); box.focus({ preventScroll: true });
      });
      svg.addEventListener('pointermove', e => {
        if (!drag) return; const p = pos(e), v = drag.v;
        if (drag.h === 'move') set({ x: v.x + p.x - drag.p.x, y: v.y + p.y - drag.p.y });
        else if (drag.h === 'size') set({ w: v.w * dist(p) / (drag.d || 1) });
        else { let r = v.rot + ang(p) - drag.a; const q = Math.round(r / 90) * 90; if (Math.abs(r - q) < 2) r = q; set({ rot: r }); }   /* 接近直角時自動對正 */
        paint();
      });
      const end = () => { drag = null; }; svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
      box.addEventListener('keydown', e => {
        const s = e.shiftKey ? 10 : 1, mv = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key], t = e.shiftKey ? 15 : 1; if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (mv) set({ x: val.x + mv[0], y: val.y + mv[1] });
        else if (e.key === '+' || e.key === '=') set({ w: val.w * 1.01 }); else if (e.key === '-' || e.key === '_') set({ w: val.w / 1.01 });
        else if (e.key === ']' || e.key === '}') set({ rot: val.rot + t }); else if (e.key === '[' || e.key === '{') set({ rot: val.rot - t }); else return;
        e.preventDefault(); paint();
      });
      ctl.root.addEventListener('input', e => { const f = F.find(x => 'pa-' + x[0] === e.target.id); if (!f || e.target.value === '' || !isFinite(+e.target.value)) return; set({ [f[0]]: +e.target.value }); paint(f[0]); });
      ctl.root.addEventListener('change', e => { if (/^pa-(x|y|w|rot)$/.test(e.target.id)) paint(); });
    });
  }

  /* 圈出範圍：在底圖上拖出長方形，或一點一點點出角落；圈好後可以拖曳角落、整塊移動、加減角落。
     o：title, map, value（points 字串，空的＝從頭畫）, others:[points], over, readonly, noun。回傳 Promise<points 字串｜undefined（取消）> */
  function areaEditor(o) {
    return new Promise(res => {
      const m = o.map, ro = o.readonly, ZOOMS = [1, 1.5, 2, 3], R = Math.round, lim = (v, a, b) => Math.max(a, Math.min(b, v)), noun = o.noun || '範圍';
      let pts = (o.value || '').trim() ? o.value.trim().split(/\s+/).map(a => a.split(',').map(Number)) : [], closed = pts.length > 2, sel = closed ? 0 : -1, zoom = 1, result, drag = null, hover = null;
      const str = () => pts.map(p => p.join(',')).join(' ');
      const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      /* 邊線互相交叉的範圍算不出面積，不能套用 */
      const tangled = () => pts.some((a, i) => { const b = pts[(i + 1) % pts.length]; return pts.some((c, j) => { const d = pts[(j + 1) % pts.length]; if (j <= i || j === (i + 1) % pts.length || i === (j + 1) % pts.length) return false; return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0; }); });
      const size = () => Math.abs(pts.reduce((t, p, i) => { const q = pts[(i + 1) % pts.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
      const bad = () => (!closed ? '' : tangled() ? '邊線交叉了，把角落拉開' : size() < 400 ? '範圍太小，再拉大一點' : '');
      const help = '<ul class="mappick__help" id="ae-help"></ul>';
      const HELP = { draw: [['按住拖曳', '拉出長方形'], ['一點一點點', '點出角落，點回第一個角落就圈好']], edit: [['拖曳角落', '調整形狀，靠近別的角落會自動對齊'], ['拖曳中間', '整塊移動'], ['點邊線中間的小點', '多一個角落'], ['方向鍵', '選了角落後一次移動 1，按住 Shift 一次 10'], ['Delete', '刪掉選到的角落']] };
      const body = '<div class="mappick"><div class="mappick__bar"><span class="small muted">' + esc(m.name) + ((o.others || []).length ? '・灰色框是這一層其他展區' : '') + '</span><span class="grow"></span>' +
        btn('縮小地圖', { sm: true, icon: 'minus', iconOnly: true, act: 'ae-out' }) + '<span class="small muted nowrap" id="ae-zoom">100%</span>' + btn('放大地圖', { sm: true, icon: 'plus', iconOnly: true, act: 'ae-in' }) + '</div>' +
        '<div class="mappick__view"><div class="mappick__stage areastage" id="ae-stage"><img src="' + esc(m.src) + '" alt="' + esc(m.name) + ' 平面圖" width="' + m.w + '" height="' + m.h + '" draggable="false">' + overSvg(m, o.over) + '<svg class="plansvg" viewBox="0 0 ' + m.w + ' ' + m.h + '"></svg></div></div>' +
        '<div class="mappick__side"><p class="strong" id="ae-now" role="status"></p><p class="field__error hide" id="ae-err">' + icon('alert-circle', 'ic--sm') + '<span></span></p>' +
        '<div id="ae-xy"><p class="field__label" id="ae-which"></p><div class="fieldrow mt-2">' + field('X', input({ id: 'ae-x', type: 'number', value: '', disabled: ro, attrs: { min: 0, max: m.w, inputmode: 'numeric' } }), { id: 'ae-x' }) + field('Y', input({ id: 'ae-y', type: 'number', value: '', disabled: ro, attrs: { min: 0, max: m.h, inputmode: 'numeric' } }), { id: 'ae-y' }) + '</div></div>' +
        (ro ? '' : '<div class="row" id="ae-btns">' + btn('放一個長方形', { sm: true, act: 'ae-rect' }) + btn('刪除這個角落', { sm: true, act: 'ae-del' }) + btn('重畫', { sm: true, icon: 'refresh', act: 'ae-redo' }) + '</div>' + help) + '</div></div>';
      const ctl = dialog({ title: o.title, size: 'xl', lock: true, body, foot: '<span class="grow"></span>' + (ro ? '' : '<span class="dialog__note">套用後還要存檔</span>') + btn(ro ? '關閉' : '取消', { act: 'dlg-close' }) + (ro ? '' : btn('套用', { variant: 'primary', act: 'ae-ok' })),
        onAct(a, el, c) {
          if (a === 'ae-ok' && closed && !bad()) { result = str(); c.close(); }
          if (a === 'ae-rect') { const w = m.w / 5, h = m.h / 5; pts = box(m.w / 2 - w / 2, m.h / 2 - h / 2, m.w / 2 + w / 2, m.h / 2 + h / 2); closed = true; sel = 0; paint(true); }
          if (a === 'ae-del') { cut(); } if (a === 'ae-redo') { pts = []; closed = false; sel = -1; paint(); }
          if (a === 'ae-in' || a === 'ae-out') { const z = ZOOMS[ZOOMS.indexOf(zoom) + (a === 'ae-in' ? 1 : -1)]; if (z) { zoom = z; fit(); } }
        }, onClose() { res(result); } });
      const $ = s => ctl.root.querySelector(s), stage = $('#ae-stage'), view = stage.parentNode, svg = stage.querySelector('.plansvg:last-child');
      const px = () => m.w / (stage.clientWidth || m.w);
      const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => p.map(R));
      const put = (i, x, y) => { pts[i] = [R(lim(x, 0, m.w)), R(lim(y, 0, m.h))]; };
      /* 靠近別的角落的水平或垂直線就對齊，牆面才會是直的 */
      const snap = (i, p) => { const t = 6 * px(), out = p.slice(); [0, 1].forEach(ax => { let d = t; pts.forEach((q, j) => { if (j !== i && Math.abs(q[ax] - p[ax]) < d) { d = Math.abs(q[ax] - p[ax]); out[ax] = q[ax]; } }); }); return out; };
      const cut = () => { if (!closed || sel < 0 || pts.length < 4) return; pts.splice(sel, 1); sel = Math.min(sel, pts.length - 1); paint(true); };
      function paint(focus) {
        const u = px(), e = bad(), n = pts.length, line = hover && !closed && n ? pts.concat([hover]) : pts;
        svg.innerHTML = (o.others || []).map(q => '<polygon class="area__other" points="' + esc(q) + '"/>').join('') +
          (closed ? '<polygon class="area__shape' + (e ? ' area__shape--bad' : '') + '" points="' + str() + '"/>' : n ? '<polyline class="area__line" points="' + line.map(p => p.join(',')).join(' ') + '"/>' : '') +
          (ro ? '' : (closed ? pts.map((p, i) => { const q = pts[(i + 1) % n]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 40 * u ? '<circle class="area__mid" data-m="' + i + '" r="' + 5 * u + '" cx="' + (p[0] + q[0]) / 2 + '" cy="' + (p[1] + q[1]) / 2 + '"/>' : ''; }).join('') : '') +
            pts.map((p, i) => '<circle class="area__pt' + (i === sel ? ' is-on' : '') + '" data-i="' + i + '" r="' + 8 * u + '" cx="' + p[0] + '" cy="' + p[1] + '"' + (closed ? ' tabindex="0" role="button" aria-label="第 ' + (i + 1) + ' 個角落，X ' + p[0] + '，Y ' + p[1] + '。用方向鍵移動"' : '') + '/>').join(''));
        $('#ae-now').textContent = closed ? '圈好了，' + n + ' 個角落' : n ? '已經點了 ' + n + ' 個角落' : '還沒有範圍'; $('#ae-err').classList.toggle('hide', !e); $('#ae-err span').textContent = e;
        const has = closed && sel >= 0; $('#ae-xy').classList.toggle('hide', !has);
        if (has) { $('#ae-which').textContent = '第 ' + (sel + 1) + ' 個角落'; [['x', 0], ['y', 1]].forEach(([k, i]) => { const f = $('#ae-' + k); if (document.activeElement !== f) f.value = pts[sel][i]; }); }
        if (ro) return;
        $('[data-act="ae-ok"]').disabled = !closed || !!e; $('[data-act="ae-rect"]').classList.toggle('hide', closed); $('[data-act="ae-del"]').classList.toggle('hide', !has); $('[data-act="ae-del"]').disabled = n < 4; $('[data-act="ae-redo"]').classList.toggle('hide', !n);
        $('#ae-help').innerHTML = HELP[closed ? 'edit' : 'draw'].map(x => '<li><b>' + x[0] + '</b><span>' + x[1] + '</span></li>').join('');
        if (focus) { const p = svg.querySelector('[data-i="' + sel + '"]'); if (p) p.focus({ preventScroll: true }); }
      }
      function fit() { stage.style.width = Math.floor(Math.min(view.clientWidth, view.clientHeight * m.w / m.h) * zoom) + 'px'; $('#ae-zoom').textContent = R(zoom * 100) + '%'; paint(); if (pts.length && zoom > 1) { const X = pts.map(p => p[0]), Y = pts.map(p => p[1]), mid = a => (Math.min(...a) + Math.max(...a)) / 2; view.scrollLeft = mid(X) / px() - view.clientWidth / 2; view.scrollTop = mid(Y) / px() - view.clientHeight / 2; } }
      fit(); if (ro) return;
      const pos = e => { const r = stage.getBoundingClientRect(); return [lim((e.clientX - r.left) / r.width * m.w, 0, m.w), lim((e.clientY - r.top) / r.height * m.h, 0, m.h)]; };
      svg.addEventListener('pointerdown', e => {
        if (e.button) return; e.preventDefault(); const p = pos(e), t = e.target.dataset; svg.setPointerCapture(e.pointerId);
        if (!closed) { drag = { k: 'draw', p, first: t.i === '0' && pts.length > 2 }; return; }
        if (t.m != null) { const i = +t.m; pts.splice(i + 1, 0, p.map(R)); sel = i + 1; drag = { k: 'pt' }; paint(true); }
        else if (t.i != null) { sel = +t.i; drag = { k: 'pt' }; paint(true); }
        else if (e.target.closest('.area__shape')) drag = { k: 'all', p, was: pts.map(q => q.slice()) };
      });
      svg.addEventListener('pointermove', e => {
        const p = pos(e); if (!drag) { if (!closed && pts.length) { hover = p.map(R); paint(); } return; }
        if (drag.k === 'pt') { const q = snap(sel, p); put(sel, q[0], q[1]); paint(true); }
        else if (drag.k === 'all') { const X = drag.was.map(q => q[0]), Y = drag.was.map(q => q[1]), dx = lim(p[0] - drag.p[0], -Math.min(...X), m.w - Math.max(...X)), dy = lim(p[1] - drag.p[1], -Math.min(...Y), m.h - Math.max(...Y)); pts = drag.was.map(q => [R(q[0] + dx), R(q[1] + dy)]); paint(); }
        else if (!pts.length || drag.rect) { if (Math.hypot(p[0] - drag.p[0], p[1] - drag.p[1]) > 8 * px()) { drag.rect = true; const a = drag.p; pts = box(Math.min(a[0], p[0]), Math.min(a[1], p[1]), Math.max(a[0], p[0]), Math.max(a[1], p[1])); paint(); } }
      });
      svg.addEventListener('pointerup', e => {
        const d = drag; drag = null; hover = null; if (!d || d.k !== 'draw') { if (d) paint(d.k === 'pt'); return; }
        if (d.rect || d.first) { closed = true; sel = 0; } else pts.push(snap(-1, pos(e)).map(R)); paint(closed);
      });
      svg.addEventListener('pointercancel', () => { if (drag && drag.rect) pts = []; drag = null; paint(); });
      svg.addEventListener('focusin', e => { const i = e.target.dataset.i; if (i != null && closed && +i !== sel && !drag) { sel = +i; paint(true); } });
      svg.addEventListener('keydown', e => {
        if (!closed || e.target.dataset.i == null || e.metaKey || e.ctrlKey || e.altKey) return; const s = e.shiftKey ? 10 : 1, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
        if (d) put(sel, pts[sel][0] + d[0], pts[sel][1] + d[1]); else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return cut(); } else return;
        e.preventDefault(); paint(true);
      });
      ctl.root.addEventListener('input', e => { if (!/^ae-[xy]$/.test(e.target.id) || sel < 0) return; const x = $('#ae-x').value, y = $('#ae-y').value; if (x === '' || y === '' || !isFinite(+x) || !isFinite(+y)) return; put(sel, +x, +y); paint(); });
    });
  }

  /* 總覽地圖：一層樓上所有的位置。pins：[{id,x,y,kind(guide|sign|stop|place),tbd,label}]；sel：選取中的 id；act：點圓點的動作
     edit：{name, at:{x,y}｜null}＝這張圖可以直接放位置，at 是目前位置（可拖曳的大圓點）
     shapes：[{points|x,y, n}] 疊在圖上的範圍或點，n＝範圍的編號；over：疊在底圖上的圖層（SVG，座標＝底圖像素） */
  function mapView(map, pins, o) {
    o = o || {};
    const pct = (v, t) => (v / t * 100).toFixed(3);
    const svg = o.shapes && o.shapes.length ? '<svg class="mapsvg" viewBox="0 0 ' + map.w + ' ' + map.h + '" aria-hidden="true" focusable="false">' + o.shapes.map(sh => sh.points ? '<polygon class="mapsvg__area" points="' + esc(sh.points) + '"/>' + (sh.n ? (q => '<g class="mapsvg__n"><circle cx="' + Math.max(26, +q[0]) + '" cy="' + Math.max(26, +q[1]) + '" r="24"/><text x="' + Math.max(26, +q[0]) + '" y="' + (Math.max(26, +q[1]) + 10) + '">' + sh.n + '</text></g>')(sh.points.trim().split(/\s+/)[0].split(',')) : '') : '<circle class="mapsvg__dot" cx="' + sh.x + '" cy="' + sh.y + '" r="14"/>').join('') + '</svg>' : '';
    const e = o.edit, cur = e && e.at ? '<button type="button" class="pin pin--current" style="--x:' + pct(e.at.x, map.w) + ';--y:' + pct(e.at.y, map.h) + '" aria-label="' + esc(e.name) + ' 的位置，X ' + Math.round(e.at.x) + '，Y ' + Math.round(e.at.y) + '。用方向鍵移動">' + icon('pin') + '</button>' : '';
    return '<div class="mapview' + (e ? ' is-edit' : '') + '"><img src="' + esc(map.src) + '" alt="' + esc(map.name) + ' 平面圖' + (o.alt ? '，' + esc(o.alt) : '') + '" width="' + map.w + '" height="' + map.h + '">' + overSvg(map, o.over) + svg +
      pins.map(p => { const cls = 'mpin mpin--' + (p.kind || 'guide') + (p.tbd ? ' mpin--tbd' : '') + (p.id === o.sel ? ' is-on' : ''), pos = ' style="--x:' + pct(p.x, map.w) + ';--y:' + pct(p.y, map.h) + '"';
        return o.act ? '<button type="button" class="' + cls + '"' + pos + ' data-act="' + o.act + '" data-id="' + esc(p.id) + '" aria-label="' + esc(p.label) + (p.tbd ? '，位置待確認' : '') + '" title="' + esc(p.label) + '"' + (p.id === o.sel ? ' aria-current="true"' : '') + '></button>' : '<i class="' + cls + '"' + pos + ' title="' + esc(p.label) + '"></i>'; }).join('') + cur + '</div>';
  }
  const legend = items => '<div class="legend">' + items.map(([kind, label, tbd]) => '<span class="legend__item"><i class="mpin mpin--' + kind + (tbd ? ' mpin--tbd' : '') + '" aria-hidden="true"></i>' + esc(label) + '</span>').join('') + '</div>';

  /* ---------- 下載：CSV（加 BOM，Excel 開中文不會亂碼）與任何 Blob ---------- */
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400); }
  const csvCell = v => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function downloadCsv(name, rows) { download(new Blob(['\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), name); }
  /* 讀 CSV：回傳二維陣列（處理引號、逗號與換行） */
  function parseCsv(text) {
    const out = []; let row = [], cell = '', q = false;
    text = text.replace(/^\ufeff/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
      if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); out.push(row); }
    return out.filter(r => r.some(x => x.trim() !== ''));
  }

  /* ---------- 數字與圖表（inline SVG） ---------- */
  const fmtN = n => (Math.round(n) || 0).toLocaleString('zh-TW');
  const stat = (label, n, sub) => '<div class="stat"><span class="stat__label">' + esc(label) + '</span><span class="stat__n">' + n + '</span>' + (sub ? '<span class="stat__sub">' + esc(sub) + '</span>' : '') + '</div>';
  /* 直條圖。o：labels、values、off（休館等不算的日子）、title、w、h、fmt；每 n 個標一個日期 */
  function colChart(o) {
    const W = o.w || 880, H = o.h || 220, L = 48, B = 26, T = 8, n = o.values.length, max = Math.max(1, ...o.values);
    const step = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / step) * step, ticks = [0, top / 2, top];
    const cw = (W - L - 8) / Math.max(n, 1), bw = Math.max(2, Math.min(28, cw * 0.66)), y = v => T + (H - T - B) * (1 - v / top), every = Math.ceil(n / 12);
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.title) + '"><title>' + esc(o.title) + '</title>' +
      ticks.map(t => '<line class="chart__grid" x1="' + L + '" x2="' + W + '" y1="' + y(t).toFixed(1) + '" y2="' + y(t).toFixed(1) + '"/><text class="chart__label chart__label--end" x="' + (L - 8) + '" y="' + (y(t) + 4).toFixed(1) + '">' + fmtN(t) + '</text>').join('') +
      o.values.map((v, i) => { const x = L + cw * i + (cw - bw) / 2, off = o.off && o.off[i];
        return '<rect class="chart__col' + (off ? ' chart__col--off' : '') + '" x="' + x.toFixed(1) + '" y="' + (off ? y(0) - 2 : y(v)).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (off ? 2 : Math.max(0, y(0) - y(v))).toFixed(1) + '"><title>' + esc(o.labels[i] + '：' + (off ? o.offText || '休館' : (o.fmt || fmtN)(v))) + '</title></rect>' +
          (i % every === 0 ? '<text class="chart__label chart__label--mid" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '">' + esc(o.short ? o.short[i] : o.labels[i]) + '</text>' : ''); }).join('') +
      '<line class="chart__base" x1="' + L + '" x2="' + W + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '"/></svg>';
  }
  /* 橫條清單。items：[{name, n, sub}]；o.gold＝金色條；o.fmt＝數字格式 */
  function barList(items, o) {
    o = o || {}; const max = Math.max(1, ...items.map(x => x.n));
    return '<div class="barlist">' + items.map(x => '<div class="barlist__row"><span class="barlist__name" title="' + esc(x.name) + '">' + esc(x.name) + '</span>' +
      '<svg class="bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="bar__bg" width="100" height="10" rx="2"/><rect class="bar__fill' + (o.gold ? ' bar__fill--gold' : '') + '" width="' + (x.n / max * 100).toFixed(2) + '" height="10" rx="2"/></svg>' +
      '<span class="barlist__n">' + (o.fmt ? o.fmt(x.n) : fmtN(x.n)) + '</span></div>').join('') + '</div>';
  }
  const stars = n => '<span class="stars" role="img" aria-label="' + n + ' 顆星">' + [1, 2, 3, 4, 5].map(i => icon('star', i <= n ? 'ic--sm is-on' : 'ic--sm')).join('') + '</span>';

  /* ---------- 共用鍵盤行為：分頁籤用左右鍵切換 ---------- */
  document.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const t = e.target.closest && e.target.closest('[role="tab"]'); if (!t) return;
    const all = [...t.parentNode.querySelectorAll('[role="tab"]:not([disabled])')], i = all.indexOf(t), n = all[(i + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length];
    if (n) { e.preventDefault(); n.focus(); n.click(); }
  });

  window.UI = { announce, esc, icon, fmtSize, fmtDur, fmtTime, fmtShort, btn, tag, field, input, pwField, pwToggle, textarea, select, toggle, check, seg, radios, chip, search, tabs, crumb, empty, notice, feed, checklist, fileRow, filePick,
    download, downloadCsv, parseCsv, fmtN, stat, colChart, barList, stars,
    dialog, closeAll, confirm, toast, readImage, readPlan, readAudio, readVideo, toggleAudio, stopAudio, mapPicker, planAligner, areaEditor, miniMap, mapView, legend, openCount: () => stack.length };
})();
