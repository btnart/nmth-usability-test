/* 狀態：示範資料載入、localStorage 保存、版本、異動紀錄、角色權限。
   所有寫入都經過這裡，每個寫入動作同時寫一筆異動紀錄。 */
(function () {
  'use strict';
  const KEY = 'nmth-admin-state-v11';
  const FRONT_URL = 'https://btnart.github.io/nmth-usability-test/b/';
  const SEED_TIME = '2026-12-10T09:00:00+08:00';
  const SYNC_TIME = '2026-12-17T06:00:00+08:00';

  const ROLES = {
    admin: { name: '系統管理員', desc: '全部功能，包含帳號與權限' },
    manager: { name: '內容管理者', desc: '全部內容，可上下架、可刪除' },
    editor: { name: '內容編輯', desc: '只能編輯負責的展覽、存草稿，不能上下架、不能刪除' },
    viewer: { name: '檢視者', desc: '全部唯讀' },
  };
  const A = window.SEED.admin;
  /* 示範帳號：資料裡只放密碼的雜湊，登入時把輸入的密碼算成雜湊再比對。這只是讓原型能走完輸入帳密的流程，不是安全機制；正式系統由後端驗證 */
  const pwHash = s => {let a=0xdeadbeef^0x6e6d7468,b=0x41c6ce57^0x6e6d7468;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);return (b>>>0).toString(16).padStart(8,'0')+(a>>>0).toString(16).padStart(8,'0');};
  const SEED_USERS = A.users.map(u => Object.assign({}, u));
  const STATUS = {
    draft: { short: '待審核', label: '草稿', tag: '' },
    published: { label: '已上架', tag: 'ok' },
    changed: { label: '已上架・有修改未上線', tag: 'warn' },
    unpublished: { label: '已下架', tag: 'outline' },
  };
  const TR_STATE = {
    none: { short: '未建立', label: '未建立', tag: 'outline', note: '還沒有這個語言的內容。' },
    ai: { short: 'AI 待審', label: 'AI 翻譯・待審核', tag: 'ai', note: 'AI 產生的草稿。對照左邊看過、改好，再標為已審核。' },
    draft: { label: '待審核', tag: 'warn', note: '人工填寫，還沒有人審核。' },
    reviewed: { short: '已審核', label: '已審核', tag: 'ok', note: '內容已經有人看過。' },
    stale: { short: '待更新', label: '原文已改・待更新', tag: 'warn', note: '繁體中文在審核之後改過，請對照左邊更新。' },
  };
  const FOREIGN = ['en', 'ja', 'ko'];

  let state = null;
  const blobs = {};            /* 上傳的檔案：mid → object URL。檔案本身存在 IndexedDB，重新整理後再讀回來 */
  const listeners = [];

  const clone = o => JSON.parse(JSON.stringify(o));
  const now = () => new Date().toISOString();
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h); };
  /* desc＝語音導覽另外寫的介紹文字（選填，沒有就用逐字稿）。沒填時不影響原本的翻譯狀態 */
  const descOf = (snap, l) => ((snap.desc || {})[l] || '').trim();
  const srcKey = snap => hash((snap.name.zh || '') + '\u0001' + (snap.text.zh || '') + (snap.intro ? '\u0001' + (snap.intro.zh || '') : '') + (descOf(snap, 'zh') ? '\u0001d' + descOf(snap, 'zh') : ''));
  const hasTr = (snap, l) => !!((snap.name[l] || '').trim() || (snap.text[l] || '').trim() || descOf(snap, l));
  /* 存檔前：文字導覽沒有另外的介紹文字；全部空白就不留 */
  const tidyDesc = snap => { if (snap.desc && (snap.kind === 'text' || !Object.keys(snap.desc).some(l => descOf(snap, l)))) delete snap.desc; return snap; };
  const L4 = zh => ({ zh: zh || '', en: '', ja: '', ko: '' });
  const F = src => (src ? { src, name: src.split('/').pop() } : null);

  /* ---------- 初始化 ---------- */
  function build() {
    const S = window.SEED;
    const ver = (snap, action) => [{ n: 1, at: SEED_TIME, by: '系統', action: action || '建立', snap }];
    const st = {
      uid: 'u1', seq: 1000,
      users: clone(SEED_USERS),
      /* 登入：session＝目前是否登入；net＝示範情境（館內／館外連線）；fails、lock 依帳號記 */
      auth: { session: false, net: 'in', fails: {}, lock: {} },
      security: clone(A.security),
      members: A.members.map(m => clone(m)), loginMethods: clone(A.loginMethods), feedbackTypes: A.feedbackTypes.slice(),
      conf: { platform: clone(A.platform), ga4: clone(A.ga4), apiKeys: clone(A.apiKeys), ai: clone(A.ai), offline: clone(A.offline) },
      langs: S.langs, tracks: S.tracks, maps: S.maps,
      exhibits: S.exhibits.map(e => ({
        id: e.id, order: e.order, units: clone(e.units), status: 'published', liveV: 1, pubAt: '',
        feed: { name: e.name, type: e.type, date: e.date, floor: e.floor, room: e.room, intro: e.intro },
        sync: { at: SYNC_TIME, ok: true },
        versions: ver({ hero: { src: e.hero, name: e.hero.split('/').pop() }, heroAlt: A.heroAlt[e.id] || '', card: { src: e.card, name: e.card.split('/').pop() }, extras: [] }),
      })),
      guides: S.guides.map(g => {
        const snap = {
          name: g.name, text: g.text, tr: {}, unit: g.unit, kind: g.kind, no: g.no, floor: g.floor, zone: g.zone,
          img: g.img ? { src: g.img, name: g.img.split('/').pop() } : null, alt: g.alt, more: [],
          audio: g.audio, trackText: g.trackText, maint: { on: false, note: '' },
        };
        Object.entries(g.tr).forEach(([l, s]) => { snap.tr[l] = { s, src: srcKey(snap) }; });
        return { id: g.id, ex: g.ex, order: g.order, role: g.role, status: 'published', liveV: 1, pubAt: '', versions: ver(snap) };
      }),
      /* 手語影片：獨立的一筆內容，有自己的順序；只有影片、沒有逐字稿 */
      signs: S.signs.map(s => ({ id: s.id, order: s.order, status: 'published', liveV: 1,
        versions: ver({ title: s.title, ex: s.ex, unit: s.unit, opening: s.opening, src: { kind: 'file', url: s.video, name: s.video.split('/').pop() }, dur: s.dur, poster: F(s.poster), cc: true, guides: s.guides.slice() }) })),
      /* 主題路線：站點是共用的資料（同一站可屬於多條路線），路線只記站序與每站建議停留時間 */
      routes: S.routes.map(r => ({ id: r.id, order: r.order, status: 'published', liveV: 1,
        versions: ver({ name: L4(r.name), text: L4(r.desc), intro: L4(r.intro), tr: {}, card: F(r.card), place: r.place,
          stops: r.stops.map(id => { const x = S.stops.find(t => t.id === id); return { id, stay: Math.max(1, Math.ceil(((x && x.dur) || 0) / 60 + 1)) }; }) }) })),
      stops: S.stops.map(x => ({ id: x.id, name: x.name, img: F(x.img), alt: (A.stopAlt || {})[x.id] || '', text: x.text, zone: x.zone, floor: x.floor, guide: x.guide })),
      eventsFeed: { list: clone(S.events), sync: { at: SYNC_TIME, ok: true } },
      hoursFeed: { open: '09:00', close: '17:00', closed: '每週一', sync: { at: SYNC_TIME, ok: true } },
      pins: clone(S.pins), places: S.places, rooms: S.rooms,
      reviews: seedReviews(S), feedback: seedFeedback(),
      /* 官網上有、導覽系統還沒加入的展覽 */
      candidates: [{ id: 'c1', name: '島嶼與海洋：臺灣海洋文化特展', type: '特展', date: '2027.06.15 – 2027.12.12', floor: '4F', room: '第二特展室', at: SYNC_TIME,
        intro: '臺灣四面環海，海洋帶來了人群、貨物與信仰。本特展從漁撈、航運與港口生活出發，介紹人們如何在海與島之間生活，以及海洋如何塑造今日的臺灣。' }],
      media: {}, audit: seedAudit(),
      ui: { collapsed: false, closed: {} },
    };
    S.signs.forEach(s => { if (s.pin) st.pins[s.id] = Object.assign({ floor: s.pin.floor, x: s.pin.x, y: s.pin.y }, s.pin.tbd ? { tbd: true } : {}); });
    /* 展覽第 1 版也帶結構（單元、導覽內容順序），還原時才回得去 */
    st.exhibits.forEach(e => { const g = {}; st.guides.filter(x => x.ex === e.id).forEach(x => { g[x.id] = x.order; }); Object.assign(e.versions[0].snap, { units: clone(e.units), order: g, place: Object.fromEntries(st.guides.filter(x => x.ex === e.id).map(x => [x.id, x.versions[0].snap.unit || ''])) }); });
    tidyImages(st);
    st.docs = seedDocs(S, ver);
    /* 展覽選展區：展覽記它在哪一區，展櫃平面圖跟著展覽 */
    st.exhibits.forEach(e => { Object.assign(e.versions[0].snap, { room: roomOf(e.feed, st.docs.floors.versions[0].snap.rooms), plan: e.id === 'zj' ? { builtin: true, name: '第一特展室展櫃平面圖.svg' } : null }); });
    /* 導覽內容與手語影片的地圖位置放在各自的版本裡（跟著存草稿、更新）；state.pins 只剩共用的路線站點 */
    st.guides.concat(st.signs).forEach(r => { const p = st.pins[r.id] || null; r.versions.forEach(v => { v.snap.pin = p && clone(p); }); delete st.pins[r.id]; });
    tidyPlaces(st);
    /* 手語影片、主題路線的排列順序：整份清單一份草稿、一份線上版本 */
    ['signs', 'routes'].forEach(c => { st.docs[c] = { status: 'published', liveV: 1, versions: ver({ ids: st[c].slice().sort((a, b) => a.order - b.order).map(x => x.id) }) }; });
    tidyAi(st);
    return st;
  }
  /* 頁面層級的內容（整頁一份草稿、一份線上版本） */
  function seedDocs(S, ver) {
    const doc = snap => ({ status: 'published', liveV: 1, versions: ver(clone(snap)) });
    const P = (list, fl) => list.map((p, i) => ({ id: fl + '-' + i, type: p[0], name: p[1], x: p[2], y: p[3], note: typeof p[4] === 'string' ? p[4] : '', tbd: !!p[5] }));
    const lm = {}; Object.entries(S.landmarks).forEach(([fl, l]) => { lm[fl] = l.map((x, i) => ({ id: 'lm-' + fl + '-' + i, name: x[0], x: x[1], y: x[2], note: x[3] })); });
    const maps = {}; Object.entries(S.maps).forEach(([k, m]) => { maps[k] = { src: m.src, name: m.name, w: m.w, h: m.h, file: m.src.split('/').pop(), scale: '' }; });
    /* 展區：每一區都記樓層、名稱、範圍、展名標籤、入口、出口（可以沒有）與怎麼走過去。1F 目前沒有展區，由館方新增 */
    const R = (k, label) => ({ floor: '4F', name: S.rooms[k].name, area: S.rooms[k].area, label, entry: S.entries4[k].slice(), exit: null, tip: S.rooms[k].elevTip });
    const Z = ZONES(), rooms = { r1: R('zj', ZONE_LABEL.r1.slice()), r2: Z.r2, r3: R('asia', ZONE_LABEL.r3.slice()), r4: Z.r4, p1: Z.p1 };
    const say = S.siteSay || {};
    return {
      home: doc({ landing: F('../b/assets-b/landing-b.jpg'), hero: F('../b/assets-b/home-hero.jpg'), title: '歡迎來到臺史博手機導覽',
        blocks: [['pre', '參觀前先聽 3 分鐘'], ['events', '本日活動'], ['exhibits', '現正展出'], ['routes', '主題路線'], ['a11y', '無障礙專區'], ['map', '展區地圖'], ['faq', '常見問題'], ['feedback', '有遇到什麼問題嗎？歡迎來信']]
          .map(([k, t]) => ({ id: k, k, title: t, on: true })) }),
      hours: doc({ seasons: [{ id: 's1', name: '暑假', from: '2026-07-01', to: '2026-08-30' }, { id: 's2', name: '寒假', from: '', to: '' }], days: [], leaveMin: 30 }),
      pre: doc({ name: L4(S.pre.title), text: L4(S.pre.text), tr: {}, img: F(S.pre.img), alt: A.preAlt, audio: clone(S.pre.audio), trackText: {}, sign: S.pre.sign }),
      events: doc({ pins: Object.fromEntries(S.events.map(e => [e.name, e.pin || ''])) }),
      faq: doc({ items: S.faq.map(f => ({ id: f.id, cat: FAQ_CAT[f.id] || '', name: L4(f.q), text: L4(f.a), tr: {}, link: f.link })) }),
      floors: doc({ maps, rooms }),
      places: doc({ places: { '1F': P(S.places['1F'], '1F'), '2F': P(S.places['2F'], '2F'), '4F': P(S.places['4F'], '4F') },
        finders: S.finders.map(k => ({ k, on: true })).concat([{ k: 'info', on: false }, { k: 'bag', on: false }]), landmarks: lm }),
      paths: doc({ walk: { '1F': { name: 'walk-1f.png', size: '128 × 85 格' }, '2F': { name: 'walk-2f.png', size: '128 × 85 格' }, '4F': { name: 'walk-4f.png', size: '128 × 85 格' } },
        elev: clone(S.elevators),
        doors: [{ id: 'd8', name: '8 號門（場館入口）', site: S.siteDoor.site.in.slice(), f1: S.siteDoor['1F'].in.slice(), say: '從園區步道走到展示教育大樓正門，進門就是 1F 入口大廳與服務臺。' },
          { id: 'd6', name: '6 號門（場館出口）', site: S.siteDoor.site.out.slice(), f1: S.siteDoor['1F'].out.slice(), say: '從展區回到 1 樓大廳後，面向 8 號門入口，往右手邊走到底就是。' }] }),
      i18n: doc(seedI18n(S)),
      privacy: doc(seedPrivacy()),
      site: doc({ points: P(S.places.site, 'site').map((p, i) => Object.assign(p, { sayIn: (say[i] || {}).in || '', sayOut: (say[i] || {}).out || '' })),
        leave: { exit: '入館是 8 號門，離館請走 6 號門：從展區回到 1 樓大廳後，面向 8 號門入口，往右手邊走到底就是。8 號門只能進、不能出。',
          taxi: '館區沒有固定叫車區，請到洽公停車場（6 號門出去右轉約 100 公尺）上車。', bus: '6 號門外「臺史博」站：10、18、紅 3（往臺南火車站）' } }),
    };
  }
  /* 介面語言與翻譯：介面語言、音軌語言、介面固定文字（每一句的外文與審核狀態） */
  function seedI18n(S) {
    const strings = A.uiStrings.map(x => { const o = { id: x.id, group: x.group, name: { zh: x.zh, en: x.en, ja: x.ja, ko: x.ko }, text: L4(''), tr: {} };
      FOREIGN.forEach(l => { if (o.name[l]) o.tr[l] = { s: (x.pending || []).includes(l) ? 'draft' : 'reviewed', src: srcKey(o) }; }); return o; });
    return { ui: S.langs.map(l => ({ k: l.k, n: l.n, tag: l.tag, on: true })),
      tracks: S.tracks.map(t => ({ k: t.k, n: t.n, abbr: t.k.toUpperCase(), ui: t.ui || 'zh' })), strings };
  }
  function seedPrivacy() {
    const p = A.privacy, d = { name: L4(p.title), text: L4(p.policy), intro: L4(p.notice), tr: {}, date: p.date, items: p.items.map((x, i) => ({ id: 'pi' + i, item: x[0], purpose: x[1], keep: x[2], req: x[3] })) };
    return d;
  }
  function seedAudit() {
    const role = id => { const u = A.users.find(x => x.id === id); return u ? { by: u.name, role: ROLES[u.role].name } : { by: '', role: '' }; };
    return A.audit.slice().reverse().map((x, i) => Object.assign({ id: 'h' + i, at: x[0], action: x[2], type: x[3], targetId: x[4], target: x[5], src: A.ip.in, changes: x[6].map(c => ({ label: c[0], before: c[1], after: c[2] })) },
      x[1] ? role(x[1]) : { by: x[5], role: '' }));
  }
  const FAQ_CAT = { faq1: '開放時間', faq2: '館內設施', faq3: '館內設施', faq4: '館內設施', faq5: '無障礙服務', faq6: '館內設施', faq7: '無障礙服務', faq8: '交通與離館', faq9: '交通與離館' };
  /* 評分與回饋：前臺送出的資料。評分只有星等；未讀的回饋是示範用的幾筆 */
  function seedReviews(S) {
    const out = [];
    Object.entries(S.reviews).forEach(([ex, list]) => list.forEach((r, i) => out.push({ id: 'rv-' + ex + '-' + i, ex, who: r[0], date: '2026/' + r[1], stars: r[2] })));
    out.unshift({ id: 'rv-p1', ex: 'zj', who: '黃***', date: '2026/12/15', stars: 5 }, { id: 'rv-p2', ex: 'perm', who: 'Wu***', date: '2026/12/16', stars: 2 });
    return out;
  }
  function seedFeedback() {
    return [{ id: 'fb1', type: '操作問題', text: '掃展籤 QR Code 之後要按兩次才開始播放。', email: '', at: '2026-12-16T15:20:00+08:00', read: false },
      { id: 'fb2', type: '無障礙服務', text: '手語影片可以放大嗎？手機上看有點小。', email: 'visitor@example.com', at: '2026-12-15T11:05:00+08:00', read: false },
      { id: 'fb3', type: '導覽內容意見', text: '媽祖特展的導覽很好聽，謝謝。', email: '', at: '2026-12-12T10:40:00+08:00', read: true }];
  }
  /* 舊版本名稱留下的存檔與上傳檔一起清掉（目前的 KEY、IDB 不動） */
  function purgeOld() {
    const v = +KEY.split('-v').pop();
    for (let i = 1; i < v; i++) {
      try { localStorage.removeItem('nmth-admin-state-v' + i); } catch (e) { /* 存取不到就略過 */ }
      try { if (window.indexedDB) indexedDB.deleteDatabase('nmth-admin-media-v' + i); } catch (e) { /* 同上 */ }
    }
  }
  function load() {
    purgeOld();
    try { const raw = localStorage.getItem(KEY); if (raw) { state = JSON.parse(raw); tidyImages(state); tidyZones(state); tidyPlaces(state); tidyAi(state); return; } } catch (e) { /* 壞掉的存檔直接重建 */ }
    state = build(); persist();
  }
  /* AI：home＝首頁可以問場館問題；aiDocs＝只給 AI 查的補充資料（上傳後切成段落建索引，提問時先找相關段落再回答） */
  function tidyAi(st) { if (st.conf.ai.home === undefined) st.conf.ai.home = true; if (!st.conf.aiDocs) st.conf.aiDocs = []; }
  /* 展覽圖片：主圖（hero）必填、每個位置都能用；橫式圖（card）選填，沒有就用主圖。
     示範資料的兩張圖原本是同一張，橫式圖留空；尺寸記下來，欄位才能提醒比例 */
  const SEED_SIZE = { 'ex-perm-hero.jpg': [1000, 333], 'mazu.jpg': [960, 520], 'bd-7.jpg': [960, 520] };
  function tidyImages(st) {
    st.exhibits.forEach(e => e.versions.forEach(({ snap: s }) => {
      if (s.card && s.card.src && s.hero && s.hero.src && /ex-permanent|mazu|bd-7/.test(s.card.src)) s.card = null;
      const z = s.hero && s.hero.src && SEED_SIZE[s.hero.name]; if (z) { s.hero.w = z[0]; s.hero.h = z[1]; }
    }));
  }
  /* 前臺目前沒有資料的展區：範圍照底圖量，入口、標籤與走法待館方確認 */
  const ZONES = () => ({
    r2: { floor: '4F', name: '第二特展室', area: '416,507 881,507 881,737 416,737', label: [648, 712], entry: [648, 511], exit: null, tip: '出電梯對面 → 第二特展室' },
    r4: { floor: '4F', name: 'VR 再現製造所', area: '80,505 283,505 283,673 80,673', label: [182, 650], entry: [283, 590], exit: null, tip: '出電梯往左 → VR 再現製造所' },
    p1: { floor: '2F', name: '常設展廳', area: '132,147 1410,147 1410,882 816,882 816,911 365,911 365,966 167,966 167,591 132,591', label: [940, 190], entry: [1190, 718], exit: [322, 725], tip: '' } });
  /* 展名標籤＝前臺現在標展名的位置 */
  const ZONE_LABEL = { r1: [1172, 712], r2: [648, 712], r3: [182, 322] }, OLD_LABEL = { r1: '1250,507', r2: '648,507', r3: '182,307' };
  /* 之前存的內容只有 4F 三間特展室，2F 入口另外記：補上樓層、VR 再現製造所與常設展廳，試做過的內容都留著 */
  function tidyZones(st) {
    let old = false;
    st.docs.floors.versions.forEach(({ snap: s }) => {
      if (!s.entry2F) return; old = true;
      Object.keys(s.rooms).forEach(k => { const r = s.rooms[k]; if (!r.floor) r.floor = '4F'; if (r.exit === undefined) r.exit = null; if (ZONE_LABEL[k] && String(r.label) === OLD_LABEL[k]) r.label = ZONE_LABEL[k].slice(); });
      const z = ZONES(); s.rooms.r4 = z.r4; s.rooms.p1 = Object.assign(z.p1, { entry: s.entry2F }); delete s.entry2F;
    });
    if (old) st.exhibits.forEach(e => { if (e.id === 'perm') e.versions.forEach(v => { if (!v.snap.room) v.snap.room = 'p1'; }); });
  }
  /* 導覽內容的樓層、展區原本各自記一份，展覽換展區後不會跟著換。跟展覽相同的改成留空（＝跟著展覽），另外填的位置留著；只整理一次 */
  function tidyPlaces(st) {
    if (st.placed) return; st.placed = true;
    const vs = st.docs.floors.versions; vs.forEach(({ snap: s }) => Object.values(s.rooms).forEach(r => { r.name = zoneName(r.floor, r.name); }));
    st.exhibits.forEach(e => {
      const last = e.versions[e.versions.length - 1].snap.room, homes = [[e.feed.floor, feedRoom(e.feed)]];
      vs.forEach(({ snap: s }) => e.versions.forEach(v => { const r = s.rooms[v.snap.room]; if (r) homes.push([r.floor, r.name]); }));
      const now = (vs[vs.length - 1].snap.rooms[last] || e.feed).floor;
      st.guides.filter(g => g.ex === e.id).forEach(g => g.versions.forEach(({ snap: s }) => {
        s.zone = (s.zone || '').trim();
        if (homes.some(h => h[0] === s.floor && zoneName(s.floor, s.zone) === h[1])) s.floor = s.zone = ''; else if (s.floor === now) s.floor = '';
      }));
    });
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }
  function emit() { listeners.forEach(f => f()); }
  function commit() { const ok = persist(); emit(); return ok; }
  function reset() { purgeOld(); Object.keys(blobs).forEach(k => { try { URL.revokeObjectURL(blobs[k]); } catch (e) {} delete blobs[k]; }); idb('readwrite', s => s.clear()); const on = state.auth.session, uid = state.uid; state = build(); /* 重設資料不把人登出；身分是重設後不存在的帳號才回登入頁 */ if (on && state.users.some(u => u.id === uid && u.active)) { state.auth.session = true; state.uid = uid; } persist(); emit(); }

  /* ---------- 上傳的檔案：存 IndexedDB（localStorage 放不下音檔與影片） ---------- */
  const IDB = 'nmth-admin-media-v11';
  let dbp = null;
  const openDb = () => dbp || (dbp = new Promise((ok, no) => {
    if (!window.indexedDB) return no(new Error('no idb'));
    const r = indexedDB.open(IDB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  function idb(mode, fn) { return openDb().then(db => new Promise((ok, no) => { const t = db.transaction('files', mode), q = fn(t.objectStore('files')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); })).catch(() => null); }
  /* 開啟時把存過的檔案讀回來，換成這次的 object URL，讀完重畫一次 */
  function restoreFiles() {
    const want = Object.keys(state.media || {}).filter(mid => !blobs[mid]); if (!want.length) return;
    openDb().then(db => { const t = db.transaction('files', 'readonly'), os = t.objectStore('files'); let n = 0;
      want.forEach(mid => { const q = os.get(mid); q.onsuccess = () => { if (q.result && !blobs[mid]) { blobs[mid] = URL.createObjectURL(q.result); n++; } }; });
      t.oncomplete = () => { if (n) window.dispatchEvent(new Event('store-files')); };
    }).catch(() => {});
  }

  /* ---------- 身分與權限 ---------- */
  const me = () => state.users.find(u => u.id === state.uid) || state.users[0];
  const role = () => me().role;
  function exhibitsVisible() {
    const u = me(), all = state.exhibits.slice().sort((a, b) => a.order - b.order);
    return u.role === 'editor' ? all.filter(e => u.exhibits.includes(e.id)) : all;
  }
  /* action：view｜edit｜update｜publish｜delete｜structure；ex：展覽 id。
     update＝更新已上架的內容，內容編輯在負責的展覽也可以；publish＝首次上架、下架、重新上架（含批次）與清單的排列順序，只有內容管理者與系統管理員可以 */
  function can(action, ex) {
    const u = me();
    if (action === 'view') return u.role !== 'editor' || !ex || u.exhibits.includes(ex);
    if (u.role === 'viewer') return false;
    if (u.role === 'editor') return action !== 'delete' && action !== 'publish' && (!ex || u.exhibits.includes(ex));
    return true;
  }
  /* 這一筆能不能自己上線：已上架的看 update，還沒上架或下架過的看 publish */
  const canGo = (rec, ex) => can(rec && rec.status === 'published' ? 'update' : 'publish', ex);
  const adminContact = () => (state.users.find(u => u.role === 'admin') || {}).name || '系統管理員';

  /* ---------- 異動紀錄 ---------- */
  const ipNow = () => A.ip[state.auth.net] || A.ip.in;
  function log(action, type, id, name, changes, who) {
    const u = me(), w = who || { by: u.name, role: ROLES[u.role].name };
    state.audit.unshift({ id: 'a' + (state.seq++), at: now(), by: w.by, role: w.role, src: ipNow(), action, type, targetId: id, target: name, changes: changes || [] });
  }

  /* ---------- 共用：有版本的內容 ---------- */
  const cur = rec => rec.versions[rec.versions.length - 1].snap;
  const curV = rec => rec.versions[rec.versions.length - 1].n;
  const liveSnap = rec => { const v = rec.versions.find(x => x.n === rec.liveV); return v ? v.snap : null; };
  const statusOf = rec => (rec.status === 'published' && rec.liveV !== curV(rec) ? 'changed' : rec.status);
  /* 上架／更新的異動紀錄要和「上一個線上版本」比（不是和上一份草稿比），才記得到這次前臺實際變了什麼。
     下架過的取下架前最後一個線上版本；從沒上線過回傳 null */
  const lastLiveSnap = rec => { if (rec.liveV != null) return liveSnap(rec); const n = rec.lastLiveV; const v = n != null && rec.versions.find(x => x.n === n); return v ? v.snap : null; };
  const markOff = rec => { if (rec.liveV != null) rec.lastLiveV = rec.liveV; rec.liveV = null; rec.offAt = now(); };
  /* ---------- 前臺預覽看哪一版 ----------
     已上線＝觀眾看到的那一版；草稿＝最近存的那一版。沒有權限看的草稿，一律給已上線的版本：
     內容編輯只看得到負責展覽的草稿，檢視者沒有草稿。下架後沒再存過的，兩邊都不顯示 */
  const canDraft = ex => { const u = me(); return u.role === 'admin' || u.role === 'manager' || (u.role === 'editor' && !!ex && u.exhibits.includes(ex)); };
  function viewSnap(rec, ex, mode) {
    if (mode !== 'draft' || !canDraft(ex)) return liveSnap(rec);
    const last = rec.versions[rec.versions.length - 1];
    return rec.status === 'unpublished' && !(rec.offAt && last.at > rec.offAt) ? null : last.snap;
  }
  function pushVersion(rec, snap, action) {
    const n = curV(rec) + 1;
    rec.versions.push({ n, at: now(), by: me().name, role: me().role, action, snap: clone(snap) });
    return n;
  }

  /* ---------- 媒體 ---------- */
  function addMedia(meta, blobUrl, file) {
    const mid = 'm' + (state.seq++), m = Object.assign({}, meta); delete m.file; state.media[mid] = m;
    const f = file || meta.file; if (blobUrl) blobs[mid] = blobUrl; else if (f) blobs[mid] = URL.createObjectURL(f);
    if (f) idb('readwrite', s => s.put(f, mid));
    persist(); return mid;
  }
  const fileSrc = f => (!f ? '' : f.src ? f.src : f.mid ? (blobs[f.mid] || (state.media[f.mid] || {}).thumb || '') : '');
  const imgSrc = f => (!f ? '' : f.src ? f.src : f.mid ? ((state.media[f.mid] || {}).thumb || blobs[f.mid] || '') : '');

  /* ---------- 展覽 ---------- */
  const exhibit = id => state.exhibits.find(e => e.id === id);
  /* 單元以展覽最新的草稿為準（還沒上線的單元也算）。沒有單元、或指到的單元已經不在的導覽，都收在「無單元」群組；
     這個群組和單元同一層，位置記在展覽的 loose（排在第幾個單元前面） */
  const ORPHAN = '無單元';
  const unitsOf = ex => { const e = exhibit(ex); if (!e) return []; const s = cur(e); return (s && s.units) || e.units; };
  const unitLive = (ex, uid) => { const e = exhibit(ex); return !!(e && e.units.some(x => x.id === uid)); };
  const unitName = (ex, uid) => { const e = exhibit(ex), u = e && (unitsOf(ex).find(x => x.id === uid) || e.units.find(x => x.id === uid)); return u ? u.name : ''; };
  /* 導覽歸在哪一組：''＝無單元（沒選單元，或單元已經不在）、其他＝單元 id。units 不給就用 unitsOf。
     單元不在時導覽仍記著原本的單元 id，單元還原回來就會回到原單元 */
  /* 在「導覽結構」拖到別的單元：先記在展覽草稿的 unitOf（{導覽 id:{from,to}}），展覽上架／更新時才寫進導覽內容。
     from 是拖曳當時導覽自己記的單元；之後有人在導覽編輯頁改了單元，from 對不上，就以編輯頁的為準。
     unitOf 不給就用展覽最新草稿的 */
  const draftUnitOf = ex => { const e = exhibit(ex); return (e && cur(e).unitOf) || {}; };
  const placeOf = (g, unitOf) => { const u = cur(g).unit || '', o = (unitOf || draftUnitOf(g.ex))[g.id]; return o && o.from === u ? o.to : u; };
  const placeMap = (ex, unitOf) => Object.fromEntries(guidesOf(ex).map(g => [g.id, placeOf(g, unitOf)]));
  const unitKey = (g, units, unitOf) => { const u = placeOf(g, unitOf); return u && (units || unitsOf(g.ex)).some(x => x.id === u) ? u : ''; };
  const unitLabel = (g, units) => { const k = unitKey(g, units); return k === '' ? ORPHAN : (units || unitsOf(g.ex)).find(x => x.id === k).name; };
  /* 從 units 換成 next 時，會移到「無單元」的導覽（原本有單元、換過去後不在了） */
  /* 線上版本還在這個單元的導覽（已上架的那一版指到 uid） */
  /* 展覽草稿已經把它拖到別的單元的不算：展覽更新時線上版本會一起換過去 */
  const liveInUnit = (ex, uid, unitOf) => guidesOf(ex).filter(g => { const s = g.status === 'published' && liveSnap(g), o = (unitOf || {})[g.id]; return s && s.unit === uid && !(o && o.from === (cur(g).unit || '') && o.to !== uid); });
  /* 展覽換成 next 的單元後，線上版本會指到不存在單元的導覽（只看目前線上有、next 沒有的單元） */
  const liveOrphansAfter = (ex, next, unitOf) => { const e = exhibit(ex); return e.units.filter(u => !next.some(x => x.id === u.id)).flatMap(u => liveInUnit(ex, u.id, unitOf).map(g => ({ g, unit: u.name }))); };
  const orphansAfter = (ex, units, next, unitOf, nextOf) => guidesOf(ex).filter(g => unitKey(g, units, unitOf) && !unitKey(g, next, nextOf));
  /* 導覽結構（單元、順序）跟著展覽草稿走：存檔時才寫回展覽與各則導覽內容 */
  const exStructure = rec => ({ units: clone(rec.units), loose: rec.loose || 0, order: Object.fromEntries(guidesOf(rec.id).map(g => [g.id, g.order])), unitOf: {} });
  function applyStructure(rec, snap) {
    if (snap.units) rec.units = clone(snap.units);
    if (snap.loose != null) rec.loose = snap.loose;
    if (snap.order) guidesOf(rec.id).forEach(g => { if (snap.order[g.id] != null) g.order = snap.order[g.id]; });
  }
  /* 把草稿裡拖過的單元寫進導覽內容。只換單元，其他還沒上線的修改不會跟著上線：
     線上版本另存一版換好單元的；有未上線草稿的，草稿再接在後面（保留原本的存檔人與時間，待處理才認得出是誰存的） */
  function applyPlaces(rec, unitOf, units) {
    guidesOf(rec.id).forEach(g => {
      const o = (unitOf || {})[g.id]; if (!o || o.from !== (cur(g).unit || '')) return;
      const to = units.some(u => u.id === o.to) ? o.to : '', act = '更新展覽時換單元', last = g.versions[g.versions.length - 1], live = g.status === 'published' && liveSnap(g), pending = !live || g.liveV !== last.n;
      if (live) g.liveV = pushVersion(g, Object.assign({}, live, { unit: to }), act);
      if (pending) { pushVersion(g, Object.assign({}, last.snap, { unit: to }), act); Object.assign(g.versions[g.versions.length - 1], { by: last.by, role: last.role, at: last.at }); }
    });
  }
  function saveExhibit(id, data, mode) {
    const rec = exhibit(id), snap = clone(data), moved = snap.unitOf || {};
    /* 存草稿：和上一份草稿比；上架／更新：和目前線上的內容與結構比，記下前臺實際的變化 */
    const before = mode === 'draft' ? Object.assign(exStructure(rec), cur(rec)) : Object.assign({}, lastLiveSnap(rec) || cur(rec), exStructure(rec));
    before.place = placeMap(id, mode === 'draft' ? cur(rec).unitOf || {} : {}); snap.place = placeMap(id, moved);
    if (mode !== 'draft') { applyPlaces(rec, moved, snap.units || rec.units); snap.unitOf = {}; }
    const action = mode === 'publish' ? '上架' : mode === 'update' ? '更新' : '存草稿';
    const n = pushVersion(rec, snap, action);
    /* 結構（單元、順序）跟著草稿走：存草稿只記在版本裡，上架／更新才套到前臺 */
    if (mode !== 'draft') { applyStructure(rec, snap); rec.status = 'published'; rec.liveV = n; if (rec.pubAt == null) rec.pubAt = now(); }
    log(action, '展覽', id, rec.feed.name, diffExhibit(before, snap));
    commit(); return rec;
  }
  function unpublishExhibit(id) { const rec = exhibit(id); rec.status = 'unpublished'; markOff(rec); log('下架', '展覽', id, rec.feed.name, [{ label: '狀態', before: '已上架', after: '已下架' }]); commit(); }
  function restoreExhibit(id, n) {
    const rec = exhibit(id), v = rec.versions.find(x => x.n === n), before = Object.assign(exStructure(rec), cur(rec), { place: placeMap(id) });
    const snap = Object.assign({}, v.snap, { place: placeMap(id, v.snap.unitOf || {}) });
    const nn = pushVersion(rec, snap, '還原第 ' + n + ' 版');
    log('還原版本', '展覽', id, rec.feed.name, diffExhibit(before, snap)); commit(); return nn;
  }
  function addExhibit(cid) {
    const c = state.candidates.find(x => x.id === cid); if (!c) return null;
    const rec = { id: 'ex' + (state.seq++), order: Math.max(-1, ...state.exhibits.map(e => e.order)) + 1, units: [], status: 'draft', liveV: null,
      feed: { name: c.name, type: c.type, date: c.date, floor: c.floor, room: c.room, intro: c.intro }, sync: { at: now(), ok: true },
      versions: [{ n: 1, at: now(), by: me().name, role: me().role, action: '從官網加入', snap: { hero: null, heroAlt: '', card: null, extras: [], room: roomOf(c, docLive('floors').rooms), plan: null } }] };
    state.exhibits.push(rec); state.candidates = state.candidates.filter(x => x.id !== cid);
    log('新增展覽（草稿）', '展覽', rec.id, c.name, [{ label: '展覽', before: '', after: c.name }]); commit(); return rec;
  }
  function syncExhibit(id) { const rec = exhibit(id); rec.sync = { at: now(), ok: true }; log('重新同步官網資料', '展覽', id, rec.feed.name); commit(); }
  function moveExhibit(id, dir) {
    const list = state.exhibits.slice().sort((a, b) => a.order - b.order), i = list.findIndex(e => e.id === id), j = i + dir;
    if (j < 0 || j >= list.length) return false;
    [list[i], list[j]] = [list[j], list[i]]; list.forEach((e, k) => { e.order = k; });
    log('調整順序', '展覽', id, exhibit(id).feed.name, [{ label: '順序', before: '第 ' + (i + 1) + ' 個', after: '第 ' + (j + 1) + ' 個' }]); commit(); return true;
  }
  function addUnit(ex, name) { const e = exhibit(ex), u = { id: 'u' + (state.seq++) + 'n', name }; e.units.push(u); log('新增單元', '展覽', ex, e.feed.name, [{ label: '單元', before: '', after: name }]); commit(); return u; }
  function renameUnit(ex, uid, name) { const e = exhibit(ex), u = e.units.find(x => x.id === uid), b = u.name; u.name = name; log('修改單元名稱', '展覽', ex, e.feed.name, [{ label: '單元', before: b, after: name }]); commit(); }
  function moveUnit(ex, uid, dir) {
    const e = exhibit(ex), i = e.units.findIndex(x => x.id === uid), j = i + dir; if (j < 0 || j >= e.units.length) return false;
    [e.units[i], e.units[j]] = [e.units[j], e.units[i]];
    log('調整單元順序', '展覽', ex, e.feed.name, [{ label: e.units[j].name, before: '第 ' + (i + 1) + ' 個', after: '第 ' + (j + 1) + ' 個' }]); commit(); return true;
  }
  function deleteUnit(ex, uid) { const e = exhibit(ex), u = e.units.find(x => x.id === uid); e.units = e.units.filter(x => x.id !== uid); log('刪除單元', '展覽', ex, e.feed.name, [{ label: '單元', before: u.name, after: '' }]); commit(); }

  /* ---------- 導覽內容 ---------- */
  const guide = id => state.guides.find(g => g.id === id);
  const guidesOf = ex => state.guides.filter(g => g.ex === ex).sort((a, b) => a.order - b.order);
  const guideName = rec => cur(rec).name.zh || '未命名的導覽內容';
  /* 導覽內容在哪裡：樓層、展區留空就跟著展覽選的展區，展覽還沒選就用官網寫的展室。
     s＝導覽的一個版本，exSnap、rooms＝要看的展覽版本與展區（不給就是展覽最新草稿與線上的展區） */
  function guidePlace(ex, s, exSnap, rooms) {
    const e = exhibit(ex), rm = (rooms || zones())[(exSnap || cur(e)).room], home = rm ? { floor: rm.floor, zone: rm.name } : { floor: e.feed.floor, zone: feedRoom(e.feed) };
    const floor = (s && s.floor) || home.floor;
    return { floor, zone: (s && s.zone.trim()) || (floor === home.floor ? home.zone : '') };
  }
  function blankGuide(ex, unit) {
    return { name: { zh: '', en: '', ja: '', ko: '' }, text: { zh: '', en: '', ja: '', ko: '' }, tr: {}, unit: unit || '', kind: 'voice', no: '',
      floor: '', zone: '', img: null, alt: '', more: [], audio: {}, trackText: {}, pin: null, maint: { on: false, note: '' } };
  }
  function findNo(no, exceptId) { return no ? state.guides.find(g => g.id !== exceptId && cur(g).no === no) || null : null; }
  function nextFreeNo(ex) {
    const used = new Set(state.guides.map(g => cur(g).no).filter(Boolean));
    const mine = guidesOf(ex).map(g => +cur(g).no).filter(Boolean);
    let n = mine.length ? Math.max(...mine) + 1 : 101;
    while (used.has(String(n).padStart(3, '0')) && n < 999) n++;
    return String(n).padStart(3, '0');
  }
  /* mode：draft｜publish｜update。id 為空＝新增。回傳紀錄 */
  /* 導覽自己的單元改過了：展覽草稿裡先前拖曳的那一筆作廢，免得之後改回原單元時又被拖曳紀錄蓋掉 */
  function dropMove(rec) { const o = draftUnitOf(rec.ex); if (o[rec.id]) delete o[rec.id]; }
  function saveGuide(id, ex, snap, mode) {
    const action = mode === 'publish' ? '上架' : mode === 'update' ? '更新' : '存草稿';
    let rec = id && guide(id), changes;
    if (!rec) {
      rec = { id: 'n' + (state.seq++), ex, order: Math.max(-1, ...guidesOf(ex).map(g => g.order)) + 1, role: '', status: 'draft', liveV: null, versions: [{ n: 1, at: now(), by: me().name, role: me().role, action: mode === 'draft' ? '建立草稿' : action, snap: clone(snap) }] };
      state.guides.push(rec); changes = diffGuide(blankGuide(ex, snap.unit), snap, ex);
      if (mode !== 'draft') { rec.status = 'published'; rec.liveV = 1; rec.pubAt = now(); }
      log(mode === 'draft' ? '新增（草稿）' : '新增並上架', '導覽內容', rec.id, guideName(rec), changes);
    } else {
      const base = mode === 'draft' ? cur(rec) : lastLiveSnap(rec) || blankGuide(rec.ex, snap.unit);
      changes = diffGuide(base, snap, rec.ex);
      if ((cur(rec).unit || '') !== (snap.unit || '')) dropMove(rec);
      const n = pushVersion(rec, snap, action);
      if (mode !== 'draft') { rec.status = 'published'; rec.liveV = n; if (rec.pubAt == null) rec.pubAt = now(); }
      log(action, '導覽內容', rec.id, guideName(rec), changes);
    }
    commit(); return rec;
  }
  /* 批次上下架：ids 已排除不能處理的，回傳處理了幾則 */
  function bulkGuides(ids, mode) {
    ids.forEach(id => { const rec = guide(id), before = STATUS[statusOf(rec)].label, base = lastLiveSnap(rec) || blankGuide(rec.ex, cur(rec).unit);
      const ch = [{ label: '狀態', before, after: mode === 'publish' ? '已上架' : '已下架' }];
      if (mode === 'publish') { ch.push(...diffGuide(base, cur(rec), rec.ex)); const n = pushVersion(rec, cur(rec), '批次上架'); rec.status = 'published'; rec.liveV = n; if (rec.pubAt == null) rec.pubAt = now(); }
      else { rec.status = 'unpublished'; markOff(rec); }
      log(mode === 'publish' ? '批次上架' : '批次下架', '導覽內容', id, guideName(rec), ch); });
    commit(); return ids.length;
  }
  function unpublishGuide(id) { const rec = guide(id); rec.status = 'unpublished'; markOff(rec); log('下架', '導覽內容', id, guideName(rec), [{ label: '狀態', before: '已上架', after: '已下架' }]); commit(); }
  function restoreGuide(id, n) {
    const rec = guide(id), v = rec.versions.find(x => x.n === n), before = cur(rec);
    if ((before.unit || '') !== (v.snap.unit || '')) dropMove(rec);
    const nn = pushVersion(rec, v.snap, '還原第 ' + n + ' 版');
    log('還原版本', '導覽內容', id, guideName(rec), diffGuide(before, v.snap, rec.ex)); commit(); return nn;
  }
  function deleteGuide(id) { const rec = guide(id); state.guides = state.guides.filter(g => g.id !== id); log('刪除', '導覽內容', id, guideName(rec), [{ label: '狀態', before: STATUS[statusOf(rec)].label, after: '已刪除' }]); commit(); }
  function moveGuide(id, dir) {
    const rec = guide(id), sibs = guidesOf(rec.ex).filter(g => unitKey(g) === unitKey(rec)), i = sibs.findIndex(g => g.id === id), j = i + dir;
    if (j < 0 || j >= sibs.length) return false;
    const a = sibs[i].order, b = sibs[j].order; sibs[i].order = b; sibs[j].order = a;
    log('調整順序', '導覽內容', id, guideName(rec), [{ label: '順序', before: '第 ' + (i + 1) + ' 則', after: '第 ' + (j + 1) + ' 則' }]); commit(); return true;
  }

  /* ---------- 多語狀態 ---------- */
  function trState(snap, l) {
    const t = snap.tr[l], has = hasTr(snap, l);
    if (!t && !has) return 'none';
    if (!t) return 'draft';
    if (t.src !== srcKey(snap)) return 'stale';
    return t.s;
  }

  /* ---------- 翻譯記憶：已經有人翻過、繁中一字不差的那一份（含各版本），找不到回空字串 ---------- */
  function trMemory(zh, l) {
    const key = (zh || '').trim(); if (!key) return '';
    let hit = '';
    const walk = o => {
      if (hit || !o || typeof o !== 'object') return;
      if (typeof o.zh === 'string' && o.zh.trim() === key && typeof o[l] === 'string' && o[l].trim()) { hit = o[l]; return; }
      for (const k in o) if (k !== 'audit' && k !== 'media' && k !== 'auth') walk(o[k]);
    };
    walk(state); return hit;
  }

  /* ---------- 地圖位置 ---------- */
  /* 導覽內容、手語影片的位置在自己的版本裡（最新草稿）；路線站點是多條路線共用的資料，位置在 state.pins，套用就生效 */
  const pinOwner = id => guide(id) || item('signs', id);
  const pin = id => { const r = pinOwner(id); return (r ? cur(r).pin : state.pins[id]) || null; };
  const cleanPin = p => (p ? { floor: p.floor, x: Math.round(p.x), y: Math.round(p.y) } : null);
  const pinText = p => (p ? p.floor + '（' + p.x + ', ' + p.y + '）' + (p.tbd ? '・位置待確認' : '') : '未設定');
  const pinTbd = id => { const p = pin(id); return !p || !!p.tbd; };
  /* 位置改過、還沒上線 */
  const pinWait = id => { const r = pinOwner(id), l = r && r.status === 'published' && liveSnap(r); return !!l && pinText(l.pin) !== pinText(cur(r).pin); };
  const allPins = () => state.guides.concat(state.signs).map(r => [r.id, cur(r).pin]).concat(Object.entries(state.pins)).filter(x => x[1]);
  /* 路線站點 */
  function setPin(id, p, type, name) {
    const b = state.pins[id]; if (p) state.pins[id] = cleanPin(p); else delete state.pins[id];
    log(p ? '設定地圖位置' : '清除地圖位置', type, id, name, [{ label: '地圖位置', before: pinText(b), after: pinText(state.pins[id]) }]); commit();
  }
  /* 導覽內容、手語影片：把位置存成新的一版草稿。放到別的樓層時，導覽內容的樓層一起改（和編輯頁相同） */
  const pinFloor = (ex, snap, p) => { if (!p || p.floor === guidePlace(ex, snap).floor || !/^[124]F$/.test(p.floor)) return false; snap.floor = p.floor === guidePlace(ex).floor ? '' : p.floor; return true; };
  function savePin(id, p, signDiff) {
    const g = guide(id), snap = clone(cur(pinOwner(id))); snap.pin = cleanPin(p);
    if (g) { pinFloor(g.ex, snap, p); return saveGuide(id, g.ex, snap, 'draft'); }
    return saveItem('signs', id, snap, 'draft', signDiff);
  }

  /* ---------- 共用：有版本的清單（手語影片、主題路線） ---------- */
  const COLL = {
    signs: { type: '手語影片', prefix: 'sv', name: s => s.title || '未命名的手語影片' },
    routes: { type: '主題路線', prefix: 'rt', name: s => s.name.zh || '未命名的路線' },
  };
  const item = (c, id) => state[c].find(x => x.id === id);
  /* 依排列順序；ids 不給就用最新草稿的順序。清單裡還沒有的（新增的）排在最後 */
  const itemsOf = (c, ids) => { const o = ids || cur(state.docs[c]).ids, at = x => { const i = o.indexOf(x.id); return i < 0 ? o.length + x.order : i; }; return state[c].slice().sort((a, b) => at(a) - at(b)); };
  const itemName = (c, rec) => COLL[c].name(cur(rec));
  /* mode：draft｜publish｜update；id 為空＝新增；diff(a,b)＝異動內容 */
  function saveItem(c, id, snap, mode, diff, blank) {
    const action = mode === 'publish' ? '上架' : mode === 'update' ? '更新' : '存草稿', T = COLL[c].type;
    let rec = id && item(c, id);
    if (!rec) {
      rec = { id: COLL[c].prefix + 'n' + (state.seq++), order: Math.max(-1, ...state[c].map(x => x.order)) + 1, status: 'draft', liveV: null, versions: [{ n: 1, at: now(), by: me().name, role: me().role, action: mode === 'draft' ? '建立草稿' : action, snap: clone(snap) }] };
      state[c].push(rec);
      if (mode !== 'draft') { rec.status = 'published'; rec.liveV = 1; rec.pubAt = now(); }
      log(mode === 'draft' ? '新增（草稿）' : '新增並上架', T, rec.id, itemName(c, rec), diff(blank, snap));
    } else {
      const ch = diff(mode === 'draft' ? cur(rec) : lastLiveSnap(rec) || blank || cur(rec), snap), n = pushVersion(rec, snap, action);
      if (mode !== 'draft') { rec.status = 'published'; rec.liveV = n; if (rec.pubAt == null) rec.pubAt = now(); }
      log(action, T, rec.id, itemName(c, rec), ch);
    }
    commit(); return rec;
  }
  function unpublishItem(c, id) { const rec = item(c, id); rec.status = 'unpublished'; markOff(rec); log('下架', COLL[c].type, id, itemName(c, rec), [{ label: '狀態', before: '已上架', after: '已下架' }]); commit(); }
  function restoreItem(c, id, n, diff) { const rec = item(c, id), v = rec.versions.find(x => x.n === n), ch = diff(cur(rec), v.snap), nn = pushVersion(rec, v.snap, '還原第 ' + n + ' 版'); log('還原版本', COLL[c].type, id, itemName(c, rec), ch); commit(); return nn; }
  function deleteItem(c, id) { const rec = item(c, id); state[c] = state[c].filter(x => x.id !== id); log('刪除', COLL[c].type, id, itemName(c, rec), [{ label: '狀態', before: STATUS[statusOf(rec)].label, after: '已刪除' }]); commit(); }

  /* ---------- 共用：頁面層級的內容 ---------- */
  const DOCS = { i18n: '介面語言與翻譯', privacy: '隱私權政策與個資聲明', home: '首頁管理', hours: '開放時間與休館日', pre: '參觀前先聽', events: '今日活動', faq: '常見問題', floors: '樓層底圖與展區', places: '設施點位', paths: '路徑', site: '園區與離館交通', signs: '手語影片順序', routes: '主題路線順序' };
  const doc = k => state.docs[k];
  const docLive = k => liveSnap(state.docs[k]) || cur(state.docs[k]);
  const feedRoom = feed => (feed.room || '').replace(/（.*$/, '');
  /* 展區名稱不含樓層：畫面上會自己加「1F」，填「1F 大廳」「１樓大廳」就去掉前面的樓層。只寫樓層的不動 */
  function zoneName(floor, name) {
    const n = (name || '').trim(), i = '124'.indexOf(floor[0]); if (i < 0) return n;
    return n.replace(new RegExp('^(?:[' + '124'[i] + '１２４'[i] + ']\\s*(?:[FfＦｆ](?![A-Za-z])|樓)|' + '一二四'[i] + '樓)[\\s・:：\\-－—]*(?=.)'), '');
  }
  /* 官網寫的展室對到哪一個展區（「第三特展室（走廊另有延伸展區）」→ r3）；對不到就空著，由館方選 */
  function roomOf(feed, rooms) { return Object.keys(rooms).find(k => rooms[k].floor === feed.floor && (feed.room || '').startsWith(rooms[k].name)) || ''; }
  /* 已經更新到線上的展區；展覽只能選這些 */
  const zones = () => docLive('floors').rooms;
  /* 哪些展覽用到這個展區：草稿或線上選了它都算 */
  const zoneExs = k => state.exhibits.filter(e => cur(e).room === k || (e.status === 'published' && (liveSnap(e) || {}).room === k));
  /* 展櫃平面圖記在展覽裡（s＝展覽的一個版本）：null｜{builtin,name}（前臺原本畫好的，只適用第一特展室）｜{mid,name,size,w,h,at:{x,y,w,rot}}。
     at 是圖在那一層底圖上的中心點、寬度（底圖像素）與順時針角度；高度照圖檔比例。還沒選展區就不顯示 */
  const planOf = s => (s && s.room && s.plan && (!s.plan.builtin || s.room === 'r1') ? s.plan : null);
  function planLabel(s) { const p = planOf(s); return !p ? '' : p.builtin ? p.name : p.name + '（中心 ' + Math.round(p.at.x) + ', ' + Math.round(p.at.y) + '，寬 ' + Math.round(p.at.w) + '，' + p.at.rot + ' 度）'; }
  function planSvg(s) {
    const p = planOf(s); if (!p) return ''; if (p.builtin) return window.SEED.zjPlan;
    const src = fileSrc(p), h = p.at.w * p.h / p.w; if (!src) return '';
    return '<image href="' + src + '" x="' + (p.at.x - p.at.w / 2) + '" y="' + (p.at.y - h / 2) + '" width="' + p.at.w + '" height="' + h + '" preserveAspectRatio="none" transform="rotate(' + p.at.rot + ' ' + p.at.x + ' ' + p.at.y + ')"/>';
  }
  /* 每個展區現在是哪一檔：{展區: {id, snap}}。草稿可能有兩檔選同一區（換檔前先準備），這時顯示 first 指定的那檔，
     沒指定就顯示準備換進來的那檔。over＝{id, snap}：編輯中還沒存的內容 */
  function roomUse(mode, first, over) {
    const out = {}, rank = {};
    state.exhibits.slice().sort((a, b) => a.order - b.order).forEach(e => {
      const s = over && over.id === e.id ? over.snap : viewSnap(e, e.id, mode); if (!s || !s.room) return;
      const n = e.id === first ? 2 : (liveSnap(e) || {}).room === s.room ? 0 : 1;
      if (!out[s.room] || n >= rank[s.room]) { out[s.room] = { id: e.id, snap: s }; rank[s.room] = n; }
    });
    return out;
  }
  /* 這個展區目前有沒有別檔已上架的展覽；有就不能再上架一檔 */
  const roomClash = (id, room) => (room && state.exhibits.find(e => e.id !== id && e.status === 'published' && (liveSnap(e) || {}).room === room)) || null;
  function applyLive(k) { if (k === 'floors') { const m = liveSnap(state.docs.floors).maps; Object.keys(state.maps).forEach(f => { if (m[f]) state.maps[f] = { src: m[f].src, w: m[f].w, h: m[f].h, name: m[f].name }; }); } }
  function saveDoc(k, snap, mode, diff) {
    const rec = doc(k), action = mode === 'publish' ? '上架' : mode === 'update' ? '更新' : '存草稿', ch = diff(mode === 'draft' ? cur(rec) : lastLiveSnap(rec) || cur(rec), snap), n = pushVersion(rec, snap, action);
    if (mode !== 'draft') { rec.status = 'published'; rec.liveV = n; applyLive(k); }
    log(action, DOCS[k], k, DOCS[k], ch); commit(); return rec;
  }
  function restoreDoc(k, n, diff) { const rec = doc(k), v = rec.versions.find(x => x.n === n), ch = diff(cur(rec), v.snap), nn = pushVersion(rec, v.snap, '還原第 ' + n + ' 版'); log('還原版本', DOCS[k], k, DOCS[k], ch); commit(); return nn; }

  /* ---------- 路線站點（共用資料，改了所有路線一起更新） ---------- */
  const stop = id => state.stops.find(x => x.id === id);
  const routesOfStop = id => state.routes.filter(r => cur(r).stops.some(s => s.id === id));
  function saveStop(id, data) {
    let rec = id && stop(id); const isNew = !rec;
    if (isNew) { rec = { id: 'rs_n' + (state.seq++), name: '', img: null, alt: '', text: '', zone: '', floor: '2F', guide: '' }; state.stops.push(rec); }
    const lab = { name: '站名', text: '說明', zone: '展區', guide: '對應的導覽內容', alt: '圖片替代文字' }, ch = [];
    Object.keys(lab).forEach(k => { const b = k === 'guide' ? (rec[k] ? guideNameById(rec[k]) : '') : rec[k], a = k === 'guide' ? (data[k] ? guideNameById(data[k]) : '') : data[k]; if ((b || '') !== (a || '')) ch.push({ label: lab[k], before: b || '', after: a || '' }); });
    if (fileLabel(rec.img) !== fileLabel(data.img)) ch.push({ label: '圖片', before: fileLabel(rec.img), after: fileLabel(data.img) });
    Object.assign(rec, data);
    log(isNew ? '新增站點' : '修改站點', '路線站點', rec.id, rec.name, ch); commit(); return rec;
  }
  const guideNameById = id => { const g = guide(id); return g ? guideName(g) : ''; };
  /* 路線上架／更新時，把路線草稿裡改過的站點寫進共用的站點資料。map：{站點 id: 站點資料} */
  function applyStops(map) {
    Object.entries(map || {}).forEach(([id, data]) => {
      if (!stop(id)) state.stops.push({ id, name: '', img: null, alt: '', text: '', zone: '', floor: '2F', guide: '' });
      const rec = stop(id), isNew = !rec.name;
      const lab = { name: '站名', text: '說明', zone: '展區', guide: '對應的導覽內容', alt: '圖片替代文字' }, ch = [];
      Object.keys(lab).forEach(k => { const b = k === 'guide' ? (rec[k] ? guideNameById(rec[k]) : '') : rec[k], a = k === 'guide' ? (data[k] ? guideNameById(data[k]) : '') : data[k]; if ((b || '') !== (a || '')) ch.push({ label: lab[k], before: b || '', after: a || '' }); });
      if (fileLabel(rec.img) !== fileLabel(data.img)) ch.push({ label: '圖片', before: fileLabel(rec.img), after: fileLabel(data.img) });
      Object.assign(rec, data);
      if (ch.length) log(isNew ? '新增站點' : '修改站點', '路線站點', id, rec.name, ch);
    });
  }
  const newStopId = () => 'rs_n' + (state.seq++);

  /* ---------- 官網資料同步 ---------- */
  function syncFeed(k, label) { state[k].sync = { at: now(), ok: true }; log('重新同步官網資料', label, k, label); commit(); }

  /* ---------- 內容編輯存好、還沒上線的草稿（給內容管理者與系統管理員上架或更新） ----------
     線上那一版之後有內容編輯存的草稿就算，回傳最近的那一版；之後別人接著存草稿（例如只確認位置）也還在清單上，
     直到上架或更新。下架過的只算下架之後才存的草稿 */
  const byEditor = v => v.role ? v.role === 'editor' : state.users.some(u => u.name === v.by && u.role === 'editor');
  function editorPending(rec) {
    return rec.versions.filter(v => (rec.liveV == null || v.n > rec.liveV) && byEditor(v) && (rec.status !== 'unpublished' || !rec.offAt || v.at > rec.offAt)).pop() || null;
  }

  /* ---------- 檢核與「缺什麼」 ---------- */
  /* 導覽內容的圖片：第一張是主圖（img、alt），其餘放在 more（[{img, alt}]）。altMiss＝缺替代文字的是第幾張（從 0 起算） */
  const guideImgs = s => [{ img: s.img, alt: s.alt || '' }].concat(s.more || []);
  const altMiss = s => guideImgs(s).map((x, i) => ((x.alt || '').trim() ? -1 : i)).filter(i => i >= 0);
  const altField = i => (i ? 'f-alt-' + i : 'f-alt');
  function guideIssues(rec) {
    const s = cur(rec);
    return {
      audio: s.kind === 'voice' && !s.audio.zh,
      tr: FOREIGN.some(l => trState(s, l) !== 'reviewed'),   /* 未建立、AI 待審、待審核、待更新都算缺翻譯（和待處理同一個定義） */
      alt: altMiss(s).length > 0,
      pin: !s.pin,
    };
  }
  const ISSUE = { audio: '缺音檔', tr: '缺翻譯', alt: '缺替代文字', pin: '位置待確認' };
  /* 上架檢核：must＝沒過不能上架；advice＝提醒，不擋 */
  function guideChecks(snap, id) {
    const voice = snap.kind === 'voice', dup = findNo(snap.no, id), txt = voice ? '逐字稿' : '介紹文字', noAlt = altMiss(snap), many = (snap.more || []).length > 0;
    const must = [
      { key: 'name', field: 'f-name-zh', label: '名稱', ok: !!snap.name.zh.trim(), todo: '填寫繁體中文名稱' },
      { key: 'text', field: 'f-text-zh', label: '繁體中文' + txt, ok: !!snap.text.zh.trim(), todo: voice ? '填寫逐字稿，聽不到聲音的觀眾才看得到內容' : '填寫介紹文字' },
      { key: 'img', field: 'f-img', label: '圖片', ok: !!snap.img, todo: '上傳一張圖片' },
      { key: 'alt', field: altField(noAlt[0] || 0), label: '圖片替代文字', ok: !noAlt.length, todo: (many && noAlt.length ? '第 ' + noAlt.map(i => i + 1).join('、') + ' 張還沒填。' : '') + '描述圖片內容，使用報讀軟體的觀眾才知道這張圖是什麼' },
    ];
    if (voice) {
      must.push({ key: 'no', field: 'f-no', label: '三位數編號', ok: /^\d{3}$/.test(snap.no) && !dup, todo: dup ? snap.no + ' 已被〈' + guideName(dup) + '〉使用' : '填寫三位數編號' });
      must.push({ key: 'audio', field: 'f-audio-zh', label: '中文音檔', ok: !!snap.audio.zh, todo: '上傳中文音檔' });
    }
    const advice = [];
    FOREIGN.forEach(l => {
      const st = trState(snap, l), n = state.langs.find(x => x.k === l).n;
      if (st === 'ai' || st === 'draft') advice.push({ key: 'tr-' + l, lang: l, field: 'f-text-' + l, label: n + ' 尚未審核', todo: '審核前，前臺會標示「AI 翻譯」' });
      if (st === 'stale') advice.push({ key: 'tr-' + l, lang: l, field: 'f-text-' + l, label: n + ' 需要更新', todo: '繁體中文改過了，這個語言還是舊的' });
    });
    Object.keys(snap.audio).forEach(k => {
      const t = state.tracks.find(x => x.k === k); if (!t || k === 'zh') return;
      const has = t.ui ? (snap.text[t.ui] || '').trim() : (snap.trackText[k] || '').trim();
      if (!has) advice.push({ key: 'tt-' + k, field: t.ui ? 'f-text-' + t.ui : 'f-track-' + k, lang: t.ui || '', label: t.n + '音檔沒有逐字稿', todo: '補上逐字稿，聽不到聲音的觀眾才看得到內容' });
    });
    if (!snap.pin) advice.push({ key: 'pin', field: 'f-pin', label: '地圖位置待確認', todo: '設定後，觀眾才能在地圖上找到這一則' });
    return { must, advice, ready: must.every(m => m.ok), done: must.filter(m => m.ok).length };
  }

  /* ---------- 差異（版本比對與異動紀錄共用） ---------- */
  const fileLabel = f => (f ? f.name + (f.dur ? '（' + fmtDur(f.dur) + '）' : '') : '');
  const fmtDur = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  function diffGuide(a, b, ex) {
    const out = [], add = (label, x, y, long) => { if ((x || '') !== (y || '')) out.push({ label, before: x || '', after: y || '', long: !!long }); };
    const L = state.langs, un = u => (u ? unitName(ex, u) || ORPHAN : ORPHAN);
    L.forEach(l => add('名稱（' + l.n + '）', a.name[l.k], b.name[l.k]));
    L.forEach(l => add('內容（' + l.n + '）', a.text[l.k], b.text[l.k], true));
    L.forEach(l => add('介紹文字（' + l.n + '）', (a.desc || {})[l.k], (b.desc || {})[l.k], true));
    FOREIGN.forEach(l => add('翻譯狀態（' + L.find(x => x.k === l).n + '）', TR_STATE[trState(a, l)].label, TR_STATE[trState(b, l)].label));
    add('導覽類型', a.kind === 'voice' ? '語音導覽' : '文字導覽', b.kind === 'voice' ? '語音導覽' : '文字導覽');
    add('三位數編號', a.no, b.no);
    add('所屬單元', un(a.unit), un(b.unit));
    { const f = '跟著展覽'; add('樓層', a.floor || f, b.floor || f); add('展區', a.zone || f, b.zone || f); }
    add('圖片', fileLabel(a.img), fileLabel(b.img)); add('圖片替代文字', a.alt, b.alt);
    const am = a.more || [], bm = b.more || [];
    for (let i = 0; i < Math.max(am.length, bm.length); i++) { const x = am[i] || {}, y = bm[i] || {}, n = '（第 ' + (i + 2) + ' 張）'; add('圖片' + n, fileLabel(x.img), fileLabel(y.img)); add('圖片替代文字' + n, x.alt, y.alt); }
    state.tracks.forEach(t => {
      add('音檔（' + t.n + '）', fileLabel(a.audio[t.k]), fileLabel(b.audio[t.k]));
      if (!t.ui) add('逐字稿（' + t.n + '）', a.trackText[t.k], b.trackText[t.k], true);
    });
    add('地圖位置', pinText(a.pin), pinText(b.pin));
    add('文物維護中', a.maint.on ? '是' : '否', b.maint.on ? '是' : '否'); add('維護說明', a.maint.note, b.maint.note);
    return out;
  }
  function diffExhibit(a, b) {
    const out = [], add = (label, x, y) => { if ((x || '') !== (y || '')) out.push({ label, before: x || '', after: y || '' }); };
    add('主圖', fileLabel(a.hero), fileLabel(b.hero)); add('主圖替代文字', a.heroAlt, b.heroAlt); add('橫式圖', fileLabel(a.card), fileLabel(b.card));
    const rn = o => ((docLive('floors').rooms[o.room] || {}).name || ''); add('展區', rn(a), rn(b)); add('展櫃平面圖', planLabel(a), planLabel(b));
    add('補充資料', a.extras.map(x => x.name).join('、'), b.extras.map(x => x.name).join('、'));
    if (a.units && b.units) add('單元', a.units.map(u => u.name).join('、'), b.units.map(u => u.name).join('、'));
    if (a.units && b.units && a.loose != null && b.loose != null && a.loose !== b.loose) { const at = (o) => (o.loose >= o.units.length ? (o.units.length ? '所有單元後面' : '') : '「' + o.units[o.loose].name + '」前面'); add('「' + ORPHAN + '」的位置', at(a), at(b)); }
    if (a.place && b.place && a.units && b.units) {
      /* 換單元：只列兩邊都有的導覽；單元改名不算 */
      const at = (o, id) => o.units.find(u => u.id === o.place[id]), nm = u => (u ? u.name : ORPHAN);
      const mv = Object.keys(b.place).filter(id => guide(id) && a.place[id] != null && (at(a, id) || {}).id !== (at(b, id) || {}).id);
      if (mv.length) out.push({ label: '導覽所屬單元', before: mv.map(id => guideName(guide(id)) + '：' + nm(at(a, id))).join('\n'), after: mv.map(id => guideName(guide(id)) + '：' + nm(at(b, id))).join('\n'), long: true });
    }
    if (a.order && b.order) {
      /* 只比兩邊都有的導覽：舊版本沒有的新導覽不算順序變動 */
      const both = id => guide(id) && a.order[id] != null && b.order[id] != null;
      const seq = o => Object.keys(o).filter(both).sort((x, y) => o[x] - o[y]).map(id => guideName(guide(id))).join('、');
      if (seq(a.order) !== seq(b.order)) out.push({ label: '導覽內容順序', before: seq(a.order), after: seq(b.order), long: true });
    }
    return out;
  }

  /* ---------- 後臺登入 ---------- */
  const lockLeft = login => { const t = state.auth.lock[login]; const ms = t ? new Date(t) - Date.now() : 0; return ms > 0 ? ms : 0; };
  /* 回傳 {ok} 或 {err:'net'|'locked'|'bad'|'off', left, fails} */
  function login(id, pw) {
    const a = state.auth, sec = state.security, key = (id || '').trim().toLowerCase(), u = state.users.find(x => x.login.toLowerCase() === key);
    const who = { by: u ? u.name : key || '（未填帳號）', role: u ? ROLES[u.role].name : '' };
    if (sec.netOn && a.net === 'out') { log('登入被擋', '後臺登入', 'login', key, [{ label: '原因', before: '', after: '不在可登入的網段（' + ipNow() + '）' }], who); commit(); return { err: 'net' }; }
    if (lockLeft(key)) return { err: 'locked', left: lockLeft(key) };
    if (a.lock[key]) { delete a.lock[key]; a.fails[key] = 0; }
    if (!u || u.pwh !== pwHash(pw)) {
      a.fails[key] = (a.fails[key] || 0) + 1;
      log('登入失敗', '後臺登入', 'login', key, [{ label: '原因', before: '', after: (u ? '密碼不正確' : '沒有這個帳號') + '（第 ' + a.fails[key] + ' 次）' }], who);
      if (a.fails[key] >= sec.lockN) {
        a.lock[key] = new Date(Date.now() + sec.lockMin * 60000).toISOString();
        log('帳號鎖定', '後臺登入', 'login', key, [{ label: '鎖定', before: '', after: '連續錯誤 ' + sec.lockN + ' 次，鎖定 ' + sec.lockMin + ' 分鐘' }], who);
        commit(); return { err: 'locked', left: lockLeft(key), justLocked: true };
      }
      commit(); return { err: 'bad', fails: a.fails[key], max: sec.lockN };
    }
    if (!u.active) { log('登入被擋', '後臺登入', 'login', key, [{ label: '原因', before: '', after: '帳號已停用' }], who); commit(); return { err: 'off' }; }
    a.fails[key] = 0; a.session = true; state.uid = u.id; u.last = now();
    log('登入', '後臺登入', 'login', key); commit(); return { ok: true };
  }
  function logout() { log('登出', '後臺登入', 'login', me().login); state.auth.session = false; commit(); }
  function setNet(v) { state.auth.net = v; commit(); }

  /* ---------- 帳號與權限 ---------- */
  const exNames = ids => ids.map(id => (exhibit(id) || { feed: { name: id } }).feed.name).join('、');
  function pwProblem(pw) {
    const s = state.security;
    if ((pw || '').length < s.pwMin) return '密碼至少要 ' + s.pwMin + ' 個字元';
    if (s.pwMix && !(/[A-Za-z]/.test(pw) && /\d/.test(pw))) return '密碼要同時有英文字母和數字';
    return '';
  }
  function addUser(o) {
    const u = { id: 'u' + (state.seq++), name: o.name, login: o.login, email: o.email, unit: o.unit, role: o.role, exhibits: o.role === 'editor' ? o.exhibits.slice() : [], active: true, last: '', pwh: pwHash(o.pw) };
    state.users.push(u);
    log('新增帳號', '帳號與權限', u.id, u.name, [{ label: '帳號', before: '', after: u.login }, { label: '角色', before: '', after: ROLES[u.role].name }].concat(u.exhibits.length ? [{ label: '負責展覽', before: '', after: exNames(u.exhibits) }] : []));
    commit(); return u;
  }
  function updateUser(id, o) {
    const u = state.users.find(x => x.id === id), ch = [];
    const ex = o.role === 'editor' ? o.exhibits.slice() : [];
    [['name', '姓名'], ['email', 'Email'], ['unit', '單位']].forEach(([k, l]) => { if ((u[k] || '') !== (o[k] || '')) ch.push({ label: l, before: u[k] || '', after: o[k] || '' }); });
    if (u.role !== o.role) ch.push({ label: '角色', before: ROLES[u.role].name, after: ROLES[o.role].name });
    if (exNames(u.exhibits) !== exNames(ex)) ch.push({ label: '負責展覽', before: exNames(u.exhibits), after: exNames(ex) });
    Object.assign(u, { name: o.name, email: o.email, unit: o.unit, role: o.role, exhibits: ex });
    log('修改帳號', '帳號與權限', u.id, u.name, ch); commit(); return ch.length;
  }
  function setUserActive(id, on) { const u = state.users.find(x => x.id === id); u.active = on; log(on ? '啟用帳號' : '停用帳號', '帳號與權限', id, u.name, [{ label: '狀態', before: on ? '停用' : '啟用', after: on ? '啟用' : '停用' }]); commit(); }
  function resetPw(id, pw) { const u = state.users.find(x => x.id === id); u.pwh = pwHash(pw); delete state.auth.lock[u.login]; state.auth.fails[u.login] = 0; log('重設密碼', '帳號與權限', id, u.name, [{ label: '密碼', before: '', after: '已重設' }]); commit(); }
  function unlockUser(id) { const u = state.users.find(x => x.id === id); delete state.auth.lock[u.login]; state.auth.fails[u.login] = 0; log('解除鎖定', '帳號與權限', id, u.name, [{ label: '鎖定', before: '鎖定中', after: '已解除' }]); commit(); }
  function setSecurity(next, changes) { state.security = next; log('修改設定', '帳號安全', 'security', '帳號安全', changes); commit(); }

  /* ---------- 回饋、會員 ---------- */
  function setRead(ids, read) {
    const list = state.feedback.filter(f => ids.includes(f.id) && f.read !== read); if (!list.length) return 0;
    list.forEach(f => { f.read = read; log(read ? '標記已讀' : '標記未讀', '意見回饋', f.id, f.type + '：' + f.text.slice(0, 16) + (f.text.length > 16 ? '…' : ''), [{ label: '狀態', before: read ? '未讀' : '已讀', after: read ? '已讀' : '未讀' }]); });
    commit(); return list.length;
  }
  function setFeedbackTypes(list) { const b = state.feedbackTypes.join('、'); state.feedbackTypes = list; log('修改設定', '意見回饋', 'fbtypes', '回饋類型選項', [{ label: '回饋類型', before: b, after: list.join('、') }]); commit(); }
  function setMemberActive(id, on) { const m = state.members.find(x => x.id === id); m.active = on; log(on ? '恢復會員' : '停用會員', '會員', id, m.who, [{ label: '狀態', before: on ? '停用' : '使用中', after: on ? '使用中' : '停用' }]); commit(); }
  function setLoginMethods(next, changes) { state.loginMethods = next; log('修改設定', '會員', 'login-methods', '登入方式', changes); commit(); }

  /* ---------- 全站設定（立即生效、不分草稿；每次寫入記異動） ---------- */
  function setConf(k, next, label, changes) { state.conf[k] = next; log('修改設定', label, k, label, changes); commit(); }
  const maskKey = k => k.slice(0, 10) + '••••••••' + k.slice(-4);
  const newKey = () => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; let s = 'nmth_live_'; const r = new Uint32Array(20); crypto.getRandomValues(r); r.forEach(x => { s += c[x % c.length]; }); return s; };
  function regenKey(id) { const k = state.conf.apiKeys.find(x => x.id === id), b = maskKey(k.key); k.key = newKey(); k.created = now(); k.last = ''; log('重新產生 API 金鑰', '外部介接與 API 金鑰', id, k.name, [{ label: '金鑰', before: b, after: maskKey(k.key) }]); commit(); return k.key; }
  function addKey(name, scope) { const k = { id: 'k' + (state.seq++), name, scope, key: newKey(), created: now(), last: '' }; state.conf.apiKeys.push(k); log('新增 API 金鑰', '外部介接與 API 金鑰', k.id, name, [{ label: '用途', before: '', after: scope }]); commit(); return k; }
  const AI_L = 'AI 知識庫設定', scopeName = v => (v === 'all' ? '全館' : (exhibit(v) || { feed: { name: '' } }).feed.name);
  const aiDoc = id => state.conf.aiDocs.find(x => x.id === id);
  function addAiDoc(name, scope, file) {
    const d = { id: 'd' + (state.seq++), name, scope, file, on: true, status: 'busy', at: now(), by: me().name }; state.conf.aiDocs.unshift(d);
    log('上傳 AI 補充資料', AI_L, d.id, name, [{ label: '檔案', before: '', after: file.name }, { label: '用在哪裡', before: '', after: scopeName(scope) }]); commit(); return d;
  }
  function editAiDoc(id, v) {
    const d = aiDoc(id), ch = [];
    if (v.name !== undefined && v.name !== d.name) ch.push({ label: '名稱', before: d.name, after: v.name });
    if (v.scope !== undefined && v.scope !== d.scope) ch.push({ label: '用在哪裡', before: scopeName(d.scope), after: scopeName(v.scope) });
    if (v.file) ch.push({ label: '檔案', before: d.file.name, after: v.file.name });
    if (v.on !== undefined && v.on !== d.on) ch.push({ label: '給 AI 使用', before: d.on ? '開啟' : '關閉', after: v.on ? '開啟' : '關閉' });
    if (!ch.length) return false;
    Object.assign(d, v); if (v.file) d.status = 'busy'; d.at = now(); d.by = me().name; log('修改 AI 補充資料', AI_L, id, d.name, ch); commit(); return true;
  }
  function aiDocReady(id) { const d = aiDoc(id); if (d) { d.status = 'ok'; commit(); } }
  function deleteAiDoc(id) { const d = aiDoc(id); state.conf.aiDocs = state.conf.aiDocs.filter(x => x.id !== id); log('刪除 AI 補充資料', AI_L, id, d.name, [{ label: '檔案', before: d.file.name, after: '已刪除' }]); commit(); }
  function deleteKey(id) { const k = state.conf.apiKeys.find(x => x.id === id); state.conf.apiKeys = state.conf.apiKeys.filter(x => x.id !== id); log('刪除 API 金鑰', '外部介接與 API 金鑰', id, k.name, [{ label: '金鑰', before: maskKey(k.key), after: '已刪除' }]); commit(); }

  /* ---------- 批次匯入：plan＝[{id|null, snap}]，一律寫成草稿 ---------- */
  function importGuides(ex, plan, fileName) {
    const added = [], changed = [];
    plan.forEach(p => {
      let rec = p.id && guide(p.id);
      if (!rec) {
        rec = { id: 'n' + (state.seq++), ex, order: Math.max(-1, ...guidesOf(ex).map(g => g.order)) + 1, role: '', status: 'draft', liveV: null, versions: [{ n: 1, at: now(), by: me().name, role: me().role, action: '批次匯入', snap: clone(p.snap) }] };
        state.guides.push(rec); added.push(guideName(rec));
      } else { if (p.toUnit || (cur(rec).unit || '') !== (p.snap.unit || '')) dropMove(rec); pushVersion(rec, p.snap, '批次匯入'); changed.push(guideName(rec)); }
    });
    const ch = [];
    if (added.length) ch.push({ label: '新增 ' + added.length + ' 則（草稿）', before: '', after: added.join('、') });
    if (changed.length) ch.push({ label: '修改 ' + changed.length + ' 則（草稿）', before: '', after: changed.join('、') });
    log('批次匯入', '導覽內容', ex, exhibit(ex).feed.name + '・' + fileName, ch);
    commit(); return { add: added.length, upd: changed.length };
  }

  /* ---------- 統計：每一天、每種語言的數字依日期從基準算出來（同一天永遠同一個數）。
     pubAt＝第一次上架的時間（示範資料是空字串＝一開始就上架），統計只算這一天之後 ---------- */
  const rnd = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
  function statDay(date, lang) {
    const B = A.stats, d = new Date(date + 'T12:00:00+08:00'), wd = B.wd[d.getDay()];
    if (!wd) return { visits: 0, users: 0, plays: 0, done: 0, num: 0, sign: 0, stay: 0, closed: true };
    const mon = 1 + 0.25 * Math.sin((d.getMonth() + 1) / 12 * Math.PI * 2 - 1.2) + (d.getMonth() === 6 || d.getMonth() === 7 ? 0.35 : 0);
    const v = Math.round(B.base * wd * mon * B.lang[lang] * (0.82 + 0.36 * rnd(date + lang)));
    const plays = Math.round(v * B.play * (0.9 + 0.2 * rnd(date + lang + 'p')));
    return { visits: v, users: Math.round(v * (0.78 + 0.08 * rnd(date + lang + 'u'))), plays, done: Math.round(plays * B.done * (0.92 + 0.16 * rnd(date + lang + 'd'))),
      num: Math.round(plays * B.num * (0.9 + 0.2 * rnd(date + lang + 'n'))), sign: Math.round(v * B.sign * (0.7 + 0.6 * rnd(date + lang + 's'))), stay: Math.round(B.stay * (0.85 + 0.3 * rnd(date + lang + 't'))) };
  }
  function usageDay(date) {
    const U = A.usage, d = new Date(date + 'T12:00:00+08:00'), wd = A.stats.wd[d.getDay()];
    const open = Object.values(state.conf.ai.exhibits).filter(Boolean).length;
    return { qa: state.conf.ai.on ? Math.round(U.qa * wd * Math.max(open, 0) * (0.75 + 0.5 * rnd(date + 'qa'))) : 0, miss: U.miss * (0.7 + 0.6 * rnd(date + 'miss')),
      chars: d.getDay() === 0 || d.getDay() === 6 ? Math.round(U.chars * 0.1 * rnd(date + 'c')) : Math.round(U.chars * (0.4 + 1.2 * rnd(date + 'ch'))) };
  }

  load(); restoreFiles();
  window.Store = {
    ROLES, STATUS, TR_STATE, ISSUE, FOREIGN,
    get state() { return state; },
    subscribe: f => listeners.push(f), reset, persist: commit,
    me, role, can, canGo, exhibitsVisible, adminContact,
    cur, curV, liveSnap, viewSnap, canDraft, lastLiveSnap, statusOf, editorPending, clone, srcKey, fmtDur,
    addMedia, fileSrc, imgSrc,
    exhibit, unitName, unitsOf, unitLive, unitKey, unitLabel, draftUnitOf, placeOf, guideImgs, altMiss, altField, orphansAfter, liveInUnit, liveOrphansAfter, ORPHAN, addExhibit, saveExhibit, unpublishExhibit, restoreExhibit, syncExhibit, moveExhibit, addUnit, renameUnit, moveUnit, deleteUnit, diffExhibit,
    descOf, hasTr, tidyDesc, guide, guidesOf, guideName, guidePlace, blankGuide, findNo, nextFreeNo, saveGuide, bulkGuides, exStructure, trMemory, unpublishGuide, restoreGuide, deleteGuide, moveGuide, diffGuide,
    trState, pin, setPin, savePin, pinFloor, pinTbd, pinWait, cleanPin, pinText, allPins, guideIssues, guideChecks,
    COLL, item, itemsOf, itemName, saveItem, unpublishItem, restoreItem, deleteItem,
    planOf, planSvg, zones, zoneName, zoneExs, roomUse, roomClash, DOCS, doc, docLive, saveDoc, restoreDoc,
    stop, routesOfStop, saveStop, FRONT_URL, syncFeed, fileLabel, log: (a, t, id, n, c) => { log(a, t, id, n, c); commit(); },
    setUi(k, v) { state.ui[k] = v; persist(); },
    A, login, logout, setNet, lockLeft, ipNow, pwProblem, addUser, updateUser, setUserActive, resetPw, unlockUser, setSecurity, exNames,
    setRead, setFeedbackTypes, setMemberActive, setLoginMethods, setConf, maskKey, regenKey, addKey, deleteKey, scopeName, aiDoc, addAiDoc, editAiDoc, aiDocReady, deleteAiDoc, importGuides, statDay, usageDay,
    applyStops, newStopId,
  };
})();
