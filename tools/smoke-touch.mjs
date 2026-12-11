// 移動端冒煙：觸控模擬 → 進關 → 點擊聚焦 → 虛擬鍵盤輸入 → 提交 → 開門。
// 用法：node tools/smoke-touch.mjs <url> <outPng>
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:3199/';
const outPng = process.argv[3] || '/tmp/cipher-touch.png';
const PORT = 9345;

const chrome = spawn('chromium', [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--no-sandbox',
  '--disable-gpu-sandbox',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  '--window-size=390,844',
  '--user-data-dir=/tmp/cipher-touch-profile',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch (_) {}
    await sleep(500);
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

const touch = async (type, x, y) => {
  const start = type === 'touchEnd'
    ? []
    : [{ x, y, id: 1, radiusX: 14, radiusY: 14, force: 0.5 }];
  await send('Input.dispatchTouchEvent', { type, touchPoints: start, modifiers: 0 });
};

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
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await send('Page.navigate', { url });
  await sleep(6000);

  const lobby = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ buttons: document.querySelectorAll('button').length, canvas: !!document.querySelector('canvas') })`,
    returnByValue: true,
  });
  console.log('大廳：' + lobby.result.value);

  // 進第一關
  await send('Runtime.evaluate', { expression: `document.querySelectorAll('button')[0]?.click()` });
  await sleep(3000);

  const level = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ text: document.body.innerText.slice(0, 160), debug: window.__cipherGame?.debugState() })`,
    returnByValue: true,
  });
  console.log('關卡：' + level.result.value);

  // 點擊畫布中央聚焦機器
  await touch('touchStart', 195, 420);
  await sleep(60);
  await touch('touchMove', 196, 421);
  await sleep(60);
  await touch('touchEnd', 196, 421);
  await sleep(400);
  const focused = await send('Runtime.evaluate', {
    expression: `JSON.stringify(window.__cipherGame?.debugState())`,
    returnByValue: true,
  });
  console.log('聚焦：' + focused.result.value);

  // 透過答案輸入框寫入 CIPHER
  await send('Runtime.evaluate', {
    expression: `(() => { const i = document.querySelector('input'); i.focus(); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; setter.call(i,'CIPHER'); i.dispatchEvent(new Event('input',{bubbles:true})); return !!i; })()`,
    returnByValue: true,
  });
  await sleep(300);
  const typed = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ input: document.querySelector('input')?.value, debug: window.__cipherGame?.debugState() })`,
    returnByValue: true,
  });
  console.log('輸入：' + typed.result.value);

  // 點提交
  await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('button')].find(b=>b.textContent.includes('提交'))?.click()` });
  await sleep(500);
  const solved = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ text: document.body.innerText.slice(0, 160), debug: window.__cipherGame?.debugState(), buttons: [...document.querySelectorAll('button')].map(b=>b.textContent.trim()) })`,
    returnByValue: true,
  });
  console.log('解題後：' + solved.result.value);

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(outPng, Buffer.from(shot.data, 'base64'));

  console.log('console/例外錯誤數：' + errors.length);
  if (errors.length) console.log(errors.slice(0, 12).join('\n'));
  console.log('截圖：' + outPng);
  ws.close();
  chrome.kill('SIGKILL');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => {
  console.error('觸控冒煙失敗：' + e.message);
  try { chrome.kill('SIGKILL'); } catch (_) {}
  process.exit(2);
});
