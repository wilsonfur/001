# SIZING 車架尺寸與騎姿配對計算器

simnabike 用的行動優先 PWA。輸入騎士 HX、HY、座高與坐墊後退，即時比對內建車架幾何、龍頭與墊片，並可離線使用。

## 開發

```bash
npm install
npm run icons
npm test
npm run dev
```

正式建置：

```bash
npm run build
npm run preview
```

## 功能

- 已驗證車架庫：Factor Elara 2026、OSTRO VAM Gen 03、Tarmac SL8、HASA Cometa 2026、HASA RSX 2022
- 自訂車架、JSON 匯出／匯入、客戶配對紀錄（localStorage）
- 多車並列比較、HX/HY 落點圖、LINE 分享
- 可安裝 PWA、Service Worker 離線快取
