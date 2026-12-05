import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = JSON.parse(await readFile(path.join(root, 'runtime.json'), 'utf8'));
const base = `http://127.0.0.1:${runtime.port}`;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function listTargets() {
  const response = await fetch(`${base}/json/list`);
  if (!response.ok) throw new Error(`目标列表返回 ${response.status}`);
  return response.json();
}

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

  const result = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('读取页面状态超时')), 5000);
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
        expression: `JSON.stringify((() => {
          const appRoot = document.querySelector('.devin-app-root');
          const styleOf = (element) => {
            if (!element) return null;
            const style = getComputedStyle(element);
            return {
              backgroundImage: style.backgroundImage,
              backgroundColor: style.backgroundColor,
              borderRadius: style.borderRadius,
              padding: style.padding,
            };
          };
          const userNodes = [...document.querySelectorAll(
            '[data-testid="transcript-user-message"] [data-message-author="user"]'
          )];
          const agentNodes = [...document.querySelectorAll(
            '[data-testid="transcript-agent-message"] [data-message-author]'
          )];
          const cardNodes = [...document.querySelectorAll(
            '[slot="table-chrome"], [data-testid="transcript-worklog-row"], ' +
            '[class*="group/actions-host"], [class*="bg-bg-elevated"]'
          )].filter((node) => {
            const rect = node.getBoundingClientRect();
            return rect.width > 8 && rect.height > 8 && rect.bottom > 0 && rect.top < innerHeight;
          });
          const unthemedCardCount = cardNodes.filter((node) => {
            const style = getComputedStyle(node);
            return style.backgroundColor === 'rgb(37, 37, 37)';
          }).length;
          const tableCard = document.querySelector('[slot="table-chrome"]');
          const tableCardRadius = tableCard ? getComputedStyle(tableCard).borderRadius : '';
          const theme = document.getElementById('sakura-devin-theme');
          const bodyBefore = getComputedStyle(document.body, '::before');
          const workbenchElement = document.querySelector('.monaco-workbench');
          const chatSurface = [...document.querySelectorAll('.devin-app-root')]
            .find((node) => node.getBoundingClientRect().width > 100 && getComputedStyle(node).visibility !== 'hidden')
          || document.querySelector('.devin-app-root');
          const chatHistory = document.querySelector('[data-chat-history-variant]');
          const workbenchBackground = workbenchElement ? getComputedStyle(workbenchElement, '::before').backgroundImage : '';
          const chatBackground = chatSurface ? getComputedStyle(chatSurface, '::before').backgroundImage : '';
          const chatHistoryColor = chatHistory ? getComputedStyle(chatHistory).backgroundColor : '';
          const chatWatermark = chatSurface ? getComputedStyle(chatSurface, '::before') : null;
          return {
            protocol: location.protocol,
            workbench: Boolean(workbenchElement),
            devinRoot: Boolean(appRoot),
            themeStyle: Boolean(theme),
            themeCharacters: theme?.textContent.length || 0,
            themeHasActualSelectors: theme?.textContent.includes('transcript-user-message') || false,
            userMessageCount: userNodes.length,
            agentMessageCount: agentNodes.length,
            cardNodeCount: cardNodes.length,
            unthemedCardCount,
            unthemedCards: cardNodes.filter((node) => {
              return getComputedStyle(node).backgroundColor === 'rgb(37, 37, 37)';
            }).slice(0, 3).map((node) => ({
              tag: node.tagName,
              testId: node.getAttribute('data-testid'),
              slot: node.getAttribute('data-slot'),
              className: typeof node.className === 'string' ? node.className.slice(0, 180) : '',
              width: Math.round(node.getBoundingClientRect().width),
              height: Math.round(node.getBoundingClientRect().height),
            })),
            tableCardRadius,
            userBubble: styleOf(userNodes.at(-1)),
            assistantBubble: styleOf(agentNodes.at(-1)),
            sideBarColor: getComputedStyle(
              document.querySelector('.monaco-workbench') || document.documentElement
            ).getPropertyValue('--vscode-sideBar-background').trim(),
            backgroundImage: getComputedStyle(document.documentElement)
              .getPropertyValue('--sakura-bg-image').slice(0, 50),
            backgroundPseudoImage: bodyBefore.backgroundImage.slice(0, 100),
            backgroundPseudoOpacity: bodyBefore.opacity,
            workbenchBackgroundHasImage: workbenchBackground.includes('data:image'),
            chatBackgroundHasImage: chatBackground.includes('data:image'),
            chatWatermarkAlign: chatWatermark?.getPropertyValue('--sakura-chat-watermark-align').trim(),
            chatWatermarkLeft: chatWatermark?.left,
            chatWatermarkTransform: chatWatermark?.transform,
            chatHistoryTransparent: chatHistoryColor === 'rgba(0, 0, 0, 0)',
            chatSurfaceColor: chatSurface ? getComputedStyle(chatSurface).backgroundColor : '',
          };
        })())`,
        returnByValue: true,
      },
    }));
  });
  ws.close();
  return JSON.parse(result);
}

let targets = [];
for (let attempt = 0; attempt < 40; attempt += 1) {
  try {
    targets = (await listTargets()).filter((target) => target.type === 'page');
  } catch {
    targets = [];
  }
  if (targets.length) break;
  await delay(500);
}

if (!targets.length) throw new Error('没有检测到可检查的 Devin 页面。');
let workbenchThemed = false;
for (const target of targets) {
  const state = await inspectTarget(target);
  console.log(JSON.stringify(state));
  if (!state.workbench || !state.themeStyle || state.themeCharacters <= 1000) continue;
  workbenchThemed = true;

  if (!state.themeHasActualSelectors) {
    throw new Error('主题未包含真实 Devin 消息选择器。');
  }
  if (!String(state.backgroundPseudoImage).includes('data:image')) {
    throw new Error('真实页面没有渲染动漫背景图。');
  }
  if (!state.workbenchBackgroundHasImage) {
    throw new Error('Workbench 全局背景图未生效。');
  }
  if (!state.chatBackgroundHasImage) {
    throw new Error('聊天面板背景图未生效。');
  }
  if (state.chatWatermarkAlign !== 'center') {
    throw new Error('聊天水印未居中。');
  }
  if (!state.chatHistoryTransparent) {
    throw new Error('聊天历史层仍是不透明底色，会遮住背景图。');
  }
  if (state.userMessageCount > 0 && !String(state.userBubble?.backgroundImage).includes('linear-gradient')) {
    throw new Error('真实用户消息没有粉紫渐变气泡。');
  }
  if (state.agentMessageCount > 0 && !String(state.assistantBubble?.backgroundColor).startsWith('rgba(27, 28, 50')) {
    throw new Error('真实助手消息没有深蓝灰气泡。');
  }
  if (state.unthemedCardCount > 0) {
    throw new Error(`聊天内仍有 ${state.unthemedCardCount} 个默认灰框未套用气泡卡片。`);
  }
  if (state.tableCardRadius && !String(state.tableCardRadius).startsWith('14px')) {
    throw new Error(`聊天表格圆角异常：${state.tableCardRadius}`);
  }
}

if (!workbenchThemed) throw new Error('工作台主题未通过真实页面检查。');
console.log('VERIFY_OK: 真实消息气泡与动漫背景均已生效。');