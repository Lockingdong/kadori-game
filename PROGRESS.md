# 卡哆里｜開發交接

**遠景改版已做完（alpha.52），已推送到 GitHub `main`，等製作人看過。** 摩天輪、標題背景、賽車場與山坡全部換新，動線、碰撞、劇情與存檔沒有改。手機幀率、載入秒數與實際螢幕上的亮度待實機。H04 還缺鋼網與斷口的驗收及 C04，不勾選。

**「拆」字已移除（alpha.53）。** 售票亭旁的公告拿掉，鬼屋走道的木板留著、去掉紅漆。故事仍是拆除前一晚，園內牆面不再提示。

**恐怖氛圍改版已做完全園，等製作人用電腦與 iPhone 看過**（[任務 N01～N03](docs/tasks.md)，看過才勾選）。改動已推送到 GitHub `main`。120 種順序的動線已重測。

**仍是待驗候選版。** 版本 `0.1.0-alpha.53`，測試包用 `npm run pack` 產生。程式能做的都已做完。三輪完整遊玩模擬是 alpha.48 跑的，改版後沒有重跑。下一步照 [docs/hands-on.md](docs/hands-on.md) 實測，再做 K11 盲測。故事以[故事大綱 v1.0](docs/story-outline.md) 為準，舊故事文件在 `docs/archive/`。

**新故事：** 樂園拆除前一晚，小宇拿著撕碎的尋人啟事找失蹤的孩子。五座設施（木馬、咖啡杯、八爪章魚、斷軌坡頂、鬼屋）各藏一片，順序自由，最後一片在辦公室。拼完才發現是自己，鏡中只有啟事與手電筒。回出口貼上啟事後離開，只有一個結局。以恐怖氛圍為主，不追逐、不突然驚嚇。

**現在能玩到：** 開場兩句話，看手上第一片，撿門票，五座設施任意順序找碎片並逐片拼上，辦公室拿最後一片，回出口貼啟事，顯示「找到了。」，走進晨光，最後從門外看無人的園區。木馬推轉台、咖啡杯轉開杯子、章魚拉低座艙，坡頂從護欄取下，鬼屋從人偶手中抽出，辦公室拉開卡住的抽屜。有碎片後身後出現腳步聲，每片少一層環境聲、再暗一級，第五座之後第一次停下時身後多走一步。最後一片拼上後聲音全停、鏡布滑落，鏡中只有啟事與手電筒，走路無聲。

**目標：待驗候選版（2026-12-25 與製作人談定）。** 不等 K11 盲測，把能做的做完，交測試包與一份待親自驗證的清單。分階段在本機 `main` 提交，不 push。
- 走得到的地方全部比照咖啡杯的細緻度，遠景原訂簡化，後來在 alpha.52 做成細緻版。園名統一「卡哆里樂園／KADORI」，拿掉 WORLD，歡迎牆自訂版面。
- 啟事照片用 Blender 做虛構孩子的黑白影印照。手維持中性，配深色外套袖口。
- 音效以 CC0 錄音為主、合成音補足，已接入，還沒有人耳試聽。來源與重做方式在 [docs/sound-sources.md](docs/sound-sources.md)。
- 這輪只做繁中，不做改鍵。設定、製作名單與方向鍵已完成，卡關提示已隨畫面上的目標一起移除。
- 視覺錯覺（H06）這輪不做，K11 盲測後再評估。
- 結尾已改為淡黑、片名、製作、虛構聲明，最後才出現「回到標題」。署名暫用「卡哆里製作組」，發布前確認。
- 首次載入 5 MB 內、全部 20 MB 內（目前約 4.7 MB、13.4 MB）。`?test` 先保留。

**五個階段都已完成**（舊改動、設施模型、全園模型、設定結尾音效、回歸與測試包），已推送到 GitHub `main`。

**H02、H02b 待驗：** 模擬截圖與測試通過。iPhone 幀率與載入秒數未測，用 `?test&fps` 在「旋轉木馬」「咖啡杯」「八爪章魚」「坡頂」「出口」與鏡前各記 30 秒，讀數含繪圖批數與面數。

**K11 尚未做：** 找 5 位沒看過大綱的人盲測，主持說明見 `docs/playtest.md`，每人一份的紀錄表是 `docs/playtest-sheet.md`，都已備妥，尚未開始測。需要製作人先自己玩一輪，再找人。標題畫面已有失蹤、死亡、哀傷與高處的內容提示，盲測時主持人仍要口頭說明。

**S01 完成：** 權利清冊在 [assets/register.csv](assets/register.csv)，加素材時同步加一列。發布包已附 `licenses.txt`（three.js 的 MIT 聲明，由 `vite.config.mjs` 自動產生）。R01 前要查清園名與招牌字樣。H02 原訂等 K11，製作人決定先開始，盲測若要改動入口或木馬，模型可能要重做。

