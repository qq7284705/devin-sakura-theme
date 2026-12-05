import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = JSON.parse(await readFile(path.join(root, 'runtime.json'), 'utf8'));
const base = `http://127.0.0.1:${runtime.port}`;

async function evaluateTarget(target) {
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
    const timer = setTimeout(() => reject(new Error('读取全局层级超时')), 8000);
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
          const alphaOf = (color) => {
            const match = color.match(/rgba?\\([^)]*?,\\s*([\\d.]+)\\)/);
            return match ? Number(match[1]) : 1;
          };
          const describe = (node) => {
            if (!node) return null;
            const style = getComputedStyle(node);
            return {
              tag: node.tagName,
              id: node.id || '',
              className: typeof node.className === 'string' ? node.className.slice(0, 160) : '',
              backgroundColor: style.backgroundColor,
              backgroundImage: style.backgroundImage.slice(0, 100),
              opacity: style.opacity,
              zIndex: style.zIndex,
              position: style.position,
              width: Math.round(node.getBoundingClientRect().width),
              height: Math.round(node.getBoundingClientRect().height),
            };
          };
          const selectors = {
            body: 'body',
            workbench: '.monaco-workbench',
            sidebar: '.part.sidebar',
            activitybar: '.part.activitybar',
            editor: '.part.editor',
            panel: '.part.panel',
            statusbar: '.part.statusbar',
            titlebar: '.part.titlebar',
            devinRoot: '.devin-app-root',
            chatRoot: '.chat-client-root',
            chatSurface: '.group\\\\/pane-surface',
            chatHistory: '[data-chat-history-variant]',
          };
          const elements = Object.fromEntries(
            Object.entries(selectors).map(([name, selector]) => [name, describe(document.querySelector(selector))])
          );
          const bodyBefore = getComputedStyle(document.body, '::before');
          const bodyAfter = getComputedStyle(document.body, '::after');
          const points = [];
          const xs = [80, Math.round(innerWidth * 0.25), Math.round(innerWidth * 0.5), Math.round(innerWidth * 0.75), innerWidth - 80];
          const ys = [80, Math.round(innerHeight * 0.3), Math.round(innerHeight * 0.55), Math.round(innerHeight * 0.8), innerHeight - 80];
          for (const y of ys) {
            for (const x of xs) {
              const layers = document.elementsFromPoint(x, y).slice(0, 10);
              const topOpaque = layers.find((node) => {
                const style = getComputedStyle(node);
                return alphaOf(style.backgroundColor) >= 0.62 || style.backgroundImage !== 'none';
              });
              points.push({
                x,
                y,
                topOpaque: describe(topOpaque),
                stack: layers.slice(0, 4).map((node) => {
                  const style = getComputedStyle(node);
                  return {
                    tag: node.tagName,
                    id: node.id || '',
                    className: typeof node.className === 'string' ? node.className.slice(0, 90) : '',
                    backgroundColor: style.backgroundColor,
                  };
                }),
              });
            }
          }
          return {
            viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
            bodyBefore: {
              backgroundImage: bodyBefore.backgroundImage.slice(0, 120),
              opacity: bodyBefore.opacity,
              zIndex: bodyBefore.zIndex,
              position: bodyBefore.position,
            },
            bodyAfter: {
              background: bodyAfter.background.slice(0, 120),
              opacity: bodyAfter.opacity,
              zIndex: bodyAfter.zIndex,
              position: bodyAfter.position,
            },
            elements,
            points,
          };
        })())`,
      },
    }));
  });
  ws.close();
  return JSON.parse(value);
}

const response = await fetch(`${base}/json/list`);
const targets = (await response.json()).filter((target) => target.type === 'page');
for (const target of targets) {
  try {
    console.log(JSON.stringify(await evaluateTarget(target)));
  } catch (error) {
    console.log(JSON.stringify({ error: error.message, protocol: new URL(target.url).protocol }));
  }
}