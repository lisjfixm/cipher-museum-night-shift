// 最小 coding-agent 驅動：直連 aihubs gpt-6-astra（SSE 串流），工具讀寫檔案／跑白名單命令。
// 用法：AIHUBS_API_KEY=sk-... node tools/agent-astra.mjs "<任務>"
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MODEL = 'gpt-6-astra';
const BASE = 'https://api.aihubs.vip/v1';
const KEY = process.env.AIHUBS_API_KEY;
const MAX_ROUNDS = 15;

if (!KEY) {
  console.error('缺少 AIHUBS_API_KEY');
  process.exit(2);
}

const ALLOWED_CMDS = [
  'npx tsc --noEmit',
  'npm test',
  'npm run build',
  'git status',
  'git diff',
  'git ls-files',
  'ls',
  'cat ',
  'sed -n',
  'head ',
  'rg ',
  'grep ',
  'node tools/',
];

function safeResolve(p) {
  const abs = path.resolve(REPO, p);
  if (!abs.startsWith(REPO)) throw new Error(`不准離開專案：${p}`);
  return abs;
}

const tools = [
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: '讀取專案內文字檔內容；可用 offset/limit 依行分頁',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          offset: { type: 'number', description: '起始行（從 1 開始）' },
          limit: { type: 'number', description: '行數' },
        },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: '寫入（覆蓋）專案內檔案',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string' }, content: { type: 'string' } },
        required: ['path', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description: '取代檔案中第一段 old_string 為 new_string',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          old_string: { type: 'string' },
          new_string: { type: 'string' },
        },
        required: ['path', 'old_string', 'new_string'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_command',
      description: '執行白名單內的檢查命令',
      parameters: { type: 'object', properties: { cmd: { type: 'string' } }, required: ['cmd'] },
    },
  },
];

function execTool(name, args) {
  switch (name) {
    case 'read_file': {
      const lines = fs.readFileSync(safeResolve(args.path), 'utf8').split('\n');
      const start = Math.max(0, (args.offset ?? 1) - 1);
      const slice = typeof args.limit === 'number' ? lines.slice(start, start + args.limit) : lines.slice(start);
      return slice.map((l, i) => `${start + i + 1}\t${l}`).join('\n');
    }
    case 'write_file': {
      const abs = safeResolve(args.path);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, args.content);
      return `已寫入 ${args.path}`;
    }
    case 'edit_file': {
      const abs = safeResolve(args.path);
      const src = fs.readFileSync(abs, 'utf8');
      if (!src.includes(args.old_string)) throw new Error('找不到 old_string');
      fs.writeFileSync(abs, src.replace(args.old_string, args.new_string));
      return `已更新 ${args.path}`;
    }
    case 'run_command': {
      const cmd = args.cmd.trim();
      if (!ALLOWED_CMDS.some((c) => cmd.startsWith(c))) throw new Error(`命令不在白名單：${cmd}`);
      try {
        return execSync(cmd, { cwd: REPO, timeout: 120000, encoding: 'utf8', stdio: 'pipe' });
      } catch (e) {
        return `exit=${e.status}\n${(e.stdout || '')}\n${(e.stderr || '')}`;
      }
    }
    default:
      throw new Error(`未知工具 ${name}`);
  }
}

async function chat(messages) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 90000);
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages, tools, tool_choice: 'auto', stream: true, temperature: 0.2 }),
    signal: ctrl.signal,
  });
  clearTimeout(timer);
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  const toolCalls = new Map();
  let content = '';
  let finish = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const data = t.slice(5).trim();
      if (data === '[DONE]') continue;
      let j;
      try { j = JSON.parse(data); } catch { continue; }
      const delta = j.choices?.[0]?.delta;
      if (!delta) continue;
      if (delta.content) content += delta.content;
      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          const cur = toolCalls.get(idx) ?? { id: '', type: 'function', function: { name: '', arguments: '' } };
          if (tc.id) cur.id = tc.id;
          if (tc.function?.name) cur.function.name += tc.function.name;
          if (tc.function?.arguments) cur.function.arguments += tc.function.arguments;
          toolCalls.set(idx, cur);
        }
      }
      if (j.choices?.[0]?.finish_reason) finish = j.choices[0].finish_reason;
    }
  }
  return { content, tool_calls: [...toolCalls.values()], finish };
}

const task = process.argv.slice(2).join(' ');
if (!task) { console.error('缺少任務描述'); process.exit(2); }

const messages = [
  {
    role: 'system',
    content: [
      '你是資深前端工程師，在一個 React 19 + Vite + TypeScript + Three.js 專案中工作。',
      '只修改本專案檔案；工具可用 read_file（可用 offset/limit 依行分頁）/ write_file / edit_file / run_command。',
      '完成後必須用 run_command 跑 `npx tsc --noEmit` 與 `npm test`，修到通過為止。',
      '不得改動各關答案與密碼學資料定義；保持既有架構。',
    ].join('\n'),
  },
  { role: 'user', content: task },
];

for (let round = 0; round < MAX_ROUNDS; round += 1) {
  const out = await chat(messages);
  const assistant = { role: 'assistant', content: out.content || '' };
  if (out.tool_calls.length) {
    assistant.tool_calls = out.tool_calls;
    messages.push(assistant);
    for (const tc of out.tool_calls) {
      let args = {};
      try { args = JSON.parse(tc.function.arguments || '{}'); } catch { /* 留空 */ }
      console.log(`  ↳ ${tc.function.name} ${JSON.stringify(args).slice(0, 200)}`);
      let result;
      try {
        result = execTool(tc.function.name, args);
      } catch (e) {
        result = `錯誤：${e.message}`;
      }
      console.log(`  ↳ 結果 ${String(result).slice(0, 200).replace(/\n/g, ' ')}`);
      messages.push({ role: 'tool', tool_call_id: tc.id, content: String(result).slice(0, 30000) });
    }
    console.log(`--- 輪次 ${round + 1}：工具 ${out.tool_calls.map((t) => t.function.name).join(', ')}`);
    continue;
  }
  messages.push(assistant);
  console.log('\n=== gpt-6-astra 最終回覆 ===');
  console.log(out.content);
  break;
}
