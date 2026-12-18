# 遊戲工程

尚未初始化。從 A01 起在此維護一套 Three.js 專案，直接交付[電腦與手機瀏覽器正式版](../docs/browser-prototype.md)。兩端共用劇情、關卡及存檔格式，依輸入方式與效能調整介面及畫質。參見[任務清單](../docs/tasks.md)。

## A01 起採用的建置流程

以下指令預計在初始化後於 `game/` 執行。Node.js 與 npm 用於開發及建置，正式站提供靜態檔案。

| 指令 | 用途 |
| --- | --- |
| `npm ci` | 依已提交的 `package-lock.json` 還原依賴 |
| `npm run dev` | 用 Vite 在本機開發 |
| `npm run build` | 先做 TypeScript 型別檢查，再建置至 `dist/` |
| `npm run preview -- --host 127.0.0.1 --port 8060` | 本機驗收建置結果 |

程式放在 `src/`。Three.js 負責場景、相機及渲染，遊戲程式管理移動、碰撞、互動與存檔。鍵鼠與觸控共用同一組遊戲動作。只將已核准的 GLB、貼圖與音效放進 `public/assets/`，Blender 原檔與參考照片留在發布目錄外。