**待驗：** K02～K09 的手機與桌機人工實測，項目見[驗收紀錄](docs/tasks.md)。`?test&fps` 可看幀率，測試選單可跳地點、取得或放回單片碎片、預覽暗度。

**待製作人確認：** 13 張概念圖的生成工具（清冊標「未確認」）。發布前另需確認園名商標、署名與遊戲長度。

**文件：** `browser-prototype.md`、`game-state.md`、`level-design.md`、`game-design.md` 都已依新故事改寫。`production.md` 與 `steam-followup.md` 仍是舊計畫。製作人要親自驗的項目在 [hands-on.md](docs/hands-on.md)，`npm run pack` 會把它與建置結果包成 `release/` 下的測試包（不提交）。

**美術：** [美術文件](docs/art-direction.md)已依新故事改寫，列出概念圖的取捨與缺圖清單，啟事與門票已用程式繪製，啟事照片由 Blender 算圖。

---

## 程式說明

**進度：** `progress.ts` 是主線唯一來源，只存 `ticket`、`pieces`（依取得順序）與 `posted`，其餘都推導。`player.ts` 的 `load()` 可從任一進度重建場景。只有走出鐵門不存檔。

**順序測試：** `scripts/orders.test.mjs` 不繪圖直接操作整座園區。改動設施的站位、門或牆面後，若走不到或按不到會在這裡失敗。

**碰撞：** `player.ts` 的 `move()` 把玩家當圓形，擦到牆角會推開滑過。

**存檔：** `save.ts`，格式 2。舊故事的格式 1 不轉換，開新局時原文留在 `kadori.save.v1`。規則見 `docs/game-state.md`。

**碎片：** `pieces.ts` 的 `torn()` 產生單片，由各設施自己擺放。最後一片背面朝上。

**要動手的設施：** `carousel.ts`、`cups.ts`、`octopus.ts`、`climb.ts`（坡頂）、`dummy.ts`（人偶的手）、`drawer.ts`（辦公室抽屜）實作 `ride.ts` 的 `Ride` 介面，`player.ts` 只認介面。`handling.ts` 是按住出力、座艙晃動與手垂下的規則（可測試）。會動的杯子與座艙由各自的檔案擺放，`route.ts` 跳過它們。

**啟事與門票：** `sheet.ts` 是版面與撕邊（可測試），`paper.ts` 繪製，`inspect.ts` 是拼圖與翻票畫面，`opening.ts` 是開場。檢視期間 `main.ts` 的 `tick` 暫停園區。

**地面：** `ground.py` 產生鋪面、草地與磨損貼圖。`ground.ts` 依 `greybox.ts` 的 `areas`（路徑、空地、廣場、車道）畫出平面圖，再用一張地面混合鋪面與雜草。磨損貼圖由 `lantern.ts` 的 `litByLamp(材質, true)` 套在素色物件上。

**分區載入：** `models.ts` 的 `first` 是進入前要等的，`later` 記下其餘模型的位置，由近到遠在背景載入。失敗依 `waits` 重試，再不行就由暫停選單的「重新載入場景」或恢復連線補載。

**全園氛圍：** `reeds.ts` 是芒草，`trails` 是小路，`built` 是不長草的建物範圍（新增建物要補），`deepAt()` 回答某點是否在草裡，19 公尺外換成少量寬葉。`leftovers.ts` 是遺留物與它們的小碰撞牆。霧在 `lantern.ts` 的 `mistParts`，距離在 `daylight.ts` 的 `darkness`，室內由 `main.ts` 的 `shelter()` 關掉。招牌一律用 `greybox.ts` 的 `name()`，新字要先加進 `fonts.ts` 的 `brushed`。`orders.test.mjs` 的動線測試加 `WAYS=1` 會列出每段距離。

**遠景：** `hill.ts` 是山坡地形與摩天輪、賽道的位置。`wheel.ts` 組裝摩天輪並讓車廂微晃（低畫質與「減少動態」時靜止），夜裡會提亮以保持輪廓。`raceway.ts` 畫路面、路緣、裂縫與起跑格，`empty` 是空著的那一格。`forest.ts` 是圍欄外的樹，靠近才用完整模型，其餘是三張交叉的圖卡。`haze.ts` 是遠山稜線與薄霧。山坡芒草在 `reeds.ts` 的 `slope()`，高度有上限，不會擋住彎道。月台後方的高樹與矮樹是刻意遮擋，讓賽道與整座摩天輪到坡頂才看得到。

**鬼屋：** 怒臉、光頭人偶頭與防塵布都在 `assets/models/house.py`（`--look mask` 等只算圖、不輸出）。`crowd.ts` 是人偶的位置、碰撞與組裝，沿用鐵網人偶的身體，看不到的房間由 `lookIn()` 收起。

**字型：** 兩套 OFL 字型裁成只含遊戲用字。改過任何文字都要重跑 `assets/fonts/cut.py`，`fonts.test.mjs` 會抓到漏字。原始字型不入庫。

