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
    const timer = setTimeout(() => reject(new Error('读取真实 DOM 超时')), 8000);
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
          const keyword = /message|chat|bubble|transcript|conversation|composer|prompt|response/i;
          const candidates = [];
          let shadowRoots = 0;
          const declared = (element) => {
            const attrs = {};
            for (const attr of element.attributes) {
              if (/^(class|id|role|aria-|data-(message|side|testid|slot|align|chat|author|role|test))/.test(attr.name)) {
                attrs[attr.name] = attr.value.slice(0, 160);
              }
            }
            return attrs;
          };
          const scan = (tree) => {
            for (const element of tree.querySelectorAll?.('*') || []) {
              if (element.shadowRoot) {
                shadowRoots += 1;
                scan(element.shadowRoot);
              }
              const attrs = declared(element);
              const searchable = Object.values(attrs).join(' ');
              if (!keyword.test(searchable)) continue;
              if (element.getBoundingClientRect().width < 2 || element.getBoundingClientRect().height < 2) continue;
              if (candidates.length < 60) {
                candidates.push({ tag: element.tagName, attrs });
              }
            }
          };
          scan(document);
          const bubbles = [...document.querySelectorAll('[data-message-bubble]')];
          const messageRoots = [...document.querySelectorAll(
            '[data-testid="transcript-user-message"], [data-testid="transcript-agent-message"]'
          )];
          const messageDetails = messageRoots.slice(0, 4).map((messageRoot) => {
            const style = getComputedStyle(messageRoot);
            return {
              testId: messageRoot.getAttribute('data-testid'),
              side: messageRoot.getAttribute('data-side'),
              width: Math.round(messageRoot.getBoundingClientRect().width),
              backgroundColor: style.backgroundColor,
              backgroundImage: style.backgroundImage,
              borderRadius: style.borderRadius,
              padding: style.padding,
              eventNodes: [...messageRoot.querySelectorAll('[data-message-event-id]')].slice(0, 3).map((node) => ({
                author: node.getAttribute('data-message-author'),
                className: node.className.slice(0, 180),
                width: Math.round(node.getBoundingClientRect().width),
                height: Math.round(node.getBoundingClientRect().height),
                backgroundColor: getComputedStyle(node).backgroundColor,
                backgroundImage: getComputedStyle(node).backgroundImage,
                borderRadius: getComputedStyle(node).borderRadius,
              })),
              proseNodes: [...messageRoot.querySelectorAll('[class*="prose"]')].slice(0, 3).map((node) => ({
                className: node.className.slice(0, 180),
                width: Math.round(node.getBoundingClientRect().width),
                backgroundColor: getComputedStyle(node).backgroundColor,
                borderRadius: getComputedStyle(node).borderRadius,
              })),
            };
          });
          const userDetails = [...document.querySelectorAll('[data-testid="transcript-user-message"]')]
            .slice(0, 4)
            .map((messageRoot) => ({
              nodes: [messageRoot, ...messageRoot.querySelectorAll('*')].slice(0, 20).map((node) => {
                const style = getComputedStyle(node);
                return {
                  tag: node.tagName,
                  className: typeof node.className === 'string' ? node.className.slice(0, 190) : '',
                  author: node.getAttribute('data-message-author'),
                  width: Math.round(node.getBoundingClientRect().width),
                  height: Math.round(node.getBoundingClientRect().height),
                  backgroundColor: style.backgroundColor,
                  backgroundImage: style.backgroundImage,
                  borderRadius: style.borderRadius,
                  padding: style.padding,
                };
              }),
            }));
          const styleRoots = [document, ...Array.from(document.querySelectorAll('*')).map((el) => el.shadowRoot).filter(Boolean)];
          const themeRoots = styleRoots.filter((tree) => tree.querySelector?.('#sakura-devin-theme')).length;
          const backgroundBefore = getComputedStyle(document.body, '::before');
          const debug = {
            titleProtocol: location.protocol,
            devinRoot: Boolean(document.querySelector('.devin-app-root')),
            workbench: Boolean(document.querySelector('.monaco-workbench')),
            shadowRoots,
            themeRoots,
            messageBubbleCount: bubbles.length,
            ownBubbleCount: document.querySelectorAll('[data-message-bubble="own"]').length,
            userMessageCount: document.querySelectorAll('[data-testid="transcript-user-message"]').length,
            agentMessageCount: document.querySelectorAll('[data-testid="transcript-agent-message"]').length,
            eventNodeCount: document.querySelectorAll('[data-message-event-id]').length,
            visibleMessageLike: candidates.length,
            messageDetails,
            actualBubbleStyle: bubbles[0] ? {
              kind: bubbles[0].getAttribute('data-message-bubble'),
              borderRadius: getComputedStyle(bubbles[0]).borderRadius,
              backgroundImage: getComputedStyle(bubbles[0]).backgroundImage,
              backgroundColor: getComputedStyle(bubbles[0]).backgroundColor,
            } : null,
            backgroundImage: getComputedStyle(document.documentElement).getPropertyValue('--sakura-bg-image').slice(0, 80),
          };
          return { debug, candidates };
        })())`,
      },
    }));
  });
  ws.close();
  return JSON.parse(value);
}

const response = await fetch(`${base}/json/list`);
const targets = (await response.json()).filter((target) => target.type === 'page');
console.log('PAGE_TARGETS=' + targets.length);
for (const target of targets) {
  try {
    const result = await evaluateTarget(target);
    console.log(JSON.stringify(result));
  } catch (error) {
    console.log(JSON.stringify({ error: error.message, protocol: new URL(target.url).protocol }));
  }
}