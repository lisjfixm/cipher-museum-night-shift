// 單檔自包含 HTML 建構工具（v1.2.0 · 供雙擊離線遊玩或 Canvas 即時預覽）。
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

fs.mkdirSync('dist', { recursive: true });

await esbuild.build({
  entryPoints: ['src/main.tsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  outdir: 'dist',
  entryNames: 'bundle',
  define: { 'process.env.NODE_ENV': '"production"' },
});

const jsCode = fs.readFileSync('dist/bundle.js', 'utf8');
const cssCode = fs.existsSync('dist/bundle.css') ? fs.readFileSync('dist/bundle.css', 'utf8') : '';
const svgIcon = fs.readFileSync('public/icon.svg', 'utf8');
const iconDataUri = 'data:image/svg+xml;base64,' + Buffer.from(svgIcon).toString('base64');

const singleHtml = `<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>密碼博物館夜班 v2.4.0 · Night Shift at the Cipher Museum</title>
<meta name="description" content="3D 第一人稱密碼學解謎遊戲 v2.4.0：橫跨古埃及羅塞塔碑、巴比倫楔形泥板、斯巴達密碼棒、秦漢銅虎符與阿爾貝蒂雙盤日晷的三千年密碼史露天紀念群與九大展區 63 道謎題。" />
<link rel="icon" type="image/svg+xml" href="${iconDataUri}" />
<style>
html, body, #root { margin: 0; width: 100%; height: 100%; min-height: 100vh; overflow: hidden; background: #0b0e14; }
#root { position: fixed; inset: 0; }
body { font-family: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
${cssCode}
</style>
</head>
<body>
<div id="root"></div>
<script>
${jsCode.replace(/<\/script>/gi, '<\\/script>')}
</script>
</body>
</html>`;

fs.writeFileSync('dist/index.html', singleHtml, 'utf8');
const outPath = process.argv[2];
if (outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, singleHtml, 'utf8');
  console.log('已輸出單檔 HTML：', outPath, `(${(singleHtml.length / 1024).toFixed(1)} KB)`);
} else {
  console.log('已輸出 dist/index.html', `(${(singleHtml.length / 1024).toFixed(1)} KB)`);
}
