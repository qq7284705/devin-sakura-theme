import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const runtime = JSON.parse(await readFile(path.join(root, 'runtime.json'), 'utf8'));
const config = JSON.parse(await readFile(path.join(root, 'theme.config.json'), 'utf8'));
const themeCss = await readFile(path.join(root, 'theme.css'), 'utf8');

const imageMimeTypes = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
};

async function loadImage(configured, defaultNames) {
  const candidates = configured
    ? [path.isAbsolute(configured) ? configured : path.resolve(root, configured)]
    : defaultNames.map((name) => path.join(root, name));
  for (const candidate of candidates) {
    const info = await stat(candidate).catch(() => null);
    if (!info?.isFile()) continue;
    const mime = imageMimeTypes[path.extname(candidate).toLowerCase()];
    if (!mime) continue;
    return `data:${mime};base64,${(await readFile(candidate)).toString('base64')}`;
  }
  return null;
}

const background = await loadImage(
  config.backgroundImage?.trim(),
  ['background.png', 'background.jpg', 'background.jpeg', 'background.webp', 'background.avif', 'background.svg'],
);
const chatBackground = await loadImage(
  config.chatBackgroundImage?.trim(),
  ['chat-background.png', 'chat-background.jpg', 'chat-background.jpeg', 'chat-background.webp', 'chat-background.avif', 'chat-background.svg'],
) || background;
const finalCss = `:root {
  --sakura-bg-image: ${background ? `url("${background}")` : 'none'};
  --sakura-chat-bg-image: ${chatBackground ? `url("${chatBackground}")` : 'none'};
  --sakura-bg-opacity: ${Number(config.backgroundOpacity) || 0.5};
  --sakura-bg-position: ${config.backgroundPosition || 'right center'};
  --sakura-overlay: ${Number(config.darkOverlay) || 0.55};
}\n${themeCss}`;

const targets = await fetch(`http://127.0.0.1:${runtime.port}/json/list`)
  .then((response) => response.json())
  .then((items) => items.filter((item) => item.type === 'page'));
if (!targets.length) throw new Error('没有可热更新的 Devin 页面。');

for (const target of targets) {
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('连接 Devin 热更新接口超时。')), 5000);
    ws.addEventListener('open', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
    ws.addEventListener('error', () => {
      clearTimeout(timer);
      reject(new Error('无法连接 Devin 热更新接口。'));
    }, { once: true });
  });

  const result = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('热更新执行超时。')), 8000);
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
        expression: `(() => {
          const css = ${JSON.stringify(finalCss)};
          let style = document.getElementById('sakura-devin-theme');
          if (!style) {
            style = document.createElement('style');
            style.id = 'sakura-devin-theme';
            (document.head || document.documentElement).appendChild(style);
          }
          style.textContent = css;
          for (const element of document.querySelectorAll('*')) {
            if (!element.shadowRoot) continue;
            let shadowStyle = element.shadowRoot.querySelector('#sakura-devin-theme');
            if (!shadowStyle) {
              shadowStyle = document.createElement('style');
              shadowStyle.id = 'sakura-devin-theme';
              element.shadowRoot.appendChild(shadowStyle);
            }
            shadowStyle.textContent = css;
          }
          return { length: css.length, styleCount: document.querySelectorAll('#sakura-devin-theme').length };
        })()`,
      },
    }));
  });
  ws.close();
  console.log(`LIVE_APPLY_OK=${result.length},STYLES=${result.styleCount}`);
}