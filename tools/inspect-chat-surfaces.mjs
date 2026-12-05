import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = JSON.parse(await readFile(path.join(root, 'runtime.json'), 'utf8'));
const targets = await fetch(`http://127.0.0.1:${runtime.port}/json/list`).then((response) => response.json());

async function inspectTarget(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('连接目标超时')), 5000);
    ws.addEventListener('open', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('连接目标失败'));
    }, { once: true });
  });

  const value = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('读取聊天面板超时')), 8000);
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
          const surfaces = [...document.querySelectorAll('[class*="group/pane-surface"]')];
          const chatPanes = [...document.querySelectorAll('[class*="chat-pane"]')];
          const history = [...document.querySelectorAll('[data-chat-history-variant]')];
          const describe = (node) => {
            if (!node) return null;
            const style = getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            return {
              tag: node.tagName,
              className: typeof node.className === 'string' ? node.className.slice(0, 180) : '',
              x: Math.round(rect.x),
              y: Math.round(rect.y),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
              display: style.display,
              visibility: style.visibility,
              opacity: style.opacity,
              zIndex: style.zIndex,
              position: style.position,
              backgroundColor: style.backgroundColor,
              backgroundImage: style.backgroundImage.slice(0, 180),
              backgroundSize: style.backgroundSize,
              backgroundPosition: style.backgroundPosition,
              backdropFilter: style.backdropFilter,
              pointerEvents: style.pointerEvents,
              overflow: style.overflow,
            };
          };
          return {
            targetUrl: location.href,
            surfaceCount: surfaces.length,
            chatPaneCount: chatPanes.length,
            historyCount: history.length,
            surfaces: surfaces.map(describe),
            chatPanes: chatPanes.slice(0, 10).map(describe),
            history: history.slice(0, 10).map(describe),
          };
        })())`,
      },
    }));
  });
  ws.close();
  return JSON.parse(value);
}

for (const target of targets.filter((item) => item.type === 'page')) {
  try {
    console.log(JSON.stringify(await inspectTarget(target)));
  } catch (error) {
    console.log(JSON.stringify({ error: error.message, protocol: new URL(target.url).protocol }));
  }
}