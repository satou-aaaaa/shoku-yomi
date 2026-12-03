// アプリのアイコン（icon-192.png・icon-512.png）を作る。紺の地に、月に隠されて輪が残る太陽（金環日食）。
// 使い方: node tools/make-icons.cjs（qa/ の playwright を使う）
const path = require("path");
const { chromium } = require(path.join(__dirname, "..", "qa", "node_modules", "playwright"));
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const s of [192, 512]) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<body style="margin:0"><svg width="${s}" height="${s}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="100" fill="#123554"/><circle cx="50" cy="50" r="30" fill="#f6d77a"/><circle cx="50" cy="50" r="25" fill="#123554"/><circle cx="50" cy="50" r="38" fill="none" stroke="#f6d77a" stroke-width="2" stroke-dasharray="3 5" opacity="0.7"/></svg></body>`);
    await p.screenshot({ path: path.join(__dirname, "..", `icon-${s}.png`), clip: { x: 0, y: 0, width: s, height: s } });
  }
  await b.close();
})();
