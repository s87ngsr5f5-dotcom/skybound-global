# SKYBOUND GLOBAL — 全球 10+ 小時高精度世界地圖 AI 訓練計畫書

（同步備份自計畫 Artifact，完整規格請見計畫檔案）

* **Phase 1 (2.5h)**：全球 471 座城市真實 OSM 建築／屋頂／外牆／道路採集與斷點快取（`training-data/global_osm_corpus.npz`）
* **Phase 2 (1.0h)**：24 維 Fourier 空間位置編碼特徵工程 + 5-Fold 地理空間交叉驗證
* **Phase 3 (5.0h)**：5-Fold 深層殘差網路（`24 → 128 → 128 [Res] → 128 [Res] → 96 → 14`）× 1,200 Epochs（AdamW + SGDR + SWA + 每 25 Epochs 自動 Checkpoint）
* **Phase 4 (1.2h)**：5-Fold 教師集成 → 瀏覽器輕量學生模型知識蒸餾（`< 240 KB`、`< 0.012 ms/筆`）
* **Phase 5 (0.8h)**：全球 471 城統計回測 + 58 項回歸測試 + 自動部署 Cloudflare Pages
