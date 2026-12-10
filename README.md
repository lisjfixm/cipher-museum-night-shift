# 密碼博物館夜班 · Night Shift at the Cipher Museum

3D 第一人稱密碼學解謎遊戲（v1.0 範圍：入口大廳＋前三關「藏／移／換」共 21 小關）。

## 操作

- WASD 移動，滑鼠轉頭
- 點擊機器聚焦，實體鍵盤打字，Enter 提交
- 答對後走近右側門，點擊門並按 Enter 進入下一關
- 進度存於瀏覽器 localStorage

## 開發

```bash
npm install
npm run dev      # 開發伺服器
npm run lint     # tsc --noEmit
npm test         # 單元測試
npm run build    # 生產建構（gh-pages 子路徑：VITE_BASE=/cipher-museum-night-shift/）
```

技術棧：React 19、Vite 8、TypeScript 7、Three.js，全程序化建模，無外部素材。

## 關卡設計

見 `../密碼博物館夜班_GDD.md`（專案上層目錄的設計文件 v0.4）。
