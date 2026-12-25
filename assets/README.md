# 正式遊戲素材

放入已取得適當授權的模型、材質與音效。

## 模型

`models/` 放產生模型的 Blender 腳本，輸出到 `game/public/assets/`，共用的磚面、舊漆與匯出寫在 `common.py`，花紋、掉漆與鏽痕貼圖的工具寫在 `wear.py`，拼貼圖、木板地、燈泡與立體烘圖等設施共用的做法寫在 `kit.py`。在專案根目錄重建，相同種子會得到完全相同的檔案：

```sh
blender --background --factory-startup --python assets/models/entrance.py
blender --background --factory-startup --python assets/models/carousel.py
blender --background --factory-startup --python assets/models/cups.py
blender --background --factory-startup --python assets/models/octopus.py
blender --background --factory-startup --python assets/models/ground.py
blender --background --factory-startup --python assets/models/surfaces.py
blender --background --factory-startup --python assets/models/station.py
blender --background --factory-startup --python assets/models/house.py
blender --background --factory-startup --python assets/models/office.py
blender --background --factory-startup --python assets/models/garden.py
blender --background --factory-startup --python assets/models/hand.py
blender --background --factory-startup --python assets/models/portrait.py
```

## 權利清冊

[register.csv](register.csv) 是素材、字體、音效與 AI 使用的唯一清冊（S01）。概念圖對應的參考照片連結另見 [sources.csv](../references/sources.csv)。

- 新增或替換任何素材，同一次提交就加一列。授權證明放在 `assets/`，並在「依據與待辦」寫檔名。
- 來源、作者或授權有一項不清楚，「可否發布」就填「禁止發布」。只有查到依據才能改成「可」。
- 「隨遊戲發布」填「是」且「禁止發布」的項目，都要在 R01 前解決。
- AI 生成的素材記下工具、日期、提示詞與參考圖。

清冊是製作紀錄，不是法律意見。
