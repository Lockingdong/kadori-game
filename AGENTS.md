# 卡哆里｜協作規則

- 用繁體中文簡短回覆，聚焦結果、驗證與未完成事項。只處理使用者指定的範圍。
- 新對話接續開發時，先讀 `PROGRESS.md`，用 `git status --short` 確認現況。單純問答或提交可直接查所需資訊。
- 用 `rg -n 'C01' docs/tasks.md` 定位任務，將 C01 換成當次編號。按需讀相關段落與程式，避免重讀整份文件、歷史紀錄或建置產物。
- 任務與驗收看 `docs/tasks.md`，操作看 `docs/browser-prototype.md`，動線看 `docs/level-design.md`，事件與存檔看 `docs/game-state.md`。
- 在 `game/` 執行 npm 指令。按改動驗證實際玩法。`npm test` 檢查發布腳本，`npm run verify` 乾淨重建，`npm run build` 更新本機預覽。只摘要結果及相關錯誤。
- 完成任務後更新 `docs/tasks.md` 的勾選和驗收紀錄，並覆寫 `PROGRESS.md` 的當前摘要。實機與模擬分開記錄，未測項目明列待驗。
- 使用者明確要求才 commit 或 push，兩者分別授權。提交前核對範圍及 `git diff --cached --check`。若可確認已驗證的內容與環境未變，不重跑相同測試。
