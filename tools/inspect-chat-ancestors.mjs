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
  const timer = setTimeout(() => reject(new Error('连接 Devin 聊天父级检查超时。')), 5000);
  ws.addEventListener('open', () => {
    clearTimeout(timer);
    resolve();
  }, { once: true });
  ws.addEventListener('error', () => {
    clearTimeout(timer);
    reject(new Error('连接 Devin 聊天父级检查失败。'));
  }, { once: true });
});

const value = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('读取聊天父级超时。')), 8000);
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
      returnByValue: true,
      expression: `JSON.stringify((() => {
        const panes = [...document.querySelectorAll('[class*="chat-pane"]')]
          .filter((node) => node.getBoundingClientRect().width > 100 && node.getBoundingClientRect().height > 100);
        const visible = panes.find((node) => getComputedStyle(node).visibility === 'visible') || panes[0];
        if (!visible) return null;
        const chain = [];
        let current = visible;
        while (current && current !== document.body && chain.length < 12) {
          const style = getComputedStyle(current);
          const rect = current.getBoundingClientRect();
          chain.push({
            tag: current.tagName,
            className: typeof current.className === 'string' ? current.className.slice(0, 180) : '',
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            visibility: style.visibility,
            display: style.display,
            backgroundColor: style.backgroundColor,
            backgroundImage: style.backgroundImage.slice(0, 140),
            backdropFilter: style.backdropFilter,
            overflow: style.overflow,
            position: style.position,
          });
          current = current.parentElement;
        }
        return chain;
      })())`,
    },
  }));
});
ws.close();
console.log(value);