#!/usr/bin/env node
/* 從前臺原型 src/app-b.html 取出後臺示範資料，寫成 admin/js/data.js。
   前臺資料有更動時重跑：node admin/tools/extract-data.mjs
   只讀前臺檔案，不會改它。原型執行時不需要這支程式。 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(here, '../../src/app-b.html');
const OUT = resolve(here, '../js/data.js');
const lines = readFileSync(SRC, 'utf8').split('\n');

/* 用「開頭字串」找區塊，不寫死行號 */
function block(start, end) {
  const i = lines.findIndex(l => l.startsWith(start));
  if (i < 0) throw new Error('找不到區塊開頭：' + start);
  if (!end) return lines[i];
  const j = lines.findIndex((l, k) => k >= i && l.startsWith(end));
  if (j < 0) throw new Error('找不到區塊結尾：' + end);
  return lines.slice(i, j + 1).join('\n');
}

const code = [
  block("const A = p =>"),
  block('const ITEMS = {', 'const LIST_META'),
  block('Object.assign(ITEMS,{', 'const RS_PINS='),
  block('var IT_READY=false', 'const PERM_ROUTES'), 'null];',
  block('const TRACKS = ['), block('const TRACKS_EX='),
  block('const PERM_UNITS='), block('const PERM_UNIT_TXT='), block('const PERM_GUIDE=['),
  block('const gDur='),
  block('const PERM_NO={}', "  return ['gall'].concat(groups.flat()); })();"),
  block('const SIGN_EXTRA=[', '  return out; })();'),
  block('const RS_GUIDE={', '  x.guide=g?RS_GUIDE[id]'),
  block('const PERM_I18N='), block('Object.keys(PERM_I18N).forEach'),
  block('const AUD_SET='), block("['zj','asia'].forEach(k=>EXHIBITIONS[k].items", '  x.audio={};'),
  block('const ZJ_TW='), block('const ZJ_EN=['), block('EXHIBITIONS.zj.items.forEach((id,i)=>{ const e=ZJ_EN[i]'),
  block('ITEMS.pre0={'), block('ITEMS.pre0.audio='),
  block('const REVIEWS={', '  asia:{list:'),
  block('const MAPS={', 'const PINS='), '*/',
  block('const PERM_GUIDE_PINS={', "Object.assign(PINS['2F'],RS_PINS)"),
  block('SIGN_EXTRA.forEach(v=>{ const id=\'sg\'+v.no, f=', "  PINS['2F'][id]=[base[0]"),
  block('const FACS='), block('const ROOMS4='), block('const ZJ_PLAN=', "  +'<g transform="), block('const ENTRY='), block('const LANDMARKS='), block('const ELEV='),
  block('const PLACES='),
  block('const FINDERS='), block('const SITE_TO_ENT={', '  7:{p:'), block('const EXIT_SAY='), block('const SITE_DOOR='),
  'const _qs={get:()=>null}; let __hol=false; const isHoliday=()=>__hol, nowMin=()=>0, hm=t=>{const [h,m]=t.split(":");return h*60+ +m;};',
  block('function evDow()', 'function eventsSection'), 'return 0; }',
  block('const EV_GO={', "  '時光車站－火車劇場'"),
  block('const FAQ_QA=[', "    ['要搭計程車在哪裡上車"),
  block('const LANGS = {'),
  `const evWeekday=todayEvents(); __hol=true; const evHoliday=todayEvents();
   return {ITEMS,EXHIBITIONS,RS_LISTEN,RS_MUST,RS_TOUCH,RS_PINS,ROUTES,PERM_UNITS,PERM_UNIT_TXT,PERM_GUIDE,SIGN_EXTRA,PERM_SIGN_IDS,RS_GUIDE,
     PERM_I18N,AUD_SET,ZJ_TW,ZJ_EN,REVIEWS,MAPS,PINS,PERM_GUIDE_PINS,FACS,ROOMS4,ZJ_PLAN,ENTRY,ENTRY4,LANDMARKS,ELEV,PLACES,EV_GO,FAQ_QA,LANGS,evWeekday,evHoliday,FINDERS,SITE_TO_ENT,EXIT_SAY,SITE_DOOR};`,
].join('\n');

const F = new Function(code)();
const { ITEMS, EXHIBITIONS: EX } = F;
const asset = p => '../b/assets-b/' + p;
const ROLE_SEQ = k => (k === 'gall' ? 'overview' : /^gu\d/.test(k) ? 'unit' : '');

