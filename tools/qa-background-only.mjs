import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = JSON.parse(await readFile(path.join(root, 'runtime.json'), 'utf8'));
const targets = await fetch(`http://127.0.0.1:${runtime.port}/json/list`).then((response) => response.json());
const target = targets.find((item) => item.type === 'page');
if (!target) throw new Error('没有找到 Devin 主页面。');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('连接 Devin 背景测试接口超时。')), 5000);
  ws.addEventListener('open', () => {
    clearTimeout(timer);
    resolve();
  }, { once: true });
  ws.addEventListener('error', () => {
    clearTimeout(timer);
    reject(new Error('连接 Devin 背景测试接口失败。'));
  }, { once: true });
});

let nextId = 0;
const pending = new Map();
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (!message.id) return;
  const item = pending.get(message.id);
  if (!item) return;
  pending.delete(message.id);
  clearTimeout(item.timer);
  if (message.error) item.reject(new Error(`${item.method}: ${message.error.message}`));
  else item.resolve(message.result || {});
});

const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  const timer = setTimeout(() => {
    pending.delete(id);
    reject(new Error(`${method} 超时。`));
  }, 10000);
  pending.set(id, { resolve, reject, timer, method });
  ws.send(JSON.stringify({ id, method, params }));
});

const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true });
  return result.result?.value;
};

await evaluate(`(() => {
  const style = document.createElement('style');
  style.id = 'qa-background-only';
  style.textContent = '.monaco-workbench > * { visibility: hidden !important; }';
  document.documentElement.appendChild(style);
  return true;
})()`);

try {
  const result = await send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  });
  const output = path.join(root, 'qa-background-only.png');
  const bytes = Buffer.from(result.data, 'base64');
  await writeFile(output, bytes);
  console.log(output);
  console.log(`BACKGROUND_ONLY_BYTES=${bytes.length}`);
} finally {
  await evaluate(`document.getElementById('qa-background-only')?.remove()`);
  ws.close();
}