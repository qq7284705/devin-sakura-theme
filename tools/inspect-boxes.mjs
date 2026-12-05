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
    const timer = setTimeout(() => reject(new Error('读取聊天卡片超时')), 8000);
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
          const messageRoots = [...document.querySelectorAll(
            '[data-testid="transcript-user-message"], [data-testid="transcript-agent-message"]'
          )];
          const normalized = (value) => value
            .replace(/\\[\\[data-[^\\]]+\\]_+\\[data-message-bubble=[^\\]]+\\]\\]/g, '[bubble-token]')
            .replace(/\\[[^\\]]{30,}\\]/g, '[long-token]')
            .slice(0, 220);
          const signatures = new Map();
          const boxLike = [];
          for (const messageRoot of messageRoots) {
            const rootKind = messageRoot.getAttribute('data-testid');
            for (const node of messageRoot.querySelectorAll('*')) {
              const rect = node.getBoundingClientRect();
              if (rect.width < 8 || rect.height < 8 || rect.bottom < 0 || rect.top > innerHeight) continue;
              const style = getComputedStyle(node);
              const hasSurface = style.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
                style.backgroundImage !== 'none' ||
                style.borderTopWidth !== '0px' ||
                style.borderLeftWidth !== '0px';
              const keyword = /shell|card|worklog|disclosure|command|tool|context|attachment|ticket|code|table|bubble/i;
              const searchable = [node.className, node.getAttribute('data-testid'), node.getAttribute('data-slot')]
                .filter((value) => typeof value === 'string').join(' ');
              if (!hasSurface && !keyword.test(searchable)) continue;
              const item = {
                rootKind,
                tag: node.tagName,
                testId: node.getAttribute('data-testid'),
                slot: node.getAttribute('data-slot'),
                author: node.getAttribute('data-message-author'),
                className: normalized(typeof node.className === 'string' ? node.className : ''),
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                backgroundColor: style.backgroundColor,
                backgroundImage: style.backgroundImage.slice(0, 120),
                borderWidth: style.borderWidth,
                borderRadius: style.borderRadius,
              };
              const key = JSON.stringify({
                testId: item.testId,
                slot: item.slot,
                author: item.author,
                className: item.className,
                backgroundColor: item.backgroundColor,
                borderWidth: item.borderWidth,
                borderRadius: item.borderRadius,
              });
              const signature = signatures.get(key) || { ...item, count: 0 };
              signature.count += 1;
              signatures.set(key, signature);
              if (boxLike.length < 80) boxLike.push(item);
            }
          }
          return {
            messageRoots: messageRoots.length,
            userRoots: messageRoots.filter((node) => node.getAttribute('data-testid') === 'transcript-user-message').length,
            agentRoots: messageRoots.filter((node) => node.getAttribute('data-testid') === 'transcript-agent-message').length,
            uniqueBoxSignatures: [...signatures.values()].sort((a, b) => b.count - a.count).slice(0, 40),
            boxLike: boxLike.slice(0, 40),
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