/* ---- 展覽 ---- */
const exMeta = {
  perm: { room: '常設展廳', nameEn: 'Our Land, Our People: The Story of Taiwan' },
  zj: { room: '第一特展室', nameEn: '' },
  asia: { room: '第三特展室（走廊另有延伸展區）', nameEn: '' },
};
const exhibits = Object.keys(EX).map((k, i) => {
  const e = EX[k];
  return {
    id: k, order: i, name: e.n, type: e.type, date: e.date || '', floor: e.fl, room: exMeta[k].room,
    intro: e.intro, hero: asset(e.hero), card: asset(e.card),
    units: k === 'perm' ? F.PERM_UNITS.map((n, ui) => ({ id: 'u' + ui, name: n })) : [],
  };
});

/* ---- 導覽內容 ---- */
const ZJ_ALT = { mz1: '《聖蹟圖誌》書頁', mz2: '〈朱衣著靈〉圖', mz3: '千里眼與順風耳神像組', mz4: '木雕媽祖神像', mz5: '荷蘭人眼中的媽祖廟', mz6: '《萬相天后》特展主視覺' };
const TRK = { 中文: 'zh', 英文: 'en', 日文: 'ja', 韓文: 'ko', 臺灣台語: 'tw', 客語: 'hak' };
const guides = [];
const pushGuide = (id, ex, order) => {
  const x = ITEMS[id]; if (!x) return;
  const voice = !!x.audio;
  const g = {
    id, ex, order, role: ROLE_SEQ(id),
    unit: ex === 'perm' && x.unit ? 'u' + F.PERM_UNITS.indexOf(x.unit) : '',
    kind: voice ? 'voice' : 'text', no: voice ? (x.no || '') : '',
    floor: x.fl, zone: x.zone || '',
    img: asset(x.img), alt: ZJ_ALT[id] || '',
    name: { zh: x.n, en: '', ja: '', ko: '' },
    text: { zh: x.txt || '', en: '', ja: '', ko: '' },
    tr: {}, audio: {}, trackText: {},
  };
  if (id === 'gall') g.name.zh = '展覽總說';
  ['en', 'ja', 'ko'].forEach(l => {
    const t = (x.i18n || {})[l]; if (!t) return;
    g.name[l] = t.n || ''; g.text[l] = t.txt || '';
    g.tr[l] = x.i18nAI ? 'ai' : 'reviewed';
  });
  Object.entries(x.audio || {}).forEach(([t, src]) => { g.audio[TRK[t]] = { src: asset(src), name: src.split('/').pop(), dur: x.dur[t] }; });
  if (F.ZJ_TW[id]) g.trackText.tw = F.ZJ_TW[id].slice(1).join('\n');
  guides.push(g);
};
EX.perm.guide.forEach((id, i) => pushGuide(id, 'perm', i));
EX.zj.items.forEach((id, i) => pushGuide(id, 'zj', i));
EX.asia.items.forEach((id, i) => pushGuide(id, 'asia', i));

/* ---- 地圖點位（導覽、手語、路線站點共用一張表） ---- */
const pins = {};
Object.entries(F.PINS).forEach(([fl, m]) => Object.entries(m).forEach(([id, [x, y]]) => { pins[id] = { floor: fl, x, y }; }));

/* ---- 手語影片 30 支 ---- */
const signs = [];
const bySv = {};
F.PERM_GUIDE.forEach(g => { if (g.sv) (bySv[g.sv] = bySv[g.sv] || []).push(g); });
for (let no = 1; no <= 30; no++) {
  const extra = F.SIGN_EXTRA.find(v => v.no === no), gs = bySv[no] || [];
  const s = { id: 'sv' + no, no, order: 0, video: asset('sign/' + no + '.mp4'), poster: asset('sign/' + no + '.jpg'), ex: 'perm' };
  if (extra) {
    Object.assign(s, { title: extra.n, dur: extra.d, unit: extra.u >= 0 ? 'u' + extra.u : '', guides: [], opening: extra.u < 0 });
    const p = pins['sg' + no]; s.pin = p ? { ...p, tbd: true } : null;
  } else {
    const g = gs[0];
    Object.assign(s, { title: g.n, dur: g.d, unit: 'u' + g.u, guides: gs.map(x => x.id), opening: false });
    const p = pins[g.id]; s.pin = p ? { ...p, tbd: false } : null;
  }
  signs.push(s);
}
F.PERM_SIGN_IDS.forEach((id, i) => { const no = id.startsWith('sg') ? +id.slice(2) : (F.PERM_GUIDE.find(g => g.id === id) || {}).sv; const s = signs.find(v => v.no === no); if (s) s.order = i; });
signs.sort((a, b) => a.order - b.order);
Object.keys(pins).forEach(id => { if (/^sg\d/.test(id)) delete pins[id]; });

