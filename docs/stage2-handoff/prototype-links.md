# 原型連結與版本對照

## 目前線上版（2026-12-21 核對）

| 項目 | 內容 |
|---|---|
| Repo | https://github.com/btnart/nmth-usability-test |
| 對應版本 | `main`，2026-12-21 合併 PR #4、#5 之後（後臺原型 Wave 1、前臺對應功能、跨樓層路線分段、找展覽統一回全館地圖） |
| 前臺原始碼 | `src/app-b.html`（編輯源）→ `tools/build-b.py` → `b/index.html`（發布版） |
| **前臺主連結** | https://pure-jubilee-8hwd.here.now/#nmth |
| 前臺備用連結（GitHub Pages） | https://btnart.github.io/nmth-usability-test/b/#nmth |
| **後臺連結** | https://tawny-glider-98j9.here.now/ |
| 後臺備用連結（GitHub Pages） | https://btnart.github.io/nmth-usability-test/admin/ |
| 後臺設計系統 | https://tawny-glider-98j9.here.now/design-system.html |
| 第 2 輪測試任務頁 | https://btnart.github.io/nmth-usability-test/r2/（原始碼在 repo 的 `r2/index.html`） |

2026-12-21 核對：前臺主連結、備用連結、後臺連結底下那份前臺，`index.html` 都與 `main` 的 `b/index.html` 完全一致；後臺兩個連結是 12/18 合併的版本（`5eaae55`），之後沒有再改。

**兩種連結的關係**：同一份檔案放在兩個網站。GitHub Pages 在變更合併到 `main` 後自動更新；here.now 由設計端手動發布，合併後要另外重新發布，否則會停在舊版（12/18 合併時漏了這一步，12/21 補發）。兩邊不一致時以 `main` 為準。原型為純前端，沒有任何後端請求。

### 前臺（12/18 起的改動）

- 展覽的評論只留星等，沒有文字評論；登入後送出直接計入平均。
- 沒有單元的導覽照位置一則一則列出，不會消失。
- 帶我去的跨樓層路線一次只顯示目前這一層的那一段，上方有進度列（12/21）。
- 展覽／路線地圖的「找展覽」一律換到全館地圖再開，上方有「回到○○」（12/21）。
- 手語 QR 深連結：`#nmth&go=sign` 開手語導覽介紹頁，`#nmth&go=sign:12` 直接播第 12 支。
- 其他情境入口照舊，例如 `#nmth&go=ex:zj`（萬相天后展覽頁）、`#nmth&go=tour:perm:3`（常設展導覽第 3 則）、`#nmth&go=pt:806`（展品 806）。

### 後臺

| 項目 | 內容 |
|---|---|
| 原始碼 | `admin/`（`index.html`、`ds.css`、`js/`，沒有 build 步驟；`js/data.js` 由 `admin/tools/extract-data.mjs` 從前臺原始碼產生） |
| 登入 | 打開先到登入頁，要用示範帳號登入，每個角色一組。帳密不在 repo 和畫面上，寫在設計端的交付說明 |
| 資料 | 存在瀏覽器裡，不會傳到任何伺服器；右上角選單可以「重設示範資料」 |
| 決策紀錄 | `docs/05-設計決策/後臺原型-rationale.md`（在 nmth-web-guide，不在這個 repo） |

後臺用相對路徑 `../b/` 讀前臺的圖片與前臺預覽，所以發布到 here.now 時，後臺檔案放在網站根目錄，旁邊要再放一份 `b/`。後臺 here.now 連結裡的前臺預覽讀的是它自己那份 `b/`，不是前臺主連結。

各頁用網址的 `#/` 直接進入，例如 `#/login`（後臺登入）、`#/reviews`（展覽評分）、`#/qr`（QR Code 與連結）。

## 第 2 輪測試版（交給館方的版本，歷史紀錄）

| 項目 | 內容 |
|---|---|
| 對應 commit | `9fbb9db`（2026-11-25 23:00）：「展名拉線標籤固定在原位，不再因超出畫面或撞到樓層列而推移」 |
| 當時的主連結 | https://pure-jubilee-8hwd.here.now/#nmth（同一個網址，現在已是上面的新版） |

2026-11-27 核對時，主連結與備用連結的內容都與 `9fbb9db` 的 `b/index.html` 完全一致。要看當時的版本，請從 repo 取出 `9fbb9db`。

第 2 輪測試任務頁（`r2/index.html`）內所有 QR Code 與「打開導覽」按鈕，目標都是前臺主連結，所以現在掃到的是新版。

## 第 1 輪測試版（歷史版本）

- B 版 Claude Artifact：https://claude.ai/artifact/CvwNtrgjMRfrF7Ri79VQ71#nmth（連結是否可開，取決於分享權限）
- 第 1 輪測試頁原始檔：設計端 `docs/07-易用性測試/nmth-usability-test.html`（不在本 repo）

## 未上傳的大型檔案（僅記錄位置）

下列檔案因含真人聲音或超過 GitHub 單檔建議上限（50 MB），不放進 repo。位置為設計端本機專案資料夾 `nmth-web-guide/` 之下：

| 檔案 | 大小 | 位置 |
|---|---|---|
| 訪談錄音 01_20261006_資深導覽員.m4a | 約 61 MB | `docs/02-需求訪談/錄音/` |
| 訪談錄音 02_20261016_展場服務督導.m4a | 約 32 MB | 同上 |
| 訪談錄音 03_20261022_數位創新中心.m4a | 約 27 MB | 同上 |
| 訪談錄音 04_20261030_公服組營運小組.m4a | 約 21 MB | 同上 |
| 訪談錄音 05_20261030_公服教育組_展場營運組.m4a | 約 49 MB | 同上 |
| 第 1 輪易用性測試錄音 2026-9-18 易用性測試.m4a | 約 23 MB | `docs/07-易用性測試/` |
