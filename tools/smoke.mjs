// 冒煙測試：開啟大廳 → 點第一關 → 檢查 canvas 與 console 錯誤 → 截圖。
// 用法：node tools/smoke.mjs <url> <outPng>
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:3199/';
const outPng = process.argv[3] || '/tmp/cipher-smoke.png';
const PORT = 9344;

const chrome = spawn('chromium', [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--no-sandbox',
  '--disable-gpu-sandbox',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  '--window-size=1280,800',
  '--user-data-dir=/tmp/cipher-chrome-profile',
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
  await sleep(6000);

  const lobby = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ title: document.title, buttons: document.querySelectorAll('button').length, canvas: !!document.querySelector('canvas') })`,
    returnByValue: true,
  });
  console.log('大廳：' + lobby.result.value);

  // 點第一個展區按鈕
  await send('Runtime.evaluate', { expression: `document.querySelectorAll('button')[0]?.click()` });
  await sleep(6000);

  const level = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ text: document.body.innerText.slice(0, 300), canvas: !!document.querySelector('canvas') })`,
    returnByValue: true,
  });
  console.log('關卡：' + level.result.value);

  // 聚焦機器並輸入 1-1 答案 CIPHER，Enter 提交
  await send('Runtime.evaluate', { expression: `document.querySelector('canvas')?.click()` });
  await sleep(300);
  const dbg = await send('Runtime.evaluate', {
    expression: `JSON.stringify(window.__cipherGame?.debugState())`,
    returnByValue: true,
  });
  console.log('聚焦狀態：' + dbg.result.value);
  for (const ch of 'CIPHER') {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, code: `Key${ch}`, text: ch });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch, code: `Key${ch}` });
  }
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await sleep(800);

  const solved = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ text: document.body.innerText.slice(0, 300), debug: window.__cipherGame?.debugState() })`,
    returnByValue: true,
  });
  console.log('解題後：' + solved.result.value);

  // 回大廳後輪流進入第二、第三關卡，確認無執行階段錯誤
  await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('button')].find(x=>x.textContent.includes('返回大廳'))?.click()` });
  await sleep(1500);
  const backDbg = await send('Runtime.evaluate', {
    expression: `JSON.stringify({ buttons: [...document.querySelectorAll('button')].map(b => b.textContent.trim()), text: document.body.innerText.slice(0, 120) })`,
    returnByValue: true,
  });
  console.log('回大廳後：' + backDbg.result.value);
  for (const idx of [1, 2]) {
    await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('button')].find(x=>x.textContent.includes('返回大廳'))?.click()` });
    await sleep(1200);
    await send('Runtime.evaluate', { expression: `document.querySelectorAll('button')[${idx}]?.click()` });
    await sleep(2500);
    const chk = await send('Runtime.evaluate', {
      expression: `JSON.stringify({ text: document.body.innerText.slice(0, 160), debug: window.__cipherGame?.debugState() })`,
      returnByValue: true,
    });
    console.log(`關卡 ${idx + 1}：` + chk.result.value);
  }

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(outPng, Buffer.from(shot.data, 'base64'));

  console.log('console/例外錯誤數：' + errors.length);
  if (errors.length) console.log(errors.slice(0, 12).join('\n'));
  console.log('截圖：' + outPng);
  ws.close();
  chrome.kill('SIGKILL');
  process.exit(errors.length ? 1 : 0);
})().catch((e) => {
  console.error('冒煙測試失敗：' + e.message);
  try { chrome.kill('SIGKILL'); } catch (_) {}
  process.exit(2);
});