/* ---- 主題路線與站點 ---- */
const routes = Object.entries(F.ROUTES).map(([k, r], i) => ({ id: k, order: i, name: r.n, desc: r.desc, intro: r.intro, card: asset(r.card), place: '2F 常設展廳', stops: r.list.slice() }));
const stops = [...new Set([...F.RS_LISTEN, ...F.RS_MUST, ...F.RS_TOUCH])].map(id => {
  const x = ITEMS[id];
  return { id, name: x.n, img: asset(x.img), zone: x.zone, text: x.txt || '', dur: x.d || 0, guide: F.RS_GUIDE[id] || '', floor: '2F' };
});

/* ---- 參觀前先聽、常見問題、今日活動 ---- */
const p0 = ITEMS.pre0;
const pre = { title: p0.n, img: asset(p0.img), text: p0.txt, audio: { zh: { src: asset(p0.audio['中文']), name: 'pre-zh-1.mp3', dur: p0.dur['中文'] } }, sign: 'sv1' };
const FAQ_LINK = { '去離線預載': 'offline', '打開地圖': 'map', '看離館與交通': 'leave' };
const faq = F.FAQ_QA.map(([q, a], i) => {
  const m = a.match(/<button[^>]*>([^<]+?) →<\/button>/);
  return { id: 'faq' + (i + 1), order: i, q, a: a.replace(/<br><button.*$/, '').replace(/<\/?b>/g, ''), link: m ? FAQ_LINK[m[1]] || '' : '' };
});
const evOut = list => list.map(e => ({ name: e.n, nameEn: e.en, where: e.where, info: e.info, how: e.how, notes: e.sub || [], times: e.s.map(x => x.t + (x.end ? '–' + x.end : '')) }));
const events = evOut(F.evWeekday).map((e, i) => ({ ...e, timesHoliday: evOut(F.evHoliday)[i].times, howHoliday: evOut(F.evHoliday)[i].how, pin: (F.EV_GO[e.name] || [''])[0] }));

/* ---- 地圖 ---- */
const maps = {};
Object.entries(F.MAPS).forEach(([k, m]) => { maps[k] = { src: asset(m.src), w: m.w, h: m.h, name: k === 'site' ? '全區' : k }; });

const SEED = {
  source: 'src/app-b.html',
  langs: Object.entries(F.LANGS).map(([k, [n, tag]]) => ({ k, n, tag })),
  tracks: [{ k: 'zh', n: '中文', ui: 'zh' }, { k: 'en', n: '英文', ui: 'en' }, { k: 'ja', n: '日文', ui: 'ja' }, { k: 'ko', n: '韓文', ui: 'ko' }, { k: 'tw', n: '臺灣台語', ui: '' }, { k: 'hak', n: '客語', ui: '' }],
  exhibits, guides, signs, routes, stops, pre, faq, events,
  maps, pins, rooms: F.ROOMS4, zjPlan: F.ZJ_PLAN, entries: F.ENTRY, entries4: F.ENTRY4, landmarks: F.LANDMARKS, elevators: F.ELEV,
  /* 前臺說明文字裡的括號備註不帶進後臺：改成 tbd 旗標（第 6 欄），說明只留給觀眾看的那一句 */
  finders: F.FINDERS, siteDoor: F.SITE_DOOR,
  /* 全區點位的走法：進館（往 8 號門）與離館（從 6 號門出來），key 是 PLACES.site 的索引 */
  siteSay: Object.fromEntries(Object.entries(F.SITE_TO_ENT).map(([i, t]) => [i, { in: t.say, out: F.EXIT_SAY[i] || '' }])),
  places: Object.fromEntries(Object.entries(F.PLACES).map(([k, list]) => [k, list.map(p => {
    if (typeof p[4] !== 'string' || !/（[^（）]*待館方確認）/.test(p[4])) return p;
    return [p[0], p[1], p[2], p[3], p[4].replace(/（[^（）]*待館方確認）/g, ''), true];
  })])), reviews: Object.fromEntries(Object.entries(F.REVIEWS).map(([k, r]) => [k, r.list.map(x => [x[0].replace(/\uFF0A+/g, '***')].concat(x.slice(1)))])),
};

/* ---- 介面固定文字：從前臺翻譯字典取英日韓（沒有的就留空，後臺顯示「未建立」） ---- */
function dict(prefix) {
  const out = {};
  lines.filter(l => l.startsWith(prefix)).forEach(l => {
    const s = l.slice(l.indexOf('{', prefix.length - 1)), t = s.slice(0, s.lastIndexOf('}') + 1);
    try { Object.assign(out, JSON.parse(t)); } catch (e) { /* 不是單行 JSON 的那幾段略過 */ }
  });
  return out;
}
const T_EN = Object.assign(dict('const T_EN = '), dict('Object.assign(T_EN,')), T_JA = dict('Object.assign(I18N.ja,'), T_KO = dict('Object.assign(I18N.ko,');
const UI_KEYS = [['首頁', '現正展出'], ['首頁', '參觀前先聽'], ['首頁', '主題路線'], ['首頁', '常見問題'], ['首頁', '意見回饋'], ['首頁', '本日活動'], ['首頁', '繼續上次的導覽'], ['首頁', '繼續聽'],
  ['展覽', '觀眾評分'], ['展覽', '登入後評分'], ['展覽', '你的評分'], ['展覽', '全部展覽'], ['選單', '網站導覽'], ['選單', '我的收藏'], ['選單', '手語導覽'], ['地圖', '展區地圖'], ['地圖', '帶我去'],
  ['使用說明', '使用說明'], ['使用說明', '三步驟開始你的導覽'], ['使用說明', '用地圖找路'], ['使用說明', '邊聽邊逛'], ['使用說明', '開始探索'], ['使用說明', '下次不再顯示'], ['登入', '先不登入'], ['意見回饋', '送出回饋']];

