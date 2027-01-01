# 卡哆里｜音效來源清單

2026-12-25 逐頁核對，每一項的頁面都標示 CC0，可商用、可修改、不必署名。製作人同意後已於同日下載當時的 16 個檔案（結尾的工程車後來移除），原始檔放在 `assets/audio/source/`（不提交），剪好的 7 個檔案共約 1.01 MB，在 `game/public/assets/`。逐件權利見[清冊](../assets/register.csv)。

重新下載時，每個檔案各放一個資料夾，例如 `source/0997/0997.ogg`，壓縮檔解到 `source/wood-metal/x/`。再執行：

```bash
python3 assets/audio/cut.py
```

**沒有採用：** `0304.ogg`（持續的低頻底噪）與 `Fantozzi-footsteps.7z`（備用，沒用到）。挑選依據是頻譜與波形，**沒有人耳試聽**，要用耳機確認。

## BigSoundBank（Joseph Sardin 錄製）

下載網址為 `https://bigsoundbank.com/UPLOAD/ogg/編號.ogg`，授權見[說明頁](https://bigsoundbank.com/licenses.html)。

| 檔名 | 頁面 | 長度 | 大小 | 用途 |
| --- | --- | --- | --- | --- |
| 0997.ogg | [Frogs #1](https://bigsoundbank.com/frogs-1-s0997.html) | 1:31 | 2.46 MB | 蛙鳴層。背景有水聲，需濾掉 |
| 1470.ogg | [Nocturnal insects #4](https://bigsoundbank.com/nocturnal-insects-4-s1470.html) | 2:32 | 11.90 MB | 蟲鳴層。遠處有車聲，需濾掉 |
| 0904.ogg | [Wind in the trees](https://bigsoundbank.com/forest-wind-in-the-trees-s0904.html) | 3:39 | 6.51 MB | 風與樹葉層 |
| 1051.ogg | [Wind and tree squeaks](https://bigsoundbank.com/wind-and-tree-squeaks-s1051.html) | 2:33 | 4.14 MB | 坡頂與月台的風、木頭擠壓聲 |
| 3575.ogg | [Birds in the city #1](https://bigsoundbank.com/birds-in-the-city-1-s3575.html) | 1:28 | 1.37 MB | 天亮的鳥鳴 |
| 2355.ogg | [Metal barrier opening #1](https://bigsoundbank.com/grinding-metal-barrier-opening-1-s2355.html) | 0:03 | 0.03 MB | 出口鐵門 |
| 2357.ogg | [Metal barrier opening #3](https://bigsoundbank.com/grinding-metal-barrier-opening-3-s2357.html) | 0:03 | 0.02 MB | 轉台與章魚手臂的金屬摩擦 |
| 0304.ogg | [Grinding metal gate #2](https://bigsoundbank.com/grinding-metal-gate-2-s0304.html) | 0:02 | 0.03 MB | 側門、鉸鏈 |
| 1094.ogg | [Swing lightly loaded](https://bigsoundbank.com/swing-lightly-loaded-s1094.html) | 0:47 | 1.67 MB | 座艙搖晃、木馬與咖啡杯的吱嘎聲 |
| 0785.ogg | [Paper](https://bigsoundbank.com/paper-s0785.html) | 0:30 | 0.81 MB | 拿起、拼上啟事 |
| 0792.ogg | [Metal drawers #1](https://bigsoundbank.com/metal-drawers-1-s0792.html) | 0:24 | 0.69 MB | 辦公室卡住的抽屜 |
| 1318.ogg | [Fast steps on concrete](https://bigsoundbank.com/fast-steps-on-concrete-s1318.html) | 1:02 | 2.05 MB | 水泥地腳步，拆成單步 |
| 0854.ogg | [Steps in the short grass](https://bigsoundbank.com/steps-in-the-short-grass-s0854.html) | 0:31 | 1.12 MB | 草地腳步，拆成單步 |

## OpenGameArt

| 檔名 | 頁面 | 大小 | 用途 |
| --- | --- | --- | --- |
| [100-CC0-wood-metal-SFX.zip](https://opengameart.org/sites/default/files/100-CC0-wood-metal-SFX.zip) | [100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) | 1.99 MB | 鋼網與木板腳步、門閂、停下時的撞擊聲、人偶碰撞聲 |
| [Fantozzi-footsteps.7z](https://opengameart.org/sites/default/files/Fantozzi-footsteps.7z) | [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | 0.48 MB | 單步腳步，備用 |

## 生成素材

`laugh.mp3`（alpha.92）取自製作 `fair.mp3` 時用 OpenAI Sound 生成的孩子笑聲，濾去低頻與高頻、加一點回音、頭尾淡化，約 8 秒、48 kbps 單聲道，沒有人試聽過。原始檔不入庫。

## 維持合成音

鬼屋鐵捲門（alpha.86）沿用鐵門與停止聲，疊上合成的金屬摩擦聲，從鬼屋方向播放。

坡頂下坡的大震動以合成音為主，混入放慢的關門聲與鐵門聲，經限幅避免過大（alpha.84）。

遠方公路聲、旗繩敲桿聲與鏡布滑落，沒有找到更合適的錄音，沿用現有合成音再微調。