**共用表面：** `surfaces.py` 是水泥、灰泥、木板、鐵皮、地磚與樹葉，`cladding.ts` 的 `clad(名稱)` 套用，顏色仍由各物件決定。招牌的舊化在 `signwork.ts`，植栽與圍欄在 `garden.ts`。啟事照片由 `portrait.py` 算圖，`paper.ts` 的 `loadPortrait()` 在開始前載入，失敗就畫簡圖。

**模型：** `assets/models/` 的腳本用 Blender 產生 `game/public/assets/` 的 GLB。`models.ts` 載入後藏起 `greybox.ts` 以 `mark()` 標成同名的白模，以及 `name` 同名的單件，載入失敗就保留。會動的杯子掛在 `cups.cup`，會動的手臂與座艙掛在 `octopus.arm`、`octopus.cabin`。碰撞仍在 `entrance.ts` 與 `route.ts`，改尺寸時兩邊要一起改。木馬掛在 `carousel.turning` 下整座一起轉。新增模型要同步 `check.mjs` 的 `models`、`models.test.mjs` 與清冊。鏽色保持褐色，避免像血跡。`wear.py` 是花紋與舊化的共用工具，`look.py` 可算出單張檢查圖。三種杯色在 `cups.glb` 的同一張圖上下排列，`models.ts` 的 `bandShare` 要與 `cups.py` 的 `ROWS['band']` 一致。碎片旁的表面要保持偏暗，避免淺色掉漆混淆。

**門與公告欄：** `gates.ts` 管辦公室北門、側門與鐵門雙開。公告欄位置是 `entrance.ts` 的 `boardAt`，掛在門柱側面，門外也看得到。

**結尾：** `ending.ts` 控制變白、門外鏡頭與淡出的時間，聲音與收尾畫面接在 `main.ts` 的 `ending.cut`、`fade`、`done`。工程車與鳥鳴是 `sound.ts` 的 `approach()`、`wake()`。

**天色：** `daylight.ts` 有深夜、泛白、清晨、晨光四種，由 `worldOf().look` 決定。

**K02 程式：** `flashlight.ts` 是手電筒，進園起一直亮、亮度固定。`lantern.ts` 把光線與暗度寫進材質，**園內新材質一律要包 `litByLamp()`**，否則暗處會發亮。暗度由 `daylight.ts` 的 `darkness`（0～5 片）與 `darken()` 控制，只影響夜間，`main.ts` 的 `thin()` 依片數同時調整暗度與環境聲。

**鏡子：** `mirror.ts` 是鏡子、滑落的布，以及只有鏡中看得到的啟事與手電筒。`reveal()` 播放滑落，`set()` 直接套用。位置是 `lantern.ts` 的 `glass`，反射光也在那裡計算，只適用朝北的牆面。

**木馬與腳步：** `turntable.ts` 是轉台狀態，`steps.ts` 把走路距離換成腳步，`main.ts` 的 `walk()` 依進度決定有沒有身後的腳步，第一片在坡頂時由 `climb.lingering` 延到下坡。第五座之後多走的一步是 `steps.ts` 的 `Straggler`，不存檔。

**聲音：** `ambience.ts` 是各層的順序、位置影響與合成循環音（可測試）。`tapes.ts` 下載錄音，`sound.ts` 有錄音就播錄音，否則用合成音。`assets/audio/cut.py` 剪出 8 個檔案與 `clips.json`（每段的位置），音量在 `sound.ts` 的 `trims` 與各 `clip()`。腳步地面由 `ground.ts` 的 `pavedAt()` 判斷。`thin()` 逐片淡出，`surround()` 依所在位置調整。拍數與距離仍可在測試選單調整。

**介面：** 畫面上沒有目標，只寫在 `book.ts` 的物品冊。`settings.ts` 以輸入框的 id 存取設定，新增一項要同步 `index.html` 的 `#options`。亮度是 `toneMappingExposure`，自訂著色器要包 `tonemapping_fragment` 才會跟著變。目標文字為暫定稿。

**已移除：** 比對、出口循環、廣播、時刻、合照、真相演出、第一人稱的門票手錶，以及「即拍即取」攝影攤與辦公室的空公告欄（後兩項在 alpha.38 移除），需要參考時從 git `cd430b4` 取回。

**測試模式：** `testing.ts`，網址加 `?test`，存檔獨立於該分頁，正式發布前移除（J07）。

**手機實測：** iPhone Safari 已在 alpha.13 試玩，回報整體 OK、都是 60 fps，無阻擋問題，靈敏度維持預設 5。機型、iOS 版本、載入秒數、下載量、音訊、中斷恢復與截圖未逐項回報。目前沒有 Android 手機，A03、C04 不勾選，也不擋後續工作。

**其他：** 鬼屋怒臉已改為原創造型，概念圖所參考的實拍出處仍待查，見[參考素材](references/README.md)。JS 約 819 kB，仍有體積警告。素材共約 12.6 MB（含音效），進入前連同程式約需 4.7 MB。