/* ---- 後臺自己的示範資料（前臺沒有的：帳號、設定、會員、使用紀錄的基準） ---- */
const UI_FILL = { 本日活動: { en: "Today's Events" }, 全部展覽: { ja: 'すべての展示', ko: '전체 전시' }, 下次不再顯示: { en: "Don't show again" } };
const ADMIN = {
  /* 示範帳號：每個角色一組。這裡只放密碼的雜湊（算法見 store.js 的 pwHash），明碼寫在設計端的交付說明，不放進 repo 和畫面 */
  users: [
    { id: 'u1', pwh: '4c289751145e3faa', name: '陳怡君', login: 'demo-admin', email: 'chen.yj@nmth.gov.tw', unit: '資訊室', role: 'admin', exhibits: [], active: true, last: '2026-12-17T08:42:00+08:00' },
    { id: 'u2', pwh: '0f3f739d583048b1', name: '林志豪', login: 'demo-manager', email: 'lin.ch@nmth.gov.tw', unit: '展示教育組', role: 'manager', exhibits: [], active: true, last: '2026-12-16T16:10:00+08:00' },
    { id: 'u3', pwh: '27ee8438723e0241', name: '王美玲', login: 'demo-editor', email: 'wang.ml@nmth.gov.tw', unit: '研究組', role: 'editor', exhibits: ['zj'], active: true, last: '2026-12-16T11:25:00+08:00' },
    { id: 'u4', pwh: '3afa2c92d253f6cc', name: '張家瑋', login: 'demo-viewer', email: 'chang.cw@nmth.gov.tw', unit: '公共服務組', role: 'viewer', exhibits: [], active: true, last: '2026-12-12T09:05:00+08:00' },
    { id: 'u5', pwh: '584a1629b44f3d82', name: '李宗翰', login: 'demo-off', email: 'lee.th@nmth.gov.tw', unit: '展示教育組', role: 'editor', exhibits: ['asia'], active: false, last: '2026-10-30T14:00:00+08:00' },
  ],
  security: { pwMin: 8, pwMix: true, pwDays: 90, lockN: 5, lockMin: 15, netOn: true,
    nets: [{ cidr: '10.20.0.0/16', note: '館內有線網路' }, { cidr: '192.168.50.0/24', note: '館內無線網路（員工）' }] },
  ip: { in: '10.20.3.15', out: '61.220.44.8' },
  /* 示範資料補齊：三檔展覽主圖與參觀前先聽主圖的替代文字 */
  heroAlt: {
    perm: '常設展廳入口，挑高的展廳裡陳列著大型船隻模型與歷史場景。',
    zj: '萬相天后特展主視覺，金色背景上是頭戴冠冕、面容慈祥的媽祖神像。',
    asia: '邊界之外特展主視覺，深藍底上交錯的航線與島嶼剪影。',
  },
  preAlt: '從園區草坡望向臺史博展示教育大樓，玻璃帷幕的建築倒映在水池上。',
  /* 示範資料補齊：主題路線 33 個站點圖片的替代文字（路線上架必填） */
  stopAlt: {
    rs_l_place: '臺灣各地的地名標示在古地圖上，旁邊附有原住民語與閩客語的念法。',
    rs_l_dutch: '展櫃裡的荷蘭時期文書與部落器物，記錄原住民傳唱的荷蘭歌。',
    rs_l_tangshan: '清代渡海來臺的帆船模型，船上擠滿帶著行李的移民。',
    rs_l_asai: '淺井惠倫在部落錄音的黑白照片，平埔族人圍坐在錄音機旁唱歌。',
    rs_l_forest: '日本時代林場工人扛著巨木、站在運材軌道旁的黑白照片。',
    rs_l_malan: '馬蘭阿美族人穿著傳統服飾，手牽手圍成圓圈跳舞的老照片。',
    rs_l_play: '日本時代公學校的學生在操場上排成一列做唱遊的黑白照片。',
    rs_l_tca: '臺灣文化協會會歌的手寫原稿，直式毛筆字寫在泛黃的信紙上。',
    rs_l_pop: '1930 年代的流行歌唱片與留聲機，唱片封套印著歌手的肖像。',
    rs_l_end: '終戰當天的報紙頭版與收音機，報上斗大的標題寫著戰爭結束。',
    rs_l_demo: '臺灣民主國的藍地黃虎旗，藍色布面中央是一隻黃色的老虎。',
    rs_l_ban: '戒嚴時期的禁歌唱片與審查公文，公文上蓋著紅色的查禁章。',
    rs_l_exile: '戰後原住民歌手錄製的唱片與歌詞本，攤開在展櫃裡。',
    rs_m_life: '阿美族藝術家的作品「生命的脈動」，以木雕與織布呈現起源傳說。',
    rs_m_map: '1873 年的福爾摩沙島宣教地圖，絹本手繪，標著上百個地名。',
    rs_m_tally: '清代原住民向漢人領取物資用的木籤，細長的木片上刻著文字。',
    rs_m_lin: '林朝英的水墨自畫像，畫中人物穿著長袍、坐在書案旁。',
    rs_m_buzi: '北路屯千總潘踏比厘的六品武官補服，胸前繡著方形的補子圖案。',
    rs_m_chika: '七腳川後代重新製作的大羽冠，頭冠上插滿長長的白色羽毛。',
    rs_m_paiwan: '排灣族女子長衣，黑色布面上縫滿一排排銀幣與彩色珠繡。',
    rs_m_tour: '1934 年的臺灣環島旅行手札，經摺裝攤開，貼滿各地的戳章與車票。',
    rs_m_jiang: '蔣渭水寫給林獻堂的毛筆信，直式書寫在印有紅框的信紙上。',
    rs_m_warmem: '二次大戰時期的防空頭巾、配給票與軍郵明信片並排陳列。',
    rs_m_war: '不同族群的戰爭回憶文物，有軍服、家書與老照片。',
    rs_m_chen: '陳澄波的遺物：舊皮箱、帽子、畫筆與沾滿顏料的調色盤。',
    rs_m_stone: '觀眾彩繪的石頭排成一片，每顆石頭上寫著對民主的心聲。',
    rs_m_write: '個人日記、相簿與手寫筆記攤開在展櫃裡，展示每個人記錄的歷史。',
    rs_t_scissors: '一把生鏽的大型鐵剪刀，刀刃厚重，放在可以觸摸的展臺上。',
    rs_t_sugar: '糖郊李勝興的米駝模型，木製的扁擔兩端掛著米袋。',
    rs_t_pig: '祭祀用的豬頭骨與檳榔，擺在 19 世紀民居復原場景的供桌上。',
    rs_t_police: '日本時代派出所的復原場景，木造櫃臺後掛著警察制服。',
    rs_t_siren: '手搖式防空警報器，紅色的鐵製外殼上有一個轉動把手。',
    rs_t_flour: '用美援麵粉袋縫成的衣褲，布料上還看得到「中美合作」的印字。',
  },

  feedbackTypes: ['導覽內容意見', '操作問題', '無障礙服務', '其他'],
  loginMethods: { google: true, apple: true, line: true, email: true },
  members: [
    { id: 'm1', who: 'chen***@gmail.com', method: 'google', joined: '2026-11-02', last: '2026-12-16T15:40:00+08:00', active: true, fav: ['mz1', 'g05', 'g12'], hist: [['mz1', 100], ['mz2', 60], ['g05', 100]], notes: ['媽祖的冠冕和前臺圖片不一樣，回家再查。'] },
    { id: 'm2', who: 'lin***@icloud.com', method: 'apple', joined: '2026-11-10', last: '2026-12-15T10:12:00+08:00', active: true, fav: ['g20'], hist: [['g20', 100], ['g21', 35]], notes: [] },
    { id: 'm3', who: 'LINE 使用者 Wu***', method: 'line', joined: '2026-11-18', last: '2026-12-14T13:30:00+08:00', active: true, fav: [], hist: [['gall', 100]], notes: [] },
    { id: 'm4', who: 'huang***@yahoo.com.tw', method: 'email', joined: '2026-11-21', last: '2026-12-10T11:00:00+08:00', active: true, fav: ['g03', 'g04'], hist: [['g03', 100], ['g04', 100], ['g06', 20]], notes: ['帶小孩來可以先聽這兩則。'] },
    { id: 'm5', who: 'tsai***@gmail.com', method: 'google', joined: '2026-11-25', last: '2026-12-01T16:45:00+08:00', active: true, fav: [], hist: [], notes: [] },
    { id: 'm6', who: 'spam***@mail.ru', method: 'email', joined: '2026-12-03', last: '2026-12-03T02:11:00+08:00', active: false, fav: [], hist: [], notes: [] },
    { id: 'm7', who: 'LINE 使用者 陳***', method: 'line', joined: '2026-12-08', last: '2026-12-16T09:58:00+08:00', active: true, fav: ['bd1'], hist: [['bd1', 80]], notes: [] },
  ],
  platform: { param: 'from=platform', bar: true, barText: '返回智慧服務平臺', back: 'https://service.nmth.gov.tw/' },
  ga4: { on: true, id: 'G-7NMTH2026Q', events: [['page_view', '開啟頁面'], ['guide_play', '開始播放導覽'], ['guide_complete', '導覽聽完'], ['number_input', '輸入三位數編號'], ['qr_scan', '掃 QR Code 進入'], ['sign_play', '播放手語影片'], ['map_route', '使用帶我去'], ['review_submit', '送出評分'], ['feedback_submit', '送出意見回饋']] },
  apiKeys: [
    { id: 'k1', name: '官網資料同步', key: 'nmth_live_7Q2mK8vX4pLr9sT3F9A', scope: '讀取開放時間、今日活動、展覽基本資料', created: '2026-09-01T10:00:00+08:00', last: '2026-12-17T06:00:00+08:00' },
    { id: 'k2', name: '智慧服務平臺', key: 'nmth_live_Hc5Wn2Rk8Ld4Ty6B21C', scope: '讀取展覽與導覽內容', created: '2026-10-15T14:20:00+08:00', last: '2026-12-16T22:31:00+08:00' },
  ],
  ai: { on: true, sources: { faq: true, guides: true, exhibits: true, visit: true, routes: false }, exhibits: { perm: false, zj: true, asia: false },
    prompts: ['媽祖為什麼又叫天上聖母？', '千里眼和順風耳是誰？', '特展的語音導覽怎麼聽？'],
    fallback: '這個問題目前沒有資料可以回答。你可以到 1F 服務臺詢問館員，或看看常見問題。', label: true, labelText: '由 AI 產生，內容僅供參考' },
  offline: { perm: { on: true, audio: true, img: true, sign: false, map: true, v: 3, at: '2026-12-10T09:00:00+08:00' }, zj: { on: true, audio: true, img: true, sign: true, map: true, v: 2, at: '2026-12-10T09:00:00+08:00' }, asia: { on: true, audio: true, img: true, sign: false, map: true, v: 1, at: '2026-11-28T09:00:00+08:00' } },
  privacy: {
    title: '隱私權政策與個人資料保護聲明', date: '2026-12-01',
    policy: '國立臺灣歷史博物館（以下簡稱本館）重視您的隱私。本政策說明您使用臺史博手機導覽時，本館如何蒐集、使用與保護您的個人資料。\n\n不登入也可以使用全部導覽內容。登入只用來保存收藏、導覽歷程與筆記，讓您換手機也能接著聽。\n\n本館不會將您的個人資料提供給第三人，也不會用於導覽服務以外的目的。您可以隨時在「帳號與隱私」下載自己的資料，或刪除帳號與所有資料。',
    notice: '依個人資料保護法第 8 條，本館蒐集您的個人資料，目的為提供手機導覽的會員服務（收藏、導覽歷程與跨裝置同步）。資料在您使用期間保存於本館的伺服器，刪除帳號時一併刪除。您可以依法請求查詢、閱覽、複製、補充更正、停止蒐集與刪除。',
    items: [['Email', '登入識別', '刪除帳號時一併刪除', true], ['收藏與導覽歷程', '跨裝置同步、續聽', '刪除帳號時一併刪除', false], ['介面語言偏好', '下次開啟時沿用', '刪除帳號時一併刪除', false]],
  },
  /* 前臺字典缺的幾句：後臺先補上人工譯文（待審核），pending 標出是哪幾個語言 */
  uiStrings: UI_KEYS.map(([g, k], i) => { const fill = UI_FILL[k] || {}, o = { id: 's' + (i + 1), group: g, zh: k, en: T_EN[k] || fill.en || '', ja: T_JA[k] || fill.ja || '', ko: T_KO[k] || fill.ko || '' };
    o.pending = ['en', 'ja', 'ko'].filter(l => !({ en: T_EN, ja: T_JA, ko: T_KO })[l][k] && fill[l]); return o; }),
  /* 統計的基準：每一天、每一種語言的數字都從這裡依日期算出來（週一休館＝0） */
  stats: { base: 860, wd: [1.7, 0, 0.78, 0.82, 0.9, 1.05, 1.8], lang: { zh: 0.71, en: 0.15, ja: 0.09, ko: 0.05 }, src: [['qr', '掃展籤或入口 QR Code', 0.58], ['direct', '直接開啟網址', 0.25], ['web', '官網連結', 0.12], ['platform', '智慧服務平臺', 0.05]],
    play: 2.4, done: 0.64, num: 0.85, sign: 0.07, stay: 36, members: 0.012 },
  usage: { qa: 46, miss: 0.13, chars: 2600, quotaQa: 3000, quotaChars: 120000 },
  /* 後臺教學短片：pages＝和哪幾頁有關（排在最前面） */
  tutorials: [
    { id: 't1', title: '五分鐘認識後臺：待處理與側欄', dur: 300, pages: ['todo'], steps: ['登入後先看「待處理」，數字是還沒做完的事', '點一筆直接跳到要補的欄位', '側欄依身分只列出看得到的頁面'] },
    { id: 't2', title: '新增一則語音導覽並上架', dur: 210, pages: ['exhibits', 'exhibit', 'guide'], steps: ['展覽列表選一檔展覽，按「新增導覽內容」', '填名稱、三位數編號、圖片與替代文字、逐字稿、中文音檔', '先存草稿；右側檢核都打勾後按「上架」（內容編輯沒有上架鈕，存好的草稿會出現在內容管理者的待處理；上架之後可以自己按「更新」）'] },
    { id: 't3', title: '補外文：AI 翻譯與審核', dur: 150, pages: ['guide', 'routes', 'route', 'pre', 'faq', 'i18n'], steps: ['切到外文分頁，左邊是繁體中文對照', '按「AI 翻譯」產生草稿，看過、改好', '按「標為已審核」，再按「更新」'] },
    { id: 't4', title: '換音檔、看版本與還原', dur: 120, pages: ['guide'], steps: ['在音檔那一列按「更換」', '存檔後版本加一，在「版本紀錄」可以和前一版比對', '還原舊版會存成新的草稿，按「更新」才上線'] },
    { id: 't5', title: '在地圖上設定位置', dur: 100, pages: ['pins', 'guide', 'sign', 'route'], steps: ['導覽點位頁篩出「位置待確認」', '在地圖或清單選一筆', '直接在這一頁點地圖、拖圓點或輸入座標，按「存草稿」', '到編輯頁按「更新」，新位置才會上線'] },
    { id: 't6', title: '產生與下載 QR Code', dur: 90, pages: ['qr'], steps: ['選展覽，按「產生全部展籤 QR Code」', '單張下載 PNG 或 SVG，或整批下載 ZIP', '改了編號，QR Code 會跟著換，記得先更新導覽內容再印'] },
    { id: 't7', title: '查看展覽評分與處理意見回饋', dur: 95, pages: ['reviews', 'feedback', 'members'], steps: ['展覽評分選展覽，看平均星等、評分人數與星等分布', '意見回饋看完按「標記已讀」', '需要整理時，篩選後匯出 CSV'] },
    { id: 't8', title: '批次匯入匯出導覽內容', dur: 140, pages: ['exhibit'], steps: ['展覽編輯頁按「匯出 CSV」修改現有的導覽；新展覽按「下載範本」，用試算表填寫', '按「匯入 CSV」選檔，先看會新增與修改哪些欄位', '確認後寫成草稿，逐則檢查再更新'] },
    { id: 't9', title: '新增帳號與指定負責展覽', dur: 110, pages: ['accounts', 'audit'], steps: ['帳號與權限按「新增帳號」', '選角色；內容編輯要勾負責的展覽', '異動紀錄查得到誰在什麼時候做了什麼'] },
    { id: 't10', title: '看統計與匯出報表', dur: 85, pages: ['stats', 'usage'], steps: ['選期間與語言，數字會跟著變', '按「匯出 CSV」下載每日數字', '按「列印」可以印出或存成 PDF'] },
    { id: 't11', title: '首頁區塊與參觀資訊', dur: 120, pages: ['home', 'hours', 'events', 'pre'], steps: ['首頁管理可以開關區塊、拖曳排序', '開館時間與今日活動來自官網，按「重新同步」取最新', '公告切換後馬上生效'] },
  ],
  /* 過去的異動紀錄（讓「依期間篩選」查得到半年內的資料）：[時間, 帳號 id, 動作, 對象類型, 對象 id, 對象名稱, 異動] */
  audit: [
    ['2026-06-18T09:12:00+08:00', 'u1', '登入', '後臺登入', 'login', 'demo-admin', []],
    ['2026-06-18T09:20:00+08:00', 'u1', '新增帳號', '帳號與權限', 'u2', '林志豪', [['角色', '', '內容管理者']]],
    ['2026-07-02T14:05:00+08:00', 'u2', '更新', '常見問題', 'faq', '常見問題', [['問題', '館內有東西吃嗎？', '館內有東西吃嗎？']]],
    ['2026-07-15T10:30:00+08:00', 'u1', '修改設定', '帳號安全', 'security', '帳號安全', [['連續錯誤鎖定', '10 次', '5 次']]],
    ['2026-08-04T11:42:00+08:00', 'u2', '更新', '開放時間與休館日', 'hours', '開放時間與休館日', [['寒暑假', '暑假 未定～未定', '暑假 2026-07-01～2026-08-30']]],
    ['2026-08-21T16:18:00+08:00', 'u1', '新增帳號', '帳號與權限', 'u3', '王美玲', [['角色', '', '內容編輯'], ['負責展覽', '', '萬相天后：臺灣媽祖信仰文化特展']]],
    ['2026-09-01T10:00:00+08:00', 'u1', '新增 API 金鑰', '外部介接與 API 金鑰', 'k1', '官網資料同步', []],
    ['2026-09-09T13:22:00+08:00', 'u3', '存草稿', '導覽內容', 'mz1', '海濱神姑：海口女巫的天后之路', [['圖片替代文字', '', '頭戴鳳冠的媽祖像，身旁有兩位侍女']]],
    ['2026-09-09T16:05:00+08:00', 'u2', '更新', '導覽內容', 'mz1', '海濱神姑：海口女巫的天后之路', [['圖片替代文字', '', '頭戴鳳冠的媽祖像，身旁有兩位侍女']]],
    ['2026-09-30T09:47:00+08:00', 'u2', '上架', '主題路線', 'listen', '「聽」的臺灣史', [['狀態', '草稿', '已上架']]],
    ['2026-10-15T14:20:00+08:00', 'u1', '新增 API 金鑰', '外部介接與 API 金鑰', 'k2', '智慧服務平臺', []],
    ['2026-10-22T08:58:00+08:00', '', '登入失敗', '後臺登入', 'login', 'lee.th', [['原因', '', '密碼不正確']]],
    ['2026-10-30T14:00:00+08:00', 'u1', '停用帳號', '帳號與權限', 'u5', '李宗翰', [['狀態', '啟用', '停用']]],
    ['2026-11-05T10:15:00+08:00', 'u2', '更新', '首頁管理', 'home', '首頁管理', [['區塊順序', '參觀前先聽 3 分鐘、現正展出、本日活動', '參觀前先聽 3 分鐘、本日活動、現正展出']]],
    ['2026-11-20T15:31:00+08:00', 'u4', '匯出', '統計', 'stats', '統計', [['期間', '', '2026/11/01 – 2026/11/19']]],
    ['2026-12-01T09:00:00+08:00', 'u1', '更新', '隱私權政策與個資聲明', 'privacy', '隱私權政策與個資聲明', [['生效日期', '2026-06-01', '2026-12-01']]],
    ['2026-12-16T11:25:00+08:00', 'u3', '登入', '後臺登入', 'login', 'demo-editor', []],
    ['2026-12-17T08:42:00+08:00', 'u1', '登入', '後臺登入', 'login', 'demo-admin', []],
  ],
};

