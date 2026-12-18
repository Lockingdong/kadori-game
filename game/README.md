# 遊戲工程

已完成 B01 桌機售票亭白模，A03 手機驗收待實機。在此維護一套 Three.js 專案，直接交付[電腦與手機瀏覽器正式版](../docs/browser-prototype.md)。兩端共用劇情、關卡及存檔格式，依輸入方式與效能調整介面及畫質。參見[任務清單](../docs/tasks.md)。

## A01 起採用的建置流程

實測環境為 Node.js 20.19.0、npm 10.8.2、Blender 5.3.1。測試場景由程式生成，重建時不需要 Blender。以下指令於 `game/` 執行。Node.js 與 npm 用於開發及建置，正式站提供靜態檔案。

| 指令 | 用途 |
| --- | --- |
| `npm ci` | 依已提交的 `package-lock.json` 還原依賴 |
| `npm run dev` | 用 Vite 在本機開發 |
| `npm run build` | 檢查版本與 TypeScript 型別，建置至 `dist/` 後檢查發布內容 |
| `npm run preview -- --host 127.0.0.1 --port 8060` | 本機驗收建置結果 |

程式放在 `src/`。Three.js 負責場景、相機及渲染，遊戲程式管理移動、碰撞、互動與存檔。鍵鼠與觸控共用同一組遊戲動作。只將已核准的 GLB、貼圖與音效放進 `public/assets/`，Blender 原檔與參考照片留在發布目錄外。

## A04 自動驗證

在 `game/` 執行 `npm run verify`。腳本將目前工作區的建置輸入複製到獨立暫存目錄，依序執行 `npm ci` 與 `npm run build`。成功或失敗都會清理暫存目錄，保留本機的 `node_modules/` 和 `dist/`。要更新本機預覽，另行執行 `npm run build`。

| 指令 | 檢查範圍 |
| --- | --- |
| `npm run check:version` | 比對 package.json 與鎖定檔頂層、根套件的名稱及版本 |
| `npm run check:dist` | 核對版本，檢查現有發布檔案及入口腳本中的版本字串 |
| `npm test` | 用暫存測試檔驗證成功與失敗案例 |

目前只允許 `index.html` 和它引用的單一 `assets/index-*.js`。檢查會拒絕額外檔案、內嵌圖片、原始碼對應檔及參考素材路徑。加入正式素材、獨立 CSS 或分割腳本時，同步更新 `scripts/check.mjs` 與測試。若增加 Vite 設定等建置輸入，請同步更新 `scripts/verify.mjs` 的複製清單。

## 重建與驗證

從專案根目錄執行以下指令，再開啟 <http://127.0.0.1:8060/>。確認摩天輪與版本列可見，調整視窗後畫面應重新構圖。按 Ctrl+C 停止服務。

```sh
cd game
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 8060 --strictPort
```

A01 前的本機備份包含截至 `b62cd22` 的主線歷史。若要還原到獨立目錄，從專案根目錄執行 `git clone ../kadori-backups/pre-A01-b62cd22.bundle ../kadori-restored`。備份不包含本次初始化成果。

## B01 桌機試玩

使用 Chrome 點「進入樂園」，用 WASD 移動，按住 Shift 快走，滑鼠環視。低頭瞄準腳邊的票，或走近左側售票窗瞄準票面。準星變成金色圓圈時按 E，兩處共用同一張票。按 Esc 或切換分頁會暫停。調整音量、靈敏度與聲音字幕後，點「繼續」恢復。設定只保留到重新整理前。

開場三聲提示音與風聲由 Web Audio 即時合成。字幕使用同一音訊時鐘，暫停後續播應接續原來的位置。若瀏覽器拒絕滑鼠鎖定，請回到遊戲頁面再點「繼續」。

暫停選單的「回安全點」會回到售票亭起點並保留持票狀態。重新整理會重置白模進度。手機目前保留 A03 音訊測試流程，觸控移動留待 B02。

白模暫定眼高 1.18 公尺、水平碰撞半寬 0.24 公尺、拿票距離 2.15 公尺。步行每秒 2.6 公尺，快走每秒 4 公尺。
