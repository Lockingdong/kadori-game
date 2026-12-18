# 遊戲工程

已完成 A02 桌機啟動與視角測試。在此維護一套 Three.js 專案，直接交付[電腦與手機瀏覽器正式版](../docs/browser-prototype.md)。兩端共用劇情、關卡及存檔格式，依輸入方式與效能調整介面及畫質。參見[任務清單](../docs/tasks.md)。

## A01 起採用的建置流程

實測環境為 Node.js 20.19.0、npm 10.8.2、Blender 5.3.1。測試場景由程式生成，重建時不需要 Blender。以下指令於 `game/` 執行。Node.js 與 npm 用於開發及建置，正式站提供靜態檔案。

| 指令 | 用途 |
| --- | --- |
| `npm ci` | 依已提交的 `package-lock.json` 還原依賴 |
| `npm run dev` | 用 Vite 在本機開發 |
| `npm run build` | 先做 TypeScript 型別檢查，再建置至 `dist/` |
| `npm run preview -- --host 127.0.0.1 --port 8060` | 本機驗收建置結果 |

程式放在 `src/`。Three.js 負責場景、相機及渲染，遊戲程式管理移動、碰撞、互動與存檔。鍵鼠與觸控共用同一組遊戲動作。只將已核准的 GLB、貼圖與音效放進 `public/assets/`，Blender 原檔與參考照片留在發布目錄外。

## 重建與驗證

從專案根目錄執行以下指令，再開啟 <http://127.0.0.1:8060/>。確認摩天輪與版本列可見，調整視窗後畫面應重新構圖。按 Ctrl+C 停止服務。

```sh
cd game
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 8060 --strictPort
```

A01 前的本機備份包含截至 `b62cd22` 的主線歷史。若要還原到獨立目錄，從專案根目錄執行 `git clone ../kadori-backups/pre-A01-b62cd22.bundle ../kadori-restored`。備份不包含本次初始化成果。

## A02 桌機試玩

使用 Chrome 點「進入樂園」，移動滑鼠調整視線。場景目前只涵蓋摩天輪周邊，視角有範圍限制。按 Esc 或切換分頁會暫停。調整音量、靈敏度與聲音字幕後，點「繼續」恢復。設定只保留到重新整理前。

開場三聲提示音與風聲由 Web Audio 即時合成。字幕使用同一音訊時鐘，暫停後續播應接續原來的位置。若瀏覽器拒絕滑鼠鎖定，請回到遊戲頁面再點「繼續」。