const rows = (arr) => '[\n' + arr.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n]';
const out = `/* 示範資料：由 admin/tools/extract-data.mjs 從 ${SEED.source} 產生，請勿手改。 */
window.SEED = {
source: ${JSON.stringify(SEED.source)},
langs: ${JSON.stringify(SEED.langs)},
tracks: ${JSON.stringify(SEED.tracks)},
exhibits: ${rows(SEED.exhibits)},
guides: ${rows(SEED.guides)},
signs: ${rows(SEED.signs)},
routes: ${rows(SEED.routes)},
stops: ${rows(SEED.stops)},
pre: ${JSON.stringify(SEED.pre)},
faq: ${rows(SEED.faq)},
events: ${rows(SEED.events)},
maps: ${JSON.stringify(SEED.maps)},
pins: ${JSON.stringify(SEED.pins)},
rooms: ${JSON.stringify(SEED.rooms)},
zjPlan: ${JSON.stringify(SEED.zjPlan)},
entries: ${JSON.stringify(SEED.entries)},
entries4: ${JSON.stringify(SEED.entries4)},
landmarks: ${JSON.stringify(SEED.landmarks)},
elevators: ${JSON.stringify(SEED.elevators)},
places: ${JSON.stringify(SEED.places)},
finders: ${JSON.stringify(SEED.finders)},
siteDoor: ${JSON.stringify(SEED.siteDoor)},
siteSay: ${JSON.stringify(SEED.siteSay)},
reviews: ${JSON.stringify(SEED.reviews)},
admin: ${JSON.stringify(ADMIN, null, 1).replace(/\n\s*/g, ' ')}
};
`;
writeFileSync(OUT, out);
console.log('data.js', (out.length / 1024).toFixed(0) + ' KB',
  '展覽', exhibits.length, '導覽', guides.length, '手語', signs.length, '路線', routes.length, '站點', stops.length,
  'FAQ', faq.length, '活動', events.length, '點位', Object.keys(pins).length);
