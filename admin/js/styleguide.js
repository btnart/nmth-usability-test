/* 樣式指南頁：用和後臺同一份 ds.css 與 UI 函式把每個元件、每個狀態畫出來。
   狀態用 .is-hover／.is-focus／.is-disabled 這幾個 class 固定住，和真的滑過、聚焦時是同一組樣式。 */
(function () {
  'use strict';
  const { esc, icon, btn, tag, field, input, textarea, select, toggle, check, seg, chip } = UI;
  const cell = (label, html, w) => '<div class="sg-state' + (w ? ' sg-state--' + w : '') + '">' + html + '<small>' + esc(label) + '</small></div>';
  const states = (...cells) => '<div class="sg-states">' + cells.join('') + '</div>';
  const spec = (name, note, html) => '<div class="sg-spec"><div class="sg-spec__label"><b>' + esc(name) + '</b>' + esc(note || '') + '</div><div>' + html + '</div></div>';
  const box = (html, cls) => '<div class="sg-box' + (cls ? ' ' + cls : '') + '">' + html + '</div>';
  const sub = t => '<h3 class="sg-sub">' + esc(t) + '</h3>';
  const sw = (name, v, hex, note) => '<div class="sg-sw"><div class="sg-sw__chip" style="--c:var(' + v + ')"></div><div class="sg-sw__body"><b>' + esc(name) + '</b><code>' + v + '</code><br>' + hex + (note ? '<br>' + esc(note) : '') + '</div></div>';
  const grid = items => '<div class="sg-grid">' + items.join('') + '</div>';

  const SECTIONS = [];
  const sec = (id, group, title, desc, html) => SECTIONS.push({ id, group, title, desc, html });

  /* ---------- 基礎 ---------- */
  sec('color', '基礎', '色彩', '品牌色沿用前臺：青灰藍與金褐三階。中性色改用冷灰，表格與表單密一點也不顯髒。所有文字配色的對比都在 4.5:1 以上。',
    sub('品牌：青灰藍') + grid([
      sw('brand-900', '--brand-900', '#1F414E', '側欄底，白字 10.9:1'), sw('brand-800', '--brand-800', '#244A59', '主要按鈕 hover'),
      sw('brand-700', '--brand-700', '#2E5C6E', '主要按鈕、連結、焦點框，白字 7.3:1'), sw('brand-500', '--brand-500', '#457A8E', '圖形'),
      sw('brand-200', '--brand-200', '#B9CCD4', '邊線'), sw('brand-100', '--brand-100', '#DBE2E5', '選取底'), sw('brand-50', '--brand-50', '#E8EFF2', '提示底')]) +
    sub('品牌：金褐三階') + grid([
      sw('gold', '--gold', '#C9A961', '只用在深底：側欄作用中、主要按鈕基座線'), sw('gold-mid', '--gold-mid', '#AB883A', '淺底上的圖形：卡片標題的柱、分頁籤底線'),
      sw('gold-ink', '--gold-ink', '#856A2D', '淺底上的文字，4.6:1'), sw('gold-50', '--gold-50', '#F7F1E1', '淡金底')]) +
    sub('中性：冷灰') + grid([
      sw('n-0', '--n-0', '#FFFFFF', '卡片、輸入框'), sw('n-25', '--n-25', '#F8FAFB', '表頭、唯讀底'), sw('n-50', '--n-50', '#F3F5F7', '頁面底'), sw('n-100', '--n-100', '#E9ECEF', '標籤底、列分隔'),
      sw('n-200', '--n-200', '#DDE2E6', '分隔線'), sw('n-300', '--n-300', '#C5CCD3', '較重的線'), sw('n-400', '--n-400', '#7F8A93', '輸入框邊框，3.5:1'), sw('n-500', '--n-500', '#6B757D', '提示字，4.7:1'),
      sw('n-600', '--n-600', '#56616A', '次要文字，6.3:1'), sw('n-700', '--n-700', '#343B41', '內文，11.4:1'), sw('n-900', '--n-900', '#161A1D', '標題')]) +
    sub('語意') + grid([
      sw('ok-700', '--ok-700', '#1F7046', '已上架、完成'), sw('ok-50', '--ok-50', '#E7F3EC'), sw('warn-700', '--warn-700', '#8A5310', '提醒、待處理'), sw('warn-50', '--warn-50', '#FBF0DD'),
      sw('danger-700', '--danger-700', '#AE3329', '錯誤、刪除'), sw('danger-50', '--danger-50', '#FBEAE8'), sw('ai-700', '--ai-700', '#55468F', 'AI 產生的內容'), sw('ai-50', '--ai-50', '#EEEBF7')]));

  sec('type', '基礎', '字級', '六階，全部用 rem，使用者把瀏覽器字放大時整個後臺跟著放大。不載外部字型，用各系統內建的黑體。',
    [['--fz-6', '22', '頁面標題', 700], ['--fz-5', '18', '對話框標題', 700], ['--fz-4', '16', '卡片標題', 700], ['--fz-3', '14', '內文、欄位、按鈕', 400], ['--fz-2', '13', '表格、次要內文', 400], ['--fz-1', '12', '標籤、輔助說明', 400]]
      .map(([v, px, use, w]) => spec(v, px + ' px・' + use, '<p class="sg-type' + (w === 700 ? ' strong' : '') + '" style="--fs:var(' + v + ')">萬相天后：臺灣媽祖信仰文化特展　Mazu 803</p>')).join(''));

  sec('space', '基礎', '間距、圓角、陰影', '間距都是 4 的倍數。圓角的規則是「容器方、標記圓」：卡片與輸入框用小圓角，狀態標籤與開關用全圓。',
    sub('間距') + [['--sp-1', 4], ['--sp-2', 8], ['--sp-3', 12], ['--sp-4', 16], ['--sp-5', 24], ['--sp-6', 32], ['--sp-7', 48]].map(([v, n]) => spec(v, n + ' px', '<div class="sg-bar" style="--w:' + n * 4 + 'px"></div>')).join('') +
    sub('圓角') + states(...[['--r-1', '4　小元件'], ['--r-2', '8　按鈕、輸入框'], ['--r-3', '12　卡片、對話框'], ['--r-pill', '全圓　標籤、開關']].map(([v, l]) => cell(v + '　' + l, '<div class="sg-rad" style="--rad:var(' + v + ')"></div>'))) +
    sub('陰影') + box(states(...[['--sh-1', '按鈕、卡片'], ['--sh-2', '選單、toast'], ['--sh-3', '對話框、抽屜']].map(([v, l]) => cell(v + '　' + l, '<div class="sg-sh" style="--sh:var(' + v + ')"></div>'))), 'sg-box--bg') +
    sub('尺寸') + spec('控制項高度', '36 px；表格內的小按鈕 30 px', states(cell('一般', btn('存草稿')), cell('小', btn('編輯', { sm: true })))) + spec('表格列高', '最少 44 px', '<p class="small muted">一個畫面大約放得下 12 到 14 列。</p>') + spec('側欄寬', '展開 248 px、收合 64 px；頂列高 56 px', ''));

  /* ---------- 元件 ---------- */
  sec('button', '元件', '按鈕', '一頁只有一個主要按鈕（底部有一條金色基座線）。其餘動作用次要或文字按鈕；會造成資料消失的動作用紅色。',
    [['主要', 'primary', '上架'], ['次要', '', '存草稿'], ['文字', 'ghost', '版本紀錄'], ['危險', 'danger', '刪除'], ['危險（確認）', 'danger-solid', '下架']].map(([name, v, label]) =>
      spec(name, v ? '.btn--' + v : '.btn', states(cell('預設', btn(label, { variant: v })), cell('hover', btn(label, { variant: v, cls: 'is-hover' })), cell('focus', btn(label, { variant: v, cls: 'is-focus' })), cell('disabled', btn(label, { variant: v, disabled: true })), cell('處理中', btn(label, { variant: v, busy: true }))))).join('') +
    spec('附圖示', '', states(cell('圖示＋文字', btn('新增展覽', { variant: 'primary', icon: 'plus' })), cell('次要', btn('前臺預覽', { icon: 'eye' })), cell('只有圖示', btn('刪除', { variant: 'ghost', icon: 'trash', iconOnly: true })), cell('小', btn('編輯', { variant: 'ghost', sm: true })), cell('小・只有圖示', btn('上移', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true })))) +
    spec('文字連結', '.linkbtn', states(cell('預設', '<button type="button" class="linkbtn">使用 821</button>'), cell('hover', '<button type="button" class="linkbtn is-hover">使用 821</button>'), cell('focus', '<button type="button" class="linkbtn is-focus">使用 821</button>'))));

  const fi = (o, f) => field(f.label || '名稱', input(Object.assign({ id: o.id, value: '海濱神姑：海口女巫的天后之路' }, o)), Object.assign({ id: o.id }, f));
  sec('form', '元件', '表單欄位', '標籤在上、說明在下。必填只在標籤旁寫「上架必填」，不用紅色星號。錯誤訊息寫出該怎麼改，放在欄位正下方。',
    spec('單行文字', '.input', states(cell('預設', fi({ id: 'sg-i1' }, {}), 'w'), cell('hover', fi({ id: 'sg-i2', cls: 'is-hover' }, {}), 'w'), cell('focus', fi({ id: 'sg-i3', cls: 'is-focus' }, {}), 'w'), cell('disabled', fi({ id: 'sg-i4', disabled: true }, {}), 'w'),
      cell('錯誤', fi({ id: 'sg-i5', value: '', error: true }, { req: '上架必填', error: '填寫繁體中文名稱' }), 'w'), cell('附說明', fi({ id: 'sg-i6', value: '《聖蹟圖誌》書頁', hint: 1 }, { label: '替代文字', req: '上架必填', hint: '描述圖片裡有什麼，使用報讀軟體的觀眾會聽到這段文字。' }), 'w'),
      cell('三位數編號', field('三位數編號', input({ id: 'sg-i7', value: '803', cls: 'input--num' }), { id: 'sg-i7' })))) +
    spec('多行文字', '.textarea', states(cell('預設', field('逐字稿', textarea({ id: 'sg-t1', value: '媽祖原為只知其姓的巫女林氏，經由歷代對媽祖顯聖事蹟的層累，形塑出神通廣大的女聖人樣貌。' }), { id: 'sg-t1' }), 'ww'), cell('錯誤', field('逐字稿', textarea({ id: 'sg-t2', value: '', error: true }), { id: 'sg-t2', req: '上架必填', error: '填寫繁體中文逐字稿' }), 'ww'), cell('disabled', field('逐字稿', textarea({ id: 'sg-t3', value: '只能查看', disabled: true }), { id: 'sg-t3' }), 'w'))) +
    spec('下拉選單', '.select', states(cell('預設', field('樓層', select({ id: 'sg-s1', value: '4F', options: [['1F', '1F'], ['2F', '2F'], ['4F', '4F']] }), { id: 'sg-s1' }), 'w'), cell('disabled', field('樓層', select({ id: 'sg-s2', value: '4F', disabled: true, options: [['4F', '4F']] }), { id: 'sg-s2' }), 'w'), cell('錯誤', field('所屬單元', select({ id: 'sg-s3', value: '', error: true, options: [['', '請選擇']] }), { id: 'sg-s3', error: '選一個單元' }), 'w'))) +
    spec('開關', '.switch　切換後馬上反映在畫面上的設定', states(cell('關', toggle('文物維護中', false)), cell('開', toggle('文物維護中', true)), cell('hover', toggle('文物維護中', false).replace('class="switch"', 'class="switch is-hover"')), cell('focus', toggle('文物維護中', true).replace('class="switch"', 'class="switch is-focus"')), cell('disabled', toggle('文物維護中', false, { disabled: true })))) +
    spec('勾選', '.check', states(cell('未勾', check('顯示在首頁', false)), cell('已勾', check('顯示在首頁', true)), cell('disabled', check('顯示在首頁', true, { disabled: true })), cell('錯誤', check('我已確認內容', false, { error: true })))) +
    spec('分段選擇', '.seg　二到四個互斥選項', states(cell('預設', seg('sg-seg1', [['voice', '語音導覽', 'audio'], ['text', '文字導覽', 'text']], 'voice', { label: '導覽類型' })), cell('disabled', seg('sg-seg2', [['voice', '語音導覽', 'audio'], ['text', '文字導覽', 'text']], 'text', { label: '導覽類型', disabled: true })))) +
    spec('搜尋與篩選', '.search　.chip', states(cell('搜尋', UI.search({ id: 'sg-q', label: '搜尋', value: '', placeholder: '搜尋展覽名稱，或輸入三位數編號' }), 'ww'), cell('篩選', chip('缺音檔', false, { n: 3 })), cell('hover', '<button type="button" class="chip is-hover" aria-pressed="false">缺音檔<span class="chip__n">3</span></button>'), cell('已選', chip('缺翻譯', true, { n: 41 })), cell('disabled', chip('位置待確認', false, { n: 0, disabled: true })))));

  const audioFile = { name: 'zj-zh-1.mp3', size: 680000, dur: 42 };
  sec('upload', '元件', '檔案上傳', '每個檔案一列：左邊是什麼檔、現在是哪個檔，右邊是能做的事。上傳按鈕底下是真的檔案欄位，鍵盤操作得到。',
    spec('檔案列', '.file', box(
      UI.fileRow({ icon: 'audio', title: '中文（上架必填）', file: audioFile, actions: btn('試聽中文音檔', { sm: true, icon: 'play', iconOnly: true }) + UI.filePick('更換', { sm: true, accept: 'audio/*', act: 'x' }) + btn('移除中文音檔', { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true }) }) +
      UI.fileRow({ icon: 'audio', title: '日文', file: null, blank: '尚未上傳', actions: UI.filePick('上傳', { sm: true, accept: 'audio/*', act: 'x' }) }) +
      UI.fileRow({ icon: 'audio', title: '韓文', file: null, error: '這個檔案不是音檔，請選 MP3、M4A 或 WAV', actions: UI.filePick('上傳', { sm: true, accept: 'audio/*', act: 'x' }) }) +
      UI.fileRow({ icon: 'audio', title: '客語', file: null, blank: '尚未上傳', actions: UI.filePick('上傳', { sm: true, accept: 'audio/*', act: 'x', disabled: true }) }))) +
    spec('圖片欄位', '.imgfield　預覽＋檔案列＋替代文字',
      box('<div class="imgfield"><img class="imgfield__preview" src="../b/assets-b/mz-1.jpg" alt="《聖蹟圖誌》書頁"><div>' + UI.fileRow({ icon: 'image', title: '圖片', file: { name: 'mz-1.jpg', size: 204800 }, actions: UI.filePick('更換圖片', { sm: true, accept: 'image/*', act: 'x' }) }) + '</div></div>') +
      box('<div class="imgfield"><div class="imgfield__blank" aria-invalid="true">' + icon('image', 'ic--lg') + '</div><div>' + UI.fileRow({ icon: 'image', title: '圖片', file: null, error: '上架前要上傳一張圖片', actions: UI.filePick('上傳圖片', { sm: true, accept: 'image/*', act: 'x' }) }) + '</div></div>')) +
    spec('拖放區', '.upload　一次上傳多個檔案時用', states(
      cell('預設', '<div class="upload"><div class="upload__icon">' + icon('upload') + '</div><div class="upload__text">把檔案拖到這裡，或點一下選擇<small>CSV，5 MB 以內</small></div></div>', 'ww'),
      cell('hover／拖曳中', '<div class="upload is-drag"><div class="upload__icon">' + icon('upload') + '</div><div class="upload__text">放開就開始上傳<small>CSV，5 MB 以內</small></div></div>', 'ww'),
      cell('錯誤', '<div class="upload upload--error"><div class="upload__icon">' + icon('alert-circle') + '</div><div class="upload__text">這個檔案超過 5 MB<small>請拆成兩個檔案再上傳</small></div></div>', 'ww'),
      cell('disabled', '<div class="upload upload--disabled"><div class="upload__icon">' + icon('upload') + '</div><div class="upload__text">目前不能上傳<small>只能查看</small></div></div>', 'ww'))));

  const tr = (cls, no, name, tags, status) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td><span class="table__no">' + no + '</span></td><td><a class="table__name" href="#table">' + name + '</a></td><td>語音</td><td><div class="tags">' + (tags || '<span class="muted">—</span>') + '</div></td><td>' + status + '</td><td class="table__act">' + btn('編輯', { variant: 'ghost', sm: true, disabled: cls === 'is-disabled' }) + '</td></tr>';
  sec('table', '元件', '表格與列', '名稱是進入編輯的連結；每列最後固定放操作。分組列用來表示單元。沒有資料時整列顯示一句話與下一步。',
    '<div class="card"><div class="tablewrap"><table class="table"><caption class="sr-only">表格範例</caption><thead><tr><th scope="col">編號</th><th scope="col">名稱</th><th scope="col">類型</th><th scope="col">待處理</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
    '<tr class="table__group"><td colspan="6"><div class="row"><span>第一單元</span><span class="small muted">4 則</span></div></td></tr>' +
    tr('', '803', '預設列', '', tag('已上架', 'ok')) + tr('is-hover', '806', '滑過的列（hover）', tag('缺音檔', 'outline', null), tag('已上架・有修改未上線', 'warn')) +
    tr('is-selected', '807', '選取中的列', tag('缺翻譯', 'outline', null) + tag('缺替代文字', 'outline', null), tag('草稿', '')) + tr('is-disabled', '817', '不能操作的列（disabled）', '', tag('已下架', 'outline')) +
    tr('is-error', '819', '有錯誤的列', tag('編號重複', 'danger', null), tag('草稿', '')) +
    '<tr class="table__group"><td colspan="6"><div class="row"><span>第二單元</span><span class="small muted">0 則</span></div></td></tr><tr class="table__empty"><td colspan="6">這個單元還沒有導覽內容。</td></tr>' +
    '</tbody></table></div></div>' +
    sub('附縮圖的儲存格（名稱欄加 table__grow--min 保留最小寬度；只放一兩位數序號用 table__no--seq）') + box('<div class="cellmedia"><img class="thumb" src="../b/assets-b/ex-zhuanji.jpg" alt=""><div><a class="table__name" href="#table">萬相天后：臺灣媽祖信仰文化特展</a><p class="table__sub">特展・2026.10.13 – 2027.05.16</p></div></div>'));

  sec('tag', '元件', '狀態標籤', '狀態一律「顏色＋文字」，不只靠顏色。前面的小圓點代表這是一個狀態；待處理項目用外框、不帶圓點。',
    spec('發布狀態', '', states(cell('草稿', tag('草稿', '')), cell('已上架', tag('已上架', 'ok')), cell('有修改未上線', tag('已上架・有修改未上線', 'warn')), cell('已下架', tag('已下架', 'outline')), cell('尚未儲存', tag('尚未儲存', 'outline')))) +
    spec('翻譯狀態', '', states(cell('未建立', tag('未建立', 'outline')), cell('AI 翻譯', tag('AI 翻譯・待審核', 'ai', 'sparkles')), cell('人工待審', tag('待審核', 'warn')), cell('已審核', tag('已審核', 'ok')), cell('原文改過', tag('原文已改・待更新', 'warn')))) +
    spec('其他', '', states(cell('維護中', tag('維護中', 'warn', 'wrench')), cell('待處理項目', tag('缺音檔', 'outline', null)), cell('角色', tag('展覽總說', 'brand', null)), cell('錯誤', tag('同步失敗', 'danger')), cell('線上版本', tag('線上版本', 'ok')))));

  const feedRows = [['展覽名稱', '萬相天后：臺灣媽祖信仰文化特展'], ['類型', '特展'], ['展期', '2026.10.13 – 2027.05.16'], ['樓層與展室', '4F 第一特展室']];
  sec('feed', '元件', '唯讀資訊塊', '來自官網的資料不能在後臺改。用鎖頭、灰底與左邊的柱標出來，並且告訴使用者去哪裡改、資料是什麼時候的。',
    '<div class="sg-cols">' + cell('預設', UI.feed({ url: '#feed', at: '2026/12/17 09:00', rows: feedRows })) + cell('同步中', UI.feed({ url: '#feed', at: '2026/12/17 09:00', rows: feedRows, state: 'busy' })) + '</div>');

  const langTabs = cur => UI.tabs([{ k: 'zh', label: '繁體中文' }, { k: 'en', label: 'English', lang: 'en', extra: tag('AI 待審', 'ai', 'sparkles') }, { k: 'ja', label: '日本語', lang: 'ja', extra: tag('已審核', 'ok') }, { k: 'ko', label: '한국어', lang: 'ko', extra: tag('未建立', 'outline') }], cur, 'sglang', { cls: 'tabs--lang', label: '語言' });
  sec('lang', '元件', '語言分頁與並排對照', '每個語言一個分頁，分頁上直接看得到翻譯狀態。外文分頁左邊固定放繁體中文對照，右邊才是要編輯的內容。',
    '<div class="card">' + langTabs('en') + '<div class="card__body"><div class="bilingual__bar">' + tag('AI 翻譯・待審核', 'ai', 'sparkles') + '<span class="bilingual__grow">AI 產生的草稿。對照左邊看過、改好，再標為已審核。</span>' + btn('重新翻譯', { sm: true, variant: 'ghost', icon: 'sparkles' }) + btn('標為已審核', { sm: true, icon: 'check' }) + '</div>' +
    '<div class="bilingual"><div class="bilingual__ref"><div class="bilingual__head">繁體中文（對照）</div><div class="field"><p class="field__label">名稱</p><div class="reftext">海濱神姑：海口女巫的天后之路</div></div><div class="field"><p class="field__label">逐字稿</p><div class="reftext reftext--tall">媽祖原為只知其姓的巫女林氏，經由歷代對媽祖顯聖事蹟的層累，形塑出神通廣大的女聖人樣貌。</div></div></div>' +
    '<div><div class="bilingual__head"><span lang="en">English</span></div>' + field('名稱', input({ id: 'sg-bn', value: 'The Maiden of the Shore' }), { id: 'sg-bn' }) + field('逐字稿', textarea({ id: 'sg-bt', cls: 'textarea--tall', lang: 'en', value: 'Mazu was originally a shamaness known only by her family name, Lin. As accounts of her miracles accumulated over the dynasties, she took on the image of a powerful female saint.' }), { id: 'sg-bt' }) + '</div></div></div></div>');

  const must = oks => [['名稱', '填寫繁體中文名稱'], ['繁體中文逐字稿', '填寫逐字稿，聽不到聲音的觀眾才看得到內容'], ['圖片', '上傳一張圖片'], ['圖片替代文字', '描述圖片內容'], ['三位數編號', '填寫三位數編號'], ['中文音檔', '上傳中文音檔']].map(([label, todo], i) => ({ label, todo, ok: oks.includes(i), field: '' }));
  const chk = (oks, advice) => { const m = must(oks); return { must: m, advice: advice || [], done: m.filter(x => x.ok).length, ready: m.every(x => x.ok) }; };
  sec('checklist', '元件', '上架檢核面板', '固定在編輯頁右側。還沒做的是空心圓；按了上架被擋之後，沒過的項目才變紅。點項目會跳到那個欄位。提醒項目不擋上架。',
    '<div class="sg-states">' + cell('填寫中', UI.checklist(chk([0, 4])), 'w') + cell('上架被擋之後', UI.checklist(chk([0, 4]), true), 'w') + cell('可以上架，附提醒', UI.checklist(chk([0, 1, 2, 3, 4, 5], [{ label: 'English 尚未審核', todo: '審核前，前臺會標示「AI 翻譯」' }, { label: '地圖位置待確認', todo: '設定後，觀眾才能在地圖上找到這一則' }])), 'w') + '</div>');

  const dlg = (cls, title, body, foot) => '<div class="' + cls + ' sg-static" role="group" aria-label="' + esc(title) + '"><div class="dialog__head"><h3 class="dialog__title">' + esc(title) + '</h3>' + btn('關閉', { variant: 'ghost', icon: 'x', iconOnly: true }) + '</div><div class="dialog__body">' + body + '</div><div class="dialog__foot">' + foot + '</div></div>';
  sec('overlay', '元件', '對話框、抽屜、toast', '對話框只用在需要使用者決定的時候：按鈕寫出動作本身（「下架」而不是「確定」），取消在左、動作在右。抽屜用來看不必離開頁面的東西，例如版本紀錄與前臺預覽。',
    sub('對話框') + '<div class="sg-scrim">' + dlg('dialog', '下架「海濱神姑：海口女巫的天后之路」？', '<p>下架後，觀眾就聽不到、也找不到這一則。</p><p>文字、音檔、翻譯與版本都會保留，之後可以再上架。</p>', btn('取消') + btn('下架', { variant: 'danger-solid' })) + '</div>' +
    sub('底部說明（.dialog__note）') + '<div class="sg-scrim">' + dlg('dialog', '地圖位置：海濱神姑', '<p>主要按鈕的結果需要先講清楚時，在按鈕左側放一行小字。</p>', btn('清除位置', { variant: 'danger' }) + '<span class="grow"></span><span class="dialog__note">套用後還要存檔</span>' + btn('取消') + btn('套用位置', { variant: 'primary' })) + '</div>' +
    '<div class="row mt-4">' + btn('開啟對話框', { act: 'sg-dialog' }) + btn('開啟確認對話框', { act: 'sg-confirm' }) + btn('開啟抽屜', { act: 'sg-drawer' }) + btn('開啟離開提醒', { act: 'sg-leave' }) + '</div>' +
    sub('抽屜裡的版本紀錄') + box('<div class="verlist">' +
      '<div class="ver is-live"><p class="ver__head">第 3 版' + tag('線上版本', 'ok') + '</p><p class="ver__meta">更新・陳怡君・2026/12/17 10:20</p><div class="ver__act">' + btn('和前一版比對', { sm: true }) + '</div></div>' +
      '<div class="ver"><p class="ver__head">第 2 版</p><p class="ver__meta">存草稿・王美玲・2026/12/16 15:02</p><div class="ver__act">' + btn('和前一版比對', { sm: true }) + btn('還原成新草稿', { sm: true, icon: 'history' }) + '</div></div></div>') +
    sub('版本比對') + box('<table class="diff"><thead><tr><th scope="col">欄位</th><th scope="col">第 2 版</th><th scope="col">第 3 版</th></tr></thead><tbody><tr><td>音檔（日文）</td><td><del>zj-ja-1.mp3（0:42）</del></td><td><ins>zj-ja-1-重錄.mp3（0:41）</ins></td></tr><tr><td>逐字稿（繁體中文）</td><td>媽祖原為只知其姓的巫女林氏。<del>本單元透過圖像與文獻介紹。</del></td><td>媽祖原為只知其姓的巫女林氏。<ins>本單元透過 17 至 19 世紀的圖像與經典文獻介紹。</ins></td></tr></tbody></table>') +
    sub('toast') + states(cell('完成', '<div class="toast sg-static">' + icon('check-circle') + '<span>草稿已儲存（第 4 版）</span></div>'), cell('錯誤', '<div class="toast toast--error sg-static">' + icon('alert-circle') + '<span>編號 803 重複了，換一個才能儲存</span></div>'), cell('附動作', '<div class="toast sg-static">' + icon('check-circle') + '<span>第 6 版的內容已存成第 8 版草稿</span><button type="button" class="linkbtn">查看版本</button></div>')) +
    '<div class="row mt-4">' + btn('跳出 toast', { act: 'sg-toast' }) + btn('跳出錯誤 toast', { act: 'sg-toast-err' }) + '</div>' +
    sub('選單') + '<div class="menu sg-static" role="group" aria-label="選單範例"><p class="menu__label">陳怡君・系統管理員</p><button type="button" class="menu__item">' + icon('refresh') + '<span>重設示範資料</span></button><div class="menu__sep"></div><button type="button" class="menu__item is-hover">' + icon('login') + '<span>登出</span></button></div>');

  sec('nav', '元件', '分頁籤與麵包屑', '分頁籤用來切換同一筆資料的不同部分，作用中的那一個底下有金色的線。麵包屑的最後一段是目前頁面，不是連結。',
    spec('分頁籤', '.tabs　左右方向鍵可以切換', box('<div class="tabs" role="group" aria-label="分頁籤範例"><button type="button" class="tab" aria-selected="true">導覽結構</button><button type="button" class="tab">基本資料與圖片</button><button type="button" class="tab is-hover">補充資料（hover）</button><button type="button" class="tab is-focus">focus</button><button type="button" class="tab" disabled>disabled</button></div>')) +
    spec('語言分頁', '.tabs--lang', box(langTabs('zh'))) +
    spec('麵包屑', '.crumb', states(cell('預設', UI.crumb([{ label: '展覽列表', href: '#nav' }, { label: '萬相天后：臺灣媽祖信仰文化特展', href: '#nav' }, { label: '海濱神姑：海口女巫的天后之路' }])), cell('hover', '<nav class="crumb" aria-label="麵包屑範例"><a class="is-hover" href="#nav">展覽列表</a>' + icon('chevron-right', 'ic--sm') + '<span aria-current="page">萬相天后</span></nav>'))));

  sec('empty', '元件', '空狀態與提示', '空狀態一定寫出下一步。提示條分一般、完成、提醒、錯誤四種，左邊的柱與圖示一起表示種類。',
    '<div class="sg-cols">' + box(UI.empty({ icon: 'audio', title: '這檔展覽還沒有導覽內容', desc: '新增第一則，觀眾就能在展場聽到或讀到介紹。', action: btn('新增導覽內容', { icon: 'plus' }) })) + box(UI.empty({ sm: true, icon: 'file', title: '還沒有補充資料', desc: '可以放展覽手冊 PDF 或導讀影片。' })) + '</div>' +
    sub('提示條') + UI.notice({ text: '目前的身分是「檢視者」，只能查看。需要編輯請洽系統管理員 陳怡君。' }) + UI.notice({ kind: 'ok', title: '803　海濱神姑：海口女巫的天后之路', text: '萬相天后：臺灣媽祖信仰文化特展', action: btn('編輯這一則', { sm: true, icon: 'edit' }) }) + UI.notice({ kind: 'warn', text: '找不到編號 999 的導覽內容。' }) + UI.notice({ kind: 'error', title: '還有 2 項沒完成，不能上架', list: [{ text: '圖片：上傳一張圖片', field: 'x' }, { text: '中文音檔：上傳中文音檔', field: 'x' }] }));

  const MAP = { src: '../b/assets-b/map-4f-v2.png', name: '4F', w: 1536, h: 1024 };
  sec('map', '元件', '地圖選點', '四種方式都能設定位置：點地圖、拖圓點、方向鍵、輸入座標。金圈圓點是正在編輯的位置，灰點是同一層其他已設定的位置，橘點是還要再確認的位置。按鈕旁寫一行套用後會怎樣：導覽內容與手語影片的位置跟著內容存草稿，上架或更新後才上線；路線站點是共用的，套用後前臺立即更新。',
    '<div class="sg-cols">' + box('<div class="minimap">' + UI.miniMap(MAP, { x: 1144, y: 559 }) + '<div class="stack stack--sm"><p class="strong">4F（1144, 559）</p><div>' + btn('調整位置', { icon: 'pin', act: 'sg-map' }) + '</div></div></div>') +
    box('<div class="minimap"><div class="minimap__blank">' + icon('pin', 'ic--lg') + '</div><div class="stack stack--sm"><p class="strong">位置待確認</p><p class="small muted">還沒設定位置的導覽內容照樣可以上架，只是觀眾在地圖上找不到它。</p><div>' + btn('設定位置', { icon: 'pin', act: 'sg-map-new' }) + '</div></div></div>') + '</div>');

  /* ---------- 第二批元件 ---------- */
  const PINS = [{ id: 'a', x: 1144, y: 559, kind: 'guide', label: '導覽內容' }, { id: 'b', x: 700, y: 620, kind: 'sign', label: '手語影片' }, { id: 'c', x: 560, y: 640, kind: 'stop', label: '路線站點' }, { id: 'd', x: 300, y: 560, kind: 'guide', tbd: true, label: '位置待確認' }, { id: 'e', x: 980, y: 420, kind: 'place', label: '設施' }];
  sec('mapview', '元件', '總覽地圖與圖例', '一層樓所有的位置一起看。顏色分類型，菱形是位置待確認；選取中的點外圈加金色。點圓點等於在清單選那一筆；有權限的人選了之後，圓點變大，可以直接在圖上拖曳或點一下換位置。展室範圍用半透明的框疊在圖上。',
    '<div class="sg-cols">' + box(UI.mapView(MAP, PINS, { sel: 'a', act: 'sg-none' }) + '<div class="mt-3">' + UI.legend([['guide', '導覽內容'], ['sign', '手語影片'], ['stop', '路線站點'], ['place', '設施'], ['guide', '位置待確認', true]]) + '</div>') +
    box(UI.mapView(MAP, [{ id: 'l', x: 1250, y: 507, kind: 'place', label: '展名標籤' }, { id: 'n', x: 1172, y: 511, kind: 'stop', label: '入口' }], { shapes: [{ points: '887,507 1457,507 1457,738 887,738' }] }) + '<div class="mt-3">' + UI.legend([['place', '展名標籤'], ['stop', '展室入口']]) + '</div>') + '</div>');
  sec('tiles', '元件', '數字磚', '待處理的分類與筆數。點一下跳到那一段；數字是 0 時變成綠色。',
    '<div class="tiles"><button type="button" class="tile"><span class="tile__n">12</span><span>缺翻譯</span></button><button type="button" class="tile is-hover"><span class="tile__n">3</span><span>缺音檔（hover）</span></button><button type="button" class="tile tile--done"><span class="tile__n">0</span><span>未讀回饋（完成）</span></button></div>');
  sec('picklist', '元件', '勾選清單', '在對話框裡從很多筆中挑一筆或多筆。分組標題固定在上方，選取的列整列變色。',
    '<div class="sg-cols">' + box('<div class="picklist"><p class="picklist__group">第一單元</p><label class="picklist__item"><input type="checkbox" checked><span><b>海濱神姑：海口女巫的天后之路</b><small>803・語音導覽</small></span></label><label class="picklist__item is-hover"><input type="checkbox"><span><b>千里眼與順風耳（hover）</b><small>804・語音導覽</small></span></label><label class="picklist__item"><input type="checkbox" disabled><span><b>不能選的項目</b><small>文字導覽</small></span></label></div>') +
    box('<div class="picklist" role="radiogroup" aria-label="範例"><label class="picklist__item"><input type="radio" name="sg-pk" checked><span><b>臺灣原住民族</b><small>第一單元・也在 臺灣的故事 精華路線</small></span></label><label class="picklist__item"><input type="radio" name="sg-pk"><span><b>大航海時代</b><small>第二單元</small></span></label></div>') + '</div>');
  sec('dragrow', '元件', '可拖曳排序的列', '左邊的把手可以拖曳；鍵盤與報讀軟體用同一列的上移、下移按鈕。拖曳中的列變淡，放下的位置出現一條線。導覽結構還可以拖到別的單元：放在某一列的上半是排在它前面、下半是後面，放在單元標題上就是排到那個單元的第一則。',
    '<div class="card"><div class="tablewrap"><table class="table"><thead><tr><th scope="col">站序</th><th scope="col">站點</th><th scope="col">建議停留</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
    [['1', '臺灣原住民族', '', 4], ['2', '大航海時代（拖曳中）', 'is-dragging', 3], ['3', '清帝國時期（放下的位置）', 'is-dropover', 5]].map(([n, name, cls, m]) => '<tr class="' + cls + '"><td class="nowrap"><span class="handle" aria-hidden="true">' + icon('grip') + '</span><span class="table__no">' + n + '</span></td><td>' + esc(name) + '</td><td>' + input({ id: 'sg-stay-' + n, value: m, type: 'number', cls: 'input--xs', attrs: { 'aria-label': '建議停留分鐘' } }) + ' <span class="small muted">分</span></td><td class="table__act">' + btn('上移', { variant: 'ghost', sm: true, icon: 'arrow-up', iconOnly: true, disabled: n === '1' }) + btn('下移', { variant: 'ghost', sm: true, icon: 'arrow-down', iconOnly: true }) + '</td></tr>').join('') + '</tbody></table></div></div>');
  const QR_DEMO = '<svg class="qrcard__img" viewBox="0 0 29 29" aria-hidden="true"><rect width="29" height="29" fill="white"/><path d="M4 4h7v7H4zM18 4h7v7h-7zM4 18h7v7H4zM13 13h3v3h-3zM18 18h2v2h-2zM22 22h3v3h-3zM13 4h2v3h-2zM4 13h3v2H4z" fill="black"/></svg>';
  sec('qr', '元件', 'QR Code 卡', 'QR Code 圖本身固定黑點白底，掃描器才讀得到。卡片下方是實際連結與下載按鈕；系統入口這類只有一張的用大張版面。',
    '<div class="sg-cols">' + box('<div class="qrgrid"><div class="qrcard">' + QR_DEMO + '<p class="qrcard__title"><span class="table__no">803</span><span>海濱神姑：海口女巫的天后之路</span></p><p class="qrcard__url">https://…/b/?go=pt:803</p><div class="qrcard__act">' + btn('PNG', { sm: true, icon: 'download' }) + btn('SVG', { sm: true, icon: 'download' }) + btn('複製連結', { variant: 'ghost', sm: true, icon: 'copy', iconOnly: true }) + '</div></div><div class="qrcard">' + QR_DEMO + '<p class="qrcard__title"><span class="table__no">804</span><span>千里眼與順風耳</span></p><div class="tags">' + tag('新編號尚未上線', 'warn') + '</div><p class="qrcard__url">https://…/b/?go=pt:804</p><div class="qrcard__act">' + btn('PNG', { sm: true, icon: 'download' }) + btn('SVG', { sm: true, icon: 'download' }) + '</div></div></div>') +
    box('<div class="qrhero">' + QR_DEMO.replace('qrcard__img', 'qrcard__img') + '<div class="stack stack--sm"><p class="strong">系統入口</p><p class="qrcard__url">https://…/b/</p><p class="small muted">掃了先到語言選擇，再進首頁。</p><div class="qrcard__act">' + btn('下載 PNG', { sm: true, icon: 'download' }) + btn('下載 SVG', { sm: true, icon: 'download' }) + '</div></div></div>') + '</div>');

  /* ---------- 外框 ---------- */
  const navItem = (label, extra, ic) => '<a class="nav__item' + (extra === 'hover' ? ' is-hover' : extra === 'focus' ? ' is-focus' : '') + '" href="#shell"' + (extra === 'current' ? ' aria-current="page"' : '') + '>' + (ic ? icon(ic) : '') + '<span>' + label + '</span></a>';
  sec('shell', '外框', '側欄與頂列', '側欄依角色只列出看得到的頁面，分組可以收合，整個側欄也能收成只剩圖示。作用中的頁面左邊有一根金色的柱。',
    '<div class="sg-states">' + cell('側欄項目的狀態', '<div class="sg-box sg-box--side">' + navItem('待處理', '', 'inbox') + '<button type="button" class="nav__group" aria-expanded="true"><span>展覽與導覽內容</span>' + icon('chevron-down', 'ic--sm') + '</button>' + navItem('展覽列表（目前頁面）', 'current') + navItem('手語影片（hover）', 'hover') + navItem('主題路線（focus）', 'focus') + '<button type="button" class="nav__group" aria-expanded="false"><span>地圖與點位（收合）</span>' + icon('chevron-down', 'ic--sm') + '</button></div>') +
    cell('頂列', '<div class="sg-box"><div class="row">' + btn('收合選單', { variant: 'ghost', icon: 'sidebar', iconOnly: true }) + btn('前臺預覽', { icon: 'eye' }) + '<button type="button" class="userbtn"><span class="avatar" aria-hidden="true">陳</span><span><span class="userbtn__name">陳怡君</span><br><span class="userbtn__role">系統管理員</span></span>' + icon('chevron-down', 'ic--sm') + '</button></div></div>') + '</div>' +
    sub('編輯頁頁首') + box('<div class="pagehead"><div class="pagehead__main">' + UI.crumb([{ label: '展覽列表', href: '#shell' }, { label: '萬相天后：臺灣媽祖信仰文化特展', href: '#shell' }, { label: '海濱神姑：海口女巫的天后之路' }]) + '<div class="pagehead__title"><h3 class="h1">海濱神姑：海口女巫的天后之路</h3>' + tag('已上架・有修改未上線', 'warn') + '</div><p class="pagehead__desc">第 4 版・今天 10:20 陳怡君 存草稿</p></div>' +
      '<div class="pagehead__actions"><span class="savestate savestate--dirty">' + icon('alert-circle', 'ic--sm') + '有未儲存的修改</span>' + btn('版本紀錄', { variant: 'ghost', icon: 'history' }) + '<span class="divider-v" aria-hidden="true"></span>' + btn('下架') + btn('存草稿') + btn('更新', { variant: 'primary' }) + '</div></div>', 'sg-box--bg'));

  /* ---------- 第四批：批次操作、密碼欄、版面 ---------- */
  sec('bulk', '表格', '勾選與批次操作列', '只有能上下架的人看得到勾選欄。勾了才出現操作列，黏在視窗底部，不推動列表，捲到哪裡都看得到；按下去先跳確認，寫出會處理幾則、哪幾則略過與原因。操作欄的文字鈕與圖示鈕置中對齊。',
    '<div class="card"><div class="card__head"><h3 class="card__title">導覽結構</h3><span class="card__meta">5 則導覽內容</span></div>' +
    '<div class="tablewrap"><table class="table"><caption class="sr-only">批次操作範例</caption><thead><tr><th scope="col" class="table__pick"><label class="check"><input type="checkbox"><span class="sr-only">全選</span></label></th><th scope="col">編號</th><th scope="col">名稱</th><th scope="col">狀態</th><th scope="col"><span class="sr-only">操作</span></th></tr></thead><tbody>' +
    [['is-selected', '803', '海濱神姑', tag('草稿', ''), true], ['is-selected', '806', '湄洲祖廟', tag('已下架', 'outline'), true], ['', '807', '天上聖母', tag('已上架', 'ok'), false]].map(([c, no, n, s, on]) => '<tr' + (c ? ' class="' + c + '"' : '') + '><td class="table__pick"><label class="check"><input type="checkbox"' + (on ? ' checked' : '') + '><span class="sr-only">選取 ' + n + '</span></label></td><td><span class="table__no">' + no + '</span></td><td><a class="table__name" href="#bulk">' + n + '</a></td><td>' + s + '</td><td class="table__act"><a class="btn btn--ghost btn--sm" href="#bulk">編輯</a>' + btn('刪除 ' + n, { variant: 'ghost', sm: true, icon: 'trash', iconOnly: true }) + '</td></tr>').join('') +
    '</tbody></table></div>' +
    '<div class="bulkbar" role="region" aria-label="批次上下架"><span class="bulkbar__count">已選 2 則</span>' + btn('取消選取', { variant: 'ghost', sm: true }) + '<span class="grow"></span>' + btn('下架選取的', { sm: true }) + btn('上架選取的', { sm: true }) + '</div>' + '</div>');
  sec('pwfield', '表單', '密碼欄', '登入、新增帳號、重設密碼共用。預設遮蔽，右側按鈕切換顯示，報讀軟體念「顯示密碼」並讀出按下狀態。',
    states(cell('遮蔽（預設）', field('初始密碼', UI.pwField({ id: 'sg-pw-1', value: 'sample2026a', cls: 'mono' }), { id: 'sg-pw-1' }), 'w'), cell('顯示', field('初始密碼', UI.pwField({ id: 'sg-pw-2', value: 'sample2026a', cls: 'mono', show: true }), { id: 'sg-pw-2' }), 'w')));
  sec('layout', '版面', '版面元件', '頁面骨架用的幾個 class：工具列、編輯頁兩欄、欄位並排、長文、項目符號清單。',
    spec('工具列', '.toolbar ／ .toolbar__grow：搜尋、篩選放左邊，次要動作推到最右；下拉選單要寫標籤時用 .toolfield，標籤放在選單左邊', box('<div class="toolbar">' + UI.search({ id: 'sg-tb-q', label: '搜尋', value: '', placeholder: '搜尋名稱' }) + chip('缺音檔', false, { n: 3 }) + chip('缺翻譯', true, { n: 5 }) + '<span class="toolbar__grow"></span>' + select({ id: 'sg-tb-s', label: '狀態', value: '', options: [['', '全部狀態']] }) + '</div>')) +
    spec('編輯頁兩欄', '.editgrid ／ .editgrid__rail：左邊表單，右邊上架檢核（捲動時固定）', box('<div class="editgrid"><div><div class="card"><div class="card__head"><h3 class="card__title">基本資料</h3></div><div class="card__body"><p class="muted">表單卡片依序往下排。</p></div></div></div><aside class="editgrid__rail"><div class="card"><div class="card__body"><p class="strong">上架檢核</p><p class="small muted">3 / 6 項完成</p></div></div></aside></div>', 'sg-box--bg')) +
    spec('欄位並排', '.fieldrow（兩欄）／ .fieldrow--3（三欄）', box('<div class="fieldrow">' + field('樓層', select({ id: 'sg-fr-1', value: '2F', options: [['2F', '2F']] }), { id: 'sg-fr-1' }) + field('展區', input({ id: 'sg-fr-2', value: '臺灣，交會之島' }), { id: 'sg-fr-2' }) + '</div><div class="fieldrow fieldrow--3">' + field('最少字數', input({ id: 'sg-fr-3', value: '10' }), { id: 'sg-fr-3' }) + field('有效天數', input({ id: 'sg-fr-4', value: '90' }), { id: 'sg-fr-4' }) + field('鎖定時間', input({ id: 'sg-fr-5', value: '15' }), { id: 'sg-fr-5' }) + '</div>')) +
    spec('長文', '.prose：保留換行、行高放寬、一行最多 72 字', box('<p class="prose">媽祖信仰隨著移民渡海來臺。\n各地廟宇的神像、旗幟與文書，留下了信眾與神明往來的痕跡。</p>')) +
    spec('項目符號清單', '.bullets：對話框裡列出略過的項目、原因', box('<p class="strong">略過 2 則</p><ul class="bullets"><li>海濱神姑：缺中文音檔</li><li>天上聖母：已經是線上版本</li></ul>')));

  /* ---------- 頁面層級狀態 ---------- */
  sec('page-empty', '頁面狀態', '空狀態', '整頁還沒有資料時：說明這裡會有什麼，並給下一步的按鈕。',
    '<div class="card">' + UI.empty({ icon: 'layers', title: '還沒有任何展覽', desc: '展覽的名稱與展期來自官網。從官網上的展覽挑一檔加入，就可以開始建立導覽內容。', action: btn('新增展覽', { variant: 'primary', icon: 'plus' }) }) + '</div>');
  sec('page-loading', '頁面狀態', '載入中', '等待超過一秒才顯示。表格用骨架列，其餘用轉圈加一句話。',
    '<div class="sg-cols"><div class="card"><div class="loading" role="status"><span class="spinner"></span><span>正在載入導覽內容…</span></div></div>' +
    '<div class="card"><div class="card__body" aria-hidden="true"><div class="skel skel--w40"></div><div class="skel mt-3"></div><div class="skel mt-3"></div><div class="skel skel--w40 mt-3"></div></div></div></div>');
  sec('page-error', '頁面狀態', '儲存失敗', '頁面最上方出現錯誤摘要並取得焦點，每一項都能點了跳到欄位；欄位旁與右側面板顯示同一句話。網路或伺服器的問題另外說明，並保留使用者剛才填的內容。',
    UI.notice({ kind: 'error', title: '還有 3 項沒完成，不能上架', list: [{ text: '繁體中文逐字稿：填寫逐字稿，聽不到聲音的觀眾才看得到內容', field: 'x' }, { text: '圖片替代文字：描述圖片內容，使用報讀軟體的觀眾才知道這張圖是什麼', field: 'x' }, { text: '中文音檔：上傳中文音檔', field: 'x' }] }) +
    UI.notice({ kind: 'error', title: '沒有存成功', text: '連不上伺服器。剛才填的內容都還在這一頁，確認網路後再按一次「存草稿」。', action: btn('再試一次', { sm: true, icon: 'refresh' }) }));
  sec('page-denied', '頁面狀態', '無權限', '寫明目前的身分、這一頁為什麼打不開、要找誰開通。',
    '<div class="card">' + UI.empty({ kind: 'lock', icon: 'lock', title: '你沒有權限開啟「帳號與權限」', desc: '目前的身分是「內容編輯」。需要使用這一頁，請洽系統管理員 陳怡君 開通。', action: btn('回到待處理') }) + '</div>');
  sec('page-sync', '頁面狀態', '官網同步失敗', '資訊塊變成錯誤樣式，說明目前看到的是什麼時候的資料，並提供再試一次。原本的資料照樣顯示，不清空。',
    UI.feed({ url: '#page-sync', at: '2026/12/16 09:00', rows: feedRows, state: 'error' }));

  /* ---------- 第三批：數字與圖表、可展開的列、權限表、登入、教學短片、金鑰 ---------- */
  const sgDays = ['12/08', '12/09', '12/10', '12/11', '12/12', '12/13', '12/14'];
  sec('stat', '數字與圖表', '指標數字', '統計與使用量的重點數字，一列最多七個；下面一行小字說明怎麼算或和什麼比。',
    '<div class="stats">' + UI.stat('使用人次', '19,469', '26 個開館日・平均每天 749') + UI.stat('完聽率', '64%', '播放到最後的比例') + UI.stat('本月問答額度', '42%', '1,260 / 3,000 次') + '</div>');
  sec('chart-col', '數字與圖表', '直條圖', 'inline SVG，不載圖表函式庫。滑過每一條看日期與數字；休館日畫成灰色細線。期間超過兩個月自動改成每週。',
    '<div class="card"><div class="card__body">' + UI.colChart({ title: '每日使用人次', labels: sgDays.map(d => '2026/' + d), short: sgDays, values: [0, 640, 590, 610, 1180, 1230, 0], off: [true, false, false, false, false, false, true] }) + '</div></div>');
  sec('chart-bar', '數字與圖表', '橫條清單', '比較幾個項目的多寡。名稱太長會截斷，滑過看全名；金色用在和展覽、評分有關的數字。',
    '<div class="split"><div class="card"><div class="card__body">' + UI.barList([{ name: '繁體中文', n: 13865 }, { name: 'English', n: 2918 }, { name: '日本語', n: 1749 }]) + '</div></div><div class="card"><div class="card__body">' + UI.barList([{ name: '5 星', n: 12 }, { name: '4 星', n: 5 }, { name: '3 星', n: 1 }], { gold: true }) + '</div></div></div>');
  sec('stars', '數字與圖表', '星等', '評分的星等，報讀軟體念「4 顆星」。', UI.stars(4) + '　' + UI.stars(2));
  sec('row-detail', '表格', '可展開的列', '異動紀錄的異動前後、意見回饋的全文。按鈕的箭頭轉向表示展開；從待處理點進來的那一列用金色標出。',
    '<div class="card"><div class="tablewrap"><table class="table"><thead><tr><th>時間</th><th class="table__grow">對象</th><th></th></tr></thead><tbody>' +
    '<tr class="is-target"><td class="table__num">2026/12/16 14:20</td><td><span class="table__name">海濱神姑：海口女巫的天后之路</span><p class="table__sub">導覽內容</p></td><td class="table__act"><button type="button" class="btn btn--ghost btn--sm rowtoggle" aria-expanded="true">' + icon('chevron-right', 'ic--sm') + '<span>異動 1 項</span></button></td></tr>' +
    '<tr class="table__detail"><td colspan="3"><table class="diff"><thead><tr><th>欄位</th><th>異動前</th><th>異動後</th></tr></thead><tbody><tr><td>圖片替代文字</td><td><span class="muted">（空白）</span></td><td><ins>頭戴鳳冠的媽祖像</ins></td></tr></tbody></table></td></tr></tbody></table></div></div>');
  sec('perm', '表格', '權限對照表', '角色權限：可以、部分（附條件）、只能查看、看不到，四種寫法。',
    '<div class="card"><div class="tablewrap"><table class="table table--matrix"><thead><tr><th>功能</th><th>系統管理員</th><th>內容編輯</th><th>檢視者</th></tr></thead><tbody><tr><th scope="row" class="table__name">展覽與導覽內容</th>' +
    '<td><span class="perm perm--yes">' + icon('check', 'ic--sm') + '可以</span></td><td><span class="perm perm--part">' + icon('alert-circle', 'ic--sm') + '只限負責的展覽</span></td><td><span class="perm perm--part">' + icon('eye', 'ic--sm') + '只能查看</span></td></tr>' +
    '<tr><th scope="row" class="table__name">帳號與權限</th><td><span class="perm perm--yes">' + icon('check', 'ic--sm') + '可以</span></td><td><span class="perm perm--no">' + icon('minus', 'ic--sm') + '看不到</span></td><td><span class="perm perm--no">' + icon('minus', 'ic--sm') + '看不到</span></td></tr></tbody></table></div></div>');
  sec('login', '頁面', '登入版面', '獨立版面，沒有側欄與頂列。錯誤訊息出現在表單最上方並取得焦點；示範情境的切換放在卡片外、字級最小。',
    '<div class="login sg-login"><div class="login__outer"><div class="login__card"><div class="login__brand"><span class="side__mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>臺史博導覽後臺</span></div><p class="login__title">後臺登入</p><p class="login__desc">這是示範原型，請用示範帳號登入。</p>' +
    '<div class="login__form">' + UI.notice({ kind: 'error', title: '這個帳號已暫時鎖定', text: '連續輸入錯誤 5 次。請在 14 分 59 秒 後再試。' }) + field('示範帳號', input({ id: 'sg-lg-id', value: 'demo-editor' }), { id: 'sg-lg-id' }) +
    field('密碼', UI.pwField({ id: 'sg-lg-pw', value: '' }), { id: 'sg-lg-pw' }) + '<button type="button" class="btn btn--primary login__submit">登入</button></div></div>' +
    '<p class="login__demo"><span>示範情境：目前從館內網路連線</span><button type="button" class="linkbtn">改成從館外連線</button></p></div></div>');
  sec('howto', '浮層', '教學短片清單', '頂列「教學短片」打開的抽屜。和目前這一頁有關的排最前面、預設展開文字版步驟。',
    '<div class="card">' + '<details class="howto" open><summary class="howto__head">' + icon('video') + '<span class="howto__title">新增一則語音導覽並上架</span>' + tag('這一頁', 'brand', null) + '<span class="howto__dur">3:30</span></summary><div class="howto__body"><p class="small muted">文字版步驟</p><ol class="steps"><li>展覽列表選一檔展覽，按「新增導覽內容」</li><li>先存草稿；右側檢核都打勾後按「上架」</li></ol></div></details>' +
    '<details class="howto"><summary class="howto__head">' + icon('video') + '<span class="howto__title">查看展覽評分與處理意見回饋</span><span class="howto__dur">1:35</span></summary><div class="howto__body"></div></details></div>');
  sec('keybox', '表單', '金鑰', '平常只顯示遮罩；剛產生時完整顯示一次並附「複製」。', '<div class="stack stack--sm"><span class="mono">nmth_live_••••••••F9A</span><div class="keybox"><span class="mono">nmth_live_7Q2mK8vX4pLr9sT3F9A</span>' + btn('複製', { sm: true, icon: 'copy' }) + '</div></div>');

  /* ---------- 組頁 ---------- */
  const groups = [...new Set(SECTIONS.map(s => s.group))];
  document.getElementById('sg-nav').innerHTML = '<h1>臺史博導覽後臺</h1><p>設計系統　第一版</p>' + groups.map(g => '<h2>' + g + '</h2>' + SECTIONS.filter(s => s.group === g).map(s => '<a href="#' + s.id + '">' + s.title + '</a>').join('')).join('') + '<h2>連結</h2><a href="index.html">開啟後臺</a>';
  document.getElementById('sg-main').innerHTML = SECTIONS.map(s => '<section class="sg-sec" id="' + s.id + '" aria-labelledby="h-' + s.id + '"><h2 id="h-' + s.id + '">' + s.title + '</h2><p>' + s.desc + '</p>' + s.html + '</section>').join('');

  /* 會動的範例 */
  const maps = { '4F': MAP, '2F': { src: '../b/assets-b/map-2f-v2.png', name: '2F', w: 1536, h: 1024 } };
  const others = [{ floor: '4F', x: 700, y: 620 }, { floor: '4F', x: 560, y: 640 }, { floor: '4F', x: 300, y: 560, tbd: true }];
  const acts = {
    'sg-dialog': () => UI.dialog({ title: '新增單元', body: field('單元名稱', input({ id: 'sgd-name', value: '', attrs: { 'data-autofocus': true } }), { id: 'sgd-name' }), foot: btn('取消', { act: 'dlg-close' }) + btn('儲存', { variant: 'primary', act: 'dlg-close' }) }),
    'sg-confirm': () => UI.confirm({ title: '下架「海濱神姑：海口女巫的天后之路」？', ok: '下架', danger: true, body: '<p>下架後，觀眾就聽不到、也找不到這一則。</p><p>文字、音檔、翻譯與版本都會保留，之後可以再上架。</p>' }),
    'sg-drawer': () => UI.dialog({ title: '版本紀錄', drawer: true, flush: true, body: '<div class="verlist"><div class="ver is-live"><p class="ver__head">第 3 版' + tag('線上版本', 'ok') + '</p><p class="ver__meta">更新・陳怡君・2026/12/17 10:20</p></div><div class="ver"><p class="ver__head">第 2 版</p><p class="ver__meta">存草稿・王美玲・2026/12/16 15:02</p><div class="ver__act">' + btn('還原成新草稿', { sm: true, icon: 'history', act: 'dlg-close' }) + '</div></div></div>' }),
    'sg-leave': () => UI.dialog({ title: '還有修改沒有儲存', lock: true, body: '<p>離開這一頁，剛才的修改就會不見。</p>', foot: btn('留在這一頁', { act: 'dlg-close', attrs: { 'data-autofocus': true } }) + '<span class="grow"></span>' + btn('不儲存，直接離開', { variant: 'danger', act: 'dlg-close' }) + btn('存草稿後離開', { variant: 'primary', act: 'dlg-close' }) }),
    'sg-toast': () => UI.toast('草稿已儲存（第 4 版）'),
    'sg-toast-err': () => UI.toast('編號 803 重複了，換一個才能儲存', { kind: 'error' }),
    'sg-map': () => UI.mapPicker({ title: '地圖位置：海濱神姑', maps, floors: ['2F', '4F'], value: { floor: '4F', x: 1144, y: 559 }, others, note: '套用後還要存檔' }).then(p => { if (p !== undefined) UI.toast(p ? '位置：' + p.floor + '（' + Math.round(p.x) + ', ' + Math.round(p.y) + '）' : '位置已清除'); }),
    'sg-map-new': () => UI.mapPicker({ title: '地圖位置：新的導覽內容', maps, floors: ['2F', '4F'], defaultFloor: '4F', value: null, others }).then(p => { if (p) UI.toast('位置：' + p.floor + '（' + Math.round(p.x) + ', ' + Math.round(p.y) + '）'); }),
  };
  acts['pw-show'] = el => UI.pwToggle(el);
  document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && acts[el.dataset.act]) acts[el.dataset.act](el); });
})();
