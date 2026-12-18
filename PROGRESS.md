# 卡哆里｜開發交接

**目前已完成 B04，版本 `0.1.0-alpha.7`。下一項為 C01，尚未開始。**

## C01 起點

先在無劇情限制下走通售票亭、木馬、出口與長椅、月台、鬼屋、辦公室與回程，建立各區安全點。鋼網坡道與視線校正留給 C02、C03。詳見 [任務清單](docs/tasks.md) 和 [關卡動線](docs/level-design.md)。

現有 Three.js 白模在 `game/src/`。先看 `entrance.ts` 的售票亭與碰撞、`player.ts` 的移動與重置、`main.ts` 的場景接入。摩天輪、山景及天空球在 `park.ts`。

## 驗收與待辦

- B04 已通過 Chrome 桌機、觸控模擬與乾淨建置。設定會保留，重新整理仍會重置遊戲進度。
- A03 與 B02～B04 待 iPhone Safari、Android Chrome 實測。C01 可先做，C04 需完成 A03。
- S01 素材來源與權利清冊仍待建立。完整測試紀錄見 [任務清單](docs/tasks.md)。
