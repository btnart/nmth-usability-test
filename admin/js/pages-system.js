/* 系統管理：後臺登入、帳號與權限、異動紀錄、統計。
   帳號與安全設定是系統設定，不分草稿，存了就生效；每次寫入都記一筆異動紀錄。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, select, toggle, chip } = UI;
  const { listHead } = KIT;
  const st = () => Store.state;
  const p2 = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
  const today = () => ymd(new Date());
  const dayList = (a, b) => { const out = []; for (let d = a; d <= b && out.length < 400; d = addDays(d, 1)) out.push(d); return out; };
  const slash = s => s.replace(/-/g, '/');
  window.DATES = { ymd, addDays, today, dayList, slash };

  /* 期間選擇（統計與 AI 使用量共用）：P＝{preset, from, to} */
  const PRESETS = [['7', '近 7 天'], ['30', '近 30 天'], ['month', '本月'], ['last', '上個月'], ['year', '今年'], ['custom', '自訂']];
  function range(P) {
    const t = today(), d = new Date(t + 'T12:00:00');
    if (P.preset === '7') return [addDays(t, -6), t];
    if (P.preset === '30') return [addDays(t, -29), t];
    if (P.preset === 'month') return [t.slice(0, 8) + '01', t];
    if (P.preset === 'last') { const a = new Date(d.getFullYear(), d.getMonth() - 1, 1), b = new Date(d.getFullYear(), d.getMonth(), 0); return [ymd(a), ymd(b)]; }
    if (P.preset === 'year') return [t.slice(0, 4) + '-01-01', t];
    return [P.from || addDays(t, -29), P.to || t];
  }
  const rangeErr = P => (P.preset !== 'custom' ? '' : !P.from || !P.to ? '請選開始與結束日期' : P.to < P.from ? '結束日期要在開始日期之後' : dayList(P.from, P.to).length > 366 ? '期間最長一年' : '');
  function periodBar(P, act, extra) {
    const [a, b] = range(P), err = rangeErr(P);
    return '<div class="toolbar">' + UI.seg(act + '-p', PRESETS, P.preset, { label: '期間', act: act + '-preset' }) +
      (P.preset === 'custom' ? '<label class="sr-only" for="' + act + '-from">開始日期</label>' + input({ id: act + '-from', type: 'date', value: P.from, cls: 'input--date', error: !!err, attrs: { 'data-change': act + '-date', max: today() } }) + '<span class="muted">至</span><label class="sr-only" for="' + act + '-to">結束日期</label>' + input({ id: act + '-to', type: 'date', value: P.to, cls: 'input--date', error: !!err, attrs: { 'data-change': act + '-date', max: today() } }) : '') +
      (extra || '') + '<span class="toolbar__grow"></span><span class="small muted" role="status">' + (err ? '' : slash(a) + ' – ' + slash(b) + '・' + dayList(a, b).length + ' 天') + '</span></div>' +
      (err ? UI.notice({ kind: 'error', text: err }) : '');
  }
  function periodActs(P, act) {
    const o = {};
    o[act + '-preset'] = el => { P.preset = el.value; if (P.preset === 'custom' && !P.from) { const [a, b] = range({ preset: '30' }); P.from = a; P.to = b; } App.paint(true); };
    o[act + '-date'] = () => { P.from = document.getElementById(act + '-from').value; P.to = document.getElementById(act + '-to').value; App.paint(true); };
    return o;
  }
  window.PERIOD = { range, rangeErr, periodBar, periodActs };

  /* =====================================================================
     後臺登入（F15）：獨立版面
     ===================================================================== */
  const LG = { id: '', lockedId: '', err: '', left: 0, showPw: false, timer: null, info: null };
  const fmtLeft = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ' 分 ' + p2(s % 60) + ' 秒'; };
  function lgMsg() {
    const who = Store.adminContact(), sec = st().security;
    if (!LG.err) return '';
    if (LG.err === 'empty') return UI.notice({ kind: 'error', id: 'lg-msg', text: '請輸入帳號和密碼。' });
    if (LG.err === 'bad') { const left = sec.lockN - LG.info.fails; return UI.notice({ kind: 'error', id: 'lg-msg', title: '帳號或密碼不正確', text: left > 0 ? '再錯 ' + left + ' 次，這個帳號會鎖定 ' + sec.lockMin + ' 分鐘。' : '' }); }
    if (LG.err === 'locked') return LG.left > 0
      ? UI.notice({ kind: 'error', id: 'lg-msg', title: '這個帳號已暫時鎖定', text: '連續輸入錯誤 ' + sec.lockN + ' 次。請在 ' + fmtLeft(LG.left) + ' 後再試，或請系統管理員 ' + who + ' 解除鎖定。' })
      : UI.notice({ kind: 'ok', id: 'lg-msg', text: '鎖定時間已過，可以再登入一次。' });
    if (LG.err === 'net') return UI.notice({ kind: 'error', id: 'lg-msg', title: '目前的網路不能登入後臺', text: '你現在的連線位址是 ' + Store.ipNow() + '，不在本館網路內。後臺只能從館內網路登入；在館外需要使用，請洽系統管理員 ' + who + '。' });
    if (LG.err === 'off') return UI.notice({ kind: 'error', id: 'lg-msg', title: '這個帳號已停用', text: '需要使用請洽系統管理員 ' + who + '。' });
    return '';
  }
  const lgKey = v => (v || '').trim().toLowerCase();
  function stopTimer() { if (LG.timer) { clearInterval(LG.timer); LG.timer = null; } }
  function startTimer() {
    stopTimer();
    LG.timer = setInterval(() => {
      if (App.ctx.id !== 'login') return stopTimer();
      /* 倒數只看被鎖的那個帳號，不看輸入框現在打了什麼 */
      LG.left = Store.lockLeft(LG.lockedId); App.patch('lg-msgbox', lgMsg());
      if (!LG.left) stopTimer();
    }, 1000);
  }
  App.page('login', {
    route: /^login$/, nav: 'login', title: () => '後臺登入',
    enter() { LG.err = ''; LG.lockedId = ''; LG.showPw = false; stopTimer(); },
    exit() { stopTimer(); },
    render() {
      const a = st().auth, me = Store.me(), wrong = LG.err === 'bad' || LG.err === 'empty';
      return '<div class="login"><div class="login__outer"><div class="login__card">' +
        '<div class="login__brand"><span class="side__mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>臺史博導覽後臺</span></div>' +
        '<h1 class="login__title">後臺登入</h1><p class="login__desc">' + (a.session ? '目前登入的是' + esc(me.name) + '（' + esc(Store.ROLES[me.role].name) + '）。登入其他帳號會換成那個身分。 <a href="#/' + App.home() + '">回到' + App.navLabel(App.home()) + '</a>' : '這是示範原型，請用示範帳號登入。') + '</p>' +
        '<form class="login__form" id="login-form" novalidate><div id="lg-msgbox">' + lgMsg() + '</div>' +
        field('示範帳號', input({ id: 'lg-id', value: LG.id, error: wrong && LG.err === 'empty' && !LG.id.trim(), attrs: { 'data-input': 'lg-id', autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false' } }), { id: 'lg-id' }) +
        field('密碼', UI.pwField({ id: 'lg-pw', show: LG.showPw, value: '', error: wrong, act: 'lg-show', attrs: { autocomplete: 'current-password' } }), { id: 'lg-pw' }) +
        '<button type="submit" class="btn btn--primary login__submit">登入</button></form>' +
        '<p class="login__hint">示範帳號與密碼寫在交付說明裡，每個角色一組。</p></div>' +
        '<p class="login__demo"><span>示範情境：目前從' + (a.net === 'out' ? '館外' : '館內') + '網路連線</span><button type="button" class="linkbtn" data-act="lg-net">改成從' + (a.net === 'out' ? '館內' : '館外') + '連線</button></p></div></div>';
    },
    acts: {
      /* 鎖定訊息只屬於被鎖的帳號：改打別的帳號就收掉，打回來且還在鎖定才再顯示 */
      'lg-id'(el) {
        LG.id = el.value; if (!LG.lockedId) return;
        const left = lgKey(el.value) === LG.lockedId ? Store.lockLeft(LG.lockedId) : 0, was = LG.err;
        if (!left && was !== 'locked') return;
        LG.err = left ? 'locked' : ''; LG.left = left; if (was === LG.err) return;
        App.patch('lg-msgbox', lgMsg()); if (left) startTimer(); else stopTimer();
      },
      'lg-show'() { const pw = document.getElementById('lg-pw').value; LG.id = document.getElementById('lg-id').value; LG.showPw = !LG.showPw; App.paint(true); const el = document.getElementById('lg-pw'); el.value = pw; document.querySelector('[data-act="lg-show"]').focus(); },
      'lg-net'() { LG.id = document.getElementById('lg-id').value; Store.setNet(st().auth.net === 'out' ? 'in' : 'out'); LG.err = ''; LG.lockedId = ''; stopTimer(); App.paint(true); document.querySelector('[data-act="lg-net"]').focus(); },
    },
  });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'login-form') return;
    e.preventDefault();
    const id = document.getElementById('lg-id').value, pw = document.getElementById('lg-pw').value;
    LG.id = id; stopTimer();
    if (!id.trim() || !pw) { LG.err = 'empty'; App.paint(true); document.getElementById(!id.trim() ? 'lg-id' : 'lg-pw').focus(); return; }
    const r = Store.login(id, pw);
    if (r.ok) { LG.err = ''; LG.id = ''; stopTimer(); App.go(App.home(), { force: true }); UI.toast('歡迎，' + Store.me().name + '（' + Store.ROLES[Store.role()].name + '）'); return; }
    LG.err = r.err; LG.info = r; LG.left = r.left || 0;
    App.paint(true);
    if (r.err === 'locked') { LG.lockedId = lgKey(id); startTimer(); }
    if (r.err === 'bad') document.getElementById('lg-pw').focus(); else { const m = document.getElementById('lg-msg'); if (m) m.focus(); }
  });

  /* =====================================================================
     帳號與權限（F9）
     ===================================================================== */
  const AC = { tab: 'list', q: '', role: '', sec: null, secBase: '', secErr: '' };
  const roleTag = r => tag(Store.ROLES[r].name, r === 'admin' ? 'brand' : r === 'viewer' ? 'outline' : '', null);
  const isLocked = u => Store.lockLeft(u.login.toLowerCase()) > 0;
  function userState(u) { return !u.active ? tag('停用', 'outline') : isLocked(u) ? tag('鎖定中', 'warn') : tag('啟用', 'ok'); }
  function acList() {
    const q = AC.q.trim().toLowerCase(), all = st().users;
    const rows = all.filter(u => (!AC.role || u.role === AC.role) && (!q || u.name.toLowerCase().includes(q) || u.login.toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)));
    const body = rows.length ? rows.map(u => '<tr' + (u.active ? '' : ' class="is-disabled"') + '><td><button type="button" class="linkbtn table__name" data-act="ac-edit" data-id="' + u.id + '">' + esc(u.name) + '</button>' + (u.id === Store.me().id ? ' ' + tag('目前登入', 'brand', null) : '') + '<p class="table__sub">' + esc([u.unit, u.email].filter(Boolean).join('・')) + '</p></td>' +
      '<td class="nowrap"><span class="mono">' + esc(u.login) + '</span></td><td>' + roleTag(u.role) + '</td>' +
      '<td>' + (u.role === 'editor' ? (u.exhibits.length ? esc(Store.exNames(u.exhibits)) : '<span class="muted">尚未指定</span>') : '<span class="muted">全部</span>') + '</td>' +
      '<td>' + userState(u) + '</td><td class="table__num">' + (u.last ? UI.fmtShort(u.last) : '<span class="muted">還沒登入過</span>') + '</td>' +
      '<td class="table__act">' + (isLocked(u) ? btn('解除鎖定', { variant: 'ghost', sm: true, act: 'ac-unlock', data: { id: u.id } }) : '') + btn('編輯 ' + u.name, { variant: 'ghost', sm: true, act: 'ac-edit', data: { id: u.id } }).replace('<span>編輯 ' + esc(u.name) + '</span>', '<span>編輯</span>') + '</td></tr>').join('')
      : '<tr class="table__empty"><td colspan="7">沒有符合條件的帳號。</td></tr>';
    return '<div class="toolbar">' + UI.search({ id: 'ac-q', label: '搜尋帳號', value: AC.q, placeholder: '搜尋姓名、帳號或 Email', act: 'ac-q' }) +
      select({ id: 'ac-role', label: '角色', value: AC.role, act: 'ac-role', options: [['', '全部角色']].concat(Object.keys(Store.ROLES).map(k => [k, Store.ROLES[k].name])) }) +
      '<span class="toolbar__grow"></span><span class="small muted">' + all.filter(u => u.active).length + ' 個啟用中・' + all.filter(u => !u.active).length + ' 個停用</span></div>' +
      '<div class="card"><div class="tablewrap" id="ac-table"><table class="table"><caption class="sr-only">帳號</caption><thead><tr><th scope="col">姓名</th><th scope="col">帳號</th><th scope="col">角色</th><th scope="col" class="table__grow">負責展覽</th><th scope="col">狀態</th><th scope="col">最後登入</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }
  /* 角色權限對照：和側欄、編輯頁的權限判斷一致 */
  const PERM = [
    ['待處理', ['yes', '全部，含待上線的草稿'], ['yes', '全部，含待上線的草稿'], ['part', '只看負責的展覽'], ['no']],
    ['展覽與導覽內容：編輯、存草稿', ['yes'], ['yes'], ['part', '只限負責的展覽'], ['no']],
    ['更新已上架的內容（含地圖位置）', ['yes'], ['yes'], ['part', '只限負責的展覽'], ['no']],
    ['首次上架、下架、重新上架（含批次上下架）', ['yes'], ['yes'], ['no', '不能'], ['no']],
    ['手語影片與主題路線的排列順序', ['yes'], ['yes'], ['part', '只能存草稿'], ['no']],
    ['刪除導覽內容、手語影片、路線', ['yes'], ['yes'], ['no'], ['no']],
    ['首頁與進站、地圖與點位', ['yes'], ['yes'], ['part', '只有導覽點位'], ['no']],
    ['會員與回饋：查看會員與評分、處理回饋', ['yes'], ['yes'], ['no'], ['ro', '只能查看']],
    ['AI 知識庫設定', ['yes'], ['yes'], ['no'], ['no']],
    ['AI 與翻譯使用量', ['yes'], ['yes'], ['no'], ['ro', '只能查看']],
    ['全站設定', ['yes'], ['no'], ['no'], ['no']],
    ['統計：查看、列印、匯出彙總 CSV', ['yes'], ['yes'], ['no'], ['part', '可以查看、列印、匯出']],
    ['帳號與權限、異動紀錄', ['yes'], ['no'], ['no'], ['no']],
  ];
  const permCell = ([k, t]) => k === 'yes' ? '<span class="perm perm--yes">' + icon('check', 'ic--sm') + esc(t || '可以') + '</span>' : k === 'no' ? '<span class="perm perm--no">' + icon('minus', 'ic--sm') + esc(t || '看不到') + '</span>' : '<span class="perm perm--part">' + icon(k === 'ro' ? 'eye' : 'alert-circle', 'ic--sm') + esc(t) + '</span>';
  function acRoles() {
    const keys = Object.keys(Store.ROLES), n = k => st().users.filter(u => u.active && u.role === k).length;
    return '<div class="card"><div class="card__head"><h2 class="card__title">角色權限對照</h2><span class="card__meta">四種角色，內容編輯可以細到單一展覽；首次上架與下架只有內容管理者與系統管理員</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table table--matrix"><caption class="sr-only">角色權限對照</caption><thead><tr><th scope="col">功能</th>' +
      keys.map(k => '<th scope="col">' + esc(Store.ROLES[k].name) + '<br><span class="small muted">' + n(k) + ' 個帳號</span></th>').join('') + '</tr></thead><tbody>' +
      PERM.map(r => '<tr><th scope="row" class="table__name">' + esc(r[0]) + '</th>' + r.slice(1).map(c => '<td>' + permCell(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></div>' +
      '<div class="card__foot">要改某個人能做的事，到「帳號」分頁換角色或負責的展覽。</div></div>';
  }
  /* 帳號安全設定：存了就生效 */
  const cidrOk = v => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(v.trim()); return !!m && m.slice(1, 5).every(x => +x <= 255) && +m[5] <= 32; };
  const SEC_LAB = { pwMin: ['密碼最少字數', v => v + ' 個字元'], pwMix: ['密碼要有英文字母和數字', v => (v ? '要' : '不用')], pwDays: ['密碼有效天數', v => (+v ? v + ' 天' : '不限')], lockN: ['連續錯誤鎖定', v => v + ' 次'], lockMin: ['鎖定時間', v => v + ' 分鐘'], netOn: ['限制可登入的網段', v => (v ? '開啟' : '關閉')] };
  const secDirty = () => !!AC.sec && JSON.stringify(AC.sec) !== AC.secBase;
  function secInit() { AC.sec = Store.clone(st().security); AC.secBase = JSON.stringify(AC.sec); AC.secErr = ''; }
  function acSecurity() {
    const s = AC.sec, ro = !Store.can('edit');
    const nets = s.nets.map((n, i) => '<tr><td>' + input({ id: 'sn-c-' + i, value: n.cidr, cls: 'mono', disabled: ro, error: !cidrOk(n.cidr), attrs: { 'aria-label': '網段 ' + (i + 1), 'data-input': 'sec-net', 'data-i': i, 'data-k': 'cidr' } }) + '</td>' +
      '<td>' + input({ id: 'sn-n-' + i, value: n.note, disabled: ro, attrs: { 'aria-label': '網段 ' + (i + 1) + ' 說明', 'data-input': 'sec-net', 'data-i': i, 'data-k': 'note', maxlength: 30 } }) + '</td>' +
      '<td class="table__act">' + (ro ? '' : btn('移除網段 ' + n.cidr, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true, act: 'sec-net-del', data: { i } })) + '</td></tr>').join('');
    return (AC.secErr ? UI.notice({ kind: 'error', id: 'sec-err', title: '還不能儲存', text: AC.secErr }) : '') +
      '<section class="card"><div class="card__head"><h2 class="card__title">密碼規則</h2><span class="card__meta">新增帳號與重設密碼時檢查</span></div><div class="card__body"><div class="fieldrow fieldrow--3">' +
      field('最少字數', select({ id: 'sec-pwMin', value: s.pwMin, act: 'sec-sel', disabled: ro, options: [[8, '8 個字元'], [10, '10 個字元'], [12, '12 個字元']] }), { id: 'sec-pwMin' }) +
      field('有效天數', select({ id: 'sec-pwDays', value: s.pwDays, act: 'sec-sel', disabled: ro, options: [[60, '60 天'], [90, '90 天'], [180, '180 天'], [0, '不限']] }), { id: 'sec-pwDays' }) + '<div></div></div>' +
      '<div class="mt-4">' + UI.check('要同時有英文字母和數字', s.pwMix, { act: 'sec-mix', disabled: ro }) + '</div></div></section>' +
      '<section class="card"><div class="card__head"><h2 class="card__title">連續錯誤鎖定</h2></div><div class="card__body"><div class="fieldrow fieldrow--3">' +
      field('連續錯誤幾次', select({ id: 'sec-lockN', value: s.lockN, act: 'sec-sel', disabled: ro, options: [[3, '3 次'], [5, '5 次'], [10, '10 次']] }), { id: 'sec-lockN' }) +
      field('鎖定多久', select({ id: 'sec-lockMin', value: s.lockMin, act: 'sec-sel', disabled: ro, options: [[15, '15 分鐘'], [30, '30 分鐘'], [60, '60 分鐘']] }), { id: 'sec-lockMin' }) + '<div></div></div>' +
      '<p class="field__hint mt-3">鎖定期間，系統管理員可以在「帳號」分頁按「解除鎖定」。</p></div></section>' +
      '<section class="card"><div class="card__head"><h2 class="card__title">可登入的網段</h2><span class="card__grow"></span>' + toggle('只允許下列網段登入', s.netOn, { id: 'sec-net-on', act: 'sec-neton', disabled: ro }) + '</div>' +
      '<div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">可登入的網段</caption><thead><tr><th scope="col">網段（CIDR）</th><th scope="col" class="table__grow">說明</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
      (nets || '<tr class="table__empty"><td colspan="3">沒有設定網段。</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card__foot">' + (ro ? '' : btn('加入網段', { variant: 'ghost', sm: true, icon: 'plus', act: 'sec-net-add' })) + '<span>' + (s.netOn ? '從其他網路登入會被擋下，並記進異動紀錄。' : '目前任何網路都可以登入。') + '</span></div></section>';
  }
  const secActions = () => (secDirty() ? '<span class="savestate savestate--dirty" role="status">' + icon('alert-circle', 'ic--sm') + '有未儲存的修改</span>' : '') + btn('儲存設定', { variant: 'primary', act: 'sec-save', disabled: !secDirty() });
  function secSave() {
    const s = AC.sec;
    s.nets = s.nets.filter(n => n.cidr.trim() || n.note.trim());
    const bad = s.nets.find(n => !cidrOk(n.cidr));
    if (bad) { AC.secErr = '網段「' + (bad.cidr || '（空白）') + '」的格式不對，例：10.20.0.0/16。'; App.paint(true); const e = document.getElementById('sec-err'); if (e) e.focus(); return; }
    if (s.netOn && !s.nets.length) { AC.secErr = '打開「只允許下列網段登入」時，至少要有一個網段，不然沒有人登得進來。'; App.paint(true); const e = document.getElementById('sec-err'); if (e) e.focus(); return; }
    const b = st().security, ch = [];
    Object.keys(SEC_LAB).forEach(k => { if (String(b[k]) !== String(s[k])) ch.push({ label: SEC_LAB[k][0], before: SEC_LAB[k][1](b[k]), after: SEC_LAB[k][1](s[k]) }); });
    const nb = b.nets.map(n => n.cidr + ' ' + n.note).join('、'), na = s.nets.map(n => n.cidr + ' ' + n.note).join('、'); if (nb !== na) ch.push({ label: '網段', before: nb, after: na });
    if (!ch.length) { secInit(); App.paint(true); return; }
    Store.setSecurity(Store.clone(s), ch); secInit(); App.paint(true); UI.toast('帳號安全設定已儲存，馬上生效');
  }
  /* 新增與編輯帳號的對話框 */
  function userDialog(id) {
    const u = id ? st().users.find(x => x.id === id) : null, me = Store.me();
    const f = u ? { name: u.name, login: u.login, email: u.email || '', unit: u.unit || '', role: u.role, exhibits: u.exhibits.slice(), pw: '' } : { name: '', login: '', email: '', unit: '', role: 'editor', exhibits: [], pw: '' };
    const admins = st().users.filter(x => x.active && x.role === 'admin');
    const lastAdmin = u && u.role === 'admin' && admins.length === 1;
    let err = {};
    const exs = st().exhibits.slice().sort((a, b) => a.order - b.order);
    const body = () => '<div class="fieldrow">' + field('姓名', input({ id: 'ud-name', value: f.name, error: err.name, attrs: { maxlength: 20, 'data-autofocus': true } }), { id: 'ud-name', req: '必填', error: err.name }) +
      field('帳號', input({ id: 'ud-login', value: f.login, cls: 'mono', disabled: !!u, error: err.login, hint: 1, attrs: { maxlength: 30, autocapitalize: 'off', spellcheck: 'false' } }), { id: 'ud-login', req: u ? '' : '必填', error: err.login, hint: u ? '帳號建立後不能改。' : '英文小寫、數字、點或底線，登入時用。' }) + '</div>' +
      '<div class="fieldrow mt-4">' + field('Email', input({ id: 'ud-email', value: f.email, type: 'email', error: err.email, attrs: { maxlength: 60 } }), { id: 'ud-email', error: err.email }) + field('單位', input({ id: 'ud-unit', value: f.unit, attrs: { maxlength: 20 } }), { id: 'ud-unit' }) + '</div>' +
      '<p class="field__label mt-5" id="ud-role-l">角色</p><div class="picklist mt-2" role="radiogroup" aria-labelledby="ud-role-l">' + Object.keys(Store.ROLES).map(k => '<label class="picklist__item"><input type="radio" name="ud-role" value="' + k + '"' + (f.role === k ? ' checked' : '') + (lastAdmin && k !== 'admin' ? ' disabled' : '') + '><span><b>' + esc(Store.ROLES[k].name) + '</b><small>' + esc(Store.ROLES[k].desc) + '</small></span></label>').join('') + '</div>' +
      (lastAdmin ? '<p class="field__hint mt-2">這是唯一的系統管理員，要先指定另一位系統管理員才能換角色。</p>' : '') +
      (f.role === 'editor' ? '<p class="field__label mt-5" id="ud-ex-l">負責的展覽<span class="field__req">至少一檔</span></p><div class="picklist mt-2" role="group" aria-labelledby="ud-ex-l">' + exs.map(e => '<label class="picklist__item"><input type="checkbox" name="ud-ex" value="' + e.id + '"' + (f.exhibits.includes(e.id) ? ' checked' : '') + '><span><b>' + esc(e.feed.name) + '</b><small>' + esc(e.feed.type + '・' + e.feed.floor + ' ' + e.feed.room) + '</small></span></label>').join('') + '</div>' +
        (err.exhibits ? '<p class="field__error mt-2">' + icon('alert-circle', 'ic--sm') + '<span>' + esc(err.exhibits) + '</span></p>' : '') : '') +
      (u ? '' : '<div class="mt-5">' + field('初始密碼', UI.pwField({ id: 'ud-pw', value: f.pw, cls: 'mono', error: err.pw, hint: 1, attrs: { autocomplete: 'new-password', maxlength: 40 } }), { id: 'ud-pw', req: '必填', error: err.pw, hint: '至少 ' + st().security.pwMin + ' 個字元' + (st().security.pwMix ? '，要有英文字母和數字' : '') + '。第一次登入後請本人更改。' }) + '</div>');
    const read = root => { ['name', 'login', 'email', 'unit', 'pw'].forEach(k => { const el = root.querySelector('#ud-' + k); if (el) f[k] = el.value; }); const r = root.querySelector('[name="ud-role"]:checked'); if (r) f.role = r.value; f.exhibits = [...root.querySelectorAll('[name="ud-ex"]:checked')].map(x => x.value); };
    const foot = (u ? (u.id !== me.id && !lastAdmin ? btn(u.active ? '停用帳號' : '啟用帳號', { variant: u.active ? 'danger' : '', act: 'ud-active' }) : '') + btn('重設密碼', { variant: 'ghost', act: 'ud-pw' }) + '<span class="grow"></span>' : '') + btn('取消', { act: 'dlg-close' }) + btn(u ? '儲存' : '新增帳號', { variant: 'primary', act: 'ok' });
    UI.dialog({ title: u ? '編輯帳號：' + u.name : '新增帳號', size: 'md', body: body(), foot,
      onMount(root, c) { root.addEventListener('change', e => { if (e.target.name === 'ud-role') { read(root); c.setBody(body()); root.querySelector('[name="ud-role"]:checked').focus(); } }); },
      async onAct(a, el, c) {
        if (a === 'ud-active') {
          const on = !u.active, ok = await UI.confirm({ title: (on ? '啟用' : '停用') + '「' + u.name + '」的帳號？', ok: on ? '啟用' : '停用', danger: !on, body: on ? '<p>啟用後可以用原本的帳號密碼登入。</p>' : '<p>停用後這個帳號就不能登入，也不會出現在切換身分的選單裡。</p><p>帳號和異動紀錄都會保留，之後可以再啟用。</p>' });
          if (!ok) return; Store.setUserActive(u.id, on); c.close(); App.paint(true); UI.toast(on ? '已啟用「' + u.name + '」' : '已停用「' + u.name + '」，資料都保留著'); return;
        }
        if (a === 'ud-pw') { pwDialog(u); return; }
        if (a !== 'ok') return;
        read(c.root); err = {};
        if (!f.name.trim()) err.name = '請填寫姓名';
        if (!u) {
          if (!/^[a-z0-9._-]{3,30}$/.test(f.login.trim())) err.login = '至少 3 個字，只能用英文小寫、數字、點、底線或連字號';
          else if (st().users.some(x => x.login.toLowerCase() === f.login.trim().toLowerCase())) err.login = '這個帳號已經有人用了';
          const pp = Store.pwProblem(f.pw); if (pp) err.pw = pp;
        }
        if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) err.email = 'Email 的格式不對';
        if (f.role === 'editor' && !f.exhibits.length) err.exhibits = '內容編輯至少要負責一檔展覽';
        if (Object.keys(err).length) { c.setBody(body()); const first = c.root.querySelector('[aria-invalid="true"]') || c.root.querySelector('[name="ud-ex"]'); if (first) first.focus(); return; }
        const data = { name: f.name.trim(), login: f.login.trim(), email: f.email.trim(), unit: f.unit.trim(), role: f.role, exhibits: f.exhibits, pw: f.pw };
        c.close();
        if (u) { const n = Store.updateUser(u.id, data); App.shell(); App.paint(true); UI.toast(n ? '「' + data.name + '」的帳號已更新' : '沒有修改'); }
        else { const nu = Store.addUser(data); App.paint(true); UI.toast('已新增「' + nu.name + '」。登出後可以用這組帳號密碼登入'); }
      } });
  }
  function pwDialog(u) {
    let err = '';
    const body = () => '<p>幫「' + esc(u.name) + '」設一組新密碼，請當面或用電話告訴本人。</p><div class="mt-4">' + field('新密碼', UI.pwField({ id: 'pw-new', value: '', cls: 'mono', error: err, hint: 1, attrs: { 'data-autofocus': true, autocomplete: 'new-password' } }), { id: 'pw-new', error: err, hint: '至少 ' + st().security.pwMin + ' 個字元' + (st().security.pwMix ? '，要有英文字母和數字' : '') + '。' }) + '</div>';
    UI.dialog({ title: '重設密碼', body: body(), foot: btn('取消', { act: 'dlg-close' }) + btn('重設密碼', { variant: 'primary', act: 'ok' }),
      onAct(a, el, c) { if (a !== 'ok') return; const v = c.root.querySelector('#pw-new').value, p = Store.pwProblem(v); if (p) { err = p; c.setBody(body()); c.root.querySelector('#pw-new').focus(); return; } Store.resetPw(u.id, v); c.close(); UI.toast('「' + u.name + '」的密碼已重設，鎖定也一併解除'); } });
  }
  App.page('accounts', {
    route: /^accounts$/, nav: 'accounts',
    enter(ctx) { if (ctx.query.tab) AC.tab = ctx.query.tab; secInit(); },
    dirty: secDirty,
    leave: cb => UI.dialog({ title: '帳號安全設定還沒儲存', lock: true, body: '<p>離開這一頁，剛才的修改就會不見。</p>',
      foot: btn('留在這一頁', { act: 'stay', attrs: { 'data-autofocus': true } }) + '<span class="grow"></span>' + btn('不儲存，直接離開', { variant: 'danger', act: 'drop' }),
      onAct(a, el, c) { c.close(); cb(a === 'drop'); } }),
    render() {
      const ro = !Store.can('edit');
      const action = ro ? '' : AC.tab === 'list' ? btn('新增帳號', { variant: 'primary', icon: 'plus', act: 'ac-add' }) : AC.tab === 'security' ? secActions() : '';
      return '<div class="page">' + listHead('系統管理', '帳號與權限', action) +
        UI.tabs([{ k: 'list', label: '帳號' }, { k: 'roles', label: '角色權限' }, { k: 'security', label: '帳號安全' }], AC.tab, 'actab', { label: '帳號與權限分頁' }) +
        '<div role="tabpanel" aria-labelledby="tab-actab-' + AC.tab + '">' + (AC.tab === 'roles' ? acRoles() : AC.tab === 'security' ? acSecurity() : acList()) + '</div></div>';
    },
    acts: {
      actab(el) { AC.tab = el.dataset.k; App.paint(true); const t = document.getElementById('tab-actab-' + AC.tab); if (t) t.focus(); },
      'ac-q'(el) { AC.q = el.value; const tmp = document.createElement('div'); tmp.innerHTML = acList(); App.patch('ac-table', tmp.querySelector('#ac-table').innerHTML); },
      'ac-role'(el) { AC.role = el.value; App.paint(true); },
      'ac-add'() { userDialog(null); },
      'ac-edit'(el) { userDialog(el.dataset.id); },
      'ac-unlock'(el) { const u = st().users.find(x => x.id === el.dataset.id); Store.unlockUser(u.id); App.paint(true); UI.toast('已解除「' + u.name + '」的鎖定'); },
      'sec-sel'(el) { AC.sec[el.id.replace('sec-', '')] = +el.value; App.paint(true); },
      'sec-mix'(el) { AC.sec.pwMix = el.checked; App.paint(true); },
      'sec-neton'() { AC.sec.netOn = !AC.sec.netOn; App.paint(true); const t = document.getElementById('sec-net-on'); if (t) t.focus(); },
      'sec-net'(el) {
        AC.sec.nets[+el.dataset.i][el.dataset.k] = el.value;
        if (el.dataset.k === 'cidr') { if (cidrOk(el.value)) el.removeAttribute('aria-invalid'); else el.setAttribute('aria-invalid', 'true'); }
        const h = document.querySelector('.pagehead__actions'); if (h) h.innerHTML = secActions();
      },
      'sec-net-add'() { AC.sec.nets.push({ cidr: '', note: '' }); App.paint(true); const el = document.getElementById('sn-c-' + (AC.sec.nets.length - 1)); if (el) el.focus(); },
      'sec-net-del'(el) { AC.sec.nets.splice(+el.dataset.i, 1); App.paint(true); },
      'sec-save'() { secSave(); },
    },
  });

  /* =====================================================================
     異動紀錄（F16）
     ===================================================================== */
  const AU = { who: '', act: '', type: '', q: '', open: {}, limit: 100, P: { preset: 'all', from: '', to: '' } };
  const AU_P = [['all', '全部'], ['1', '今天'], ['7', '近 7 天'], ['30', '近 30 天'], ['180', '近 6 個月'], ['custom', '自訂']];
  const TYPE_HREF = { 導覽內容: id => (Store.guide(id) ? '#/guides/' + id : ''), 展覽: id => (Store.exhibit(id) ? '#/exhibits/' + id : ''), 手語影片: id => (Store.item('signs', id) ? '#/signs/' + id : ''), 主題路線: id => (Store.item('routes', id) ? '#/routes/' + id : ''),
    意見回饋: id => (st().feedback.some(r => r.id === id) ? '#/feedback?id=' + id : ''), 帳號與權限: () => '#/accounts' };
  const auHref = e => { if (TYPE_HREF[e.type]) return TYPE_HREF[e.type](e.targetId); const k = Object.keys(Store.DOCS).find(x => Store.DOCS[x] === e.type); return k ? '#/' + (k === 'floors' ? 'maps' : k) : ''; };
  const auSrc = ip => esc(ip || '') + (ip ? '（' + (ip === Store.A.ip.out ? '館外' : '館內') + '）' : '');
  function auRange() {
    const t = today(), P = AU.P;
    if (P.preset === 'all') return ['', ''];
    if (P.preset === 'custom') return [P.from, P.to];
    return [addDays(t, -(+P.preset - 1)), t];
  }
  function auList() {
    const [a, b] = auRange(), q = AU.q.trim();
    return st().audit.slice().sort((x, y) => (x.at < y.at ? 1 : -1)).filter(e => { const d = ymd(new Date(e.at));
      return (!AU.who || e.by === AU.who) && (!AU.act || e.action === AU.act) && (!AU.type || e.type === AU.type) && (!a || d >= a) && (!b || d <= b) && (!q || (e.target || '').includes(q) || (e.type || '').includes(q)); });
  }
  const changeText = c => c.label + '：' + (c.before || '（空白）') + ' → ' + (c.after || '（空白）');
  function auRows(list) {
    if (!list.length) return '<tr class="table__empty"><td colspan="6">沒有符合條件的紀錄。 ' + btn('清除篩選', { variant: 'ghost', sm: true, act: 'au-clear' }) + '</td></tr>';
    return list.slice(0, AU.limit).map(e => {
      const href = auHref(e), open = !!AU.open[e.id], n = e.changes.length;
      return '<tr><td class="table__num">' + UI.fmtTime(e.at) + '</td><td><span class="table__name">' + esc(e.by) + '</span><p class="table__sub">' + esc(e.role || '未登入') + '</p></td>' +
        '<td class="nowrap small">' + auSrc(e.src) + '</td><td class="nowrap">' + esc(e.action) + '</td>' +
        '<td>' + (href ? '<a class="table__name" href="' + href + '">' + esc(e.target) + '</a>' : '<span class="table__name">' + esc(e.target) + '</span>') + '<p class="table__sub">' + esc(e.type) + '</p></td>' +
        '<td class="table__act">' + (n ? '<button type="button" class="btn btn--ghost btn--sm rowtoggle" data-act="au-open" data-id="' + e.id + '" aria-expanded="' + open + '" aria-controls="au-d-' + e.id + '">' + icon('chevron-right', 'ic--sm') + '<span>異動 ' + n + ' 項</span></button>' : '<span class="small muted">—</span>') + '</td></tr>' +
        (n && open ? '<tr class="table__detail" id="au-d-' + e.id + '"><td colspan="6"><table class="diff"><thead><tr><th scope="col">欄位</th><th scope="col">異動前</th><th scope="col">異動後</th></tr></thead><tbody>' +
          e.changes.map(c => '<tr><td>' + esc(c.label) + '</td><td>' + (c.before ? '<del>' + esc(c.before) + '</del>' : '<span class="muted">（空白）</span>') + '</td><td>' + (c.after ? '<ins>' + esc(c.after) + '</ins>' : '<span class="muted">（空白）</span>') + '</td></tr>').join('') + '</tbody></table></td></tr>' : '');
    }).join('');
  }
  function auTable() {
    const list = auList();
    return '<div class="card"><div class="card__head"><h2 class="card__title">紀錄</h2><span class="card__meta" role="status">' + list.length + ' 筆' + (list.length > AU.limit ? '・顯示前 ' + AU.limit + ' 筆' : '') + '</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">異動紀錄</caption><thead><tr><th scope="col">時間</th><th scope="col" class="table__who">操作者</th><th scope="col">來源</th><th scope="col">動作</th><th scope="col" class="table__grow">對象</th><th scope="col"><span class="sr-only">異動內容</span></th></tr></thead><tbody>' + auRows(list) + '</tbody></table></div></div>' +
      (list.length > AU.limit ? '<div class="card__foot">' + btn('再顯示 100 筆', { variant: 'ghost', sm: true, act: 'au-more' }) + '</div>' : '<div class="card__foot">紀錄保存三年，可以查到半年以前的資料。</div>') + '</div>';
  }
  App.page('audit', {
    route: /^audit$/, nav: 'audit',
    render() {
      const all = st().audit, uniq = k => [...new Set(all.map(e => e[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-Hant'));
      /* 操作者只列真實帳號；登入失敗時打錯的帳號名稱不算 */
      const people = uniq('by').filter(n => st().users.some(u => u.name === n));
      const P = AU.P, err = P.preset === 'custom' && P.from && P.to && P.to < P.from;
      return '<div class="page">' + listHead('系統管理', '異動紀錄', btn('匯出 CSV', { variant: 'primary', icon: 'download', act: 'au-export' })) +
        '<div class="toolbar">' + select({ id: 'au-who', label: '操作者', value: AU.who, act: 'au-f', options: [['', '全部的人']].concat(people.map(x => [x, x])) }) +
        select({ id: 'au-act', label: '動作', value: AU.act, act: 'au-f', options: [['', '全部動作']].concat(uniq('action').map(x => [x, x])) }) +
        select({ id: 'au-type', label: '對象', value: AU.type, act: 'au-f', options: [['', '全部對象']].concat(uniq('type').map(x => [x, x])) }) +
        UI.search({ id: 'au-q', label: '搜尋對象名稱', value: AU.q, placeholder: '搜尋對象名稱', act: 'au-q' }) + '</div>' +
        '<div class="toolbar">' + UI.seg('au-p', AU_P, P.preset, { label: '期間', act: 'au-preset' }) +
        (P.preset === 'custom' ? '<label class="sr-only" for="au-from">開始日期</label>' + input({ id: 'au-from', type: 'date', value: P.from, cls: 'input--date', error: err, attrs: { 'data-change': 'au-date', max: today() } }) + '<span class="muted">至</span><label class="sr-only" for="au-to">結束日期</label>' + input({ id: 'au-to', type: 'date', value: P.to, cls: 'input--date', error: err, attrs: { 'data-change': 'au-date', max: today() } }) : '') +
        '<span class="toolbar__grow"></span>' + ((AU.who || AU.act || AU.type || AU.q || P.preset !== 'all') ? btn('清除篩選', { variant: 'ghost', sm: true, act: 'au-clear' }) : '') + '</div>' +
        (err ? UI.notice({ kind: 'error', text: '結束日期要在開始日期之後。' }) : '') +
        '<div id="au-results">' + auTable() + '</div></div>';
    },
    acts: {
      'au-f'(el) { AU[el.id.replace('au-', '')] = el.value; AU.limit = 100; App.paint(true); },
      'au-q'(el) { AU.q = el.value; AU.limit = 100; App.patch('au-results', auTable()); },
      'au-preset'(el) { AU.P.preset = el.value; if (el.value === 'custom' && !AU.P.from) { AU.P.from = addDays(today(), -29); AU.P.to = today(); } AU.limit = 100; App.paint(true); },
      'au-date'() { AU.P.from = document.getElementById('au-from').value; AU.P.to = document.getElementById('au-to').value; App.paint(true); },
      'au-clear'() { AU.who = AU.act = AU.type = AU.q = ''; AU.P = { preset: 'all', from: '', to: '' }; AU.limit = 100; App.paint(true); },
      'au-more'() { AU.limit += 100; App.patch('au-results', auTable()); },
      'au-open'(el) { AU.open[el.dataset.id] = !AU.open[el.dataset.id]; App.patch('au-results', auTable()); const b = document.querySelector('[data-act="au-open"][data-id="' + el.dataset.id + '"]'); if (b) b.focus(); },
      'au-export'() {
        const list = auList(); if (!list.length) { UI.toast('沒有符合條件的紀錄可以匯出', { kind: 'error' }); return; }
        UI.downloadCsv('異動紀錄_' + today().replace(/-/g, '') + '.csv', [['時間', '操作者', '角色', '來源', '動作', '對象類型', '對象', '異動內容']].concat(list.map(e => [UI.fmtTime(e.at), e.by, e.role, e.src || '', e.action, e.type, e.target, e.changes.map(changeText).join('；')])));
        Store.log('匯出', '異動紀錄', 'audit', '異動紀錄', [{ label: '筆數', before: '', after: list.length + ' 筆' }]);
        App.patch('au-results', auTable()); UI.toast('已下載 ' + list.length + ' 筆異動紀錄');
      },
    },
  });

  /* =====================================================================
     統計（F10）：數字依期間與語言從示範基準逐日算出來
     ===================================================================== */
  const SP = { preset: '30', from: '', to: '', lang: 'all' };
  const EX_W = { perm: 0.55, zj: 0.3, asia: 0.15 };
  const rnd = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } const x = Math.sin(h) * 10000; return x - Math.floor(x); };
  function statsCalc() {
    const [a, b] = range(SP), days = dayList(a, b), langs = SP.lang === 'all' ? st().langs.map(l => l.k) : [SP.lang];
    const daily = days.map(d => { const o = { date: d, visits: 0, users: 0, plays: 0, done: 0, num: 0, sign: 0, stayW: 0, closed: false };
      langs.forEach(l => { const x = Store.statDay(d, l); o.closed = !!x.closed; ['visits', 'users', 'plays', 'done', 'num', 'sign'].forEach(k => { o[k] += x[k]; }); o.stayW += x.stay * x.visits; }); return o; });
    const sum = k => daily.reduce((n, d) => n + d[k], 0), T = { visits: sum('visits'), users: sum('users'), plays: sum('plays'), done: sum('done'), num: sum('num'), sign: sum('sign'), stayW: sum('stayW') };
    const byLang = st().langs.map(l => ({ name: l.n, n: days.reduce((n, d) => n + Store.statDay(d, l.k).visits, 0) }));
    /* 進入方式：每種方式先抽一個比重，再按比例分配使用人次，加總一定等於使用人次 */
    const raw = Store.A.stats.src.map(([k, label, w]) => ({ name: label, w: w * (0.92 + 0.16 * rnd(a + b + k)) })), rw = raw.reduce((n, x) => n + x.w, 0) || 1;
    const src = raw.map(x => ({ name: x.name, n: Math.floor(T.visits * x.w / rw), r: T.visits * x.w / rw % 1 }));
    let left = T.visits - src.reduce((n, x) => n + x.n, 0); src.slice().sort((x, y) => y.r - x.r).forEach(x => { if (left > 0) { x.n++; left--; } }); src.forEach(x => { delete x.r; });
    /* 內容：已上架、而且有中文音檔的語音導覽，依權重分配播放次數 */
    /* 只算上架之後的日子：第一次上架之前的期間是 0（示範資料的 pubAt 是空字串＝一開始就上架） */
    const since = rec => (rec.pubAt ? ymd(new Date(rec.pubAt)) : ''), after = (rec, k) => daily.reduce((n, d) => n + (d.date >= since(rec) ? d[k] : 0), 0);
    const gs = st().guides.filter(g => { const s = g.status === 'published' && Store.liveSnap(g); return s && s.kind === 'voice' && s.audio.zh; }), wsum = {};
    gs.forEach(g => { wsum[g.ex] = (wsum[g.ex] || 0) + 0.3 + rnd(g.id); });
    const exRows = Store.exhibitsVisible().filter(e => e.status === 'published').map(e => ({ name: e.feed.name, n: Math.round(after(e, 'visits') * (EX_W[e.id] || 0.08) * 1.6) }));
    const top = gs.map(g => { const share = (EX_W[g.ex] || 0.08) * (0.3 + rnd(g.id)) / (wsum[g.ex] || 1), plays = Math.round(after(g, 'plays') * share); return { g, plays, rate: 0.5 + 0.35 * rnd(g.id + 'r') }; }).filter(x => x.plays > 0).sort((x, y) => y.plays - x.plays).slice(0, 10);
    const inP = d => d >= a && d <= b;
    const rv = st().reviews.filter(r => inP(r.date.replace(/\//g, '-'))), fb = st().feedback.filter(f => inP(ymd(new Date(f.at))));
    const stars = [5, 4, 3, 2, 1].map(s => ({ name: s + ' 星', n: rv.filter(r => r.stars === s).length }));
    const fbt = st().feedbackTypes.map(t => ({ name: t, n: fb.filter(f => f.type === t).length }));
    return { a, b, days, daily, T, byLang, src, exRows, top, rv, fb, stars, fbt };
  }
  const pct = (x, y) => (y ? Math.round(x / y * 100) : 0) + '%';
  function chartSeries(daily) {
    if (daily.length <= 62) return { labels: daily.map(d => slash(d.date)), short: daily.map(d => +d.date.slice(5, 7) + '/' + +d.date.slice(8)), values: daily.map(d => d.visits), off: daily.map(d => d.closed), unit: '每日' };
    const weeks = []; daily.forEach((d, i) => { if (i % 7 === 0) weeks.push({ from: d.date, to: d.date, v: 0 }); const w = weeks[weeks.length - 1]; w.to = d.date; w.v += d.visits; });
    return { labels: weeks.map(w => slash(w.from) + ' – ' + slash(w.to)), short: weeks.map(w => +w.from.slice(5, 7) + '/' + +w.from.slice(8)), values: weeks.map(w => w.v), off: weeks.map(() => false), unit: '每週' };
  }
  App.page('stats', {
    route: /^stats$/, nav: 'stats',
    render() {
      const err = rangeErr(SP);
      const langSel = select({ id: 'sp-lang', label: '語言', value: SP.lang, act: 'sp-lang', options: [['all', '全部語言']].concat(st().langs.map(l => [l.k, l.n])) });
      const head = listHead('系統管理', '統計', btn('列印', { icon: 'printer', act: 'sp-print', disabled: !!err }) + btn('匯出 CSV', { variant: 'primary', icon: 'download', act: 'sp-csv', disabled: !!err }));
      if (err) return '<div class="page">' + head + periodBar(SP, 'sp', langSel) + '</div>';
      const C = statsCalc(), T = C.T, ln = SP.lang === 'all' ? '全部語言' : st().langs.find(l => l.k === SP.lang).n, S = chartSeries(C.daily), ga = st().conf.ga4;
      const open = C.daily.filter(d => !d.closed).length;
      return '<div class="page">' + head + periodBar(SP, 'sp', langSel) +
        '<p class="print-only strong">臺史博導覽系統使用統計・' + slash(C.a) + ' – ' + slash(C.b) + '・' + esc(ln) + '・列印時間 ' + UI.fmtTime(new Date().toISOString()) + '</p>' +
        '<h2 class="sr-only">使用</h2><div class="stats">' + UI.stat('使用人次', UI.fmtN(T.visits), open + ' 個開館日・平均每天 ' + UI.fmtN(open ? T.visits / open : 0)) + UI.stat('不重複使用者', UI.fmtN(T.users), '') +
        UI.stat('平均使用時間', (T.visits ? Math.round(T.stayW / T.visits) : 0) + ' 分鐘', '') + UI.stat('導覽播放', UI.fmtN(T.plays), '每人次 ' + (T.visits ? (T.plays / T.visits).toFixed(1) : '0') + ' 則') +
        UI.stat('完聽率', pct(T.done, T.plays), '播放到最後的比例') + UI.stat('輸入三位數編號', UI.fmtN(T.num), '') + UI.stat('手語影片播放', UI.fmtN(T.sign), '') + '</div>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">' + S.unit + '使用人次</h2><span class="card__meta">' + esc(ln) + '・週一休館</span></div><div class="card__body">' +
        UI.colChart({ title: S.unit + '使用人次，' + slash(C.a) + ' 到 ' + slash(C.b), labels: S.labels, short: S.short, values: S.values, off: S.off }) + '</div></section>' +
        '<div class="split mt-4"><section class="card"><div class="card__head"><h2 class="card__title">語言</h2><span class="card__meta">使用人次</span></div><div class="card__body">' +
        (SP.lang === 'all' ? UI.barList(C.byLang) : '<p class="muted">目前只看 ' + esc(ln) + '。選「全部語言」可以比較各語言。</p>') + '</div></section>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">進入方式</h2><span class="card__meta">使用人次</span></div><div class="card__body">' + UI.barList(C.src) + '</div></section></div>' +
        '<h2 class="sr-only">內容瀏覽與導覽使用</h2><div class="split mt-4"><section class="card"><div class="card__head"><h2 class="card__title">展覽瀏覽</h2><span class="card__meta">開啟展覽頁的次數</span></div><div class="card__body">' + UI.barList(C.exRows, { gold: true }) + '</div></section>' +
        '<section class="card"><div class="card__head"><h2 class="card__title">回饋</h2><span class="card__meta">不分語言・' + C.rv.length + ' 筆評分、' + C.fb.length + ' 則意見回饋</span></div><div class="card__body">' +
        (C.rv.length || C.fb.length ? (C.rv.length ? '<p class="field__label">評分星等</p><div class="mt-2">' + UI.barList(C.stars, { gold: true }) + '</div>' : '') + (C.fb.length ? '<p class="field__label mt-4">意見回饋類型</p><div class="mt-2">' + UI.barList(C.fbt) + '</div>' : '') : '<p class="muted">這段期間沒有評分與意見回饋。</p>') + '</div></section></div>' +
        '<section class="card mt-4"><div class="card__head"><h2 class="card__title">播放最多的導覽內容</h2><span class="card__meta">前 10 則・' + esc(ln) + '</span></div><div class="card__body card__body--flush"><div class="tablewrap"><table class="table"><caption class="sr-only">播放最多的導覽內容</caption><thead><tr><th scope="col">名次</th><th scope="col" class="table__grow">導覽內容</th><th scope="col">播放</th><th scope="col">完聽率</th></tr></thead><tbody>' +
        C.top.map((x, i) => '<tr><td class="table__num">' + (i + 1) + '</td><td>' + (App.canSee('exhibits') ? '<a class="table__name" href="#/guides/' + x.g.id + '">' + esc(Store.guideName(x.g)) + '</a>' : '<span class="table__name">' + esc(Store.guideName(x.g)) + '</span>') + '<p class="table__sub">' + esc(Store.exhibit(x.g.ex).feed.name + (Store.cur(x.g).no ? '・' + Store.cur(x.g).no : '')) + '</p></td><td class="table__num">' + UI.fmtN(x.plays) + '</td><td class="table__num">' + Math.round(x.rate * 100) + '%</td></tr>').join('') +
        '</tbody></table></div></div><div class="card__foot">' + (ga.on ? '資料來源：GA4（' + esc(ga.id) + '）・每天 06:00 更新' : 'GA4 串接已關閉，數字停在關閉前。到「外部介接與 API 金鑰」打開。') + '</div></section></div>';
    },
    acts: Object.assign(periodActs(SP, 'sp'), {
      'sp-lang'(el) { SP.lang = el.value; App.paint(true); },
      'sp-print'() { window.print(); },
      'sp-csv'() {
        const C = statsCalc(), ln = SP.lang === 'all' ? '全部語言' : st().langs.find(l => l.k === SP.lang).n;
        const rows = [['期間', slash(C.a) + ' – ' + slash(C.b)], ['語言', ln], [], ['日期', '使用人次', '不重複使用者', '導覽播放', '聽完', '輸入編號', '手語影片播放', '備註']]
          .concat(C.daily.map(d => [slash(d.date), d.visits, d.users, d.plays, d.done, d.num, d.sign, d.closed ? '休館' : '']))
          .concat([['合計', C.T.visits, C.T.users, C.T.plays, C.T.done, C.T.num, C.T.sign, ''], [], ['名次', '導覽內容', '展覽', '播放', '完聽率']])
          .concat(C.top.map((x, i) => [i + 1, Store.guideName(x.g), Store.exhibit(x.g.ex).feed.name, x.plays, Math.round(x.rate * 100) + '%']))
          .concat([[], ['語言', '使用人次']]).concat(SP.lang === 'all' ? C.byLang.map(x => [x.name, x.n]) : [[ln, C.T.visits]])
          .concat([[], ['進入方式', '使用人次']]).concat(C.src.map(x => [x.name, x.n]))
          .concat([[], ['展覽', '開啟展覽頁次數']]).concat(C.exRows.map(x => [x.name, x.n]))
          .concat([[], ['評分星等', '筆數']]).concat(C.stars.map(x => [x.name, x.n]))
          .concat([[], ['意見回饋類型', '則數']]).concat(C.fbt.map(x => [x.name, x.n]));
        UI.downloadCsv('統計_' + C.a + '_' + C.b + '_' + ln + '.csv', rows);
        Store.log('匯出', '統計', 'stats', '統計', [{ label: '期間', before: '', after: slash(C.a) + ' – ' + slash(C.b) }, { label: '語言', before: '', after: ln }]);
        UI.toast('已下載統計 CSV（' + C.days.length + ' 天）');
      },
    }),
  });
})();
