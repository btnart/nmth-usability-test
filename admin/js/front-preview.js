/* 前臺預覽：讓後臺打開的前臺頁面照後臺目前的資料顯示。
   只有網址帶 ?pv=live（已上線）或 ?pv=draft（草稿）時，前臺才會載入這支程式；直接打開前臺完全不會用到。
   資料直接讀後臺存在同一個瀏覽器裡的內容（store.js），看得到什麼照後臺登入的身分判斷，改網址參數不會多看到東西。
   原則：後臺沒改過的欄位，前臺維持原本的資料；只有改過、新增、下架的才蓋上去。
   沒有連動的：樓層底圖、設施、路徑、園區、翻譯、隱私權（後臺預覽會寫明）。 */
(function () {
  'use strict';
  const MODE = new URLSearchParams(location.search).get('pv') === 'draft' ? 'draft' : 'live';

  /* 預覽只看不寫：後臺的存檔只讀；前臺自己的收藏、筆記、續聽記在這一頁的記憶體，不和觀眾用的前臺混在一起 */
  const mem = new Map([['nmth.howtoOff', '1']]), P = Storage.prototype, realGet = P.getItem;
  P.getItem = function (k) { return mem.has(k) ? mem.get(k) : /^nmth-admin-state/.test(k) ? realGet.call(this, k) : null; };
  P.setItem = function (k, v) { mem.set(k, String(v)); };
  P.removeItem = function (k) { mem.delete(k); };

  const TRK = { zh: '中文', tw: '臺灣台語', hak: '客語', en: '英文', ja: '日文', ko: '韓文' }, FOREIGN = ['en', 'ja', 'ko'];
  const BLANK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#E8E4DE"/><text x="200" y="156" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#5F5F5F">還沒有圖片</text></svg>');
  const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const lines = t => String(t || '').split('\n').filter(x => x.trim()).map(esc);
  const path = f => { const s = window.Store.fileSrc(f); return s ? s.replace(/^\.\.\/b\/assets-b\//, '') : ''; };
  const pic = f => path(f) || BLANK;
  const fill = (arr, list) => arr.splice(0, arr.length, ...list);
  const hideKey = (o, k, hide) => { if (o[k]) Object.defineProperty(o, k, { enumerable: !hide, configurable: true }); };

  let base = null, signs = {}, signAt = {}, homeSnap = null, homeSeed = null;

  /* 前臺原本的資料先留一份；圖片、音檔讀回來後會重套一次，每次都從原本的開始 */
  function keep() {
    const own = o => Object.getOwnPropertyDescriptors(o);
    base = { items: Object.assign({}, ITEMS), ex: Object.fromEntries(Object.keys(EXHIBITIONS).map(k => [k, own(EXHIBITIONS[k])])), exKeys: Object.keys(EXHIBITIONS),
      rt: Object.fromEntries(Object.keys(ROUTES).map(k => [k, own(ROUTES[k])])), pins: JSON.parse(JSON.stringify(PINS)), units: PERM_UNITS.slice(), homeRt: HOME_RT.slice(),
      themes: THEMES.slice(), rooms: [ROOMS4, EXLEAD, EX4_ENT, EX4_C, ENTRY4].map(o => Object.assign({}, o)), places: Object.fromEntries(['1F', '2F', '4F'].map(f => [f, PLACES[f].slice()])), entry: Object.assign({}, ENTRY), scrMap: SCREENS.map, exFind: window.exFind, exFindSheet: window.exFindSheet, exFocus: window.exFocus, fxPickFocus: window.fxPickFocus, startNav: window.startNav, fxCards: window.fxCards, fxHead: window.fxHead, fxPickCard: window.fxPickCard, room4: S.room4, exLines: window.exLines, goSign: window.goSign, scrHome: window.scrHome, exVoice: window.exVoice, scrEx: window.scrEx, landing: SCREENS.landing,
      faq: FAQ_QA.slice(), evGo: Object.assign({}, EV_GO), goEv: window.evGo, evSheet: window.eventSheet, holiday: window.isHoliday, summer: window.isSummer, leave: window.leaveFrom, plan: window.planSvg };
  }
  function restore() {
    Object.keys(ITEMS).forEach(k => { if (!base.items[k]) delete ITEMS[k]; }); Object.assign(ITEMS, base.items);
    Object.keys(ITEMS).forEach(k => { delete ITEMS[k]._lv; });
    Object.getOwnPropertyNames(EXHIBITIONS).forEach(k => { delete EXHIBITIONS[k]; });
    Object.keys(ROUTES).forEach(k => { if (!base.rt[k]) delete ROUTES[k]; else ROUTES[k] = Object.defineProperties({}, base.rt[k]); });
    Object.keys(base.pins).forEach(f => { PINS[f] = Object.assign({}, base.pins[f]); });
    fill(PERM_UNITS, base.units); fill(HOME_RT, base.homeRt); fill(THEMES, base.themes);
    [ROOMS4, EXLEAD, EX4_ENT, EX4_C, ENTRY4].forEach((o, i) => { Object.getOwnPropertyNames(o).forEach(k => { delete o[k]; }); Object.assign(o, base.rooms[i]); });
    Object.keys(base.places).forEach(f => fill(PLACES[f], base.places[f])); Object.keys(ENTRY).forEach(f => { delete ENTRY[f]; }); Object.assign(ENTRY, base.entry);
    fill(FAQ_QA, base.faq); Object.keys(EV_GO).forEach(k => { delete EV_GO[k]; }); Object.assign(EV_GO, base.evGo);
  }
  const patch = (id, o) => { const x = Object.defineProperties({}, Object.getOwnPropertyDescriptors(ITEMS[id])); delete x._lv; ITEMS[id] = Object.assign(x, o); return ITEMS[id]; };
  function setPin(id, pin) {
    Object.keys(PINS).forEach(f => { delete PINS[f][id]; });
    if (pin && PINS[pin.floor]) PINS[pin.floor][id] = [pin.x, pin.y];
  }

  /* ---------- 導覽內容 ---------- */
  /* s＝要顯示的版本，o＝示範資料原本的版本（後臺新增的沒有） */
  function guideItem(id, s, o) {
    const ch = (...k) => !o || k.some(f => !same(s[f], o[f])), S0 = window.Store;
    if (o && !ch('name', 'text', 'desc', 'tr', 'kind', 'no', 'floor', 'zone', 'img', 'more', 'audio', 'trackText', 'maint', 'pin')) return;
    if (!o) ITEMS[id] = { n: '', no: '', unit: '', d: 60, tonly: true, voice: false };
    const x = patch(id, {});
    if (ch('name')) x.n = esc(s.name.zh.trim() || '未命名的導覽內容');
    /* 介紹＝另外寫的介紹文字，沒有就用逐字稿 */
    const descNew = s.kind === 'voice' && ch('desc'), intro = l => (s.kind === 'voice' && S0.descOf(s, l)) || s.text[l];
    if (ch('text', 'desc', 'kind')) x.txt = esc(intro('zh'));
    if (ch('no')) x.no = s.no || '';
    if (ch('floor')) x.fl = s.floor;
    if (ch('zone')) x.zone = esc(s.zone);
    if (ch('img', 'more')) { x.img = pic(s.img); x.imgs = [x.img].concat((s.more || []).filter(m => m.img).map(m => pic(m.img))); }
    if (ch('maint')) x.maint = s.maint.on ? esc(s.maint.note || '維護中') : undefined;
    if (ch('pin')) { setPin(id, s.pin); x.pinTBD = !s.pin || !!s.pin.tbd; }
    if (ch('name', 'text', 'desc', 'tr')) {
      /* 外文：有內容才蓋上；審核過的不標「AI 翻譯」，其餘照後臺的說明標示 */
      const old = x.i18n || {}, ok = {}; x.i18n = {};
      FOREIGN.forEach(l => {
        const n = (s.name[l] || '').trim(), t = (intro(l) || '').trim(); if (!n && !t) return;
        x.i18n[l] = {}; if (n) x.i18n[l].n = esc(n); if (t) x.i18n[l].txt = esc(t);
        if (o && old[l] && old[l].tx && s.text[l] === o.text[l] && s.name[l] === o.name[l]) x.i18n[l].tx = old[l].tx;
        const st = S0.trState(s, l); ok[l] = st === 'reviewed' || (st === 'stale' && s.tr[l].s === 'reviewed');
      });
      Object.defineProperty(x, 'i18nAI', { configurable: true, enumerable: true, get: () => !ok[S.lang] });
    }
    if (ch('kind', 'audio')) {
      const tr = s.kind === 'voice' ? Object.keys(TRK).filter(k => s.audio[k]) : [];
      x.tracks = tr.map(k => TRK[k]); x.audio = {}; x.dur = {}; x.voice = tr.length > 0;
      tr.forEach(k => { x.audio[TRK[k]] = path(s.audio[k]) || 'data:,'; x.dur[TRK[k]] = s.audio[k].dur || 0; });
      if (x.voice) { delete x.tonly; x.d = x.dur[x.tracks[0]] || 60; } else if (!x.sign) x.tonly = true;
    }
    if (!x.voice && !x.audio && !x.sign && ch('text', 'kind') || ch('kind', 'audio') && !x.voice && !x.sign) x.d = gDur(s.text.zh);
    if (s.kind === 'voice' && ch('text', 'desc', 'trackText', 'audio', 'kind')) {
      /* 逐字稿：後臺填什麼就顯示什麼。沒改過的音軌留著原本的 */
      const T = Object.assign({}, x.txT);
      Object.keys(TRK).forEach(k => {
        const ui = k === 'zh' || FOREIGN.includes(k), now = ui ? s.text[k] : s.trackText[k], was = o && (ui ? o.text[k] : o.trackText[k]);
        if (!s.audio[k]) { delete T[TRK[k]]; return; }
        if (o && same(now, was) && same(o.audio[k] && 1, 1) && o.kind === s.kind && (!descNew || T[TRK[k]] || (x.i18n && x.i18n[k] && x.i18n[k].tx))) return;
        T[TRK[k]] = (now || '').trim() ? lines(now) : ['（這個語言還沒有逐字稿）'];
      });
      x.txT = T;
    }
  }

  /* ---------- 手語影片 ---------- */
  /* 沒改過的沿用前臺原本的那一則；改過或新增的自成一則，名稱用影片自己的標題 */
  function buildSigns(okEx, guideShown) {
    const St = window.Store, seedOf = {}; window.SEED.signs.forEach(s => { seedOf[s.id] = s; });
    signs = {}; signAt = {};
    const byGuide = {}, ids = (St.viewSnap(St.doc('signs'), '', MODE) || St.docLive('signs')).ids;
    St.itemsOf('signs', ids).forEach(rec => {
      const s = St.viewSnap(rec, St.cur(rec).ex, MODE); if (!s) return;
      const sd = seedOf[rec.id], o = sd && rec.versions[0].snap, g0 = sd && sd.guides[0], num = rec.id.replace(/^sv/, '');
      let id = sd ? (g0 || 'sg' + num) : rec.id;
      const keepG = !g0 || (guideShown[g0] && ITEMS[g0] === base.items[g0]);
      if (!(sd && same(s, o) && keepG)) {
        id = sd ? 'sg' + num : rec.id;
        const units = okEx[s.ex] ? okEx[s.ex].units : [], u = units.find(q => q.id === s.unit), g = s.guides.map(k => ITEMS[k]).find(Boolean), file = s.src.kind === 'file';
        ITEMS[id] = { n: esc(s.title || '未命名的手語影片'), no: '', unit: u ? esc(u.name) : '', zone: u ? esc(u.name.replace(/^.、/, '')) : '', fl: (s.pin && s.pin.floor) || (EXHIBITIONS[s.ex] || {}).fl || '2F', voice: false, lv: 2, sign: true,
          sv: (file && path(/^media:/.test(s.src.url) ? { mid: s.src.url.slice(6) } : { src: s.src.url })) || 'data:,', sp: pic(s.poster), d: s.dur || 60,
          txt: g ? g.txt || '' : '', img: g ? g.img : pic(s.poster), pinTBD: !s.pin || !!s.pin.tbd };
        setPin(id, s.pin);
      }
      (signs[s.ex] = signs[s.ex] || []).push(id); signAt[num] = id; signAt[rec.id] = id;
      s.guides.forEach(k => { if (!byGuide[k]) byGuide[k] = { rec, s, o }; });
    });
    /* 導覽上的手語影片：影片換了、下架了，導覽跟著換 */
    Object.keys(guideShown).forEach(k => {
      const x = ITEMS[k], b = byGuide[k]; if (!x) return;
      if (!b) { if (x.sign) { patch(k, {}); const y = ITEMS[k]; delete y.sign; delete y.sv; delete y.sp; if (!y.voice) { y.tonly = true; y.d = gDur(y.txt); } } return; }
      if (x.sign && b.o && same(b.s.src, b.o.src) && same(b.s.dur, b.o.dur) && same(b.s.poster, b.o.poster)) return;
      if (x.voice) return;
      const v = ITEMS[signAt[b.rec.id]]; patch(k, { sign: true, sv: v.sv, sp: v.sp, d: v.d }); delete ITEMS[k].tonly;
    });
  }

  /* ---------- 展覽、單元、導覽順序 ---------- */
  function buildExhibits() {
    const St = window.Store, okEx = {}, shown = {}, list = St.state.exhibits.slice().sort((a, b) => a.order - b.order), [FR, FR0] = docOf('floors');
    list.forEach(e => {
      const s = St.viewSnap(e, e.id, MODE), o = base.ex[e.id] && e.versions[0].snap, draft = MODE === 'draft' && St.canDraft(e.id);
      if (!s && !base.ex[e.id]) return;
      const units = (draft && s && s.units) || e.units, loose = (draft && s && s.loose != null ? s.loose : e.loose) || 0, ord = (draft && s && s.order) || {}, moved = (draft && s && s.unitOf) || {};
      const x = Object.defineProperties({}, base.ex[e.id] || {});
      if (!base.ex[e.id]) {
        const f = e.feed, place = f.floor + ' ' + f.room;
        Object.assign(x, { n: esc(f.name), date: esc(f.date), type: f.type, fl: f.floor, intro: esc(f.intro), theme: 2, items: [] });
        Object.defineProperty(x, 'meta', { configurable: true, enumerable: true, get() { const l = guideIds(e.id); return [l.length + ' 個導覽點・約 ' + Math.round(l.reduce((n, id) => n + (ITEMS[id] || { d: 0 }).d, 0) / 60) + ' 分鐘', esc(place)]; } });
      }
      if (s && (!o || !same(s.hero, o.hero))) x.hero = pic(s.hero || s.card);
      if (s && (!o || !same(s.card, o.card) || !same(s.hero, o.hero))) x.card = pic(s.card || s.hero);   /* 沒有橫式圖：卡片跟著主圖 */
      EXHIBITIONS[e.id] = x;
      if (s) okEx[e.id] = { units };
      if (e.id === 'perm') fill(PERM_UNITS, units.map(u => esc(u.name)));
      const top = [], grp = Object.fromEntries(units.map(u => [u.id, []])), none = [];
      St.guidesOf(e.id).map(g => [ord[g.id] != null ? ord[g.id] : g.order, g]).sort((a, b) => a[0] - b[0]).forEach(([, g]) => {
        const gs = s && St.viewSnap(g, e.id, MODE), seeded = !!base.items[g.id];
        if (!gs) { if (seeded) { patch(g.id, { no: '' }); setPin(g.id, null); } return; }
        /* 樓層、展區留空的換成展覽現在的展區；示範資料用原本的展區比對，沒換過就不動前臺 */
        const v0 = seeded && g.versions[0].snap;
        guideItem(g.id, Object.assign({}, gs, St.guidePlace(e.id, gs, s, FR.rooms)), v0 && Object.assign({}, v0, St.guidePlace(e.id, v0, e.versions[0].snap, FR0.rooms)));
        shown[g.id] = e.id;
        const u = units.find(q => q.id === (draft ? St.placeOf(g, moved) : gs.unit)), nm = u ? esc(u.name) : '', y = ITEMS[g.id];
        if (y.unit !== undefined || u) { if ((y.unit || '') !== nm) patch(g.id, { unit: nm }); }
        if (ITEMS[g.id].lv == null && !seeded && (u || e.id === 'perm')) patch(g.id, { lv: 2 });
        (g.role === 'overview' ? top : u ? grp[u.id] : none).push(g.id);
      });
      const seq = units.map(u => grp[u.id]); seq.splice(Math.max(0, Math.min(seq.length, loose)), 0, none);
      const ids = top.concat(...seq);
      if (e.id === 'perm') x.guide = ids; else x.items = ids;
    });
    base.exKeys.filter(k => !EXHIBITIONS[k]).forEach(k => { EXHIBITIONS[k] = Object.defineProperties({}, base.ex[k]); });
    list.forEach(e => { if (!okEx[e.id]) { hideKey(EXHIBITIONS, e.id, true); } });
    const on = list.filter(e => okEx[e.id]).map(e => e.id);
    fill(HOME_EX, on); fill(EXF_LIST, on);
    if (S.heard.perm) S.heard.perm = new Set([...S.heard.perm].filter(id => shown[id]));
    return { okEx, shown };
  }

  /* ---------- 主題路線與站點 ---------- */
  function buildRoutes(shown) {
    const St = window.Store, seedStop = {}, seen = {}, dict = (zh, m, was) => FOREIGN.forEach(l => { const t = (m[l] || '').trim(); if (!t || t === (was || {})[l]) return; const k = esc(zh), v = esc(t); if (l === 'en') { T_EN[k] = v; EN[k] = v; } else { I18N[l][k] = v; delete I18N_VAL[l]; } });
    window.SEED.stops.forEach(x => { seedStop[x.id] = x; });
    const ids = (St.viewSnap(St.doc('routes'), '', MODE) || St.docLive('routes')).ids, vis = [];
    St.itemsOf('routes', ids).forEach(rec => {
      const s = St.viewSnap(rec, 'perm', MODE); if (!s) return;
      const o = base.rt[rec.id] && rec.versions[0].snap, r = ROUTES[rec.id] || (ROUTES[rec.id] = {}), ch = f => !o || !same(s[f], o[f]);
      if (ch('name')) { r.n = esc(s.name.zh || '未命名的路線'); dict(s.name.zh, s.name); }
      if (ch('text')) { r.desc = esc(s.text.zh); dict(s.text.zh, s.text); }
      if (ch('intro')) { r.intro = esc(s.intro.zh); dict(s.intro.zh, s.intro); }
      if (ch('card')) r.card = pic(s.card);
      const list = s.stops.map(x => x.id).filter(id => St.stop(id) || (s.stopData || {})[id]);
      if (!o || !same(list, o.stops.map(x => x.id))) { r.list = list; r.stations = list.length; }
      if (!o || ch('place') || ch('stops')) { const place = esc(s.place); Object.defineProperty(r, 'meta', { configurable: true, enumerable: true, get: () => [rsMeta(r.list), place] }); }
      vis.push(rec.id);
      /* 站點是共用的：線上看共用的那一份；草稿再蓋上路線草稿裡改過的站點 */
      list.forEach(id => {
        const mine = MODE === 'draft' && St.canDraft('perm') && (s.stopData || {})[id]; if (seen[id] && !mine) return; seen[id] = 1;
        const d = Object.assign({}, St.stop(id), mine || {}), sd = seedStop[id], g = d.guide && shown[d.guide] ? ITEMS[d.guide] : null;
        const chg = !sd || d.name !== sd.name || path(d.img) !== sd.img.replace(/^\.\.\/b\/assets-b\//, '') || d.zone !== sd.zone || (d.text || '') !== sd.text || (d.guide || '') !== sd.guide || (sd.guide && (!g || g !== base.items[sd.guide]));
        if (chg) ITEMS[id] = Object.assign({}, base.items[id] || {}, { _lv: undefined, n: esc(d.name || '未命名的站點'), img: pic(d.img), zone: esc(d.zone), fl: d.floor || '2F', rstop: true, voice: false, tonly: true, guide: g ? d.guide : null, no: '', txt: g ? g.txt : esc(d.text), d: g ? g.d : 120 });
        const p = St.state.pins[id], q = window.SEED.pins[id];
        if (!same(p, q)) setPin(id, p);
      });
    });
    const seedIds = St.doc('routes').versions[0].snap.ids, order = same(ids, seedIds) ? base.homeRt.filter(k => vis.includes(k)).concat(vis.filter(k => !base.homeRt.includes(k))) : vis;
    fill(HOME_RT, order);
    fill(THEMES, order.map(k => {
      const t = base.themes.find(q => q.k === k), r = ROUTES[k], over = Object.assign({}, t && t.over);
      if (over.card && base.rt[k] && r.card !== base.rt[k].card.value) over.card = r.card;
      return Object.assign({ tags: ['常設展'] }, t, { k, route: true, over, meta: r.meta });
    }));
  }

  const docOf = k => { const d = window.Store.doc(k); return [window.Store.viewSnap(d, '', MODE), d.versions[0].snap]; };

  /* ---------- 開放時間與休館日 ---------- */
  /* 前臺的場次、兒童廳時段、參加方式、排今天的順序都從 isHoliday／isSummer 判斷，換掉這兩個就全部一致。
     開館、閉館時間與休館日是官網帶入的固定資料，後臺不能改，前臺維持原本的 */
  function buildHours() {
    const [s, o] = docOf('hours'), d = new Date(), today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    window.isHoliday = () => base.holiday() || (!_qs.get('day') && s.days.some(x => x.date === today));
    window.isSummer = same(s.seasons, o.seasons) ? base.summer : () => s.seasons.some(x => x.from && x.to && x.from <= today && today <= x.to);
    window.leaveFrom = s.leaveMin === o.leaveMin ? base.leave : () => hm('17:00') - s.leaveMin;
  }

  /* ---------- 展區與展櫃平面圖 ---------- */
  /* 展覽選了哪個展區，地圖上的範圍、展名標籤、入口、找展覽清單就跟著換。展覽與展區都沒改過的，維持前臺原本的設定。
     前臺目前只認得 4F 的特展室；1F、2F 的特展由 buildFloors 在預覽裡補上 */
  function buildRooms(okEx) {
    const St = window.Store, [s, o] = docOf('floors'), [k0, id0] = (_qs.get('go') || '').split(':'), g0 = k0 === 'guide' && St.guide(id0);
    const use = St.roomUse(MODE, g0 ? g0.ex : id0), at = {}, seedOf = { r1: 'zj', r3: 'asia' };
    const live = {}; Object.keys(use).forEach(r => { if (!okEx[use[r].id] || !s.rooms[r]) return; live[use[r].id] = r; if (s.rooms[r].floor === '4F') at[use[r].id] = r; });
    const now = Object.keys(at), all = [ROOMS4, EXLEAD, EX4_ENT, EX4_C, ENTRY4];
    ['zj', 'asia'].filter(k => !at[k]).forEach(k => { if (now.length) all.forEach(t => { delete t[k]; }); else hideKey(ROOMS4, k, true); });
    now.forEach(ex => {
      const id = at[ex], r = s.rooms[id], old = seedOf[id], sameRoom = same(r, o.rooms[id]);
      if (old === ex && sameRoom) return;
      const q = r.area.trim().split(/\s+/).map(a => a.split(',').map(Number)), X = q.map(a => a[0]), Y = q.map(a => a[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, z = Math.min(.83, 312 / (x1 - x0), 300 / (y1 - y0));
      const keepFit = old && o.rooms[id] && r.area === o.rooms[id].area, b = base.rooms, name = esc(r.name);
      ROOMS4[ex] = { name, area: r.area, label: r.label.slice(), elevTip: esc(r.tip), fit: keepFit ? b[0][old].fit : { s: z, x: 187.5 - cx * z, y: 380 - cy * z } };
      EXLEAD[ex] = { fl: '4F', dot: r.label.slice(), dir: r.label[1] > cy ? 'dn' : 'up', room: name, ent: name + '入口' };
      EX4_ENT[ex] = r.label.slice(); EX4_C[ex] = [cx, cy]; ENTRY4[ex] = r.entry.slice();
      const i = PLACES['4F'].findIndex(p => p[1] === (old ? o.rooms[id].name : r.name) + '入口'), door = ['door', name + '入口', r.entry[0], r.entry[1]];
      if (i < 0) PLACES['4F'].push(door); else if (!sameRoom) PLACES['4F'][i] = door;
      if (r.exit) PLACES['4F'].push(['exit', name + '出口', r.exit[0], r.exit[1]]);
      const m = Object.getOwnPropertyDescriptor(EXHIBITIONS[ex], 'meta'), meta = () => (m.get ? m.get.call(EXHIBITIONS[ex]) : m.value);
      Object.defineProperty(EXHIBITIONS[ex], 'meta', { configurable: true, enumerable: true, get() { const l = meta().slice(); l[1] = '4F ' + name; return l; } });
    });
    if (!at[S.room4] && now.length) S.room4 = now[0]; else if (at[base.room4]) S.room4 = S.room4 || base.room4;
    buildFloors(s, o, use, live);
    /* 平面圖：沒換過就用前臺原本畫的；只看單一展覽時，其他展區的圖跟原本一樣轉成灰色 */
    window.planSvg = exG => now.map(k => {
      const e = use[at[k]].snap, p = St.planOf(e); if (!p) return ''; if (p.builtin) return base.plan(exG);
      const g = St.planSvg(e); return g && exG && exG.k !== k ? '<g filter="url(#' + exG.id + 'g)" opacity=".85">' + g + '</g>' : g;
    }).join('');
  }

  /* 1F、2F 的展區。前臺把 2F 整層當成常設展、1F 當成沒有展覽，這裡在畫好的地圖上補範圍、展名標籤與平面圖，不改前臺 */
  let off = {};
  function buildFloors(s, o, use, live) {
    const St = window.Store; off = {};
    const p1 = s.rooms.p1, p0 = o.rooms.p1, inHome = live.perm === 'p1';
    if (inHome && !same(p1, p0)) {
      EXLEAD.perm = { fl: '2F', dot: p1.label.slice(), dir: p1.label[1] > 540 ? 'dn' : 'up', room: esc(p1.name), ent: esc(p1.name) + '入口' }; ENTRY['2F'] = p1.entry.slice();
      const set = (type, was, now) => { const i = PLACES['2F'].findIndex(p => p[0] === type && was && p[2] === was[0] && p[3] === was[1]); if (i >= 0 && now) { const p = PLACES['2F'][i].slice(); p[2] = now[0]; p[3] = now[1]; PLACES['2F'][i] = p; } else if (i >= 0) PLACES['2F'].splice(i, 1); else if (now) PLACES['2F'].push([type, esc(p1.name) + (type === 'exit' ? '出口' : '入口'), now[0], now[1]]); };
      set('door', p0.entry, p1.entry); set('exit', p0.exit, p1.exit);
    } else if (!inHome) delete EXLEAD.perm;
    Object.keys(live).forEach(ex => {
      const r = s.rooms[live[ex]]; if (r.floor === '4F' || (ex === 'perm' && inHome)) return;
      const q = r.area.trim().split(/\s+/).map(a => a.split(',').map(Number)), Y = q.map(a => a[1]), name = esc(r.name);
      off[ex] = { fl: r.floor, name, q, r };
      EXLEAD[ex] = { fl: r.floor, dot: r.label.slice(), dir: r.label[1] > (Math.min(...Y) + Math.max(...Y)) / 2 ? 'dn' : 'up', room: name, ent: name + '入口' };
      PLACES[r.floor].push(['door', name + '入口', r.entry[0], r.entry[1]]); if (r.exit) PLACES[r.floor].push(['exit', name + '出口', r.exit[0], r.exit[1]]);
      const m = Object.getOwnPropertyDescriptor(EXHIBITIONS[ex], 'meta'), meta = () => (m.get ? m.get.call(EXHIBITIONS[ex]) : m.value);
      Object.defineProperty(EXHIBITIONS[ex], 'meta', { configurable: true, enumerable: true, get() { const l = meta().slice(); l[1] = r.floor + ' ' + name; return l; } });
    });
    fill(EXF_LIST, EXF_LIST.filter(k => live[k]));
    const on = Object.keys(off), here = () => on.filter(k => off[k].fl === S.floor), pt = (x, y) => { const v = mapView(); return 'left:' + (v.x + x * v.s) + 'px;top:' + (v.y + y * v.s) + 'px'; };
    const planAt = f => Object.keys(live).filter(k => s.rooms[live[k]].floor === f).map(k => St.planSvg(use[live[k]].snap)).join('');
    const wrap = (name, fn) => { window[name] = on.length ? fn : base[name]; };
    /* 點位：前臺 2F 只畫常設展清單裡的，畫地圖時把這一層其他展覽的也算進去 */
    const pinsToo = fn => { extra = S.floor === '2F' && !S.mapRoute && S.exOnly !== 'perm' && S.fxPick !== 'perm' ? here().flatMap(k => guideIds(k)) : []; const L = EXLEAD.perm, one = off[S.exOnly]; if (one) delete EXLEAD.perm; try { return fn(); } finally { extra = []; if (one && L) EXLEAD.perm = L; } };
    window.scrMap = SCREENS.map = () => {
      const f = S.floor; if (f !== '1F' && f !== '2F') return base.scrMap();
      const ks = here(), plans = planAt(f); if (!ks.length && !plans) return base.scrMap();
      let h = pinsToo(base.scrMap); const cur = S.exOnly || S.fxPick, one = off[cur] && off[cur].fl === f ? off[cur] : null;
      const area = one && !S.way ? '<polygon points="' + one.r.area + '" fill="rgba(201,169,97,.28)" stroke="#C9A961" stroke-width="4" vector-effect="non-scaling-stroke"/>' : '';
      h = h.replace(/(<div id="mlayer"[\s\S]*?<svg [^>]*>)([\s\S]*?)(<\/svg><\/div>)/, (m, a, b, c) => a + plans + b + area + c);
      if (!(S.nav || S.arrived || S.tour || S.herePick || S.mapOnly || S.way)) h = h.replace('<div class="mpins">', m => m + ks.filter(k => !S.exOnly || S.exOnly === k).map(k => { const L = EXLEAD[k], sel = cur === k;
        return '<div class="wroom ' + L.dir + ' exlead' + (sel ? ' on' : '') + '" data-mx="' + L.dot[0] + '" data-my="' + L.dot[1] + '" style="' + pt(L.dot[0], L.dot[1]) + '" ' + (S.exOnly ? 'aria-hidden="true"' : 'role="button" tabindex="0" aria-label="' + EXHIBITIONS[k].n + '，' + L.room + '" onclick="event.stopPropagation();fxPick(\'' + k + '\')"') + '><i class="wdot" aria-hidden="true"></i><i class="wlead" aria-hidden="true"></i><span class="wlab"><b>' + EXHIBITIONS[k].n.split('：')[0] + '</b><small>' + L.room + '</small></span></div>'; }).join(''));
      /* 前臺認為 1F 沒有展覽，面板只有一句說明，換成跟其他樓層一樣的展覽面板 */
      if (f === '1F' && ks.length && !S.exOnly && h.includes('這層沒有導覽展品')) { const t = document.createElement('template'); t.innerHTML = h; const z = t.content.querySelector('.zonesheet'); if (z) { z.classList.add('zsfv'); z.innerHTML = one ? window.fxPickCard(cur, f) : window.fxCards(f); h = t.innerHTML; } }
      /* 1F 的出入口，前臺一律標成場館的門，展區的門改標展區名稱 */
      if (f === '1F') ks.forEach(k => ['入口', '出口'].forEach(d => { const i = h.indexOf('aria-label="' + off[k].name + d + '" aria-pressed'); if (i > 0) h = h.slice(0, i) + h.slice(i).replace(/(<span class="mflab f1">)[^<]*/, '$1' + off[k].name + d); }));
      /* 只看這檔展覽時，標題換成這檔展覽 */
      if (one && S.exOnly) h = h.split(EXHIBITIONS.perm.n).join(EXHIBITIONS[cur].n);
      return h;
    };
    const focus = (name, k) => { window[name] = w => { const z = off[k()]; if (!z || z.fl !== S.floor) return base[name](w);
      const X = z.q.map(a => a[0]), Y = z.q.map(a => a[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), W = w.clientWidth, ah = Math.max(120, mapVisH(w) - 104), sc = Math.min(1.2, (W - 80) / (x1 - x0), ah * .6 / (y1 - y0));
      S._fxAnim = false; Object.assign(mapView(), { s: sc, x: W / 2 - (x0 + x1) / 2 * sc, y: 104 + ah / 2 - (y0 + y1) / 2 * sc }); placePins(); }; };
    if (on.length) { focus('exFocus', () => S.exOnly); focus('fxPickFocus', () => S.fxPick); } else { window.exFocus = base.exFocus; window.fxPickFocus = base.fxPickFocus; }
    /* 找展覽、帶我去、面板上的展區名稱 */
    wrap('exFind', k => { const z = off[k]; if (!z) return base.exFind(k); S.sheet = null; S.facFind = null; S.mapSel = null; if ((S.mapAll || S.mapFloors) && !S.exOnly && !S.mapRoute && !S.mapOnly) { if (S.floor !== z.fl) { S.floor = z.fl; S.fx = null; S.nav = null; S.navFl = null; if (S.mv) delete S.mv[z.fl]; } return fxPick(k); } openExMapIn(k, z.fl); S._fxFocus = true; });
    wrap('exFindSheet', () => on.reduce((h, k) => h.replace(new RegExp('<li><button class="exfrow" onclick="exFind\\(\'' + k + '\'\\)"[\\s\\S]*?</li>'), m => m.split('4F 常設展廳').join(off[k].fl + ' ' + off[k].name).replace('<em>4F</em>常設展廳', '<em>' + off[k].fl + '</em>' + off[k].name)), base.exFindSheet()));
    wrap('fxCards', f => { const t = document.createElement('template'); t.innerHTML = base.fxCards(f).replace('1F 1F', '1F'); const box = t.content.querySelector('.zrow');
      on.filter(k => off[k].fl === f).forEach(k => { const e = EXHIBITIONS[k]; box.insertAdjacentHTML('beforeend', '<div class="zcard" role="button" tabindex="0" onclick="fxPick(\'' + k + '\')" onkeydown="if(event.key===\'Enter\')fxPick(\'' + k + '\')" aria-label="' + e.n + '，在地圖上標出這檔展覽"><img src="' + A(e.card || e.hero) + '" alt=""><div class="t"><span>' + off[k].name + '・' + e.items.length + ' 個導覽點</span><b>' + e.n.split('：')[0] + '</b></div></div>'); }); return t.innerHTML; });
    const named = name => wrap(name, (k, x) => { const h = base[name](k, x); return off[k] ? h.split('常設展廳').join(off[k].name) : h; }); named('fxHead'); named('fxPickCard');
    wrap('startNav', id => { const k = S.exOnly || S.fxPick, z = off[k]; if (id !== 'entry' || !z || z.fl !== S.floor) return base.startNav(id); return base.startNav('p:' + z.fl + ':' + PLACES[z.fl].findIndex(p => p[1] === z.name + '入口')); });
  }
  let extra = [];

  /* ---------- 今日活動 ---------- */
  /* 活動與場次是官網帶入的固定資料；後臺能改的是「帶我去」要到哪個點位。前臺沒有的點位（後臺新增的設施）不放按鈕 */
  function buildEvents() {
    const [s, o] = docOf('events'), P = window.Store.docLive('places').places, moved = {};
    const norm = v => (/^p:/.test(v || '') ? v.split(':')[1] + '-' + v.split(':')[2] : v || '');
    Object.keys(s.pins).forEach(n => {
      const id = norm(s.pins[n]); if (id === norm(o.pins[n])) return;
      const f = id.split('-')[0], i = +id.split('-')[1];
      if (/^[124]F-\d+$/.test(id) && PLACES[f] && PLACES[f][i] && P[f].some(p => p.id === id)) { EV_GO[n] = ['p:' + f + ':' + i, '']; moved[n] = f + ' ' + PLACES[f][i][1]; } else delete EV_GO[n];
    });
    window.evGo = n => { base.goEv(n); if (moved[n] && S.way && S.way.b) { S.way.b.name = moved[n]; render(); } };
    window.eventSheet = () => { const h = base.evSheet(); return EV_GO[S.evSel] ? h : h.replace(/<button class="tealbtn pickok"[\s\S]*?<\/button>/, ''); };
  }

  /* ---------- 參觀前先聽 ---------- */
  function buildPre() {
    const St = window.Store, [s, o] = docOf('pre'), full = v => Object.assign({ kind: 'voice', no: '', floor: '1F', zone: '', more: [], maint: { on: false }, pin: null }, v), old = ITEMS.pre0;
    guideItem('pre0', full(s), full(o));
    /* 前臺原本就有外文、後臺還沒建立的：中文沒改過就留著原本的 */
    if (ITEMS.pre0 !== old && old.i18n && s.name.zh === o.name.zh && s.text.zh === o.text.zh) { ITEMS.pre0.i18n = Object.assign({}, old.i18n, ITEMS.pre0.i18n); }
    const rec = s.sign && St.item('signs', s.sign), v = rec && St.viewSnap(rec, St.cur(rec).ex, MODE), seed = window.SEED.signs.find(x => x.id === o.sign), sv0 = seed && St.item('signs', o.sign), v0 = sv0 && sv0.versions[0].snap;
    const signSame = v && v0 && same([v.src, v.poster, v.dur], [v0.src, v0.poster, v0.dur]);
    if (signSame && same(s.audio, o.audio)) return;
    const x = patch('pre0', {}), zh = (s.audio.zh || {}).dur || 105;
    if (!v) { delete x.sign; delete x.sv; delete x.sp; } else if (!signSame) { const file = v.src.kind === 'file'; x.sign = true; x.sp = pic(v.poster); x.sv = (file && path(/^media:/.test(v.src.url) ? { mid: v.src.url.slice(6) } : { src: v.src.url })) || 'data:,'; }
    const sd = v ? v.dur || 60 : 0;
    Object.defineProperty(x, 'd', { configurable: true, enumerable: true, get: () => (S.player && S.player.id === 'pre0' && S.player.sign && sd ? sd : zh), set() {} });
  }

  /* ---------- 常見問題 ---------- */
  const FAQ_GO = { offline: ["S.sheet='offline';render()", '去離線預載', 'Go to offline download', 'オフライン保存へ', '오프라인 저장으로'], map: ['openMapHome()', '打開地圖', 'Open map', '地図を開く', '지도 열기'], leave: ["go('leave')", '看離館與交通', 'Leaving & transport', 'お帰りと交通', '퇴관 및 교통'],
    pre: ['startPre()', '聽參觀前先聽', 'Listen before you visit', '見学前に聴く', '관람 전 듣기'], route: ["go('theme')", '看主題路線', 'See themed routes', 'テーマルートを見る', '테마 경로 보기'], sign: ["goSign('')", '看手語導覽', 'See sign language guide', '手話ガイドを見る', '수어 안내 보기'] };
  function buildFaq() {
    const [s, o] = docOf('faq'), S0 = window.Store, L4 = ['zh', 'en', 'ja', 'ko'];
    fill(FAQ_QA, s.items.map(x => {
      const i = o.items.findIndex(y => y.id === x.id), y = o.items[i], was = base.faq[i];
      if (y && same([x.name, x.text, x.tr, x.link], [y.name, y.text, y.tr, y.link])) return was;
      const keepQ = y && x.name.zh === y.name.zh, keepA = y && x.text.zh === y.text.zh;
      const q = () => { const t = S.lang !== 'zh' && (x.name[S.lang] || '').trim(); return t ? esc(t) : keepQ ? was[0] : esc(x.name.zh); };
      const a = () => {
        const t = S.lang !== 'zh' && (x.text[S.lang] || '').trim(), st = t && S0.trState(x, S.lang), ok = st === 'reviewed' || (st === 'stale' && x.tr[S.lang].s === 'reviewed'), g = FAQ_GO[x.link];
        const btn = !g ? '' : y && x.link === y.link ? was[1].slice(was[1].indexOf('<br><button')) : '<br><button onclick="' + esc(g[0]) + '">' + g[1 + L4.indexOf(S.lang)] + ' →</button>';
        return (t ? lines(t).join('<br>') + (ok ? '' : ' ' + AITAG()) : keepA ? was[1].split('<br><button')[0] : lines(x.text.zh).join('<br>')) + btn;
      };
      return { [Symbol.iterator]: () => [q(), a()][Symbol.iterator]() };   /* 前臺用 [問題, 答案] 取值；每次畫面重畫照目前的語言給 */
    }));
  }

  /* ---------- 首頁 ---------- */
  function homeHtml(html) {
    const s = homeSnap, o = homeSeed; if (!s || same(s, o)) return html;
    const t = document.createElement('template'); t.innerHTML = html;
    const sc = t.content.querySelector('#sc'), q = x => sc.querySelector(':scope > ' + x), zh = S.lang === 'zh';
    if (!same(s.hero, o.hero)) sc.querySelector('.hpan').setAttribute('src', A(pic(s.hero)));
    if (zh && s.title !== o.title) sc.querySelector('.plaque > p:last-child').textContent = s.title;
    const next = (a, n) => { const l = [a]; while (a && n--) { a = a.nextElementSibling; l.push(a); } return l.filter(Boolean); }, fb = [...sc.children].find(e => /'fbm'/.test(e.innerHTML) && !e.id);
    const part = { pre: next(q('.prebtn'), 0), events: next(q('#secEv'), 0), exhibits: next(q('#secEx'), 1), routes: next(q('#secRt'), 1), a11y: next(q('#secA11y'), 1), map: next(q('#secMap'), 0), faq: next(q('#secFaq'), 1), feedback: next(fb, 0) };
    const line = q('.divider'), end = document.createElement('i'); part.pre[0].before(end);
    sc.querySelectorAll(':scope > .divider').forEach(d => d.remove());
    Object.values(part).forEach(l => l.forEach(e => e.remove()));
    let prev = '';
    s.blocks.forEach(b => {
      const l = part[b.k]; if (!b.on || !l || !l.length) return;
      const was = o.blocks.find(x => x.k === b.k);
      if (zh && was && b.title !== was.title) { const h = l[0].querySelector('b'); if (h) h.textContent = b.title; }
      if (prev && !(prev === 'events' && b.k === 'exhibits')) end.before(line.cloneNode());
      l.forEach(e => end.before(e)); prev = b.k;
    });
    end.remove();
    /* 往下捲時上方的跳轉列，跟著同一份順序 */
    const bar = t.content.querySelector('#hbar .hs'), SEC = { events: 'secEv', exhibits: 'secEx', routes: 'secRt', a11y: 'secA11y', map: 'secMap', faq: 'secFaq' };
    if (bar) { const c = {}; [...bar.children].forEach(e => { c[e.dataset.sec] = e; e.remove(); }); s.blocks.forEach(b => { const e = c[SEC[b.k]], was = o.blocks.find(x => x.k === b.k); if (!b.on || !e) return; if (zh && was && b.title !== was.title) e.textContent = b.title; bar.append(e); }); }
    return t.innerHTML;
  }

  /* 進站網址：後臺的 guide:〈id〉、sv:〈id〉、route:〈id〉換成前臺看得懂的；看不到的內容改開首頁 */
  function route(okEx, shown) {
    const [k, id] = (_qs.get('go') || '').split(':'), home = () => _qs.set('go', 'home');
    if (k === 'guide') {
      const ex = shown[id]; if (!ex) return home();
      const was = S.heard[ex];
      _qs.set('go', 'tour:' + ex + ':' + (guideIds(ex).indexOf(id) + 1));
      Promise.resolve().then(() => { S.heard[ex] = was || new Set(); render(); });   /* tour 會把前面幾則記成聽過，預覽不用 */
    } else if (k === 'sv') { if (signAt[id]) _qs.set('go', 'sign:' + id); else home(); }
    else if (k === 'route') { home(); if (HOME_RT.includes(id)) Promise.resolve().then(() => { S.screen = 'home'; openRoute(id); }); }
    else if (k === 'home' && { events: 1, faq: 1 }[id]) setTimeout(() => { if (S.screen === 'home') jumpSec(id === 'faq' ? 'secFaq' : 'secEv'); }, 700);
    else if ((k === 'ex' || k === 'tour') && !okEx[id]) home();
  }

  function apply() {
    const St = window.Store;
    restore();
    const { okEx, shown } = buildExhibits();
    buildSigns(okEx, shown);
    buildRoutes(shown);
    buildHours(); buildRooms(okEx); buildEvents(); buildPre(); buildFaq();
    homeSnap = St.viewSnap(St.doc('home'), '', MODE); homeSeed = St.doc('home').versions[0].snap;
    /* 手語線照後臺的手語影片清單，每檔展覽都一樣 */
    window.exLines = k => { if (/^demo/.test(k)) return base.exLines(k); const L = base.exLines(k).filter(l => l.key !== 'sign').map(l => (k === 'perm' && l.key === 'main' && extra.length ? Object.assign({}, l, { ids: l.ids.concat(extra) }) : l)), l = signs[k]; if (l && l.length && okEx[k] && S.lang === 'zh') L.push({ key: 'sign', kind: 'sign', ids: l }); return L; };
    window.goSign = n => { const id = signAt[n], k = id && Object.keys(signs).find(q => okEx[q] && signs[q].includes(id)); if (k) { S._full = true; play(id, { type: 'ex', key: k, sg: true }); S.hist = ['home']; return; } base.goSign(''); };
    window.exVoice = k => { const out = []; guideIds(k).forEach(id => { const x = it(id); if (x.voice !== false) trk(x).forEach(t => { t = t.replace('臺灣', ''); if (!out.includes(t)) out.push(t); }); }); return out; };
    window.scrHome = SCREENS.home = () => homeHtml(base.scrHome());
    SCREENS.landing = () => { const h = base.landing(); return homeSnap && !same(homeSnap.landing, homeSeed.landing) ? h.split(A('landing-b.jpg')).join(A(pic(homeSnap.landing))) : h; };
    /* 還沒選展區的展覽在前臺地圖上沒有位置，不放地圖按鈕 */
    window.scrEx = SCREENS.ex = () => { const h = base.scrEx(), z = off[S.ex]; if (z) return h.replace("openExMap('" + S.ex + "','" + (EXHIBITIONS[S.ex].fl === '4F' ? '4F' : '2F') + "')", "openExMap('" + S.ex + "','" + z.fl + "')"); return EXF_LIST.includes(S.ex) ? h : h.replace(/<button class="tealbtn soft exmaplink"[\s\S]*?<\/button>/, ''); };
    return { okEx, shown };
  }

  /* 前臺資料都準備好、畫第一個畫面之前呼叫 */
  window.__PV = function () {
    const St = window.Store; if (!St || !St.state.auth.session || !St.me().active) return;
    keep(); const r = apply(); route(r.okEx, r.shown);
    document.title = (MODE === 'draft' && St.role() !== 'viewer' ? '草稿預覽' : '已上線預覽') + '｜' + document.title;
    /* 上傳的檔案讀回來後再套一次，圖片、音檔、影片才會是上傳的那一份 */
    window.addEventListener('store-files', () => {
      const p = S.player, was = p && ITEMS[p.id]; apply(); render();
      if (was && ITEMS[p.id] && !same([was.audio, was.sv], [ITEMS[p.id].audio, ITEMS[p.id].sv])) play(p.id, p.ctx);
    });
  };
})();
