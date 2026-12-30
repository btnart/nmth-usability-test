/* 第二批頁面共用的零件：編輯工作階段（有版本的清單與頁面）、多語區塊、地圖位置卡、差異。
   寫法沿用導覽內容編輯：頁首一列（狀態＋存草稿＋唯一主要按鈕）、右側上架檢核、版本在抽屜。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea } = UI;
  const st = () => Store.state;

  /* ---------- 差異：rows [[欄位名稱, 取值函式, 長文字?]] ---------- */
  const str = v => (v == null ? '' : Array.isArray(v) ? v.join('、') : typeof v === 'object' ? (v.name ? Store.fileLabel(v) : JSON.stringify(v)) : String(v));
  function diffBy(rows) {
    return (a, b) => {
      const out = [];
      rows.forEach(([label, get, long]) => { let x = '', y = ''; try { x = a ? str(get(a)) : ''; } catch (e) { x = ''; } try { y = str(get(b)); } catch (e) { y = ''; }
        if (x !== y) out.push({ label, before: x, after: y, long: !!long }); });
      return out;
    };
  }
  /* 多語欄位的差異列 */
  const mlRows = (key, label, long) => st().langs.map(l => [label + '（' + l.n + '）', s => s[key][l.k], long]);
  const trRows = () => Store.FOREIGN.map(l => ['翻譯狀態（' + st().langs.find(x => x.k === l).n + '）', s => Store.TR_STATE[Store.trState(s, l)].label]);

  /* ---------- 多語區塊（繁中＋外文並排對照） ----------
     d 要有 name、text（可再加 intro）與 tr；fields：[{k,label,tall,max,req,hint}] */
  /* AI 翻譯：從翻譯記憶取草稿；有一欄取不到就整批當作失敗，欄位照樣可以手動輸入 */
  const AI_FAIL = '翻譯服務暫時無法使用，請稍後再試或手動輸入。';
  const aiFailed = new WeakMap();
  const aiFailNote = act => UI.notice({ kind: 'error', id: 'aifail', text: AI_FAIL, action: btn('再試一次', { sm: true, icon: 'refresh', act }) });
  /* 使用者開始手動輸入，就收掉翻譯失敗的訊息 */
  const clearAiFail = () => { const n = document.getElementById('aifail'); if (n) n.remove(); };
  const ML = {
    tabs(d, cur, act) {
      return UI.tabs(st().langs.map(l => { const s = l.k === 'zh' ? null : Store.TR_STATE[Store.trState(d, l.k)]; return { k: l.k, label: l.n, lang: l.tag, extra: s ? tag(s.short || s.label, s.tag, s.tag === 'ai' ? 'sparkles' : null) : '' }; }), cur, act, { cls: 'tabs--lang', label: '語言' });
    },
    bar(d, l, o) {
      const s = Store.trState(d, l), S = Store.TR_STATE[s], has = o.fields.some(f => (d[f.k][l] || '').trim()), busy = o.busy === l, p = o.prefix;
      return tag(S.label, S.tag, s === 'ai' ? 'sparkles' : null) + '<span class="bilingual__grow">' + (busy ? '正在翻譯…' : S.note) + '</span>' +
        (o.ro ? '' : btn(has ? '重新翻譯' : 'AI 翻譯', { sm: true, variant: has ? 'ghost' : '', icon: 'sparkles', act: p + '-ai', busy }) +
          (s === 'ai' || s === 'draft' ? btn('標為已審核', { sm: true, icon: 'check', act: p + '-review', disabled: busy }) : s === 'stale' ? btn('標為已更新', { sm: true, icon: 'check', act: p + '-review', disabled: busy }) : ''));
    },
    /* o：fields、ro、busy、prefix（id 與動作的前綴）、errors（{id:訊息}）、bind（true＝用 data-f 綁到頁面的 onField） */
    body(d, l, o) {
      const ctl = (f, lang, extra) => {
        const id = o.prefix + '-' + f.k + '-' + lang, err = (o.errors || {})[id], common = { id, value: d[f.k][lang], bind: o.bind === false ? '' : f.k + '.' + lang, disabled: o.ro || (lang !== 'zh' && o.busy === lang), error: err, hint: lang === 'zh' && f.hint ? 1 : 0 };
        const c = f.tall ? textarea(Object.assign({ cls: 'textarea--tall', lang: extra }, common)) : input(Object.assign({ attrs: Object.assign({ maxlength: f.max || 80 }, extra ? { lang: extra } : {}) }, common));
        return field(f.label, c, { id, req: lang === 'zh' ? f.req : '', error: err, hint: lang === 'zh' ? f.hint : '' });
      };
      if (l === 'zh') return o.fields.map(f => ctl(f, 'zh')).join('');
      const tagL = st().langs.find(x => x.k === l).tag;
      return '<div class="bilingual__bar" id="' + o.prefix + '-trbar" role="status">' + ML.bar(d, l, o) + '</div>' + (aiFailed.get(d) === l && o.busy !== l ? aiFailNote(o.prefix + '-ai') : '') + '<div class="bilingual"><div class="bilingual__ref"><div class="bilingual__head">繁體中文（對照）</div>' +
        o.fields.map(f => '<div class="field"><p class="field__label">' + esc(f.label) + '</p><div class="reftext' + (f.tall ? ' reftext--tall' : '') + '"' + (f.tall ? ' tabindex="0" aria-label="繁體中文' + esc(f.label) + '"' : '') + '>' + esc(d[f.k].zh) + '</div></div>').join('') + '</div>' +
        '<div><div class="bilingual__head"><span lang="' + tagL + '">' + esc(st().langs.find(x => x.k === l).n) + '</span></div>' + o.fields.map(f => ctl(f, l, tagL)).join('') + '</div></div>';
    },
    /* 輸入外文時：第一次有內容＝人工待審；清空＝未建立 */
    touch(d, path, fields) {
      const m = /^(\w+)\.(en|ja|ko)$/.exec(path); if (!m) return;
      const l = m[2], has = fields.some(f => (d[f.k][l] || '').trim());
      if (has && !d.tr[l]) d.tr[l] = { s: 'draft', src: Store.srcKey(d) }; if (!has) delete d.tr[l];
      if (aiFailed.get(d) === l) { aiFailed.delete(d); clearAiFail(); }
    },
    fill(d, l, fields) {
      const out = fields.map(f => [f.k, d[f.k].zh.trim() ? Store.trMemory(d[f.k].zh, l) : '']);
      if (fields.some((f, i) => d[f.k].zh.trim() && !out[i][1])) return false;
      out.forEach(([k, v]) => { d[k][l] = v; }); d.tr[l] = { s: 'ai', src: Store.srcKey(d) }; return true;
    },
    review(d, l) { d.tr[l] = { s: 'reviewed', src: Store.srcKey(d) }; },
    advice(d, prefix) {
      const out = [];
      Store.FOREIGN.forEach(l => { const s = Store.trState(d, l), n = st().langs.find(x => x.k === l).n;
        if (s === 'ai' || s === 'draft') out.push({ key: 'tr-' + l, lang: l, field: prefix + '-name-' + l, label: n + ' 尚未審核', todo: '審核前，前臺會標示「AI 翻譯」' });
        if (s === 'stale') out.push({ key: 'tr-' + l, lang: l, field: prefix + '-name-' + l, label: n + ' 需要更新', todo: '繁體中文改過了，這個語言還是舊的' }); });
      return out;
    },
  };
  /* AI 翻譯的共用動作：回傳 Promise，完成後呼叫 done() */
  async function mlAi(d, l, fields, setBusy, done) {
    if (!fields.some(f => (d[f.k].zh || '').trim())) { UI.toast('先填繁體中文，才有東西可以翻譯', { kind: 'error' }); return; }
    const n = st().langs.find(x => x.k === l).n;
    if (fields.some(f => (d[f.k][l] || '').trim())) { const ok = await UI.confirm({ title: '重新翻譯 ' + n + '？', ok: '重新翻譯', body: '<p>目前的 ' + n + ' 內容會被新的 AI 翻譯蓋掉。</p>' }); if (!ok) return; }
    aiFailed.delete(d); setBusy(l);
    setTimeout(() => { const ok = ML.fill(d, l, fields); if (ok) aiFailed.delete(d); else aiFailed.set(d, l); setBusy(''); done(); if (ok) UI.toast('AI 已產生 ' + n + ' 草稿。看過、改好之後按「標為已審核」'); }, 1100);
  }

  /* ---------- 地圖位置卡（導覽內容、手語影片共用）：位置是內容的一部分，跟著存草稿、上架或更新 ----------
     o：p（目前的位置）、ro、what（「這則導覽內容」） */
  function pinCard(o) {
    const p = o.p, tbd = !p || !!p.tbd, m = p && st().maps[p.floor];
    return '<section class="card" id="f-pin" tabindex="-1"><div class="card__head"><h2 class="card__title">地圖位置</h2><span class="card__meta">跟著' + o.what + '一起存草稿，上架或更新後才上線</span></div><div class="card__body"><div class="minimap">' +
      (p ? UI.miniMap(m, p, planOver(p.floor, { first: o.ex })) : '<div class="minimap__blank">' + icon('pin', 'ic--lg') + '</div>') +
      '<div class="stack stack--sm"><p class="strong">' + (p ? esc(m.name) + '（' + p.x + ', ' + p.y + '）' : '位置待確認') + (p && tbd ? ' ' + tag('位置待確認', 'warn') : '') + '</p>' +
      (tbd ? '<p class="small muted">' + (p ? '這是暫定的位置，到現場確認後按「確認位置」套用，就會變成已指定。' : '沒有位置照樣可以上架，只是觀眾在地圖上找不到它。') + '</p>' : '') +
      '<div>' + btn(o.ro ? '查看地圖' : p && !tbd ? '調整位置' : p ? '確認位置' : '設定位置', { icon: 'pin', act: 'pin-edit', disabled: o.ro && !p }) + '</div></div></div></div></section>';
  }
  /* 這一層地圖要疊的展櫃平面圖。設定位置時看最近存的那一版；沒有權限看草稿的身分看已上線的版本。
     o：first＝正在編輯的展覽、over＝{id,snap} 還沒存的內容、mode */
  const planOver = (floor, o) => { const Z = Store.zones(); return Object.entries(Store.roomUse((o && o.mode) || 'draft', o && o.first, o && o.over)).filter(([k]) => Z[k] && Z[k].floor === floor).map(([, x]) => Store.planSvg(x.snap)).join(''); };
  /* 剛上傳或換展區時：整張圖放進展區、置中 */
  function planHome(area, img) {
    const q = area.trim().split(/\s+/).map(a => a.split(',').map(Number)), X = q.map(a => a[0]), Y = q.map(a => a[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.round(Math.min(x1 - x0, (y1 - y0) * img.w / img.h) * 10) / 10, rot: 0 };
  }
  const planPins = (ex, floor) => Store.guidesOf(ex).map(g => Store.pin(g.id)).filter(p => p && p.floor === floor);
  const exShort = e => e.feed.name.split('：')[0];
  const pinOthers = exceptId => Store.allPins().filter(([id]) => id !== exceptId).map(([, p]) => ({ floor: p.floor, x: p.x, y: p.y, tbd: !!p.tbd }));
  /* 打開同一個地圖選點元件，只負責選位置，怎麼存由呼叫的頁面決定。o.note：按鈕旁說明套用後會怎樣。
     回傳 Promise<{floor,x,y}｜null（清除）｜undefined（取消或唯讀）> */
  async function pinEdit(o) {
    const p = await UI.mapPicker({ title: '地圖位置：' + o.title, maps: st().maps, floors: ['site', '1F', '2F', '4F'], defaultFloor: o.floor || '2F', value: o.value, others: pinOthers(o.id), over: f => planOver(f, { first: o.ex }), readonly: o.ro, note: o.note });
    return p === undefined || o.ro ? undefined : Store.cleanPin(p);
  }

  /* ---------- 編輯工作階段 ----------
     o：kind（'item'｜'doc'）、coll／key、blank()、checks(d,E)（回傳 {must,advice,ready,done}；沒有就不擋）、diff、
        title(d,E)、crumbs(d,E)、ex(d)（權限用的展覽 id）、noUnpublish、route（item 的網址前綴）、savedMsg */
  function Editor(o) {
    const E = { id: null, d: null, base: '', showErr: false, upErr: {}, lang: 'zh', busy: '', ui: {} };
    E.rec = () => (o.kind === 'doc' ? Store.doc(o.key) : E.id ? Store.item(o.coll, E.id) : null);
    E.init = id => {
      const keep = E.ui, keepLang = E.lang, same = o.kind === 'doc' || E.id === id;
      if (o.kind === 'doc') { E.d = Store.clone(Store.cur(Store.doc(o.key))); }
      else if (!id || id === 'new') { E.id = null; E.d = o.blank(); }
      else { const rec = Store.item(o.coll, id); if (!rec) { E.d = null; E.id = id; return; } E.id = id; E.d = Store.clone(Store.cur(rec)); }
      E.base = JSON.stringify(E.d); E.showErr = false; E.upErr = {}; E.busy = ''; E.lang = same ? keepLang : 'zh'; E.ui = same ? keep : {};
    };
    E.ex = () => (o.ex ? o.ex(E.d) : undefined);
    E.ro = () => !Store.can('edit', E.ex());
    /* 清單的排列順序等整頁設定（doc）不分首次與更新，一律看 publish */
    E.canGo = () => (o.kind === 'doc' ? Store.can('publish', E.ex()) : Store.canGo(E.rec(), E.ex()));
    E.dirty = () => !!E.d && JSON.stringify(E.d) !== E.base;
    E.checks = () => (o.checks ? o.checks(E.d, E) : { must: [], advice: [], ready: true, done: 0 });
    E.title = () => o.title(E.d, E);
    E.head = () => PX.editHead({ crumbs: o.crumbs(E.d, E), title: E.title(), rec: E.rec(), dirty: E.dirty(), canEdit: !E.ro(), canGo: E.canGo(), canOff: Store.can('publish', E.ex()), noUnpublish: o.noUnpublish, extraTags: o.extraTags ? o.extraTags(E.d) : '', blankDesc: o.blankDesc });
    E.summary = () => {
      if (!E.showErr) return '';
      const miss = E.checks().must.filter(m => !m.ok);
      return miss.length ? UI.notice({ kind: 'error', id: 'e-errsum', title: '還有 ' + miss.length + ' 項沒完成，不能' + (E.rec() && E.rec().status === 'published' ? '更新' : '上架'), list: miss.map(m => ({ text: m.label + '：' + m.todo, field: m.field, lang: m.lang })) }) : '';
    };
    E.rail = () => (o.checks ? UI.checklist(E.checks(), E.showErr, { live: !!E.rec() && E.rec().status === 'published', can: E.canGo() }) : '');
    E.live = () => { App.patch('e-head', E.head()); App.patch('e-rail', E.rail()); const s = document.getElementById('e-summary'); if (s && E.showErr) s.innerHTML = E.summary(); if (o.onLive) o.onLive(E); };
    E.save = mode => {
      const rec = E.rec(), live = rec && rec.status === 'published';
      if (o.guard && o.guard(E.d, mode) === false) return false;
      if (mode !== 'draft' && !E.checks().ready) {
        E.showErr = true; E.lang = 'zh'; App.paint(true); E.live(); UI.announce('還有 ' + E.checks().must.filter(m => !m.ok).length + ' 項沒完成，不能' + (live ? '更新' : '上架'));
        const s = document.getElementById('e-errsum'); if (s) { s.scrollIntoView({ block: 'center' }); s.focus({ preventScroll: true }); }
        return false;
      }
      const m = mode === 'draft' ? 'draft' : live ? 'update' : 'publish', wasNew = o.kind === 'item' && !E.id;
      const snap = Store.clone(E.d); if (o.prepare) o.prepare(snap, m);
      const out = o.kind === 'doc' ? Store.saveDoc(o.key, snap, m, o.diff) : Store.saveItem(o.coll, E.id, snap, m, o.diff, o.blank());
      const v = Store.curV(out), what = o.what || '這一筆';
      UI.toast(m === 'draft' ? '草稿已儲存（第 ' + v + ' 版）' + (out.liveV ? '，觀眾看到的仍是第 ' + out.liveV + ' 版' : '') : m === 'update' ? '已更新，線上換成第 ' + v + ' 版' : '已上架，觀眾現在看得到' + what);
      if (wasNew) { E.id = out.id; App.go(o.route + '/' + out.id, { replace: true, force: true }); }
      else { E.init(o.kind === 'doc' ? null : E.id); App.paint(true); }
      return true;
    };
    E.unpublish = async () => {
      const ok = await UI.confirm({ title: '下架「' + E.title() + '」？', ok: '下架', danger: true, body: '<p>' + (o.unpubText || '下架後，觀眾就看不到這一筆。') + '</p><p>內容與版本都會保留，之後可以再上架。</p>' });
      if (!ok) return; Store.unpublishItem(o.coll, E.id); App.paint(true); E.live(); UI.toast('已下架，資料都保留著');
    };
    E.versions = () => {
      const rec = E.rec();
      PX.openVersions({ rec, diff: o.diff, canEdit: !E.ro(), canGo: E.canGo(), dirty: E.dirty, restore(n) {
        const nn = o.kind === 'doc' ? Store.restoreDoc(o.key, n, o.diff) : Store.restoreItem(o.coll, E.id, n, o.diff);
        E.init(o.kind === 'doc' ? null : E.id); App.paint(true); UI.toast('第 ' + n + ' 版的內容已存成第 ' + nn + ' 版草稿，' + PX.goLive(rec, E.canGo()));
      } });
    };
    E.leave = cb => PX.leaveDialog(() => E.save('draft'))(cb);
    /* 共用的頁首動作 */
    E.acts = {
      'save-draft'() { E.save('draft'); }, publish() { E.save('publish'); },
      unpublish() { E.unpublish(); }, versions() { E.versions(); },
    };
    /* 頁面外框：sticky 頁首、唯讀提示、錯誤摘要；rail＝要不要右側檢核 */
    E.page = (body, rail) => '<div class="page"><div class="pagehead pagehead--sticky" id="e-head">' + E.head() + '</div>' + PX.readonlyNote(E.ex()) + '<div id="e-summary">' + E.summary() + '</div>' +
      (rail === false ? body : '<div class="editgrid"><div>' + body + '</div><aside class="editgrid__rail" id="e-rail">' + E.rail() + '</aside></div>') + '</div>';
    return E;
  }

  /* 列表頁的頁首 */
  const listHead = (group, title, actions) => '<div class="pagehead"><div class="pagehead__main">' + UI.crumb([{ label: group }, { label: title }]) + '<h1>' + esc(title) + '</h1></div><div class="pagehead__actions">' + (actions || '') + '</div></div>';
  const moveBtns = (act, id, i, n, extra) => btn('上移', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true, act, data: Object.assign({ id, dir: -1 }, extra), disabled: i === 0, attrs: { id: act + '-up-' + id } }) +
    btn('下移', { variant: 'ghost', sm: true, icon: 'arrow-down', iconOnly: true, act, data: Object.assign({ id, dir: 1 }, extra), disabled: i === n - 1, attrs: { id: act + '-dn-' + id } });
  const refocusMove = (act, id, dir) => { const b = document.getElementById(act + (dir < 0 ? '-up-' : '-dn-') + id); if (b && !b.disabled) b.focus(); else { const o = document.getElementById(act + (dir < 0 ? '-dn-' : '-up-') + id); if (o) o.focus(); } };
  const fmtMin = s => (s >= 60 ? Math.floor(s / 60) + ' 分 ' : '') + (s % 60 ? Math.round(s % 60) + ' 秒' : (s >= 60 ? '' : '0 秒'));
  const parseDur = v => { const m = /^(\d{1,3}):([0-5]\d)$/.exec((v || '').trim()); return m ? +m[1] * 60 + +m[2] : null; };
  /* 可以拖曳排序的表格：tbody 放 data-drag="名稱"、列放 data-id 與 draggable；放下時呼叫 onDrag 登記的函式 (fromId, toId, 'before'｜'after')。
     要分前後的表格在 tbody 加 data-drag-pos；群組標題等不是資料的列放 data-drop="群組"，放上去時 toId 是 null、第三個參數是 'in'、第四個是群組 */
  const dragFns = {};
  const onDrag = (name, fn) => { dragFns[name] = fn; };
  let dragFrom = null, dragTb = null;
  const dragBody = e => e.target.closest && e.target.closest('tbody[data-drag]');
  const dropRow = (e, tb) => tb && tb === dragTb && e.target.closest('tr[data-id],tr[data-drop]');
  const dropPos = (e, tb, tr) => { if (tr.dataset.drop != null) return 'in'; if (tb.dataset.dragPos == null) return 'before'; const r = tr.getBoundingClientRect(); return e.clientY < r.top + r.height / 2 ? 'before' : 'after'; };
  const clearDrop = tb => tb.querySelectorAll('.is-dropover,.is-dropafter,.is-dropin').forEach(x => x.classList.remove('is-dropover', 'is-dropafter', 'is-dropin'));
  document.addEventListener('dragstart', e => { const tb = dragBody(e), tr = tb && e.target.closest('tr[data-id]'); if (!tr) return; dragFrom = tr.dataset.id; dragTb = tb; tr.classList.add('is-dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragFrom); } catch (x) { /* 有些瀏覽器不給設 */ } });
  document.addEventListener('dragover', e => { const tb = dragBody(e); if (!dragFrom) return; const tr = dropRow(e, tb); if (dragTb) clearDrop(dragTb); if (!tr) return; e.preventDefault(); if (tr.dataset.id !== dragFrom) tr.classList.add({ before: 'is-dropover', after: 'is-dropafter', in: 'is-dropin' }[dropPos(e, tb, tr)]); });
  document.addEventListener('drop', e => { const tb = dragBody(e), tr = dragFrom && dropRow(e, tb); if (!tr) return; e.preventDefault(); const f = dragFrom, pos = dropPos(e, tb, tr); dragFrom = dragTb = null; clearDrop(tb); if (tr.dataset.id !== f && dragFns[tb.dataset.drag]) dragFns[tb.dataset.drag](f, tr.dataset.id || null, pos, tr.dataset.drop); });
  document.addEventListener('dragend', () => { dragFrom = dragTb = null; document.querySelectorAll('.is-dragging,.is-dropover,.is-dropafter,.is-dropin').forEach(x => x.classList.remove('is-dragging', 'is-dropover', 'is-dropafter', 'is-dropin')); });

  /* ---------- 清單的排列順序（手語影片、主題路線）：上下移先留在畫面上，存草稿、更新和其他內容一樣 ---------- */
  function ListOrder(c, act) {
    const nm = ids => Store.itemsOf(c, ids).map((r, i) => (i + 1) + '　' + Store.itemName(c, r)).join('\n');
    const E = Editor({ kind: 'doc', key: c, title: () => Store.DOCS[c], crumbs: () => [], diff: diffBy([['順序', s => nm(s.ids), true]]) });
    E.items = () => Store.itemsOf(c, E.d.ids);
    /* near：畫面上看得到的 id（依順序），和相鄰的那一個對調 */
    E.move = (id, dir, near) => {
      const other = near[near.indexOf(id) + dir]; if (!other) return;
      const ids = E.items().map(r => r.id), i = ids.indexOf(id), j = ids.indexOf(other), base = JSON.parse(E.base).ids; [ids[i], ids[j]] = [ids[j], ids[i]];
      E.d.ids = ids.join() === Store.itemsOf(c, base).map(r => r.id).join() ? base : ids;
      App.paint(true); refocusMove(act, id, dir); UI.announce('移到第 ' + (near.indexOf(other) + 1) + ' 個' + (E.dirty() ? '，還沒儲存' : ''));
    };
    /* 固定在畫面底部，不推動清單 */
    E.bar = () => {
      const rec = E.rec(), dirty = E.dirty(); if (E.ro() || (!dirty && Store.statusOf(rec) !== 'changed')) return '';
      return '<div class="bulkbar" role="region" aria-label="排列順序"><span class="bulkbar__count">' + (dirty ? '順序有修改，還沒儲存' : '新順序是草稿，' + (E.canGo() ? '還沒上線' : '內容管理者更新後才會上線')) + '</span>' +
        (dirty ? btn('復原', { variant: 'ghost', sm: true, act: 'order-undo' }) : '') + '<span class="grow"></span>' + btn('存草稿', { sm: true, act: 'save-draft', disabled: !dirty }) + (E.canGo() ? btn('更新', { variant: 'primary', sm: true, act: 'publish' }) : '') + '</div>';
    };
    E.history = () => btn('順序版本紀錄', { variant: 'ghost', icon: 'history', act: 'versions' });
    E.acts['order-undo'] = () => { E.init(); App.paint(true); };
    return E;
  }

  /* ---------- 在頁面上直接改位置：點一下放位置、拖曳圓點、方向鍵微調（導覽點位、設施點位、園區共用） ----------
     o：page（頁面 id）、box（地圖外框的 id）、map()、pos()（目前位置，沒有就 null）、move({x,y})、done() */
  function mapEdit(o) {
    const stage = e => (App.ctx.id === o.page && e.target.closest ? e.target.closest('#' + o.box + ' .mapview.is-edit') : null);
    const c = (v, max) => Math.max(0, Math.min(max, Math.round(v))), move = p => { const m = o.map(), q = { x: c(p.x, m.w), y: c(p.y, m.h) }; o.move(q); return q; };
    const at = (e, el) => { const r = el.querySelector('img').getBoundingClientRect(), m = o.map(); return { x: (e.clientX - r.left) / r.width * m.w, y: (e.clientY - r.top) / r.height * m.h }; };
    const done = () => { o.done(); const p = document.querySelector('#' + o.box + ' .pin--current'); if (p) p.focus({ preventScroll: true }); };
    let drag = null, moved = false;
    document.addEventListener('pointerdown', e => { moved = false; const s = stage(e); if (!s || e.button || !e.target.closest('.pin--current')) return; drag = s; s.setPointerCapture(e.pointerId); });
    document.addEventListener('pointermove', e => {
      if (!drag) return; if (!drag.isConnected) { drag = null; return; }
      const m = o.map(), p = drag.querySelector('.pin--current'), q = move(at(e, drag)); moved = true; p.style.setProperty('--x', q.x / m.w * 100); p.style.setProperty('--y', q.y / m.h * 100);
    });
    const end = () => { if (!drag) return; drag = null; if (moved) done(); };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
    document.addEventListener('click', e => { const s = stage(e); if (moved) { moved = false; return; } if (!s || e.target.closest('.pin--current,.mpin')) return; move(at(e, s)); done(); });
    document.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], s = d && stage(e); if (!s || !e.target.closest('.pin--current')) return;
      const p = o.pos(), k = e.shiftKey ? 20 : 4; e.preventDefault(); move({ x: p.x + d[0] * k, y: p.y + d[1] * k }); done();
    });
  }
  /* 點一列就在下面展開編輯。o：id、act、on（展開中）、ro、name、cells、cols（含操作欄的欄數）、panel */
  const openRow = o => '<tr class="table__open' + (o.on ? ' is-selected' : '') + '" id="row-' + o.id + '" data-act="' + o.act + '" data-id="' + o.id + '">' + o.cells + '<td class="table__act">' +
    btn(o.on ? '收合' : o.ro ? '查看' : '編輯', { variant: 'ghost', sm: true, icon: o.on ? 'x' : o.ro ? 'eye' : 'edit', act: o.act, data: { id: o.id }, attrs: { id: 'row-btn-' + o.id, 'aria-expanded': o.on ? 'true' : 'false', 'aria-label': (o.on ? '收合 ' : o.ro ? '查看 ' : '編輯 ') + o.name } }) + '</td></tr>' +
    (o.on ? '<tr class="table__detail" id="row-panel-' + o.id + '"><td colspan="' + o.cols + '">' + o.panel + '</td></tr>' : '');
  /* 展開後讓那一列留在畫面上 */
  const showRow = id => {
    const r = document.getElementById('row-' + id); if (!r) return;
    const top = r.getBoundingClientRect().top, bottom = (document.getElementById('row-panel-' + id) || r).getBoundingClientRect().bottom;
    if (top < 190 || bottom > innerHeight) window.scrollBy(0, top - 190);
  };
  const MAP_HOW = '拖曳地圖上的圓點，或點一下要放的地方。圓點也能用方向鍵移動，按住 Shift 一次移動比較多。';

  window.KIT = { mapEdit, openRow, showRow, MAP_HOW, ListOrder, AI_FAIL, aiFailNote, clearAiFail, diffBy, mlRows, trRows, ML, mlAi, pinCard, pinEdit, pinOthers, planOver, planHome, planPins, exShort, Editor, listHead, moveBtns, refocusMove, fmtMin, parseDur, onDrag, str };
})();
