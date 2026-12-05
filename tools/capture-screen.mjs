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
  const timer = setTimeout(() => reject(new Error('连接 Devin 截图接口超时。')), 5000);
  ws.addEventListener('open', () => {
    clearTimeout(timer);
    resolve();
  }, { once: true });
  ws.addEventListener('error', () => {
    clearTimeout(timer);
    reject(new Error('连接 Devin 截图接口失败。'));
  }, { once: true });
});

const image = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('截图超时。')), 10000);
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== 1) return;
    clearTimeout(timer);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result?.data);
  });
  ws.send(JSON.stringify({
    id: 1,
    method: 'Page.captureScreenshot',
    params: { format: 'png', fromSurface: true, captureBeyondViewport: false },
  }));
});
ws.close();

const outputName = path.basename(process.argv[2] || 'qa-current-v2.png');
const output = path.join(root, outputName);
const bytes = Buffer.from(image, 'base64');
await writeFile(output, bytes);
console.log(output);
console.log(`SCREENSHOT_BYTES=${bytes.length}`);