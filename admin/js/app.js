/* 外框：路由、側欄、頂列、使用者選單、前臺預覽。各頁面用 App.page() 註冊自己。 */
(function () {
  'use strict';
  const { esc, icon, btn } = UI;
  const SITE = '臺史博導覽後臺';
  const FRONT = '../b/index.html';

  /* 側欄：只放列表與設定頁；編輯頁從列表進入 */
  const NAV = [
    { id: 'todo', label: '待處理', icon: 'inbox' },
    { group: '首頁與進站', icon: 'home', items: [['home', '首頁管理'], ['hours', '開放時間與休館日'], ['pre', '參觀前先聽'], ['events', '今日活動'], ['faq', '常見問題'], ['qr', 'QR Code 與連結']] },
    { group: '展覽與導覽內容', icon: 'layers', items: [['exhibits', '展覽列表'], ['signs', '手語影片'], ['routes', '主題路線']] },
    { group: '地圖與點位', icon: 'map', items: [['maps', '樓層底圖與展室'], ['pins', '導覽點位'], ['places', '設施點位'], ['paths', '路徑'], ['site', '園區與離館交通']] },
    { group: '會員與回饋', icon: 'message', items: [['members', '會員'], ['reviews', '展覽評分'], ['feedback', '意見回饋']] },
    { group: '全站設定', icon: 'sliders', items: [['i18n', '介面語言與翻譯'], ['offline', '離線預載'], ['privacy', '隱私權政策與個資聲明'], ['api', '外部介接與 API 金鑰']] },
    { group: 'AI 知識庫', icon: 'sparkles', items: [['ai', 'AI 知識庫設定'], ['usage', 'AI 與翻譯使用量']] },
    { group: '系統管理', icon: 'shield', items: [['accounts', '帳號與權限'], ['audit', '異動紀錄'], ['stats', '統計']] },
  ];
  const LOGIN = ['login', '後臺登入'];
  /* 各身分看不到的頁面（其餘都看得到）。檢視者只有統計、使用量、評分、回饋、會員，而且都是唯讀 */
  const HIDDEN = {
    admin: [],
    manager: ['i18n', 'offline', 'privacy', 'api', 'accounts', 'audit'],
    editor: ['home', 'hours', 'pre', 'events', 'faq', 'qr', 'maps', 'places', 'paths', 'site', 'members', 'reviews', 'feedback', 'i18n', 'offline', 'privacy', 'api', 'ai', 'usage', 'accounts', 'audit', 'stats'],
    viewer: ['todo', 'home', 'hours', 'pre', 'events', 'faq', 'qr', 'exhibits', 'signs', 'routes', 'maps', 'pins', 'places', 'paths', 'site', 'i18n', 'offline', 'privacy', 'api', 'ai', 'accounts', 'audit'],
  };
  const canSee = id => id === 'login' || !HIDDEN[Store.role()].includes(id);
  /* 登入後的第一頁：看不到待處理的身分先到統計 */
  const home = () => (canSee('todo') ? 'todo' : 'stats');
  const navLabel = id => { if (id === 'todo') return '待處理'; if (id === 'login') return LOGIN[1]; for (const g of NAV) for (const it of g.items || []) if (it[0] === id) return it[1]; return ''; };
  const navGroup = id => (NAV.find(g => (g.items || []).some(it => it[0] === id)) || {}).group || '';

  const pages = {};         /* id → {nav, title(ctx), render(ctx), acts, onField, files, dirty, leave, preview, reveal} */
  const routes = [];        /* [{re, id}] */
  let ctx = { id: 'todo', params: [], query: {} }, curHash = '', bypass = false, denied = false;

  function page(id, def) { pages[id] = def; if (def.route) routes.push({ re: def.route, id }); }
  function parse(hash) {
    const [path, qs] = (hash.replace(/^#\/?/, '') || home()).split('?');
    const query = {}; new URLSearchParams(qs || '').forEach((v, k) => { query[k] = v; });
    for (const r of routes) { const m = path.match(r.re); if (m) return { id: r.id, params: m.slice(1).map(decodeURIComponent), query, path }; }
    return { id: path, params: [], query, path };
  }
  const go = (path, opt) => { if (opt && opt.force) bypass = true; if (opt && opt.replace) { history.replaceState(null, '', '#/' + path); onRoute(); } else location.hash = '#/' + path; };

  /* ---------- 外框 ---------- */
  function sideHTML() {
    const st = Store.state.ui, navId = (pages[ctx.id] && pages[ctx.id].nav) || ctx.id;
    const item = ([id, label], extra) => '<a class="nav__item" href="#/' + id + '"' + (navId === id ? ' aria-current="page"' : '') + '><span>' + esc(label) + '</span>' + (extra || '') + '</a>';
    let html = '', rail = '';
    NAV.forEach((g, gi) => {
      if (g.id) { if (!canSee(g.id)) return; html += '<a class="nav__item" href="#/' + g.id + '"' + (navId === g.id ? ' aria-current="page"' : '') + '>' + icon(g.icon) + '<span>' + esc(g.label) + '</span></a>'; rail += '<a class="nav__railbtn' + (navId === g.id ? ' is-on' : '') + '" href="#/' + g.id + '" aria-label="' + esc(g.label) + '" title="' + esc(g.label) + '">' + icon(g.icon) + '</a>'; return; }
      const its = g.items.filter(it => canSee(it[0])); if (!its.length) return;
      const open = !st.closed[g.group], on = its.some(it => it[0] === navId);
      html += '<button type="button" class="nav__group" aria-expanded="' + open + '" aria-controls="navg' + gi + '" data-act="nav-group" data-g="' + esc(g.group) + '"><span>' + esc(g.group) + '</span>' + icon('chevron-down', 'ic--sm') + '</button>' +
        '<div id="navg' + gi + '"' + (open ? '' : ' hidden') + '>' + its.map(it => item(it)).join('') + '</div>';
      rail += '<button type="button" class="nav__railbtn' + (on ? ' is-on' : '') + '" data-act="nav-rail" data-g="' + esc(g.group) + '" aria-label="' + esc(g.group) + '" title="' + esc(g.group) + '">' + icon(g.icon) + '</button>';
    });
    /* 最底：後臺登入（登入頁，網址可以分享給新同事） */
    return '<a class="side__brand" href="#/' + home() + '"><span class="side__mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>臺史博導覽後臺</span></a>' +
      '<nav class="side__scroll" aria-label="主選單">' + html + '<div class="nav__rail">' + rail + '</div></nav>' +
      '<div class="side__foot"><a class="nav__item" href="#/login" title="' + esc(LOGIN[1]) + '">' + icon('login') + '<span>' + esc(LOGIN[1]) + '</span></a></div>';
  }
  function topHTML() {
    const u = Store.me(), col = Store.state.ui.collapsed;
    return btn(col ? '展開選單' : '收合選單', { variant: 'ghost', icon: 'sidebar', iconOnly: true, act: 'side-toggle', attrs: { 'aria-expanded': !col } }) +
      '<span class="top__grow"></span>' + btn('教學短片', { variant: 'ghost', icon: 'video', act: 'tutorials', attrs: { 'aria-haspopup': 'dialog' } }) + btn('前臺預覽', { icon: 'eye', act: 'preview' }) +
      '<div class="row" id="usermenu-anchor"><button type="button" class="userbtn" id="userbtn" data-act="user-menu" aria-haspopup="menu" aria-expanded="false"><span class="avatar" aria-hidden="true">' + esc(u.name.slice(0, 1)) + '</span>' +
      '<span><span class="userbtn__name">' + esc(u.name) + '</span><br><span class="userbtn__role">' + esc(Store.ROLES[u.role].name) + '</span></span>' + icon('chevron-down', 'ic--sm') + '</button></div>';
  }
  /* 登入頁是獨立版面：沒有側欄與頂列 */
  let sideY = 0;
  /* follow＝換頁：側欄停在原本的捲動位置；目前頁面的項目不在畫面內時，才捲到看得見 */
  function paintShell(follow) {
    const bare = ctx.id === 'login', app = document.getElementById('app'), old = document.querySelector('.side__scroll'); if (old) sideY = old.scrollTop;
    app.classList.toggle('is-collapsed', !!Store.state.ui.collapsed && !bare); app.classList.toggle('is-bare', bare);
    document.getElementById('side').innerHTML = bare ? '' : sideHTML();
    const sc = document.querySelector('.side__scroll');
    if (sc) {
      sc.scrollTop = sideY;
      const on = follow && [...sc.querySelectorAll('[aria-current="page"],.nav__railbtn.is-on')].find(x => x.offsetParent);
      if (on) { const a = on.getBoundingClientRect(), b = sc.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) sc.scrollTop += a.top - b.top - (b.height - a.height) / 2; }
    }
    document.getElementById('top').innerHTML = bare ? '' : topHTML();
  }

  /* ---------- 頁面 ---------- */
  const homeBtn = () => '<a class="btn" href="#/' + home() + '">回到' + navLabel(home()) + '</a>';
  const noAccess = what => '<div class="page page--narrow"><div class="card">' + UI.empty({ kind: 'lock', icon: 'lock', title: '你沒有權限開啟' + (what || '這一頁'),
    desc: '目前的身分是「' + Store.ROLES[Store.role()].name + '」。需要使用這一頁，請洽系統管理員 ' + Store.adminContact() + ' 開通。', action: homeBtn() }) + '</div></div>';
  const comingSoon = id => '<div class="page"><div class="pagehead"><div class="pagehead__main">' + UI.crumb([{ label: navGroup(id) || SITE }, { label: navLabel(id) }].filter(c => c.label)) + '<h1>' + esc(navLabel(id)) + '</h1></div></div>' +
    '<div class="card">' + UI.empty({ icon: 'layers', title: '這一頁即將開放', desc: '可以先從展覽列表開始編輯導覽內容。', action: canSee('exhibits') ? '<a class="btn" href="#/exhibits">前往展覽列表</a>' : homeBtn() }) + '</div></div>';
  const notFound = () => '<div class="page page--narrow"><div class="card">' + UI.empty({ icon: 'search', title: '找不到這一頁', desc: '網址可能打錯了，或這筆資料已經被刪除。', action: canSee('exhibits') ? '<a class="btn" href="#/exhibits">前往展覽列表</a>' : homeBtn() }) + '</div></div>';

  function viewHTML() {
    const p = pages[ctx.id], navId = (p && p.nav) || ctx.id;
    denied = false;
    if (!p && !navLabel(ctx.id)) { document.title = '找不到這一頁 - ' + SITE; return notFound(); }
    if (!canSee(navId)) { denied = true; document.title = '沒有權限 - ' + SITE; return noAccess('「' + navLabel(navId) + '」'); }
    if (!p) { document.title = navLabel(ctx.id) + ' - ' + SITE; return comingSoon(ctx.id); }
    const html = p.render(ctx);
    document.title = (p.title ? p.title(ctx) : navLabel(navId)) + ' - ' + SITE;
    return html;
  }
  /* 重畫主區。keep＝保留捲動位置與焦點（同一頁內的狀態改變） */
  function paint(keep) {
    const view = document.getElementById('view'), a = document.activeElement, fid = keep && a && a.id, sel = fid && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null, y = window.scrollY;
    view.innerHTML = viewHTML();
    if (keep) { window.scrollTo(0, y); const el = fid && document.getElementById(fid); if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* 這種欄位不能設游標 */ } } }
    else { window.scrollTo(0, 0); }
  }
  /* 只重畫某一塊（輸入中不能整頁重畫，會掉焦點） */
  function patch(id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; }

  function onRoute() {
    let next = parse(location.hash); const cur = pages[ctx.id];
    /* 換頁（含上一頁、改網址）時，上一頁開著的對話框與抽屜都關掉 */
    if (curHash && location.hash !== curHash) UI.closeAll();
    /* 沒有登入：一律回到登入頁 */
    if (!Store.state.auth.session && next.id !== 'login') { history.replaceState(null, '', '#/login'); next = parse('#/login'); }
    if (!bypass && curHash && location.hash !== curHash && cur && cur.dirty && cur.dirty() && !denied) {
      const target = location.hash;
      history.replaceState(null, '', curHash);
      cur.leave(ok => { if (ok) { bypass = true; location.hash = target; } });
      return;
    }
    bypass = false;
    UI.stopAudio(); closeMenu();
    if (cur && cur.exit && (next.id !== ctx.id || next.path !== ctx.path)) cur.exit();
    ctx = next; curHash = location.hash; closeTutorials();
    if (pages[ctx.id] && pages[ctx.id].enter) pages[ctx.id].enter(ctx);
    paintShell(true); paint(false);
    const h1 = document.querySelector('#view h1'); if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    /* 從待處理點進來：?focus= 直接跳到要補的欄位 */
    if (ctx.query.focus && !denied) setTimeout(() => focusField(ctx.query.focus, ctx.query.lang), 50);
  }

  /* ---------- 使用者選單 ---------- */
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; const b = document.getElementById('userbtn'); if (b) b.setAttribute('aria-expanded', 'false'); } }
  function openMenu() {
    if (menuEl) return closeMenu();
    const b = document.getElementById('userbtn'), r = b.getBoundingClientRect(), me = Store.me();
    menuEl = document.createElement('div'); menuEl.className = 'menu'; menuEl.setAttribute('role', 'menu'); menuEl.setAttribute('aria-label', '使用者選單');
    menuEl.style.top = (r.bottom + window.scrollY + 6) + 'px'; menuEl.style.right = (document.documentElement.clientWidth - r.right) + 'px';
    menuEl.innerHTML = '<p class="menu__label">' + esc(me.name) + '・' + esc(Store.ROLES[me.role].name) + '</p>' +
      '<button type="button" class="menu__item" role="menuitem" data-act="demo-reset">' + icon('refresh') + '<span>重設示範資料</span></button>' +
      '<div class="menu__sep"></div><button type="button" class="menu__item" role="menuitem" data-act="logout">' + icon('login') + '<span>登出</span></button>';
    document.body.appendChild(menuEl); b.setAttribute('aria-expanded', 'true');
    menuEl.querySelector('.menu__item').focus();
    menuEl.addEventListener('keydown', e => {
      const its = [...menuEl.querySelectorAll('.menu__item')], i = its.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
      if (e.key === 'Escape' || e.key === 'Tab') { closeMenu(); b.focus(); }
    });
  }

  /* ---------- 前臺預覽 ---------- */
  /* 用 go= 開到對應的畫面，lang= 帶目前編輯的語言，pv= 告訴前臺要看哪一版（前臺照 front-preview.js 讀後臺的資料）。
     各頁的 preview() 可以帶 recs：[[內容, 展覽 id]]，其中一筆在那一版不存在，就說明原因，不開前臺；unsaved＝還沒存過；fixed＝這一頁的內容不會連動；note(mode)＝補充說明；times(mode)＝[[時間, 名稱]]，內容會隨時間變的頁面可以選要看幾點 */
  let pvMode = 'live';
  function openPreview() {
    const p = pages[ctx.id], pv = (p && p.preview && !denied && p.preview(ctx)) || {};
    const canDraft = Store.role() !== 'viewer', has = m => !pv.unsaved && (pv.recs || []).every(([r, ex]) => r && Store.viewSnap(r, ex, m));
    const ver = ((document.querySelector('script[src*="app.js?v="]') || {}).src || '').split('?v=')[1] || '';
    let at = 0, mode = canDraft ? pvMode : 'live'; if (canDraft && !has('live') && has('draft')) mode = 'draft';
    const urlOf = m => FRONT + '?pv=' + m + (ver ? '&v=' + ver : '') + '&' + (pv.go ? 'go=' + pv.go.split(':').map(encodeURIComponent).join(':') : 'skip=1') + (pv.times && pv.times(m)[at][0] ? '&now=' + pv.times(m)[at][0] : '') + '&lang=' + (pv.lang || 'zh');
    const ln = (Store.state.langs.find(l => l.k === (pv.lang || 'zh')) || {}).n;
    UI.dialog({ title: '前臺預覽', drawer: 'wide', flush: true,
      headExtra: '<a class="btn btn--ghost btn--sm" id="pv-open" href="' + urlOf(mode) + '" target="_blank" rel="noopener">' + icon('external') + '<span>開新分頁</span></a>',
      body: '<div class="preview">' + '<p class="strong">' + esc(pv.label || '首頁') + (pv.lang && pv.lang !== 'zh' ? '・' + esc(ln) : '') + '</p>' +
        (canDraft ? UI.seg('pv-mode', [['live', '已上線'], ['draft', '草稿']], mode, { label: '要看哪一版' }) : '') +
        (pv.times ? UI.seg('pv-time', pv.times(mode).map((x, i) => [i, x[1]]), 0, { label: '要看幾點的畫面' }) : '') +
        '<div class="preview__frame" id="pv-frame"></div><p class="small muted" id="pv-note" role="status"></p></div>',
      onMount(root) {
        const paint = () => {
          const ok = has(mode), open = root.querySelector('#pv-open');
          root.querySelector('#pv-frame').innerHTML = ok ? '<iframe title="前臺預覽" src="' + urlOf(mode) + '"></iframe>'
            : UI.empty({ icon: 'eye', title: pv.unsaved ? '還沒有存過草稿' : mode === 'live' ? '觀眾現在看不到這項內容' : '這項內容已經下架', desc: pv.unsaved ? '先按「存草稿」，再打開預覽。' : mode === 'live' ? '它還沒上架，或已經下架。' : '下架後沒有新的草稿。' });
          open.href = urlOf(mode); open.classList.toggle('hide', !ok);
          root.querySelector('#pv-note').textContent = !ok ? '' : (mode === 'live' ? '這是觀眾現在看到的版本，還沒上架的修改不會出現。' : '這是最近存的版本，還沒上架的部分觀眾看不到；還沒存的修改不會出現。' + (Store.role() === 'editor' ? '不是你負責的展覽，顯示已上線的版本。' : '')) + (pv.fixed ? pv.fixed + '目前不會跟著後臺更新。' : '') + (pv.note ? pv.note(mode) : '');
        };
        root.addEventListener('change', e => { if (e.target.name === 'pv-mode') { mode = pvMode = e.target.value; paint(); } if (e.target.name === 'pv-time') { at = +e.target.value; paint(); } });
        paint();
      } });
  }

  /* ---------- 教學短片：頂列入口，抽屜列出這個身分用得到的，和目前這一頁有關的排最前面 ---------- */
  let tutCtl = null;
  function closeTutorials() { if (tutCtl) { tutCtl.close(); tutCtl = null; } }
  function openTutorials() {
    const navId = (pages[ctx.id] && pages[ctx.id].nav) || ctx.id, here = t => t.pages.includes(ctx.id) || t.pages.includes(navId);
    const list = Store.A.tutorials.filter(t => t.pages.some(id => canSee((pages[id] && pages[id].nav) || id))).sort((a, b) => here(b) - here(a));
    const item = t => '<details class="howto"' + (here(t) ? ' open' : '') + '><summary class="howto__head">' + icon('video') + '<span class="howto__title">' + esc(t.title) + '</span>' + (here(t) ? UI.tag('這一頁', 'brand', null) : '') + '<span class="howto__dur">' + UI.fmtDur(t.dur) + '</span></summary>' +
      '<div class="howto__body"><p class="small muted">文字版步驟</p><ol class="steps">' + t.steps.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol></div></details>';
    const n = list.filter(here).length;
    tutCtl = UI.dialog({ title: '教學短片', drawer: true, flush: true, onClose() { tutCtl = null; },
      body: '<p class="howto__intro">' + (n ? '和這一頁有關的 ' + n + ' 支排在最前面。' : '全部 ' + list.length + ' 支，每支一到五分鐘。') + '</p>' + list.map(item).join('') });
  }

  /* ---------- 全站共用動作 ---------- */
  const acts = {
    'side-toggle'() { Store.setUi('collapsed', !Store.state.ui.collapsed); paintShell(); document.querySelector('[data-act="side-toggle"]').focus(); },
    'nav-group'(el) { const c = Store.state.ui.closed; c[el.dataset.g] = !c[el.dataset.g]; Store.setUi('closed', c); paintShell(); const b = [...document.querySelectorAll('.nav__group')].find(x => x.dataset.g === el.dataset.g); if (b) b.focus(); },
    'nav-rail'(el) { const c = Store.state.ui.closed; c[el.dataset.g] = false; Store.setUi('closed', c); Store.setUi('collapsed', false); paintShell(); const b = [...document.querySelectorAll('.nav__group')].find(x => x.dataset.g === el.dataset.g); if (b) b.focus(); },
    'user-menu'() { openMenu(); },
    async 'demo-reset'() {
      closeMenu();
      const ok = await UI.confirm({ title: '重設示範資料？', body: '<p>所有修改、上傳的檔案、版本與異動紀錄都會清掉，回到一開始的狀態。</p>', ok: '重設', danger: true });
      if (!ok) return;
      Store.reset(); bypass = true;
      if (location.hash === '#/' + home()) onRoute(); else location.hash = '#/' + home();
      UI.toast('示範資料已重設');
    },
    preview() { openPreview(); },
    tutorials() { openTutorials(); },
    logout() {
      closeMenu();
      const cur = pages[ctx.id], out = () => { Store.logout(); bypass = true; location.hash = '#/login'; UI.toast('已登出'); };
      if (cur && cur.dirty && cur.dirty() && !denied) cur.leave(ok => { if (ok) out(); }); else out();
    },
    skip() { document.getElementById('view').focus(); },
    'focus-field'(el) { focusField(el.dataset.field, el.dataset.lang); },
  };
  function focusField(id, lang) {
    const p = pages[ctx.id]; if (p && p.reveal) p.reveal(id, lang);
    const el = id && document.getElementById(id); if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    const f = el.matches('input,textarea,select,button,[tabindex]') ? el : el.querySelector('input,textarea,select,button'); if (f) f.focus({ preventScroll: true });
  }

  /* ---------- 事件委派 ---------- */
  const pageDef = () => (denied ? null : pages[ctx.id]);
  document.addEventListener('click', e => {
    if (menuEl && !e.target.closest('.menu') && !e.target.closest('#userbtn')) closeMenu();
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    const a = el.dataset.act, p = pageDef();
    if (p && p.acts && p.acts[a]) return p.acts[a](el, e);
    if (acts[a]) return acts[a](el, e);
  });
  document.addEventListener('input', e => {
    const el = e.target, p = pageDef(); if (!p || el.closest('.scrim')) return;
    if (el.dataset.f && p.onField) p.onField(el.dataset.f, el.type === 'checkbox' ? el.checked : el.value, el);
    if (el.dataset.input && p.acts[el.dataset.input]) p.acts[el.dataset.input](el, e);
  });
  document.addEventListener('change', e => {
    const el = e.target, p = pageDef(); if (!p || el.closest('.scrim')) return;
    if (el.dataset.file) { const f = el.files && el.files[0]; el.value = ''; if (f && p.files && p.files[el.dataset.file]) p.files[el.dataset.file](f, el); return; }
    if (el.dataset.change && p.acts[el.dataset.change]) p.acts[el.dataset.change](el, e);
  });
  window.addEventListener('hashchange', onRoute);
  /* 上傳過的檔案從 IndexedDB 讀回來之後，重畫一次讓預覽與試聽出現（對話框開著就不動） */
  window.addEventListener('store-files', () => { if (Store.state.auth.session && !UI.openCount()) paint(true); });
  /* 重新整理或關閉分頁：有未儲存的修改時，交給瀏覽器跳出確認 */
  window.addEventListener('beforeunload', e => {
    const cur = pages[ctx.id]; if (bypass || denied || !cur || !cur.dirty || !cur.dirty()) return;
    e.preventDefault(); e.returnValue = '';
  });

  window.App = { page, go, paint, patch, focusField, canSee, home, noAccess, navLabel, SITE, shell: () => paintShell(),
    start() { if (!location.hash) history.replaceState(null, '', '#/' + home()); onRoute(); },
    get ctx() { return ctx; },
    setDenied(v) { denied = v; } };
})();
