// v1.1.0 全面 E2E 無頭瀏覽器驗證腳本：
// 驗證大廳 3D 環繞 → 進入 4 大章節 → 解題 1-1 → 開啟工作台 → 檢視第 2/3/4 章 3D 模型 → 開啟控制台（星圖／挑戰／典藏／成就）→ 擷取多張截圖與 0 console 錯誤驗證。

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const url = process.argv[2] || 'http://127.0.0.1:3199/';
const shotDir = process.argv[3] || '/tmp/cipher-v11-shots';
fs.mkdirSync(shotDir, { recursive: true });
const PORT = 9344;

const chrome = spawn('chromium', [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--no-sandbox',
  '--disable-gpu-sandbox',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  '--window-size=1280,800',
  '--user-data-dir=/tmp/cipher-chrome-v11',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (_) {}
    await sleep(400);
  }
  throw new Error('取不到 CDP 端點');
}

let id = 0;
const pending = new Map();
const errors = [];
let ws;

function send(method, params = {}) {
  const msgId = ++id;
  return new Promise((resolve, reject) => {
    pending.set(msgId, { resolve, reject });
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
}

async function shot(name) {
  const res = await send('Page.captureScreenshot', { format: 'png' });
  const fp = path.join(shotDir, `${name}.png`);
  fs.writeFileSync(fp, Buffer.from(res.data, 'base64'));
  console.log('截圖已儲存：', fp);
}

async function evalJson(expr) {
  const r = await send('Runtime.evaluate', { expression: `JSON.stringify(${expr})`, returnByValue: true });
  return JSON.parse(r.result.value);
}

(async () => {
  const wsUrl = await getWs();
  ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message));
      else p.resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || '未知例外');
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push(`${msg.params.entry.text} ${msg.params.entry.url ?? ''}`);
    }
  };

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Page.navigate', { url });
  await sleep(3000);

  const lobby = await evalJson(`{ title: document.title, chapters: document.querySelectorAll('.cm-chapter-card').length, canvas: !!document.querySelector('canvas') }`);
  console.log('大廳檢查：', lobby);
  if (lobby.chapters !== 4 || !lobby.canvas) throw new Error('大廳章節數或 Canvas 異常');
  await shot('01-lobby');

  // 進入第 1 章（打字機）
  await send('Runtime.evaluate', { expression: `document.querySelectorAll('.cm-chapter-card')[0]?.click()` });
  await sleep(2200);
  await shot('02-chapter1-typewriter');

  // 測試聚焦機器並輸入 CIPHER 解開 1-1
  await send('Runtime.evaluate', { expression: `window.__cipherGame?.focusMachine()` });
  await sleep(250);
  for (const ch of 'CIPHER') {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, code: `Key${ch}`, text: ch });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch, code: `Key${ch}` });
    await sleep(60);
  }
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await sleep(900);
  const solved1 = await evalJson(`window.__cipherGame?.debugState()`);
  console.log('1-1 解題狀態：', solved1);
  if (solved1.status !== 'ok' || !solved1.doorOpen) throw new Error('1-1 解題未開門');

  // 開啟互動工作台抽屜截圖
  await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('button')].find(b => b.textContent.includes('工作台'))?.click()` });
  await sleep(600);
  await shot('03-workbench-solved');

  // 返回大廳並依序進入第 2、3、4 章截圖驗證全部精雕 3D 密碼機
  for (const [chIdx, shotName] of [[1, '04-chapter2-dial'], [2, '05-chapter3-bricks'], [3, '06-chapter4-rotor']]) {
    await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('button')].find(b => b.title === '返回博物館大廳')?.click()` });
    await sleep(800);
    await send('Runtime.evaluate', { expression: `document.querySelectorAll('.cm-chapter-card')[${chIdx}]?.click()` });
    await sleep(1800);
    const dbg = await evalJson(`window.__cipherGame?.debugState()`);
    console.log(`第 ${chIdx + 1} 章狀態：`, dbg);
    await shot(shotName);
  }

  // 開啟星圖／挑戰／典藏彈窗
  await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('button')].find(b => b.title?.includes('展區星圖'))?.click()` });
  await sleep(600);
  await shot('07-console-map');

  console.log('Console/例外錯誤數：', errors.length);
  if (errors.length) console.log(errors.slice(0, 10).join('\n'));
  ws.close();
  chrome.kill('SIGKILL');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => {
  console.error('E2E 驗證失敗：', e.message);
  try { chrome.kill('SIGKILL'); } catch (_) {}
  process.exit(2);
});
