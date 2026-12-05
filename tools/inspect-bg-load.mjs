import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = JSON.parse(await readFile(path.join(root, 'runtime.json'), 'utf8'));
const targets = await fetch(`http://127.0.0.1:${runtime.port}/json/list`).then((response) => response.json());
const target = targets.find((item) => item.type === 'page');
if (!target) throw new Error('没有找到 Devin 主页面。');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('连接 Devin 背景检查接口超时。')), 5000);
  ws.addEventListener('open', () => {
    clearTimeout(timer);
    resolve();
  }, { once: true });
  ws.addEventListener('error', () => {
    clearTimeout(timer);
    reject(new Error('连接 Devin 背景检查接口失败。'));
  }, { once: true });
});

const result = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('背景图片加载检查超时。')), 12000);
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== 1) return;
    clearTimeout(timer);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result?.result?.value);
  });
  ws.send(JSON.stringify({
    id: 1,
    method: 'Runtime.evaluate',
    params: {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        const workbench = document.querySelector('.monaco-workbench');
        const chatRoot = [...document.querySelectorAll('.devin-app-root')]
          .find((node) => node.getBoundingClientRect().width > 100 && getComputedStyle(node).visibility !== 'hidden');
        const sources = {
          workbench: workbench ? getComputedStyle(workbench, '::before').backgroundImage : '',
          chat: chatRoot ? getComputedStyle(chatRoot, '::before').backgroundImage : '',
          bodyBefore: getComputedStyle(document.body, '::before').backgroundImage,
        };
        const results = {};
        for (const [name, value] of Object.entries(sources)) {
          const match = value.match(/url\\("(data:image[^"]+)"\\)/);
          if (!match) {
            results[name] = { hasDataUri: false, length: value.length };
            continue;
          }
          const loaded = await new Promise((resolve) => {
            const image = new Image();
            const timer = setTimeout(() => resolve({ ok: false, reason: 'timeout' }), 3000);
            image.onload = () => {
              clearTimeout(timer);
              resolve({ ok: true, width: image.naturalWidth, height: image.naturalHeight });
            };
            image.onerror = () => {
              clearTimeout(timer);
              resolve({ ok: false, reason: 'error' });
            };
            image.src = match[1];
          });
          results[name] = { hasDataUri: true, dataLength: match[1].length, loaded };
        }
        return results;
      })()`,
    },
  }));
});
ws.close();
console.log(JSON.stringify(result));